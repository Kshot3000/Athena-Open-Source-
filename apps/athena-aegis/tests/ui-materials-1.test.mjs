// APP-GUI-MATERIALS-1: the chrome material pass is paint-only, so the
// frozen GO-TO composition (docs/GUI_BASE_DESIGN.md) cannot drift.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../ui/chrome-materials.css", import.meta.url), "utf8");
const html = await readFile(new URL("../ui/index.html", import.meta.url), "utf8");
const rules = css.replace(/\/\*[\s\S]*?\*\//g, "");

test("the constellation has the last word over the materials sheet", () => {
  const links = [...html.matchAll(/<link rel="stylesheet" href="\.\/([^"]+)"(?: data-page disabled)?>/g)].map(m => m[1]);
  assert.ok(links.indexOf("chrome-materials.css") > links.indexOf("app.css"));
  // Only the high contrast rules come after it.
  assert.deepEqual(links.slice(-2), ["olympus.css", "access.css"]);
});

test("materials sheet changes no spacing, size, type size or layout", () => {
  const banned = /(^|[;{\s])(margin|padding|width|min-width|max-width|min-height|max-height|font-size|font|letter-spacing|line-height|gap|display|flex|grid[\w-]*|order|inset)\s*:/m;
  assert.doesNotMatch(rules, banned);
});

test("materials sheet stays inside the theme palette", () => {
  // No purple/fire hues: every hex colour is a navy, gold, cyan, white or black.
  for (const [hex] of rules.matchAll(/#[0-9a-f]{6}/gi)) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    assert.ok(!(r > g + 40 && b > g + 40), `purple-ish colour ${hex}`);
    assert.ok(!(r > 200 && g < 120 && b < 120), `fire/red colour ${hex}`);
  }
});
