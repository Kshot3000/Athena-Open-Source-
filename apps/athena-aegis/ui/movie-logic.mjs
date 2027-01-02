/**
 * MOVIE-1: the numbers behind Edit videos. Pure: no DOM, no files.
 * A film is a list of clips with a beginning and an end, one piece of music
 * and her voice. movieRequest() is all that ever reaches movie.rs.
 */
export const MOVIE = Object.freeze({ clips: 30, least: .1, words: 1500 });
export const SHAPES = Object.freeze({ wide: "Wide, for a TV or a computer", tall: "Tall, for a phone", square: "Square" });

const two = n => String(n).padStart(2, "0");
/** "0:07.5", "1:02:03.0" */
export function moment(seconds) {
  const tenths = Math.max(0, Math.round(seconds * 10)), s = Math.floor(tenths / 10), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return `${h ? `${h}:${two(m)}` : m}:${two(s % 60)}.${tenths % 10}`;
}
/** Seconds from "1:05", "65", "0:07.5"; null for anything else. */
export function readMoment(text) {
  const hit = /^\s*(?:(?:(\d{1,2}):)?(\d{1,3}):)?(\d{1,5}(?:[.,]\d{1,3})?)\s*$/.exec(String(text ?? ""));
  return hit ? Number(hit[1] ?? 0) * 3600 + Number(hit[2] ?? 0) * 60 + Number(hit[3].replace(",", ".")) : null;
}
export const newCut = clip => ({ ...clip, from: 0, to: clip.seconds, keep: clip.sound, turn: 0, speed: 1, loud: 1 });
/** MOVIE-TURN-1: how fast a clip may run, and what the list on the page offers. */
export const SPEEDS = Object.freeze({ .25: "Quarter speed", .5: "Half speed", 1: "Normal speed", 1.5: "1.5× speed", 2: "2× speed", 4: "4× speed", 8: "8× speed" });
export const SLOWEST = .1, FASTEST = 20;
export const paced = (cut, speed) => ({ ...cut, speed: Math.round(Math.max(SLOWEST, Math.min(FASTEST, speed)) * 100) / 100 });
/** MOVIE-REAL-1: how loud a clip's own sound is, next to how it was filmed. */
export const LOUDS = Object.freeze({ 0: "No sound", .5: "Quieter sound", 1: "Its own sound", 2: "Louder sound", 4: "Much louder sound" });
export const louder = (cut, loud) => ({ ...cut, loud: Math.round(Math.max(.1, Math.min(8, loud)) * 100) / 100 });
/** The clip at another place in the row. */
export function placed(cuts, from, to) { const out = [...cuts], [one] = out.splice(from, 1); out.splice(Math.max(0, Math.min(out.length, to)), 0, one); return out; }
/** A quarter to the right is 90. */
export const turned = (cut, by = 90) => ({ ...cut, turn: ((cut.turn ?? 0) + by + 720) % 360 });
/** Megabytes the finished file may have. */
export const LIMITS = Object.freeze([10, 20, 50, 100]), LARGEST = 4000;
/** The clip with one end moved; the other end stays where it is. */
export function moved(cut, end, at) {
  const to = Math.round(Math.max(0, Math.min(cut.seconds, at)) * 100) / 100;
  return end === "from" ? { ...cut, from: Math.max(0, Math.min(to, cut.to - MOVIE.least)) } : { ...cut, to: Math.min(cut.seconds, Math.max(to, cut.from + MOVIE.least)) };
}
/** Two clips out of one, for cutting out what is between them. */
export function split(cut, at) { return at - cut.from < MOVIE.least || cut.to - at < MOVIE.least ? null : [{ ...cut, to: at }, { ...cut, from: at }]; }
/** The clip without what lies between two moments: one clip, two, or none. */
export function without(cut, from, to) { return [{ ...cut, to: Math.min(cut.to, from) }, { ...cut, from: Math.max(cut.from, to) }].filter(c => c.to - c.from >= MOVIE.least); }
/** How long one clip is in the finished video. */
export const longOf = cut => (cut.to - cut.from) / (cut.speed || 1);
export const lengthOf = cuts => cuts.reduce((sum, c) => sum + longOf(c), 0);
/** The shape most of the first clip already has. */
export function shapeOf(clip) {
  if (!clip) return "wide"; const [w, h] = (clip.turn ?? 0) % 180 ? [clip.height, clip.width] : [clip.width, clip.height];
  return w > h * 1.15 ? "wide" : h > w * 1.15 ? "tall" : "square";
}

export function movieRequest({ cuts, shape, large, soft, music, voice, limit = 0 }, soundOnly = false) {
  const under = (u, volume) => u ? { id: u.id, volume, at: u.at ?? 0 } : null;
  return { clips: cuts.map(c => ({ id: c.id, from: c.from, to: c.to, sound: c.keep && c.sound, turn: c.turn ?? 0, speed: c.speed ?? 1, loud: c.loud ?? 1 })), shape, large, soft, music: under(music, music ? music.volume / 100 : 0), voice: under(voice, 1.15), sound_only: soundOnly, limit: limit || null };
}

/** Her words in pieces her voice can say at once, cut where a sentence ends. */
export function sentences(text, most = 220) {
  const out = [];
  for (const part of String(text ?? "").replace(/\s+/g, " ").trim().match(/[^.!?…]+(?:[.!?…]+["”’)]*|$)\s*/gu) ?? []) {
    let rest = part.trim();
    while (rest.length > most) { const at = Math.max(rest.lastIndexOf(", ", most) + 1, 0) || rest.lastIndexOf(" ", most); const cut = at > 0 ? at : most; out.push(rest.slice(0, cut).trim()); rest = rest.slice(cut).trim(); }
    if (/[\p{L}\p{N}]/u.test(rest)) out.push(rest);
  }
  return out;
}
/** Several 16-bit WAV files of one kind as one, with a short breath between them. */
export function joinWavs(files, breath = .28) {
  const read = bytes => {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); let at = 12, form = null;
    while (at + 8 <= bytes.length) {
      const name = String.fromCharCode(...bytes.subarray(at, at + 4)), long = v.getUint32(at + 4, true);
      if (name === "fmt ") form = { channels: v.getUint16(at + 10, true), rate: v.getUint32(at + 12, true), bits: v.getUint16(at + 22, true) };
      if (name === "data") return { ...form, data: bytes.subarray(at + 8, Math.min(bytes.length, at + 8 + long)) };
      at += 8 + long + long % 2;
    }
    throw new Error("Her voice returned no sound.");
  };
  const parts = files.map(read), { channels, rate, bits } = parts[0], frame = channels * bits / 8, gap = Math.round(rate * breath) * frame;
  const size = parts.reduce((sum, p) => sum + p.data.length, 0) + gap * (parts.length - 1), out = new Uint8Array(44 + size), v = new DataView(out.buffer), word = (at, text) => { for (let i = 0; i < 4; i++) out[at + i] = text.charCodeAt(i); };
  word(0, "RIFF"); v.setUint32(4, 36 + size, true); word(8, "WAVE"); word(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, channels, true); v.setUint32(24, rate, true); v.setUint32(28, rate * frame, true); v.setUint16(32, frame, true); v.setUint16(34, bits, true); word(36, "data"); v.setUint32(40, size, true);
  let at = 44; for (const p of parts) { out.set(p.data, at); at += p.data.length + gap; }
  return out;
}
/** A name for the saved file, from the first clip. */
export const movieName = (cuts, kind) => `${(String(cuts[0]?.name ?? "").replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().replace(/^\.+|[. ]+$/g, "").slice(0, 60) || "My video")}${kind === "mp3" ? " sound" : " edited"}.${kind}`;
export const sizeWords = bytes => bytes < 1e6 ? "under 1 MB" : bytes < 1e9 ? `${Math.round(bytes / 1e6)} MB` : `${(bytes / 1e9).toFixed(1)} GB`;
/** A piece she played for the video, two channels between -1 and 1, as a WAV file. */
export function pieceWav([left, right = left], rate) {
  const out = new Uint8Array(44 + left.length * 4), v = new DataView(out.buffer), word = (at, text) => { for (let i = 0; i < 4; i++) out[at + i] = text.charCodeAt(i); };
  word(0, "RIFF"); v.setUint32(4, out.length - 8, true); word(8, "WAVE"); word(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); word(36, "data"); v.setUint32(40, left.length * 4, true);
  const level = x => Math.round(Math.max(-1, Math.min(1, x)) * 32767);
  for (let i = 0; i < left.length; i++) { v.setInt16(44 + i * 4, level(left[i]), true); v.setInt16(46 + i * 4, level(right[i]), true); }
  return out;
}
