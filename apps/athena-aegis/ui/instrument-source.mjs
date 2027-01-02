import { kept, RegExp } from "./kept-pattern.mjs";
/**
 * PLAY-1: the instruments, the tunes Athena can teach, and what the owner asks
 * for. All tunes are in the public domain. No sound, no page.
 */
export const INSTRUMENTS = Object.freeze([
  { id: "piano", name: "Piano", low: 33, high: 96, home: 48, ring: .3, loud: 1.5, notes: [33, 36, 39, 42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 78, 81, 84, 87, 90, 93, 96, 99] },
  { id: "harp", name: "Harp", low: 36, high: 96, home: 48, ring: 1.6, loud: .62, strings: true, notes: [35, 38, 41, 45, 48, 52, 55, 59, 62, 65, 69, 72, 76, 79, 83, 86, 89, 93, 98] },
  { id: "guitar", name: "Guitar", low: 36, high: 84, home: 48, ring: .7, loud: .6, notes: [38, 42, 45, 49, 52, 55, 59, 63, 66, 69, 73, 76, 79, 82] },
  { id: "xylophone", name: "Xylophone", low: 60, high: 108, home: 60, ring: 1.4, loud: .5, notes: [67, 72, 79, 84, 91, 96, 103, 108] },
  { id: "flute", name: "Flute", low: 60, high: 96, home: 60, ring: .1, loud: .42, notes: [60, 64, 69, 72, 76, 81, 84, 88, 93, 96] },
  { id: "cello", name: "Cello", low: 36, high: 72, home: 36, ring: .16, loud: .5, notes: [36, 39, 43, 46, 49, 52, 55, 58, 61, 64, 67, 71] },
].map(Object.freeze));
export const instrumentById = id => INSTRUMENTS.find(i => i.id === id) ?? INSTRUMENTS[0];

const NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"], STEP = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export const noteName = pitch => NAMES[pitch % 12];
export const isBlack = pitch => [1, 3, 6, 8, 10].includes(pitch % 12);
const CHORDS = [["major", 0, 4, 7], ["minor", 0, 3, 7], ["seventh", 0, 4, 7, 10], ["major seventh", 0, 4, 7, 11], ["minor seventh", 0, 3, 7, 10], ["diminished", 0, 3, 6], ["augmented", 0, 4, 8], ["suspended fourth", 0, 5, 7], ["suspended second", 0, 2, 7], ["sixth", 0, 4, 7, 9], ["added ninth", 0, 2, 4, 7]];
/** What a musician calls the notes that sound together, or "". The lowest note
 *  is tried first as the root, so C E G A is a C sixth and A C E G an A minor seventh. */
export function chordName(pitches) {
  const all = [...pitches].sort((a, b) => a - b), parts = [...new Set(all.map(p => p % 12))]; if (parts.length < 3) return "";
  for (const root of parts) for (const [name, ...steps] of CHORDS) if (steps.length === parts.length && steps.every(s => parts.includes((root + s) % 12))) return `${NAMES[root]} ${name}${root === parts[0] ? "" : ` over ${NAMES[parts[0]]}`}`;
  return "";
}
// ---- "How do I play a C chord" ----
const SEVEN = "CDEFGAB", OF_LETTER = [0, 2, 4, 5, 7, 9, 11];
const SORTS = [["major", /^(?:major|maj|)$/, [[0, 0], [2, 4], [4, 7]]], ["minor", /^(?:minor|min|m)$/, [[0, 0], [2, 3], [4, 7]]], ["major seventh", /^(?:maj(?:or)? ?(?:7|7th|seven|seventh))$/, [[0, 0], [2, 4], [4, 7], [6, 11]]], ["minor seventh", /^(?:m(?:in(?:or)?)? ?(?:7|7th|seven|seventh))$/, [[0, 0], [2, 3], [4, 7], [6, 10]]],
  ["seventh", /^(?:7|7th|seven|seventh|dominant (?:7|7th|seventh))$/, [[0, 0], [2, 4], [4, 7], [6, 10]]], ["diminished", /^(?:diminished|dim)$/, [[0, 0], [2, 3], [4, 6]]]];
/** The everyday shapes at the top of the neck, from the low E string to the high one. */
const SHAPES = { "C major": "x 3 2 0 1 0", "D major": "x x 0 2 3 2", "E major": "0 2 2 1 0 0", "F major": "1 3 3 2 1 1", "G major": "3 2 0 0 0 3", "A major": "x 0 2 2 2 0", "B major": "x 2 4 4 4 2", "D minor": "x x 0 2 3 1", "E minor": "0 2 2 0 0 0", "A minor": "x 0 2 2 1 0", "B minor": "x 2 4 4 3 2", "F minor": "1 3 3 1 1 1", "G minor": "3 5 5 3 3 3", "C minor": "x 3 5 5 4 3",
  "C seventh": "x 3 2 3 1 0", "D seventh": "x x 0 2 1 2", "E seventh": "0 2 0 1 0 0", "G seventh": "3 2 0 0 0 1", "A seventh": "x 0 2 0 2 0", "B seventh": "x 2 1 2 0 2",
  "F♯ minor": "2 4 4 2 2 2", "C♯ minor": "x 4 6 6 5 4", "G♯ minor": "4 6 6 4 4 4", "B♭ major": "x 1 3 3 3 1", "A♭ major": "4 6 6 5 4 4", "E♭ major": "x x 1 3 4 3", "F♯ major": "2 4 4 3 2 2",
  "A minor seventh": "x 0 2 0 1 0", "E minor seventh": "0 2 0 0 0 0", "D minor seventh": "x x 0 2 1 1", "B minor seventh": "x 2 0 2 0 2", "C major seventh": "x 3 2 0 0 0", "G major seventh": "3 2 0 0 0 2", "F major seventh": "x x 3 2 1 0", "D major seventh": "x x 0 2 2 2", "A major seventh": "x 0 2 1 2 0", "E major seventh": "0 2 1 1 0 0", "F seventh": "1 3 1 2 1 1" };
export const SHAPED_GUITAR = Object.freeze(SHAPES);
const CHORD_ASK = /^(?:(?:hey|ok|so|and|athena|please)[, ]+)*(?:(?:can you )?(?:show|tell|teach)(?: me)? )?(?:how (?:do|can|would|should|to)(?: (?:i|you|we))? (?:play|make|form|finger|do|hold)|(?:what|which)(?:'s|s| are| is)?(?: the)? notes (?:are |make up |make )?(?:in|of|for)?|the notes (?:in|of|for)|what(?:'s| is)|show me|play(?: me)?|and)? ?(?:an? |the )?([a-g])(?:[- ]?(sharp|flat|#|♯|b|♭))?(?:[- ]?(major|minor|maj|min|m|dim|diminished|dominant)?[- ]?(maj)?[- ]?(7|7th|seven|seventh)?)[- ]?chords?(?: (?:on|for|with) (?:the |a |my )?(guitar|piano|keyboard|ukulele))?(?: look like| have| made of)?[?.! ]*$/i;
/** The notes of a chord, and its shape on a guitar, or null. */
export function chordAnswer(content) {
  const hit = CHORD_ASK.exec(String(content ?? "").trim().replace(/[’‘]/g, "'")); if (!hit || hit[6] === "ukulele") return null;
  // "What is a chord" asks about chords.
  if (hit[1] === "a" && !hit[2] && !hit[3] && !hit[5] && !/\ban? a\b/.test(content)) return null;
  const word = [hit[3], hit[4], hit[5]].filter(Boolean).join(" ").toLowerCase(), kind = SORTS.find(([, test]) => test.test(word)); if (!kind) return null;
  const turn = /^(?:sharp|#|♯)$/i.test(hit[2] ?? "") ? 1 : hit[2] ? -1 : 0, first = SEVEN.indexOf(hit[1].toUpperCase()), root = OF_LETTER[first] + turn;
  // The third is always two letters on, so an A flat chord has an E flat and no D sharp.
  const notes = kind[2].map(([letters, steps]) => { const at = (first + letters) % 7, off = ((root + steps - OF_LETTER[at]) % 12 + 18) % 12 - 6; return Math.abs(off) > 1 ? "" : `${SEVEN[at]}${off === 1 ? "♯" : off ? "♭" : ""}`; });
  // B sharp and double flats help nobody: such a chord has a plainer name.
  if (notes.some(note => !note)) return null;
  const name = `${notes[0]} ${kind[0]}`, shape = SHAPES[name], tabs = shape && hit[6] !== "piano" && hit[6] !== "keyboard" ? `\n\nOn a guitar, from the thickest string to the thinnest: **${shape.split(" ").join(", ")}**. A number is the fret, 0 an open string${/x/.test(shape) ? ", and x a string you leave out" : ""}.` : "";
  if (hit[6] === "guitar" && !shape) return null;
  return `${/^[AEF]/.test(name) ? "An" : "A"} **${name}** chord is ${notes.slice(0, -1).map(note => `**${note}**`).join(", ")} and **${notes.at(-1)}**, played together.${tabs}${hit[6] === "guitar" ? "" : "\n\nSay “open the piano” to try it."}`;
}
/** The recording nearest to a pitch. */
export const nearest = (notes, pitch) => notes.reduce((best, n) => Math.abs(n - pitch) < Math.abs(best - pitch) ? n : best);

/** "4c4 e 2g -" as notes in sixteenths. Length and octave stay until they change; "-" is a rest. */
export function readTune(text) {
  const notes = []; let long = 4, octave = 4, at = 0;
  for (const word of text.trim().split(/\s+/)) { const hit = /^(\d+)?(-|[a-g])(#|b)?(\d)?$/.exec(word); if (!hit) throw new Error(`Not a note: ${word}`); if (hit[1]) long = Number(hit[1]); if (hit[4]) octave = Number(hit[4]); if (hit[2] !== "-") notes.push({ pitch: 12 * (octave + 1) + STEP[hit[2]] + (hit[3] === "#" ? 1 : hit[3] === "b" ? -1 : 0), at, long }); at += long; }
  return { notes, long: at };
}
/** Chords as soft broken notes under a tune she plays by herself. */
export function readChords(text) {
  const notes = []; let long = 16, at = 0;
  for (const word of text.trim().split(/\s+/)) { const hit = /^(\d+)?(-|[A-G])(m)?$/.exec(word); if (!hit) throw new Error(`Not a chord: ${word}`); if (hit[1]) long = Number(hit[1]); if (hit[2] !== "-") { let root = 36 + STEP[hit[2].toLowerCase()]; if (root > 43) root -= 12; if (root < 33) root += 12; const third = hit[3] ? 3 : 4, order = [root, root + 7, root + 12 + third, root + 7]; for (let i = 0; i * 4 < long; i++) notes.push({ pitch: order[i % 4], at: at + i * 4, long: Math.min(6, long - i * 4), soft: true }); } at += long; }
  return { notes, long: at };
}
const TWINKLE = "4c4 c g g a a 8g 4f f e e d d 8c", JINGLE = "4e4 e 8e 4e e 8e 4e g 6c 2d 16e 4f f 6f 2f 4f e e 2e e", ODE = "4e4 e f g g f e d c c d e", MINUET = "4d5 2g4 a b c5 4d g4 g e5 2c d e f# 4g g4 g c5 2d c b4 a 4b 2c5 b4 a g";
export const TUNES = Object.freeze([
  { id: "ode", name: "Ode to Joy", by: "Ludwig van Beethoven", bpm: 116, words: /ode (?:to|an die) (?:joy|freude)|beethoven'?s (?:ninth|9th)/, tune: `${ODE} 6e 2d 8d ${ODE} 6d 2c 8c 4d d e c d 2e f 4e c d 2e f 4e d c d 8g3 ${ODE} 6d 2c 8c`, chords: "C G C G C G C 8G C 16G G G 8C G 16C G C 8G C" },
  { id: "twinkle", name: "Twinkle, Twinkle, Little Star", by: "French folk tune", bpm: 104, words: /twinkle/, tune: `${TWINKLE} 4g g f f e e 8d 4g g f f e e 8d ${TWINKLE}`, chords: "16C 8F C F C G C C F C G C F C G 16C 8F C F C G C" },
  { id: "birthday", name: "Happy Birthday", by: "Patty and Mildred Hill", bpm: 104, words: /happy birthday/, tune: "3g4 1g 4a g c5 8b4 3g 1g 4a g d5 8c 3g4 1g 4g5 e c b4 a 3f5 1f 4e c d 8c", chords: "4- 12C G G C C F 8C 4G 8C" },
  { id: "elise", name: "Für Elise", by: "Ludwig van Beethoven", bpm: 66, words: /f(?:ü|u|ue)r elise/, tune: "2e5 d# e d# e b4 d5 c 6a4 2c4 e a 6b 2e g# b 6c5 2e4 e5 d# e d# e b4 d5 c 6a4 2c4 e a 6b 2e c5 b4 12a", chords: "4- 12- Am E Am - Am E Am" },
  { id: "jingle", name: "Jingle Bells", by: "James Lord Pierpont", bpm: 168, words: /jingle bells/, tune: `${JINGLE} 4e d d e 8d g ${JINGLE} 4g g f d 16c`, chords: "C C C C F C G G C C C C F C G C" },
  { id: "silent", name: "Silent Night", by: "Franz Xaver Gruber", bpm: 100, words: /silent night|stille nacht/, tune: "6g4 2a 4g 12e 6g 2a 4g 12e 8d5 4d 12b4 8c5 4c 12g4 8a 4a 6c5 2b4 4a 6g 2a 4g 12e 8a 4a 6c5 2b4 4a 6g 2a 4g 12e 8d5 4d 6f 2d 4b4 12c5 e 4c g4 e 6g 2f 4d 24c", chords: "12C C C C G G C C F F C C F F C C G G C C C G C C" },
  { id: "grace", name: "Amazing Grace", by: "American folk tune", bpm: 88, words: /amazing grace/, tune: "4g3 8c4 2e c 8e 4d 8c 4a3 8g 4g 8c4 2e c 8e 4d 20g 4e 6g 2e g e 8c 4g3 6a 2c4 c a3 8g 4g 8c4 2e c 8e 4d 12c", chords: "4- 12C C F C C G C C C C F C C G C" },
  { id: "jacques", name: "Frère Jacques", by: "French folk tune", bpm: 116, words: /fr(?:è|e)re jacques|are you sleeping/, tune: "4c4 d e c c d e c e f 8g 4e f 8g 2g a g f 4e c 2g a g f 4e c c g3 8c4 4c g3 8c4", chords: "C C C C C C C C" },
  { id: "mary", name: "Mary Had a Little Lamb", by: "American folk tune", bpm: 116, words: /mary had a little lamb/, tune: "4e4 d c d e e 8e 4d d 8d 4e g 8g 4e d c d e e e e d d e d 16c", chords: "C C G C C C G C" },
  { id: "saints", name: "When the Saints Go Marching In", by: "American folk tune", bpm: 168, words: /when the saints|oh when the saints/, tune: "4- c4 e f 16g 4- c e f 16g 4- c e f 8g e c e 16d 4- e e d 12c 4c 8e 4g g 16f 4- e e f 8g e c d 16c", chords: "- C C C C C C G C C C F F C G C" },
  { id: "canon", name: "Canon", by: "Johann Pachelbel", bpm: 92, words: /pachelbel|\bcanon\b/, tune: "8e5 d c b4 a g a b c5 b4 a g f e f d 4c e g f e c e d c a3 c4 g f a g f 16e", chords: "8C G Am Em F C F G C G Am Em F C F G C G Am Em F C F G 16C" },
  { id: "lullaby", name: "Brahms' Lullaby", by: "Johannes Brahms", bpm: 84, words: /lullaby/, tune: "2e4 e 6g 2e 4e 8g 2e g 4c5 6b4 2a 4a g 2d e 4f d 2d e 8f 2d f b a 4g b 8c5 2c4 c 8c5 2a4 f 8g 2e c 4f g a 8g 2c c 8c5 2a4 f 8g 2e c 4f e d 8c", chords: "4- 12C C C G G G G C F C F C F C G 8C" },
  { id: "auld", name: "Auld Lang Syne", by: "Scottish folk tune", bpm: 104, words: /auld lang syne/, tune: "4g3 6c4 2c 4c e 6d 2c 4d e 6c 2c 4e g 12a 4a 6g 2e 4e c 6d 2c 4d e 6c 2a3 4a g 12c4 4a 6g 2e 4e c 6d 2c 4d a 6g 2e 4e g 12a 4c5 6g4 2e 4e c 6d 2c 4d e 6c 2a3 4a g 12c4", chords: "4- 16C G C F C G 8F G 16C C G C F C G 8F G 12C" },
  { id: "greensleeves", name: "Greensleeves", by: "English folk tune", bpm: 100, words: /greensleeves|what child is this/, tune: "2a4 4c5 2d 3e 1f 2e 4d 2b4 3g 1a 2b 4c5 2a4 3a 1g# 2a 4b 2g# 4e 2a 4c5 2d 3e 1f 2e 4d 2b4 3g 1a 2b 3c5 1b4 2a 3g# 1f# 2g# 6a a 6g5 3g 1f 2e 4d 2b4 3g 1a 2b 4c5 2a4 3a 1g# 2a 4b 2g# 6e 6g5 3g 1f 2e 4d 2b4 3g 1a 2b 3c5 1b4 2a 3g# 1f# 2g# 12a", chords: "2- 12Am G Am E Am G E Am C G Am E C G E Am" },
  { id: "minuet", name: "Minuet in G", by: "Christian Petzold", bpm: 126, words: /minuet/, tune: `${MINUET} 4f# 2g a b g 12a ${MINUET} 4a 2b a g f# 12g`, chords: "12G G C G Am G D D G G C G Am G D G" },
].map(Object.freeze));
export const tuneById = id => TUNES.find(t => t.id === id) ?? null;
const read = new Map();
/** The notes of a tune: `melody` to learn, `under` for when she plays it. */
export function tuneNotes(id) { if (!read.has(id)) { const t = tuneById(id), melody = readTune(t.tune), under = readChords(t.chords); read.set(id, Object.freeze({ melody: melody.notes, under: under.notes, long: melody.long, underLong: under.long, step: 15 / t.bpm })); } return read.get(id); }
/** Harp strings have no black keys. */
export const fitsStrings = id => tuneNotes(id).melody.every(n => !isBlack(n.pitch));

const KINDS = { piano: "piano", keyboard: "piano", "grand piano": "piano", harp: "harp", lyre: "harp", guitar: "guitar", xylophone: "xylophone", marimba: "xylophone", flute: "flute", cello: "cello" }, KIND = Object.keys(KINDS).sort((a, b) => b.length - a.length).join("|");
/** { mode: "free" | "duet" | "easy" | "teach" | "listen", instrument, tune } or null. */
export function parsePlayRequest(content) {
  const raw = String(content ?? "").replace(/\s+/g, " ").trim(); if (!raw || raw.length > 140) return null;
  const text = raw.toLowerCase().replace(/[’]/g, "'").replace(/[?.!\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would|will) you )?(?:please )?/, "").replace(/ (?:please|for me|with me)$/, ""), is = pattern => kept(`^(?:${pattern})$`).test(text);
  const named = kept(`\\b(${KIND})\\b`).exec(text)?.[1], instrument = named ? KINDS[named] : "", tune = TUNES.find(t => t.words.test(text))?.id ?? "", on = `(?: on (?:the |a |my |your )?(?:${KIND}))?`;
  if (tune) {
    const rest = text.replace(tuneById(tune).words, "~").replace(/[,"“”]/g, "");
    if (new RegExp(`^(?:teach me|show me|help me (?:learn|play)|(?:i want|i'd like) to (?:learn|play)|let me (?:learn|play)|learn)(?: to play| how to play)?(?: the| to| how to play)? ?(?:song |tune )?~.{0,24}?${on}$|^how (?:do i|to) play ~.{0,24}?${on}$`).test(rest)) return { mode: "teach", instrument, tune };
    if (new RegExp(`^play(?: me| us)?(?: the| a)? ?(?:song |tune )?~.{0,24}?${on}$`).test(rest)) return { mode: "listen", instrument, tune }; return null;
  }
  // "Play some christmas music": two carols are among her tunes.
  if (is(`(?:play|put on|start|turn on|let's hear|let's have)(?: me| us)?(?: on)?(?: some| a| the| any)? ?(?:nice |good |more |classic )?(?:christmas|xmas|holiday)(?:sy|y)? (?:music|songs?|carols?|tunes?|jingles?|playlist)${on}|(?:play|put on)(?: me| us)?(?: some| a) carols?${on}`)) return { mode: "listen", instrument, tune: "jingle", carols: true };
  if (is(`/(?:play|piano|instruments)|(?:open|show(?: me)?|start|bring up|pull up|give me|get)(?: the| a| my| your| some)? (?:instruments|musical instruments|${KIND})|(?:let me|let's|i want to|i'd like to|can i) play (?:the |a |some |an )?(?:instruments?|${KIND})`)) return { mode: "free", instrument, tune: "" };
  if (is(`(?:let's |let us |i want to |we should )?(?:play|jam|make music|make some music|play music|play some music|play a duet|do a duet|play something)(?: a duet)? (?:together|with you)${on}|(?:let's |let us |i want to )?(?:play |do |have )?a duet(?: with (?:me|you|athena))?${on}|(?:let's |let us )jam${on}|make music with me|jam`)) return { mode: "duet", instrument, tune: "" };
  // "I want to learn guitar" is a wish to talk about (home-talks.mjs); her lesson has piano keys.
  if (is(`teach me (?:to play |how to play )?(?:the |a )?(?:${KIND})|teach me (?:to play )?(?:a|an easy|an) (?:song|tune)${on}|(?:i want to )?learn (?:to play )?(?:the |a )?(?:${KIND})`) && !(/^i want/.test(text) && instrument !== "piano")) return { mode: "teach", instrument, tune: "ode" };
  return null;
}
export function playAnswer({ mode, tune, instrument, carols }) {
  const t = tuneById(tune), on = `the ${instrumentById(instrument).name.toLowerCase()}`;
  if (mode === "teach") return `Let's learn ${t.name}. Press the key the light falls on. It waits for you.`;
  if (carols) return "This is Jingle Bells. I know Silent Night, Auld Lang Syne and What Child Is This too: say “play Silent Night”. For your own music files, open Music.";
  if (mode === "listen") return `This is ${t.name}, by ${t.by}.`.replace(/, by (?:a |an )?(\w+ folk tune)\.$/, (_, kind) => `, ${/^[AEIOU]/.test(kind) ? "an" : "a"} ${kind}.`);
  return { duet: "Play me a few notes, then pause. I will answer with my own.", easy: "Press the eight colors in any order. I choose keys that fit." }[mode] ?? `Here is ${on}. Play with your fingers, the mouse or the letter keys.`;
}

// The letters of a computer keyboard that lie like piano keys, from any C.
export const LETTERS = Object.freeze(["KeyA", "KeyW", "KeyS", "KeyE", "KeyD", "KeyF", "KeyT", "KeyG", "KeyY", "KeyH", "KeyU", "KeyJ", "KeyK", "KeyO", "KeyL", "KeyP", "Semicolon", "Quote"]);

/** What was just played, in sixteenths of a set beat, moved by octaves to where the melody model listens. */
export function toPhrase(played, step, { low = 48, high = 83, most = 64 } = {}) {
  if (!played.length) return null; const first = played[0].on, all = played.map(n => ({ pitch: n.pitch, at: Math.round((n.on - first) / step), long: Math.max(1, Math.round(((n.off ?? n.on + step * 2) - n.on) / step)) })), middle = all.reduce((sum, n) => sum + n.pitch, 0) / all.length, shift = Math.round((66 - middle) / 12) * 12;
  const end = Math.max(...all.map(n => n.at + n.long)), from = Math.max(0, end - most), notes = all.filter(n => n.at >= from).map(n => ({ ...n, at: n.at - from, pitch: n.pitch + shift })).filter(n => n.pitch >= low && n.pitch <= high); if (!notes.length) return null;
  return { notes, shift, steps: Math.min(most, Math.max(8, Math.ceil((end - from) / 8) * 8)) };
}
