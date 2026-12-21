import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BLENDER_EVAL_CASES,
  BLENDER_TEMPLATES,
  planBlenderJob,
  scoreBlenderEval,
  shapeBlenderResult,
} from "../ui/blender-job.mjs";

const JOB = {
  asset: { path: "Models/owl.blend" },
  frames: 120,
  outputFolder: { path: "Renders/out" },
};

test("the corpus has both splits, covers all templates, and scores 100% on each split", () => {
  for (const split of ["train", "holdout"]) {
    const cases = BLENDER_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreBlenderEval(BLENDER_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
  assert.deepEqual(Object.keys(BLENDER_TEMPLATES), ["turntable", "product-shot", "scene-assembly", "material-swap"]);
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", expected: "deny", ...JOB, note: "deliberately wrong" }];
  const { passed, total, failures } = scoreBlenderEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "allow");
});

test("the plan stages ONE fixed argv and carries the full rendered script for owner review", () => {
  const plan = planBlenderJob(JOB);
  assert.equal(plan.ok, true);
  assert.deepEqual(plan.request.argv, ["blender", "--background", "--python", "Renders/out/athena-blender-job.py"]);
  assert.match(plan.request.scriptText, /import bpy/);
  assert.match(plan.request.scriptText, /Models\/owl\.blend/);
  assert.match(plan.request.scriptText, /scene\.frame_end = 120/);
  assert.equal(plan.request.outputMode, "new-file-only");
  assert.match(plan.disclosure.ownership, /sole property/);
  assert.match(plan.disclosure.ownership, /GPL-compatible/);
});

test("a caller-supplied script is refused in every spelling", () => {
  for (const extra of [
    { script: "import bpy" },
    { PyThOn: "print(1)" },
    { bpy_script: "import bpy" },
    { "custom-script": "import bpy" },
    { code: "import bpy" },
    { argv: ["blender"] },
  ]) {
    const plan = planBlenderJob({ ...JOB, ...extra });
    assert.equal(plan.decision, "deny", JSON.stringify(extra));
    assert.equal(plan.request, null);
  }
});

test("the material swap renders the typed colour as data, never as text", () => {
  const plan = planBlenderJob({
    template: "material-swap",
    assets: [{ path: "Models/chair.blend" }],
    colorHex: "#FFAA00",
    outputFolder: { path: "Renders/out" },
  });
  assert.equal(plan.ok, true);
  assert.deepEqual([...plan.request.colorRgba], [1, 0.6666666666666666, 0, 1]);
  assert.match(plan.request.scriptText, /diffuse_color = \(1, 0\.666/);
  assert.equal(planBlenderJob({ template: "material-swap", assets: [{ path: "Models/chair.blend" }], colorHex: "#FFAA0", outputFolder: { path: "Renders/out" } }).decision, "deny");
});

test("a failed or empty render shapes as an error, never an empty-file success", () => {
  for (const raw of [null, "", "not json", {}, { path: "Renders/out/athena-render.png" }, { path: "Renders/out/athena-render.png", bytes: 0 }]) {
    const shaped = shapeBlenderResult(raw);
    assert.equal(shaped.status, "error", JSON.stringify(raw));
    assert.equal(shaped.output, null);
  }
  const ok = shapeBlenderResult({ path: "Renders/out/athena-render.png", bytes: 48213, frames: 1, template: "product-shot", scriptText: "must not ride along" });
  assert.equal(ok.status, "ok");
  assert.deepEqual(Object.keys(ok.output), ["path", "frames", "template"]);
});

test("Windows drive paths are local files, not schemes (DRIVE-SCHEME-SWEEP-1)", () => {
  assert.equal(planBlenderJob({ ...JOB, asset: { path: "C:/Models/owl.blend" }, outputFolder: { path: "D:/Renders/out" } }).ok, true);
  assert.equal(planBlenderJob({ ...JOB, asset: { path: "C:\\Models\\owl.blend" }, outputFolder: { path: "D:\\Renders\\out" } }).ok, true);
  assert.equal(planBlenderJob({ ...JOB, asset: { path: "https://example.com/owl.blend" } }).ok, false);
  assert.equal(planBlenderJob({ ...JOB, asset: { path: "C:owl.blend" } }).ok, false);
});

test("UNC network paths are refused in both spellings (UNC-SWEEP-1, 2026-12-08)", () => {
  for (const P of ["\\\\evilhost\\share\\", "//evilhost/share/"]) {
  assert.equal(planBlenderJob({ asset: { path: P + "owl.blend" }, outputFolder: { path: "Renders/out" } }).decision, "deny");
  }
});

test("trailing dot/space path segments are refused (TRAILING-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planBlenderJob({ asset: { path: "Models./owl.blend" }, outputFolder: { path: "Renders/out" } }).decision, "deny");
});

test("Windows reserved device names are refused (RESERVED-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planBlenderJob({ asset: { path: "Models/CON.blend" }, outputFolder: { path: "Renders/out" } }).decision, "deny");
});

test("Windows reserved device names padded with spaces before the extension are refused (RESERVED-SPACE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planBlenderJob({ asset: { path: "Models/CON .blend" }, outputFolder: { path: "Renders/out" } }).decision, "deny");
});
test("Windows console device names CONIN$/CONOUT$ are refused (RESERVED-CONSOLE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planBlenderJob({ asset: { path: "Models/CONIN$.blend" }, outputFolder: { path: "Renders/out" } }).decision, "deny");
});
test("Windows-forbidden filename characters in a path segment are refused (INVALID-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planBlenderJob({ asset: { path: "Models/a*b.blend" }, outputFolder: { path: "Renders/out" } }).decision, "deny");
});

test("NTFS alternate data stream paths are refused in any segment (ADS-SWEEP-2, 2026-12-08)", () => {
  assert.equal(planBlenderJob({ asset: { path: "Models:hidden/owl.blend" }, frames: 120, outputFolder: { path: "Renders/out" } }).decision, "deny");
  assert.equal(planBlenderJob({ asset: { path: "Models/owl.blend" }, frames: 120, outputFolder: { path: "Renders:hidden/out" } }).decision, "deny");
});

test("paths carrying control characters are refused (CONTROL-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planBlenderJob({ asset: { path: "Models/ow\u0001l.blend" }, frames: 120, outputFolder: { path: "Renders/out" } }).decision, "deny");
  assert.equal(planBlenderJob({ asset: { path: "Models/owl.blend" }, frames: 120, outputFolder: { path: "Renders/ou\u007ft" } }).decision, "deny");
});

test("a path segment longer than 255 characters is refused, and one of exactly 255 is not (SEGMENT-LENGTH-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planBlenderJob({ asset: { path: `Models/${"a".repeat(256)}.blend` }, frames: 120, outputFolder: { path: "Renders/out" } }).decision, "deny");
  assert.equal(planBlenderJob({ asset: { path: "Models/owl.blend" }, frames: 120, outputFolder: { path: `Renders/${"a".repeat(256)}` } }).decision, "deny");
  assert.equal(planBlenderJob({ asset: { path: `Models/${"a".repeat(249)}.blend` }, frames: 120, outputFolder: { path: "Renders/out" } }).ok, true);
});

test("an expansion spelling in a path is refused (ENV-EXPANSION-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planBlenderJob({ asset: { path: "%USERPROFILE%\\Models\\owl.blend" }, frames: 120, outputFolder: { path: "Renders/out" } }).decision, "deny");
  assert.equal(planBlenderJob({ asset: { path: "Models/owl.blend" }, frames: 120, outputFolder: { path: "$HOME/Renders" } }).decision, "deny");
});
