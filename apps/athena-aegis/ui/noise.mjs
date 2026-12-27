/**
 * CLEAN-SOUND-1: takes the noise out of a piece of speech with RNNoise
 * (ui/vendor/rnnoise, BSD-3-Clause). It hears 48,000 samples a second in steps
 * of 480 and answers two steps later, so sound is brought to that rate, cleaned,
 * brought back, and moved to where it was. No DOM and no network: the program
 * is handed in as bytes.
 */
export const FULL = 48000;
const STEP = 480, LATE = 960, REACH = 16, SURE = .95;
/** Samples a piece needs after its end, so that its last moment is whole. */
export const TAIL = LATE / 2 + 2 * REACH;

const filters = new Map();
/** A low-pass filter for going `times` up or down in rate. */
function filterFor(times) {
  if (!filters.has(times)) {
    const half = REACH * times, filter = new Float32Array(2 * half + 1), edge = .94 / times; let sum = 0;
    for (let i = -half; i <= half; i++) { const x = Math.PI * i * edge, near = (i / (half + 1) + 1) / 2, window = .42 - .5 * Math.cos(2 * Math.PI * near) + .08 * Math.cos(4 * Math.PI * near); sum += filter[i + half] = (i ? Math.sin(x) / x : 1) * window; }
    for (let i = 0; i < filter.length; i++) filter[i] *= times / sum; filters.set(times, filter);
  }
  return filters.get(times);
}
/** The same sound with `times` as many samples a second. */
export function raise(sound, times) {
  if (times === 1) return sound; const filter = filterFor(times), half = REACH * times, out = new Float32Array(sound.length * times);
  for (let i = 0; i < out.length; i++) { let sum = 0; const last = Math.min(sound.length - 1, Math.floor((i + half) / times)); for (let k = Math.max(0, Math.ceil((i - half) / times)); k <= last; k++) sum += sound[k] * filter[i - k * times + half]; out[i] = sum; }
  return out;
}
/** Every `times`th sample of a sound, beginning at `from`, without what no longer fits. */
export function lower(sound, times, from, many) {
  const out = new Float32Array(many); if (times === 1) { out.set(sound.subarray(from, from + many)); return out; } const filter = filterFor(times), half = REACH * times;
  for (let i = 0; i < many; i++) { const middle = from + i * times; let sum = 0; for (let k = Math.max(-half, -middle), last = Math.min(half, sound.length - 1 - middle); k <= last; k++) sum += sound[middle + k] * filter[k + half]; out[i] = sum / times; }
  return out;
}

/** @param bytes ui/vendor/rnnoise/rnnoise.wasm */
export async function loadNoise(bytes) {
  let own = null;
  const { instance } = await WebAssembly.instantiate(bytes, {
    env: {
      __assert_fail() { throw new Error("RNNoise stopped."); },
      emscripten_resize_heap(size) { try { own.memory.grow(Math.ceil((size - own.memory.buffer.byteLength) / 65536)); return 1; } catch { return 0; } },
    },
    wasi_snapshot_preview1: { fd_write: () => 0 },
  });
  own = instance.exports; own.emscripten_stack_init(); own.__wasm_call_ctors(); if (own.rnnoise_get_frame_size() !== STEP) throw new Error("Not the RNNoise this was written for.");
  /**
   * @param sound one channel, `rate` a second (48,000, 24,000 or 16,000)
   * @param lead samples at its beginning that only get the program used to the noise  @param tail samples at its end that belong to the next piece
   * @returns {{ sound: Float32Array, voice: { sum: number, many: number } }} the part between, and how loud the speech in it is
   */
  return function clean(sound, rate, { lead = 0, tail = 0, onward = () => {} } = {}) {
    const times = FULL / rate; if (!Number.isInteger(times)) throw new Error("This rate cannot be cleaned.");
    const many = Math.max(0, sound.length - lead - tail), wide = raise(sound, times), steps = Math.ceil((wide.length + LATE) / STEP), out = new Float32Array(steps * STEP), voice = { sum: 0, many: 0 }, begins = lead * times + LATE, ends = begins + many * times;
    const state = own.rnnoise_create(0), input = own.malloc(STEP * 4), output = own.malloc(STEP * 4);
    try {
      if (!state || !input || !output) throw new Error("There is not enough memory.");
      for (let step = 0; step < steps; step++) {
        const at = step * STEP, given = new Float32Array(own.memory.buffer, input, STEP); for (let i = 0; i < STEP; i++) given[i] = (wide[at + i] ?? 0) * 32767;
        const sure = own.rnnoise_process_frame(state, output, input), got = new Float32Array(own.memory.buffer, output, STEP); for (let i = 0; i < STEP; i++) out[at + i] = got[i] / 32767;
        if (sure > SURE && at >= begins && at + STEP <= ends) { for (let i = 0; i < STEP; i++) voice.sum += out[at + i] ** 2; voice.many += STEP; }
        if (step % 100 === 99) onward(step / steps);
      }
    } finally { if (state) own.rnnoise_destroy(state); own.free(input); own.free(output); }
    return { sound: lower(out, times, begins, many), voice };
  };
}
