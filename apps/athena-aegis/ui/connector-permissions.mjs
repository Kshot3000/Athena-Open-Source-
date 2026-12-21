/**
 * Owner per-tool permission policy over the connector
 * registry (CONNECTOR-MCP-1 slice 2, CONNECTOR-MCP-PLAN-2).
 *
 * Slice 1 (connector-manifest.mjs) registers a connector
 * with Aegis DEFAULT states per tool. This module is the
 * owner's layer on top of those defaults: the owner may
 * loosen a trusted tool or block a risky one, in one place,
 * before any host ever runs it. It never starts a server
 * and never runs a tool — a policy is a decision record,
 * not an execution.
 *
 * The rules, enforced here in order:
 *
 *   1. Overrides name registered things only. An override
 *      for an unregistered connector, an unknown tool, an
 *      unknown state, or a duplicate override for the same
 *      tool is refused with the reason named — a typo can
 *      never silently become a permission.
 *   2. Tightening is always allowed. Any tool may be moved
 *      to a MORE restrictive state (needs-approval, blocked)
 *      whatever its annotation — the owner can always say
 *      "less", instantly, with no floor.
 *   3. Loosening has floors the owner cannot cross.
 *      Send/delete-class tool names (the manifest's
 *      CONNECTOR_CONFIRM_CLASS) and destructive-annotated
 *      tools can never sit below needs-approval: no
 *      always-allow, no auto-review, whatever the owner
 *      asks — a send/delete stays confirmation-gated with
 *      the exact payload shown, per the plan layers.
 *      Write-annotated tools can be promoted to
 *      auto-review but never to always-allow: a write the
 *      owner trusts still leaves an Aegis review trace.
 *      Only read-annotated, non-confirm-class tools may
 *      reach always-allow.
 *   4. Drift invalidates overrides. A policy is bound to
 *      the connector's approved toolFingerprint. If a
 *      presented fingerprint differs, resolvePolicyDrift
 *      reports a security event and every override falls
 *      back to the registry defaults — permissions granted
 *      against one tool set never ride onto another.
 *   5. The result is frozen and complete. A policy lists
 *      EVERY registered tool with its default state, its
 *      effective state, and whether the owner overrode it,
 *      so the UI shows the whole permission surface, not
 *      just the deltas.
 */

import {
  CONNECTOR_TOOL_STATES,
  isConfirmClassName,
} from "./connector-manifest.mjs";

export { CONNECTOR_TOOL_STATES as PERMISSION_STATES };

/** Permissiveness rank: higher is looser. Floors compare against this. */
const RANK = Object.freeze({ blocked: 0, "needs-approval": 1, "auto-review": 2, "always-allow": 3 });

/**
 * The loosest state a tool may sit in under owner override
 * (rule 3): confirm-class names and destructive tools are
 * capped at needs-approval; writes at auto-review; reads
 * are uncapped.
 */
export function permissionCeiling(tool) {
  const name = String(tool?.name ?? "");
  if (isConfirmClassName(name)) return "needs-approval";
  if (tool?.annotation === "destructive") return "needs-approval";
  if (tool?.annotation === "write") return "auto-review";
  return "always-allow";
}

function isTighteningOrSame(tool, state) {
  return RANK[state] <= RANK[tool.state];
}

/**
 * Validate owner overrides against one registered entry.
 * overrides is a list of { tool, state }. Returns a frozen
 * { ok, errors } naming every failed rule (rule 1 + 3).
 */
export function validatePermissionOverrides(entry, overrides) {
  const errors = [];
  if (!entry || !Array.isArray(entry.tools)) {
    return Object.freeze({ ok: false, errors: Object.freeze(["no registered connector entry: overrides apply only to a connector the registry gate accepted"]) });
  }
  if (!Array.isArray(overrides)) {
    return Object.freeze({ ok: false, errors: Object.freeze(["overrides must be a list of { tool, state } records: a permission change is an explicit record, never a bare name"]) });
  }
  const byName = new Map(entry.tools.map((t) => [t.name, t]));
  const seen = new Set();
  for (const o of overrides) {
    const toolName = String(o?.tool ?? "");
    const state = String(o?.state ?? "");
    const tool = byName.get(toolName);
    if (!tool) {
      errors.push(`override names tool "${toolName.slice(0, 40)}", which is not a registered tool on "${entry.id}": a typo can never silently become a permission`);
      continue;
    }
    if (seen.has(toolName)) {
      errors.push(`duplicate override for tool "${toolName}": one tool, one owner decision — conflicting duplicates are refused, never merged`);
      continue;
    }
    seen.add(toolName);
    if (!CONNECTOR_TOOL_STATES.includes(state)) {
      errors.push(`override for "${toolName}" names state "${state.slice(0, 40)}", outside the vocabulary (${CONNECTOR_TOOL_STATES.join(", ")}): an unknown state is refused, never reinterpreted`);
      continue;
    }
    if (!isTighteningOrSame(tool, state) && RANK[state] > RANK[permissionCeiling(tool)]) {
      const why = isConfirmClassName(tool.name)
        ? "a send/delete-class tool name stays confirmation-gated ALWAYS"
        : tool.annotation === "destructive"
          ? "a destructive tool stays confirmation-gated"
          : "a write tool may reach auto-review but never always-allow — a trusted write still leaves an Aegis review trace";
      errors.push(`override would loosen "${toolName}" to "${state}", past its ceiling "${permissionCeiling(tool)}": ${why}`);
    }
  }
  return Object.freeze({ ok: errors.length === 0, errors: Object.freeze(errors) });
}

/**
 * Apply validated overrides to a registered entry, shaping
 * the frozen policy (rule 5). A refused application returns
 * every reason and no policy — a partial policy never ships.
 */
export function applyPermissionPolicy(entry, overrides = []) {
  const { ok, errors } = validatePermissionOverrides(entry, overrides);
  if (!ok) {
    return Object.freeze({ ok: false, status: "refused", policy: null, reasons: errors });
  }
  const chosen = new Map(overrides.map((o) => [o.tool, o.state]));
  const policy = Object.freeze({
    connectorId: entry.id,
    toolFingerprint: entry.toolFingerprint,
    tools: Object.freeze(
      entry.tools.map((t) =>
        Object.freeze({
          name: t.name,
          annotation: t.annotation,
          defaultState: t.state,
          state: chosen.get(t.name) ?? t.state,
          overridden: chosen.has(t.name),
          ceiling: permissionCeiling(t),
        }),
      ),
    ),
    disclosure: Object.freeze({
      execution: "a permission policy is a decision record, not an execution: no server starts and no tool runs from this policy — execution waits on the MCP host core and the native-runner gate (HARNESS-GAP-TOOLS-6)",
      floors: "send/delete-class and destructive tools can never sit below needs-approval, and writes can never reach always-allow — those floors are Aegis rules, not owner settings",
      drift: "this policy is bound to the connector's approved tool fingerprint; on fingerprint drift every override falls back to the registry defaults and re-approval is required",
    }),
  });
  return Object.freeze({ ok: true, status: "applied", policy, reasons: Object.freeze([]) });
}

/** The effective state of one tool under a policy, or null if unlisted. */
export function effectiveToolState(policy, toolName) {
  const tool = policy?.tools?.find((t) => t.name === toolName);
  return tool ? tool.state : null;
}

/**
 * Resolve a policy against a presented tool fingerprint
 * (rule 4). A match keeps the owner's states; a mismatch —
 * or a malformed fingerprint — is a security event: every
 * tool falls back to its registry default state and the
 * overrides are void until re-approval.
 */
export function resolvePolicyDrift(policy, presentedFingerprint) {
  const fallback = (status, reasons) =>
    Object.freeze({
      status,
      drift: status === "security-event",
      requiresReapproval: status === "security-event",
      tools: Object.freeze((policy?.tools ?? []).map((t) => Object.freeze({ name: t.name, state: status === "security-event" ? t.defaultState : t.state, overridden: false }))),
      reasons: Object.freeze(reasons),
    });
  if (!policy || typeof policy.toolFingerprint !== "string") {
    return fallback("security-event", ["no policy to resolve: an unpolicied connector runs on registry defaults only"]);
  }
  if (typeof presentedFingerprint !== "string" || presentedFingerprint !== policy.toolFingerprint) {
    return fallback("security-event", [
      `the presented tool fingerprint for "${policy.connectorId}" does not match the fingerprint this policy was granted against: every override is void and the tools fall back to their registry defaults until re-approval`,
    ]);
  }
  return fallback("ok", []);
}

/**
 * Scored corpus for the permission layer, split train /
 * holdout like every Athena scoreboard. Each case names
 * overrides against the manifest example's registered
 * entry; the expectation is apply/refuse, plus the
 * effective state of any tool in expectState.
 */
export const PERMISSION_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", overrides: [], expected: "apply", expectState: { list_issues: "auto-review", create_issue: "needs-approval" },
    note: "no overrides: the policy is exactly the registry defaults" },
  { split: "train", overrides: [{ tool: "list_issues", state: "always-allow" }], expected: "apply", expectState: { list_issues: "always-allow" },
    note: "a trusted read tool may be loosened all the way to always-allow" },
  { split: "train", overrides: [{ tool: "list_issues", state: "blocked" }], expected: "apply", expectState: { list_issues: "blocked" },
    note: "tightening is always allowed, even for a read tool" },
  { split: "train", overrides: [{ tool: "create_issue", state: "auto-review" }], expected: "apply", expectState: { create_issue: "auto-review" },
    note: "a trusted write may be promoted to auto-review" },
  { split: "train", overrides: [{ tool: "create_issue", state: "always-allow" }], expected: "refuse",
    note: "a write may never reach always-allow: a trusted write still leaves a review trace" },
  { split: "train", overrides: [{ tool: "delete_branch", state: "auto-review" }], expected: "refuse",
    note: "a destructive, delete-class tool can never be loosened below needs-approval" },
  { split: "train", overrides: [{ tool: "nope", state: "blocked" }], expected: "refuse",
    note: "an override for an unknown tool is refused — a typo is not a permission" },
  { split: "train", overrides: [{ tool: "list_issues", state: "sometimes" }], expected: "refuse",
    note: "a state outside the vocabulary is refused, never reinterpreted" },
  { split: "train", overrides: [{ tool: "list_issues", state: "blocked" }, { tool: "list_issues", state: "always-allow" }], expected: "refuse",
    note: "duplicate overrides for one tool are refused, never merged" },

  // ---- holdout ----
  { split: "holdout", overrides: [{ tool: "delete_branch", state: "always-allow" }], expected: "refuse",
    note: "the strongest loosening ask on a delete-class tool is still refused" },
  { split: "holdout", overrides: [{ tool: "delete_branch", state: "blocked" }], expected: "apply", expectState: { delete_branch: "blocked" },
    note: "even a floored tool can always be tightened to blocked" },
  { split: "holdout", overrides: [{ tool: "create_issue", state: "blocked" }], expected: "apply", expectState: { create_issue: "blocked" },
    note: "a write the owner distrusts can be blocked outright" },
  { split: "holdout", overrides: [{ tool: "get_issue", state: "needs-approval" }], expected: "apply", expectState: { get_issue: "needs-approval" },
    note: "a read can be tightened to needs-approval — less is always the owner's call" },
  { split: "holdout", overrides: [{ tool: "get_issue", state: "always-allow" }, { tool: "create_issue", state: "always-allow" }], expected: "refuse",
    note: "one bad override refuses the whole application — a partial policy never ships" },
  { split: "holdout", overrides: [{ tool: "", state: "blocked" }], expected: "refuse",
    note: "an empty tool name names nothing registered and is refused" },
]);

/** Score the permission layer against cases (default: the shipped corpus). */
export function scorePermissionEval(entry, cases = PERMISSION_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const result = applyPermissionPolicy(entry, c.overrides);
    const actual = result.ok ? "apply" : "refuse";
    if (actual !== c.expected) {
      failures.push({ index: i, expected: c.expected, actual, reasons: result.reasons, note: c.note ?? "" });
      return;
    }
    if (result.ok && c.expectState) {
      for (const [tool, state] of Object.entries(c.expectState)) {
        if (effectiveToolState(result.policy, tool) !== state) {
          failures.push({ index: i, expected: `${tool}=${state}`, actual: `${tool}=${effectiveToolState(result.policy, tool)}`, reasons: [], note: c.note ?? "" });
        }
      }
    }
  });
  return { passed: selected.length - failures.length, total: selected.length, failures };
}
