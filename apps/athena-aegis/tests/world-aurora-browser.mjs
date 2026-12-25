// WORLD-AURORA-2 browser proof: the aurora comes back when it is drawn a second time.
// Cesium could not copy its picture, so it vanished at the first zoom and took the layers after it along.
// Usage: NODE_PATH=$(npm root -g) node tests/world-aurora-browser.mjs [folder]
// The forecast is made up here, strong everywhere, and drawn in software.
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const coordinates = [];
for (let lon = 0; lon < 360; lon += 1) for (let lat = -88; lat <= 88; lat += 1) coordinates.push([lon, lat, 90]);
const forecast = JSON.stringify({ "Forecast Time": new Date().toISOString(), coordinates });
const native = (command, args) => { if (command === "world_feed" && args.id === "aurora") return { text: forecast, fetched_at: Date.now(), stale: false, note: "" }; throw new Error("Not in this stand-in"); };
const app = await launch(process.argv[2] ?? "/tmp/world-aurora", { native, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const { page, shot, errors } = await app.open({ viewport: { width: 900, height: 640 } }, { storage: { "athena.world.sources.v6": "yes" } });
  await page.evaluate(() => document.getElementById("nav-world").click()); await page.waitForSelector("#world[open]");
  const box = page.locator("#world input[type=checkbox]").and(page.getByLabel(/Aurora forecast/));
  const turn = on => box.evaluate((node, on) => { if (node.checked !== on) node.click(); }, on);
  /** How many points glow green. Land is never this green. */
  const green = async name => page.evaluate(async data => {
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(data), letter => letter.charCodeAt(0))], { type: "image/png" })), pad = new OffscreenCanvas(image.width, image.height), c = pad.getContext("2d");
    c.drawImage(image, 0, 0); const all = c.getImageData(0, 0, image.width, image.height).data; let points = 0;
    for (let i = 0; i < all.length; i += 4) if (all[i + 1] > 90 && all[i + 1] > 2 * all[i] && all[i + 1] > all[i + 2] + 25) points++;
    return points;
  }, (await shot(name)).toString("base64"));
  // World turns the aurora on by itself while it opens.
  await page.waitForTimeout(6000); await turn(false); await page.waitForTimeout(1500); const without = await green("0-off");
  for (const round of [1, 2, 3]) {
    await turn(true); let seen = 0;
    for (let tries = 0; tries < 8; tries++) { await page.waitForTimeout(1000); seen = await green(`${round}-on`); if (seen > without + 1000) break; }
    console.log(`${round}: ${seen} green points, ${without} without`);
    assert.ok(seen > without + 1000, `the aurora is drawn, time ${round}: ${seen} green points, ${without} without it`);
    await turn(false); await page.waitForTimeout(800);
  }
  assert.deepEqual(errors, []);
  console.log("The aurora is drawn each time it is asked for.");
} finally { await app.close(); }
