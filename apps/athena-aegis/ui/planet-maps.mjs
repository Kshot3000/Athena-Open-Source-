/**
 * PLANETS-1: pictures of the planets and moons for every view that draws one.
 * A small picture comes first (1,024 wide). On a PC one four times as wide
 * takes its place when it has loaded. Makers and licences: vendor/planets/LICENSE,
 * vendor/earth/LICENSE.
 */
export const FINE = Object.freeze(["moon", "mars", "mercury", "venus", "io", "europa", "ganymede", "callisto", "pluto"]);
const at = path => new URL(`./vendor/${path}`, import.meta.url).href;
const breath = (time = 0) => new Promise(done => setTimeout(done, time));

/** A picture made ready away from the page, so handing it to the graphics chip
 *  is a copy and nothing stands still for it. It arrives upside down, which is
 *  the way a texture wants it: use it with `flipY` off. */
export async function decoded(src, { flip = true } = {}) {
  const answer = await fetch(src); if (!answer.ok) throw new Error(`Missing ${src}`);
  return createImageBitmap(await answer.blob(), { imageOrientation: flip ? "flipY" : "none", premultiplyAlpha: "none", colorSpaceConversion: "none" });
}
let line = Promise.resolve();
/** Big pictures go to the graphics chip one after the other, never two in one frame. */
const inTurn = job => { line = line.then(job, job).then(() => breath(48), () => breath(48)); return line; };

/** Joins the tiles World uses into one picture: 2 is 4,096 wide, 1 is 2,048.
 *  Upside down, as `decoded` gives them. */
export async function joined(kind, level) {
  const down = 2 ** level, across = down * 2, sheet = document.createElement("canvas"); sheet.width = across * 512; sheet.height = down * 512; const pen = sheet.getContext("2d", { alpha: false, willReadFrequently: true });
  const tiles = await Promise.all(Array.from({ length: down * across }, async (_, i) => { const row = Math.floor(i / across), column = i % across, src = at(`earth/${kind}/${level}/${row}_${column}.webp`); return { row, column, image: await decoded(src) }; }));
  for (const [i, { row, column, image }] of tiles.entries()) { pen.drawImage(image, column * 512, (down - 1 - row) * 512, 512, 512); image.close(); if (i % 8 === 7) await breath(); }
  return sheet;
}
/** Puts a picture into a texture that is already in use. */
function place(map, image) { map.dispose(); map.flipY = false; map.image = image; map.needsUpdate = true; }
/** A texture whose picture comes later, in its turn. */
export function lateMap(T, source, { changed = () => {}, colour = false, wrap = T.RepeatWrapping } = {}) {
  const blank = document.createElement("canvas"); blank.width = blank.height = 2; const map = new T.CanvasTexture(blank); if (colour) map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; map.wrapS = wrap; let gone = false;
  void source.then(image => inTurn(() => { if (gone) return; place(map, image); changed(); }), () => {});
  return Object.assign(map, { letGo() { gone = true; map.dispose(); } });
}
/** A texture that can be used at once and grows sharper. `changed` is called
 *  each time there is something new to see. `finer()` asks for the sharp one
 *  later, for a view that shows many worlds and comes close to one. */
export function planetMap(T, id, { fine = false, changed = () => {}, colour = true } = {}) {
  const blank = document.createElement("canvas"); blank.width = blank.height = 2;
  const map = new T.CanvasTexture(blank); if (colour) map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; map.wrapS = T.RepeatWrapping;
  let best = 0, gone = false;
  const put = (image, rank) => { if (gone || rank <= best) return; best = rank; place(map, image); changed(); };
  void decoded(at(`planets/${id}.webp`)).then(image => put(image, 1), () => changed());
  let asked = false; const finer = () => {
    if (asked || gone) return; asked = true;
    if (FINE.includes(id)) void decoded(at(`planets/4k/${id}.webp`)).then(image => inTurn(() => put(image, 2)), () => {});
    if (id === "earth") void joined("day", 2).then(image => inTurn(() => put(image, 2)), () => {});
  };
  if (fine) finer();
  return Object.assign(map, { finer, letGo() { gone = true; map.dispose(); } });
}
/** How steep the Moon's ground is, from laser heights: toward the east in the
 *  upper half, toward the north in the lower (scripts/build-moon-relief.py). */
export const moonRelief = (T, changed) => lateMap(T, decoded(at("planets/moon-relief.webp")), { changed });
/** What only the Earth has: its clouds and its cities at night. */
export function earthExtras(T, changed) {
  return { clouds: lateMap(T, decoded(at("earth/sky.webp")), { changed }), night: lateMap(T, joined("night", 1), { changed }) };
}
