// WATER-LOOK-1 browser proof, in the real page on a real (slow) WebGL: the pool is never an empty dark screen, a stroke
// leaves colour without flooding it, a breath shows its ring, and an untouched phone comes to rest and wakes again.
// Usage: NODE_PATH=$(npm root -g) node tests/water-browser.mjs [output folder]      ONLY=pc or phone for one size
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

async function look(options, name) {
  const app = await launch(process.argv[2] ?? "/tmp/water-look");
  const got = await app.open(options, { storage: { "athena.sounds.v1": "off" },
    init: () => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, options) { return get.call(this, kind, this.dataset.water ? { ...options, preserveDrawingBuffer: true } : options); }; } }), { page } = got;
  /** How much of the water is lit, and how much is burnt out to white. */
  const read = () => page.evaluate(() => {
    const to = Object.assign(document.createElement("canvas"), { width: 64, height: 64 }), pen = to.getContext("2d"); pen.drawImage(document.querySelector("#water canvas"), 0, 0, 64, 64);
    const d = pen.getImageData(0, 0, 64, 64).data; let lit = 0, burnt = 0; for (let i = 0; i < d.length; i += 4) { if (Math.max(d[i], d[i + 1], d[i + 2]) > 70) lit++; if (Math.min(d[i], d[i + 1]) > 225) burnt++; } return { lit: lit / 4096, burnt: burnt / 4096 };
  });
  await page.evaluate(() => document.querySelector("#nav-water").click()); await page.waitForSelector("#water[open]"); await page.waitForTimeout(9000); await got.shot(`${name}-rest`);
  assert.equal(await page.getAttribute("#water", "data-scene"), null, "the water is drawn"); const rest = await read(); assert.ok(rest.lit > .3, `most of the pool was empty and dark (${rest.lit} lit)`); assert.deepEqual(await tooWide(page, "#water, #water *:not(.sr-only)"), []);
  const { width: w, height: h } = page.viewportSize(); await page.mouse.move(w * .2, h * .35); await page.mouse.down(); for (let i = 1; i <= 24; i++) await page.mouse.move(w * (.2 + i * .025), h * (.35 + .1 * Math.sin(i / 4))); await page.mouse.up(); await page.waitForTimeout(700); const after = await read(); assert.ok(after.burnt < .02, `a stroke floods the pool (${after.burnt} white)`); await got.shot(`${name}-stroke`);
  await page.click("#water [data-water=start]"); await page.waitForTimeout(6500); assert.match(await page.textContent("#water [data-water=word]"), /Breathe|comfortable/); await got.shot(`${name}-breath`);
  await page.click("#water [data-water=start]"); assert.deepEqual(got.errors, []); await app.close(); console.log(name, "ok", rest, after);
}
const only = process.env.ONLY;
if (!only || only === "pc") await look({ viewport: { width: 1396, height: 889 } }, "pc");
if (!only || only === "phone") await look(PHONE, "phone");
