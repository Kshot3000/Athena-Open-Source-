// DEEP-UNSIZED-1 browser proof: Graphs is opened and left before its endless pattern is ready, four times,
// each a little later. No error, and on coming back the whole figure is there.
// Usage: NODE_PATH=$(npm root -g) node tests/graph-early-browser.mjs [folder]
// Before the fix the pattern was seated on a screen without a size: 0 / 0, and "undefined is not iterable".
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/graph-early");
try {
  const { page, errors, shot, context } = await app.open({ ...DESKTOP }, {});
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
  await context.close();
  console.log(`Graphs, left four times before it was ready: no error, and the whole figure is there on coming back (its picture is ${Math.round(drawn / 1000)} kB).`);
} finally { await app.close(); }
