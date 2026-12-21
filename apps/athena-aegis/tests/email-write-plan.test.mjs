import { test } from "node:test";
import assert from "node:assert/strict";
import {
  EMAIL_WRITE_EVAL_CASES,
  EMAIL_WRITE_OPERATIONS,
  planEmailWrite,
  scoreEmailWriteEval,
} from "../ui/email-write-plan.mjs";

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = EMAIL_WRITE_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreEmailWriteEval(EMAIL_WRITE_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", expected: "allow", note: "deliberately wrong", operation: "delete", messageId: "1" }];
  const { passed, total, failures } = scoreEmailWriteEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "ask");
});

test("an unconfirmed write stages nothing: decision ask, argv null, exact payload shown", () => {
  const plan = planEmailWrite({ operation: "send", message: { to: "a@example.com", subject: "Hi", body: "body" } });
  assert.equal(plan.ok, false);
  assert.equal(plan.decision, "ask");
  assert.equal(plan.argv, null);
  assert.deepEqual({ ...plan.payload }, { to: "a@example.com", subject: "Hi", body: "body" });
  assert.match(plan.disclosure.confirmation, /per-plan and per-payload/);
  // a truthy non-true confirmation asks again
  assert.equal(planEmailWrite({ operation: "delete", messageId: "1" }, { confirmed: "yes" }).decision, "ask");
});

test("a confirmed write stages exactly the fixed argv and the exact payload", () => {
  const send = planEmailWrite({ operation: "send", account: "work", message: { to: "a@example.com", subject: "Hi", body: "body" } }, { confirmed: true });
  assert.equal(send.ok, true);
  assert.deepEqual([...send.argv], ["himalaya", "--account", "work", "message", "send"]);
  const move = planEmailWrite({ operation: "move", messageId: "7", folder: "INBOX", targetFolder: "Archive" }, { confirmed: true });
  assert.deepEqual([...move.argv], ["himalaya", "message", "move", "--folder", "INBOX", "--to", "Archive", "7"]);
  const del = planEmailWrite({ operation: "delete", messageId: "7" }, { confirmed: true });
  assert.deepEqual([...del.argv], ["himalaya", "message", "delete", "--folder", "INBOX", "7"]);
  for (const op of EMAIL_WRITE_OPERATIONS) assert.ok(["send", "move", "delete"].includes(op));
});

test("expunge, purge, copy, flag and read operations are refused in any spelling", () => {
  for (const operation of ["expunge", "purge", "copy", "flag", "list", "read", "draft", "Expunge"]) {
    const plan = planEmailWrite({ operation, messageId: "1", targetFolder: "Archive" }, { confirmed: true });
    assert.equal(plan.decision, "deny", operation);
    assert.equal(plan.argv, null);
  }
});

test("hidden recipients and sender spellings are refused: from, cc, bcc, recipient lists", () => {
  for (const field of ["from", "cc", "bcc"]) {
    const plan = planEmailWrite({ operation: "send", message: { to: "a@example.com", subject: "Hi", body: "x", [field]: "spy@example.com" } }, { confirmed: true });
    assert.equal(plan.decision, "deny", field);
  }
  assert.equal(planEmailWrite({ operation: "send", message: { to: "a@example.com, b@example.com", subject: "Hi", body: "x" } }, { confirmed: true }).decision, "deny");
});

test("slice-1 refusals are inherited: credentials, secrets folders, path ids, header subjects", () => {
  for (const field of ["password", "token", "secret", "apiKey", "headers", "args", "command"]) {
    assert.equal(planEmailWrite({ operation: "delete", messageId: "1", [field]: "x" }, { confirmed: true }).decision, "deny", field);
  }
  assert.equal(planEmailWrite({ operation: "delete", messageId: "1", folder: "Passwords" }, { confirmed: true }).decision, "deny");
  assert.equal(planEmailWrite({ operation: "delete", messageId: "1", folder: "pass\u200bword" }, { confirmed: true }).decision, "deny");
  assert.equal(planEmailWrite({ operation: "move", messageId: "1", folder: "INBOX", targetFolder: "Cred\u202eentials" }, { confirmed: true }).decision, "deny");
  assert.equal(planEmailWrite({ operation: "move", messageId: "1", targetFolder: "../Archive" }, { confirmed: true }).decision, "deny");
  assert.equal(planEmailWrite({ operation: "delete", messageId: "../1" }, { confirmed: true }).decision, "deny");
  assert.equal(planEmailWrite({ operation: "send", message: { to: "a@example.com", subject: "Hi\r\nBcc: s@example.com", body: "x" } }, { confirmed: true }).decision, "deny");
  assert.equal(planEmailWrite({ operation: "delete", messageId: "1", account: "owner@example.com" }, { confirmed: true }).decision, "deny");
});

test("a move needs a real destination: missing or same-folder targets are refused", () => {
  assert.equal(planEmailWrite({ operation: "move", messageId: "1" }, { confirmed: true }).decision, "deny");
  assert.equal(planEmailWrite({ operation: "move", messageId: "1", folder: "INBOX", targetFolder: "INBOX" }, { confirmed: true }).decision, "deny");
});

test("every plan discloses: changes, per-payload confirmation, keystore credentials, license, runner gate", () => {
  const ask = planEmailWrite({ operation: "delete", messageId: "1" });
  assert.match(ask.disclosure.changes, /no expunge or purge/);
  assert.match(ask.disclosure.credentials, /OS keystore/);
  assert.match(ask.disclosure.license, /MIT OR Apache-2.0/);
  assert.match(ask.disclosure.efficacy, /HARNESS-GAP-TOOLS-6/);
  const send = planEmailWrite({ operation: "send", message: { to: "a@example.com", subject: "Hi", body: "x" } }, { confirmed: true });
  assert.match(send.disclosure.changes, /cannot be unsent/);
  assert.match(send.disclosure.confirmation, /its own confirmation/);
});
