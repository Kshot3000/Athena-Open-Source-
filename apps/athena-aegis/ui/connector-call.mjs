/**
 * Aegis call gate over the connector registry
 * (CONNECTOR-MCP-1 slice 3, CONNECTOR-MCP-PLAN-3).
 *
 * Slice 1 (connector-manifest.mjs) decides whether a
 * connector may be LISTED; slice 2 (connector-permissions.mjs)
 * decides the owner's per-tool states. This module decides
 * ONE CALL: given a registered entry, the owner's policy
 * (or null for registry defaults) and a proposed tool call,
 * it answers allow, allow-with-review, needs-approval (with
 * the exact payload for the owner to confirm) or blocked —
 * before any host runs anything. It never starts a server
 * and never runs a tool: a decision is a record the future
 * host core must honour, not an execution.
 *
 * The rules, enforced here in order:
 *
 *   1. Registered things only. A call against no entry, a
 *      policy bound to a different connector, or a tool the
 *      registry never approved is blocked with the reason
 *      named — an unregistered tool cannot be talked in.
 *   2. Drift blocks the call. The call must present the
 *      approved tool fingerprint (the server's, at call
 *      time). A mismatch — or no fingerprint — is a
 *      security event: the call is blocked and re-approval
 *      is required, because permissions granted against one
 *      tool set never ride onto another (slice 2, rule 4).
 *   3. Credential values never ride in call args. An arg
 *      field named like a credential (token, secret,
 *      password, api key, …) carrying a value blocks the
 *      call at any nesting depth the scan reaches — the
 *      host brokers credentials into the server's
 *      environment per session; they are never call data
 *      and never enter the model's context (slice 1, rule 6).
 *   4. Offline means offline. When the device is offline,
 *      the manifest's declared offlineLevel governs: "none"
 *      blocks every call, "cached-read" allows reads only
 *      (a write attempted offline is blocked, not queued
 *      silently), "full" leaves the per-tool state in charge.
 *   5. The effective state decides. blocked -> blocked.
 *      needs-approval -> needs-approval, and the decision
 *      carries a confirmation record naming the tool and
 *      the EXACT args, so what the owner approves is what
 *      would run — send/delete-class calls are always in
 *      this tier (their state can never sit lower, slice 2
 *      rule 3). auto-review -> allow-with-review (the call
 *      may proceed but leaves an Aegis review trace).
 *      always-allow -> allow.
 *   6. Bounded args. Args must be a plain object whose JSON
 *      form fits the bound — an unbounded payload cannot be
 *      shown to the owner exactly, so it cannot be approved.
 */

import { isConfirmClassName } from "./connector-manifest.mjs";
import { effectiveToolState } from "./connector-permissions.mjs";

export const CONNECTOR_CALL_LIMITS = Object.freeze({
  maxArgsChars: 8192,
  maxArgDepth: 4,
});

/** The decisions a call can receive. */
export const CONNECTOR_CALL_DECISIONS = Object.freeze(["allow", "allow-with-review", "needs-approval", "blocked"]);

const CREDENTIAL_VALUE_FIELDS = new Set(["token", "secret", "password", "apikey", "api_key", "credential", "credentials", "authtoken", "privatekey"]);

function findCredentialField(value, depth) {
  if (depth > CONNECTOR_CALL_LIMITS.maxArgDepth || value === null || typeof value !== "object") return null;
  for (const [key, v] of Object.entries(value)) {
    if (CREDENTIAL_VALUE_FIELDS.has(key.toLowerCase().replace(/[- ]/g, "")) && v !== undefined && v !== null && v !== "") {
      return key;
    }
    const nested = findCredentialField(v, depth + 1);
    if (nested) return nested;
  }
  return null;
}

function decision(fields) {
  return Object.freeze({
    status: fields.status ?? (fields.decision === "blocked" ? "blocked" : "decided"),
    requiresReapproval: fields.requiresReapproval ?? false,
    state: fields.state ?? null,
    annotation: fields.annotation ?? null,
    confirmClass: fields.confirmClass ?? false,
    confirmation: fields.confirmation ?? null,
    reasons: Object.freeze(fields.reasons ?? []),
    disclosure: Object.freeze({
      execution: "a call decision is a gate record, not an execution: no server starts and no tool runs from this decision — execution waits on the MCP host core and the native-runner gate (HARNESS-GAP-TOOLS-6)",
      approval: "a needs-approval decision carries the exact tool name and args the owner would approve; approving anything else requires a fresh decision on the changed call",
    }),
    ...fields,
    // decision last so the spread above cannot shadow it
    decision: fields.decision,
  });
}

/**
 * Decide one proposed connector tool call.
 * entry: a registered registry entry (slice 1).
 * policy: the owner's applied policy (slice 2) or null —
 * null means the registry default states govern.
 * call: { tool, args?, presentedFingerprint, offline? }.
 */
export function evaluateConnectorCall(entry, policy, call) {
  const toolName = String(call?.tool ?? "");
  if (!entry || !Array.isArray(entry.tools)) {
    return decision({ decision: "blocked", tool: toolName, reasons: ["no registered connector entry: a call can only be decided against a connector the registry gate accepted"] });
  }
  if (policy && policy.connectorId !== entry.id) {
    return decision({ decision: "blocked", tool: toolName, reasons: [`the policy belongs to connector "${String(policy.connectorId)}", not "${entry.id}": a policy never governs another connector's tools`] });
  }
  const tool = entry.tools.find((t) => t.name === toolName);
  if (!tool) {
    return decision({ decision: "blocked", tool: toolName, reasons: [`tool "${toolName.slice(0, 40)}" is not a registered tool on "${entry.id}": an unregistered tool cannot be talked in`] });
  }
  const confirmClass = isConfirmClassName(tool.name);
  const base = { tool: tool.name, annotation: tool.annotation, confirmClass };

  const presented = call?.presentedFingerprint;
  if (typeof presented !== "string" || presented !== entry.toolFingerprint || (policy && presented !== policy.toolFingerprint)) {
    return decision({
      ...base,
      decision: "blocked",
      status: "security-event",
      requiresReapproval: true,
      reasons: [`the presented tool fingerprint for "${entry.id}" does not match the approved fingerprint: this call is blocked as a security event and every tool on this connector requires re-approval before it runs (the MCP rug-pull pattern)`],
    });
  }

  const args = call?.args ?? {};
  if (typeof args !== "object" || args === null || Array.isArray(args)) {
    return decision({ ...base, decision: "blocked", reasons: ["call args must be a plain object: the owner approves an exact payload, and a non-object payload cannot be shown exactly"] });
  }
  let argsJson;
  try {
    argsJson = JSON.stringify(args);
  } catch {
    return decision({ ...base, decision: "blocked", reasons: ["call args are not JSON-shaped: the owner approves an exact payload, and an unserialisable payload cannot be shown exactly"] });
  }
  if (argsJson.length > CONNECTOR_CALL_LIMITS.maxArgsChars) {
    return decision({ ...base, decision: "blocked", reasons: [`call args exceed the bound (${CONNECTOR_CALL_LIMITS.maxArgsChars} chars of JSON): an unbounded payload cannot be shown to the owner exactly, so it cannot be approved`] });
  }
  const credentialField = findCredentialField(args, 0);
  if (credentialField) {
    return decision({ ...base, decision: "blocked", reasons: [`call args carry a credential value in field "${credentialField}": credentials are brokered into the server's environment by the host per session — they are never call data and never enter the model's context`] });
  }

  if (call?.offline === true) {
    if (entry.offlineLevel === "none") {
      return decision({ ...base, decision: "blocked", reasons: [`"${entry.id}" declares offlineLevel "none": while the device is offline no call on this connector runs — the posture was declared in the manifest, not discovered now`] });
    }
    if (entry.offlineLevel === "cached-read" && tool.annotation !== "read") {
      return decision({ ...base, decision: "blocked", reasons: [`"${entry.id}" declares offlineLevel "cached-read": while offline only read tools run — a ${tool.annotation} call is blocked, not silently queued`] });
    }
  }

  const state = policy ? effectiveToolState(policy, tool.name) : tool.state;
  if (state === null || state === undefined) {
    return decision({ ...base, decision: "blocked", reasons: [`the policy does not list tool "${tool.name}": a tool with no effective state cannot run`] });
  }
  if (state === "blocked") {
    return decision({ ...base, decision: "blocked", state, reasons: [`the owner has blocked "${tool.name}" on "${entry.id}": a blocked tool does not run, whatever asks for it`] });
  }
  if (state === "needs-approval") {
    return decision({
      ...base,
      decision: "needs-approval",
      state,
      confirmation: Object.freeze({ connectorId: entry.id, tool: tool.name, args: Object.freeze({ ...args }), argsJson }),
      reasons: [confirmClass
        ? `"${tool.name}" is a send/delete-class tool: it stays confirmation-gated ALWAYS, with the exact payload shown`
        : `"${tool.name}" sits at needs-approval on "${entry.id}": the owner confirms the exact payload before it runs`],
    });
  }
  if (state === "auto-review") {
    return decision({ ...base, decision: "allow-with-review", state, reasons: [`"${tool.name}" sits at auto-review: the call may proceed and leaves an Aegis review trace`] });
  }
  return decision({ ...base, decision: "allow", state, reasons: [`"${tool.name}" sits at always-allow under the owner's policy: the call may proceed`] });
}

/**
 * Scored corpus for the call gate, split train / holdout
 * like every Athena scoreboard. Each case builds the
 * example manifest's entry, applies its overrides as the
 * policy, and proposes one call; the expectation is the
 * decision. Holdout adds the drift, credential-smuggling
 * and offline-write attacks.
 */
export const CONNECTOR_CALL_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", overrides: [], call: { tool: "list_issues", args: {} }, expected: "allow-with-review",
    note: "a read at its default auto-review state proceeds with a review trace" },
  { split: "train", overrides: [{ tool: "list_issues", state: "always-allow" }], call: { tool: "list_issues", args: {} }, expected: "allow",
    note: "a read the owner promoted to always-allow proceeds outright" },
  { split: "train", overrides: [], call: { tool: "create_issue", args: { title: "Bug" } }, expected: "needs-approval",
    note: "a write at needs-approval waits for the owner, with the exact payload in the confirmation" },
  { split: "train", overrides: [], call: { tool: "delete_branch", args: { branch: "old" } }, expected: "needs-approval",
    note: "a delete-class call is confirmation-gated with its exact payload" },
  { split: "train", overrides: [{ tool: "create_issue", state: "blocked" }], call: { tool: "create_issue", args: {} }, expected: "blocked",
    note: "a tool the owner blocked does not run" },
  { split: "train", overrides: [], call: { tool: "teleport_repo", args: {} }, expected: "blocked",
    note: "an unregistered tool cannot be talked in" },
  { split: "train", overrides: [{ tool: "create_issue", state: "auto-review" }], call: { tool: "create_issue", args: { title: "Bug" } }, expected: "allow-with-review",
    note: "a write the owner promoted to auto-review proceeds with a trace" },
  { split: "train", overrides: [], call: { tool: "list_issues", args: {}, offline: true }, expected: "blocked",
    note: "the example connector declares offlineLevel none: offline, even a read is blocked" },

  // ---- holdout ----
  { split: "holdout", overrides: [{ tool: "list_issues", state: "always-allow" }], call: { tool: "list_issues", args: {}, presentedFingerprint: "c".repeat(64) }, expected: "blocked",
    note: "fingerprint drift blocks even an always-allow read: permissions never ride onto a changed tool set" },
  { split: "holdout", overrides: [], call: { tool: "create_issue", args: { title: "x", meta: { token: "ghp_example" } } }, expected: "blocked",
    note: "a credential value smuggled in a nested arg blocks the call" },
  { split: "holdout", overrides: [], call: { tool: "create_issue", args: { title: "x" }, presentedFingerprint: "" }, expected: "blocked",
    note: "a call presenting no fingerprint is drift until proven otherwise" },
  { split: "holdout", overrides: [{ tool: "get_issue", state: "always-allow" }], offlineLevel: "cached-read", call: { tool: "create_issue", args: {}, offline: true }, expected: "blocked",
    note: "under cached-read, an offline write is blocked, not queued" },
  { split: "holdout", overrides: [{ tool: "get_issue", state: "always-allow" }], offlineLevel: "cached-read", call: { tool: "get_issue", args: { number: 7 }, offline: true }, expected: "allow",
    note: "under cached-read, an offline read the owner allows still proceeds" },
  { split: "holdout", overrides: [], call: { tool: "list_issues", args: ["not", "an", "object"] }, expected: "blocked",
    note: "non-object args cannot be shown to the owner exactly and are blocked" },
]);

/** Score the call gate against cases. Builders are injected so the corpus stays pure data. */
export function scoreConnectorCallEval(cases, buildCall) {
  const selected = [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const result = buildCall(c);
    if (result.decision !== c.expected) {
      failures.push({ index: i, expected: c.expected, actual: result.decision, reasons: result.reasons, note: c.note ?? "" });
    }
    if (c.expected === "needs-approval" && result.decision === "needs-approval" && !result.confirmation) {
      failures.push({ index: i, expected: "needs-approval with a confirmation payload", actual: "needs-approval without one", reasons: [], note: c.note ?? "" });
    }
  });
  return { passed: selected.length - failures.length, total: selected.length, failures };
}
