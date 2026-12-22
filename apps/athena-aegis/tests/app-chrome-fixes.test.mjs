// APP-CLEAR-DRAFT-1 (2026-12-08 audit).
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const js = await readFile(new URL("../ui/app.js", import.meta.url), "utf8");
const css = (await readFile(new URL("../ui/app.css", import.meta.url), "utf8")).replace(/\/\*[\s\S]*?\*\//g, "");

test("clear-draft x hides without moving the composer row", () => {
  assert.match(css, /\.clear-button:disabled\{visibility:hidden\}/);
  assert.doesNotMatch(css, /\.clear-button:disabled\{[^}]*display:none/);
});
