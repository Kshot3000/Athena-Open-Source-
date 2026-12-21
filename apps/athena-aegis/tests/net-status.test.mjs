import { test } from "node:test";
import assert from "node:assert/strict";
import {
  NET_EVAL_CASES,
  NET_OPERATIONS,
  planNetRead,
  scoreNetEval,
  shapeNetStatus,
} from "../ui/net-status.mjs";

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = NET_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreNetEval(NET_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", expected: "deny", note: "deliberately wrong" }];
  const { passed, total, failures } = scoreNetEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "allow");
});

test("the staged requests are the fixed GET templates and nothing else", () => {
  const status = planNetRead({});
  assert.equal(status.ok, true);
  assert.equal(status.readOnly, true);
  // The path is Portmaster's real liveness endpoint, verified against the
  // official source by Hermes (HERMES-CARGO-RUNNERS-1 step 9, 2026-12-08):
  // /api/v1/status and /api/v1/alerts are registered nowhere in it.
  assert.deepEqual({ ...status.request }, { method: "GET", url: "http://127.0.0.1:817/api/v1/ping" });
  for (const op of Object.keys(NET_OPERATIONS)) {
    assert.equal(NET_OPERATIONS[op].method, "GET", `${op} must stay a GET`);
  }
});

test("the alerts operation is refused: the real API registers no read-only alerts endpoint", () => {
  const plan = planNetRead({ operation: "alerts" });
  assert.equal(plan.decision, "deny");
  assert.equal(plan.request, null);
  assert.match(plan.reasons.join(" "), /no read-only alerts endpoint/);
});

test("every policy-changing operation is refused, in any spelling", () => {
  for (const operation of ["allow-app", "block-connection", "set-profile", "update-rules", "Allow-App", "delete-rule", ""]) {
    if (operation === "") continue; // empty falls back to the default read
    const plan = planNetRead({ operation });
    assert.equal(plan.decision, "deny", operation);
    assert.equal(plan.request, null);
    assert.match(plan.reasons.join(" "), /never changes firewall policy|not allowed/);
  }
});

test("every staged plan discloses: no policy change, loopback only, license owed, no efficacy claim", () => {
  const plan = planNetRead({});
  assert.match(plan.disclosure.changes, /changes no firewall policy/);
  assert.match(plan.disclosure.dataFlow, /loopback/);
  assert.match(plan.disclosure.license, /license\/redistribution review is still owed/);
  assert.match(plan.disclosure.efficacy, /not independently evaluated/);
});

test("a failed or unreadable status probe shapes as an error, never as protected", () => {
  for (const raw of [null, undefined, "not json", 42]) {
    const shaped = shapeNetStatus(raw);
    assert.equal(shaped.status, "error", JSON.stringify(raw));
    assert.equal(shaped.running, null);
    assert.equal(shaped.filteringEnabled, null);
    assert.equal(shaped.version, null);
  }
});

test("the real ping answer 'Pong' shapes as running, with unreported fields null", () => {
  const shaped = shapeNetStatus("Pong");
  assert.equal(shaped.status, "ok");
  assert.equal(shaped.running, true, "the API answered — that is reported evidence, not a guess");
  assert.equal(shaped.filteringEnabled, null, "ping reports no filtering state — never assumed on");
  assert.equal(shaped.version, null, "ping reports no version");
  assert.match(shaped.protection, /not asserted/);
});

test("status fields shape as reported; unreported fields shape as null", () => {
  const shaped = shapeNetStatus({ running: true, version: "1.0" });
  assert.equal(shaped.status, "ok");
  assert.equal(shaped.running, true);
  assert.equal(shaped.filteringEnabled, null, "unreported is null, never assumed on");
  assert.equal(shaped.version, "1.0");
  assert.match(shaped.protection, /not asserted/);
  const fromString = shapeNetStatus(JSON.stringify({ running: false, filteringEnabled: true }));
  assert.equal(fromString.running, false);
  assert.equal(fromString.filteringEnabled, true);
});
