/**
 * MONTHS-3D-1: twelve pictures for a calendar. One valley with its lake, its
 * cottage and its old tree, built in 3D and seen through the year
 * (release/abilities/months.py). `accent` is the color of the month's words;
 * `tones` runs from the sky down to the grass and stands in until the picture
 * is there.
 */
export const SEASONS = Object.freeze([
  { accent: "#2c6496", tones: ["#6fa7da", "#b9d9f0", "#fbe6d3", "#eef5fb", "#c9dcee"] },
  { accent: "#a8436d", tones: ["#7d7fc4", "#e0a4c4", "#ffd9c2", "#f3e9f2", "#cdbfdd"] },
  { accent: "#3c7f45", tones: ["#4c93d0", "#a6d2ec", "#e9f4ee", "#a4cb7d", "#6da657"] },
  { accent: "#c04a7c", tones: ["#6fb2e6", "#bfe0f2", "#fdeef0", "#aed67f", "#72b25d"] },
  { accent: "#2f7d3a", tones: ["#3f97dd", "#9fd3f2", "#e8f7ef", "#97d063", "#4f9e44"] },
  { accent: "#b8691a", tones: ["#3c7fc4", "#f3c58c", "#ffe9b8", "#b3cd5c", "#58963b"] },
  { accent: "#28518f", tones: ["#0d1c4a", "#284a8f", "#e58a63", "#2c6150", "#12352f"] },
  { accent: "#b4571d", tones: ["#4d6fb4", "#f0a06a", "#ffd58a", "#edc25a", "#b9822f"] },
  { accent: "#8a6a12", tones: ["#5f9fd0", "#c4dde6", "#fbeccb", "#c9bf62", "#8b9142"] },
  { accent: "#b3431c", tones: ["#4f7fb5", "#e9b98f", "#ffe3b5", "#c79a45", "#8a5a28"] },
  { accent: "#4a6278", tones: ["#6e87a3", "#aebdca", "#e3dfd8", "#a89c7a", "#6b644c"] },
  { accent: "#1f4f86", tones: ["#050d2e", "#133163", "#3f7a92", "#9dbadb", "#5b7eb0"] },
].map(Object.freeze));
export const pictureOf = season => `./assets/months/${String(season + 1).padStart(2, "0")}.webp`;

/** Resolves to the picture of a season, ready to be drawn. */
export async function openSeason(document, season) { const image = new document.defaultView.Image(); image.decoding = "async"; image.src = pictureOf(season); await image.decode(); return image; }

/** The colors of a month alone, from sky to grass. */
export function tonesOf(document, season) {
  const canvas = document.createElement("canvas"); canvas.width = 32; canvas.height = 20; const c = canvas.getContext("2d"), fill = c.createLinearGradient(0, 0, 0, 20);
  SEASONS[season].tones.forEach((color, at) => fill.addColorStop([0, .35, .6, .72, 1][at], color)); c.fillStyle = fill; c.fillRect(0, 0, 32, 20); return canvas;
}
