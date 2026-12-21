import { test } from "node:test";
import assert from "node:assert/strict";
import {
  GITHUB_WRITE_EVAL_CASES,
  GITHUB_WRITE_OPERATIONS,
  planGithubWrite,
  scoreGithubWriteEval,
} from "../ui/github-write-plan.mjs";

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = GITHUB_WRITE_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreGithubWriteEval(GITHUB_WRITE_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", expected: "allow", note: "deliberately wrong", operation: "close-issue", repo: "owner/athena", number: 1 }];
  const { passed, total, failures } = scoreGithubWriteEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "ask");
});

test("an unconfirmed write stages nothing: decision ask, no server config, no call, exact payload shown", () => {
  const plan = planGithubWrite({ operation: "create-issue", repo: "owner/athena", title: "Hi", body: "body" });
  assert.equal(plan.ok, false);
  assert.equal(plan.decision, "ask");
  assert.equal(plan.serverArgv, null);
  assert.equal(plan.call, null);
  assert.deepEqual({ ...plan.payload }, { repo: "owner/athena", title: "Hi", body: "body" });
  assert.match(plan.disclosure.confirmation, /per-plan and per-payload/);
  // a truthy non-true confirmation asks again
  assert.equal(planGithubWrite({ operation: "close-issue", repo: "owner/athena", number: 1 }, { confirmed: "yes" }).decision, "ask");
});

test("a confirmed write stages the fixed non-read-only config, one toolset, one call, exact payload", () => {
  const create = planGithubWrite({ operation: "create-issue", repo: "owner/athena", title: "Hi", body: "body" }, { confirmed: true });
  assert.equal(create.ok, true);
  assert.equal(create.readOnly, false);
  assert.deepEqual([...create.serverArgv], ["github-mcp-server", "stdio", "--toolsets", "issues"]);
  assert.equal(create.call.tool, "create_issue");
  assert.deepEqual({ ...create.call.args }, { owner: "owner", repo: "athena", title: "Hi", body: "body" });
  const prComment = planGithubWrite({ operation: "pr-comment", repo: "owner/athena", number: 3, body: "ship it" }, { confirmed: true });
  assert.deepEqual([...prComment.serverArgv], ["github-mcp-server", "stdio", "--toolsets", "pull_requests"]);
  const close = planGithubWrite({ operation: "close-pr", repo: "owner/athena", number: 3 }, { confirmed: true });
  assert.equal(close.call.tool, "close_pull_request");
  assert.deepEqual({ ...close.call.args }, { owner: "owner", repo: "athena", number: 3, state: "closed" });
  for (const op of GITHUB_WRITE_OPERATIONS) assert.ok(["create-issue", "issue-comment", "pr-comment", "close-issue", "close-pr"].includes(op));
});

test("merge, push, fork, workflow runs, deletes and read operations are refused in any spelling", () => {
  for (const operation of ["merge", "merge-pr", "push", "fork", "run-workflow", "delete-issue", "issue-list", "pr-read", "Merge"]) {
    const plan = planGithubWrite({ operation, repo: "owner/athena", number: 1, title: "t", body: "b" }, { confirmed: true });
    assert.equal(plan.decision, "deny", operation);
    assert.equal(plan.serverArgv, null);
    assert.equal(plan.call, null);
  }
});

test("slice-1 refusals are inherited: credentials, server parts, URL/traversal repos, bad numbers", () => {
  for (const field of ["password", "token", "pat", "secret", "apiKey", "headers", "args", "tool", "toolsets", "readOnly", "serverArgv"]) {
    assert.equal(planGithubWrite({ operation: "close-issue", repo: "owner/athena", number: 1, [field]: "x" }, { confirmed: true }).decision, "deny", field);
  }
  assert.equal(planGithubWrite({ operation: "close-issue", repo: "https://github.com/owner/athena", number: 1 }, { confirmed: true }).decision, "deny");
  assert.equal(planGithubWrite({ operation: "close-issue", repo: "owner/../athena", number: 1 }, { confirmed: true }).decision, "deny");
  assert.equal(planGithubWrite({ operation: "close-issue", repo: "owner/athena.git", number: 1 }, { confirmed: true }).decision, "deny");
  assert.equal(planGithubWrite({ operation: "close-issue", repo: "owner/athena", number: -2 }, { confirmed: true }).decision, "deny");
});

test("payload discipline: one-line bounded title, non-empty bounded body, body carried verbatim", () => {
  assert.equal(planGithubWrite({ operation: "create-issue", repo: "owner/athena", title: "a\r\nb", body: "x" }, { confirmed: true }).decision, "deny");
  assert.equal(planGithubWrite({ operation: "create-issue", repo: "owner/athena", title: "  ", body: "x" }, { confirmed: true }).decision, "deny");
  assert.equal(planGithubWrite({ operation: "issue-comment", repo: "owner/athena", number: 1, body: "   " }, { confirmed: true }).decision, "deny");
  assert.equal(planGithubWrite({ operation: "issue-comment", repo: "owner/athena", number: 1, body: "x".repeat(4001) }, { confirmed: true }).decision, "deny");
  const plan = planGithubWrite({ operation: "issue-comment", repo: "owner/athena", number: 1, body: "exact  text\nkept" }, { confirmed: true });
  assert.equal(plan.payload.body, "exact  text\nkept");
  assert.equal(plan.call.args.body, "exact  text\nkept");
});

test("every plan discloses: changes, per-payload confirmation, write access, keystore credentials, license, runner gate", () => {
  const ask = planGithubWrite({ operation: "close-issue", repo: "owner/athena", number: 1 });
  assert.match(ask.disclosure.changes, /merges, deletes and comments nothing/);
  assert.match(ask.disclosure.writeAccess, /NO --read-only/);
  assert.match(ask.disclosure.credentials, /OS keystore/);
  assert.match(ask.disclosure.license, /MIT/);
  assert.match(ask.disclosure.efficacy, /HARNESS-GAP-TOOLS-6/);
  const create = planGithubWrite({ operation: "create-issue", repo: "owner/athena", title: "Hi", body: "x" }, { confirmed: true });
  assert.match(create.disclosure.changes, /cannot be un-posted/);
  assert.match(create.disclosure.confirmation, /its own confirmation/);
});
