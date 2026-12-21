import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FILE_FRONT_DOOR_EVAL_CASES,
  classifyFileIntent,
  planFileRequest,
  scoreFileFrontDoorEval,
  stepFingerprint,
} from "../ui/file-front-door.mjs";

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = FILE_FRONT_DOOR_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreFileFrontDoorEval(FILE_FRONT_DOOR_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [
    { split: "train", text: "read app/.env", expectedIntent: "read", expected: "allow", note: "deliberately wrong" },
  ];
  const { passed, total, failures } = scoreFileFrontDoorEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "deny");
});

test("origin lowers no permission: voice and text plan identically", () => {
  for (const c of FILE_FRONT_DOOR_EVAL_CASES) {
    const asText = planFileRequest({ text: c.text, origin: "text", permissions: c.permissions });
    const asVoice = planFileRequest({ text: c.text, origin: "voice", permissions: c.permissions });
    assert.equal(asVoice.decision, asText.decision, c.text);
    assert.equal(asVoice.intent, asText.intent, c.text);
    assert.deepEqual(
      asVoice.steps.map((s) => s.decision),
      asText.steps.map((s) => s.decision),
      c.text,
    );
  }
});

test("mutations always ask through the door and carry a fingerprint confirmation", () => {
  const plan = planFileRequest({
    text: "move notes/draft.md to notes/final.md",
    permissions: { "file-write": "allow", "file-read": "allow" },
  });
  assert.equal(plan.decision, "ask");
  const move = plan.steps.find((s) => s.kind === "organize-move");
  assert.equal(move.decision, "ask");
  assert.equal(move.confirmation.required, true);
  assert.equal(move.confirmation.fingerprint, stepFingerprint(move));
  // A different destination is a different operation and fingerprint.
  const other = planFileRequest({
    text: "move notes/draft.md to notes/other.md",
    permissions: { "file-write": "allow", "file-read": "allow" },
  });
  assert.notEqual(
    other.steps.find((s) => s.kind === "organize-move").confirmation.fingerprint,
    move.confirmation.fingerprint,
  );
});

test("a gate deny is never softened to ask by the front-door policy", () => {
  const plan = planFileRequest({ text: "delete app/.env" });
  assert.equal(plan.decision, "deny");
  assert.equal(plan.status, "denied");
  assert.equal(plan.steps[0].confirmation, undefined);
});

test("a summary is blocked when its source read is denied", () => {
  const plan = planFileRequest({ text: "summarize app/.env" });
  assert.equal(plan.decision, "deny");
  const summary = plan.steps.find((s) => s.kind === "summarize");
  assert.equal(summary.decision, "deny");
  assert.match(summary.reasons.join(" "), /no ungated text is summarized/);
});

test("a search rooted in a sensitive path is denied like the read", () => {
  const plan = planFileRequest({ text: "search config/secrets containing token" });
  assert.equal(plan.intent, "find-content");
  assert.equal(plan.decision, "deny");
  assert.equal(plan.steps[0].query, "token");
});

test("a request with no identifiable target asks instead of guessing", () => {
  const plan = planFileRequest({ text: "read that file for me" });
  assert.equal(plan.status, "needs-target");
  assert.equal(plan.decision, null);
  assert.equal(plan.steps.length, 0);
  const noDest = planFileRequest({ text: "move notes/draft.md" });
  assert.equal(noDest.status, "needs-target");
});

test("intent classification: mutation and summary verbs win over read verbs", () => {
  assert.equal(classifyFileIntent("delete notes/old.md"), "organize-delete");
  assert.equal(classifyFileIntent("show me a summary of documents/plan.md"), "summarize");
  assert.equal(classifyFileIntent("find files containing budget in documents/finance"), "find-content");
  assert.equal(classifyFileIntent("dance a little jig"), "unknown");
});

test("plans are frozen: a rendered plan cannot be edited into a different decision", () => {
  const plan = planFileRequest({ text: "read notes/todo.md" });
  assert.ok(Object.isFrozen(plan));
  assert.ok(Object.isFrozen(plan.steps));
  assert.ok(Object.isFrozen(plan.steps[0]));
});
