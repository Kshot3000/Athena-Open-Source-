/**
 * POSTER-1: what a poster is, and how it is painted. A poster is a list of
 * things on a sheet 1000 wide: words, photos, bands, drawings and a strip to
 * tear off. The small pictures, the screen and the saved file are all painted
 * by paintPoster(). Words nobody has written yet are only shown on the screen,
 * as the name of what belongs there. They are never saved.
 */
import { paintBand, paintGround, paintSolid, shadow } from "./poster-light.mjs";

export const WIDE = 1000;
export const SHAPES = Object.freeze({ tall: { name: "Upright page" }, wide: { name: "Wide page" }, square: { name: "Square", high: 1000 }, story: { name: "Phone screen", high: 1778 } });
const PAPER = Object.freeze({ letter: 11 / 8.5, a4: 297 / 210 });
export const highOf = (shape, paper = "letter") => SHAPES[shape].high ?? Math.round(WIDE * (shape === "tall" ? PAPER[paper] : 1 / PAPER[paper]));

/** `ink` is written on the paper, `on` upon a band of `accent`. */
export const PALETTES = Object.freeze({
  sunny: { name: "Sunny yellow", paper: "#ffd23f", ink: "#1b2847", accent: "#d8432b", on: "#ffffff", soft: "#fff3c4" },
  sky: { name: "Sky blue", paper: "#e6f2ff", ink: "#12305c", accent: "#1d63bd", on: "#ffffff", soft: "#ffffff" },
  berry: { name: "Berry red", paper: "#b81f49", ink: "#ffffff", accent: "#ffd166", on: "#52102a", soft: "#8f1537" },
  night: { name: "Night blue", paper: "#0f1b3d", ink: "#f5f7ff", accent: "#ffc94d", on: "#14204a", soft: "#21336a" },
  leaf: { name: "Leaf green", paper: "#f2f5e1", ink: "#1f3d2b", accent: "#2f7a42", on: "#ffffff", soft: "#ffffff" },
  plain: { name: "White, saves ink", paper: "#ffffff", ink: "#111111", accent: "#c81e28", on: "#ffffff", soft: "#f0f0f0" },
});
export const colorOf = (color, palette) => PALETTES[palette][color] ?? color;

export const FONTS = Object.freeze({
  bold: { name: "Bold letters", face: '"DM Sans", sans-serif', weight: 900, lead: 1.02 },
  simple: { name: "Simple letters", face: '"DM Sans", sans-serif', weight: 500, lead: 1.24 },
  classic: { name: "Classic letters", face: 'Cinzel, "Times New Roman", serif', weight: 800, lead: 1.14 },
  hand: { name: "Handwriting", face: 'Caveat, "Segoe Print", cursive', weight: 700, lead: .94 },
});
export const fontOf = (font, size) => `${FONTS[font].weight} ${size}px ${FONTS[font].face}`;

/** Drawings in a square of 100. Each part has its path and, if not the drawing's own color, another. */
export const DRAWINGS = Object.freeze({
  arrow: { name: "Arrow", parts: [["M4 36H58V14L97 50L58 86V64H4Z"]] },
  star: { name: "Star", parts: [["M50 3L62.500 35.500L97 37.500L70.500 59.500L79.500 93.500L50 74.500L20.500 93.500L29.500 59.500L3 37.500L37.500 35.500Z"]] },
  heart: { name: "Heart", parts: [["M50 92C20 68 4 50 4 30C4 14 16 6 28 6C38 6 46 12 50 21C54 12 62 6 72 6C84 6 96 14 96 30C96 50 80 68 50 92Z"]] },
  paw: { name: "Paw", parts: [["M50 48C66 48 82 66 82 80C82 92 72 95 62 92C54 89.500 46 89.500 38 92C28 95 18 92 18 80C18 66 34 48 50 48ZM22 34a10 13 -18 1 0 .1 0ZM78 34a10 13 18 1 1 -.1 0ZM38 8a10 14 0 1 0 .1 0ZM62 8a10 14 0 1 0 .1 0Z"]] },
  balloons: { name: "Balloons", parts: [["M30 58Q32 80 48 98M70 52Q66 78 50 98M50 44V98", "line"], ["M30 10C14 10 6 22 6 34C6 47 19 58 27 59L25 64H35L33 59C41 58 54 47 54 34C54 22 46 10 30 10Z"], ["M71 6C56 6 48 17 48 29C48 41 60 52 68 53L66 58H76L74 53C82 52 94 41 94 29C94 17 86 6 71 6Z", "ink"], ["M17 28Q19 19 27 17M59 23Q61 14 69 12", "shine"]] },
  cake: { name: "Cake", parts: [["M50 6C55 13 57 17 57 20A7 7 0 0 1 43 20C43 17 45 13 50 6Z"], ["M46 29H54V44H46Z"], ["M14 44H86Q92 44 92 50V62Q86 70 78 62Q70 70 64 62Q57 70 50 62Q43 70 36 62Q30 70 22 62Q14 70 8 62V50Q8 44 14 44Z"], ["M10 71Q16 74 22 69Q29 76 36 69Q43 76 50 69Q57 76 64 69Q71 76 78 69Q84 74 90 71V94H10Z", "ink"]] },
  note: { name: "Music note", parts: [["M36 12L90 4V70A14 11 -14 1 1 80 60V28L46 33V82A14 11 -14 1 1 36 72Z"]] },
  sun: { name: "Sun", parts: [["M50 26a24 24 0 1 0 .1 0ZM46 2H54L52 18H48ZM46 98H54L52 82H48ZM2 46V54L18 52V48ZM98 46V54L82 52V48ZM13.200 18.900L18.900 13.200L28.800 25.900L25.900 28.800ZM86.800 81.100L81.100 86.800L71.200 74.100L74.100 71.200ZM81.100 13.200L86.800 18.900L74.100 28.800L71.200 25.900ZM18.900 86.800L13.200 81.100L25.900 71.200L28.800 74.100Z"]] },
  flower: { name: "Flower", parts: [["M50 50C34 34 36 8 50 6C64 8 66 34 50 50C66 34 92 36 94 50C92 64 66 66 50 50C66 66 64 92 50 94C36 92 34 66 50 50C34 66 8 64 6 50C8 36 34 34 50 50Z"], ["M50 38a12 12 0 1 0 .1 0Z", "ink"]] },
  circle: { name: "Circle", parts: [["M50 3a47 47 0 1 0 .1 0Z"]] },
});

/* ── Words in a box ──────────────────────────────────────────── */
const CJK = "\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Thai}";
const PIECES = new RegExp(`[${CJK}]|(?:[^\\s${CJK}]|\\u00a0)+|\\s+`, "gu");
/** The lines of a text at one size, or null when a word is wider than the box. */
function linesAt(text, size, w, wide) {
  const all = [];
  for (const row of text.split("\n")) {
    let line = "";
    // "9 PM" stays on one line.
    for (const piece of row.replace(/(\d) (?=[ap]\.?m\b)/gi, "$1\u00a0").match(PIECES) ?? []) {
      if (/^\s/.test(piece)) { if (line) line += " "; continue; }
      if (wide(piece) * size > w) return null;
      if (line && wide(line + piece) * size > w) { all.push(line.trimEnd()); line = piece; } else line += piece;
    }
    all.push(line.trimEnd());
  }
  return all;
}
/**
 * The largest size up to `item.size` at which the words fit their box.
 * @param wide(text) the width of a text one point high
 */
export function layWords(item, text, wide) {
  const { lead } = FONTS[item.font], least = item.size * .12;
  for (let size = item.size; ; size *= .96) {
    const lines = linesAt(text, size, item.w, wide);
    if (lines && lines.length * size * lead <= item.h + .01) return { lines, size, high: size * lead };
    if (size < least) return { lines: lines ?? text.split("\n"), size, high: size * lead };
  }
}
/** A box grown so that long words stay readable: never under 6 tenths of the size they were given, unless the sheet is full. */
export function roomFor(item, text, wide, most) {
  const { lead } = FONTS[item.font], size = item.size * .6; if (layWords(item, text, wide).size >= size) return item.h;
  const lines = linesAt(text, size, item.w, wide); return lines ? Math.max(item.h, Math.min(most, Math.ceil(lines.length * size * lead) + 1)) : item.h;
}

/* ── The designs ─────────────────────────────────────────────── */
// Everything is placed by its upper left corner here and by its middle in a poster, so that it turns about itself.
const put = (type, x, y, w, h, more) => ({ type, x: x + w / 2, y: y + h / 2, w, h, turn: 0, ...more });
const words = (role, label, x, y, w, h, size, more) => put("words", x, y, w, h, { role, label, text: "", size, font: "bold", color: "ink", align: "center", ...more });
const band = (x, y, w, h, color, more) => put("band", x, y, w, h, { color, fixed: true, ...more });
const drawing = (art, x, y, s, color, turn = 0) => put("drawing", x, y, s, s, { art, color, turn, decor: true });
const photo = (x, y, w, h, more) => put("photo", x, y, w, h, { role: "photo", photo: null, ...more });
const strip = (y, h) => put("strip", 0, y, WIDE, h, { role: "phone", label: "Phone number", text: "", color: "ink", fixed: true });

/** Each: its name, colors, shape, the words it has from the start, and what lies on it. */
export const DESIGNS = Object.freeze({
  sale: { name: "Sale", palette: "sunny", shape: "tall", texts: { title: "Garage sale" }, make: H => [
    band(0, 0, WIDE, H * .5, "accent", { deco: "rays" }),
    drawing("sun", 500 - H * .055, H * .03, H * .11, "paper"),
    words("title", "What it is", 60, H * .145, 880, H * .33, H * .25, { color: "on", caps: true }),
    words("when", "When", 60, H * .525, 880, H * .1, H * .075, {}),
    words("where", "Where", 60, H * .635, 880, H * .085, H * .056, { font: "simple" }),
    words("details", "What there is", 60, H * .73, 880, H * .08, H * .042, { font: "simple" }),
    drawing("arrow", 500 - H * .1, H * .8, H * .2, "accent"),
  ] },
  lost: { name: "Lost pet", palette: "plain", shape: "tall", texts: { title: "Lost cat" }, make: H => H < 900 ? [
    band(0, 0, WIDE, H * .24, "accent"), words("title", "What it is", 40, H * .025, 920, H * .19, H * .19, { color: "on", caps: true }),
    photo(40, H * .285, 420, H * .5), words("name", "Name", 490, H * .28, 470, H * .14, H * .13, {}), words("details", "What it looks like", 490, H * .43, 470, H * .2, H * .055, { font: "simple" }), words("where", "Where it was last seen", 490, H * .64, 470, H * .14, H * .055, { font: "simple" }),
    band(0, H * .83, WIDE, H * .17, "ink"), words("phone", "Phone number", 40, H * .845, 920, H * .14, H * .12, { color: "paper" }),
  ] : [
    band(0, 0, WIDE, H * .165, "accent"), words("title", "What it is", 40, H * .015, 920, H * .135, H * .135, { color: "on", caps: true }),
    photo(130, H * .19, 740, H * .4),
    words("name", "Name", 60, H * .605, 880, H * .075, H * .072, {}), words("details", "What it looks like", 80, H * .685, 840, H * .08, H * .036, { font: "simple" }), words("where", "Where it was last seen", 80, H * .772, 840, H * .066, H * .036, { font: "simple" }),
    band(0, H * .86, WIDE, H * .14, "ink"), words("phone", "Phone number", 40, H * .872, 920, H * .116, H * .095, { color: "paper" }),
  ] },
  party: { name: "Party", palette: "berry", shape: "tall", texts: { hello: "You're invited!", title: "Birthday party" }, make: H => [
    drawing("balloons", 30, H * .03, H * .2, "accent", -10), drawing("balloons", 970 - H * .2, H * .03, H * .2, "accent", 10),
    words("hello", "A few words above", 200, H * .215, 600, H * .09, H * .075, { font: "hand", color: "accent" }),
    words("title", "What it is", 60, H * .306, 880, H * .234, H * .165, {}),
    words("when", "When", 80, H * .615, 840, H * .075, H * .058, { color: "accent" }), words("where", "Where", 80, H * .695, 840, H * .075, H * .046, { font: "simple" }), words("details", "Anything else", 80, H * .775, 840, H * .075, H * .036, { font: "simple" }),
    drawing("cake", 500 - H * .055, H * .86, H * .11, "accent"),
  ] },
  event: { name: "Concert or event", palette: "night", shape: "tall", texts: {}, make: H => [
    band(40, 40, 920, H - 80, "accent", { type: "frame", line: 5, round: 18 }),
    drawing("star", 500 - H * .045, H * .075, H * .09, "accent"),
    words("title", "Name of the event", 100, H * .19, 800, H * .3, H * .14, { font: "classic" }),
    words("hello", "A few words below", 110, H * .505, 780, H * .08, H * .055, { font: "hand", color: "accent" }),
    band(380, H * .61, 240, 5, "accent"),
    words("when", "When", 100, H * .64, 800, H * .075, H * .05, {}), words("where", "Where", 100, H * .72, 800, H * .075, H * .042, { font: "simple" }), words("details", "Anything else", 100, H * .805, 800, H * .08, H * .034, { font: "simple" }),
  ] },
  forsale: { name: "For sale", palette: "sky", shape: "tall", texts: { title: "For sale" }, make: H => H < 900 ? [
    photo(40, H * .06, 440, H * .7, { round: 18 }), words("title", "What it is", 510, H * .05, 450, H * .24, H * .16, { color: "accent", caps: true }), words("name", "What you sell", 510, H * .3, 450, H * .13, H * .08, {}), words("details", "What to know about it", 510, H * .44, 450, H * .15, H * .05, { font: "simple" }), words("price", "What it costs", 510, H * .6, 450, H * .16, H * .14, { color: "accent" }), strip(H * .8, H * .2),
  ] : [
    words("title", "What it is", 50, H * .025, 900, H * .13, H * .125, { color: "accent", caps: true }),
    photo(90, H * .17, 820, H * .36, { round: 20 }),
    words("name", "What you sell", 60, H * .545, 880, H * .075, H * .06, {}), words("details", "What to know about it", 80, H * .625, 840, H * .085, H * .034, { font: "simple" }), words("price", "What it costs", 60, H * .712, 880, H * .1, H * .092, { color: "accent" }),
    strip(H * .83, H * .17),
  ] },
  help: { name: "I can help", palette: "leaf", shape: "tall", texts: { title: "Dog walking" }, make: H => [
    band(0, 0, WIDE, H * .37, "accent", { deco: "rays" }), drawing("heart", 455, H * .035, 90, "on"),
    words("title", "What you do", 60, H * .115, 880, H * .22, H * .15, { color: "on" }),
    words("hello", "A few words below", 70, H * .395, 860, H * .085, H * .07, { font: "hand", color: "accent" }), words("details", "What to know", 80, H * .49, 840, H * .17, H * .04, { font: "simple" }), words("price", "What it costs", 80, H * .67, 840, H * .065, H * .055, {}), words("name", "Your name", 80, H * .745, 840, H * .055, H * .042, { font: "simple" }),
    strip(H * .83, H * .17),
  ] },
  sign: { name: "Notice or sign", palette: "plain", shape: "wide", texts: {}, make: H => [
    band(36, 36, 928, H - 72, "accent", { type: "frame", line: 16, round: 34 }), words("title", "What the sign says", 100, H * .13, 800, H * .54, H * .26, {}), words("details", "Smaller words below", 100, H * .71, 800, H * .13, H * .07, { font: "simple" }),
  ] },
  caption: { name: "Words on a photo", palette: "night", shape: "square", texts: {}, make: H => [
    photo(0, 0, WIDE, H, { fixed: true }), words("title", "Your words", 50, H * .73, 900, H * .23, H * .13, { color: "#ffffff", edge: "#0a0f1e" }),
  ] },
  empty: { name: "Empty page", palette: "plain", shape: "tall", texts: {}, make: H => [words("title", "Your words", 80, H * .1, 840, H * .2, H * .13, {})] },
});

let lately = 0;
export const newId = () => `t${++lately}`;
/** KEEP-WORK-1: a poster from before, or null when it is not one. New things on it never get a number it already has. */
export function asPoster(kept) {
  if (!DESIGNS[kept?.design] || !PALETTES[kept.palette] || !(SHAPES[kept.shape] || kept.shape === "own") || !(kept.high > 0) || !Array.isArray(kept.things) || !kept.things.every(thing => /^t\d{1,9}$/.test(thing?.id) && thing.w > 0 && thing.h > 0)) return null;
  for (const { id, photo } of kept.things) for (const one of [id, photo]) lately = Math.max(lately, Number(String(one ?? "t0").slice(1)) || 0);
  return { ...kept, own: kept.own ?? {}, rest: kept.rest ?? {} };
}
/** @param texts by role; what a design has no place for is kept in `rest`, so another design may use it. */
export function newPoster(design, { shape, palette, paper = "letter", texts = {}, photo: held = null, high, translate = text => text } = {}) {
  const has = DESIGNS[design], own = Object.fromEntries(Object.entries(has.texts).map(([role, text]) => [role, translate(text)])), all = { ...own, ...texts }, H = high ?? highOf(shape ?? has.shape, paper);
  return { design, shape: shape ?? has.shape, palette: palette ?? has.palette, high: H, own, rest: { ...texts }, things: has.make(H).map(thing => ({ ...thing, id: newId(), ...(thing.role && "text" in thing ? { text: all[thing.role] ?? "" } : {}), ...(thing.type === "photo" ? { photo: held } : {}) })) };
}
/** What was said in the chat, for a design: a number or a price it has no place of its own for goes to the details. */
export function fitting(design, texts) { const places = new Set(DESIGNS[design].make(WIDE).map(({ role }) => role)), fit = {}, over = []; for (const [role, text] of Object.entries(texts)) if (places.has(role)) fit[role] = text; else over.push(text); if (over.length && places.has("details")) fit.details = [fit.details, ...over].filter(Boolean).join("\n"); return fit; }
/** What the owner wrote, by role. The words a design came with are not theirs. */
export function writtenOn(poster) { const all = { ...poster.rest }; for (const { role, text } of poster.things) if (role && text !== undefined) { if (text.trim() && text !== poster.own[role]) all[role] = text; else delete all[role]; } return all; }
const photoOn = poster => poster.things.find(({ type, photo: held }) => type === "photo" && held)?.photo ?? null;
/** The same words and photo in another design. */
export function redesign(poster, design, options = {}) { return newPoster(design, { ...options, texts: writtenOn(poster), photo: photoOn(poster) }); }
/**
 * Another shape of sheet. What still lies where the design put it is placed
 * anew; what the owner moved, added or colored keeps its place in proportion.
 */
export function reshape(poster, shape, { paper = "letter", high } = {}) {
  const H = high ?? highOf(shape, paper), by = H / poster.high, less = Math.min(1, by), from = DESIGNS[poster.design].make(poster.high), to = DESIGNS[poster.design].make(H), key = ({ type, role, art, x }, list) => role ?? `${type} ${art ?? ""} ${list.filter(one => !one.role && one.type === type && one.art === art).findIndex(one => one.x === x)}`;
  const spots = new Map(from.map(thing => [key(thing, from), thing])), places = new Map(to.map(thing => [key(thing, to), thing]));
  return { ...poster, shape, high: H, things: poster.things.map(thing => {
    const name = key(thing, from), was = spots.get(name), next = places.get(name);
    if (was && next && !thing.added && ["x", "y", "w", "h", "turn", "size"].every(part => was[part] === thing[part])) { const { x, y, w, h, turn, size } = next; return { ...thing, x, y, w, h, turn, ...(size ? { size } : {}) }; }
    if (thing.type === "band" || thing.type === "frame" || thing.type === "strip") return { ...thing, y: thing.y * by, h: thing.h * by };
    return { ...thing, y: thing.y * by, w: thing.w * less, h: thing.h * less, ...(thing.size ? { size: thing.size * less } : {}) };
  }) };
}
export const isEmpty = thing => thing.type === "photo" ? !thing.photo : "text" in thing && !thing.text.trim();

/* ── Painting ────────────────────────────────────────────────── */
const widths = new Map();
/** The width of a text one point high, measured once for each font. */
export function ruler(c, font) { return text => { const key = `${font} ${text}`; if (!widths.has(key)) { if (widths.size > 5000) widths.clear(); c.save(); c.font = fontOf(font, 100); widths.set(key, c.measureText(text).width / 100); c.restore(); } return widths.get(key); }; }
/** Words made larger or smaller where they stand: they grow into free room only, not over a neighbor or out of the color they stand on. */
export function resized(thing, poster, by, size) {
  if (by < 1) return { ...thing, size };
  const w = Math.max(thing.w, Math.min(thing.w * by, WIDE * .94)), x = Math.min(WIDE * .97 - w / 2, Math.max(WIDE * .03 + w / 2, thing.x)), top = thing.y - thing.h / 2, foot = thing.y + thing.h / 2; let least = WIDE * .02, most = poster.high - WIDE * .02;
  for (const one of poster.things) {
    if (one.id === thing.id) continue; const high = one.y - one.h / 2, low = one.y + one.h / 2;
    if (one.type === "band" || one.type === "frame") { if (high <= thing.y && low >= thing.y) { least = Math.max(least, high + 8); most = Math.min(most, low - 8); } else if (high > thing.y) most = Math.min(most, high - 8); else least = Math.max(least, low + 8); continue; }
    if (Math.abs(one.x - x) >= (one.w + w) / 2) continue;
    if (one.y > thing.y) most = Math.min(most, high); else if (one.y < thing.y) least = Math.max(least, low);
  }
  least = Math.min(least, top); most = Math.max(most, foot); const h = Math.min(thing.h * by, most - least), y = Math.min(most - h / 2, Math.max(least + h / 2, thing.y)); return { ...thing, size, w, h, x, y };
}
/** A free square for something put on from the chat: as large as there is room for, rather beside the middle than on the edge. */
export function freeSpot(poster, sizes = [210, 170, 130, 100]) {
  const taken = poster.things.filter(({ type, fixed, w }) => type !== "frame" && !(type === "band") && !(type === "photo" && fixed && w === WIDE)).map(({ x, y, w, h }) => [x - w / 2, y - h / 2, x + w / 2, y + h / 2]);
  for (const s of sizes) { let best = null; for (let y = s / 2 + 50; y <= poster.high - s / 2 - 50; y += 20) for (let x = s / 2 + 50; x <= WIDE - s / 2 - 50; x += 25) { if (taken.some(([a, b, c, d]) => x + s / 2 > a && x - s / 2 < c && y + s / 2 > b && y - s / 2 < d)) continue; const far = Math.abs(x - WIDE / 2) + Math.abs(y - poster.high / 2) * .5; if (!best || far < best.far) best = { x, y, far }; } if (best) return { x: best.x, y: best.y, s }; }
  return { x: WIDE - 110, y: 110, s: 120 };
}
/** The letters came later than the first picture. */
export const forgetWidths = () => widths.clear();
/** The part of a photo that fills w by h. */
export function cover(photo, w, h) { const by = Math.max(w / photo.width, h / photo.height), wide = w / by, high = h / by; return [(photo.width - wide) / 2, (photo.height - high) * .42, wide, high]; }

/** One thing, its upper left corner at 0, 0. @param ghosts "faint" on the screen, "full" in the small pictures, else what is empty is left out */
export function paintThing(c, thing, { palette, photos = new Map(), lights = new Map(), ghosts = "", translate = text => text }) {
  const { w, h, type } = thing, color = colorOf(thing.color, palette), empty = isEmpty(thing); if (empty && !ghosts) return;
  c.save(); const faint = empty && ghosts === "faint";
  if (type === "band") paintBand(c, thing, color, { plain: palette === "plain", round: thing.round ?? 0 });
  else if (type === "frame") { c.strokeStyle = color; c.lineWidth = thing.line; c.beginPath(); c.roundRect(thing.line / 2, thing.line / 2, w - thing.line, h - thing.line, thing.round ?? 0); c.stroke(); }
  else if (type === "drawing") {
    c.scale(w / 100, h / 100); const light = lights.get(thing.art), flat = c => { for (const [path, as] of DRAWINGS[thing.art].parts) { const shape = new Path2D(path); if (as === "shine" && light) continue; if (as === "line" || as === "shine") { c.lineWidth = as === "line" ? 1.4 : 3; c.lineCap = "round"; c.strokeStyle = as === "line" ? colorOf("ink", palette) : "rgb(255 255 255/.7)"; c.stroke(shape); } else { c.fillStyle = as && colorOf(as, palette) !== color ? colorOf(as, palette) : as ? colorOf("accent", palette) : color; c.fill(shape); } } };
    if (light) paintSolid(c, `${thing.art} ${color} ${palette}`, light, flat); else flat(c);
  } else if (type === "photo") {
    c.beginPath(); c.roundRect(0, 0, w, h, thing.round ?? 0); c.clip(); const held = photos.get(thing.photo);
    if (held) { c.imageSmoothingQuality = "high"; c.drawImage(held, ...cover(held, w, h), 0, 0, w, h); }
    else { c.fillStyle = "#9fb3cc"; c.fillRect(0, 0, w, h); const s = Math.min(w, h) * .3; c.translate(w / 2 - s / 2, h / 2 - s / 2); c.scale(s / 24, s / 24); c.strokeStyle = "#fff"; c.lineWidth = 1.6; c.lineJoin = c.lineCap = "round"; c.stroke(new Path2D("M3 5h18v14H3ZM3 16l5-5 5 5 3-3 5 4M15.500 9.500h.1")); }
  } else if (type === "strip") paintStrip(c, thing, { palette, faint, color, translate });
  else {
    const said = empty ? translate(thing.label) : thing.text.trim(), text = thing.caps ? said.toLocaleUpperCase() : said, { lines, size, high } = layWords(thing, text, ruler(c, thing.font)), top = (h - lines.length * high) / 2;
    c.globalAlpha = faint ? .42 : 1; c.font = fontOf(thing.font, size); c.textAlign = thing.align; c.textBaseline = "alphabetic"; c.fillStyle = color; const x = thing.align === "center" ? w / 2 : thing.align === "right" ? w : 0;
    lines.forEach((line, at) => { const y = top + at * high + high / 2 + size * (thing.font === "hand" ? .26 : .35); if (thing.edge) { c.strokeStyle = thing.edge; c.lineWidth = size * .16; c.lineJoin = "round"; c.strokeText(line, x, y); } // Large words on a colored sheet stand off it a little.
      c.save(); if (size > 70 && !faint && palette !== "plain" && !thing.edge) shadow(c, "rgb(0 0 0/.32)", size * .07, size * .035); c.fillText(line, x, y); c.restore(); });
  }
  c.restore();
}
/** Eight pieces with the number on each, cut along the dashes and torn off. */
function paintStrip(c, thing, { palette, faint, color, translate }) {
  const { w, h } = thing, n = 8, wide = w / n, text = thing.text.trim() || translate(thing.label), box = { w: h * .86, h: wide * .8, size: wide * .34, font: "bold" }, { lines, size, high } = layWords(box, text, ruler(c, "bold"));
  c.fillStyle = colorOf("soft", palette); c.fillRect(0, 0, w, h); c.strokeStyle = color; c.lineWidth = 2; c.setLineDash([10, 8]); c.beginPath(); c.moveTo(0, 1); c.lineTo(w, 1); for (let at = 1; at < n; at++) { c.moveTo(at * wide, 0); c.lineTo(at * wide, h); } c.stroke(); c.setLineDash([]);
  c.globalAlpha = faint ? .42 : 1; c.font = fontOf("bold", size); c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillStyle = color;
  for (let at = 0; at < n; at++) { c.save(); c.translate((at + .5) * wide, h / 2); c.rotate(-Math.PI / 2); lines.forEach((line, row) => c.fillText(line, 0, (row - lines.length / 2 + .5) * high + size * .35)); c.restore(); }
}
/** The whole sheet, 1000 wide. */
export function paintPoster(c, poster, options = {}) {
  c.save(); paintGround(c, poster.design, poster.palette, PALETTES[poster.palette], WIDE, poster.high); c.beginPath(); c.rect(0, 0, WIDE, poster.high); c.clip();
  for (const thing of poster.things) { c.save(); c.translate(thing.x, thing.y); c.rotate(thing.turn * Math.PI / 180); c.translate(-thing.w / 2, -thing.h / 2); paintThing(c, thing, { ...options, palette: poster.palette }); c.restore(); }
  c.restore();
}
/** Where something dragged clicks into place: the middle and the margins of the sheet, and the middles of the others. A middle goes before a margin. */
export function snap(thing, poster, near = 9) {
  const lines = [], to = (value, half, places, way) => { let best = null; for (const place of places) for (const part of place.middle ? [0] : [-half, half]) { const off = place.at - (value + part); const far = Math.abs(off) + (place.middle ? 0 : near); if (Math.abs(off) <= near && (!best || far < best.far)) best = { off, far, at: place.at }; } if (best) lines.push([way, best.at]); return value + (best?.off ?? 0); };
  const others = poster.things.filter(({ id, type }) => id !== thing.id && type !== "band" && type !== "frame"), straight = thing.turn % 180 === 0, sides = (part, long, all) => [{ at: long / 2, middle: true }, ...others.map(one => ({ at: one[part], middle: true })), ...(straight ? [{ at: 40 }, { at: all - 40 }] : [])];
  return { x: to(thing.x, thing.w / 2, sides("x", WIDE, WIDE), "x"), y: to(thing.y, thing.h / 2, sides("y", poster.high, poster.high), "y"), lines };
}
