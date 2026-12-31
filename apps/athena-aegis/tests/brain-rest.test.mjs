// BRAIN-REST-1: a quiet brain gives the graphics card's memory back, and comes back before it is asked.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const app = read("../ui/app.js"), cards = read("../src-tauri/src/engine_cards.rs"), lib = read("../src-tauri/src/lib.rs");

test("she calls it back a little before the engine may have let go, never after", () => {
  const rests = Number(cards.match(/REST_AFTER_SECS: u32 = (\d+)/)[1]) * 1000, calls = app.match(/BRAIN_RESTS_MS=(\d+)\*60_000/)[1] * 60_000;
  assert.ok(calls < rests && calls >= rests - 120_000, `${calls} ${rests}`);
});

test("a first letter and a first word spoken bring it back", () => {
  assert.match(app, /el\.prompt\.addEventListener\("input",\(\)=>\{[^}]*brainBack\(\);\}\)/);
  assert.equal(app.match(/brainBack\(\);state\.voiceIn=voiceInTransition\(state\.voiceIn,"vad_speech"\)/g).length, 2);
  // Every answer that ends counts as use, so nothing is read twice while they talk.
  assert.match(app.slice(app.indexOf("function stopProgress(){")).slice(0, 400), /brainUsed=Date\.now\(\)/);
});

test("the small brain beside a big one rests as well, and a phone does not", () => {
  assert.match(lib, /main\.rest\.iter\(\)\.cloned\(\)/);
  assert.match(lib, /engine_cards::Cards::Any, Vec::new\(\)\)\)/);
});
