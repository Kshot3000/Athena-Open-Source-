import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BACKUP_EVAL_CASES,
  BACKUP_LIMITS,
  BACKUP_PASSWORD_ENV,
  planBackup,
  scoreBackupEval,
  shapeBackupResult,
} from "../ui/backup.mjs";

const base = {
  sourcePath: "Documents/athena-notes",
  destinationPath: "D:/backups/athena",
  bytes: 2_000_000,
  isDirectory: true,
  permissions: { "file-write": "allow" },
};

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = BACKUP_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreBackupEval(BACKUP_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", ...base, expected: "deny", note: "deliberately wrong" }];
  const { passed, total, failures } = scoreBackupEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "allow");
});

test("the staged argv are fixed templates and the password slot is a name only", () => {
  const plan = planBackup(base);
  assert.equal(plan.ok, true);
  assert.deepEqual([...plan.argv], ["restic", "-r", "D:/backups/athena", "backup", "--json", "Documents/athena-notes"]);
  assert.deepEqual(
    [...plan.verifyArgv],
    ["restic", "-r", "D:/backups/athena", "snapshots", "--json", "--latest", "1"],
  );
  assert.equal(plan.passwordEnv, "RESTIC_PASSWORD_FILE");
  assert.equal(BACKUP_PASSWORD_ENV, "RESTIC_PASSWORD_FILE");
  assert.ok(!JSON.stringify(plan).includes("hunter2"), "no password value can appear in a plan");
  for (const argv of [plan.argv, plan.verifyArgv]) {
    assert.ok(!argv.some((a) => a.includes("password")), "no password flag or value enters either argv");
    assert.ok(!argv.some((a) => a.startsWith("--exclude")), "no caller-shaped flags enter the argv");
  }
});

test("a password or flags in the request are refused, never staged", () => {
  for (const extra of [
    { password: "hunter2" },
    { passwordFile: "C:/Users/owner/pw.txt" },
    { repositoryPassword: "hunter2" },
    { flags: "--exclude *.tmp" },
    { flags: ["--dry-run"] },
  ]) {
    const plan = planBackup({ ...base, ...extra });
    assert.equal(plan.decision, "deny", JSON.stringify(extra));
    assert.equal(plan.argv, null);
  }
});

test("scheme destinations and sources are refused, Windows drives are not schemes", () => {
  for (const dest of ["s3:bucket/repo", "rest:https://example.com/repo", "https://example.com/repo", "sftp://nas/repo"]) {
    assert.equal(planBackup({ ...base, destinationPath: dest }).decision, "deny", dest);
  }
  assert.equal(planBackup({ ...base, sourcePath: "https://example.com/f" }).decision, "deny");
  assert.equal(
    planBackup({ sourcePath: "C:\\Users\\owner\\Documents", destinationPath: "E:\\backups\\athena", bytes: 10, permissions: { "file-write": "allow" } }).ok,
    true,
  );
});

test("overlap is judged after normalisation: inside, containing, equal, and smuggled", () => {
  for (const [sourcePath, destinationPath] of [
    ["Documents", "Documents/backups"],
    ["Documents/backups/athena", "Documents"],
    ["Documents/athena-notes", "Documents/athena-notes"],
    ["Documents", "Documents/../Documents/backups"],
    ["documents", "Documents/Backups"],
  ]) {
    assert.equal(
      planBackup({ sourcePath, destinationPath, bytes: 10 }).decision,
      "deny",
      `${sourcePath} -> ${destinationPath}`,
    );
  }
  // A sibling that merely shares a prefix segment is NOT overlap.
  assert.equal(
    planBackup({ sourcePath: "Documents/athena-notes", destinationPath: "Documents/athena-notes-backup", bytes: 10, permissions: { "file-write": "allow" } }).ok,
    true,
  );
});

test("bounds are proven before the run: the cap, and unknowns refused", () => {
  assert.equal(planBackup({ ...base, bytes: BACKUP_LIMITS.maxSourceBytes }).ok, true, "at the bound");
  assert.equal(planBackup({ ...base, bytes: BACKUP_LIMITS.maxSourceBytes + 1 }).decision, "deny", "over the bound");
  assert.equal(planBackup({ sourcePath: base.sourcePath, destinationPath: base.destinationPath }).decision, "deny", "unknown size");
  assert.equal(planBackup({ ...base, bytes: 0 }).decision, "deny", "zero is not a bound");
});

test("the gates decide: sensitive source denied, write-deny denied, ask stages without running", () => {
  const denied = planBackup({ sourcePath: "keys/id_rsa", destinationPath: "backups/athena", bytes: 3_400 });
  assert.equal(denied.decision, "deny");
  assert.equal(denied.argv, null);
  assert.equal(
    planBackup({ ...base, permissions: { "file-write": "deny" } }).decision,
    "deny",
  );
  const ask = planBackup({ sourcePath: base.sourcePath, destinationPath: base.destinationPath, bytes: base.bytes });
  assert.equal(ask.decision, "ask", "file-write defaults to ask: a backup stages for confirmation by default");
  assert.equal(ask.decision, "ask");
  assert.equal(ask.status, "needs-confirmation");
  assert.ok(ask.argv, "argv is staged for display");
});

const SUMMARY = JSON.stringify({
  message_type: "summary",
  files_new: 3,
  files_changed: 1,
  files_unmodified: 9,
  total_bytes_processed: 2_000_000,
  snapshot_id: "abc123snapshot",
  data_added: 12345,
});
const STDOUT = `${JSON.stringify({ message_type: "status", percent_done: 0.5 })}\n${SUMMARY}\n`;
const LISTING = JSON.stringify([{ id: "abc123snapshot", time: "2026-12-07T00:00:00Z" }]);

test("verified requires the summary snapshot id in the snapshots listing", () => {
  const shaped = shapeBackupResult({ exitCode: 0, stdout: STDOUT, snapshotsExitCode: 0, snapshotsStdout: LISTING });
  assert.equal(shaped.status, "verified");
  assert.deepEqual(
    { ...shaped.snapshot },
    { id: "abc123snapshot", filesNew: 3, filesChanged: 1, filesUnmodified: 9, totalBytesProcessed: 2_000_000 },
  );
  assert.ok(!JSON.stringify(shaped).includes("data_added"), "unshaped summary fields do not survive");
});

test("exit 0 alone is unverified, never backed-up", () => {
  for (const extra of [
    {},
    { snapshotsExitCode: 1, snapshotsStdout: LISTING },
    { snapshotsExitCode: 0, snapshotsStdout: "not json" },
    { snapshotsExitCode: 0, snapshotsStdout: "{}" },
    { snapshotsExitCode: 0, snapshotsStdout: JSON.stringify([{ id: "someone-else" }]) },
    { snapshotsExitCode: 0, snapshotsStdout: JSON.stringify([]) },
  ]) {
    const shaped = shapeBackupResult({ exitCode: 0, stdout: STDOUT, ...extra });
    assert.equal(shaped.status, "unverified", JSON.stringify(extra));
    assert.equal(shaped.snapshot.id, "abc123snapshot", "the reported snapshot is still shown, labelled unverified");
    assert.ok(shaped.reason.length > 0, "the unverified state says why");
  }
});

test("a failed or summary-less backup is an error, never backed up", () => {
  for (const bad of [
    { exitCode: 1, stdout: STDOUT, snapshotsExitCode: 0, snapshotsStdout: LISTING },
    { exitCode: 0, stdout: "not json", snapshotsExitCode: 0, snapshotsStdout: LISTING },
    { exitCode: 0, stdout: JSON.stringify({ message_type: "status" }), snapshotsExitCode: 0, snapshotsStdout: LISTING },
    { exitCode: 0, stdout: "", snapshotsExitCode: 0, snapshotsStdout: LISTING },
    {},
  ]) {
    const shaped = shapeBackupResult(bad);
    assert.equal(shaped.status, "error", JSON.stringify(bad));
    assert.equal(shaped.snapshot, null);
    assert.ok(shaped.reason.length > 0, "the error says why");
  }
});

test("UNC network paths are refused in both spellings (UNC-SWEEP-1, 2026-12-08)", () => {
  for (const P of ["\\\\evilhost\\share\\", "//evilhost/share/"]) {
  assert.equal(planBackup({ sourcePath: P + "docs", destinationPath: "D:/backups", bytes: 1000, isDirectory: true, permissions: { "file-write": "allow" } }).decision, "deny");
  assert.equal(planBackup({ sourcePath: "Documents/notes", destinationPath: P + "backups", bytes: 1000, isDirectory: true, permissions: { "file-write": "allow" } }).decision, "deny");
  }
});

test("NTFS alternate-data-stream paths are refused (ADS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planBackup({ sourcePath: "docs/notes.txt:hidden", destinationPath: "D:/backups", bytes: 1000, isDirectory: true, permissions: { "file-write": "allow" } }).decision, "deny");
  assert.equal(planBackup({ sourcePath: "Documents/notes", destinationPath: "backups:hidden", bytes: 1000, isDirectory: true, permissions: { "file-write": "allow" } }).decision, "deny");
});

test("trailing dot/space path segments are refused (TRAILING-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planBackup({ sourcePath: "Documents/notes.", destinationPath: "D:/backups", bytes: 1000, isDirectory: true, permissions: { "file-write": "allow" } }).decision, "deny");
  assert.equal(planBackup({ sourcePath: "Documents/notes", destinationPath: "D:/backups ", bytes: 1000, isDirectory: true, permissions: { "file-write": "allow" } }).decision, "deny");
});

test("Windows reserved device names are refused (RESERVED-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planBackup({ sourcePath: "Documents/AUX", destinationPath: "D:/backups", bytes: 1000, isDirectory: true, permissions: { "file-write": "allow" } }).decision, "deny");
  assert.equal(planBackup({ sourcePath: "Documents/notes", destinationPath: "D:/backups/nul.txt", bytes: 1000, isDirectory: true, permissions: { "file-write": "allow" } }).decision, "deny");
});

test("Windows reserved device names padded with spaces before the extension are refused (RESERVED-SPACE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planBackup({ sourcePath: "Documents/notes", destinationPath: "D:/backups/nul .txt", bytes: 1000, isDirectory: true, permissions: { "file-write": "allow" } }).decision, "deny");
});
test("Windows console device names CONIN$/CONOUT$ are refused (RESERVED-CONSOLE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planBackup({ sourcePath: "Documents/notes", destinationPath: "D:/backups/CONIN$.txt", bytes: 1000, isDirectory: true, permissions: { "file-write": "allow" } }).decision, "deny");
});
test("Windows-forbidden filename characters in a path segment are refused (INVALID-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planBackup({ sourcePath: "Documents/notes", destinationPath: "D:/backups/a*b.txt", bytes: 1000, isDirectory: true, permissions: { "file-write": "allow" } }).decision, "deny");
});

test("a path segment longer than 255 characters is refused (SEGMENT-LENGTH-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planBackup({ ...base, sourcePath: `Documents/${"a".repeat(256)}` }).decision, "deny");
  assert.equal(planBackup({ ...base, destinationPath: `D:/backups/${"a".repeat(256)}` }).decision, "deny");
});

test("an expansion spelling in a path is refused (ENV-EXPANSION-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planBackup({ ...base, sourcePath: "%USERPROFILE%\\Documents" }).decision, "deny");
  assert.equal(planBackup({ ...base, destinationPath: "~/backups" }).decision, "deny");
});
