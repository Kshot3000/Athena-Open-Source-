/**
 * COLLAGE-1: where each photo goes and how it is painted. No page, no files.
 * A place is [left, top, width, height] in parts of the picture, 0 to 1.
 * A photo is { image, width, height, turn, zoom, x, y }: `turn` in quarter
 * turns, `x` and `y` which part of it shows when it is larger than its place.
 */
export const MOST = 12, CLOSEST = 4;
export const SHAPES = Object.freeze({
  square: { name: "Square", ratio: 1 }, post: { name: "Upright", ratio: 4 / 5 }, story: { name: "Phone screen", ratio: 9 / 16 },
  print: { name: "Photo print", ratio: 3 / 2 }, wide: { name: "Wide", ratio: 16 / 9 },
});
/** What lies behind the photos. `soft` is the first photo itself, blurred and darkened. */
export const BACKS = Object.freeze({
  white: { name: "Snow white", fill: "#ffffff", ink: "#27303f" }, cream: { name: "Cream", fill: "#f6eedf", ink: "#4a3a28" }, blush: { name: "Rose", fill: "#f2d5d3", ink: "#6b2f3c" },
  sage: { name: "Green", fill: "#cbdac8", ink: "#2c4634" }, sky: { name: "Light blue", fill: "#cbe0f2", ink: "#1f4162" }, night: { name: "Night blue", fill: "#0c1d40", ink: "#f4e7c4" },
  black: { name: "Deep black", fill: "#0b0b0d", ink: "#f7f4ee" }, soft: { name: "From your photo", fill: "#1a2233", ink: "#ffffff" },
});
export const FONTS = Object.freeze({ hand: { font: "Caveat", weight: 700, size: .72 }, classic: { font: "Cinzel", weight: 600, size: .46 } });
/** The words get this much of the picture's shorter side. */
const BAND = .13;

const sum = list => list.reduce((all, one) => all + one, 0);
const flip = places => places.map(([x, y, w, h]) => [y, x, h, w]);
/** Rows one under the other, each with so many places side by side. */
const rows = counts => counts.flatMap((count, row) => Array.from({ length: count }, (_, at) => [at / count, row / counts.length, 1 / count, 1 / counts.length]));
/** One large place on the left, the others beside it in one or more columns. */
function large(n) {
  const rest = n - 1, columns = Math.ceil(rest / 4), wide = columns === 1 ? 2 / 3 : columns === 2 ? 1 / 2 : 2 / 5, counts = Array.from({ length: columns }, (_, at) => Math.floor((rest + at) / columns));
  return [[0, 0, wide, 1], ...flip(rows(counts)).map(([x, y, w, h]) => [wide + x * (1 - wide), y, w * (1 - wide), h])];
}
const mirror = places => places.map(([x, y, w, h]) => [1 - x - w, y, w, h]);

/** Every way to put n photos into rows in their order, as counts. */
function* splits(n) { if (!n) { yield []; return; } for (let first = 1; first <= n; first++) for (const rest of splits(n - first)) yield [first, ...rest]; }
const known = new Map();
/**
 * Rows in which every photo keeps nearly its own shape. Side by side they get
 * widths by their shapes, and the rows are stretched together to fill the picture;
 * the split that needs the least stretching, with no tiny photo, is taken.
 */
function fitted(aspects, ratio) {
  // Painting asks for the same again and again, sixty times a second.
  const key = `${aspects.join()} ${ratio}`; if (known.has(key)) return known.get(key);
  let best = null, least = Infinity;
  for (const counts of splits(aspects.length)) {
    let at = 0; const lines = counts.map(count => aspects.slice(at, at += count)), heights = lines.map(line => 1 / sum(line)), tall = sum(heights);
    const areas = lines.flatMap((line, row) => line.map(aspect => aspect * heights[row] ** 2)), cost = Math.abs(Math.log(tall * ratio)) + .22 * Math.log(Math.max(...areas) / Math.min(...areas));
    if (cost < least - 1e-9) { least = cost; best = { lines, heights, tall }; }
  }
  let y = 0; const made = best.lines.flatMap((line, row) => { const h = best.heights[row] / best.tall, wide = sum(line); let x = 0; const places = line.map(aspect => { const place = [x, y, aspect / wide, h]; x += aspect / wide; return place; }); y += h; return places; });
  if (known.size > 40) known.clear(); known.set(key, made); return made;
}
const ROWS = { 2: [[2], [1, 1]], 3: [[3], [1, 2], [2, 1]], 4: [[2, 2], [1, 2, 1], [4]], 5: [[2, 3], [3, 2]], 6: [[3, 3], [2, 2, 2]], 7: [[2, 3, 2], [3, 4]], 8: [[4, 4], [3, 2, 3]], 9: [[3, 3, 3], [4, 5]], 10: [[3, 4, 3], [5, 5]], 11: [[4, 3, 4], [5, 6]], 12: [[4, 4, 4], [3, 3, 3, 3]] };

/** The names of the layouts for n photos; the first is her own choice. */
export function layoutsFor(n) {
  if (n === 1) return ["fit-rows"]; if (!ROWS[n]) return [];
  return ["fit-rows", "fit-columns", ...ROWS[n].map(counts => `rows-${counts.join("-")}`), ...(n > 2 ? ROWS[n].map(counts => `columns-${counts.join("-")}`) : []), ...(n > 3 ? ["large-left", "large-right", "large-top", "large-bottom"] : [])];
}
/** @param aspects width by height of each photo  @param ratio width by height of the whole */
export function placesFor(layout, aspects, ratio) {
  const n = aspects.length, [kind, ...how] = layout.split("-");
  if (kind === "fit") return how[0] === "rows" ? fitted(aspects, ratio) : flip(fitted(aspects.map(aspect => 1 / aspect), 1 / ratio));
  if (kind === "large") { const made = large(n); return how[0] === "left" ? made : how[0] === "right" ? mirror(made) : how[0] === "top" ? flip(made) : flip(mirror(made)); }
  const made = rows(how.map(Number)); return kind === "rows" ? made : flip(made);
}
/** The layouts that look different from one another with these photos; `keep` stays whatever it looks like. */
export function choices(aspects, ratio, keep) {
  const seen = new Set(), looks = layout => placesFor(layout, aspects, ratio).map(place => place.map(part => Math.round(part * 40)).join()).sort().join(" "), all = layoutsFor(aspects.length);
  if (all.includes(keep)) seen.add(looks(keep));
  return all.filter(layout => { if (layout === keep) return true; const look = looks(layout); return !seen.has(look) && seen.add(look); });
}

export const aspectOf = ({ width, height, turn }) => turn % 2 ? height / width : width / height;
/** The part of the turned photo that shows in a place this wide and high. */
export function cropOf(photo, wide, high) {
  const aspect = aspectOf(photo), [W, H] = photo.turn % 2 ? [photo.height, photo.width] : [photo.width, photo.height], shape = wide / high;
  const w = (aspect > shape ? H * shape : W) / photo.zoom, h = w / shape; return { x: (W - w) * photo.x, y: (H - h) * photo.y, w, h, W, H };
}
const held = value => Math.max(0, Math.min(1, value));
/** Dragged by so many points of the place. */
export function pan(photo, right, down, wide, high) {
  const { w, h, W, H } = cropOf(photo, wide, high), by = w / wide, freeX = W - w, freeY = H - h;
  if (freeX > .5) photo.x = held(photo.x - right * by / freeX); if (freeY > .5) photo.y = held(photo.y - down * by / freeY);
}
/** Closer or farther, and what was in the middle stays there. */
export function zoomBy(photo, factor, wide, high) {
  const was = cropOf(photo, wide, high), midX = was.x + was.w / 2, midY = was.y + was.h / 2; photo.zoom = Math.max(1, Math.min(CLOSEST, photo.zoom * factor));
  const now = cropOf(photo, wide, high); if (now.W - now.w > .5) photo.x = held((midX - now.w / 2) / (now.W - now.w)); if (now.H - now.h > .5) photo.y = held((midY - now.h / 2) / (now.H - now.h));
}

/** Where everything lies in a picture W wide and H high. `gap` and `round` are hundredths of its shorter side. */
export function measure({ layout, gap, round, words }, photos, W, H) {
  const short = Math.min(W, H), space = short * gap / 100, band = words.trim() ? short * BAND : 0, high = H - band;
  const boxes = placesFor(layout, photos.map(aspectOf), W / high).map(([x, y, w, h]) => ({ x: space + x * (W - space), y: space + y * (high - space), w: Math.max(1, w * (W - space) - space), h: Math.max(1, h * (high - space) - space) }));
  return { boxes, round: short * round / 100, band: band && { y: high - space / 2, h: band } };
}
function drawPhoto(c, photo, { x, y, w, h }, round) {
  const crop = cropOf(photo, w, h), scale = w / crop.w; c.save(); c.beginPath(); c.roundRect(x, y, w, h, Math.min(round, w / 2, h / 2)); c.clip();
  c.translate(x - crop.x * scale + crop.W * scale / 2, y - crop.y * scale + crop.H * scale / 2); c.rotate(photo.turn * Math.PI / 2); c.scale(scale, scale); c.drawImage(photo.image, -photo.width / 2, -photo.height / 2, photo.width, photo.height); c.restore();
}
let grain = null;
/** PAPER-1: the sheet is paper, not a color: light falls on it from the upper left, and it has a fine grain. */
function paintSheet(c, fill, W, H) {
  c.fillStyle = fill; c.fillRect(0, 0, W, H); const dark = [1, 3, 5].reduce((sum, at) => sum + parseInt(fill.slice(at, at + 2), 16), 0) < 384, light = c.createLinearGradient(0, 0, W, H);
  light.addColorStop(0, `rgb(255 255 255/${dark ? .1 : .4})`); light.addColorStop(.5, "rgb(255 255 255/0)"); light.addColorStop(1, `rgb(0 0 0/${dark ? .3 : .07})`); c.fillStyle = light; c.fillRect(0, 0, W, H);
  const document = c.canvas?.ownerDocument; if (!document) return;
  if (!grain) {
    grain = document.createElement("canvas"); grain.width = grain.height = 256; const g = grain.getContext("2d"), image = g.createImageData(256, 256); let seed = 7;
    for (let at = 0; at < image.data.length; at += 4) { seed = seed * 16807 % 2147483647; const tone = seed % 256; image.data[at] = image.data[at + 1] = image.data[at + 2] = tone < 128 ? 0 : 255; image.data[at + 3] = Math.abs(tone - 128) / 128 * 15; } g.putImageData(image, 0, 0);
  }
  c.save(); const by = Math.max(W, H) / 1500; c.scale(by, by); c.fillStyle = c.createPattern(grain, "repeat"); c.fillRect(0, 0, W / by, H / by); c.restore();
}
/** A photo with room round it is a print that lies on the sheet: it throws a shadow, and its upper edge takes the light. */
function layPrint(c, { x, y, w, h }, round, short) { const { a = 1 } = c.getTransform?.() ?? {}; c.save(); c.shadowColor = "rgb(6 10 24/.42)"; c.shadowBlur = short * .016 * a; c.shadowOffsetX = short * .002 * a; c.shadowOffsetY = short * .0055 * a; c.fillStyle = "#808080"; c.beginPath(); c.roundRect(x, y, w, h, Math.min(round, w / 2, h / 2)); c.fill(); c.restore(); }
function edgePrint(c, { x, y, w, h }, round, short) { const line = short * .0016, light = c.createLinearGradient(x, y, x, y + h); light.addColorStop(0, "rgb(255 255 255/.55)"); light.addColorStop(.3, "rgb(255 255 255/.1)"); light.addColorStop(1, "rgb(0 0 0/.25)"); c.strokeStyle = light; c.lineWidth = line; c.beginPath(); c.roundRect(x + line / 2, y + line / 2, w - line, h - line, Math.max(0, Math.min(round, w / 2, h / 2) - line / 2)); c.stroke(); }
/** @param soft a small blurred copy of the first photo, for the back called "soft" */
export function paintCollage(c, state, photos, W, H, { soft = null, hide = -1 } = {}) {
  const { boxes, round, band } = measure(state, photos, W, H), { fill, ink } = BACKS[state.back], short = Math.min(W, H), prints = state.gap >= .8; c.save(); paintSheet(c, fill, W, H); c.imageSmoothingQuality = "high";
  if (state.back === "soft" && soft) { const scale = Math.max(W / soft.width, H / soft.height); c.drawImage(soft, (W - soft.width * scale) / 2, (H - soft.height * scale) / 2, soft.width * scale, soft.height * scale); c.fillStyle = "rgb(8 14 30/.42)"; c.fillRect(0, 0, W, H); }
  photos.forEach((photo, at) => { c.globalAlpha = at === hide ? .3 : 1; if (prints) layPrint(c, boxes[at], round, short); drawPhoto(c, photo, boxes[at], round); if (prints) edgePrint(c, boxes[at], round, short); }); c.globalAlpha = 1;
  if (band) {
    const { font, weight, size } = FONTS[state.font], text = state.words.trim(), room = W * .92; let high = band.h * size; c.font = `${weight} ${high}px ${font}, "DM Sans", sans-serif`; const wide = c.measureText(text).width;
    if (wide > room) { high *= room / wide; c.font = `${weight} ${high}px ${font}, "DM Sans", sans-serif`; }
    c.fillStyle = ink; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, W / 2, band.y + band.h / 2 + high * .04);
  }
  c.restore();
}
/** The size of the saved picture, its longer side `long`. */
export function sizeOf(shape, long) { const { ratio } = SHAPES[shape]; return ratio >= 1 ? [long, Math.round(long / ratio)] : [Math.round(long * ratio), long]; }
