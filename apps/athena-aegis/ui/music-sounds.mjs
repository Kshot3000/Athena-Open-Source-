/**
 * MUSIC-ASK-1: rain, the sea and two kinds of noise, for sleeping and for
 * work. No recordings: each is worked out from chance on this device, as one
 * minute whose end runs into its beginning, so it goes round without a seam.
 * Runs in the music worker. Plain arithmetic, no page.
 */
import { RATE } from "./music-mixer.mjs";

export const ENDLESS = "Goes on until you stop it";
export const SOUNDS = Object.freeze([
  { id: "rain", sound: true, name: "Rain", line: "Steady, with drops close by", scene: "nebula", art: "weather/rain" },
  { id: "waves", sound: true, name: "Sea waves", line: "Slow, rolling in and out", scene: "aegean", art: "music/wave" },
  { id: "white", sound: true, name: "White noise", line: "Even, covers other sounds", scene: "halo", art: "music/phones" },
  { id: "brown", sound: true, name: "Brown noise", line: "Deep, like a fan", scene: "constellation", art: "music/fan" },
].map(Object.freeze));

/** A row of numbers from -1 to 1 that can be repeated. */
function noise(seed) { let a = seed >>> 0 || 1; return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return (a >>> 0) / 2147483648 - 1; }; }
const soften = (hz, rate) => 1 - Math.exp(-2 * Math.PI * hz / rate);

const MAKE = {
  white(row, roll, rate) { const k = soften(9000, rate); let a = 0; for (let i = 0; i < row.length; i++) { a += k * (roll() - a); row[i] = a; } },
  brown(row, roll, rate) {
    const k = soften(110, rate), low = soften(18, rate), top = soften(900, rate); let a = 0, slow = 0, b = 0;
    for (let i = 0; i < row.length; i++) { a += k * (roll() - a); slow += low * (a - slow); b += top * (a - slow - b); row[i] = b; }
  },
  /** A wash of many far drops, a low murmur, and single drops near by. */
  rain(row, roll, rate) {
    const high = soften(700, rate), top = soften(6500, rate), deep = soften(160, rate); let a = 0, b = 0, c = 0;
    for (let i = 0; i < row.length; i++) { const n = roll(); a += high * (n - a); b += top * (n - a - b); c += deep * (n - c); row[i] = 0.42 * b + 0.9 * c; }
    for (let at = 0; ;) {
      at += Math.round((-Math.log(Math.max(1e-6, (roll() + 1) / 2)) / 55) * rate) + 1; if (at >= row.length) return;
      const hz = 1400 + 3600 * ((roll() + 1) / 2) ** 2, fall = 0.0025 + 0.008 * (roll() + 1) / 2, loud = 0.5 * ((roll() + 1) / 2) ** 4 + 0.03, count = Math.min(row.length - at, Math.round(fall * 7 * rate));
      for (let i = 0; i < count; i++) { const t = i / rate; row[at + i] += loud * Math.exp(-t / fall) * Math.min(1, i / 12) * Math.sin(2 * Math.PI * hz * t * (1 - 6 * t)); }
    }
  },
};
/** Six waves in the minute, no two alike: each swells, breaks bright and runs out as hiss. The same waves on both sides, a little apart. */
function waves(rows, rolls, rate, seed) {
  const chance = noise(seed ^ 0x51ed), beat = [], long = rows[0].length / rate; for (let at = -6; at < long + 4;) { beat.push({ at, high: 0.62 + 0.38 * Math.abs(chance()), side: 0.35 * chance() }); at += 8.6 + 2.2 * chance(); }
  rows.forEach((row, side) => {
    const roll = rolls[side]; let a = 0, b = 0, c = 0, body = 0, foam = 0, k = 0; const deep = soften(170, rate);
    for (let i = 0; i < row.length; i++) {
      if (i % 64 === 0) { // the shape of the waves, often enough to be smooth
        body = 0; foam = 0; const t = i / rate;
        for (const w of beat) { const s = t - w.at; if (s < 0 || s > 13) continue; const near = 1 + (side ? w.side : -w.side); const swell = s < 3.4 ? (s / 3.4) ** 2.2 : Math.exp(-(s - 3.4) / 1.9), hiss = s < 2.7 ? 0 : s < 3.8 ? (s - 2.7) / 1.1 : Math.exp(-(s - 3.8) / 2.6); body += near * w.high * swell; foam += near * w.high * hiss; }
        k = soften(500 + 4200 * Math.min(1, foam), rate);
      }
      const n = roll(); a += k * (n - a); b += k * (a - b); c += deep * (n - c); row[i] = c * (0.35 + 1.7 * body) + b * (0.05 + 0.75 * foam);
    }
  });
}

/** One minute of a sound that can go round: { left, right, rate }. */
export function makeSound(id, seed = 1, { rate = RATE, seconds = 60, over = 3 } = {}) {
  const length = Math.round(seconds * rate), blend = Math.round(over * rate), rows = [new Float32Array(length + blend), new Float32Array(length + blend)], rolls = [noise(seed * 7919 + 17), noise(seed * 104729 + 71)];
  if (id === "waves") waves(rows, rolls, rate, seed); else if (Object.hasOwn(MAKE, id)) rows.forEach((row, k) => MAKE[id](row, rolls[k], rate)); else throw new Error("no such sound");
  // What runs over the end is laid over the beginning, as loud together as alone.
  const [left, right] = rows.map(row => { for (let i = 0; i < blend; i++) { const t = i / blend * Math.PI / 2; row[i] = row[i] * Math.sin(t) + row[length + i] * Math.cos(t); } return row.slice(0, length); });
  // As loud to the ear as her music, which is quieter than its peaks, and never past what speakers can play.
  let sum = 0, top = 0; for (const row of [left, right]) for (const v of row) { sum += v * v; top = Math.max(top, Math.abs(v)); }
  const up = Math.min(0.11 / Math.sqrt(sum / (2 * length)), 0.92 / top); for (const row of [left, right]) for (let i = 0; i < length; i++) row[i] *= up;
  return { left, right, rate };
}
