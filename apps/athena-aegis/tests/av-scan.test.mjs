import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AV_ENGINES,
  AV_EVAL_CASES,
  AV_LIMITS,
  AV_YARA_RULES,
  planAvScan,
  planDefenderStatus,
  scoreAvEval,
  shapeAvScanResult,
  shapeDefenderStatus,
} from "../ui/av-scan.mjs";

const base = { path: "downloads/installer.exe", bytes: 40_000_000 };

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = AV_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreAvEval(AV_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", ...base, expected: "deny", note: "deliberately wrong" }];
  const { passed, total, failures } = scoreAvEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "allow");
});

test("the staged argv is a fixed template per engine, with no destructive flag anywhere", () => {
  const clam = planAvScan(base);
  assert.equal(clam.ok, true);
  assert.deepEqual([...clam.argv], ["clamscan", "--no-summary", "--infected", "downloads/installer.exe"]);
  const yara = planAvScan({ ...base, engine: "yara-x" });
  assert.deepEqual([...yara.argv], ["yr", "scan", AV_YARA_RULES.name, "downloads/installer.exe"]);
  for (const plan of [clam, yara]) {
    for (const flag of ["--remove", "--move", "--copy", "--delete", "--quarantine"]) {
      assert.ok(!plan.argv.includes(flag), `${flag} must never enter a scan argv`);
    }
  }
  for (const engine of AV_ENGINES) {
    assert.equal(planAvScan({ ...base, engine }).ok, true, engine);
  }
});

test("every staged plan discloses: no action on detection, no uploads, efficacy not evaluated", () => {
  const plan = planAvScan(base);
  assert.match(plan.disclosure.actionOnDetection, /never deleted/);
  assert.match(plan.disclosure.uploads, /stay on this device/);
  assert.match(plan.disclosure.efficacy, /not independently evaluated/);
  assert.equal(plan.bounds.timeoutMs, AV_LIMITS.timeoutMs);
  const yara = planAvScan({ ...base, engine: "yara-x" });
  assert.equal(yara.disclosure.rules, AV_YARA_RULES);
  assert.equal(yara.disclosure.rules.pinned, true);
});

test("bounds are proven before the run: bytes and unknowns", () => {
  assert.equal(planAvScan({ ...base, bytes: AV_LIMITS.maxBytes }).ok, true, "at the bound");
  assert.equal(planAvScan({ ...base, bytes: AV_LIMITS.maxBytes + 1 }).decision, "deny", "over the bound");
  assert.equal(planAvScan({ path: base.path }).decision, "deny", "unknown size");
  assert.equal(planAvScan({ ...base, bytes: 0 }).decision, "deny", "zero size");
});

test("a failed or empty scanner report shapes as an error, never as clean", () => {
  for (const report of [null, undefined, {}, { exitCode: 2 }, { exitCode: 1 }, { exitCode: 1, detections: [] }, "clean"]) {
    const shaped = shapeAvScanResult(report);
    assert.equal(shaped.verdict, "error", JSON.stringify(report));
    assert.notEqual(shaped.verdict, "clean");
  }
});

test("a clean verdict requires the engine's own no-detection report", () => {
  const shaped = shapeAvScanResult({ exitCode: 0, detections: [] });
  assert.equal(shaped.verdict, "clean");
  assert.equal(shaped.efficacy, "not independently evaluated");
});

test("detections are reported with action none, capped in count and name length", () => {
  const names = Array.from({ length: AV_LIMITS.maxDetections + 5 }, (_, i) => `Trojan.Test-${i}`);
  const shaped = shapeAvScanResult({ exitCode: 1, detections: names });
  assert.equal(shaped.verdict, "detected");
  assert.equal(shaped.detections.length, AV_LIMITS.maxDetections);
  assert.equal(shaped.truncated, true);
  for (const d of shaped.detections) assert.equal(d.action, "none");
  const long = shapeAvScanResult({ exitCode: 1, detections: ["x".repeat(500)] });
  assert.ok(long.detections[0].name.length <= AV_LIMITS.maxDetectionNameChars);
});

test("the Defender status plan is one fixed read-only probe with no caller input", () => {
  const plan = planDefenderStatus();
  assert.equal(plan.ok, true);
  assert.equal(plan.readOnly, true);
  assert.match(plan.argv.join(" "), /Get-MpComputerStatus/);
  for (const word of ["Set-MpPreference", "Add-MpPreference", "Start-MpScan", "-DisableRealtimeMonitoring"]) {
    assert.ok(!plan.argv.join(" ").includes(word), `${word} must never enter the status probe`);
  }
  assert.match(plan.disclosure.changes, /changes nothing/);
});

test("Defender status shaping: missing fields are null, never assumed on; stale signatures flagged", () => {
  const healthy = shapeDefenderStatus(
    JSON.stringify({ AntivirusEnabled: true, RealTimeProtectionEnabled: true, AntivirusSignatureAge: 1, NISEnabled: true }),
  );
  assert.equal(healthy.status, "ok");
  assert.equal(healthy.antivirusEnabled, true);
  assert.equal(healthy.signatureStale, false);

  const stale = shapeDefenderStatus({ AntivirusEnabled: true, AntivirusSignatureAge: AV_LIMITS.maxSignatureAgeDays + 1 });
  assert.equal(stale.signatureStale, true);
  assert.equal(stale.realTimeProtectionEnabled, null, "unreported protection is unknown, not on");

  const broken = shapeDefenderStatus("not json at all");
  assert.equal(broken.status, "error");
  assert.equal(broken.antivirusEnabled, null);
  assert.equal(broken.signatureStale, null);
});

test("UNC network paths are refused in both spellings (UNC-SWEEP-1, 2026-12-08)", () => {
  for (const P of ["\\\\evilhost\\share\\", "//evilhost/share/"]) {
  assert.equal(planAvScan({ path: P + "installer.exe", bytes: 1000 }).decision, "deny");
  }
});

test("NTFS alternate-data-stream paths are refused (ADS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planAvScan({ path: "docs/installer.exe:hidden", bytes: 1000 }).decision, "deny");
  assert.equal(planAvScan({ path: "docs:secret/installer.exe", bytes: 1000 }).decision, "deny");
});

test("trailing dot/space path segments are refused (TRAILING-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planAvScan({ path: "downloads/installer.exe.", bytes: 1000 }).decision, "deny");
  assert.equal(planAvScan({ path: "downloads /installer.exe", bytes: 1000 }).decision, "deny");
});

test("Windows reserved device names are refused (RESERVED-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planAvScan({ path: "downloads/NUL", bytes: 1000 }).decision, "deny");
  assert.equal(planAvScan({ path: "downloads/con.txt", bytes: 1000 }).decision, "deny");
});

test("Windows reserved device names padded with spaces before the extension are refused (RESERVED-SPACE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planAvScan({ path: "downloads/NUL .txt", bytes: 1000 }).decision, "deny");
});
test("Windows console device names CONIN$/CONOUT$ are refused (RESERVED-CONSOLE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planAvScan({ path: "downloads/CONIN$.txt", bytes: 1000 }).decision, "deny");
});
test("Windows-forbidden filename characters in a path segment are refused (INVALID-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planAvScan({ path: "downloads/a*b.txt", bytes: 1000 }).decision, "deny");
});

test("a path segment longer than 255 characters is refused (SEGMENT-LENGTH-SWEEP-1, 2026-12-08)", () => {
  const plan = planAvScan({ path: `downloads/${"a".repeat(256)}.exe`, bytes: 40_000_000 });
  assert.equal(plan.decision, "deny");
  assert.ok(plan.reasons.join(" ").includes("255"), plan.reasons.join(" "));
});

test("an expansion spelling in a path is refused (ENV-EXPANSION-SWEEP-1, 2026-12-08)", () => {
  const plan = planAvScan({ path: "%USERPROFILE%\\Downloads\\a.exe", bytes: 40_000_000 });
  assert.equal(plan.decision, "deny");
  assert.ok(plan.reasons.join(" ").includes("expansion spelling"), plan.reasons.join(" "));
});
