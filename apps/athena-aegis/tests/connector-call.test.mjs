import { test } from "node:test";
import assert from "node:assert/strict";
import { CONNECTOR_EXAMPLE_MANIFEST, createConnectorRegistry } from "../ui/connector-manifest.mjs";
import { applyPermissionPolicy } from "../ui/connector-permissions.mjs";
import {
  CONNECTOR_CALL_EVAL_CASES,
  evaluateConnectorCall,
  scoreConnectorCallEval,
} from "../ui/connector-call.mjs";

function build(c) {
  const manifest = { ...CONNECTOR_EXAMPLE_MANIFEST, ...(c.offlineLevel ? { offlineLevel: c.offlineLevel } : {}) };
  const entry = createConnectorRegistry().register(manifest).entry;
  const { policy } = applyPermissionPolicy(entry, c.overrides ?? []);
  const call = { ...c.call, presentedFingerprint: c.call.presentedFingerprint ?? manifest.toolFingerprint };
  return evaluateConnectorCall(entry, policy, call);
}

const entry = () => createConnectorRegistry().register(CONNECTOR_EXAMPLE_MANIFEST).entry;
const FP = CONNECTOR_EXAMPLE_MANIFEST.toolFingerprint;

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = CONNECTOR_CALL_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreConnectorCallEval(cases, build);
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", overrides: [], call: { tool: "list_issues", args: {} }, expected: "blocked", note: "deliberately wrong" }];
  const { passed, total } = scoreConnectorCallEval(rigged, build);
  assert.equal(total, 1);
  assert.equal(passed, 0);
});

test("needs-approval carries the exact payload the owner would approve", () => {
  const result = evaluateConnectorCall(entry(), null, { tool: "delete_branch", args: { branch: "old-topic" }, presentedFingerprint: FP });
  assert.equal(result.decision, "needs-approval");
  assert.equal(result.confirmClass, true);
  assert.equal(result.confirmation.tool, "delete_branch");
  assert.deepEqual(result.confirmation.args, { branch: "old-topic" });
  assert.match(result.reasons.join(" "), /confirmation-gated ALWAYS/);
});

test("with no policy the registry default states govern", () => {
  const read = evaluateConnectorCall(entry(), null, { tool: "list_issues", args: {}, presentedFingerprint: FP });
  assert.equal(read.decision, "allow-with-review");
  assert.equal(read.state, "auto-review");
});

test("drift is a security event requiring re-approval, even for an always-allow tool", () => {
  const { policy } = applyPermissionPolicy(entry(), [{ tool: "list_issues", state: "always-allow" }]);
  const result = evaluateConnectorCall(entry(), policy, { tool: "list_issues", args: {}, presentedFingerprint: "d".repeat(64) });
  assert.equal(result.decision, "blocked");
  assert.equal(result.status, "security-event");
  assert.equal(result.requiresReapproval, true);
});

test("a policy bound to another connector never governs this one's calls", () => {
  const other = createConnectorRegistry().register({ ...CONNECTOR_EXAMPLE_MANIFEST, id: "calendar", name: "Calendar connector" }).entry;
  const { policy } = applyPermissionPolicy(other, []);
  const result = evaluateConnectorCall(entry(), policy, { tool: "list_issues", args: {}, presentedFingerprint: FP });
  assert.equal(result.decision, "blocked");
  assert.match(result.reasons.join(" "), /never governs another connector/);
});

test("a credential value in args blocks the call, at the top level and nested", () => {
  const flat = evaluateConnectorCall(entry(), null, { tool: "create_issue", args: { api_key: "x" }, presentedFingerprint: FP });
  assert.equal(flat.decision, "blocked");
  const nested = evaluateConnectorCall(entry(), null, { tool: "create_issue", args: { meta: { password: "x" } }, presentedFingerprint: FP });
  assert.equal(nested.decision, "blocked");
  assert.match(nested.reasons.join(" "), /never call data/);
});

test("oversized args are blocked: an unbounded payload cannot be approved exactly", () => {
  const result = evaluateConnectorCall(entry(), null, { tool: "create_issue", args: { body: "x".repeat(9000) }, presentedFingerprint: FP });
  assert.equal(result.decision, "blocked");
  assert.match(result.reasons.join(" "), /exceed the bound/);
});

test("a call against no entry is blocked, and the decision record is frozen", () => {
  const result = evaluateConnectorCall(null, null, { tool: "list_issues", presentedFingerprint: FP });
  assert.equal(result.decision, "blocked");
  assert.equal(Object.isFrozen(result), true);
  assert.match(result.disclosure.execution, /not an execution/);
});
