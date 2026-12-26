/**
 * BEAT-MAKER-1: a beat as plain data. Sixteen steps to a bar, eight sounds and
 * eight notes. A mood gives each of the four bars its chord; all of them use
 * the same seven notes, and the tune only five of those, so nothing that is
 * pressed can sound wrong.
 */
export const STEPS = 16, BARS = 4, SLOWEST = 50, FASTEST = 200, MOST_BEATS = 24, SWING = 60, BEATS_KEY = "athena.beats.v1";
export const ROWS = Object.freeze({ kick: "Kick", snare: "Snare", clap: "Clap", hat: "Hi-hat", cymbal: "Cymbal", wood: "Wood", bass: "Bass", chords: "Chords" });
/** The tune's notes, the highest on top, as MIDI numbers: C, D, E, G, A. */
export const NOTES = Object.freeze([76, 74, 72, 69, 67, 64, 62, 60]);
const NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
export const noteName = (nr, shift = 0) => NAMES[(NOTES[nr] + shift + 120) % 12];
export const KITS = Object.freeze({ soft: "Soft", room: "Classic", club: "Club", deep: "Deep" });
/** The chord of each bar, by its lowest note, with the notes above it. */
export const MOODS = Object.freeze({
  happy: { name: "Happy", bars: [[48, 0, 4, 7], [43, 0, 4, 7], [45, 0, 3, 7], [41, 0, 4, 7]] },
  longing: { name: "Longing", bars: [[45, 0, 3, 7], [41, 0, 4, 7], [48, 0, 4, 7], [43, 0, 4, 7]] },
  warm: { name: "Mellow", bars: [[50, 0, 3, 7, 10], [43, 0, 4, 7, 10], [48, 0, 4, 7, 11], [45, 0, 3, 7, 10]] },
  dark: { name: "Dark", bars: [[45, 0, 3, 7], [45, 0, 3, 7], [41, 0, 4, 7], [40, 0, 3, 7]] },
  steady: { name: "One chord", bars: [[45, 0, 3, 7, 10], [45, 0, 3, 7, 10], [45, 0, 3, 7, 10], [45, 0, 3, 7, 10]] },
});
const style = (name, bpm, swing, kit, mood, rows, tune) => Object.freeze({ name, bpm, swing, kit, mood, rows: Object.freeze(rows), tune: Object.freeze(tune) });
// A tune is [step, note] pairs; the notes count from the top.
export const STYLES = Object.freeze({
  lofi: style("Lo-fi", 78, 32, "soft", "warm", { kick: "x......x..x.....", snare: "....x.......x...", hat: "x.x.x.x.x.x.x.x.", wood: ".......x......x.", bass: "x......x..x.....", chords: "x.........x....." }, [[2, 2], [4, 1], [6, 3], [11, 4], [14, 3]]),
  hiphop: style("Hip-hop", 90, 22, "room", "dark", { kick: "x..x...x..x.....", snare: "....x.......x...", hat: "x.x.x.x.x.xxx.x.", cymbal: "..............x.", bass: "x..x...x..x.....", chords: "x.......x......." }, [[0, 5], [3, 4], [6, 3], [10, 5], [12, 6]]),
  trap: style("Trap", 140, 0, "deep", "dark", { kick: "x.....x...x.....", clap: "........x.......", hat: "x.x.x.xxx.x.xxxx", cymbal: "..............x.", bass: "x.....x...x.....", chords: "x..............." }, [[0, 0], [4, 2], [6, 3], [12, 5]]),
  house: style("House", 124, 8, "club", "longing", { kick: "x...x...x...x...", clap: "....x.......x...", hat: "x.xxx.xxx.xxx.xx", cymbal: "..x...x...x...x.", bass: "..x...x...x..xx.", chords: "x..x..x...x..x.." }, []),
  disco: style("Disco", 118, 0, "club", "longing", { kick: "x...x...x...x...", snare: "....x.......x...", hat: "xx.xxx.xxx.xxx.x", cymbal: "..x...x...x...x.", bass: "x.x.x.x.x.x.x.x.", chords: "...x..x....x..x." }, [[0, 2], [3, 1], [6, 0], [10, 1], [12, 3]]),
  rock: style("Rock", 122, 0, "room", "happy", { kick: "x......xx.x.....", snare: "....x.......x...", hat: "x.x.x.x.x.x.x.x.", bass: "x.x.x.x.x.x.x.x.", chords: "x.....x.x......." }, []),
  reggaeton: style("Reggaeton", 94, 0, "deep", "longing", { kick: "x...x...x...x...", snare: "...x..x....x..x.", hat: "x.x.x.x.x.x.x.x.", bass: "x..x..x.x..x..x.", chords: "x......." + "x......." }, [[3, 3], [6, 2], [8, 1], [11, 2], [14, 3]]),
  funk: style("Funk", 104, 14, "room", "steady", { kick: "x.x....x..x..x..", snare: "....x..x.x..x...", hat: "xxxxxxxxxxxxxx.x", cymbal: "..............x.", bass: "x.x....x..xx.x..", chords: "...x..x....x...." }, []),
  drumbass: style("Drum and bass", 172, 0, "club", "dark", { kick: "x.........x.....", snare: "....x.......x...", hat: "x.x.x.x.x.x.x.x.", wood: ".......x.x......", bass: "x.....x...x.....", chords: "x..............." }, [[0, 3], [8, 2]]),
});

const blank = () => "................";
const rowsOf = rows => Object.fromEntries(Object.keys(ROWS).map(id => [id, rows[id] ?? blank()]));
const tuneOf = pairs => NOTES.map((_, nr) => [...blank()].map((_, step) => pairs.some(([at, note]) => at === step && note === nr) ? "x" : ".").join(""));
/** A beat of its own in this style, or an empty one. */
export function newBeat(id = null) {
  const from = STYLES[id]; return { style: from ? id : null, bpm: from?.bpm ?? 100, swing: from?.swing ?? 0, shift: 0, kit: from?.kit ?? "room", mood: from?.mood ?? "happy", rows: rowsOf(from?.rows ?? {}), tune: tuneOf(from?.tune ?? []), off: [] };
}
export const isEmpty = beat => ![...Object.values(beat.rows), ...beat.tune].some(row => row.includes("x"));
export const withStep = (row, step, on) => row.slice(0, step) + (on ? "x" : ".") + row.slice(step + 1);
export const held = bpm => Math.min(FASTEST, Math.max(SLOWEST, Math.round(bpm)));

/** Something new in the same style: another tune, other chords, a few hits moved. The beat that carries it stays. */
export function surprise(beat, random = Math.random) {
  const pick = list => list[Math.floor(random() * list.length) % list.length], from = STYLES[beat.style] ?? STYLES[pick(Object.keys(STYLES))], next = { ...beat, rows: rowsOf(from.rows) };
  const moods = Object.keys(MOODS).filter(id => id !== beat.mood); next.mood = pick(moods); next.shift = pick([-3, -2, 0, 0, 2, 3]);
  const free = (row, steps, chance) => { for (const step of steps) if (random() < chance) next.rows[row] = withStep(next.rows[row], step, next.rows[row][step] !== "x"); };
  free("kick", [3, 6, 7, 10, 11, 14, 15], .22); free("hat", [1, 5, 9, 13, 15], .25); free("wood", [2, 3, 7, 11, 14], .22); free("bass", [3, 7, 10, 14], .3);
  // The tune walks to a note near by, mostly on the even steps, and leaves room to breathe.
  const pairs = []; let note = 2 + Math.floor(random() * 4);
  for (let step = 0; step < STEPS; step++) if (random() < (step % 4 === 0 ? .5 : step % 2 ? .1 : .42)) { note = Math.min(NOTES.length - 1, Math.max(0, note + pick([-2, -1, -1, 0, 1, 1, 2]))); pairs.push([step, note]); }
  if (pairs.length < 2) pairs.push([0, 3], [6, 2], [10, 4]); next.tune = tuneOf(pairs); return next;
}

/** Seconds from the start of a bar to a step. Swing holds every second one back. */
export const stepTime = (beat, step) => { const long = 60 / beat.bpm / 4; return long * (step + (step % 2 ? beat.swing / 100 * .66 : 0)); };
export const barTime = beat => 240 / beat.bpm;
/** How many steps until the same row sounds again, going around the end of the bar. */
const until = (row, step) => { for (let gap = 1; gap < STEPS; gap++) if (row[(step + gap) % STEPS] === "x") return gap; return STEPS; };
/**
 * What sounds on one step of one bar.
 * @returns {{ drums: string[], bass: null | { note, steps }, chord: null | { notes, steps }, tune: { note, steps }[] }}
 */
export function soundsAt(beat, bar, step) {
  const on = id => !beat.off.includes(id) && beat.rows[id][step] === "x", [low, ...above] = MOODS[beat.mood].bars[bar % BARS], shift = beat.shift, root = low + shift;
  return {
    drums: ["kick", "snare", "clap", "hat", "cymbal", "wood"].filter(on),
    bass: on("bass") ? { note: root - 12, steps: Math.min(4, until(beat.rows.bass, step)) } : null,
    // Chords are kept around the middle, so one doesn't jump far from the last.
    chord: on("chords") ? { notes: above.map(up => { let note = root + up; while (note < 55 + shift) note += 12; while (note > 66 + shift) note -= 12; return note; }).sort((a, b) => a - b), steps: Math.min(STEPS, until(beat.rows.chords, step)) } : null,
    tune: beat.off.includes("tune") ? [] : NOTES.flatMap((note, nr) => beat.tune[nr][step] === "x" ? [{ note: note + shift, steps: Math.min(4, until(beat.tune[nr], step)) }] : []),
  };
}

/* ---- What is kept ---- */
const row = value => typeof value === "string" && /^[x.]{16}$/.test(value) ? value : blank(), number = (value, low, high, other) => Number.isFinite(value) ? Math.min(high, Math.max(low, Math.round(value))) : other;
/** Anything read from storage is looked through; what is not a beat is left out. */
export function cleanBeat(raw) {
  if (!raw || typeof raw !== "object" || !raw.rows || typeof raw.rows !== "object") return null;
  return { style: Object.hasOwn(STYLES, raw.style ?? "") ? raw.style : null, bpm: number(raw.bpm, SLOWEST, FASTEST, 100), swing: number(raw.swing, 0, SWING, 0), shift: number(raw.shift, -6, 6, 0), kit: Object.hasOwn(KITS, raw.kit ?? "") ? raw.kit : "room", mood: Object.hasOwn(MOODS, raw.mood ?? "") ? raw.mood : "happy",
    rows: Object.fromEntries(Object.keys(ROWS).map(id => [id, row(raw.rows[id])])), tune: NOTES.map((_, nr) => row(raw.tune?.[nr])), off: Array.isArray(raw.off) ? [...Object.keys(ROWS), "tune"].filter(id => raw.off.includes(id)) : [] };
}
export function load(storage) {
  try { const raw = JSON.parse(storage.getItem(BEATS_KEY) ?? "null"), beats = Array.isArray(raw?.beats) ? raw.beats.map(cleanBeat).filter(Boolean).slice(0, MOST_BEATS) : []; return { beats, at: Math.min(Math.max(0, beats.length - 1), number(raw?.at, 0, MOST_BEATS, 0)) }; } catch { return { beats: [], at: 0 }; }
}
export function keep(storage, { beats, at }) { try { if (beats.length) storage.setItem(BEATS_KEY, JSON.stringify({ beats, at })); else storage.removeItem(BEATS_KEY); return true; } catch { return false; } }
export function forget(storage) { try { storage.removeItem(BEATS_KEY); } catch { /* Nothing was kept. */ } return { beats: [], at: 0 }; }
/** "Lo-fi", and "Lo-fi 2" for the second of its kind. */
export function titleOf(beats, beat, words = text => text) {
  const same = beats.filter(one => one.style === beat.style), name = beat.style ? words(STYLES[beat.style].name) : words("My beat"), nr = same.indexOf(beat); return nr > 0 ? `${name} ${nr + 1}` : name;
}
