/**
 * SLOW-SONG-1: plays a song slower or faster without changing its pitch, or
 * higher and lower without changing its speed, with Signalsmith Stretch
 * (ui/vendor/stretch, MIT). No DOM and no network: the program is handed in as
 * bytes and gives sound a piece at a time.
 */
/** Above this many hertz, sound is moved without keeping its tones in step, which leaves cymbals and breath clean. */
const TONES = 8000, MOST = 4096;

/** A loud song can come out a little over full loudness. Its tops are rounded, not cut off. */
export const held = x => x > .85 ? .85 + .15 * Math.tanh((x - .85) / .15) : x < -.85 ? -.85 - .15 * Math.tanh((-x - .85) / .15) : x;

function untouched(channels, from, part) {
  const length = channels[0].length, [begins, ends] = part ?? [0, length]; let to = Math.round(from);
  return function next(size) {
    if (part && to >= ends) to = begins + (to - ends) % (ends - begins); const at = to; if (at >= length) return null;
    const sound = channels.map(() => new Float32Array(size));
    for (let done = 0; done < size && to < length;) { const wanted = Math.min(size - done, (part && to < ends ? ends : length) - to); sound.forEach((into, nr) => into.set(channels[nr].subarray(to, to + wanted), done)); done += wanted; to += wanted; if (part && to === ends) to = begins; }
    return { sound, at };
  };
}

/** @param bytes ui/vendor/stretch/stretch.wasm */
export async function loadStretch(bytes) {
  let own = null;
  const { instance } = await WebAssembly.instantiate(bytes, { a: {
    a(at, size) { const into = new Uint8Array(own.e.buffer, at, size); for (let i = 0; i < size; i++) into[i] = Math.random() * 256; return 0; },
    b(size) { try { own.e.grow(Math.ceil((size - own.e.buffer.byteLength) / 65536)); return 1; } catch { return 0; } },
    c(to, from, size) { new Uint8Array(own.e.buffer).copyWithin(to, from, from + size); },
    d() { throw new Error("Signalsmith Stretch stopped."); },
  } });
  own = instance.exports; own.f(); own.y(0, 0);
  // The names the makers' own script gives to the program's one-letter doors.
  const { h: setBuffers, k: inputLatency, l: outputLatency, m: reset, n: presetDefault, r: setTransposeSemitones, v: seek, w: process } = own;
  let ready = "", heads = [], outs = [], room = 0;

  /**
   * @param song `{ rate, channels: Float32Array[] }`
   * @param from where to begin, in samples of the song  @param speed 1 is as recorded  @param steps half steps up or down
   * @param part `[from, to]` in samples, played round and round, or null for the song to its end
   */
  return function player({ rate, channels }, { from = 0, speed = 1, steps = 0, part = null }) {
    const many = channels.length, length = channels[0].length, key = `${many}|${rate}`;
    // As it was recorded, it is not touched at all.
    if (speed === 1 && !steps) return untouched(channels, from, part);
    if (ready !== key) { presetDefault(many, rate); ready = key; }
    reset(); setTransposeSemitones(steps, TONES / rate);
    const early = inputLatency(), late = outputLatency(); room = Math.max(MOST * 2, early + late);
    const base = setBuffers(many, room); heads = channels.map((_, nr) => base / 4 + nr * room); outs = channels.map((_, nr) => base / 4 + (nr + many) * room);
    const [begins, ends] = part ?? [0, length], round = ends - begins;
    // Where the sound at a moment of the whole journey lies in the song. Before the part comes what lies before it, afterwards its beginning again.
    const place = at => part && at >= ends ? begins + (at - begins) % round : at;
    const give = (first, size) => {
      const memory = new Float32Array(own.e.buffer);
      for (let done = 0; done < size;) {
        const at = place(first + done), wanted = Math.min(size - done, at < 0 ? -at : (part && at < ends ? ends : at < length ? length : Infinity) - at);
        for (let nr = 0; nr < many; nr++) { const head = heads[nr] + done; if (at < 0 || at >= length) memory.fill(0, head, head + wanted); else memory.set(channels[nr].subarray(at, at + wanted), head); }
        done += wanted;
      }
    };
    // The program is always given `early` samples more than it plays, and answers `late` samples behind. Those first ones are not whole and are dropped.
    let fed = Math.round(from) + early, exact = fed, drop = late, made = 0;
    give(fed - room, room); seek(room, speed);
    /** The next `size` samples, and where in the song they begin. Null after the end. */
    return function next(size) {
      const at = from + made * speed; if (!part && at >= length) return null;
      const sound = channels.map(() => new Float32Array(size));
      for (let done = 0; done < size;) {
        const out = Math.min(MOST, drop || size - done); exact += out * speed; const take = Math.round(exact) - fed;
        give(fed, take); process(take, out); fed += take;
        if (drop) { drop -= out; continue; }
        const memory = new Float32Array(own.e.buffer); sound.forEach((into, nr) => { for (let i = 0; i < out; i++) into[done + i] = held(memory[outs[nr] + i]); }); done += out;
      }
      made += size; return { sound, at: place(at) };
    };
  };
}
