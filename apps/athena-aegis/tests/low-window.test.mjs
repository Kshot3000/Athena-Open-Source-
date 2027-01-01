// LOW-1 and OUT-OF-SIGHT-1, the parts that need no browser.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = name => readFileSync(new URL(`../ui/${name}`, import.meta.url), "utf8");

test("a low, wide window has the same shape on every page", () => {
  for (const file of ["view-frame", "sky", "solar", "pulse", "sudoku", "solitaire", "wallcal", "draw"]) {
    const css = read(`${file}.css`);
    assert.ok(css.includes("/* LOW-1"), file);
    for (const [, high] of css.slice(css.indexOf("/* LOW-1")).matchAll(/max-height:(\d+)px\)/g)) assert.equal(high, "520", `${file}: one height for all`);
  }
});

test("World and the planets wait while somebody works in another window", () => {
  assert.match(read("solar-view.mjs"), /if \(!document\.hasFocus\(\)\) return null;\n\s*const step = RATES/);
  const world = read("world-view.mjs");
  assert.match(world, /away = !document\.hasFocus\(\);/);
  assert.match(world, /if \(playing\) \{ if \(away\) lastPaint = time; else advance\(time\); \}/);
  assert.match(world, /time - lastPaint > \(away \? 60_000 : riding \? 0 : 1000\)/);
});
