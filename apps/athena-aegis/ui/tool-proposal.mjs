/**
 * Chat tool-proposal confirmation layer for the native app
 * (HARNESS-GAP-TOOLS-5, UI slice).
 *
 * ui/tool-layer.mjs DECIDES whether a proposed tool call may
 * proceed; ui/tool-run.mjs re-gates at execution time and stages
 * the native command. Between them sits the human: when the gate's
 * decision is "ask", someone must confirm THIS call — the one that
 * was actually shown — before anything may run. This module is
 * that step's logic, kept pure like ui/chat-progress.mjs so the
 * chat UI renders from it and tests pin it without a DOM.
 *
 * A proposal captures the call as presented: the tool, its label,
 * the rendered action string the gate scanned, the gate's decision
 * and reasons, and a fingerprint of the exact call. Confirming a
 * proposal confirms only the call whose fingerprint matches; if
 * the caller substitutes a different call (another path, another
 * command, different file content) under a confirmed proposal, the
 * fingerprint differs and the confirmation does not carry. This is
 * a UI-integrity binding, not the security boundary — the boundary
 * is planToolCall re-running the gate at execution time against
 * the permissions as they stand then, so a confirmation obtained
 * here can never revive a call the gate now denies.
 *
 * The native Rust runners exist in src-tauri (HARNESS-GAP-TOOLS-6);
 * rendering this proposal in chat, with the FULL write content
 * shown before confirmation, is the remaining UI slice. Nothing
 * in this module executes anything itself.
 */

import { TOOLS, describeToolCall, gateToolCall, isDeclaredTool, isToolArgs } from "./tool-layer.mjs";

/**
 * Deterministic fingerprint of the exact call as shown: the tool,
 * the rendered action string, and — for file-write — the content,
 * since swapping the content under the same path is a different
 * call wearing the confirmed one's clothes. djb2 hex; collision
 * resistance is not the property needed here (see header).
 */
export function callFingerprint(toolId, args = {}) {
  // Non-object args (null from model output) must not throw here; the
  // gate denies them, so their fingerprint only needs to be stable.
  const parts = isToolArgs(args)
    ? [String(toolId), describeToolCall(toolId, args)]
    : [String(toolId), `invalid-args:${JSON.stringify(args) ?? String(args)}`];
  if (toolId === "file-write") parts.push(String(args?.content ?? ""));
  // PC-WORK-1: the ticket names the exact plan the card showed.
  if (toolId === "file-move" || toolId === "app-open") parts.push(String(args?.ticket ?? ""));
  let hash = 5381;
  const text = parts.join("\n");
  for (let i = 0; i < text.length; i += 1) {
    hash = ((hash << 5) + hash + text.charCodeAt(i)) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/**
 * Build the proposal the chat UI renders for one proposed call.
 * Status starts as "pending" when the gate asks, "allowed" when
 * the gate allows outright (no confirmation to obtain), and
 * "denied" when the gate refuses — a denied proposal can never be
 * confirmed into a run.
 */
export function createToolProposal(toolId, args = {}, permissions) {
  const verdict = gateToolCall(toolId, args, permissions);
  const status =
    verdict.decision === "ask" ? "pending"
    : verdict.decision === "allow" ? "allowed"
    : "denied";
  return Object.freeze({
    toolId,
    label: isDeclaredTool(toolId) ? TOOLS[toolId].label : "Unknown tool",
    action: isToolArgs(args) ? describeToolCall(toolId, args) : "",
    decision: verdict.decision,
    reasons: Object.freeze([...verdict.reasons]),
    fingerprint: callFingerprint(toolId, args),
    status,
    confirmError: "",
  });
}

/**
 * Record the user's confirmation of a pending proposal. The
 * caller passes the call it is about to run; unless that call is
 * the one the proposal showed (same fingerprint), the proposal
 * stays pending and names why — the user must see and confirm the
 * call that will actually run. Confirming a proposal that is not
 * pending (denied, allowed, already confirmed, cancelled) is
 * refused the same way, never silently upgraded.
 */
export function confirmToolProposal(proposal, toolId, args = {}) {
  if (!proposal || proposal.status !== "pending") {
    return Object.freeze({
      ...proposal,
      confirmError: "only a pending proposal can be confirmed",
    });
  }
  if (callFingerprint(toolId, args) !== proposal.fingerprint || toolId !== proposal.toolId) {
    return Object.freeze({
      ...proposal,
      confirmError: "the call changed after it was shown — review the proposal as rendered",
    });
  }
  return Object.freeze({ ...proposal, status: "confirmed", confirmError: "" });
}

/** Cancel a proposal. Terminal: a cancelled proposal authorises nothing. */
export function cancelToolProposal(proposal) {
  return Object.freeze({ ...proposal, status: "cancelled", confirmError: "" });
}

/**
 * Whether this proposal currently authorises running the given
 * call: an allowed proposal, or a confirmed one, whose fingerprint
 * matches the call about to run. Denied, pending, and cancelled
 * proposals authorise nothing.
 */
export function proposalAuthorizes(proposal, toolId, args = {}) {
  if (!proposal) return false;
  if (proposal.status !== "allowed" && proposal.status !== "confirmed") return false;
  return toolId === proposal.toolId && callFingerprint(toolId, args) === proposal.fingerprint;
}

/**
 * The options object to hand planToolCall / executeToolCall for a
 * run under this proposal: confirmed:true only when the proposal
 * is confirmed for exactly this call. An allowed proposal needs no
 * confirmation (the runner re-gates anyway); anything else runs
 * unconfirmed, so an "ask" decision stages nothing.
 */
export function proposalRunOptions(proposal, toolId, args = {}) {
  const confirmed =
    proposal?.status === "confirmed" && proposalAuthorizes(proposal, toolId, args);
  return Object.freeze({ confirmed });
}
