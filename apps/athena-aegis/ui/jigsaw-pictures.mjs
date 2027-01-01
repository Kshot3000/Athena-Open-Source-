/**
 * JIGSAW-1: the pictures that come with her. Most are painted by the app itself
 * (the fronts of the greeting cards, each cut to its fullest part), two are of
 * her own world. `cut` is left, top, width and height.
 */
import { openPicture } from "./document-source.mjs";
import { DESIGNS, WIDE, paintArt } from "./cards-art.mjs";
import { LONGEST } from "./jigsaw-logic.mjs";

const HIGH = 1400, painted = (design, cut) => ({ name: DESIGNS[design].name, design, cut });
export const PICTURES = Object.freeze({
  sea: painted("sea", [0, 560, 1000, 760]), winter: painted("winter", [0, 640, 1000, 760]), olympus: { name: "Olympus at night", file: "./assets/olympus/olympus-night.webp", cut: [60, 900, 1280, 1000] },
  balloons: painted("balloons", [60, 440, 880, 960]), flowers: painted("flowers", [0, 760, 1000, 640]), hearts: painted("hearts", [60, 500, 880, 820]),
  galaxy: { name: "Galaxy", file: "./assets/olympus/galaxy-still.webp", cut: [240, 0, 1440, 1080] }, fireworks: painted("fireworks", [0, 400, 1000, 860]), stars: painted("stars", [0, 420, 1000, 860]),
});
/** Longest side of a photo, enough for a large window and small enough to keep. */
const PHOTO_SIDE = 1500, SIDE = 1500;

/** One of hers as a canvas, its longer side `side` long. */
export async function paintPicture(document, id, side = SIDE) {
  const { design, file, cut: [left, top, wide, high] } = PICTURES[id], scale = side / Math.max(wide, high), canvas = document.createElement("canvas"); canvas.width = Math.round(wide * scale); canvas.height = Math.round(high * scale); const c = canvas.getContext("2d");
  if (design) { c.scale(scale, scale); c.translate(-left * WIDE / 1000, -top); paintArt(c, design, HIGH); return canvas; }
  // Cut and made smaller beside the page: as an <img> these large pictures held it up while they were drawn.
  const answer = await fetch(file); if (!answer.ok) throw new Error("No picture.");
  const cut = await createImageBitmap(await answer.blob(), left, top, wide, high, { resizeWidth: canvas.width, resizeHeight: canvas.height, resizeQuality: "high" }); c.drawImage(cut, 0, 0); cut.close(); return canvas;
}
/** The owner's photo, turned the right way up, no larger than needed, and never a sliver. */
export async function readPhoto(view, file) {
  const found = await openPicture(file, view); let { width, height } = found, left = 0, top = 0;
  if (width > height * LONGEST) { left = (width - height * LONGEST) / 2; width = height * LONGEST; } else if (height > width * LONGEST) { top = (height - width * LONGEST) / 2; height = width * LONGEST; }
  const scale = Math.min(1, PHOTO_SIDE / Math.max(width, height)), canvas = view.document.createElement("canvas"); canvas.width = Math.max(1, Math.round(width * scale)); canvas.height = Math.max(1, Math.round(height * scale));
  const c = canvas.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, canvas.width, canvas.height); c.imageSmoothingQuality = "high"; c.drawImage(found, left, top, width, height, 0, 0, canvas.width, canvas.height); found.close?.();
  let src = canvas.toDataURL("image/jpeg", .84); if (src.length > 700_000) src = canvas.toDataURL("image/jpeg", .6); return { canvas, src };
}
/** A kept photo, back as a canvas. */
export async function openPhoto(document, src) { const image = document.createElement("img"); image.src = src; await image.decode(); const canvas = document.createElement("canvas"); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight; canvas.getContext("2d").drawImage(image, 0, 0); return canvas; }
