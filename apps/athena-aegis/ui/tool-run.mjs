/**
 * Tool execution runner for the native app (HARNESS-GAP-TOOLS-4).
 *
 * ui/tool-layer.mjs DECIDES whether a proposed tool call may proceed;
 * this module is the only path from a decision to a side effect, and
 * it never trusts a decision made earlier. planToolCall re-runs
 * gateToolCall at execution time against the permissions as they
 * stand NOW, so a button rendered from a stale decision (settings
 * tightened since render, a different call substituted) cannot turn
 * a decision that no longer holds into an execution. This is the
 * same re-check discipline ui/model-manage.mjs applies to model
 * actions.
 *
 * What a staged plan names: the native command contract for the
 * future Rust runners — tool_file_read / tool_file_write /
 * tool_shell / tool_web_fetch, one per declared tool, invoked with
 * exactly the gated arguments. Those commands now exist in
 * src-tauri (HARNESS-GAP-TOOLS-6, src/tool_runner.rs): read reuses
 * the owner-shared read-only runner, write creates new text files
 * only inside a separately picked writable folder, fetch is
 * public HTTPS only, and shell refuses always. Chat calls
 * executeToolCall after per-call approval (HARNESS-GAP-TOOLS-11),
 * with full-content write approval. Nothing in this module
 * executes anything itself.
 *
 * Argument discipline: the gate scans a rendered action string, so
 * a call whose required argument is missing renders as an empty
 * action and can pass the gate vacuously (a file-read of ""). The
 * runner refuses those: every tool has exactly one required
 * non-empty string argument, and only that argument is staged —
 * extra caller-supplied fields never reach the native side.
 */

import { gateToolCall, isDeclaredTool } from "./tool-layer.mjs";

export const TOOL_COMMANDS = Object.freeze({
  "file-read": "tool_file_read",
  "file-write": "tool_file_write",
  shell: "tool_shell",
  "web-fetch": "tool_web_fetch",
  weather: "tool_get_weather",
  // PC-WORK-1: runs one plan the native side already holds.
  "file-move": "pc_move",
  "app-open": "pc_open",
});

const REQUIRED_ARG = Object.freeze({
  "file-read": "path",
  "file-write": "path",
  shell: "command",
  "web-fetch": "url",
  weather: "place",
  "file-move": "ticket",
  "app-open": "ticket",
});

/** Optional arguments a staged call may also carry, per tool. */
const OPTIONAL_ARGS = Object.freeze({
  "file-read": Object.freeze([]),
  "file-write": Object.freeze(["content"]),
  shell: Object.freeze([]),
  "web-fetch": Object.freeze([]),
  weather: Object.freeze(["latitude", "longitude"]),
  "file-move": Object.freeze([]),
  "app-open": Object.freeze([]),
});

/** Optional arguments that are numbers, not text (weather coordinates). */
const NUMERIC_ARGS = new Set(["latitude", "longitude"]);

function refusal(toolId, reasons) {
  return Object.freeze({
    ok: false, executed: false, toolId, reasons: Object.freeze([...reasons]),
  });
}

/**
 * Re-gate one proposed call at execution time and stage it.
 * Returns a frozen plan: {ok:false, reasons} for a refusal, or
 * {ok:true, command, args} naming the native command an executor
 * may invoke. An "ask" decision stages nothing until the caller
 * passes confirmed:true — the confirmation the UI obtained for
 * THIS call, re-checked against the gate's fresh verdict.
 */
export function planToolCall(toolId, args = {}, { permissions, confirmed = false } = {}) {
  // Own-property check before any table lookup (GROK-TOOL-ID-1): an
  // inherited name ("constructor", "__proto__") must refuse here, not
  // index REQUIRED_ARG / OPTIONAL_ARGS and throw.
  if (!isDeclaredTool(toolId)) {
    return refusal(toolId, [`unknown tool: ${String(toolId)}`]);
  }
  const verdict = gateToolCall(toolId, args, permissions);
  if (verdict.decision === "deny") {
    return refusal(toolId, verdict.reasons);
  }
  if (verdict.decision === "ask" && confirmed !== true) {
    return refusal(toolId, [...verdict.reasons, "confirmation required before execution"]);
  }
  const required = REQUIRED_ARG[toolId];
  const value = args?.[required];
  if (typeof value !== "string" || value.trim() === "") {
    return refusal(toolId, [`${toolId} requires a non-empty ${required}`]);
  }
  const staged = { [required]: value };
  for (const key of OPTIONAL_ARGS[toolId]) {
    if (!Object.hasOwn(args, key) || args[key] === undefined) continue;
    if (NUMERIC_ARGS.has(key) ? !Number.isFinite(args[key]) : typeof args[key] !== "string") {
      // Dropping it would stage a write WITHOUT the content the user
      // confirmed (an empty/truncated file); refuse instead.
      return refusal(toolId, [`${toolId} ${key} must be ${NUMERIC_ARGS.has(key) ? "a number" : "a string"}`]);
    }
    staged[key] = args[key];
  }
  return Object.freeze({
    ok: true,
    executed: false,
    toolId,
    decision: verdict.decision,
    command: TOOL_COMMANDS[toolId],
    args: Object.freeze(staged),
  });
}

/**
 * Execute one proposed call through an injected native invoke
 * (a bridge passes its Tauri nativeCall; tests pass a fake).
 * A refusal is returned WITHOUT invoking anything; with no invoke
 * wired the staged plan is refused as not-yet-runnable, never
 * silently dropped and never faked as executed.
 */
export async function executeToolCall(nativeInvoke, toolId, args = {}, options = {}) {
  const plan = planToolCall(toolId, args, options);
  if (!plan.ok) return plan;
  if (typeof nativeInvoke !== "function") {
    return refusal(toolId, ["no native tool runner is wired in this build"]);
  }
  let result;
  try {
    result = await nativeInvoke(plan.command, plan.args);
  } catch (error) {
    // A rejected native call is a clear, frozen failure, not an
    // unhandled rejection in the chat UI. invoked:true says the runner
    // WAS called, so a partial side effect cannot be ruled out.
    const message = error instanceof Error ? error.message : String(error ?? "unknown error");
    return Object.freeze({
      ok: false,
      executed: false,
      invoked: true,
      toolId,
      command: plan.command,
      reasons: Object.freeze([`native runner ${plan.command} failed: ${message || "unknown error"}`]),
    });
  }
  return Object.freeze({ ...plan, executed: true, result });
}
