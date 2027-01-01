/**
 * MUSIC-2: the pieces Athena plays. No sound, no page.
 *
 * A piece is a list of notes: { at, long } in seconds, { pitch } as a MIDI
 * number, { force } from 0 to 1, { on } the instrument and { side } from -1
 * (left) to 1 (right). Two kinds:
 *
 * - Moods she composes herself. The same seed gives the same piece, another
 *   seed a new one: a theme of two answering phrases, a middle part and the
 *   theme again, over chords that lead home.
 * - Classics. Every composer here died long ago, so the music belongs to
 *   everybody; the settings are our own.
 */
import { instrumentById, readTune, tuneById, tuneNotes } from "./instrument-source.mjs";
import { SOUNDS } from "./music-sounds.mjs";

const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
/** Chance that can be repeated: the same seed, the same row of numbers. */
export function chance(seed) { let a = seed >>> 0; return () => { a = a + 0x6d2b79f5 >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/** From beats to seconds, the way a player breathes: a little slower where a
 *  phrase ends, and slower still at the end of the piece. */
export function breathing(beats, bpm, { phrase = 16, give = 0.05, last = 8 } = {}) {
  const STEP = 0.25, times = [0]; for (let b = 0; b < beats + 8; b += STEP) {
    const left = phrase - b % phrase, end = beats - b; let slow = 1; if (left <= 2) slow += give * (1 - left / 2.5); if (end <= last) slow += 0.45 * (1 - Math.max(0, end) / last) ** 1.4; times.push(times.at(-1) + STEP * 60 / bpm * slow);
  }
  return beat => { const k = Math.max(0, Math.min(times.length - 1.001, beat / STEP)), i = Math.floor(k); return times[i] + (times[i + 1] - times[i]) * (k - i); };
}
/** Collects notes in beats and gives them in seconds, a touch uneven as hands are. */
function player(beats, bpm, seed, breath) {
  const when = breathing(beats, bpm, breath), roll = chance(seed ^ 0x5bd1), notes = [];
  return {
    put(beat, long, pitch, force, on, side = 0) {
      const { low, high } = instrumentById(on); while (pitch < low - 1) pitch += 12; while (pitch > high + 1) pitch -= 12;
      const at = when(beat), slip = on === "cello" || on === "flute" ? 0 : (roll() - 0.5) * 0.016, end = when(beat + long);
      notes.push({ at: Math.max(0, at + slip), long: end - at, pitch, force: Math.max(0.05, Math.min(1, force * (0.93 + roll() * 0.14))), on, side });
    },
    /** A bow is drawn anew before its recording ends. */
    bow(beat, long, pitch, force, side = 0.2) { const step = 2.4 * bpm / 60, parts = Math.ceil(long / step - 0.01); for (let i = 0; i < parts; i++) this.put(beat + i * long / parts, long / parts * 1.06, pitch, force * (i ? 0.86 : 1), "cello", side); },
    done: () => notes.sort((a, b) => a.at - b.at),
  };
}

// --- Moods.
// Chords are steps of the scale: 0 is home. A theme is two phrases of four
// chords, the first left open, the second closed.
const MOODS = {
  sea: { bpm: 60, key: 50, scale: "major", theme: [[0, 5, 3, 4], [0, 2, 3, 0]], bridge: [[3, 4, 2, 5], [1, 3, 4, 4]], lead: "flute", other: "cello", bed: "waves",
    form: [["intro", 4], ["theme", 8], ["theme", 8, "piano"], ["bridge", 8], ["theme", 8], ["outro", 4]] },
  night: { bpm: 56, key: 45, scale: "minor", theme: [[0, 5, 2, 6], [0, 3, 5, 0]], bridge: [[3, 6, 2, 5], [3, 0, 5, 6]], lead: "piano", other: "cello", bed: "stars",
    form: [["intro", 4], ["theme", 8], ["bridge", 8], ["theme", 8, "flute"], ["bridge", 8], ["theme", 8], ["outro", 4]] },
  morning: { bpm: 92, key: 55, scale: "major", theme: [[0, 4, 5, 3], [0, 3, 4, 0]], bridge: [[5, 3, 0, 4], [1, 3, 4, 4]], lead: "flute", other: "piano", bed: "strings",
    form: [["intro", 4], ["theme", 8], ["theme", 8, "piano"], ["bridge", 8], ["theme", 8], ["bridge", 8, "cello"], ["theme", 8], ["theme", 8, "piano"], ["outro", 4]] },
  focus: { bpm: 80, key: 53, scale: "major", theme: [[0, 2, 5, 3], [0, 2, 3, 3]], bridge: [[1, 5, 3, 0], [1, 5, 3, 4]], lead: "", other: "", bed: "pulse",
    form: [["intro", 4], ["theme", 8], ["theme", 8], ["bridge", 8], ["theme", 8], ["bridge", 8], ["theme", 8], ["theme", 8], ["outro", 4]] },
};
const RHYTHMS = [[1.5, 0.5, 2], [1, 1, 2], [2, 1, 1], [3, 1], [1, 0.5, 0.5, 2], [2, 2]];
const mod = (n, m) => ((n % m) + m) % m;

/** Eight bars that sing: a short thought, the same thought moved to another
 *  chord, and a rest; then the answer, which comes home. */
export function melody(roll, chords, { from = 2 } = {}) {
  const pick = list => list[Math.floor(roll() * list.length)], bars = [pick(RHYTHMS), pick(RHYTHMS)], turns = bars.map(r => r.map(() => pick([-2, -1, -1, 1, 1, 2])));
  const notes = []; let at = from;
  chords.forEach((root, bar) => {
    const chord = d => [0, 2, 4].includes(mod(d - root, 7)), toChord = d => { for (const off of [0, 1, -1, 2, -2]) if (chord(d + off)) return d + off; return d; };
    if (bar % 4 === 3) { // a long note, and at the very end the chord's own
      let d = toChord(at); if (bar === chords.length - 1) for (let k = 0; k < 7; k++) { const near = [at - k, at + k].find(x => mod(x - root, 7) === 0); if (near !== undefined) { d = near; break; } }
      notes.push({ beat: bar * 4, long: bar === chords.length - 1 ? 4 : 3, step: d }); at = d; return;
    }
    const which = bar % 4 === 1 ? 1 : 0; let beat = 0;
    bars[which].forEach((long, i) => {
      let turn = turns[which][i]; if (at + turn > 9) turn = -Math.abs(turn); if (at + turn < 0) turn = Math.abs(turn);
      const d = beat % 2 === 0 ? toChord(at + turn) : at + turn; notes.push({ beat: bar * 4 + beat, long, step: d }); at = d; beat += long;
    });
  });
  return notes;
}
export function compose(id, seed) {
  const mood = MOODS[id], roll = chance(seed), scale = SCALES[mood.scale], beats = mood.form.reduce((sum, [, bars]) => sum + bars * 4, 0), hands = player(beats, mood.bpm, seed, {});
  const key = mood.key + [0, 0, 2, -2, 3][Math.floor(roll() * 5)], pitch = d => key + 12 * Math.floor(d / 7) + scale[mod(d, 7)];
  const parts = { theme: mood.theme.flat(), bridge: mood.bridge.flat(), intro: mood.theme[0], outro: [mood.scale === "major" ? 3 : 5, mood.scale === "major" ? 4 : 3, 0, 0] };
  const tunes = { theme: melody(roll, parts.theme), bridge: melody(roll, parts.bridge, { from: 4 }) }; let bar = 0, heard = 0;
  /** The tones of a chord from a given height up. */
  const tones = (root, low, count, rich = false) => { const steps = rich ? [0, 2, 4, 6] : [0, 2, 4], list = []; for (let d = root - 21; list.length < count; d++) if (steps.includes(mod(d - root, 7)) && pitch(d) >= low) list.push(pitch(d)); return list; };
  const bass = root => { let p = pitch(root); while (p > 47) p -= 12; while (p < 36) p += 12; return p; };
  mood.form.forEach(([part, bars, by], turn) => {
    const chords = parts[part], first = bar, loud = part === "intro" || part === "outro" ? 0.8 : part === "bridge" ? 1.08 : 0.9 + 0.05 * heard, full = turn > 1 && part !== "outro";
    for (let i = 0; i < bars; i++, bar++) {
      const root = chords[i % chords.length], at = bar * 4, swell = loud * (0.9 + 0.16 * Math.sin(Math.PI * (i % 4 + 0.5) / 4)), end = part === "outro" && i === bars - 1;
      if (end) { tones(0, bass(0), 6).forEach((p, k) => hands.put(at + k * 0.18, 4, p, 0.4 - k * 0.02, mood.bed === "strings" ? "guitar" : mood.bed === "waves" ? "harp" : "piano", -0.2 + k * 0.08)); hands.bow(at, 4, bass(0), 0.4); continue; }
      if (mood.bed === "waves") {
        const t = tones(root, 48, 6, roll() < 0.45); [0, 1, 2, 3, 4, 3, 2, 1].forEach((k, n) => hands.put(at + n / 2, 2.2, t[k + (n === 4 && i % 2 ? 1 : 0)], (n ? 0.31 : 0.42) * swell, "harp", -0.35 + k * 0.1));
        if (part !== "intro") hands.bow(at, 4, bass(root), 0.42 * swell); if (full && i % 4 === 3) tones(root, 79, 3).forEach((p, n) => hands.put(at + 2 + n / 3, 2, p, 0.4, "harp", 0.4));
      } else if (mood.bed === "stars") {
        const t = tones(root, 55, 3, true); hands.put(at, 4, bass(root), 0.44 * swell, "piano", -0.25); hands.put(at + 1, 3, bass(root) + 12, 0.24 * swell, "piano", -0.15); t.forEach((p, n) => hands.put(at + 2 + n * 0.06, 2, p, 0.27 * swell, "piano", 0.05 + n * 0.08));
        if (full) hands.bow(at, 4, bass(root), 0.34 * swell); if (part !== "intro" && i % 4 === 3) tones(root, 72, 4).forEach((p, n) => hands.put(at + 2.5 + n / 4, 2.5, p, 0.42, "harp", 0.45 - n * 0.1));
      } else if (mood.bed === "strings") {
        const t = tones(root, 50, 5); [0, 2, 3, 2, 4, 2, 3, 2].forEach((k, n) => hands.put(at + n / 2, 1.4, t[k], (n % 4 ? 0.34 : 0.48) * swell, "guitar", -0.3)); hands.put(at, 2, bass(root), 0.44 * swell, "guitar", -0.1);
        if (full) hands.bow(at, 4, bass(root), 0.4 * swell); if (full && heard % 2 === 0) [0, 2, 1].forEach((k, n) => hands.put(at + 2 + n / 2, 1, tones(root, 84, 3)[k], 0.3, "xylophone", 0.4));
      } else {
        const t = tones(root, 57, 4, i % 4 > 1), low = bass(root); hands.put(at, 4, low, 0.42 * swell, "piano", -0.3); hands.put(at + 2, 2, low + 7, 0.26 * swell, "piano", -0.25);
        for (let n = 0; n < 8; n++) hands.put(at + n / 2, 0.9, t[[0, 2, 1, 3, 0, 2, 3, 1][n]], (n % 3 ? 0.25 : 0.36) * swell, "piano", n % 2 ? 0.25 : 0);
        if (part !== "intro") hands.bow(at, 4, low + (full && i % 2 ? 12 : 0), 0.3 * swell); if (full && i % 2 === 0) hands.put(at, 4, tones(root, 77, 2)[i % 4 ? 1 : 0], 0.46, "harp", 0.4);
      }
    }
    const lead = by ?? (part === "bridge" ? mood.other : mood.lead), tune = tunes[part]; if (!lead || !tune) return;
    const lift = lead === "cello" ? pitch(0) >= 50 ? 0 : 12 : lead === "piano" ? (key >= 53 ? 12 : 24) : key >= 53 ? 12 : 24;
    for (const n of tune) { const strong = 0.5 + 0.14 * Math.sin(Math.PI * (n.beat % 16) / 16) + (n.beat % 4 === 0 ? 0.05 : 0); if (lead === "cello") hands.bow(first * 4 + n.beat, n.long, pitch(n.step) + lift, strong * 1.1, 0.1); else hands.put(first * 4 + n.beat, n.long * 0.98, pitch(n.step) + lift, strong * (lead === "piano" ? 1.1 : 1), lead, lead === "flute" ? 0.12 : 0.15); }
    if (part === "theme") heard++;
  });
  return hands.done();
}

// --- Classics.
// Bach's first prelude: every bar one chord of five notes, played twice.
const PRELUDE = "60 64 67 72 76|60 62 69 74 77|59 62 67 74 77|60 64 67 72 76|60 64 69 76 81|60 62 66 69 74|59 62 67 74 79|59 60 64 67 72|57 60 64 67 72|50 57 62 66 72|55 59 62 67 71|55 58 64 67 73|53 57 62 69 74|53 56 62 65 71|52 55 60 67 72|52 53 57 60 65|50 53 57 60 65|43 50 55 59 65|48 52 55 60 64|48 55 58 60 64|41 53 57 60 64|42 48 57 60 63|44 53 59 60 62|43 53 55 59 62|43 52 55 60 64|43 50 55 60 65|43 50 55 59 65|43 51 57 60 66|43 52 55 60 67|43 50 55 60 65|43 50 55 59 65|36 48 55 58 64";
export const PRELUDE_BARS = Object.freeze(PRELUDE.split("|").map(bar => bar.split(" ").map(Number)));
function prelude() {
  const hands = player(140, 66, 846, { phrase: 16, give: 0.04, last: 10 }), arc = bar => 0.40 + 0.12 * Math.sin(Math.PI * ((bar + 1) % 11) / 11) + (bar > 19 && bar < 32 ? 0.05 : 0);
  PRELUDE_BARS.forEach((notes, bar) => { for (const half of [0, 2]) { const at = bar * 4 + half, f = arc(bar) * (half ? 0.94 : 1); hands.put(at, 2, notes[0], f * 1.06, "piano", -0.2); hands.put(at + 0.25, 1.75, notes[1], f * 0.86, "piano", -0.1); [2, 3, 4, 2, 3, 4].forEach((k, n) => hands.put(at + 0.5 + n / 4, 1.2, notes[k], f * (k === 4 ? 0.92 : 0.78), "piano", k * 0.07)); } });
  const run = (at, low, line, f) => { low.forEach(([p, off, long]) => hands.put(at + off, long, p, f, "piano", -0.15)); line.forEach((p, n) => hands.put(at + 0.5 + n / 4, 1, p, f * (0.95 - n * 0.012), "piano", 0.12)); };
  run(128, [[36, 0, 4], [48, 0.25, 3.7]], [53, 57, 60, 65, 60, 57, 60, 57, 53, 57, 53, 50, 53, 50], 0.42); run(132, [[36, 0, 4], [47, 0.25, 3.7]], [67, 71, 74, 77, 74, 71, 74, 71, 67, 71, 62, 65, 64, 62], 0.40);
  [36, 48, 64, 67, 72].forEach((p, n) => hands.put(136 + n * 0.09, 6, p, 0.42, "piano", -0.2 + n * 0.1)); return hands.done();
}
// Pachelbel's canon: eight chords go round, and three voices play one tune, each two bars after the last.
const GROUND = [50, 45, 47, 42, 43, 38, 43, 45], CANON = ["4f#5 e d c# b4 a b c#5", "4d5 c# b4 a g f# g e", "2d4 f# a g f# d f# e d b3 d4 a g b a g", "2f#4 d e c#5 d f# a a4 b g a f# d d5 3d 1c#",
  "1d5 c# d d4 c# a e f# d d5 c# b4 c#5 f# a b g f# e g f# e d c# b4 a g f# e g f# e", "1d4 e f# g a e a g f# b a g a g f# e d b3 b4 c#5 d c# b4 a g f# e b a b a g", "4f#5 e d c# b4 a b c#5"];
export const CANON_TURNS = Object.freeze(CANON.map(text => readTune(text))), CANON_GROUND = Object.freeze(GROUND);
function canon() {
  const rounds = 1 + CANON.length + 2, beats = rounds * 8 + 4, hands = player(beats, 58, 1680, { phrase: 8, give: 0.02, last: 6 });
  const thirds = [4, 4, 3, 3, 4, 4, 4, 4];
  for (let round = 0; round < rounds; round++) GROUND.forEach((low, k) => {
    const at = round * 8 + k, f = 0.36 + 0.02 * Math.min(round, 6); hands.bow(at, 1, low, f + 0.06, -0.2);
    if (round > 0) [low + 12, low + 19, low + 12 + thirds[k] + 12, low + 19].forEach((p, n) => hands.put(at + n / 4, 1, p, (n ? 0.2 : 0.28) + 0.01 * round, "harp", -0.45 + n * 0.1));
  });
  [["flute", 0.05, 0.5], ["piano", 0.35, 0.44], ["guitar", -0.35, 0.72]].forEach(([on, side, f], voice) => CANON_TURNS.forEach(({ notes }, turn) => { for (const n of notes) hands.put(8 * (1 + voice + turn) + n.at / 4, n.long / 4 * (on === "flute" ? 0.98 : 1.3), n.pitch, f * (0.94 + 0.02 * turn) * (n.at % 4 ? 0.9 : 1), on, side); }));
  [38, 45, 50, 57, 62, 66, 69, 74].forEach((p, n) => hands.put(rounds * 8 + n * 0.07, 4, p, 0.42 - n * 0.02, n < 2 ? "piano" : "harp", -0.3 + n * 0.08)); hands.bow(rounds * 8, 4, 38, 0.45); hands.put(rounds * 8, 3.4, 78, 0.5, "flute", 0.05); return hands.done();
}
// Für Elise, its famous first part: the theme twice, the answer and the theme, and that again.
const E_THEME = ["1e5 d# e b4 d5 c", "2a4 1- c e a", "2b4 1- e g# b", "2c5 1- e4 e5 d#", "1e5 d# e b4 d5 c", "2a4 1- c e a", "2b4 1- e c5 b4"], E_LOW = ["6-", "1a2 e3 a 3-", "1e2 e3 g# 3-", "1a2 e3 a 3-", "6-", "1a2 e3 a 3-", "1e2 e3 g# 3-"];
const E_ANSWER = ["3e5 1g4 f5 e", "3d5 1f4 e5 d", "3c5 1e4 d5 c", "2b4 1- e e5 -", "1- e5 e6 - - d#5", "1e5 - - d# e d#"], E_BELOW = ["1c3 g c4 3-", "1g2 g3 b 3-", "1a2 e3 a 3-", "1e2 e3 e4 3-", "6-", "6-"];
function elise() {
  const bars = [], add = (high, low) => bars.push([high, low]), theme = last => { E_THEME.forEach((bar, i) => add(bar, E_LOW[i])); add(last, "1a2 e3 a 3-"); }, answer = () => E_ANSWER.forEach((bar, i) => add(bar, E_BELOW[i]));
  theme("4a4 1e5 d#"); theme("3a4 1b c5 d"); answer(); theme("3a4 1b c5 d"); answer(); theme("6a4");
  const beats = bars.length * 1.5 + 0.5, hands = player(beats, 72, 59, { phrase: 12, give: 0.09, last: 5 }), lead = 0.5; for (const [n, p] of [76, 75].entries()) hands.put(n / 4, 0.3, p, 0.36, "piano", 0.12);
  bars.forEach(([high, low], bar) => { const f = 0.42 + 0.08 * Math.sin(Math.PI * (bar % 8) / 8); for (const n of readTune(high).notes) hands.put(lead + bar * 1.5 + n.at / 4, Math.max(0.3, n.long / 4 * 1.1), n.pitch, f * (n.at ? 0.94 : 1.06), "piano", 0.12); for (const n of readTune(low).notes) hands.put(lead + bar * 1.5 + n.at / 4, 1.1, n.pitch, f * 0.74, "piano", -0.18); });
  return hands.done();
}
/** A tune from the teaching book as a small concert piece: first alone, then with everyone. */
function arranged(id, { bpm, first, second, bed }) {
  const { melody: tune, long } = tuneNotes(id), chords = []; { let at = 0, size = 16; for (const word of tuneById(id).chords.trim().split(/\s+/)) { const [, n, root, minor] = /^(\d+)?(-|[A-G])(m)?$/.exec(word); if (n) size = Number(n); if (root !== "-") chords.push({ at, long: size, root: { C: 48, D: 50, E: 52, F: 53, G: 43, A: 45, B: 47 }[root], third: minor ? 3 : 4 }); at += size; } }
  const whole = Math.ceil(long / 4), beats = 4 + whole * 2 + 6, hands = player(beats, bpm, long, { phrase: 16, give: 0.05, last: 7 }), after = chords[0];
  for (const n of [0, 1, 2, 3]) hands.put(n, 2, [after.root, after.root + 7, after.root + 12, after.root + 12 + after.third][n], 0.32, bed, -0.3 + n * 0.1);
  for (const [turn, lead] of [first, second].entries()) {
    const from = 4 + turn * whole;
    for (const n of tune) { const f = (0.5 + 0.08 * Math.sin(Math.PI * (n.at % 64) / 64)) * (turn ? 1.06 : 1), beat = from + n.at / 4; const place = instrumentById(lead), p = lead === "cello" ? n.pitch - (n.pitch > 71 ? 12 : 0) : n.pitch + (n.pitch < place.low ? 12 : 0); if (lead === "cello") hands.bow(beat, n.long / 4, p, f * 1.35, 0.1); else hands.put(beat, n.long / 4 * 1.05, p, f, lead, 0.12); if (turn && lead !== "piano") hands.put(beat, n.long / 4, n.pitch, f * 0.55, "piano", 0.25); }
    for (const c of chords) { const at = from + c.at / 4, size = c.long / 4, t = [c.root, c.root + 7, c.root + 12, c.root + 12 + c.third, c.root + 19]; hands.bow(at, size, c.root < 48 ? c.root : c.root - 12, turn ? 0.42 : 0.3); for (let n = 0; n < size * 2; n++) hands.put(at + n / 2, 1.8, t[[0, 1, 2, 3, 4, 3, 2, 1][n % 8]], (n % 8 ? 0.25 : 0.34) * (turn ? 1.1 : 0.9), bed, -0.35 + n % 8 * 0.05); }
  }
  const home = chords.at(-1), at = 4 + whole * 2; [0, 7, 12, 12 + home.third, 19, 24].forEach((step, n) => hands.put(at + n * 0.16, 5, home.root + step, 0.36 - n * 0.02, bed, -0.3 + n * 0.1)); hands.bow(at, 4, home.root < 48 ? home.root : home.root - 12, 0.36); return hands.done();
}

/** What the start page offers. `scene` is the visual a piece begins with, `art` its picture in a list. */
export const PIECES = Object.freeze([
  { id: "sea", own: true, name: "Calm sea", line: "Harp, flute and cello", scene: "aegean", art: "music/cover-sea", words: /\b(?:calm\w*|relax\w*|sooth\w*|soft\w*|peaceful|gentle|slow|quiet|chill|nice|sea|ocean|beach|dinner|yoga|meditat\w*|spa|zen|massage|bath|lyre|harp)\b/ },
  { id: "night", own: true, name: "Night over Olympus", line: "Piano, cello and a few high strings", scene: "constellation", art: "music/cover-night", words: /\b(?:night|sleep\w*|asleep|nap|bed|bedtime|dark|evening|dreamy|sad|moody|stars?)\b/ },
  { id: "morning", own: true, name: "Morning light", line: "Guitar, flute and xylophone", scene: "halo", art: "music/cover-morning", words: /\b(?:morning|happy|party|clean\w*|cook\w*|bright|cheerful|upbeat|sunny|light|wake|breakfast|workout|exercis\w*|gym)\b/ },
  { id: "focus", own: true, name: "Deep focus", line: "A steady piano over long tones", scene: "nebula", art: "music/cover-focus", words: /\b(?:focus|study\w*|work(?:ing)?|homework|concentrat\w*|read\w*|writing|coding|thinking)\b/ },
  { id: "prelude", name: "Prelude in C", by: "Johann Sebastian Bach", line: "Piano", scene: "constellation", art: "music/piano", play: prelude, words: /\bprelude\b|\bbach\b/ },
  { id: "canon", name: "Canon in D", by: "Johann Pachelbel", line: "Flute, piano, guitar, harp and cello", scene: "laurel", art: "toys/violin", play: canon, words: /\bcanon in d\b/ },
  { id: "elise", name: "Für Elise", by: "Ludwig van Beethoven", line: "Piano, the famous first part", scene: "shield", art: "music/rose", play: elise, words: /$^/ },
  { id: "lullaby", name: "Lullaby", by: "Johannes Brahms", line: "Piano, then cello and harp", scene: "aegean", art: "track/sleep", play: () => arranged("lullaby", { bpm: 76, first: "piano", second: "cello", bed: "harp" }), words: /$^/ },
  { id: "greensleeves", name: "Greensleeves", by: "English folk tune", line: "Piano, then flute and cello", scene: "laurel", art: "music/harp", play: () => arranged("greensleeves", { bpm: 84, first: "piano", second: "flute", bed: "harp" }), words: /$^/ },
  { id: "ode", name: "Ode to Joy", by: "Ludwig van Beethoven", line: "Cello, then everyone", scene: "halo", art: "music/trumpet", play: () => arranged("ode", { bpm: 96, first: "cello", second: "flute", bed: "guitar" }), words: /$^/ },
  { id: "grace", name: "Amazing Grace", by: "American folk tune", line: "Flute, then cello and harp", scene: "nebula", art: "music/flute", play: () => arranged("grace", { bpm: 72, first: "flute", second: "cello", bed: "harp" }), words: /$^/ },
].map(Object.freeze));
export const pieceById = id => PIECES.find(p => p.id === id) ?? SOUNDS.find(s => s.id === id) ?? null;
/** The notes of a piece, or which sound to make. A mood is a new one for every seed. */
export const notesOf = (piece, seed = 1) => piece.sound ? { sound: piece.id, seed } : piece.own ? compose(piece.id, seed) : piece.play();
export const instrumentsOf = notes => [...new Set(notes.map(n => n.on))];
