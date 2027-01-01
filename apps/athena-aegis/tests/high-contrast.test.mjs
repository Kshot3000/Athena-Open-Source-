// HIGH-CONTRAST-1: the rule that paints every word white must not outweigh the
// one for pressed buttons (white on gold), and white paper keeps its dark ink.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const css = await readFile(new URL("../ui/access.css", import.meta.url), "utf8");
const white = css.split("\n").find(line => line.includes(":is(p,small,span"));

test("the rule for white words keeps its exceptions in :where(), which weighs nothing", () => {
  assert.ok(white, "the rule is there");
  assert.match(white, /\):not\(:where\(.*\)\) \{color:#fff!important/);
});

test("white paper, playing cards and colored cells keep their dark ink", () => {
  for (const paper of [".studio-slide *", ".books[data-page=light] .books-words", ".studio-paper", ".docx-page", ".sb-head", ".sht-cell[style*=background-color]", ".sol-face *"]) assert.ok(white.includes(paper), paper);
});

test("a pressed button is dark on gold, and a button that shows a color keeps it", () => {
  const pressed = css.split("\n").find(line => line.includes("background:#ffe08a!important;color:#000!important"));
  assert.ok(css.indexOf(pressed) > css.indexOf(white), "it comes after the white rule");
  assert.match(pressed, /:not\(:where\([^)]*--swatch/);
});

test("the main button of a page has a white edge in high contrast", async () => {
  const frame = await readFile(new URL("../ui/view-frame.css", import.meta.url), "utf8");
  assert.match(css, /--a-gold-edge:#fff;--a-gold-ring:inset/);
  assert.match(frame, /\.photos-gold[^}]*border-color:var\(--a-gold-edge,transparent\)[^}]*box-shadow:var\(--a-gold-ring,none\)/);
});
