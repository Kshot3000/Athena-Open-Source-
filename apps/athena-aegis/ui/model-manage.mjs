/**
 * Model-management execution for the native app (HARNESS-GAP-MODELS-3).
 *
 * ui/model-catalog.mjs DECIDES which management actions are
 * admissible for a registry row; this module EXECUTES — and the
 * bridge between the two is a fresh decision, never a cached one.
 * planModelAction re-runs catalogView at execution time against the
 * registry as it stands NOW, so a button rendered from a stale row
 * (registry updated, active model changed since render) cannot turn
 * a decision that no longer holds into a side effect. The same
 * re-check discipline ui/tool-layer.mjs demands of tool runners.
 *
 * What execution honestly means in this app today:
 *
 *   select — the native runtime loads exactly ONE model: the bundled
 *            GGUF the release manifest pins (customer builds) or the
 *            registry default's loopback endpoint (the test rig). The
 *            native status object always names that model, so the
 *            loadable entry is the one activeModelIdFor resolves
 *            from the status name. Selecting it maps to the existing
 *            native start_qwen command. Selecting any OTHER entry —
 *            even one the catalog calls admissible (verified, scored,
 *            right tier) — is refused here: its files are not bundled
 *            in this installation, and models ship with product
 *            updates per docs/MODEL_POLICY.md. No URL is invented and
 *            nothing is fetched.
 *   unload — maps to the existing native stop_qwen command, which
 *            also cancels any in-flight generation. Admissible only
 *            for the active model (the catalog's rule, re-checked).
 *   download — the catalog allows it only when a registry entry
 *            carries its own download source; the shipped registry
 *            carries none, and the app has no native download command
 *            by design (a model is a product update, not an in-app
 *            fetch). Refused with that reason even if a future entry
 *            carries a source, until a native runner exists.
 *   promote — never executed. The catalog already refuses it on
 *            every row (promotion stays eval-gated per MODEL_POLICY);
 *            there is deliberately no code path here that could.
 *
 * No new native commands were needed: start_qwen/stop_qwen already
 * are the native switch/unload runners, with the bundled artifact's
 * SHA verification on the start path. This module is the missing
 * bridge invoke wiring behind the catalog decisions.
 */

import { activeModelIdFor, catalogView, isChoice } from "./model-catalog.mjs";

export const MODEL_ACTIONS = Object.freeze(["select", "unload", "download", "promote"]);

function refusal(action, targetId, reason) {
  return Object.freeze({ ok: false, executed: false, action, targetId, reason });
}

/**
 * Decide AND stage one model action against the registry as it
 * stands at call time. Returns a frozen plan: {ok:false, reason} for
 * a refusal, or {ok:true, command, args} naming the native command
 * an executor may invoke. Throws only when the registry itself is
 * unreadable (catalogView's contract) — a malformed catalogue is a
 * build error, not a user-facing refusal.
 */
export function planModelAction(registry, {
  platform = "windows",
  statusModelName = null,
  activeModelId = null,
  action,
  targetId,
} = {}) {
  if (!MODEL_ACTIONS.includes(action)) {
    return refusal(action, targetId, "unknown model action");
  }
  const rows = catalogView(registry, { platform, activeModelId, statusModelName });
  const row = rows.find((candidate) => candidate.id === targetId);
  if (!row) {
    return refusal(action, targetId, "model is not in the registry catalogue");
  }
  const decision = row.actions[action];
  if (!decision.allowed) {
    return refusal(action, targetId, decision.reason);
  }
  if (action === "unload") {
    return Object.freeze({
      ok: true, executed: false, action, targetId, command: "stop_qwen", args: Object.freeze({}),
    });
  }
  if (action === "select" && isChoice(registry, targetId, platform)) {
    // APP-PC-MODELS-1: the PC runtime can switch among the PC
    // models itself (pc_select_model stops the running one, remembers
    // the choice and starts the new one when its file is on this PC).
    // MODEL-CHOICE-1: the standard phone app does the same with its two.
    return Object.freeze({
      ok: true, executed: false, action, targetId,
      command: "pc_select_model", args: Object.freeze({ modelId: targetId }),
    });
  }
  if (action === "select") {
    // The native runtime can load only the model its status names —
    // the bundled (or Dev-registry) model. Any other admissible row
    // is not on this device, and no download path exists to fetch it.
    const loadableId = activeModelIdFor(registry, statusModelName);
    if (loadableId === null || targetId !== loadableId) {
      return refusal(action, targetId,
        "not bundled in this installation — models ship with product updates");
    }
    return Object.freeze({
      ok: true, executed: false, action, targetId, command: "start_qwen", args: Object.freeze({}),
    });
  }
  if (action === "download") {
    return refusal(action, targetId,
      "downloads are not wired in the app — models ship with product updates");
  }
  // promote: catalogView never allows it, so this is unreachable
  // while the catalog stands — kept as a refusal, never a command.
  return refusal(action, targetId, decision.reason);
}

/**
 * Execute one model action through an injected native invoke
 * (model-bridge passes its Tauri nativeCall; tests pass a fake).
 * A refusal is returned WITHOUT invoking anything. An executed plan
 * carries the native result back for the caller to validate.
 */
export async function executeModelAction(nativeInvoke, registry, options) {
  const plan = planModelAction(registry, options);
  if (!plan.ok) return plan;
  const result = await nativeInvoke(plan.command, plan.args);
  return Object.freeze({ ...plan, executed: true, result });
}
