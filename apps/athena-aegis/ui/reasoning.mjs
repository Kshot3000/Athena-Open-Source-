// Qwen reasoning level for PC-app user chat (APP-REASONING-1).
//
// Kyle (2026-11-21): "she will also need a way to set qwens reasoning
// level like in lm or hermes". This module owns the level, its
// persistence (localStorage, like the voice settings in voice.mjs),
// and the level -> request-parameter mapping for BOTH serving paths:
//
// - endpoint mode: an OpenAI/LM Studio-compatible chat-completions
//   endpoint serving Qwen3 — thinking is toggled through
//   chat_template_kwargs.enable_thinking and budgeted through
//   reasoning_effort (low / medium / high).
// - bundled runtime mode: the app's bundled llama.cpp server — the
//   same enable_thinking template switch, budgeted through the
//   server's reasoning_budget_tokens cap (the field the pinned
//   b12521 server actually parses; plain "reasoning_budget" is
//   ignored by it — APP-REASONING-1-FIX, per Sol's verification in
//   council/reviews/verify_app_reasoning.md). The native Rust layer
//   (src-tauri/src/lib.rs, reasoning_controls) mirrors the bundled
//   column of this table exactly; the node tests pin this side and
//   the Rust unit tests pin that side, including the serialized
//   request body.
//
// Scope discipline:
// - "default" sends NO reasoning fields at all: the model's own
//   default stands until the user picks a level.
// - First-run default (PHONE-REASONING-DEFAULT-1, Kyle 2026-12-08;
//   revised by PHONE-REASONING-LOW-1, Kyle 2026-12-09): on the
//   bundled runtime — the phone build and customer PC installs — a
//   fresh install starts at "low", the lowest thinking level (a
//   128-token thinking budget). Kyle's 2026-12-08 rule started it
//   at "off" because Qwen3.5's own default is thinking ON and his
//   Fold7 test of the 9114b13 package crawled while she thought
//   first; his 2026-12-09 order for the 2B phone build sets
//   thinking to the lowest instead of off. The endpoint/rig path
//   keeps "default". A level the user picks is persisted and
//   always wins over the first-run default.
// - This control is for user chat only. It is not read by any eval
//   or routing path, and the phone routing path keeps thinking OFF
//   per the PHONE-1 design rule — nothing here changes that.
// - Reasoning happens inside the model call. Aegis gating is
//   unchanged: only post-gate text is rendered or spoken.

import { deviceStorage } from "./device-storage.mjs";

export const REASONING_SETTINGS_KEY = "athena.reasoning.settings.v1";
// PHONE-SPEED-1 one-time migration marker (see loadReasoningSettings).
export const PHONE_SPEED_MIGRATION_KEY = "athena.reasoning.phone-speed.v1";
export const REASONING_LEVELS = Object.freeze(["default", "off", "low", "medium", "high"]);
export const REASONING_LABELS = Object.freeze({
  default: "Model default",
  off: "Off",
  low: "Low",
  medium: "Medium",
  high: "High",
});

// Thinking-token budgets for the bundled llama.cpp server, per level.
// "off" is a hard zero. The request caps total generation at
// MAX_OUTPUT_TOKENS (768, mirrored in lib.rs) and the thinking budget
// is spent out of that same generation allowance, so every budget
// keeps at least ANSWER_RESERVE_TOKENS (256) for the final answer:
// budget + reserve <= max output, on every level. (The pre-fix
// 2048/8192 presets could never be honoured inside a 768-token
// generation cap — APP-REASONING-1-FIX.)
export const MAX_OUTPUT_TOKENS = 768;
export const ANSWER_RESERVE_TOKENS = 256;
export const BUNDLED_REASONING_BUDGETS = Object.freeze({
  off: 0,
  low: 128,
  medium: 256,
  high: 512,
});

export function normalizeReasoningLevel(level) {
  return REASONING_LEVELS.includes(level) ? level : "default";
}

export function isReasoningLevel(level) {
  return REASONING_LEVELS.includes(level);
}

function defaultStorage() {
  return deviceStorage() ?? undefined;
}

export function defaultReasoningSettings() {
  return { level: "default" };
}

// The level a fresh install starts from, per serving path. Bundled
// (phone + customer installs) starts at Low per PHONE-REASONING-LOW-1
// (Kyle, 2026-12-09: the phone runs the 2B model with reasoning
// thinking set to the lowest — a 128-token thinking cap, not a hard
// zero and not the model's own thinking-on default); the
// endpoint/rig path keeps the model default.
export function firstRunReasoningSettings(path) {
  // PHONE-SPEED-1 (Kyle, 2026-12-12: the 0.8B phone build was far
  // too slow): the phone starts with thinking OFF. The invisible
  // 128-token low trace was pure latency on a 0.8B. Customer PC
  // installs ("bundled") keep low; the rig keeps the model default.
  if (path === "phone") return { level: "off" };
  return { level: path === "bundled" ? "low" : "default" };
}

export function loadReasoningSettings(storage = defaultStorage(), path = "endpoint") {
  try {
    // PHONE-SPEED-1: a stored phone "low" is indistinguishable from
    // the old first-run default nobody chose, so the phone migrates
    // to off exactly once and says so in the marker. Any level the
    // owner picks after this is persisted and always wins.
    if (path === "phone" && storage && !storage.getItem(PHONE_SPEED_MIGRATION_KEY)) {
      storage.setItem(PHONE_SPEED_MIGRATION_KEY, "thinking-off-2026-12-12");
      return saveReasoningSettings({ level: "off" }, storage);
    }
    const raw = storage?.getItem(REASONING_SETTINGS_KEY);
    if (!raw) return firstRunReasoningSettings(path);
    const parsed = JSON.parse(raw);
    return { level: normalizeReasoningLevel(parsed?.level) };
  } catch {
    return firstRunReasoningSettings(path);
  }
}

export function saveReasoningSettings(settings, storage = defaultStorage()) {
  const clean = { level: normalizeReasoningLevel(settings?.level) };
  try { storage?.setItem(REASONING_SETTINGS_KEY, JSON.stringify(clean)); } catch { /* storage unavailable */ }
  return clean;
}

/** JUST-TALK-1: true once the owner chose a level by hand; the starting level is not a choice. */
export function reasoningPicked(storage = defaultStorage()) {
  try { return Boolean(storage?.getItem(REASONING_SETTINGS_KEY)); } catch { return false; }
}
/** "Think normally" leads back to the starting level, which nobody chose. */
export function forgetReasoningPick(storage = defaultStorage()) {
  try { storage?.removeItem(REASONING_SETTINGS_KEY); } catch { /* storage unavailable */ }
}

// Endpoint mode (LM Studio-compatible / OpenAI-style request body).
// Returns a fresh object to merge into the request; "default" is an
// empty object on purpose — omitting the fields IS the behaviour.
export function endpointReasoningParams(level) {
  const clean = normalizeReasoningLevel(level);
  if (clean === "default") return {};
  if (clean === "off") return { chat_template_kwargs: { enable_thinking: false } };
  return {
    chat_template_kwargs: { enable_thinking: true },
    reasoning_effort: clean,
  };
}

// Bundled runtime mode (the app's llama.cpp server request body).
// Mirrored by reasoning_fields in src-tauri/src/lib.rs.
export function bundledReasoningParams(level) {
  const clean = normalizeReasoningLevel(level);
  if (clean === "default") return {};
  return {
    chat_template_kwargs: { enable_thinking: clean !== "off" },
    reasoning_budget_tokens: BUNDLED_REASONING_BUDGETS[clean],
  };
}

export function reasoningParams(level, path) {
  return path === "bundled" ? bundledReasoningParams(level) : endpointReasoningParams(level);
}
