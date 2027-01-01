import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WAKES, WITHIN_MS, brainGone, createSelfWake, wakeWords } from "../ui/self-wake.mjs";
import { olympusState } from "../ui/olympus-state.mjs";
import { plainTrouble } from "../ui/trouble.mjs";

const lib = readFileSync(new URL("../src-tauri/src/lib.rs", import.meta.url), "utf8");
const reasons = [...lib.matchAll(/"(Athena's brain stopped [^"]+)"/g)].map(m => m[1]);
test("she wakes herself for every way her brain can end by itself, in the app's own words", () => {
  assert.equal(reasons.length, 3);
  for (const description of reasons) assert.equal(createSelfWake().may({ state: "error", description }), true, description);
  assert.match(wakeWords({ description: reasons.find(text => /photo/.test(text)) }, true), /photo file loaded\. She is waking up without it and will answer then\.$/);
  assert.equal(wakeWords({ description: reasons.find(text => /graphics card gave/.test(text)) }, true), "Her brain stopped because a graphics card gave out. She is waking up again and will answer then.");
  assert.equal(wakeWords({ description: "Athena's brain stopped by itself." }, false), "Her brain stopped by itself. She is waking up again.");
});
test("twice in ten minutes, then the owner is told instead", () => {
  let time = 0; const wake = createSelfWake({ now: () => time }), gone = { state: "error", description: reasons[1] };
  for (let i = 0; i < WAKES; i++) { time += 1000; assert.equal(wake.may(gone), true); }
  time += 1000; assert.equal(wake.may(gone), false); time += WITHIN_MS; assert.equal(wake.may(gone), true);
});
test("nothing else is a reason to start her", () => {
  const wake = createSelfWake();
  for (const model of [{ state: "ready", description: reasons[1] }, { state: "not_installed", description: "Qwen is not running." }, { state: "error", description: "This model file is damaged." }, { state: "error", description: reasons[1], runtime_source: "local_server" }, undefined]) assert.equal(wake.may(model), false);
});
test("a turn that failed because her brain was gone is told from one that was refused", () => {
  for (const message of ["Qwen did not respond on this device", "Error: Local model response interrupted", "Qwen has not started. Install and load the bundled model first."]) { assert.equal(brainGone(message), true); assert.ok(lib.includes(message.replace("Error: ", ""))); }
  for (const message of ["Aegis blocked this message: it looks like a credential", "Generation cancelled", "Qwen stopped responding mid-answer", undefined]) assert.equal(brainGone(message), false);
  assert.equal(plainTrouble("Error: Qwen did not respond on this device"), "Her brain did not answer.");
  assert.equal(olympusState({ model: { state: "error", description: "x" } }).label, "Her brain stopped");
});
