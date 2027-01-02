// The still pictures of Olympus, drawn by the app's own night (ui/night.mjs):
//   olympus-still.webp  the whole view, for the first moment of the PC's home screen and for a PC without WebGL 2
//   olympus-night.webp  upright, for the pages that show it faintly behind them
//   phone-*.webp        as tall as a phone, one for each sky (ui/phone-sky.mjs)
//   wide-*.webp         the same skies for a tablet on its side and a phone held sideways (WIDE-SKY-1)
// The PNGs become WebP with Pillow: quality 84, 80, 78 and 78, method 6.
// Usage: NODE_PATH=$(npm root -g) node release/olympus/still.mjs <folder for the PNGs> [first letters of a name]
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright"), ui = fileURLToPath(new URL("../../ui/", import.meta.url)), out = process.argv[2];
const TYPES = { ".mjs": "text/javascript", ".webp": "image/webp" };
// The upright one looks at the right part of the view, with more sky above it.
const UPRIGHT = "vec2 p=vec2(1.245+at.x/size.x*.755,-.155+at.y/size.y*1.1325)";
// A phone's sees still more sky: 2.4 as high as wide, the roof at .65 of it, where olympus.css puts it.
// A star there is a fine point of the phone's own dots, not as large as on a screen of this height.
// Its Milky Way passes through the middle, its stars are larger and closer, and the light of the hour reaches higher.
const TALL = [["max(1.,size.y/900.)", "1.15"], ["unit=at/size.y,", "unit=at/size.y+vec2(.77,0.),"], ["vec2 far=at-look*size.y*.004;", "vec2 far=at*.5;"], [",size.y*.0", ",size.y*.3*.0"], ["float up=.530-p.y,", "float up=(.530-p.y)*.6,"]];
const PHONE = "vec2 p=vec2(1.245+at.x/size.x*.755,-.812+at.y/size.y*1.812)";
const browser = await chromium.launch(), page = await browser.newPage();
let upright = "";
await page.route("**/*", async route => {
  const path = new URL(route.request().url()).pathname;
  if (path === "/") return route.fulfill({ body: "<body></body>", contentType: "text/html" });
  try {
    let body = await readFile(join(ui, path));
    if (upright && path === "/night.mjs") {
      const code = upright === PHONE ? TALL.reduce((text, [from, to]) => text.replaceAll(from, to), String(body)) : String(body), changed = code.replace("vec2 p=vec2(2.-(size.x-at.x)/(size.y*wide),1.-(size.y-at.y)/(size.y*wide))", upright);
      if (!changed.includes(upright)) throw new Error("night.mjs has another way to find its place now");
      body = changed;
    }
    await route.fulfill({ body, contentType: TYPES[extname(path)] ?? "application/octet-stream" });
  } catch (error) { console.error(path, String(error)); await route.fulfill({ status: 404, body: "" }); }
});
page.on("console", line => { if (line.type() === "error") console.error(line.text()); });
const PHONES = { width: 1080, height: 2592, orb: { x: 540, y: 830, across: 744 }, way: PHONE, fade: .10 };
// A tablet on its side shows the whole mountain.
const WIDES = { width: 2400, height: 1500, orb: { x: 1640, y: 520, across: 700 }, way: "", fade: 0 };
const SKIES = ["night", "milkyway", "aurora", "dawn", "sunset", "dusk", "day"];
const all = [["olympus-still", { width: 2000, height: 1000, orb: { x: 1130, y: 330, across: 410 }, way: "", fade: 0 }], ["olympus-night", { width: 1400, height: 2100, orb: { x: 700, y: 520, across: 900 }, way: UPRIGHT, fade: .46 }],
  ...SKIES.map(sky => [`phone-${sky}`, { ...PHONES, sky }]), ...SKIES.map(sky => [`wide-${sky}`, { ...WIDES, sky }])];
for (const [name, { way, ...how }] of all.filter(([name]) => !process.argv[3] || name.startsWith(process.argv[3]))) {
  upright = way;
  await page.goto("http://localhost/");
  const url = await page.evaluate(async ({ width, height, orb, fade: faded, sky = "night" }) => {
    const { createNight } = await import("/night.mjs"), { PLAIN, lightOf } = await import("/sky-hour.mjs"), { under } = await import("/skies.mjs"), canvas = document.createElement("canvas"), night = createNight(canvas);
    await night.ready;
    const hour = sky === "day" ? { ...PLAIN, ...lightOf(35, false) } : sky === "dusk" ? { ...PLAIN, ...lightOf(-9, false) } : under(PLAIN, sky);
    if (!night.draw({ width, height, orb, look: { x: 0, y: 0 }, seconds: 70, tint: [.36, .72, 1], level: .12, sky: hour })) throw new Error("nothing drawn");
    if (!faded) return canvas.toDataURL("image/png");
    // Above it the phone's screen goes on in the plain colour of the night (--a-night), so its upper edge must not be seen.
    const page = document.createElement("canvas"), pen = page.getContext("2d"), fade = pen.createLinearGradient(0, 0, 0, height * faded);
    page.width = width; page.height = height; pen.drawImage(canvas, 0, 0);
    for (let n = 0; n <= 10; n++) fade.addColorStop(n / 10, `rgb(5 11 24/${(.5 + .5 * Math.cos(Math.PI * n / 10)).toFixed(3)})`);
    pen.fillStyle = fade; pen.fillRect(0, 0, width, height);
    return page.toDataURL("image/png");
  }, how);
  await writeFile(join(out, `${name}.png`), Buffer.from(url.split(",")[1], "base64"));
  console.log(name);
}
await browser.close();
