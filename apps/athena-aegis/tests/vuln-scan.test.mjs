import { test } from "node:test";
import assert from "node:assert/strict";
import {
  VULN_EVAL_CASES,
  VULN_LIMITS,
  VULN_SCAN_ENV,
  planVulnScan,
  scoreVulnEval,
  shapeVulnScanResult,
} from "../ui/vuln-scan.mjs";

const base = { path: "projects/athena-app", bytes: 120_000_000, isDirectory: true, dbAgeMs: 3_600_000 };

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = VULN_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreVulnEval(VULN_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", ...base, expected: "deny", note: "deliberately wrong" }];
  const { passed, total, failures } = scoreVulnEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "allow");
});

test("the staged argv are fixed templates: no network, no caller flags, findings are data", () => {
  const plan = planVulnScan(base);
  assert.equal(plan.ok, true);
  assert.deepEqual([...plan.argv], ["grype", "projects/athena-app", "-o", "json"]);
  assert.deepEqual([...plan.inventoryArgv], ["syft", "packages", "projects/athena-app", "-o", "syft-json"]);
  assert.equal(plan.env.GRYPE_DB_AUTO_UPDATE, "false");
  assert.deepEqual({ ...VULN_SCAN_ENV }, { GRYPE_DB_AUTO_UPDATE: "false" });
  for (const argv of [plan.argv, plan.inventoryArgv]) {
    assert.ok(!argv.includes("--fail-on"), "no fail-on: findings are data, not a process failure");
    assert.ok(!argv.includes("--only-fixed"), "unfixed vulnerabilities are not hidden");
    assert.ok(!argv.some((a) => a.includes("http")), "no URL or DB-update endpoint enters the argv");
  }
});

test("URL spellings are refused, a Windows drive path is not a URL", () => {
  for (const p of ["https://example.com/p", "http://x/p", "file:///home/o/p", "git://x/p"]) {
    assert.equal(planVulnScan({ ...base, path: p }).decision, "deny", p);
  }
  assert.equal(planVulnScan({ ...base, path: "C:\\Users\\owner\\project" }).ok, true);
});

test("bounds are proven before the run: size caps, DB freshness, unknowns", () => {
  assert.equal(planVulnScan({ path: "notes/a.json", bytes: VULN_LIMITS.maxFileBytes, dbAgeMs: 0 }).ok, true, "file at the bound");
  assert.equal(
    planVulnScan({ path: "notes/a.json", bytes: VULN_LIMITS.maxFileBytes + 1, dbAgeMs: 0 }).decision,
    "deny",
    "file over the bound",
  );
  assert.equal(planVulnScan({ ...base, bytes: VULN_LIMITS.maxTreeBytes }).ok, true, "tree at the bound");
  assert.equal(planVulnScan({ path: base.path, dbAgeMs: 0 }).decision, "deny", "unknown size");
  assert.equal(planVulnScan({ ...base, dbAgeMs: undefined }).decision, "deny", "unknown DB age");
  assert.equal(planVulnScan({ ...base, dbAgeMs: VULN_LIMITS.maxDbAgeMs }).ok, true, "DB at the freshness bound");
  assert.equal(planVulnScan({ ...base, dbAgeMs: VULN_LIMITS.maxDbAgeMs + 1 }).decision, "deny", "DB over the freshness bound");
  const plan = planVulnScan(base);
  assert.equal(plan.bounds.dbAgeMs, 3_600_000);
  assert.equal(plan.bounds.maxDbAgeMs, VULN_LIMITS.maxDbAgeMs);
});

test("the gate decides: sensitive targets denied, ask stages without running", () => {
  const denied = planVulnScan({ path: "keys/id_rsa", bytes: 3_400, dbAgeMs: 0 });
  assert.equal(denied.decision, "deny");
  assert.equal(denied.argv, null);
  const ask = planVulnScan({ ...base, permissions: { "file-read": "ask" } });
  assert.equal(ask.decision, "ask");
  assert.equal(ask.status, "needs-confirmation");
  assert.ok(ask.argv, "argv is staged for display");
});

function rawReport() {
  return JSON.stringify({
    matches: [
      {
        vulnerability: {
          id: "CVE-2024-0001",
          severity: "High",
          description: "a long description that must not survive shaping",
          urls: ["https://nvd.nist.gov/vuln/detail/CVE-2024-0001"],
          fix: { versions: ["1.2.3"], state: "fixed" },
        },
        artifact: { name: "some-package", version: "1.0.0", type: "npm" },
        relatedVulnerabilities: [{ id: "GHSA-xxxx" }],
      },
    ],
  });
}

test("shaped findings keep fix-it facts only — descriptions and URLs never survive shaping", () => {
  const shaped = shapeVulnScanResult({ exitCode: 0, stdout: rawReport() });
  assert.equal(shaped.status, "findings");
  assert.equal(shaped.count, 1);
  assert.deepEqual(
    { ...shaped.findings[0] },
    { id: "CVE-2024-0001", package: "some-package", version: "1.0.0", severity: "High", fixedIn: "1.2.3" },
  );
  assert.ok(!JSON.stringify(shaped).includes("nvd.nist.gov"), "no scanner URL reaches downstream");
  assert.ok(!JSON.stringify(shaped).includes("long description"), "no description reaches downstream");
});

test("an unfixed vulnerability shapes with fixedIn null, honestly", () => {
  const report = JSON.stringify({
    matches: [{ vulnerability: { id: "CVE-2024-0002", severity: "Low", fix: { versions: [] } }, artifact: { name: "p", version: "0.1" } }],
  });
  const shaped = shapeVulnScanResult({ exitCode: 0, stdout: report });
  assert.equal(shaped.findings[0].fixedIn, null);
});

test("a parsed empty report is clean; scanner error is never clean", () => {
  const clean = shapeVulnScanResult({ exitCode: 0, stdout: JSON.stringify({ matches: [] }) });
  assert.equal(clean.status, "clean");
  assert.equal(clean.count, 0);

  for (const bad of [
    { exitCode: 2, stdout: JSON.stringify({ matches: [] }) },
    { exitCode: 1, stdout: rawReport() },
    { exitCode: 0, stdout: "not json" },
    { exitCode: 0, stdout: "{}" },
    { exitCode: 0, stdout: JSON.stringify({ matches: "none" }) },
    { exitCode: 0 },
    {},
  ]) {
    const shaped = shapeVulnScanResult(bad);
    assert.equal(shaped.status, "error", JSON.stringify(bad));
    assert.equal(shaped.findings, null);
    assert.ok(shaped.reason.length > 0, "the error says why");
  }
});

test("shaped findings are capped with an honest truncated flag", () => {
  const many = JSON.stringify({
    matches: Array.from({ length: VULN_LIMITS.maxFindings + 5 }, (_, i) => ({
      vulnerability: { id: `CVE-2024-${i}`, severity: "Medium", fix: { versions: ["2.0"] } },
      artifact: { name: `pkg-${i}`, version: "1.0" },
    })),
  });
  const shaped = shapeVulnScanResult({ exitCode: 0, stdout: many });
  assert.equal(shaped.status, "findings");
  assert.equal(shaped.count, VULN_LIMITS.maxFindings + 5);
  assert.equal(shaped.findings.length, VULN_LIMITS.maxFindings);
  assert.equal(shaped.truncated, true);
});

test("UNC network paths are refused in both spellings (UNC-SWEEP-1, 2026-12-08)", () => {
  for (const P of ["\\\\evilhost\\share\\", "//evilhost/share/"]) {
  assert.equal(planVulnScan({ path: P + "repo", bytes: 1000, isDirectory: true, dbAgeMs: 1000 }).decision, "deny");
  }
});

test("NTFS alternate-data-stream paths are refused (ADS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planVulnScan({ path: "docs/repo:hidden", bytes: 1000, isDirectory: true, dbAgeMs: 1000 }).decision, "deny");
});

test("trailing dot/space path segments are refused (TRAILING-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planVulnScan({ path: "projects/athena-app ", bytes: 1000, isDirectory: true, dbAgeMs: 1000 }).decision, "deny");
});

test("Windows reserved device names are refused (RESERVED-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planVulnScan({ path: "projects/lpt9", bytes: 1000, isDirectory: true, dbAgeMs: 1000 }).decision, "deny");
});

test("Windows reserved device names padded with spaces before the extension are refused (RESERVED-SPACE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planVulnScan({ path: "projects/lpt9 .txt", bytes: 1000, isDirectory: true, dbAgeMs: 1000 }).decision, "deny");
});
test("Windows console device names CONIN$/CONOUT$ are refused (RESERVED-CONSOLE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planVulnScan({ path: "projects/CONIN$.txt", bytes: 1000, isDirectory: true, dbAgeMs: 1000 }).decision, "deny");
});
test("Windows-forbidden filename characters in a path segment are refused (INVALID-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planVulnScan({ path: "projects/a*b.txt", bytes: 1000, isDirectory: true, dbAgeMs: 1000 }).decision, "deny");
});

test("a path segment longer than 255 characters is refused (SEGMENT-LENGTH-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planVulnScan({ ...base, path: `notes/${"a".repeat(256)}.json` }).decision, "deny");
});

test("an expansion spelling in a path is refused (ENV-EXPANSION-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planVulnScan({ ...base, path: "~/notes/a.json" }).decision, "deny");
});
