/**
 * PHOTO-FIX-1: crop, turn, straighten, brighten and shrink a photo. The sums
 * are pure and tested; paint() draws on the canvas it is given.
 *
 * A look is what the owner chose. The photo is mirrored after its quarter
 * turns, then leaned, and enlarged just enough that no empty corner shows.
 * The box is what is kept, in shares of the turned photo's sides.
 * PHOTO-COLOR-1: light, contrast, color and warmth are one curve and one
 * table of colors, the same for what is seen and what is saved.
 */
export const WHOLE = Object.freeze({ x: 0, y: 0, w: 1, h: 1 });
export const SHAPES = Object.freeze(["free", "1:1", "round", "4:3", "3:2", "16:9"]);
export const LEAN = 20, LIGHT = 60;
/** What the sliders do to the colors, and how far each one goes. */
export const TONES = Object.freeze({ light: 60, contrast: 60, color: 100, warm: 60 });
const EVEN = Object.freeze({ light: 0, contrast: 0, color: 0, warm: 0 });
const LEAST = .05;
export const freshLook = (turn = 0) => ({ turn, mirror: false, lean: 0, ...EVEN, gray: false, old: false, better: null, box: { ...WHOLE }, shape: "free", words: null });

/** KEEP-WORK-1: a look that was kept, read like a stranger's file. Null when it is none. */
export function keptLook(was) {
  const number = (value, most, least = -most) => typeof value === "number" && value >= least && value <= most, box = was?.box, words = was?.words, better = was?.better, tones = each => Object.entries(TONES).every(([key, most]) => number(each[key], most));
  if (![0, 1, 2, 3].includes(was?.turn) || !number(was.lean, LEAN) || !tones(was) || typeof was.shape !== "string" || !/^(?:free|round|\d{1,3}(?:\.\d+)?:\d{1,3}(?:\.\d+)?)$/.test(was.shape)) return null;
  if (!box || !["x", "y", "w", "h"].every(key => number(box[key], 1, 0)) || !(box.w > 0 && box.h > 0)) return null;
  if (better && !(tones(better) && number(better.from, 1) && number(better.to, 2))) return null;
  if (words && !(["text", "date", "stamp", "ink"].every(key => typeof words[key] === "string") && number(words.x, 1, 0) && number(words.y, 1, 0) && number(words.size, 1, 0))) return null;
  return { ...freshLook(was.turn), ...Object.fromEntries(["mirror", "gray", "old"].map(key => [key, was[key] === true])), ...Object.fromEntries(["lean", "shape", ...Object.keys(TONES)].map(key => [key, was[key]])), box: { ...box }, better: better ?? null, words: words ?? null };
}

const within = (value, least, most) => Math.min(most, Math.max(least, value));
/** The photo's sides after its quarter turns. */
export const sides = (width, height, turn) => turn % 2 ? [height, width] : [width, height];
/** How much a leaning photo must grow to fill its own frame. */
export function growth(lean, W, H) { const a = Math.abs(lean) * Math.PI / 180; return Math.cos(a) + Math.sin(a) * Math.max(W / H, H / W); }

/** Width through height of a shape such as "4:3", lying down or standing up like the photo. "35:45" always stands up. Null for free. */
export function shapeRatio(shape, W, H) {
  if (shape === "round") return 1;
  const [a, b] = String(shape).split(":").map(Number); if (!(a > 0 && b > 0)) return null;
  if (a < b) return a / b;
  const long = Math.max(a, b) / Math.min(a, b); return H > W ? 1 / long : long;
}
/** The largest box of this shape, round the middle of the box before. */
export function shapedBox(box, shape, W, H) {
  const ratio = shapeRatio(shape, W, H); if (!ratio) return { ...box };
  const k = ratio * H / W, w = Math.min(1, k), h = w / k, x = box.x + box.w / 2 - w / 2, y = box.y + box.h / 2 - h / 2;
  return { x: within(x, 0, 1 - w), y: within(y, 0, 1 - h), w, h };
}
/**
 * The box after a pull of dx, dy (shares). `hold` says which sides are held:
 * {x: 1, y: 0} is the right side, {x: -1, y: -1} the top left corner and
 * {x: 0, y: 0} the whole box. A shape is kept while it is pulled.
 */
export function pulled(box, hold, dx, dy, ratio, W, H) {
  if (!hold.x && !hold.y) return { ...box, x: within(box.x + dx, 0, 1 - box.w), y: within(box.y + dy, 0, 1 - box.h) };
  let left = box.x, top = box.y, right = box.x + box.w, bottom = box.y + box.h;
  if (!ratio) {
    if (hold.x < 0) left = within(left + dx, 0, right - LEAST); if (hold.x > 0) right = within(right + dx, left + LEAST, 1);
    if (hold.y < 0) top = within(top + dy, 0, bottom - LEAST); if (hold.y > 0) bottom = within(bottom + dy, top + LEAST, 1);
    return { x: left, y: top, w: right - left, h: bottom - top };
  }
  const k = ratio * H / W, room = (side, from, to) => side > 0 ? 1 - from : side < 0 ? to : 2 * Math.min((from + to) / 2, 1 - (from + to) / 2);
  const wishes = []; if (hold.x) wishes.push(box.w + hold.x * dx); if (hold.y) wishes.push(k * (box.h + hold.y * dy));
  const most = Math.min(room(hold.x, left, right), k * room(hold.y, top, bottom)), w = within(Math.max(...wishes), Math.min(most, Math.max(LEAST, k * LEAST)), most), h = w / k;
  return { x: hold.x > 0 ? left : hold.x < 0 ? right - w : (left + right - w) / 2, y: hold.y > 0 ? top : hold.y < 0 ? bottom - h : (top + bottom - h) / 2, w, h };
}
/** PAPER-REAL-1: "crop off the left side": a fifth of what is left goes there, or a half. */
export function trimmedBox({ x, y, w, h }, side, half = false) {
  const less = half ? .5 : .2, a = Math.min(w * less, Math.max(0, w - LEAST)), b = Math.min(h * less, Math.max(0, h - LEAST));
  return side === "left" ? { x: x + a, y, w: w - a, h } : side === "right" ? { x, y, w: w - a, h } : side === "top" ? { x, y: y + b, w, h: h - b } : { x, y, w, h: h - b };
}
/** One quarter turn to the right of what is seen: the box goes with it. */
export function turnedLook(look) {
  const { x, y, w, h } = look.box;
  return { ...look, turn: (look.turn + (look.mirror ? 3 : 1)) % 4, box: { x: 1 - y - h, y: x, w: h, h: w } };
}
export const mirroredLook = look => ({ ...look, mirror: !look.mirror, lean: -look.lean || 0, box: { ...look.box, x: 1 - look.box.x - look.box.w } });

/**
 * The pixels the picture is saved with. Never more than the photo has.
 * @param size {} for all of them, or one of {long}, {wide}, {high}
 * @param most the most pixels this device should hold at once
 */
export function sizeOf(width, height, look, size = {}, most = 40e6) {
  const [W, H] = sides(width, height, look.turn), z = growth(look.lean, W, H), w = look.box.w * W / z, h = look.box.h * H / z;
  const by = Math.min(1, size.long ? size.long / Math.max(w, h) : 1, size.wide ? size.wide / w : 1, size.high ? size.high / h : 1, Math.sqrt(most / (w * h)));
  return [Math.max(1, Math.round(w * by)), Math.max(1, Math.round(h * by))];
}
/** Lifts or lowers the middle and leaves black and white where they are, so a bright sky stays a sky. */
const bent = (x, by) => x * by / (1 + (by - 1) * x), times = (a, b) => [0, 1, 2].map(row => [0, 1, 2].map(at => a[row][0] * b[0][at] + a[row][1] * b[1][at] + a[row][2] * b[2][at]));
const LUMA = [.2126, .7152, .0722], STEPS = 64, DOUBLED = 34;
/** Each color a share `by` away from its own gray: 0 is gray, 1 as it was, 2 twice as strong. */
const strength = by => [0, 1, 2].map(row => LUMA.map((part, at) => part * (1 - by) + (row === at ? by : 0)));
const SEPIA = [[.393, .769, .189], [.349, .686, .168], [.272, .534, .131]];
/** Red up and blue down for warm, without making the photo lighter or darker. */
function warmed(warm) { const t = warm / TONES.warm, gain = [1 + .18 * t, 1 + .02 * t, 1 - .26 * t], all = LUMA.reduce((sum, part, at) => sum + part * gain[at], 0); return gain.map((each, row) => [0, 1, 2].map(at => row === at ? each / all : 0)); }
/**
 * What is done to every point of the photo: first the curve, the same for red, green and blue, then the mix of the three.
 * @returns {{curve: number[], mix: number[][]} | null} null when nothing is changed
 */
export function tonesOf({ light = 0, contrast = 0, color = 0, warm = 0, gray = false, old = false, better = null }) {
  if (!light && !contrast && !color && !warm && !gray && !old && !better) return null;
  const { from = 0, to = 1 } = better ?? {}, lift = 2 ** (light / DOUBLED), pull = 2 ** ((contrast - (old ? 14 : 0)) / 40);
  const curve = Array.from({ length: STEPS + 1 }, (_, at) => {
    const x = bent(within((at / STEPS - from) / (to - from), 0, 1), lift), off = 2 * x - 1, y = .5 + Math.sign(off) * bent(Math.abs(off), pull) / 2;
    return old ? .06 + y * .9 : y; // An old print has no deep black any more.
  });
  const mix = times(strength(1 + color / 100), warmed(warm)); return { curve, mix: gray ? times(strength(0), mix) : old ? times(SEPIA.map(row => row.map(part => part / 1.2)), mix) : mix };
}
/** The same as a filter for CSS and for a canvas. It is written into the page under `id`, so what is being saved keeps its own. */
export function filterOf(look, id = "photo-tones", document = globalThis.document) {
  const tones = tonesOf(look); if (!tones) return "none";
  let filter = document.getElementById(id);
  if (!filter) {
    const made = (name, more = {}) => { const node = document.createElementNS("http://www.w3.org/2000/svg", name); for (const [key, value] of Object.entries(more)) node.setAttribute(key, value); return node; };
    const svg = made("svg", { width: 0, height: 0, "aria-hidden": "true", style: "position:absolute" }), curve = made("feComponentTransfer"); filter = made("filter", { id, x: 0, y: 0, width: 1, height: 1, "color-interpolation-filters": "sRGB" });
    curve.append(...["R", "G", "B"].map(each => made(`feFunc${each}`, { type: "table" }))); filter.append(curve, made("feColorMatrix", { type: "matrix" })); svg.append(filter); document.body.append(svg);
  }
  const short = list => list.map(each => each.toFixed(4)).join(" "), [curve, mix] = filter.children;
  for (const part of curve.children) part.setAttribute("tableValues", short(tones.curve)); mix.setAttribute("values", `${tones.mix.map(row => `${short(row)} 0 0`).join(" ")} 0 0 0 1 0`);
  return `url(#${id})`;
}

/** A small copy of a photo as numbers, to see how light and how colorful it is. */
export function samplesOf(photo, document = globalThis.document) {
  const by = Math.min(1, 220 / Math.max(photo.width, photo.height)), canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(photo.width * by)); canvas.height = Math.max(1, Math.round(photo.height * by));
  const pen = canvas.getContext("2d", { willReadFrequently: true }); pen.imageSmoothingQuality = "high"; pen.drawImage(photo, 0, 0, canvas.width, canvas.height);
  const { data } = pen.getImageData(0, 0, canvas.width, canvas.height); canvas.width = canvas.height = 0; return data;
}
/**
 * What makes this photo better, measured from the photo: its darkest point
 * becomes black and its brightest white, a dark middle comes up, a flat or
 * pale photo gets contrast and color, and a slight blue or yellow
 * tint mostly goes. A photo that has all that is left nearly as it was.
 * @param data red, green, blue, alpha, 0 to 255
 */
export function betterOf(data) {
  const tone = new Uint32Array(256), high = new Uint32Array(256), grays = Array.from({ length: 256 }, () => [0, 0, 0]); let count = 0, color = 0, plain = 0;
  for (let at = 0; at < data.length; at += 4) {
    if (data[at + 3] < 128) continue;
    const r = data[at], g = data[at + 1], b = data[at + 2], top = Math.max(r, g, b), low = Math.min(r, g, b);
    tone[Math.round(r * LUMA[0] + g * LUMA[1] + b * LUMA[2])]++; high[top]++; count++; color += (top - low) / 255;
    // A tint shows where a thing should be gray. A sunset or a lawn has its color by right.
    if (top > 24 && top - low < top * .28) { const bin = grays[top]; bin[0]++; bin[1] += b - r; bin[2] += (r + g + b) / 3; plain++; }
  }
  // And it lies over dark and bright things alike: a pale sky alone is no tint.
  let t = 0; if (plain > count * .08) {
    const thirds = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; let passed = 0;
    for (const bin of grays) { const third = thirds[Math.min(2, Math.floor((passed + bin[0] / 2) * 3 / plain))]; bin.forEach((each, at) => { third[at] += each; }); passed += bin[0]; }
    const offs = thirds.filter(([many]) => many).map(([, off, all]) => off / all); if (offs.every(off => off > 0) || offs.every(off => off < 0)) t = offs.reduce((least, off) => Math.abs(off) < Math.abs(least) ? off : least);
  }
  const none = { from: 0, to: 1, ...EVEN }; if (!count) return none;
  const at = (bins, share) => { let left = share * count; for (let bin = 0; bin < 256; bin++) { left -= bins[bin]; if (left <= 0) return bin / 255; } return 1; };
  let from = Math.min(.3, at(tone, .005)), to = Math.max(.42, at(high, .995)); if (from < .03) from = 0; if (to > .96) to = 1;
  const seen = share => within((at(tone, share) - from) / (to - from), .01, .99), middle = seen(.5), goal = middle < .42 ? middle + .6 * (.46 - middle) : middle > .7 ? middle - .5 * (middle - .62) : middle;
  // A night is meant to be dark: where nearly all is black, only a little.
  const light = within(Math.round(DOUBLED * Math.log2(goal * (1 - middle) / (middle * (1 - goal)))), -25, middle < .07 ? 24 : 45);
  const spread = seen(.9) - seen(.1), strong = color / count / (to - from);
  return { from, to, light, contrast: within(Math.round((.55 - spread) * 45), 0, 18), color: strong < .015 ? 0 : within(Math.round((.3 - strong) * 100), 0, 26), warm: strong < .015 || Math.abs(t) < .035 ? 0 : within(Math.round(t * 110), -18, 18) };
}
const sliders = ({ light, contrast, color, warm }) => ({ light, contrast, color, warm });
/** The look with that on it, in place of what the sliders said; null takes it off again. */
export const betterLook = (look, better) => ({ ...look, ...(better ? sliders(better) : EVEN), better });
/** For another photo of a batch: its own numbers, and what the owner moved by hand on top. */
export const sameBetter = (look, own) => !look.better ? look : { ...look, better: own, ...Object.fromEntries(Object.entries(TONES).map(([key, most]) => [key, within(own[key] + look[key] - look.better[key], -most, most)])) };
/** Half of it, when it was too much. */
export const halfBetter = look => ({ ...look, ...Object.fromEntries(Object.keys(TONES).map(key => [key, Math.round(look[key] / 2)])), better: { from: look.better.from / 2, to: (1 + look.better.to) / 2, ...Object.fromEntries(Object.keys(TONES).map(key => [key, Math.round(look.better[key] / 2)])) } });
/** What was done, in words, and only what can be seen. */
export function betterWords({ from, to, light, contrast, color, warm }) {
  const more = " The sliders do more or less.";
  if (light >= 8 || from < .1 && to < .7) return `I made it brighter.${more}`; if (light <= -8) return `I made it a little darker.${more}`;
  if (from + 1 - to > .08 || contrast >= 8) return color >= 8 ? `I gave it more contrast and color.${more}` : `I gave it more contrast.${more}`;
  if (color >= 8) return `I gave it more color.${more}`; if (warm >= 6) return `I made its colors warmer.${more}`; if (warm <= -6) return `I made its colors cooler.${more}`;
  return "This photo is good already, so I changed very little.";
}

/** Draws `box` of the photo over the whole canvas. */
export function paint(canvas, photo, look, box = look.box, { filter = "none", ground = "" } = {}) {
  const pen = canvas.getContext("2d"), { width, height } = photo, [W, H] = sides(width, height, look.turn), z = growth(look.lean, W, H);
  pen.setTransform(1, 0, 0, 1, 0, 0); pen.filter = "none"; pen.clearRect(0, 0, canvas.width, canvas.height);
  if (ground) { pen.fillStyle = ground; pen.fillRect(0, 0, canvas.width, canvas.height); }
  pen.imageSmoothingQuality = "high"; pen.filter = filter;
  pen.scale(canvas.width / (box.w * W), canvas.height / (box.h * H)); pen.translate(W / 2 - box.x * W, H / 2 - box.y * H);
  pen.rotate(look.lean * Math.PI / 180); pen.scale(look.mirror ? -z : z, z); pen.rotate(look.turn * Math.PI / 2);
  pen.drawImage(photo, -width / 2, -height / 2); pen.setTransform(1, 0, 0, 1, 0, 0); pen.filter = "none";
}

/**
 * PHOTO-WORDS-1: words on the photo. They belong to the part that is kept, so
 * they stay where they are seen when the photo below is turned or mirrored.
 * x and y are their middle in shares of that part, and size is the height of
 * the letters as a share of its shorter side: a small picture on the screen
 * and the large one that is saved look the same.
 */
const INK = { white: "#ffffff", black: "#111318", gold: "#ffd23f", red: "#f03a33", pink: "#ff8ac4", blue: "#3d7dff", green: "#49c96d" };
export const INKS = Object.freeze(Object.keys(INK));
export const LEAST_WORDS = .03, MOST_WORDS = .3;
const LEAD = 1.2, FACE = '"DM Sans", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
export const wordsFont = size => `700 ${size}px ${FACE}`;
/** What stands on the photo: the owner's words, then the date. A date is never broken in two. */
export const shownWords = words => words ? [String(words.text ?? "").replace(/\s+/g, " ").trim(), String(words.stamp ?? "").replace(/\s/g, "\u00a0")].filter(Boolean).join(" · ") : "";
/**
 * The words after a wish about them.
 * @param old what is on it; where nothing is, words begin in their usual place, except while the owner types
 * @param wish {text, typed, date: "day" | "time", today, day: "July 4", at: [x, y], ink, size: "big" | "small" | "bigger" | "smaller" | number, off: "text" | "date"}
 */
export function wordsAfter(old, wish) {
  const had = !!shownWords(old), next = { text: "", date: "", stamp: "", x: .5, y: 1, size: .09, ink: "white", ...((had || wish.typed) && old) };
  if (wish.off) { const date = next.stamp && (wish.off === "date" || !next.text); return date ? { ...next, date: "", stamp: "" } : { ...next, text: "" }; }
  if (!had && (wish.date || wish.today) && !wish.text) Object.assign(next, { x: 1, y: 1, size: .055 });
  // "Change the date to July 4": what else was written stays beside it.
  if (wish.day) return { ...next, text: next.stamp && next.text ? `${next.text} · ${wish.day}` : wish.day, date: "", stamp: "" };
  if ("text" in wish) next.text = wish.text; if ("date" in wish) { next.date = wish.date; if (!wish.date) next.stamp = ""; }
  if (wish.at) { const [x, y] = wish.at; next.x = x ?? next.x; next.y = y ?? next.y; } if (wish.ink) next.ink = wish.ink;
  if (wish.size) next.size = within({ big: .15, small: .055, bigger: next.size * 1.35, smaller: next.size / 1.35 }[wish.size] ?? wish.size, LEAST_WORDS, MOST_WORDS);
  return next;
}
function wrapped(pen, text, wide) {
  const lines = []; let line = "";
  for (const word of text.split(" ")) { const longer = line ? `${line} ${word}` : word; if (line && pen.measureText(longer).width > wide) { lines.push(line); line = word; } else line = longer; }
  return [...lines, line];
}
/** Where the words stand on a picture of W by H: inside it, or inside its circle, however long they are. Null when there are none. */
export function layWords(pen, words, W, H, round = false) {
  const text = shownWords(words); if (!text) return null;
  const short = Math.min(W, H), edge = short * .035, wide = (round ? short * .8 : W) - 2 * edge, high = (round ? short * .6 : H) - 2 * edge;
  let size = words.size * short, lines, w = 0, h = 0;
  for (let tries = 0; tries < 60; tries++, size *= .94) {
    pen.font = wordsFont(size); lines = wrapped(pen, text, wide); w = Math.max(...lines.map(line => pen.measureText(line).width)); h = lines.length * size * LEAD;
    if (w <= wide && h <= high) break;
  }
  let x = within(words.x * W, edge + w / 2, W - edge - w / 2), y = within(words.y * H, edge + h / 2, H - edge - h / 2);
  // In a circle they come towards the middle until all four corners are inside.
  const r = short / 2 - edge; if (round) for (let step = 0; step < 50 && Math.hypot(Math.abs(x - W / 2) + w / 2, Math.abs(y - H / 2) + h / 2) > r; step++) { x += (W / 2 - x) * .08; y += (H / 2 - y) * .08; }
  return { lines, size, x, y, w, h };
}
/** Draws them and says where. An edge in the opposite tone keeps them readable on any photo. */
export function paintWords(canvas, words, round = false) {
  const pen = canvas.getContext("2d"), laid = layWords(pen, words, canvas.width, canvas.height, round); if (!laid) return null;
  const { lines, size, x, y, h } = laid;
  Object.assign(pen, { font: wordsFont(size), textAlign: "center", textBaseline: "middle", lineJoin: "round", lineWidth: size * .14, strokeStyle: words.ink === "black" ? "rgb(255 255 255/.75)" : "rgb(6 10 24/.6)", fillStyle: INK[words.ink] ?? INK.white });
  lines.forEach((line, at) => { const down = y - h / 2 + (at + .54) * size * LEAD; pen.strokeText(line, x, down); pen.fillText(line, x, down); });
  return laid;
}
/** Keeps the circle and leaves the corners clear, or of one color. */
function rounded(canvas, ground) {
  const pen = canvas.getContext("2d"), { width, height } = canvas;
  pen.globalCompositeOperation = "destination-in"; pen.beginPath(); pen.ellipse(width / 2, height / 2, width / 2, height / 2, 0, 0, Math.PI * 2); pen.fill();
  if (ground) { pen.globalCompositeOperation = "destination-over"; pen.fillStyle = ground; pen.fillRect(0, 0, width, height); } pen.globalCompositeOperation = "source-over";
}

/**
 * The finished picture as bytes. With `under` (a number of bytes) the quality
 * goes down first, then the size, until it fits.
 * @returns {{bytes: Uint8Array, width: number, height: number}}
 */
export async function pictureOf(photo, look, { size = {}, type = "jpg", under = 0, most } = {}, document = globalThis.document) {
  const filter = filterOf(look, "photo-tones-saved", document);
  let [width, height] = sizeOf(photo.width, photo.height, look, size, most);
  const mime = type === "png" ? "image/png" : "image/jpeg", canvas = document.createElement("canvas"), ground = type === "png" ? "" : "#fff", circle = look.shape === "round";
  // Her letters are read from the app the first time they are needed.
  if (shownWords(look.words)) await document.fonts?.load(wordsFont(20), shownWords(look.words)).catch(() => {});
  try {
    for (let round = 0; round < 12; round++) {
      canvas.width = width; canvas.height = height; paint(canvas, photo, look, look.box, { filter, ground }); if (circle) rounded(canvas, ground); paintWords(canvas, look.words, circle);
      for (const quality of under ? [.9, .8, .68] : [.92]) {
        const blob = await new Promise(done => canvas.toBlob(done, mime, quality)); if (!blob || blob.type !== mime) throw Error("no picture");
        if (!under || blob.size <= under) return { bytes: new Uint8Array(await blob.arrayBuffer()), width, height };
      }
      width = Math.max(1, Math.round(width * .8)); height = Math.max(1, Math.round(height * .8));
    }
    throw Error("no picture");
  } finally { canvas.width = canvas.height = 0; }
}
/**
 * PHOTO-MANY-1: the same change for another photo. Turned and mirrored like the
 * first one, on top of its own turn. A shape is cut from its own middle, unless
 * both photos have the same sides; a free cut takes the same shares of each.
 * @param base the quarter turns the first photo had before it was changed
 * @param first,other {width, height} as the files are
 */
export function sameLook(look, base, first, turn, other) {
  const own = (turn + look.turn - base + 4) % 4, [W, H] = sides(other.width, other.height, own), [w, h] = sides(first.width, first.height, look.turn);
  const alike = Math.abs(W / H - w / h) < .005 * w / h;
  return { ...look, turn: own, box: alike ? { ...look.box } : shapedBox(look.shape === "free" ? look.box : WHOLE, look.shape, W, H) };
}
/** A name nobody in this batch has yet: "Beach edited.jpg", then "Beach edited 2.jpg". */
export function unusedName(name, used) {
  const at = name.lastIndexOf("."), stem = name.slice(0, at), ending = name.slice(at); let mine = name;
  for (let n = 2; used.has(mine.toLowerCase()); n++) mine = `${stem} ${n}${ending}`;
  used.add(mine.toLowerCase()); return mine;
}
/** A file name from the photo's own, without what a file name may not hold. */
export function fixedName(name, type) {
  const stem = String(name ?? "").replace(/\.[^.]*$/, "").replace(/[^\p{L}\p{N} _()-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60).trim();
  return `${stem || "Photo"} edited.${type}`;
}
/** 340 KB, 2.1 MB. */
export const weight = bytes => bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1e6).toFixed(1)} MB`;
