import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const ui = new URL("../ui/", import.meta.url);
test("ASK-CARD-1: nothing in the app asks with the system's own grey box", () => {
  for (const name of readdirSync(ui).filter(name => /\.m?js$/.test(name))) {
    const code = readFileSync(new URL(name, ui), "utf8").replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
    assert.equal(/\b(?:globalThis|window)\s*\.\s*(?:alert|confirm|prompt)\s*\(/.test(code), false, name);
  }
  const packs = readFileSync(new URL("packs.mjs", ui), "utf8"), models = readFileSync(new URL("models-page.mjs", ui), "utf8");
  assert.match(packs, /if \(await confirm\(/); assert.match(models, /!await confirm\(GROWN_UP/); assert.match(models, /if \(await confirm\(deleteQuestion/);
});
