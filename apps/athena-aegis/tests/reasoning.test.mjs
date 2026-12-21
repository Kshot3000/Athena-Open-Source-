import test from "node:test";
import assert from "node:assert/strict";

import {
  ANSWER_RESERVE_TOKENS, BUNDLED_REASONING_BUDGETS, MAX_OUTPUT_TOKENS,
  REASONING_LEVELS, REASONING_SETTINGS_KEY,
  bundledReasoningParams, defaultReasoningSettings, endpointReasoningParams,
  firstRunReasoningSettings, isReasoningLevel, loadReasoningSettings,
  normalizeReasoningLevel, reasoningParams, saveReasoningSettings,
} from "../ui/reasoning.mjs";
import { validateRequest } from "../ui/model-bridge.js";

function fakeStorage() {
  const map = new Map();
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  };
}

test("levels are exactly the five the board task names, default first", () => {
  assert.deepEqual([...REASONING_LEVELS], ["default", "off", "low", "medium", "high"]);
  assert.deepEqual(defaultReasoningSettings(), { level: "default" });
  assert.equal(normalizeReasoningLevel("high"), "high");
  assert.equal(normalizeReasoningLevel("max"), "default");
  assert.equal(normalizeReasoningLevel(undefined), "default");
  assert.equal(isReasoningLevel("low"), true);
  assert.equal(isReasoningLevel("turbo"), false);
});

test("first-run default: bundled starts at Low, endpoint keeps the model default", () => {
  // PHONE-REASONING-LOW-1 (Kyle, 2026-12-09): the phone build runs
  // the 2B model with reasoning thinking set to the lowest — the
  // bundled first-run level is Low (128-token thinking cap), not
  // Off and not Qwen3.5's thinking-on default. The rig/endpoint
  // path is unchanged, and a level the user picked always wins.
  assert.deepEqual(firstRunReasoningSettings("bundled"), { level: "low" });
  assert.deepEqual(firstRunReasoningSettings("endpoint"), { level: "default" });
  assert.deepEqual(firstRunReasoningSettings(undefined), { level: "default" });
  const fresh = fakeStorage();
  assert.deepEqual(loadReasoningSettings(fresh, "bundled"), { level: "low" });
  assert.deepEqual(loadReasoningSettings(fresh), { level: "default" });
  // A stored choice beats the first-run default on either path.
  saveReasoningSettings({ level: "high" }, fresh);
  assert.deepEqual(loadReasoningSettings(fresh, "bundled"), { level: "high" });
  // Corrupt storage on the bundled path falls back to the bundled
  // first-run level, never to thinking-on-by-accident.
  fresh.setItem(REASONING_SETTINGS_KEY, "not json");
  assert.deepEqual(loadReasoningSettings(fresh, "bundled"), { level: "low" });
});

test("settings persist like the voice settings and survive a reload", () => {
  const storage = fakeStorage();
  assert.deepEqual(loadReasoningSettings(storage), { level: "default" });
  assert.deepEqual(saveReasoningSettings({ level: "high" }, storage), { level: "high" });
  assert.equal(JSON.parse(storage.getItem(REASONING_SETTINGS_KEY)).level, "high");
  assert.deepEqual(loadReasoningSettings(storage), { level: "high" });
  // A corrupt or unknown stored value falls back to the model default,
  // never to a level the server has not agreed to.
  storage.setItem(REASONING_SETTINGS_KEY, JSON.stringify({ level: "turbo" }));
  assert.deepEqual(loadReasoningSettings(storage), { level: "default" });
  storage.setItem(REASONING_SETTINGS_KEY, "not json");
  assert.deepEqual(loadReasoningSettings(storage), { level: "default" });
  assert.deepEqual(saveReasoningSettings({ level: "bogus" }, storage), { level: "default" });
});

test("endpoint mapping: default sends nothing, off disables thinking, steps set effort", () => {
  // "default" omitting every field IS the behaviour: the model's own
  // default stands until the user picks a level.
  assert.deepEqual(endpointReasoningParams("default"), {});
  assert.deepEqual(endpointReasoningParams("off"),
    { chat_template_kwargs: { enable_thinking: false } });
  for (const level of ["low", "medium", "high"]) {
    assert.deepEqual(endpointReasoningParams(level), {
      chat_template_kwargs: { enable_thinking: true },
      reasoning_effort: level,
    });
  }
  // Unknown input is normalised to default, never passed through.
  assert.deepEqual(endpointReasoningParams("turbo"), {});
});

test("bundled mapping: enable_thinking plus the budget field b12521 parses", () => {
  // APP-REASONING-1-FIX: the pinned llama.cpp server (b12521) reads
  // reasoning_budget_tokens (alt: thinking_budget_tokens); the old
  // reasoning_budget key was silently ignored by the packaged server.
  assert.deepEqual(bundledReasoningParams("default"), {});
  assert.deepEqual(bundledReasoningParams("off"),
    { chat_template_kwargs: { enable_thinking: false }, reasoning_budget_tokens: 0 });
  for (const level of ["low", "medium", "high"]) {
    const params = bundledReasoningParams(level);
    assert.deepEqual(params, {
      chat_template_kwargs: { enable_thinking: true },
      reasoning_budget_tokens: BUNDLED_REASONING_BUDGETS[level],
    });
    assert.ok(!("reasoning_budget" in params), "the ignored field must not be sent");
  }
  // Budgets strictly increase with the level, and every budget keeps
  // the final-answer reserve inside the request's generation cap.
  assert.ok(BUNDLED_REASONING_BUDGETS.low < BUNDLED_REASONING_BUDGETS.medium);
  assert.ok(BUNDLED_REASONING_BUDGETS.medium < BUNDLED_REASONING_BUDGETS.high);
  for (const level of ["off", "low", "medium", "high"]) {
    assert.ok(
      BUNDLED_REASONING_BUDGETS[level] + ANSWER_RESERVE_TOKENS <= MAX_OUTPUT_TOKENS,
      `${level} budget must leave the answer reserve within the generation cap`);
  }
  assert.deepEqual(reasoningParams("low", "bundled"), bundledReasoningParams("low"));
  assert.deepEqual(reasoningParams("low", "endpoint"), endpointReasoningParams("low"));
});

test("the bridge carries the level to the native layer and refuses unknown levels", () => {
  const messages = [{ role: "user", content: "Plan the migration." }];
  assert.equal(validateRequest("athena", messages).reasoning, "default");
  assert.equal(validateRequest("athena", messages, "high").reasoning, "high");
  assert.equal(validateRequest("aegis", messages, "off").reasoning, "off");
  assert.throws(() => validateRequest("athena", messages, "turbo"), /reasoning level/i);
});
