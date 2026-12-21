import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CONNECTOR_EVAL_CASES,
  CONNECTOR_EXAMPLE_MANIFEST,
  canonicalToolList,
  checkConnectorDrift,
  createConnectorRegistry,
  defaultToolState,
  effectiveAnnotation,
  scoreConnectorEval,
  validateConnectorManifest,
} from "../ui/connector-manifest.mjs";

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = CONNECTOR_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreConnectorEval(CONNECTOR_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", patch: {}, expected: "refuse", note: "deliberately wrong" }];
  const { passed, total, failures } = scoreConnectorEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "register");
});

test("the registry refuses unsigned and unfingerprinted connectors, by name", () => {
  const unsigned = createConnectorRegistry().register({ ...CONNECTOR_EXAMPLE_MANIFEST, signature: "" });
  assert.equal(unsigned.ok, false);
  assert.match(unsigned.reasons.join(" "), /UNSIGNED/);
  const unfingerprinted = createConnectorRegistry().register({ ...CONNECTOR_EXAMPLE_MANIFEST, toolFingerprint: "" });
  assert.equal(unfingerprinted.ok, false);
  assert.match(unfingerprinted.reasons.join(" "), /UNFINGERPRINTED/);
});

test("a registered entry carries declared posture and per-tool Aegis states", () => {
  const { ok, entry } = createConnectorRegistry().register(CONNECTOR_EXAMPLE_MANIFEST);
  assert.equal(ok, true);
  assert.equal(entry.transport, "stdio-local");
  assert.equal(entry.offlineLevel, "none");
  const byName = Object.fromEntries(entry.tools.map((t) => [t.name, t]));
  assert.equal(byName.list_issues.state, "auto-review");
  assert.equal(byName.list_issues.annotation, "read");
  assert.equal(byName.create_issue.state, "needs-approval");
  assert.equal(byName.delete_branch.state, "needs-approval");
  assert.match(entry.disclosure.execution, /not an execution/);
});

test("an unannotated tool is governed as a write, never as a read", () => {
  assert.equal(effectiveAnnotation({ name: "mystery" }), "write");
  assert.equal(defaultToolState({ name: "mystery" }), "needs-approval");
  const { entry } = createConnectorRegistry().register({
    ...CONNECTOR_EXAMPLE_MANIFEST,
    tools: [{ name: "mystery" }],
  });
  assert.equal(entry.tools[0].annotation, "write");
  assert.equal(entry.tools[0].declaredAnnotation, null);
  assert.equal(entry.tools[0].state, "needs-approval");
});

test("a send/delete-class name needs approval ALWAYS, whatever its annotation claims", () => {
  assert.equal(defaultToolState({ name: "delete_branch", annotation: "read" }), "needs-approval");
  assert.equal(defaultToolState({ name: "send_message", annotation: "read" }), "needs-approval");
  // CONNECTOR-CONFIRM-INVISIBLE-1: invisible/confusable/fullwidth
  // spellings of a confirm-class verb are gated like the plain verb.
  assert.equal(defaultToolState({ name: "sen​d_message", annotation: "read" }), "needs-approval");
  assert.equal(defaultToolState({ name: "ｓend_message", annotation: "read" }), "needs-approval");
  assert.equal(defaultToolState({ name: "ѕend_message", annotation: "read" }), "needs-approval");
  assert.equal(defaultToolState({ name: "dele​te_file", annotation: "read" }), "needs-approval");
  // A benign name carrying an invisible char is NOT promoted into
  // the confirm class — only the cleaned verb spelling is judged.
  assert.equal(defaultToolState({ name: "list_​issues", annotation: "read" }), "auto-review");
  assert.equal(defaultToolState({ name: "sender_list", annotation: "read" }), "auto-review");
  assert.equal(defaultToolState({ name: "list_issues", annotation: "read" }), "auto-review");
});

test("fingerprint drift is a security event, never a silent upgrade", () => {
  const registry = createConnectorRegistry();
  assert.equal(registry.register(CONNECTOR_EXAMPLE_MANIFEST).ok, true);
  // Same id, changed tools -> changed fingerprint -> refused as drift.
  const drifted = { ...CONNECTOR_EXAMPLE_MANIFEST, toolFingerprint: "c".repeat(64) };
  const again = registry.register(drifted);
  assert.equal(again.ok, false);
  assert.equal(again.status, "security-event");
  // A started server presenting a different fingerprint is flagged too.
  const check = checkConnectorDrift(registry, "github", "d".repeat(64));
  assert.equal(check.drift, true);
  assert.equal(check.requiresReapproval, true);
  const quiet = checkConnectorDrift(registry, "github", CONNECTOR_EXAMPLE_MANIFEST.toolFingerprint);
  assert.equal(quiet.drift, false);
  // An unknown connector is a security event, not a pass.
  assert.equal(checkConnectorDrift(registry, "nope", "b".repeat(64)).status, "security-event");
  // The original entry survived the drift attempt untouched.
  assert.equal(registry.get("github").toolFingerprint, CONNECTOR_EXAMPLE_MANIFEST.toolFingerprint);
});

test("the canonical tool list changes when a tool's name or annotation changes", () => {
  const base = canonicalToolList(CONNECTOR_EXAMPLE_MANIFEST.tools);
  const renamed = canonicalToolList([{ name: "list_issues_v2", annotation: "read" }, ...CONNECTOR_EXAMPLE_MANIFEST.tools.slice(1)]);
  assert.notEqual(renamed, base);
  const reannotated = canonicalToolList([{ name: "list_issues", annotation: "write" }, ...CONNECTOR_EXAMPLE_MANIFEST.tools.slice(1)]);
  assert.notEqual(reannotated, base);
  // Order does not matter: the canonical list is sorted.
  const shuffled = canonicalToolList([...CONNECTOR_EXAMPLE_MANIFEST.tools].reverse());
  assert.equal(shuffled, base);
});

test("validation names every failed rule at once, so the UI can show them all", () => {
  const { ok, errors } = validateConnectorManifest({ id: "Bad Id", version: "latest", tools: [] });
  assert.equal(ok, false);
  assert.ok(errors.length >= 4, errors.join(" | "));
});
