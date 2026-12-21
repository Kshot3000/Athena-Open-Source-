import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SYNC_EVAL_CASES,
  SYNC_EXCLUDED_MARKERS,
  SYNC_LIMITS,
  SYNC_OPERATIONS,
  planSyncRead,
  scoreSyncEval,
  shapeSyncFolders,
  shapeSyncStatus,
} from "../ui/sync-status.mjs";

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = SYNC_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreSyncEval(SYNC_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", expected: "deny", note: "deliberately wrong" }];
  const { passed, total, failures } = scoreSyncEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "allow");
});

test("the staged requests are the fixed GET templates and nothing else", () => {
  const status = planSyncRead({});
  assert.equal(status.ok, true);
  assert.equal(status.readOnly, true);
  assert.deepEqual({ ...status.request }, { method: "GET", url: "http://127.0.0.1:8384/rest/system/status" });
  const folders = planSyncRead({ operation: "folders" });
  assert.deepEqual({ ...folders.request }, { method: "GET", url: "http://127.0.0.1:8384/rest/config/folders" });
  for (const op of Object.keys(SYNC_OPERATIONS)) {
    assert.equal(SYNC_OPERATIONS[op].method, "GET", `${op} must stay a GET`);
  }
});

test("every configuration-changing operation is refused, in any spelling", () => {
  for (const operation of ["add-folder", "remove-folder", "add-device", "share-folder", "pause", "resume", "override", "scan", "Add-Device"]) {
    const plan = planSyncRead({ operation });
    assert.equal(plan.decision, "deny", operation);
    assert.equal(plan.request, null);
    assert.match(plan.reasons.join(" "), /never changes sync configuration|not allowed/);
  }
});

test("every staged plan discloses: no config change, loopback only, scope exclusion, hand-offs, license owed, no efficacy claim", () => {
  const plan = planSyncRead({});
  assert.match(plan.disclosure.changes, /changes no sync configuration/);
  assert.match(plan.disclosure.dataFlow, /loopback/);
  assert.match(plan.disclosure.scope, /out of sync scope/);
  assert.match(plan.disclosure.handoffs, /owner-operated hand-offs/);
  assert.match(plan.disclosure.license, /license\/redistribution review is still owed/);
  assert.match(plan.disclosure.efficacy, /not independently evaluated/);
});

test("a failed or unreadable status probe shapes as an error, never as in sync", () => {
  for (const raw of [null, undefined, "not json", 42]) {
    const shaped = shapeSyncStatus(raw);
    assert.equal(shaped.status, "error", JSON.stringify(raw));
    assert.equal(shaped.running, null);
    assert.equal(shaped.uptimeSeconds, null);
    assert.equal(shaped.version, null);
  }
});

test("status fields shape as reported; unreported fields shape as null", () => {
  const shaped = shapeSyncStatus({ running: true, version: "v1.27.0" });
  assert.equal(shaped.status, "ok");
  assert.equal(shaped.running, true);
  assert.equal(shaped.uptimeSeconds, null, "unreported is null, never assumed");
  assert.equal(shaped.version, "v1.27.0");
  assert.match(shaped.sync, /not asserted/);
  const fromString = shapeSyncStatus(JSON.stringify({ running: false, uptime: 3661.9 }));
  assert.equal(fromString.running, false);
  assert.equal(fromString.uptimeSeconds, 3661);
});

test("folder reports surface id and label only — never a path", () => {
  const shaped = shapeSyncFolders([
    { id: "docs", label: "Documents", path: "/home/owner/Documents" },
    { id: "photos", label: "Photos", path: "/home/owner/Pictures" },
  ]);
  assert.equal(shaped.status, "ok");
  assert.equal(shaped.folders.length, 2);
  for (const f of shaped.folders) {
    assert.deepEqual(Object.keys(f).sort(), ["excluded", "id", "label", "scope"]);
    assert.equal(f.excluded, false);
  }
  assert.equal(shaped.excludedCount, 0);
  assert.ok(!JSON.stringify(shaped).includes("/home/owner"), "no owner path may leak into the shaped report");
});

test("credential-store folders are flagged excluded and counted, never described", () => {
  const shaped = shapeSyncFolders([
    { id: "docs", label: "Documents", path: "/home/owner/Documents" },
    { id: "ssh-keys", label: "SSH", path: "/home/owner/.ssh" },
    { id: "pw", label: "Password Vault", path: "/home/owner/vault" },
  ]);
  assert.equal(shaped.excludedCount, 2);
  const excluded = shaped.folders.filter((f) => f.excluded);
  assert.equal(excluded.length, 2);
  for (const f of excluded) assert.match(f.scope, /out of sync scope/);
  for (const marker of SYNC_EXCLUDED_MARKERS) assert.equal(typeof marker, "string");
});

test("an unreadable folders report is an error, never 'no folders'; a well-formed empty report is zero", () => {
  for (const raw of [null, "garbage", { folders: "nope" }]) {
    const shaped = shapeSyncFolders(raw);
    assert.equal(shaped.status, "error", JSON.stringify(raw));
    assert.equal(shaped.excludedCount, null);
  }
  const empty = shapeSyncFolders([]);
  assert.equal(empty.status, "ok");
  assert.equal(empty.folders.length, 0);
  assert.equal(empty.excludedCount, 0);
});

test("surfaced folders are capped in count and string length", () => {
  const many = Array.from({ length: SYNC_LIMITS.maxFolders + 5 }, (_, i) => ({
    id: `folder-${i}`,
    label: `label-${i}-${"x".repeat(200)}`,
    path: `/data/${i}`,
  }));
  const shaped = shapeSyncFolders(many);
  assert.equal(shaped.folders.length, SYNC_LIMITS.maxFolders);
  assert.equal(shaped.truncated, true);
  assert.ok(shaped.folders[0].label.length <= SYNC_LIMITS.maxFolderTextChars);
});
