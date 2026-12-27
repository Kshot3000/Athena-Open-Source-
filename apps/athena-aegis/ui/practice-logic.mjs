/**
 * SLOW-SONG-1: the numbers behind the practice page: how fast, how high, which
 * part, and what is remembered of a song. Pure.
 */
export const PRACTICE_KEY = "athena.practice.v1", RATE = 44100;
export const SPEED = Object.freeze({ least: 25, most: 150, step: 5, quick: Object.freeze([50, 75, 90, 100]) }), KEY = 12, SHORTEST = .5, LONGEST = 600, LARGEST = 120 * 1024 * 1024, SAVE_LIMIT = 78 * 1024 * 1024;
const MOST_SONGS = 30, held = (value, least, most, other) => Number.isFinite(value) ? Math.min(most, Math.max(least, value)) : other;

export const heldSpeed = value => Math.round(held(value, SPEED.least, SPEED.most, 100)), heldKey = value => Math.round(held(value, -KEY, KEY, 0));
export const clock = seconds => { const all = Math.max(0, Math.floor(seconds + 1e-6)); return `${Math.floor(all / 60)}:${String(all % 60).padStart(2, "0")}`; };
/** With its tenth, for the ends of a part. */
export const fineClock = seconds => { const all = Math.max(0, Math.round(seconds * 10)); return `${Math.floor(all / 600)}:${String(Math.floor(all / 10) % 60).padStart(2, "0")}.${all % 10}`; };
export const keyWords = steps => !steps ? "As recorded" : `${Math.abs(steps)} ${Math.abs(steps) === 1 ? "half step" : "half steps"} ${steps > 0 ? "higher" : "lower"}`;

/** `[from, to]` in seconds, in order, inside the song and long enough to be heard, or null. */
export function partOf(a, b, length) {
  if (![a, b, length].every(Number.isFinite)) return null; let from = Math.max(0, Math.min(a, b)), to = Math.min(length, Math.max(a, b));
  if (to - from < SHORTEST) { to = Math.min(length, from + SHORTEST); from = Math.max(0, to - SHORTEST); } return to - from < SHORTEST - 1e-6 || to - from >= length - .05 ? null : [from, to];
}
/** Where in the song it is `gone` seconds after a moment. */
export function placeAfter(from, gone, speed, part) { const at = from + gone * speed; return part && at >= part[1] ? part[0] + (at - part[1]) % (part[1] - part[0]) : at; }

/** How loud each of `many` slices of the song is, 0 to 1, the loudest being 1. */
export function heights(channels, many) {
  const length = channels[0].length, out = new Float32Array(many); let top = 0;
  for (let nr = 0; nr < many; nr++) { const from = Math.floor(nr * length / many), to = Math.max(from + 1, Math.floor((nr + 1) * length / many)), step = Math.max(1, Math.floor((to - from) / 400)); let sum = 0, count = 0; for (const channel of channels) for (let i = from; i < to; i += step) { sum += channel[i] ** 2; count++; } out[nr] = Math.sqrt(sum / count); if (out[nr] > top) top = out[nr]; }
  if (top) for (let nr = 0; nr < many; nr++) out[nr] /= top; return out;
}

/** A sound file of 16-bit samples. */
export function wavFile(samples, channels, rate) {
  const size = samples.length * 2, head = new DataView(new ArrayBuffer(44)), word = (at, text) => { for (let i = 0; i < 4; i++) head.setUint8(at + i, text.charCodeAt(i)); };
  word(0, "RIFF"); head.setUint32(4, 36 + size, true); word(8, "WAVE"); word(12, "fmt "); head.setUint32(16, 16, true); head.setUint16(20, 1, true); head.setUint16(22, channels, true); head.setUint32(24, rate, true); head.setUint32(28, rate * channels * 2, true); head.setUint16(32, channels * 2, true); head.setUint16(34, 16, true); word(36, "data"); head.setUint32(40, size, true);
  const out = new Uint8Array(44 + size); out.set(new Uint8Array(head.buffer)); out.set(new Uint8Array(samples.buffer, samples.byteOffset, size), 44); return out;
}
/** How a file of so many seconds can be saved: in two channels, in one, or not at all. */
export const fits = (seconds, channels) => seconds * RATE * 2 * channels <= SAVE_LIMIT ? channels : seconds * RATE * 2 <= SAVE_LIMIT ? 1 : 0;
export const fileName = (name, speed, steps) => `${name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Song"}${speed !== 100 ? ` ${speed}%` : ""}${steps ? ` ${steps > 0 ? "+" : "-"}${Math.abs(steps)}` : ""}.wav`;

/* ---- What is remembered: the settings of a song, never its sound ---- */
const clean = row => {
  if (!row || typeof row.name !== "string" || !row.name || !(row.length > 0)) return null; const part = row.part && partOf(row.part[0], row.part[1], row.length);
  return { name: row.name.slice(0, 120), length: row.length, speed: heldSpeed(row.speed), steps: heldKey(row.steps), part: part || null };
};
export function createPractices(storage) {
  let songs = []; try { const all = JSON.parse(storage?.getItem(PRACTICE_KEY) ?? "null"); if (Array.isArray(all?.songs)) songs = all.songs.map(clean).filter(Boolean).slice(0, MOST_SONGS); } catch { /* Then nothing is known. */ }
  const same = (row, name, length) => row.name === name.slice(0, 120) && Math.abs(row.length - length) < .2;
  return Object.freeze({
    get all() { return songs; }, find: (name, length) => songs.find(row => same(row, name, length)) ?? null,
    /** A song left as it was recorded is not worth a line. */
    keep(row) { const next = clean(row); if (!next) return; const rest = songs.filter(one => !same(one, next.name, next.length)); songs = next.speed === 100 && !next.steps && !next.part ? rest : [next, ...rest].slice(0, MOST_SONGS); try { if (songs.length) storage?.setItem(PRACTICE_KEY, JSON.stringify({ songs })); else storage?.removeItem(PRACTICE_KEY); } catch { /* It holds until the page is closed. */ } },
    forget() { songs = []; storage?.removeItem(PRACTICE_KEY); },
  });
}
