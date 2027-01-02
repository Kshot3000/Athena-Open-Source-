import test from "node:test";
import assert from "node:assert/strict";
import { CORE_LOOKS, CORE_STATES, OLYMPUS_STATE_CONTRACT, blendLook, lookOf, olympusState } from "../ui/olympus-state.mjs";
import { plainTrouble } from "../ui/trouble.mjs";
import { resolvePresence } from "../ui/athena-presence.mjs";

const ready = { state: "ready" };
const stateOf = signals => olympusState(signals).state;

test("the contract is versioned and names the six core states", () => {
  assert.equal(OLYMPUS_STATE_CONTRACT, 1);
  assert.deepEqual([...CORE_STATES].sort(), ["aegis", "error", "listening", "speaking", "standby", "thinking"]);
});

test("nothing reported means standby, never a livelier state", () => {
  for (const signals of [undefined, {}, { activity: "idle", model: ready }, { activity: "dancing", model: ready }, { activity: "constructor" }])
    assert.equal(stateOf(signals), "standby");
});

test("each live state follows the app's one presence signal", () => {
  const activity = signals => ({ activity: resolvePresence(signals).activity, model: ready });
  assert.equal(stateOf(activity({ busy: true })), "thinking");
  assert.equal(stateOf(activity({ speechStream: "speaking", busy: true })), "speaking");
  assert.equal(stateOf(activity({ voiceIn: "hearing" })), "listening");
  assert.equal(stateOf(activity({ voiceIn: "off" })), "standby");
});

test("Aegis shows only with a reason or a waiting approval, above everything else", () => {
  assert.equal(stateOf({ activity: "blocked", model: ready }), "standby", "a block with no reason is not dressed up");
  const refused = olympusState({ refusal: "Error: Aegis blocked this message (x)", approval: { label: "Read" }, activity: "speaking" });
  assert.deepEqual([refused.state, refused.actions], ["aegis", ["dismiss-aegis"]]);
  assert.match(refused.detail, /safety rules/);
  const waiting = olympusState({ approval: { label: "Read notes.md" }, activity: "thinking" });
  assert.deepEqual([waiting.state, waiting.detail, waiting.actions], ["aegis", "Read notes.md", ["allow", "deny"]]);
});

test("what Aegis stopped is said in everyday words", () => {
  const rule = plainTrouble("Error: Aegis blocked this message (ignore-instructions, reveal-system-prompt): it matches a known injection or secret-fishing pattern.");
  assert.equal(plainTrouble("Aegis blocked those words (ignore-instructions). It was not sent."), rule);
  assert.doesNotMatch(rule, /injection|pattern|-instructions|Error/);
  assert.match(plainTrouble("Error: Aegis blocked this message: it looks like a credential. Remove secrets from the conversation."), /password or a key.*Take it out/);
  assert.equal(plainTrouble("Error: Aegis withheld a file."), "Aegis withheld a file.", "any other reason stands as it is");
});

test("every error says what failed and offers a next step", () => {
  const cases = [{ model: { state: "error", description: "Qwen did not respond" }, turnError: "older" },
    { model: { state: "error" } }, { model: ready, turnError: "Error: timed out" }, { model: ready, voiceError: "Kokoro is missing" }, { model: ready, hearingError: "No microphone" }];
  const shown = cases.map(olympusState);
  assert.deepEqual(shown.map(item => item.detail), ["Her brain did not answer.", "If she stops again, see what is wrong.", "timed out", "Kokoro is missing", "No microphone"]);
  for (const item of shown) { assert.equal(item.state, "error"); assert.ok(item.actions.length); }
  assert.equal(stateOf({ ...cases[2], activity: "thinking" }), "thinking", "a new request replaces an old failure");
});

test("a brain that is not here yet has not stopped", () => {
  for (const where of ["PC", "phone"]) { const shown = olympusState({ model: { state: "error", description: `Athena's brain is not on this ${where} yet. Download it first.` } }); assert.equal(shown.label, "Not set up yet"); assert.deepEqual(shown.actions, ["set-up"]); assert.doesNotMatch(shown.detail, /\bPC\b/); }
});

test("a model that is loading or not loaded is not called an error", () => {
  assert.equal(olympusState({ model: { state: "starting" } }).label, "Waking up");
  assert.deepEqual(olympusState({ model: { state: "disconnected" } }).actions, ["retry-model"]);
  assert.equal(olympusState({ model: { state: "preview", description: "UI preview only." } }).detail, "UI preview only.");
});

test("looks ease between states and only sound states react to sound", () => {
  const { standby, aegis } = CORE_LOOKS;
  assert.deepEqual(blendLook(standby, aegis, 0), { ...standby });
  assert.deepEqual(blendLook(standby, aegis, 1), { ...aegis });
  assert.equal(blendLook(standby, aegis, .5).ward, .5);
  for (const quiet of ["standby", "thinking", "error"]) assert.equal(CORE_LOOKS[quiet].voice, 0, quiet);
});

test("a team at work is named only while nothing else is going on", () => {
  const ready = { model: { state: "ready" }, team: "Clio is writing" };
  assert.deepEqual([olympusState(ready).label, olympusState(ready).detail], ["Her team is working", "Clio is writing"]);
  assert.equal(olympusState({ ...ready, activity: "speaking" }).label, "Speaking");
  assert.equal(olympusState({ ...ready, team: "" }).label, "Standing by");
});

test("an open microphone is named even while her team works", () => {
  for (const team of ["", "Two helpers are reading."]) assert.match(olympusState({ model: { state: "ready" }, waking: true, team }).detail, /Say “Athena”/);
  assert.equal(olympusState({ model: { state: "ready" } }).detail, "");
});

test("her light comes with her brain, by the share that is here", () => {
  const missing = arriving => olympusState({ model: { state: "not_installed", missing: true, arriving } });
  assert.deepEqual([missing(null).label, missing(null).light], ["Not set up yet", undefined]);
  assert.equal(missing({ running: false, share: 0, line: "" }).label, "Not set up yet");
  const coming = missing({ running: true, share: .4, line: "40% · 1.1 GB of 2.7 GB" });
  assert.deepEqual([coming.state, coming.label, coming.detail, coming.light], ["standby", "On her way", "40% of her brain is here.", .4]);
  const says = line => missing({ running: true, share: .4, line }).detail;
  assert.equal(says("40% · 1.1 GB of 2.7 GB · about 3 minutes left"), "40% of her brain is here. About 3 minutes left.");
  assert.equal(says("40% · 1.1 GB of 2.7 GB · about 1 minute left"), "40% of her brain is here. About one minute left.");
  for (const line of ["Connecting…", "Checking that the file is exactly right…", "The connection dropped at 1.1 GB of 2.7 GB. Trying again…"]) assert.equal(says(line), line);
  const paused = missing({ running: false, share: .4, line: "" });
  assert.deepEqual([paused.label, paused.actions], ["Her download is paused", ["carry-on"]]);
  assert.match(paused.detail, /^40% of her brain is here/);
  assert.equal(missing({ running: false, share: .4, line: "The connection was lost." }).detail, "The connection was lost.");
  assert.deepEqual(lookOf(missing({ running: true, share: 0, line: "Connecting…" })).fault, 1);
  assert.equal(lookOf(coming).fault, .6);
  assert.deepEqual(lookOf({ state: "speaking" }), CORE_LOOKS.speaking);
});
