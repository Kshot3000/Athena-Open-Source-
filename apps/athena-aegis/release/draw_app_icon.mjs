// APP-ICON-1: Athena's app icon is her orb (the owner's pick, 2026-12-23). The orb
// is one moment of the app's own ui/light-orb.mjs, not a painting of it.
//
//   NODE_PATH=$(npm root -g) node release/draw_app_icon.mjs
//
// writes src-tauri/icons (window, taskbar, tray, installer) and
// release/android/icon (home screen). At 48 pixels and below the glow is left out and
// the rim is heavier, so the orb fills the little room there is.
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const app = new URL("../", import.meta.url), at = path => fileURLToPath(new URL(path, app));
const MOMENT = 284, SHARE = .62;
const server = createServer((ask, answer) => {
  const file = { "/light-orb.mjs": "ui/light-orb.mjs", "/kindle.mjs": "ui/kindle.mjs" }[ask.url];
  answer.setHeader("content-type", file ? "text/javascript" : "text/html");
  answer.end(file ? readFileSync(at(file)) : "<!doctype html><canvas></canvas>");
});
await new Promise(done => server.listen(0, "127.0.0.1", done));
const browser = await chromium.launch(), page = await browser.newPage();
await page.goto(`http://127.0.0.1:${server.address().port}/`);
const orb = await page.evaluate(async seconds => {
  const { createOrb } = await import("/light-orb.mjs"), made = createOrb(document.querySelector("canvas"));
  await made.ready;
  made.draw({ size: 1440, seconds, level: .3, color: [.3, .75, 1], large: true, sound: 0, stir: 0 });
  return made.canvas.toDataURL();
}, MOMENT);

/** Everything below is drawn on a square of 1000. */
function picture({ radius, small = false, fade = false, night = false, ball = true, corner = 0 }) {
  const half = radius / SHARE, whole = `href="${orb}" x="${500 - half}" y="${500 - half}" width="${half * 2}" height="${half * 2}"`;
  let seed = 7, stars = ""; const chance = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 70; i++) stars += `<circle cx="${chance() * 1000}" cy="${chance() * 1000}" r="${1 + chance() * 2.6}" fill="${chance() < .3 ? "#ffd890" : "#cfeaff"}" opacity="${.25 + chance() * .6}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000"><defs>
<clipPath id="tile"><rect width="1000" height="1000" rx="${corner}"/></clipPath><clipPath id="ball"><circle cx="500" cy="500" r="${radius}"/></clipPath>
<radialGradient id="night" r=".75"><stop offset="0" stop-color="#0d3a78"/><stop offset=".55" stop-color="#071c44"/><stop offset="1" stop-color="#030a1c"/></radialGradient>
<radialGradient id="edge" gradientUnits="userSpaceOnUse" cx="500" cy="500" r="500"><stop offset="${radius / 500 * .99}" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient><mask id="fade"><rect width="1000" height="1000" fill="url(#edge)"/></mask>
<filter id="pop"><feColorMatrix type="saturate" values="1.35"/><feComponentTransfer><feFuncR type="linear" slope="1.2"/><feFuncG type="linear" slope="1.2"/><feFuncB type="linear" slope="1.25"/></feComponentTransfer></filter></defs>
<g clip-path="url(#tile)">${night ? `<rect width="1000" height="1000" fill="url(#night)"/>${stars}` : ""}
${ball && !small ? `<image ${whole}${fade ? ` opacity=".9" mask="url(#fade)"` : ""}/>` : ""}
${ball ? `<image ${whole} clip-path="url(#ball)"${small ? ` filter="url(#pop)"` : ""}/>` : ""}
${small ? `<circle cx="500" cy="500" r="${radius - 14}" fill="none" stroke="#7fe3ff" stroke-width="28"/>` : ""}</g></svg>`;
}
/** Drawn eight times larger when small, then halved step by step, for clean edges. */
const draw = async (svg, size, type = "image/png", quality) => Buffer.from((await page.evaluate(async ([svg, size, type, quality]) => {
  const image = new Image(); image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`; await image.decode();
  const canvas = side => { const made = document.createElement("canvas"); made.width = made.height = side; const g = made.getContext("2d"); g.imageSmoothingQuality = "high"; return [made, g]; };
  let side = size <= 64 ? size * 8 : size, [now, g] = canvas(side);
  g.drawImage(image, 0, 0, side, side);
  while (side > size) { side /= 2; const [next, pen] = canvas(side); pen.drawImage(now, 0, 0, side, side); now = next; }
  return now.toDataURL(type, quality);
}, [svg, size, type, quality])).split(",")[1], "base64");
const pc = size => draw(size <= 48 ? picture({ radius: 475, small: true }) : picture({ radius: 440, fade: true }), size);

for (const [name, size] of [["32x32", 32], ["128x128", 128], ["128x128@2x", 256], ["icon", 512]]) writeFileSync(at(`src-tauri/icons/${name}.png`), await pc(size));
// Tauri takes the first picture for the window and the tray: 32, not the smallest.
const sizes = [32, 16, 20, 24, 40, 48, 64, 128, 256], pictures = [];
for (const size of sizes) pictures.push(await pc(size));
const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
let start = head.length;
sizes.forEach((size, i) => {
  const e = 6 + 16 * i; head[e] = head[e + 1] = size % 256; head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
  head.writeUInt32LE(pictures[i].length, e + 8); head.writeUInt32LE(start, e + 12); start += pictures[i].length;
});
writeFileSync(at("src-tauri/icons/icon.ico"), Buffer.concat([head, ...pictures]));

// Android cuts its own shape out of the middle two thirds, so sky and orb are two layers.
const phone = "release/android/icon/";
writeFileSync(at(`${phone}athena_icon.webp`), await draw(picture({ radius: 305 }), 432, "image/webp", .92));
writeFileSync(at(`${phone}athena_icon_sky.webp`), await draw(picture({ radius: 305, night: true, ball: false }), 432, "image/webp", .92));
writeFileSync(at(`${phone}ic_launcher.png`), await draw(picture({ radius: 402, night: true, corner: 225 }), 192));
await browser.close(); server.close();
