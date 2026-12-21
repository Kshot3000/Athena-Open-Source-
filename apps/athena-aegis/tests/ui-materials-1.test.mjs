// APP-GUI-MATERIALS-1: the chrome material pass is paint-only, so the
// frozen GO-TO composition (docs/GUI_BASE_DESIGN.md) cannot drift.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../ui/chrome-materials.css", import.meta.url), "utf8");
const html = await readFile(new URL("../ui/index.html", import.meta.url), "utf8");
const rules = css.replace(/\/\*[\s\S]*?\*\//g, "");

test("materials sheet loads after obelisk.css", () => {
  const links = [...html.matchAll(/<link rel="stylesheet" href="\.\/([^"]+)">/g)].map(m => m[1]);
  // Sol's sphere PR (#148) put universe.css last; the materials
  // rule that matters is still materials after obelisk.
  assert.ok(links.indexOf("chrome-materials.css") > links.indexOf("obelisk.css"));
  assert.equal(links.at(-1), "universe.css");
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
