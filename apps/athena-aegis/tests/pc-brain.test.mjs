import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { asksPcBrain, pcBrainAnswer } from "../ui/pc-brain.mjs";
import { parseAppRequest } from "../ui/app-asks.mjs";
import { readShareStatus } from "../ui/memory-share.mjs";
import { createSelfWake, wakeWords } from "../ui/self-wake.mjs";

const native = readFileSync(new URL("../src-tauri/src/pc_brain.rs", import.meta.url), "utf8");

test("asking for the PC's brain is told from asking about a PC", () => {
  for (const said of ["use my PC's brain", "Athena, think with my computer.", "use the brain on my PC", "can you use my pc’s brain?", "think on my laptop", "let my phone use my computer's brain", "please use my PC's big brain from now on"]) {
    assert.ok(asksPcBrain(said), said); assert.deepEqual(parseAppRequest(said), { do: "pcBrain" }, said);
  }
  for (const said of ["how does a computer's brain work", "use my computer to print this", "what is the brain of a PC", "my PC is slow", "think about my computer", "connect to my PC", "can you use my PC to play music", ""]) assert.ok(!asksPcBrain(said), said);
});

test("she says the one next step from where the owner is", () => {
  const status = { lendsBrain: false, brainFrom: null, brainProblem: null }, one = [{ name: "Studio PC" }];
  assert.match(pcBrainAnswer({ phone: true, devices: [], status }), /On the PC, open Memory and press Show a code/);
  assert.match(pcBrainAnswer({ phone: false, devices: [], status }), /Press Show a code here/);
  assert.match(pcBrainAnswer({ phone: false, devices: one, status }), /Switch on “Let my other devices/);
  assert.match(pcBrainAnswer({ phone: false, devices: one, status: { ...status, lendsBrain: true } }), /lends its brain already/);
  assert.match(pcBrainAnswer({ phone: true, devices: one, status }), /Switch on the brain of your PC here/);
  assert.equal(pcBrainAnswer({ phone: true, devices: one, status: { ...status, brainFrom: "k", brainProblem: "Why." } }), "Why.");
  assert.match(pcBrainAnswer({ phone: true, devices: one, status, on: "Studio PC" }), /^I am thinking on Studio PC already/);
});

test("both switches are off unless the native side says otherwise", () => {
  const bare = readShareStatus({ devices: [], code: null, problem: null });
  assert.deepEqual([bare.lendsBrain, bare.brainFrom, bare.brainProblem], [false, null, null]);
  const full = readShareStatus({ devices: [], lends_brain: true, brain_from: "ab", brain_problem: "x" });
  assert.deepEqual([full.lendsBrain, full.brainFrom, full.brainProblem], [true, "ab", "x"]);
  assert.match(native, /Let my other devices use her brain on this PC/, "the PC's switch is called by its name");
});

test("a phone that loses its PC goes on with its own brain and says so", () => {
  const wake = createSelfWake(), asleep = { state: "not_installed", description: "Qwen is not running." };
  for (let i = 0; i < 5; i++) assert.ok(wake.may(asleep, "Studio PC"), "leaving home is no fault, however often");
  assert.ok(!wake.may(asleep)); assert.ok(!wake.may({ state: "ready" }, "Studio PC"));
  assert.equal(wakeWords(asleep, true, "Studio PC"), "Studio PC is out of reach. She goes on with the brain on this phone and will answer then.");
  assert.equal(wakeWords(asleep, false, "Studio PC"), "Studio PC is out of reach. She goes on with the brain on this phone.");
});
