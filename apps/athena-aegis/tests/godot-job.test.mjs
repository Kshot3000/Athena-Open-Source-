import { test } from "node:test";
import assert from "node:assert/strict";
import {
  GODOT_EVAL_CASES,
  GODOT_PLATFORMS,
  GODOT_TEMPLATES,
  planGodotJob,
  scoreGodotEval,
  shapeGodotResult,
} from "../ui/godot-job.mjs";

const JOB = {
  projectFolder: { path: "Games/owl-quest" },
  outputFolder: { path: "Builds/out" },
};

test("the corpus has both splits, covers all templates, and scores 100% on each split", () => {
  for (const split of ["train", "holdout"]) {
    const cases = GODOT_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreGodotEval(GODOT_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
  assert.deepEqual(Object.keys(GODOT_TEMPLATES), ["release-export", "debug-export", "pack-export"]);
  assert.deepEqual(Object.keys(GODOT_PLATFORMS), ["windows", "linux", "macos", "web", "android"]);
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", expected: "deny", ...JOB, note: "deliberately wrong" }];
  const { passed, total, failures } = scoreGodotEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "allow");
});

test("the plan stages ONE fixed argv with the pinned preset and a derived output name", () => {
  const plan = planGodotJob(JOB);
  assert.equal(plan.ok, true);
  assert.deepEqual(plan.request.argv, [
    "godot", "--headless", "--path", "Games/owl-quest",
    "--export-release", "Windows Desktop", "Builds/out/athena-windows-release-export.exe",
  ]);
  assert.equal(plan.request.preset, "Windows Desktop");
  assert.equal(plan.request.outputMode, "new-file-only");
});

test("each template maps to its one export flag and the pack export derives a .pck", () => {
  const debug = planGodotJob({ ...JOB, template: "debug-export", platform: "linux" });
  assert.equal(debug.request.argv[4], "--export-debug");
  assert.equal(debug.request.argv[5], "Linux");
  assert.ok(debug.request.outputFile.endsWith(".x86_64"));
  const pack = planGodotJob({ ...JOB, template: "pack-export", platform: "android" });
  assert.equal(pack.request.argv[4], "--export-pack");
  assert.ok(pack.request.outputFile.endsWith(".pck"));
});

test("the disclosure states owner-installed templates and the MIT note", () => {
  const plan = planGodotJob(JOB);
  assert.match(plan.disclosure.templates, /installed by the owner/);
  assert.match(plan.disclosure.license, /MIT/);
  assert.match(plan.disclosure.reads, /never modified/);
  assert.match(plan.disclosure.efficacy, /HARNESS-GAP-TOOLS-6/);
});

test("caller flags, scripts and preset text are refused in every spelling", () => {
  for (const bad of [
    { args: ["--x"] }, { flags: "--x" }, { command: "godot" },
    { script: "x" }, { gdscript: "extends Node" }, { GDScript: "extends Node" },
    { preset: "Mine" }, { export_preset: "Windows Desktop" },
    { "extra-flags": "--check-only" }, { outputFile: "x.exe" },
  ]) {
    const plan = planGodotJob({ ...JOB, ...bad });
    assert.equal(plan.decision, "deny", JSON.stringify(bad));
  }
});

test("output staged into the project folder is refused — the project is read-only", () => {
  const plan = planGodotJob({ projectFolder: { path: "Games/owl-quest" }, outputFolder: { path: "Games/owl-quest" } });
  assert.equal(plan.decision, "deny");
  assert.match(plan.reasons[0], /read, never written/);
});

test("a failed or empty export shapes as an error, never a success", () => {
  for (const raw of [null, "", "not json", {}, { path: "Builds/out/x.exe" }, { path: "Builds/out/x.exe", bytes: 0 }]) {
    const shaped = shapeGodotResult(raw);
    assert.equal(shaped.status, "error", JSON.stringify(raw));
    assert.equal(shaped.output, null);
  }
  const ok = shapeGodotResult({ path: "Builds/out/athena-windows-release-export.exe", bytes: 4096, platform: "windows", template: "release-export" });
  assert.equal(ok.status, "ok");
  assert.equal(ok.output.platform, "windows");
});

test("Windows drive paths are local files, not schemes (DRIVE-SCHEME-SWEEP-1)", () => {
  assert.equal(planGodotJob({ projectFolder: { path: "C:/Games/owl-quest" }, outputFolder: { path: "D:/Builds/out" } }).ok, true);
  assert.equal(planGodotJob({ projectFolder: { path: "C:\\Games\\owl-quest" }, outputFolder: { path: "D:\\Builds\\out" } }).ok, true);
  assert.equal(planGodotJob({ ...JOB, projectFolder: { path: "https://example.com/owl-quest" } }).ok, false);
});

test("UNC network paths are refused in both spellings (UNC-SWEEP-1, 2026-12-08)", () => {
  for (const P of ["\\\\evilhost\\share\\", "//evilhost/share/"]) {
  assert.equal(planGodotJob({ projectFolder: { path: P + "owl-quest" }, outputFolder: { path: "Builds/out" } }).decision, "deny");
  }
});

test("NTFS alternate-data-stream paths are refused (ADS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planGodotJob({ projectFolder: { path: "docs/owl-quest:hidden" }, outputFolder: { path: "Builds/out" } }).decision, "deny");
});

test("trailing dot/space path segments are refused (TRAILING-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planGodotJob({ projectFolder: { path: "Games/owl-quest." }, outputFolder: { path: "Builds/out" } }).decision, "deny");
});

test("Windows reserved device names are refused (RESERVED-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planGodotJob({ projectFolder: { path: "Games/NUL" }, outputFolder: { path: "Builds/out" } }).decision, "deny");
});

test("Windows reserved device names padded with spaces before the extension are refused (RESERVED-SPACE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planGodotJob({ projectFolder: { path: "Games/NUL .txt" }, outputFolder: { path: "Builds/out" } }).decision, "deny");
});
test("Windows console device names CONIN$/CONOUT$ are refused (RESERVED-CONSOLE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planGodotJob({ projectFolder: { path: "Games/CONIN$.txt" }, outputFolder: { path: "Builds/out" } }).decision, "deny");
});
test("Windows-forbidden filename characters in a path segment are refused (INVALID-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planGodotJob({ projectFolder: { path: "Games/a*b.txt" }, outputFolder: { path: "Builds/out" } }).decision, "deny");
});

test("paths carrying control characters are refused (CONTROL-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planGodotJob({ projectFolder: { path: "docs/owl-\u0001quest" }, outputFolder: { path: "Builds/out" } }).decision, "deny");
});

test("a path segment longer than 255 characters is refused (SEGMENT-LENGTH-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planGodotJob({ projectFolder: { path: `docs/${"a".repeat(256)}` }, outputFolder: { path: "Builds/out" } }).decision, "deny");
});

test("an expansion spelling in a path is refused (ENV-EXPANSION-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planGodotJob({ projectFolder: { path: "%USERPROFILE%\\game" }, outputFolder: { path: "Builds/out" } }).decision, "deny");
});
