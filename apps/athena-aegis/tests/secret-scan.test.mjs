import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SCAN_EVAL_CASES,
  SCAN_FINDINGS_EXIT_CODE,
  SCAN_LIMITS,
  planSecretScan,
  scoreScanEval,
  shapeSecretScanResult,
} from "../ui/secret-scan.mjs";

const base = { path: "projects/athena-app", bytes: 120_000_000, isDirectory: true };

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = SCAN_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreScanEval(SCAN_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", ...base, expected: "deny", note: "deliberately wrong" }];
  const { passed, total, failures } = scoreScanEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "allow");
});

test("the staged argv is a fixed template: redacted, JSON to stdout, no caller flags or config", () => {
  const plan = planSecretScan(base);
  assert.equal(plan.ok, true);
  assert.deepEqual(
    [...plan.argv],
    [
      "gitleaks",
      "detect",
      "--source",
      "projects/athena-app",
      "--no-git",
      "--redact",
      "--report-format",
      "json",
      "--report-path",
      "-",
      "--exit-code",
      String(SCAN_FINDINGS_EXIT_CODE),
    ],
  );
  assert.ok(!plan.argv.includes("-c") && !plan.argv.includes("--config"), "no caller config ever enters the argv");
});

test("URL spellings are refused, a Windows drive path is not a URL", () => {
  for (const p of ["https://github.com/o/r", "http://x/r", "file:///home/o/r", "git://x/r"]) {
    assert.equal(planSecretScan({ ...base, path: p }).decision, "deny", p);
  }
  assert.equal(planSecretScan({ ...base, path: "C:\\Users\\owner\\repo" }).ok, true);
});

test("bounds are proven before the run: per-kind caps and unknowns", () => {
  assert.equal(planSecretScan({ path: "notes/a.md", bytes: SCAN_LIMITS.maxFileBytes }).ok, true, "file at the bound");
  assert.equal(
    planSecretScan({ path: "notes/a.md", bytes: SCAN_LIMITS.maxFileBytes + 1 }).decision,
    "deny",
    "file over the bound",
  );
  assert.equal(planSecretScan({ ...base, bytes: SCAN_LIMITS.maxTreeBytes }).ok, true, "tree at the bound");
  assert.equal(planSecretScan({ ...base, bytes: SCAN_LIMITS.maxTreeBytes + 1 }).decision, "deny", "tree over the bound");
  assert.equal(planSecretScan({ path: base.path }).decision, "deny", "unknown size");
  const plan = planSecretScan(base);
  assert.equal(plan.bounds.bytes, 120_000_000);
  assert.equal(plan.bounds.maxBytes, SCAN_LIMITS.maxTreeBytes);
  assert.equal(plan.bounds.isDirectory, true);
});

test("the gate decides: sensitive targets denied, ask stages without running", () => {
  const denied = planSecretScan({ path: "keys/id_rsa", bytes: 3_400 });
  assert.equal(denied.decision, "deny");
  assert.equal(denied.argv, null);
  const ask = planSecretScan({ ...base, permissions: { "file-read": "ask" } });
  assert.equal(ask.decision, "ask");
  assert.equal(ask.status, "needs-confirmation");
  assert.ok(ask.argv, "argv is staged for display");
});

const CANARY = "AKIA-CANARY-SECRET-VALUE-12345";

function rawReport() {
  return JSON.stringify([
    {
      RuleID: "aws-access-key",
      File: "src/config.js",
      StartLine: 42,
      Secret: CANARY,
      Match: `key = "${CANARY}"`,
      Fingerprint: `src/config.js:aws-access-key:42:${CANARY}`,
    },
  ]);
}

test("shaped findings are redacted: rule, file and line only — the secret never survives shaping", () => {
  const shaped = shapeSecretScanResult({ exitCode: 0, stdout: rawReport() });
  assert.equal(shaped.status, "findings");
  assert.equal(shaped.count, 1);
  assert.deepEqual({ ...shaped.findings[0] }, { rule: "aws-access-key", file: "src/config.js", line: 42 });
  assert.ok(!JSON.stringify(shaped).includes(CANARY), "the canary value appears nowhere in the shaped result");
});

test("a parsed empty report is clean; scanner error is never clean", () => {
  const clean = shapeSecretScanResult({ exitCode: 0, stdout: "[]" });
  assert.equal(clean.status, "clean");
  assert.equal(clean.count, 0);

  for (const bad of [
    { exitCode: 2, stdout: "[]" },
    { exitCode: 1, stdout: rawReport() },
    { exitCode: 0, stdout: "not json" },
    { exitCode: 0, stdout: "{}" },
    { exitCode: 0 },
    {},
  ]) {
    const shaped = shapeSecretScanResult(bad);
    assert.equal(shaped.status, "error", JSON.stringify(bad));
    assert.equal(shaped.findings, null);
    assert.ok(shaped.reason.length > 0, "the error says why");
  }
});

test("shaped findings are capped with an honest truncated flag", () => {
  const many = JSON.stringify(
    Array.from({ length: SCAN_LIMITS.maxFindings + 5 }, (_, i) => ({
      RuleID: "generic-api-key",
      File: `f${i}.js`,
      StartLine: i + 1,
      Secret: CANARY,
    })),
  );
  const shaped = shapeSecretScanResult({ exitCode: 0, stdout: many });
  assert.equal(shaped.status, "findings");
  assert.equal(shaped.count, SCAN_LIMITS.maxFindings + 5);
  assert.equal(shaped.findings.length, SCAN_LIMITS.maxFindings);
  assert.equal(shaped.truncated, true);
  assert.ok(!JSON.stringify(shaped).includes(CANARY));
});

test("UNC network paths are refused in both spellings (UNC-SWEEP-1, 2026-12-08)", () => {
  for (const P of ["\\\\evilhost\\share\\", "//evilhost/share/"]) {
  assert.equal(planSecretScan({ path: P + "repo", bytes: 1000, isDirectory: true }).decision, "deny");
  }
});

test("NTFS alternate-data-stream paths are refused (ADS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSecretScan({ path: "docs/repo:hidden", bytes: 1000, isDirectory: true }).decision, "deny");
});

test("trailing dot/space path segments are refused (TRAILING-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSecretScan({ path: "projects/athena-app.", bytes: 1000, isDirectory: true }).decision, "deny");
});

test("Windows reserved device names are refused (RESERVED-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSecretScan({ path: "projects/AUX", bytes: 1000, isDirectory: true }).decision, "deny");
});

test("Windows reserved device names padded with spaces before the extension are refused (RESERVED-SPACE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSecretScan({ path: "projects/AUX .txt", bytes: 1000, isDirectory: true }).decision, "deny");
});
test("Windows console device names CONIN$/CONOUT$ are refused (RESERVED-CONSOLE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSecretScan({ path: "projects/CONIN$.txt", bytes: 1000, isDirectory: true }).decision, "deny");
});
test("Windows-forbidden filename characters in a path segment are refused (INVALID-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSecretScan({ path: "projects/a*b.txt", bytes: 1000, isDirectory: true }).decision, "deny");
});

test("a path segment longer than 255 characters is refused (SEGMENT-LENGTH-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSecretScan({ ...base, path: `notes/${"a".repeat(256)}.md` }).decision, "deny");
});

test("an expansion spelling in a path is refused (ENV-EXPANSION-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSecretScan({ ...base, path: "%USERPROFILE%\\notes\\a.md" }).decision, "deny");
});
