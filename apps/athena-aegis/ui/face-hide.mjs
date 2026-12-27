/**
 * HIDE-FACES-1: where to look for faces, what is hidden, and how. The numbers
 * are pure and tested; the drawing takes canvases it is given. A place is
 * {x, y, w, h} in shares of the photo's sides; `round` is a face, the others
 * are boxes the owner drew.
 */

/** What can cover a face. */
export const COVERS = Object.freeze(["blur", "squares", "smiley"]);
/** The photo is looked at whole, then in halves, thirds and fifths, so the small faces at the back are found too. */
const PARTS = [1, 2, 3, 5], SMALLEST = 120;

/** The parts of a photo that are looked at, in pixels. They overlap, so a face on one's edge is whole in the next. */
export function tilesOf(W, H) {
  const tiles = [], long = Math.max(W, H);
  const steps = (whole, part) => { const many = whole <= part + 1 ? 1 : Math.ceil((whole - part) / (part * .65)) + 1; return Array.from({ length: many }, (_, i) => many === 1 ? 0 : (whole - part) * i / (many - 1)); };
  for (const part of PARTS) {
    const side = long / part; if (part > 1 && side < SMALLEST) break;
    const w = Math.min(W, side), h = Math.min(H, side);
    for (const y of steps(H, h)) for (const x of steps(W, w)) tiles.push({ part, x, y, w, h });
  }
  return tiles;
}

/**
 * One place for each face, from all that was found in all parts. A face cut by
 * the edge of its part is left to the part that shows it whole; in the smallest
 * parts, where a badge can look like a face, she has to be surer.
 */
export function joinFaces(found, W, H) {
  const cut = ({ tile, x, y, w, h }) => { const near = tile.w * .008; return x < tile.x + near && tile.x > 1 || y < tile.y + near && tile.y > 1 || x + w > tile.x + tile.w - near && tile.x + tile.w < W - 1 || y + h > tile.y + tile.h - near && tile.y + tile.h < H - 1; };
  const kept = [];
  for (const face of found.filter(face => face.sure >= (face.tile.part > 3 ? .6 : .5) && !cut(face)).sort((a, b) => b.sure - a.sure)) {
    const same = other => { const wide = Math.min(face.x + face.w, other.x + other.w) - Math.max(face.x, other.x), high = Math.min(face.y + face.h, other.y + other.h) - Math.max(face.y, other.y); return wide > 0 && high > 0 && wide * high > .4 * Math.min(face.w * face.h, other.w * other.h); };
    if (!kept.some(same)) kept.push(face);
  }
  return kept.map(face => wholeHead(face, W, H)).sort((a, b) => a.y - b.y || a.x - b.x);
}
/** The model marks brow to chin. What is hidden also takes the forehead, the chin and the ears. */
export function wholeHead({ x, y, w, h }, W, H) {
  const wide = w * 1.36, high = h * 1.62, left = x + w / 2 - wide / 2, top = y + h * .42 - high / 2;
  return { x: left / W, y: top / H, w: wide / W, h: high / H, round: true, hidden: true };
}

/** Which place is under a tap: the smallest one, so that a child in front of a parent can be reached. -1 when none is. `air` is how far a finger may miss, as shares. */
export function placeAt(places, x, y, [ax, ay] = [0, 0]) {
  let best = -1, size = Infinity;
  places.forEach(({ x: left, y: top, w, h }, at) => { if (x >= left - ax && x <= left + w + ax && y >= top - ay && y <= top + h + ay && w * h < size) { best = at; size = w * h; } });
  return best;
}
/** A tap on nothing hides a round spot there, as large as the faces that were found. */
export function spotAt(places, x, y, W, H) {
  const sizes = places.filter(place => place.round).map(({ w }) => w * W).sort((a, b) => a - b), wide = sizes.length ? sizes[sizes.length >> 1] : Math.min(W, H) * .14, high = wide * 1.2;
  return { x: x - wide / W / 2, y: y - high / H / 2, w: wide / W, h: high / H, round: true, hidden: true, own: true };
}
/** The box between two points. Null when it is too small to be meant. */
export function boxBetween(x, y, toX, toY, W, H) {
  const inside = at => Math.min(1, Math.max(0, at)), [a, b, c, d] = [x, y, toX, toY].map(inside), box = { x: Math.min(a, c), y: Math.min(b, d), w: Math.abs(c - a), h: Math.abs(d - b), round: false, hidden: true, own: true };
  return Math.min(box.w * W, box.h * H) < Math.max(W, H) * .008 ? null : box;
}

/** What the page says about it. */
export function tell(places) {
  const all = places.length, hidden = places.filter(place => place.hidden).length;
  if (!all) return "She finds no face in this photo. Tap what you want to hide, or draw a box over it.";
  if (!hidden) return "Nothing is hidden now. Tap a face to hide it, or draw a box over something else.";
  // Spots and boxes of the owner's own may cover anything.
  const faces = !places.some(place => place.own);
  if (hidden === 1) return faces ? "One face is hidden. Tap it to show it again. Check that none was missed." : "One place is hidden. Tap it to show it again. Check that no face was missed.";
  return faces ? `${hidden} faces are hidden. Tap one to show it again. Check that none was missed.` : `${hidden} places are hidden. Tap one to show it again. Check that no face was missed.`;
}
/** A file name from the photo's own, without what a file name may not hold. */
export function hiddenName(name, type) {
  const stem = String(name ?? "").replace(/\.[^.]*$/, "").replace(/[^\p{L}\p{N} _()-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60).trim();
  return `${stem || "Photo"} hidden.${type}`;
}

const shape = (pen, { round }, x, y, w, h) => { pen.beginPath(); if (round) pen.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); else pen.roundRect(x, y, w, h, Math.min(w, h) * .12); };
/** How many squares a hidden place keeps across its shorter side. Few enough that no feature is left in the saved picture. */
const CELLS = 6;
function smiley(pen, place, x, y, w, h) {
  const gold = pen.createLinearGradient(0, y, 0, y + h); gold.addColorStop(0, "#ffe58a"); gold.addColorStop(1, "#f2b33a"); pen.fillStyle = gold;
  if (!place.round) { shape(pen, place, x, y, w, h); pen.fill(); return; }
  // A circle over the whole oval, so nothing looks out above or below it.
  const r = Math.max(w, h) / 2, cx = x + w / 2, cy = y + h / 2;
  pen.beginPath(); pen.arc(cx, cy, r, 0, Math.PI * 2); pen.fill();
  pen.fillStyle = pen.strokeStyle = "#4a2c08"; pen.lineWidth = r * .1; pen.lineCap = "round";
  for (const side of [-1, 1]) { pen.beginPath(); pen.ellipse(cx + side * r * .34, cy - r * .2, r * .1, r * .16, 0, 0, Math.PI * 2); pen.fill(); }
  pen.beginPath(); pen.arc(cx, cy + r * .06, r * .52, Math.PI * .14, Math.PI * .86); pen.stroke();
}
/** Every square is the average of what was in it. */
export function averaged(data, across, down, step) {
  const out = new Uint8ClampedArray(across * down * 4), wide = across * step;
  for (let row = 0; row < down; row++) for (let col = 0; col < across; col++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let dy = 0; dy < step; dy++) for (let dx = 0; dx < step; dx++) { const at = ((row * step + dy) * wide + col * step + dx) * 4, solid = data[at + 3]; r += data[at] * solid; g += data[at + 1] * solid; b += data[at + 2] * solid; a += solid; }
    const at = (row * across + col) * 4; if (a) { out[at] = r / a; out[at + 1] = g / a; out[at + 2] = b / a; } out[at + 3] = a / (step * step);
  }
  return out;
}
/**
 * A drawn box mostly lies on writing, and letters can be guessed again from
 * averaged squares. So of a box only one colour is kept, and the squares in it
 * are made up: the same for every box, whatever was under it.
 */
export function unsaid(data, across, down) {
  // For one average it does not matter how the points are laid out.
  const [r, g, b, a] = averaged(data, 1, 1, Math.floor(Math.sqrt(data.length / 4))), out = new Uint8ClampedArray(across * down * 4);
  for (let i = 0; i < across * down; i++) { const lean = (Math.imul(i + 7, 2654435761) >>> 24) / 255 * 44 - 22; out.set([r + lean, g + lean, b + lean, a], i * 4); }
  return out;
}
/** Covers one place. For a face only a handful of averaged colours is left of what was there, so it can't be undone. */
function cover(pen, source, place, how) {
  const { width: W, height: H } = source, x = place.x * W, y = place.y * H, w = place.w * W, h = place.h * H;
  pen.save();
  if (how === "smiley") { smiley(pen, place, x, y, w, h); pen.restore(); return; }
  const cell = Math.min(w, h) / CELLS, across = Math.min(400, Math.max(1, Math.round(w / cell))), down = Math.min(400, Math.max(1, Math.round(h / cell))), few = pen.canvas.ownerDocument.createElement("canvas"), dots = few.getContext("2d", { willReadFrequently: true });
  // Averaged by hand from a middle size: a browser that shrinks by picking single points would keep sharp ones.
  const step = 8, wide = across * step, high = down * step; few.width = wide; few.height = high; dots.imageSmoothingQuality = "high"; dots.drawImage(source, x, y, w, h, 0, 0, wide, high);
  const { data } = dots.getImageData(0, 0, wide, high), out = dots.createImageData(across, down); out.data.set(place.round ? averaged(data, across, down, step) : unsaid(data, across, down));
  few.width = across; few.height = down; dots.putImageData(out, 0, 0);
  // What was there goes first: in a clear picture it would look through.
  shape(pen, place, x, y, w, h); pen.clip(); pen.clearRect(x, y, w, h);
  if (how === "squares") { pen.imageSmoothingEnabled = false; pen.drawImage(few, x, y, w, h); }
  else {
    // First without a filter, so that the soft edge of the blur never lets the face through.
    pen.imageSmoothingQuality = "high"; pen.drawImage(few, x, y, w, h); pen.filter = `blur(${Math.max(1, cell * .6)}px)`; pen.drawImage(few, x, y, w, h);
  }
  pen.restore(); few.width = few.height = 0;
}
/**
 * Draws the photo with its hidden places covered.
 * @param source the photo as it is turned, as large as `canvas`
 * @param marks also draws a thin line round what is not hidden, for the page and never for the file
 */
export function drawHidden(canvas, source, places, how, { marks = false, drawn = null } = {}) {
  const pen = canvas.getContext("2d"), { width: W, height: H } = source;
  pen.save(); pen.setTransform(1, 0, 0, 1, 0, 0); pen.filter = "none"; pen.clearRect(0, 0, W, H); pen.drawImage(source, 0, 0);
  for (const place of places) if (place.hidden) cover(pen, source, place, how);
  if (marks) for (const place of [...places.filter(place => !place.hidden), ...drawn ? [drawn] : []]) {
    const line = Math.max(2, Math.max(W, H) / 640);
    for (const [color, wide] of [["#061029", line * 2.2], ["#fff", line]]) { shape(pen, place, place.x * W, place.y * H, place.w * W, place.h * H); pen.lineWidth = wide; pen.strokeStyle = color; pen.setLineDash(place === drawn ? [] : [line * 5, line * 4]); pen.stroke(); }
  }
  pen.restore();
}
