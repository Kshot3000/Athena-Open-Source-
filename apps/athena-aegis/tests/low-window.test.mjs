// LOW-1 and OUT-OF-SIGHT-1, the parts that need no browser.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = name => readFileSync(new URL(`../ui/${name}`, import.meta.url), "utf8");

test("a low, wide window has the same shape on every page", () => {
  for (const file of ["view-frame", "sky", "solar", "pulse", "sudoku", "solitaire", "wallcal", "draw"]) {
    const css = read(`${file}.css`);
    assert.ok(css.includes("/* LOW-1"), file);
    for (const [, high] of css.slice(css.indexOf("/* LOW-1")).split("/* TYPING-1")[0].matchAll(/max-height:(\d+)px\)/g)) assert.equal(high, "520", `${file}: one height for all`);
  }
});

test("World and the planets wait while somebody works in another window", () => {
  assert.match(read("solar-view.mjs"), /if \(!document\.hasFocus\(\)\) return null;\n\s*const step = RATES/);
  const world = read("world-view.mjs");
  assert.match(world, /away = !document\.hasFocus\(\);/);
  assert.match(world, /if \(playing\) \{ if \(away\) lastPaint = time; else advance\(time\); \}/);
  assert.match(world, /time - lastPaint > \(away \? 60_000 : riding \? 0 : 1000\)/);
});

test("a phone with its keyboard open has one shape on every page too", () => {
  for (const file of ["view-frame", "draw", "calendar"]) {
    const css = read(`${file}.css`).split("/* TYPING-1")[1] ?? "";
    assert.match(css, /@media \(max-width:599px\) and \(max-height:560px\)/, file);
  }
  // Only while the field is written in: in split screen the buttons have to stay.
  assert.match(read("view-frame.css"), /\.pulse-bar:has\(input:focus\)~:is\(\.pulse-foot,\.drawing-foot\) \{display:none\}/);
});

test("SIDEWAYS-1: the tabs are a drawer on a phone held sideways, by the same rule everywhere", async () => {
  const { DRAWER } = await import("../ui/view-frame.mjs");
  assert.match(DRAWER, /^\(max-width:820px\),.*max-height:520px.*pointer:coarse/, "a PC with a low window keeps its tabs");
  for (const file of ["design", "app", "olympus"]) assert.ok(read(`${file}.css`).includes(`@media ${DRAWER}{`), file);
  assert.match(read("app.js"), /matchMedia\(DRAWER\)/);
  assert.match(read("design.css"), /pointer:coarse\)\{:root\{--a-rail-w:0px/);
});
