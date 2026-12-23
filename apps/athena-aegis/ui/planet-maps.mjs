/**
 * PLANETS-1: pictures of the planets and moons for every view that draws one.
 * A small picture comes first (1,024 wide). On a PC one four times as wide
 * takes its place when it has loaded. Makers and licences: vendor/planets/LICENSE,
 * vendor/earth/LICENSE.
 */
export const FINE = Object.freeze(["moon", "mars", "mercury", "venus", "io", "europa", "ganymede", "callisto", "pluto"]);
const at = path => new URL(`./vendor/${path}`, import.meta.url).href;
const load = src => new Promise((done, fail) => { const image = new Image(); image.onload = () => done(image); image.onerror = fail; image.decoding = "async"; image.src = src; });

/** Joins the tiles World uses into one picture: 2 is 4,096 wide, 1 is 2,048. */
export async function joined(kind, level) {
  const down = 2 ** level, across = down * 2, sheet = document.createElement("canvas"); sheet.width = across * 512; sheet.height = down * 512; const pen = sheet.getContext("2d");
  await Promise.all(Array.from({ length: down * across }, async (_, i) => { const row = Math.floor(i / across), column = i % across; pen.drawImage(await load(at(`earth/${kind}/${level}/${row}_${column}.webp`)), column * 512, row * 512, 512, 512); }));
  return sheet;
}
/** A texture that can be used at once and grows sharper. `changed` is called
 *  each time there is something new to see. `finer()` asks for the sharp one
 *  later, for a view that shows many worlds and comes close to one. */
export function planetMap(T, id, { fine = false, changed = () => {}, colour = true } = {}) {
  const blank = document.createElement("canvas"); blank.width = blank.height = 2;
  const map = new T.CanvasTexture(blank); if (colour) map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; map.wrapS = T.RepeatWrapping;
  let best = 0, gone = false;
  const put = (image, rank) => { if (gone || rank <= best) return; best = rank; map.dispose(); map.image = image; map.needsUpdate = true; changed(); };
  void load(at(`planets/${id}.webp`)).then(image => put(image, 1), () => changed());
  let asked = false; const finer = () => {
    if (asked || gone) return; asked = true;
    if (FINE.includes(id)) void load(at(`planets/4k/${id}.webp`)).then(image => put(image, 2), () => {});
    if (id === "earth") void joined("day", 2).then(image => put(image, 2), () => {});
  };
  if (fine) finer();
  return Object.assign(map, { finer, letGo() { gone = true; map.dispose(); } });
}
/** How steep the Moon's ground is, from laser heights: toward the east in the
 *  upper half, toward the north in the lower (scripts/build-moon-relief.py). */
export function moonRelief(T, changed = () => {}) {
  const blank = document.createElement("canvas"); blank.width = blank.height = 2; const map = new T.CanvasTexture(blank); map.anisotropy = 8; map.wrapS = T.RepeatWrapping; let gone = false;
  void load(at("planets/moon-relief.webp")).then(image => { if (gone) return; map.dispose(); map.image = image; map.needsUpdate = true; changed(); }, () => {});
  return Object.assign(map, { letGo() { gone = true; map.dispose(); } });
}
/** What only the Earth has: its clouds and its cities at night. */
export function earthExtras(T, changed = () => {}) {
  const make = source => { const blank = document.createElement("canvas"); blank.width = blank.height = 2; const map = new T.CanvasTexture(blank); map.anisotropy = 8; map.wrapS = T.RepeatWrapping; void source.then(image => { map.dispose(); map.image = image; map.needsUpdate = true; changed(); }, () => {}); return map; };
  return { clouds: make(load(at("earth/sky.webp"))), night: make(joined("night", 1)) };
}
