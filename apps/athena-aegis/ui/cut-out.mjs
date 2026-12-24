/**
 * CUT-OUT-1: what is done with a mask. The numbers are pure and tested; the
 * drawing takes canvases it is given.
 */

/** The longest side of the picture the model looks at. It works at 512 inside, so more only costs time. */
export const LOOKED_AT = 1024;
/** What can stand behind the thing that was cut out. */
export const BEHIND = Object.freeze(["none", "white", "blur", "gray"]);

/** Doubt becomes a clean edge: below nearly half is gone, above four fifths is kept whole. */
const SURE = Uint8Array.from({ length: 256 }, (_, at) => { const t = Math.min(1, Math.max(0, (at / 255 - .45) / .35)); return Math.round(t * t * (3 - 2 * t) * 255); });

/** Everything that was tapped, together. No taps give null. */
export function together(masks) {
  if (!masks.length) return null;
  const all = new Uint8Array(masks[0].length);
  for (const mask of masks) for (let i = 0; i < all.length; i++) if (mask[i] > all[i]) all[i] = mask[i];
  for (let i = 0; i < all.length; i++) all[i] = SURE[all[i]];
  return all;
}
/** The share of the picture that one tap found. */
export function share(mask) { let kept = 0; for (const value of mask) if (value > 127) kept++; return kept / mask.length; }

/** The smallest box round what is kept, with a little air, as shares of the sides. Null when nothing is kept. */
export function boxOf(mask, width, height, air = .02) {
  let left = width, right = -1, top = height, bottom = -1;
  for (let y = 0, at = 0; y < height; y++) for (let x = 0; x < width; x++, at++) if (mask[at] > 8) { if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; bottom = y; }
  if (right < 0) return null;
  const more = Math.max(right - left, bottom - top) * air, x = Math.max(0, left - more) / width, y = Math.max(0, top - more) / height;
  return { x, y, width: Math.min(width, right + 1 + more) / width - x, height: Math.min(height, bottom + 1 + more) / height - y };
}

/** A file name from the photo's own, without what a file name may not hold. */
export function cutName(name) {
  const stem = String(name ?? "").replace(/\.[^.]*$/, "").replace(/[^\p{L}\p{N} _()-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60).trim();
  return `${stem ? `${stem} cut out` : "Cut out"}.png`;
}

const sheet = (document, width, height) => { const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height; return canvas; };
/** The mask as a picture whose clearness is the mask. */
export function maskPicture(document, mask, width, height) {
  const canvas = sheet(document, width, height), pen = canvas.getContext("2d"), all = pen.createImageData(width, height);
  for (let i = 0; i < mask.length; i++) all.data[i * 4 + 3] = mask[i];
  pen.putImageData(all, 0, 0); return canvas;
}
/**
 * Draws the photo with something else behind what was kept.
 * @param canvas where to, as large as `photo`
 * @param shape the picture of maskPicture()
 */
export function compose(canvas, photo, shape, behind) {
  const { width, height } = photo, document = canvas.ownerDocument, pen = canvas.getContext("2d"), cut = sheet(document, width, height), knife = cut.getContext("2d");
  const only = way => { knife.globalCompositeOperation = "source-over"; knife.clearRect(0, 0, width, height); knife.drawImage(photo, 0, 0); knife.globalCompositeOperation = way; knife.imageSmoothingQuality = "high"; knife.drawImage(shape, 0, 0, width, height); };
  pen.save(); pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, width, height);
  if (behind === "white") { pen.fillStyle = "#fff"; pen.fillRect(0, 0, width, height); }
  if (behind === "gray") { pen.filter = "grayscale(1)"; pen.drawImage(photo, 0, 0); }
  if (behind === "blur") {
    const soft = Math.max(4, Math.round(Math.max(width, height) / 70));
    pen.drawImage(photo, 0, 0); pen.filter = `blur(${soft}px)`; pen.drawImage(photo, 0, 0);
    // What is behind flows into the place of the thing, so that no glow of it stands around its edge.
    only("destination-out"); for (let i = 0; i < 3; i++) pen.drawImage(cut, 0, 0);
  }
  pen.filter = "none"; only("destination-in"); pen.drawImage(cut, 0, 0); pen.restore();
  cut.width = cut.height = 0;
}
/** While more is chosen the whole photo is there, and what is kept already stands out. */
export function showKept(canvas, photo, shape) {
  const { width, height } = photo, pen = canvas.getContext("2d"), cut = shape && sheet(canvas.ownerDocument, width, height);
  pen.save(); pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, width, height); pen.drawImage(photo, 0, 0);
  if (cut) {
    pen.fillStyle = "rgb(4 10 28 / .55)"; pen.fillRect(0, 0, width, height);
    const knife = cut.getContext("2d"); knife.drawImage(photo, 0, 0); knife.globalCompositeOperation = "destination-in"; knife.drawImage(shape, 0, 0, width, height);
    pen.drawImage(cut, 0, 0); cut.width = cut.height = 0;
  }
  pen.restore();
}

/** One worker for one stay on the page. `find` answers with a mask, `end` lets go of the photo and the model. */
export function createFinder(make = () => new Worker(new URL("./cut-worker.mjs", import.meta.url), { type: "module" })) {
  const waiting = new Map(); let worker = null, last = 0;
  function fail(error) { for (const { reject } of waiting.values()) reject(error); waiting.clear(); worker?.terminate(); worker = null; }
  function ask(message, give = []) {
    if (!worker) {
      worker = make();
      worker.onmessage = ({ data }) => { const each = waiting.get(data.id); waiting.delete(data.id); if (data.failed) each?.reject(Error(data.failed)); else each?.resolve(data); };
      worker.onerror = event => { event.preventDefault?.(); fail(Error("The cutting tool could not start.")); };
    }
    const id = ++last; return new Promise((resolve, reject) => { waiting.set(id, { resolve, reject }); worker.postMessage({ id, ...message }, give); });
  }
  return { look: photo => ask({ photo }, [photo]), find: (x, y) => ask({ tap: { x, y } }), end() { fail(Error("closed")); } };
}
