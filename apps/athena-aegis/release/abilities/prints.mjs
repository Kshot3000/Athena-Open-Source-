// TOOLS-3D-1: what the tools print, drawn by the tools' own code and laid on the things in scenes.py.
//   NODE_PATH=$(npm root -g) node release/abilities/prints.mjs <folder>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { join } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright"), ui = new URL("../../ui/", import.meta.url).pathname, folder = process.argv[2];
const house = createServer((ask, answer) => { try { const file = readFileSync(join(ui, ask.url)); answer.writeHead(200, { "content-type": ask.url.endsWith(".mjs") ? "text/javascript" : "font/woff2", "access-control-allow-origin": "*" }); answer.end(file); } catch { answer.writeHead(404); answer.end(); } });
await new Promise(done => house.listen(0, "127.0.0.1", done));
const browser = await chromium.launch(), tab = await browser.newPage();
const prints = await tab.evaluate(async base => {
  for (const [name, weight, file] of [["DM Sans", "100 1000", "dm-sans-latin"], ["Cinzel", "400 900", "cinzel-latin"], ["Caveat", "400 700", "caveat-latin-cyrillic"]]) document.fonts.add(await new FontFace(name, `url(${base}/assets/fonts/${file}-wght-normal.woff2)`, { weight }).load());
  const sheet = (width, height) => Object.assign(document.createElement("canvas"), { width: Math.round(width), height: Math.round(height) }), made = {}, { artOf, heightOf, paintArt } = await import(`${base}/cards-art.mjs`), open = async path => { const image = new Image(); image.crossOrigin = "anonymous"; image.src = `${base}/${path.slice(2)}`; await image.decode(); return image; };
  for (const design of ["hearts", "winter", "cake"]) { const c = sheet(544, 544 * heightOf("letter") / 1000), pen = c.getContext("2d"); pen.scale(.544, .544); paintArt(pen, design, heightOf("letter"), await open(artOf(design))); made[`card-${design}`] = c; }
  const { asPhoto, holidaysOf, marksOf, paintPage, sizeOf } = await import(`${base}/wallcal-logic.mjs`), { SEASONS, pictureOf } = await import(`${base}/wallcal-art.mjs`), [W, H] = sizeOf("picture", "letter");
  for (const month of [0, 3, 9]) { const art = await open(pictureOf(month)); const c = sheet(720, 720 * H / W), pen = c.getContext("2d"); pen.scale(720 / W, 720 / W); paintPage(pen, { look: "picture", paper: "letter", year: 2027, month, first: 0 }, asPhoto(art), { locale: "en-US", accent: SEASONS[month].accent, marks: (year, at) => marksOf(year, at, { holidays: holidaysOf(year) }) }); made[`month-${month}`] = c; }
  const { newPoster, paintPoster } = await import(`${base}/poster-logic.mjs`); const lights = new Map(await Promise.all(["arrow", "balloons", "cake", "circle", "flower", "heart", "note", "paw", "star", "sun"].map(async art => [art, await open(`./assets/print/${art}.webp`)])));
  for (const [design, texts] of [["party", { title: "Birthday party", when: "Sunday at 3", where: "At our house" }], ["help", { title: "Dog walking", hello: "Happy dogs, every day", details: "After school and on weekends" }], ["sale", { title: "Garage sale", when: "Saturday 9 to 3", where: "12 Oak Street", details: "Furniture, toys and books" }]]) { const plan = newPoster(design, { texts }), c = sheet(640, 640 * plan.high / 1000), pen = c.getContext("2d"); pen.scale(.64, .64); paintPoster(pen, plan, { lights }); made[`poster-${design}`] = c; }
  const { paintCollage } = await import(`${base}/collage-logic.mjs`), photos = await Promise.all([["sea", 1000, 760, 560], ["balloons", 760, 960, 420], ["flowers", 1000, 640, 760], ["winter", 1000, 760, 640], ["fireworks", 820, 860, 400]].map(async ([id, width, height, up]) => { const image = sheet(width, height), pen = image.getContext("2d"); pen.translate((width - 1000) / 2, -up); paintArt(pen, id, 1400, await open(artOf(id))); made[`photo-${id}`] = image; return { image, width, height, turn: 0, zoom: 1, x: .5, y: .5 }; }));
  const c = sheet(960, 640); paintCollage(c.getContext("2d"), { layout: "large-left", gap: 2.6, round: 2.4, back: "white", words: "", font: "hand" }, photos, 960, 640); made.collage = c;
  return Object.fromEntries(Object.entries(made).map(([name, c]) => [name, c.toDataURL("image/png").split(",")[1]]));
}, `http://127.0.0.1:${house.address().port}`);
mkdirSync(folder, { recursive: true }); for (const [name, data] of Object.entries(prints)) writeFileSync(join(folder, `${name}.png`), Buffer.from(data, "base64"));
await browser.close(); house.close(); console.log(Object.keys(prints).join(" "));
