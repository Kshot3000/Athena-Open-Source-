/**
 * TUNER-1: a plucked string at exactly the right pitch, to tune by ear. It is
 * worked out, not recorded, so it cannot be off itself.
 */
import { hertzOf } from "./tuner-pitch.mjs";

/** Seconds a string rings, and with it how long the tuner does not listen. */
export const RINGS = 2.6;
export function pluck(pitch, rate, seconds = RINGS) {
  const out = new Float32Array(Math.round(rate * seconds)), hertz = hertzOf(pitch); let loud = 0;
  // Overtones as from a string plucked near its end; the higher, the sooner gone. A
  // small speaker cannot sound the lowest strings, but the ear hears them from these.
  for (let n = 1; n <= 24 && n * hertz < Math.min(6500, rate * .45); n++) {
    const strong = Math.abs(Math.sin(n * Math.PI * .18)) / n ** 1.15, fade = Math.exp(-(1.1 + n * .42 + hertz / 420) / rate), turn = 2 * Math.PI * n * hertz / rate; // Each point follows from the two before it: a sine that dies away, without working out a sine three million times.
    const next = 2 * fade * Math.cos(turn), last = fade * fade; let before = 0, now = strong * fade * Math.sin(turn);
    for (let i = 1; i < out.length; i++) { out[i] += now; const then = next * now - last * before; before = now; now = then; }
  }
  for (const each of out) loud = Math.max(loud, Math.abs(each));
  const rise = rate * .004, end = rate * .12;
  for (let i = 0; i < out.length; i++) out[i] *= .8 / loud * Math.min(1, i / rise, (out.length - i) / end);
  return out;
}
