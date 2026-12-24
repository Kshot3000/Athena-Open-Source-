/**
 * TUNER-1: which note is sounding, worked out from the shape of the sound
 * alone. No model, nothing kept. The idea is McLeod's: a string repeats itself
 * after each swing, so the sound is laid over itself and moved until it fits.
 */
export const A4 = 440;
/** 69 is the A above middle C; 69.5 lies half way to the next key of a piano. */
export const pitchOf = hertz => 69 + 12 * Math.log2(hertz / A4);
export const hertzOf = pitch => A4 * 2 ** ((pitch - 69) / 12);
/** Sound per second the measuring works with. More would only cost time. */
const RATE = 24000;
/** Quieter than this is the room, not a string. */
export const QUIET = .002;

/** How loud a stretch of sound is, its middle taken out. */
export function loudness(sound) {
  let sum = 0, square = 0; for (const each of sound) { sum += each; square += each * each; }
  return Math.sqrt(Math.max(0, square / sound.length - (sum / sound.length) ** 2));
}
/** Half or a third as many samples, each the mean of its neighbors. */
function thinner(sound, rate) {
  const step = Math.max(1, Math.round(rate / RATE)), out = new Float32Array(Math.floor(sound.length / step)); let mean = 0;
  for (let i = 0; i < out.length; i++) { let sum = 0; for (let k = 0; k < step; k++) sum += sound[i * step + k]; out[i] = sum / step; mean += out[i]; }
  mean /= out.length; for (let i = 0; i < out.length; i++) out[i] -= mean;
  return { x: out, rate: rate / step };
}
/** How well the sound fits onto itself `lag` later: 1 is perfectly. */
function fit(x, lag) {
  let both = 0, own = 0; for (let i = 0, end = x.length - lag; i < end; i++) { const a = x[i], b = x[i + lag]; both += a * b; own += a * a + b * b; }
  return own > 0 ? 2 * both / own : 0;
}
/** The top between three neighbors: where it is, and how high. */
function top(left, middle, right) { const bend = left - 2 * middle + right, off = bend < 0 ? .5 * (left - right) / bend : 0; return { off, high: middle - .25 * (left - right) * off }; }

/**
 * The pitch of a stretch of sound, about 85 thousandths of a second long.
 * @returns {{ hertz: number, sure: number } | null} null when it is no clear note
 */
export function hearPitch(sound, sampleRate, { low = 36, high = 1400 } = {}) {
  if (loudness(sound) < QUIET) return null;
  const { x, rate } = thinner(sound, sampleRate), last = Math.min(Math.floor(rate / low), Math.floor(x.length * .6)), first = Math.max(2, Math.floor(rate / high));
  const fits = new Float32Array(last + 2); for (let lag = 1; lag <= last + 1; lag++) fits[lag] = fit(x, lag);
  // The first hill is the sound lying on itself unmoved. After it, the highest point of each hill counts.
  let lag = 1; while (lag <= last && fits[lag] > 0) lag++;
  const hills = []; let best = 0;
  while (lag <= last) {
    while (lag <= last && fits[lag] <= 0) lag++;
    let at = 0; while (lag <= last && fits[lag] > 0) { if (lag >= first && fits[lag] > fits[lag - 1] && fits[lag] >= fits[lag + 1] && fits[lag] > (at ? fits[at] : 0)) at = lag; lag++; }
    if (at) { hills.push(at); best = Math.max(best, fits[at]); }
  }
  if (best < .86) return null;
  // Two swings fit as well as one, so the first hill that is nearly the best is the note.
  const near = hills.find(at => fits[at] >= best * .93), peak = top(fits[near - 1], fits[near], fits[near + 1]); let swing = near + peak.off;
  // Many swings later the same small error is spread over all of them.
  for (let times = 2; swing * times < last; times++) {
    const at = Math.round(swing * times); if (Math.abs(at - swing * times) > swing * .25) break;
    let here = at; for (const beside of [at - 1, at + 1]) if (beside < last && fits[beside] > fits[here]) here = beside;
    if (here >= last || fits[here] < fits[here - 1] || fits[here] < fits[here + 1] || fits[here] < peak.high * .9) break;
    swing = (here + top(fits[here - 1], fits[here], fits[here + 1]).off) / times;
  }
  return { hertz: rate / swing, sure: Math.min(1, peak.high) };
}

/** Hundredths of a half step from one pitch to another. */
export const centsFrom = (pitch, target) => (pitch - target) * 100;
export const CLOSE = 5, NEAR = 22;
/**
 * Follows a string from one look to the next. One odd reading changes nothing,
 * and a string counts as right once it has stayed right for a moment.
 * @param targets the pitches of the strings, or null for any note
 */
export function createFollower(targets, { hold = 450 } = {}) {
  let seen = [], since = 0, right = false, last = 0, pin = null;
  function clear() { seen = []; since = 0; right = false; }
  return Object.freeze({
    clear, get pinned() { return pin; },
    /** Only this string counts, or any of them with null. */
    pin(at) { pin = at; clear(); },
    /** @returns {{ at: number, target: number, cents: number, right: boolean, done: boolean } | null} */
    hear(hertz, now) {
      const pitch = pitchOf(hertz); if (now - last > 700) clear(); last = now;
      // A new string starts afresh, and a single jump is thrown away.
      const before = seen.at(-1); if (before !== undefined && Math.abs(pitch - before) > .8) { if (seen.length > 1) { seen = [pitch]; since = 0; right = false; return null; } seen = []; }
      seen.push(pitch); if (seen.length > 5) seen.shift(); if (seen.length < 3) return null;
      const steady = [...seen].sort((a, b) => a - b)[seen.length >> 1];
      let at = -1, target = Math.round(steady);
      if (targets) {
        at = pin ?? targets.reduce((best, each, nr) => Math.abs(each - steady) < Math.abs(targets[best] - steady) ? nr : best, 0); target = targets[at];
        // Far from every string it is a voice or the hum of a lamp.
        if (Math.abs(target - steady) > (pin === null ? 5 : 9)) return null;
      }
      const cents = centsFrom(steady, target); right = Math.abs(cents) <= (right ? CLOSE + 3 : CLOSE); if (!right) since = 0; else if (!since) since = now;
      return { at, target, cents, right, done: right && now - since >= hold };
    },
  });
}
