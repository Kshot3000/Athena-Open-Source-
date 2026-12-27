/**
 * CLEAN-SOUND-1: a whole recording without its noise. It is cut into pieces that
 * several workers clean at the same time. Each piece begins a little early, so
 * the program knows the noise by the time it counts, and the joins are blended.
 * Afterwards a quiet voice is made louder. The recording itself is not touched.
 */
import { TAIL } from "./noise.mjs";
import { createHeights } from "./recorder-sound.mjs";
import { HEAR_RATE } from "./voice-capture.mjs";

const PIECE = 15, LEAD = 1.5, JOIN = .02, LOUD = .1, MOST = 4, ROOF = .8;
/** Long recordings are kept at a lower rate, so they still fit on the device. */
export const cleanRate = seconds => seconds > 27 * 60 ? 16000 : 24000;
/** @returns pieces in samples: `at`..`end` is what comes back, `from`..`to` what is heard for it */
export function piecesOf(many, rate) {
  const size = PIECE * rate, join = Math.round(JOIN * rate), out = [];
  for (let at = 0; at < many; at += size) { const last = at + size + join >= many, end = last ? many : at + size + join; out.push({ at, end, from: Math.max(0, at - LEAD * rate), to: Math.min(many, end + TAIL) }); if (last) break; }
  return out;
}
/** Whether somebody speaks in it. RNNoise takes up to one hundredth of plain hiss or rumble for a voice, and most of any speech. */
export const hasVoice = (spoken, seconds) => spoken >= Math.max(Math.min(.3, seconds * .2), seconds * .015);
/** How much louder the voice should be: never quieter, and at most four times. */
export const liftFor = ({ sum, many }) => many ? Math.min(MOST, Math.max(1, LOUD / Math.sqrt(sum / many + 1e-9))) : 1;
/** Louder, with the loudest moments bent instead of broken. */
const bend = value => { const high = Math.abs(value); return high <= ROOF ? value : Math.sign(value) * (ROOF + (1 - ROOF) * Math.tanh((high - ROOF) / (1 - ROOF))); };

/** Heights as in the recorder, for the picture of it. */
export function heightsOf(samples, rate) {
  const heights = createHeights(), step = rate / HEAR_RATE, block = new Float32Array(HEAR_RATE);
  // Only the highest point of each twentieth of a second counts, so the samples between may be passed over.
  for (let at = 0; at < samples.length / step;) { let many = 0; for (; many < block.length && at < samples.length / step; many++, at++) block[many] = samples[Math.floor(at * step)] / 32768; heights.add(block.subarray(0, many)); }
  return heights.all;
}
/** A WAV file around samples, without a second copy of them. */
export function wavAround(samples, rate) {
  const head = new DataView(new ArrayBuffer(44)), word = (at, text) => { for (let i = 0; i < 4; i++) head.setUint8(at + i, text.charCodeAt(i)); }, size = samples.length * 2;
  word(0, "RIFF"); head.setUint32(4, 36 + size, true); word(8, "WAVE"); word(12, "fmt "); head.setUint32(16, 16, true); head.setUint16(20, 1, true); head.setUint16(22, 1, true); head.setUint32(24, rate, true); head.setUint32(28, rate * 2, true); head.setUint16(32, 2, true); head.setUint16(34, 16, true); word(36, "data"); head.setUint32(40, size, true);
  return new Blob([head, samples], { type: "audio/wav" });
}

const worker = () => new Worker(new URL("./noise-worker.mjs", import.meta.url), { type: "module" });
/**
 * @param sound one channel  @param on.part(0..1) how far it is  @param on.signal ends it
 * @returns {Promise<{ samples: Int16Array, spoken: number }>} and how many seconds of voice were in it
 */
export async function cleanSound(sound, rate, { part = () => {}, signal, make = worker, cores = globalThis.navigator?.hardwareConcurrency ?? 2 } = {}) {
  const pieces = piecesOf(sound.length, rate), done = pieces.map(() => 0), samples = new Int16Array(sound.length), whole = new Float32Array(Math.round(JOIN * rate)), voice = { sum: 0, many: 0 }, got = [];
  let next = 0, written = 0, workers = [];
  signal?.throwIfAborted();
  const tell = () => part(done.reduce((sum, each) => sum + each, 0) / pieces.length);
  // In order, each piece blended over the end of the one before it.
  const write = () => {
    for (; got[written]; written++) {
      const { sound: clean } = got[written], { at } = pieces[written], blend = written ? whole.length : 0, last = written === pieces.length - 1, plain = clean.length - (last ? 0 : whole.length);
      const put = (i, value) => { samples[at + i] = Math.round(Math.max(-1, Math.min(1, value)) * 32767); };
      for (let i = 0; i < plain; i++) put(i, i < blend ? whole[i] * (1 - (i + .5) / blend) + clean[i] * (i + .5) / blend : clean[i]);
      if (!last) whole.set(clean.subarray(plain)); got[written] = { sound: { length: 0 } };
    }
  };
  try {
    await new Promise((finished, failed) => {
      signal?.addEventListener("abort", () => failed(signal.reason), { once: true });
      const feed = each => {
        if (next === pieces.length) return; const nr = next++, { at, end, from, to } = pieces[nr], own = sound.slice(from, to);
        each.onmessage = ({ data }) => {
          if (data.failed) return failed(new Error(data.failed)); if (data.part) { done[nr] = data.part; return tell(); }
          got[nr] = data.done; voice.sum += data.done.voice.sum; voice.many += data.done.voice.many; done[nr] = 1; tell(); write(); if (written === pieces.length) finished(); else feed(each);
        };
        each.postMessage({ sound: own, rate, lead: at - from, tail: to - end }, [own.buffer]);
      };
      if (!pieces.length) return finished();
      workers = Array.from({ length: Math.max(1, Math.min(4, cores - 1, pieces.length)) }, () => make()); for (const each of workers) { each.onerror = event => failed(new Error(event?.message || "The noise could not be taken out.")); feed(each); }
    });
  } finally { for (const each of workers) each.terminate(); }
  const lift = liftFor(voice); if (lift > 1) for (let i = 0; i < samples.length; i++) samples[i] = Math.round(bend(samples[i] / 32768 * lift) * 32767);
  return { samples, spoken: voice.many / 48000 };
}
