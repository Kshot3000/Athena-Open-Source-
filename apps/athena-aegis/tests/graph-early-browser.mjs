// DEEP-UNSIZED-1 browser proof: Graphs is opened and left before its endless pattern is ready, four times,
// each a little later. No error, and on coming back the whole figure is there.
// Usage: NODE_PATH=$(npm root -g) node tests/graph-early-browser.mjs [folder]
// Before the fix the pattern was seated on a screen without a size: 0 / 0, and "undefined is not iterable".
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

/** In the page: the share of lit dots in every picture of the figure that was shown. It runs ahead of the view's own drawing, so it sees what stood on the screen. */
function watch() {
  const real = HTMLCanvasElement.prototype.getContext, small = document.createElement("canvas"); small.width = 48; small.height = 30; const pen = real.call(small, "2d", { willReadFrequently: true });
  HTMLCanvasElement.prototype.getContext = function (kind, options) { return real.call(this, kind, kind === "webgl2" ? { ...options, preserveDrawingBuffer: true } : options); };
  const each = () => { requestAnimationFrame(each); const figure = window.look && document.querySelector('#graphs [data-graph="deep"]'); if (!figure) return;
    pen.clearRect(0, 0, 48, 30); pen.drawImage(figure, 0, 0, 48, 30); const { data } = pen.getImageData(0, 0, 48, 30); let on = 0; for (let i = 0; i < data.length; i += 4) if (data[i] + data[i + 1] + data[i + 2] > 60) on++; window.lit.push(on / (48 * 30)); };
  requestAnimationFrame(each);
}

const app = await launch(process.argv[2] ?? "/tmp/graph-early");
try {
  const { page, errors, shot, context } = await app.open({ ...DESKTOP }, { init: watch });
  const shut = () => page.evaluate(() => document.querySelectorAll("dialog[open]").forEach(each => each.close()));
  for (const wait of [0, 30, 120, 400]) {
    await page.evaluate(() => document.getElementById("nav-graphs").click()); await page.waitForTimeout(wait); await shut();
    await page.evaluate(() => document.getElementById("nav-play").click()); await page.waitForTimeout(900); await shut();
    assert.deepEqual(errors, [], `left after ${wait} ms`);
  }
  await page.evaluate(() => document.getElementById("nav-graphs").click());
  await page.waitForFunction(() => document.querySelectorAll("#graphs .graph-depth p").length === 2, null, { timeout: 15_000 }); await page.waitForTimeout(1500);
  const words = await page.evaluate(() => [...document.querySelectorAll("#graphs .graph-depth p")].map(p => p.textContent));
  assert.equal(words[0], "This is the whole figure."); assert.doesNotMatch(words.join(" "), /NaN|undefined/);
  // The figure is drawn: a picture of one flat colour is a few thousand bytes as a PNG, the pattern with its fine edge far more.
  const drawn = (await page.locator('#graphs [data-graph="deep"]').screenshot()).length;
  await shot("back"); assert.ok(drawn > 60_000, `the picture of the figure is ${drawn} bytes`); assert.deepEqual(errors, []);
  // DEEP-KEEP-1: pulled to another size, the figure stays on the screen while its new picture is made. Every picture the
  // page shows is looked at, not a few stills: the empty ones last a moment on a fast PC and seconds on a slow one.
  await page.evaluate(() => { window.lit = []; window.look = true; });
  for (const [width, height] of [[1300, 860], [1180, 700], [1420, 760], [1440, 860]]) { await page.setViewportSize({ width, height }); await page.waitForTimeout(700); }
  const lit = await page.evaluate(() => { window.look = false; return window.lit; }), least = Math.min(...lit), empty = lit.filter(share => share < 0.005).length;
  assert.ok(lit.length > 20, `${lit.length} pictures were looked at`); assert.equal(empty, 0, `${empty} of ${lit.length} pictures were empty while the window changed its size`); assert.deepEqual(errors, []);
  // In a narrower window the whole figure is made to fit between the panels again; it used to stay as large and end behind them.
  await page.setViewportSize({ width: 1100, height: 900 }); await page.waitForTimeout(2500);
  const cut = await page.evaluate(() => { const figure = document.querySelector('#graphs [data-graph="deep"]'), box = figure.getBoundingClientRect(), sheet = document.createElement("canvas"); sheet.width = Math.round(box.width); sheet.height = Math.round(box.height); const pen = sheet.getContext("2d"); pen.drawImage(figure, 0, 0, sheet.width, sheet.height);
    const y = Math.round(sheet.height / 2), at = x => Math.max(0, Math.round(x - box.left)), left = document.querySelector("#graphs .pulse-side").getBoundingClientRect().right, right = document.querySelector("#graphs .pulse-info").getBoundingClientRect().left;
    /** The brightest dot of a thin strip beside a panel, over the middle half of the height: the pattern's light edge would be here if it ran on behind the panel. */
    const strip = x => { const { data } = pen.getImageData(at(x), Math.round(y / 2), 4, y); let most = 0; for (let i = 0; i < data.length; i += 4) most = Math.max(most, data[i] + data[i + 1] + data[i + 2]); return most; }; return { left: strip(left + 2), right: strip(right - 6), middle: strip((left + right) / 2) }; });
  await shot("narrower"); assert.ok(cut.middle > 200 && cut.left < 150 && cut.right < 150, `the whole figure fits between the panels: ${JSON.stringify(cut)}`); assert.deepEqual(errors, []);
  await context.close();
  console.log(`Graphs, left four times before it was ready: no error, and the whole figure is there on coming back (its picture is ${Math.round(drawn / 1000)} kB). Pulled to four other sizes it stays: ${lit.length} pictures, none empty, at least ${Math.round(least * 100)}% of the dots lit. In a narrower window it fits between the panels again.`);
} finally { await app.close(); }
