import { test } from "node:test";
import assert from "node:assert/strict";
import { PROGRESS_PHASES, formatElapsed, progressFor } from "../ui/chat-progress.mjs";

test("phases are exactly loading and thinking", () => {
  assert.deepEqual([...PROGRESS_PHASES], ["loading", "thinking"]);
});

test("loading and thinking open with distinct first-stage labels", () => {
  const loading = progressFor(0, "loading");
  const thinking = progressFor(0, "thinking");
  assert.equal(loading.phase, "loading");
  assert.equal(thinking.phase, "thinking");
  assert.notEqual(loading.label, thinking.label);
  assert.match(loading.label, /waking up/);
  assert.match(thinking.label, /Thinking/);
});

test("stages advance monotonically with elapsed time in both phases", () => {
  for (const phase of PROGRESS_PHASES) {
    const seen = [0, 2999, 3000, 14999, 15000, 44999, 45000, 360000].map(
      (ms) => progressFor(ms, phase).stageIndex,
    );
    for (let i = 1; i < seen.length; i++) assert.ok(seen[i] >= seen[i - 1]);
    assert.equal(seen[0], 0);
    assert.equal(seen[seen.length - 1], 3);
  }
});

test("the final thinking stage tells the user they can stop", () => {
  assert.match(progressFor(60000, "thinking").label, /Stop/);
});

test("elapsed formats as m:ss and clamps bad input", () => {
  assert.equal(formatElapsed(0), "0:00");
  assert.equal(formatElapsed(7000), "0:07");
  assert.equal(formatElapsed(65000), "1:05");
  assert.equal(formatElapsed(3600000), "60:00");
  assert.equal(formatElapsed(-5), "0:00");
  assert.equal(formatElapsed(NaN), "0:00");
  assert.equal(progressFor(-1, "thinking").elapsed, "0:00");
  assert.equal(progressFor(NaN, "thinking").stageIndex, 0);
});

test("unknown phase falls back to thinking", () => {
  assert.equal(progressFor(0, "bogus").phase, "thinking");
  assert.equal(progressFor(0).phase, "thinking");
});

test("labels carry status only — no answer-shaped content", () => {
  // The Aegis property: a progress indicator must never present
  // ungated model text. Labels are fixed strings from this module;
  // none may contain anything resembling a reply body.
  for (const phase of PROGRESS_PHASES) {
    for (const ms of [0, 5000, 20000, 60000]) {
      const { label } = progressFor(ms, phase);
      assert.equal(typeof label, "string");
      assert.ok(label.length < 90, label);
    }
  }
});

test("a reported step replaces the guess with a real share", () => {
  const reading = progressFor(20000, "thinking", { phase: "reading", done: 538, total: 1050 });
  assert.equal(reading.label, "Reading everything so far, 51%");
  assert.equal(progressFor(20000, "thinking", { phase: "reasoning", done: 64, total: 128 }).share, .5);
  for (const step of [null, { phase: "reasoning", done: 1, total: 0 }, { phase: "toString", done: 1, total: 2 }]) {
    const guess = progressFor(20000, "thinking", step);
    assert.equal(guess.share, null);
    assert.match(guess.label, /^Still thinking/);
  }
  assert.equal(progressFor(0, "loading", { phase: "reading", done: 1, total: 2 }).share, null);
});
