/**
 * PHOTO-FIX-1: crop, turn, straighten, brighten and shrink a photo. The sums
 * are pure and tested; paint() draws on the canvas it is given.
 *
 * A look is what the owner chose. The photo is mirrored after its quarter
 * turns, then leaned, and enlarged just enough that no empty corner shows.
 * The box is what is kept, in shares of the turned photo's sides.
 */
export const WHOLE = Object.freeze({ x: 0, y: 0, w: 1, h: 1 });
export const SHAPES = Object.freeze(["free", "1:1", "4:3", "3:2", "16:9"]);
export const LEAN = 20, LIGHT = 60;
const LEAST = .05;
export const freshLook = (turn = 0) => ({ turn, mirror: false, lean: 0, light: 0, gray: false, box: { ...WHOLE }, shape: "free" });

const within = (value, least, most) => Math.min(most, Math.max(least, value));
/** The photo's sides after its quarter turns. */
export const sides = (width, height, turn) => turn % 2 ? [height, width] : [width, height];
/** How much a leaning photo must grow to fill its own frame. */
export function growth(lean, W, H) { const a = Math.abs(lean) * Math.PI / 180; return Math.cos(a) + Math.sin(a) * Math.max(W / H, H / W); }

/** Width through height of a shape such as "4:3", lying down or standing up like the photo. "35:45" always stands up. Null for free. */
export function shapeRatio(shape, W, H) {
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
/** Light and gray as one filter, the same for what is seen and what is saved. */
export const filterOf = ({ light, gray }) => [light ? `brightness(${1 + light / 100})` : "", gray ? "grayscale(1)" : ""].filter(Boolean).join(" ") || "none";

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
 * The finished picture as bytes. With `under` (a number of bytes) the quality
 * goes down first, then the size, until it fits.
 * @returns {{bytes: Uint8Array, width: number, height: number}}
 */
export async function pictureOf(photo, look, { size = {}, type = "jpg", under = 0, most } = {}, document = globalThis.document) {
  let [width, height] = sizeOf(photo.width, photo.height, look, size, most);
  const mime = type === "png" ? "image/png" : "image/jpeg", canvas = document.createElement("canvas");
  try {
    for (let round = 0; round < 12; round++) {
      canvas.width = width; canvas.height = height; paint(canvas, photo, look, look.box, { filter: filterOf(look), ground: type === "png" ? "" : "#fff" });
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
