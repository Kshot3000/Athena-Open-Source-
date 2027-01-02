// CHORD-CARD-1: "how do I play A minor" is asked with the guitar on the knee.
// The neck stands there with a golden dot where each finger goes, and the keys
// of a piano with the right ones in gold; for the chords of a key, the four
// necks that most songs use, in their order.
// Only the look: her words stay letter for letter. What is drawn is read from
// the notes and frets in her own sentence, and a shape only where it is the
// one the app knows.
import { RegExp } from "./kept-pattern.mjs";
import { SHAPED_GUITAR } from "./instrument-source.mjs";
import { SHAPED } from "./music-facts.mjs";

const NOTE = "[A-G][♯♭]?", OF = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, one = form => new RegExp(`^${form}$`, "u"), part = (kind, text) => ({ kind, text });
const pitch = note => (OF[note[0]] + (note[1] === "♯" ? 1 : note[1] === "♭" ? 11 : 0)) % 12;
const CHORD = one(`(An? )(${NOTE} (?:major|minor|seventh|diminished)(?: seventh)?)( chord is )((?:${NOTE}, )*${NOTE} and ${NOTE})(, played together\\.)`);
const KEY = one(`(In )(${NOTE} (?:major|minor))( the chords are )(.+?)(\\. )(The four that most songs use: )(${NOTE}(?:m| dim)?(?:, ${NOTE}(?:m| dim)?){3})(\\. Play them in that order, four beats each\\.)`);
const GUITAR = /^On a guitar, from the thickest string to the thinnest: ((?:x|\d+)(?:, (?:x|\d+)){5})\./, EASY = one(`(An easier )(${NOTE} (?:major|minor))( on the guitar: )((?:x|\\d+)(?:, (?:x|\\d+)){5})(, from the thickest string .+)`), UKULELE = one(`()(${NOTE}m?7?)( on a ukulele: )(\\d(?:, \\d){3})(, from the string nearest .+)`);
const same = (a, b) => a !== undefined && a.replaceAll(" ", "") === b.replaceAll(", ", "");
/** "Am" and "B dim" as the chord's whole name. */
export const wholeName = short => short.endsWith(" dim") ? `${short.slice(0, -4)} diminished` : short.endsWith("m") ? `${short.slice(0, -1)} minor` : `${short} major`;

/**
 * What she says of a chord, as { parts, notes?, frets?, necks? }, or null. Joined, the parts are the sentence again.
 * @param {string} text her first paragraph  @param {string} more the one below it
 */
export function readChord(text, more = "") {
  let hit = CHORD.exec(text);
  if (hit) { const frets = GUITAR.exec(more)?.[1], known = frets && same(SHAPED_GUITAR[hit[2]], frets); return { parts: [part("mark", hit[1]), part("most", hit[2]), part("lead", hit[3]), part("notes", hit[4]), part("lead", hit[5])], notes: hit[4].split(/, | and /).map(pitch), ...(known && { frets: frets.split(", ") }) }; }
  if ((hit = KEY.exec(text))) { const four = hit[7].split(", "), necks = four.map(name => ({ name, frets: SHAPED_GUITAR[wholeName(name)]?.split(" ") ?? null })); return { parts: [part("mark", hit[1]), part("most", hit[2]), part("lead", hit[3]), part("notes", hit[4]), part("mark", hit[5]), part("rest", hit[6] + hit[7] + hit[8])], necks: necks.every(({ frets }) => frets) ? necks : [], notes: [] }; }
  if ((hit = EASY.exec(text)) && same(SHAPED.EASIER[hit[2]], hit[4]) || (hit = UKULELE.exec(text)) && same(SHAPED.UKE[hit[2]], hit[4])) return { parts: [part("mark", hit[1]), part("most", hit[2]), part("lead", hit[3]), part("notes", hit[4]), part("lead", hit[5])], frets: hit[4].split(", ") };
  return null;
}
/** Where the neck begins to be drawn, where the fingers stand, and the finger that lies across it. */
export function gripOf(frets) {
  const at = frets.map(fret => fret === "x" ? null : Number(fret)), down = at.filter(Boolean), high = Math.max(...down, 1), low = Math.min(...down, high), from = high > 4 ? low : 1, on = at.flatMap((fret, string) => fret === low ? [string] : []);
  const barre = !at.includes(0) && on.length > 1 && on.at(-1) - on[0] > 2 ? { fret: low, first: on[0], last: on.at(-1) } : null;
  return { from, rows: Math.max(4, high - from + 1), dots: at.flatMap((fret, string) => fret && !(barre && fret === low) ? [{ string, fret }] : []), marks: at.map(fret => fret === null ? "x" : fret === 0 ? "o" : ""), barre };
}

const SVG = "http://www.w3.org/2000/svg"; let drawn = 0;
function drawing(document, name, wide, high, tones) {
  const svg = document.createElementNS(SVG, "svg"), id = `chord-${++drawn}-`; svg.setAttribute("viewBox", `0 0 ${wide} ${high}`); svg.setAttribute("class", name);
  const put = (tag, at, to = svg) => { const made = document.createElementNS(SVG, tag); for (const [key, value] of Object.entries(at)) made.setAttribute(key, typeof value === "string" && value.startsWith("#-") ? `url(#${id}${value.slice(2)})` : value); to.append(made); return made; }, defs = put("defs", {});
  for (const [key, [kind, ...stops]] of Object.entries(tones)) { const tone = put(kind === "ball" ? "radialGradient" : "linearGradient", { id: id + key, ...(kind === "ball" ? { cx: .36, cy: .28, r: .8 } : kind === "across" ? {} : { x2: 0, y2: 1 }) }, defs); stops.forEach((color, at) => put("stop", { offset: at / (stops.length - 1), "stop-color": color }, tone)); }
  return { svg, put, write: (text, at) => { put("text", at).textContent = text; } };
}
const GOLD = ["ball", "#fff3c4", "#f1cc74", "#b9791f"];
/** The neck of a guitar or a ukulele, seen from the front, its thickest string at the left. */
function neck(document, frets) {
  const { from, rows, dots, marks, barre } = gripOf(frets), strings = frets.length, gap = 17, left = 20, top = 22, tall = 25, wide = left * 2 + gap * (strings - 1), end = top + rows * tall;
  const { svg, put, write } = drawing(document, "chord-neck", wide, end + 6, { wood: ["across", "#2b140b", "#5b3320", "#6d4028", "#4a2716", "#281209"], nut: ["down", "#fffdf4", "#d9cba6"], brass: ["down", "#fff0bd", "#c8923a", "#7a5217"], gold: GOLD, steel: ["across", "#8f9bb0", "#ffffff", "#8f9bb0"], wound: ["across", "#7d5a28", "#f2d699", "#7d5a28"] });
  const x = string => left + string * gap, y = fret => top + (fret - from + .5) * tall, side = 10;
  put("rect", { x: left - side, y: top, width: wide - 2 * (left - side), height: rows * tall + 4, rx: 3, fill: "#-wood" });
  for (const fret of [3, 5, 7, 9]) if (fret >= from && fret < from + rows) put("circle", { cx: wide / 2, cy: y(fret), r: 3.6, fill: "#e9f2ff", opacity: .55 });
  for (let row = 1; row <= rows; row++) put("rect", { x: left - side, y: top + row * tall - 1.2, width: wide - 2 * (left - side), height: 2.4, fill: "#-brass" });
  if (from === 1) put("rect", { x: left - side - 1, y: top - 4, width: wide - 2 * (left - side) + 2, height: 5.5, rx: 1.5, fill: "#-nut" }); else write(String(from), { x: 8, y: y(from) + 5, class: "chord-fret" });
  for (let string = 0; string < strings; string++) { const thick = strings === 6 ? 2.7 - string * .34 : 1.5; put("rect", { x: x(string) - thick / 2, y: top - 4, width: thick, height: rows * tall + 9, fill: strings === 6 && string < 3 ? "#-wound" : "#-steel" }); }
  marks.forEach((mark, string) => { if (mark === "o") put("circle", { cx: x(string), cy: 9, r: 4, class: "chord-open" }); else if (mark) put("path", { d: `M${x(string) - 3.6} 5.4l7.2 7.2m0-7.2l-7.2 7.2`, class: "chord-off" }); });
  if (barre) put("rect", { x: x(barre.first) - 7.5, y: y(barre.fret) - 7, width: (barre.last - barre.first) * gap + 15, height: 14, rx: 7, fill: "#-gold", stroke: "#5a390b", "stroke-width": .8 });
  for (const { string, fret } of dots) put("circle", { cx: x(string), cy: y(fret), r: 7.6, fill: "#-gold", stroke: "#5a390b", "stroke-width": .8 });
  return svg;
}
/** The keys of a piano from C on, those of the chord in gold. */
function keys(document, notes) {
  let last = -1; const pressed = notes.map(note => last = note > last ? note : note + 12 * Math.ceil((last - note + 1) / 12)), WHITE = [0, 2, 4, 5, 7, 9, 11], many = last > 16 ? 14 : 10, wide = 15, high = 66;
  const { svg, put } = drawing(document, "chord-keys", many * wide + 8, high + 12, { ivory: ["down", "#dfe5f0", "#ffffff", "#e9edf6"], black: ["down", "#3b4257", "#0b0e18"], gold: ["down", "#c98d2b", "#f1cc74", "#fff1c0"], rail: ["down", "#1d4688", "#0b1f49"] });
  put("rect", { x: 0, y: 0, width: many * wide + 8, height: high + 12, rx: 5, fill: "#-rail" });
  const white = [...Array(many)].map((_, at) => WHITE[at % 7] + 12 * Math.floor(at / 7));
  white.forEach((note, at) => put("path", { d: `M${4 + at * wide + .6} 8h${wide - 1.2}v${high - 4}a3 3 0 0 1-3 3h-${wide - 7.2}a3 3 0 0 1-3-3z`, fill: pressed.includes(note) ? "#-gold" : "#-ivory" }));
  white.forEach((note, at) => { if (at < many - 1 && ![4, 11].includes(note % 12)) put("path", { d: `M${4 + (at + 1) * wide - 4.6} 8h9.2v${high * .58}a2 2 0 0 1-2 2h-5.2a2 2 0 0 1-2-2z`, fill: pressed.includes(note + 1) ? "#-gold" : "#-black", stroke: "#0b0e18", "stroke-width": .7 }); });
  put("rect", { x: 3, y: 6, width: many * wide + 2, height: 2.6, fill: "#e9bd62" });
  return svg;
}

/**
 * @param {Element} node her answer as it was drawn
 * @param {{ say?: (text: string) => string }} by the owner's language: a sentence it has words for is left to it
 * @returns {boolean} whether it is a card now
 */
export function dressChord(node, { say = text => text } = {}) {
  const document = node.ownerDocument, [first, second] = node.children ?? []; if (!first || first.tagName !== "P") return false;
  const text = first.textContent, read = text.length < 400 && say(text) === text ? readChord(text, second?.textContent ?? "") : null; if (!read || !(read.frets || read.necks?.length || read.notes?.length)) return false;
  const make = (name, words = "") => { const made = document.createElement("span"); made.className = name; made.textContent = words; made.translate = false; return made; };
  const words = make("chord-words"), board = make("chord-board"); board.setAttribute("aria-hidden", "true");
  words.append(...read.parts.map(({ kind, text: said }) => make(kind === "mark" ? "money-mark" : kind === "notes" ? "chord-notes" : `chord-${kind}`, said)));
  if (read.necks) { board.classList.add("chord-four"); for (const { name, frets } of read.necks) { const each = make("chord-each"); each.append(neck(document, frets), make("chord-name", name)); board.append(each); } }
  else { if (read.frets) board.append(neck(document, read.frets)); if (read.notes?.length) board.append(keys(document, read.notes)); }
  first.replaceChildren(words, ...(board.childNodes.length ? [board] : [])); first.classList.add("chord-card"); return true;
}
