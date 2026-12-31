// The still pictures of Olympus, drawn by the app's own night (ui/night.mjs):
//   olympus-still.webp  the whole view, for the first moment of the PC's home screen and for a PC without WebGL 2
//   olympus-night.webp  upright, for the phone and for the pages that show it faintly behind them
// Usage: NODE_PATH=$(npm root -g) node release/olympus/still.mjs <folder for the two PNGs>
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright"), ui = fileURLToPath(new URL("../../ui/", import.meta.url)), out = process.argv[2];
const TYPES = { ".mjs": "text/javascript", ".webp": "image/webp" };
// The upright one looks at the right part of the view, with more sky above it.
const UPRIGHT = "vec2 p=vec2(1.245+at.x/size.x*.755,-.155+at.y/size.y*1.1325)";
const browser = await chromium.launch(), page = await browser.newPage();
let upright = false;
await page.route("**/*", async route => {
  const path = new URL(route.request().url()).pathname;
  if (path === "/") return route.fulfill({ body: "<body></body>", contentType: "text/html" });
  try {
    let body = await readFile(join(ui, path));
    if (upright && path === "/night.mjs") {
      const code = String(body), changed = code.replace("vec2 p=vec2(2.-(size.x-at.x)/(size.y*wide),1.-(size.y-at.y)/(size.y*wide))", UPRIGHT);
      if (changed === code) throw new Error("night.mjs has another way to find its place now");
      body = changed;
    }
    await route.fulfill({ body, contentType: TYPES[extname(path)] ?? "application/octet-stream" });
  } catch (error) { console.error(path, String(error)); await route.fulfill({ status: 404, body: "" }); }
});
page.on("console", line => { if (line.type() === "error") console.error(line.text()); });
for (const [name, width, height, orb] of [["olympus-still", 2000, 1000, { x: 1130, y: 330, across: 410 }], ["olympus-night", 1400, 2100, { x: 700, y: 520, across: 900 }]]) {
  upright = name === "olympus-night";
  await page.goto("http://localhost/");
  const url = await page.evaluate(async ({ width, height, orb, upright }) => {
    const { createNight } = await import("/night.mjs"), { PLAIN } = await import("/sky-hour.mjs"), canvas = document.createElement("canvas"), night = createNight(canvas);
    await night.ready;
    if (!night.draw({ width, height, orb, look: { x: 0, y: 0 }, seconds: 70, tint: [.36, .72, 1], level: .12, sky: PLAIN })) throw new Error("nothing drawn");
    if (!upright) return canvas.toDataURL("image/png");
    // Above it the phone's screen goes on in the plain colour of the night (--a-night), so its upper edge must not be seen.
    const page = document.createElement("canvas"), pen = page.getContext("2d"), fade = pen.createLinearGradient(0, 0, 0, height * .46);
    page.width = width; page.height = height; pen.drawImage(canvas, 0, 0);
    for (let n = 0; n <= 10; n++) fade.addColorStop(n / 10, `rgb(5 11 24/${(.5 + .5 * Math.cos(Math.PI * n / 10)).toFixed(3)})`);
    pen.fillStyle = fade; pen.fillRect(0, 0, width, height);
    return page.toDataURL("image/png");
  }, { width, height, orb, upright });
  await writeFile(join(out, `${name}.png`), Buffer.from(url.split(",")[1], "base64"));
  console.log(name, width, height);
}
await browser.close();
