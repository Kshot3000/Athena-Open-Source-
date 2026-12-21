// APP-INSPECTOR-RUNTIME-1, APP-RAIL-CLIP-1, APP-CLEAR-DRAFT-1 (2026-12-08 audit).
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const js = await readFile(new URL("../ui/app.js", import.meta.url), "utf8");
const css = (await readFile(new URL("../ui/app.css", import.meta.url), "utf8")).replace(/\/\*[\s\S]*?\*\//g, "");

test("Inspector runtime button mirrors the real start button", () => {
  const body = js.slice(js.indexOf("function renderStatus(){"));
  const block = body.slice(0, body.indexOf("renderPanel();"));
  assert.match(block, /inspStart\.disabled=el\.statusAction\.disabled/);
  assert.match(block, /inspStart\.hidden=ready/);
  assert.match(block, /preview\?"Native app required"/);
});

test("first rail label clears the top bar", () => {
  assert.match(css, /\.sidebar>\.sidebar-group:first-child\{padding-top:\d+px\}/);
});

test("clear-draft x hides without moving the composer row", () => {
  assert.match(css, /\.clear-button:disabled\{visibility:hidden\}/);
  assert.doesNotMatch(css, /\.clear-button:disabled\{[^}]*display:none/);
});
