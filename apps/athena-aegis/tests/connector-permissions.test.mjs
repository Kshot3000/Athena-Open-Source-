import { test } from "node:test";
import assert from "node:assert/strict";
import { CONNECTOR_EXAMPLE_MANIFEST, createConnectorRegistry } from "../ui/connector-manifest.mjs";
import {
  PERMISSION_EVAL_CASES,
  applyPermissionPolicy,
  effectiveToolState,
  permissionCeiling,
  resolvePolicyDrift,
  scorePermissionEval,
  validatePermissionOverrides,
} from "../ui/connector-permissions.mjs";

const entry = () => createConnectorRegistry().register(CONNECTOR_EXAMPLE_MANIFEST).entry;

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = PERMISSION_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scorePermissionEval(entry(), PERMISSION_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", overrides: [], expected: "refuse", note: "deliberately wrong" }];
  const { passed, total } = scorePermissionEval(entry(), rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
});

test("ceilings: confirm-class and destructive cap at needs-approval, writes at auto-review, reads uncapped", () => {
  const byName = Object.fromEntries(entry().tools.map((t) => [t.name, t]));
  assert.equal(permissionCeiling(byName.delete_branch), "needs-approval");
  // CONNECTOR-CONFIRM-INVISIBLE-1: the override ceiling judges the
  // de-invisibled name too — a hidden send verb cannot be loosened.
  assert.equal(permissionCeiling({ name: "sen​d_message", annotation: "read" }), "needs-approval");
  assert.equal(permissionCeiling(byName.create_issue), "auto-review");
  assert.equal(permissionCeiling(byName.list_issues), "always-allow");
});

test("a policy lists every tool with default, effective state and override flag", () => {
  const { ok, policy } = applyPermissionPolicy(entry(), [{ tool: "list_issues", state: "always-allow" }]);
  assert.equal(ok, true);
  assert.equal(policy.tools.length, entry().tools.length);
  assert.equal(policy.toolFingerprint, CONNECTOR_EXAMPLE_MANIFEST.toolFingerprint);
  const list = policy.tools.find((t) => t.name === "list_issues");
  assert.equal(list.defaultState, "auto-review");
  assert.equal(list.state, "always-allow");
  assert.equal(list.overridden, true);
  const rest = policy.tools.find((t) => t.name === "create_issue");
  assert.equal(rest.overridden, false);
  assert.equal(rest.state, rest.defaultState);
  assert.match(policy.disclosure.floors, /not owner settings/);
  assert.equal(Object.isFrozen(policy), true);
});

test("tightening is always allowed, even past a floor", () => {
  const { ok, policy } = applyPermissionPolicy(entry(), [{ tool: "delete_branch", state: "blocked" }]);
  assert.equal(ok, true);
  assert.equal(effectiveToolState(policy, "delete_branch"), "blocked");
});

test("one bad override refuses the whole application — no partial policy", () => {
  const result = applyPermissionPolicy(entry(), [
    { tool: "list_issues", state: "always-allow" },
    { tool: "create_issue", state: "always-allow" },
  ]);
  assert.equal(result.ok, false);
  assert.equal(result.policy, null);
  assert.match(result.reasons.join(" "), /never always-allow/);
});

test("validation names unknown tools, unknown states and duplicates at once", () => {
  const { ok, errors } = validatePermissionOverrides(entry(), [
    { tool: "ghost", state: "blocked" },
    { tool: "list_issues", state: "whenever" },
    { tool: "get_issue", state: "blocked" },
    { tool: "get_issue", state: "blocked" },
  ]);
  assert.equal(ok, false);
  assert.ok(errors.length >= 3, errors.join(" | "));
});

test("fingerprint drift voids every override back to the registry defaults", () => {
  const { policy } = applyPermissionPolicy(entry(), [
    { tool: "list_issues", state: "always-allow" },
    { tool: "create_issue", state: "blocked" },
  ]);
  const drift = resolvePolicyDrift(policy, "c".repeat(64));
  assert.equal(drift.status, "security-event");
  assert.equal(drift.requiresReapproval, true);
  assert.equal(drift.tools.find((t) => t.name === "list_issues").state, "auto-review");
  assert.equal(drift.tools.find((t) => t.name === "create_issue").state, "needs-approval");
  const quiet = resolvePolicyDrift(policy, CONNECTOR_EXAMPLE_MANIFEST.toolFingerprint);
  assert.equal(quiet.status, "ok");
  assert.equal(quiet.tools.find((t) => t.name === "list_issues").state, "always-allow");
});

test("overrides against no registered entry are refused", () => {
  const result = applyPermissionPolicy(null, [{ tool: "list_issues", state: "blocked" }]);
  assert.equal(result.ok, false);
  assert.match(result.reasons.join(" "), /no registered connector entry/);
});
