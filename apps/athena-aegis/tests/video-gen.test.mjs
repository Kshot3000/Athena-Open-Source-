import { test } from "node:test";
import assert from "node:assert/strict";
import {
  VIDEO_EVAL_CASES,
  VIDEO_MODELS,
  VIDEO_TEMPLATES,
  planVideoGen,
  planVideoRender,
  scoreVideoEval,
  shapeRenderResult,
  shapeVideoResult,
} from "../ui/video-gen.mjs";

const GEN = {
  endpoint: "http://127.0.0.1:8188",
  prompt: "waves over dark water under a marble temple",
  gpuProfile: { vramGb: 24 },
  outputFolder: { path: "Videos/Athena" },
};

const RENDER = {
  clips: [{ path: "Videos/raw/intro.mp4" }],
  projectFolder: { path: "Videos/project" },
  outputFolder: { path: "Videos/out" },
};

test("the corpus has both splits and both planners, and scores 100% on each split", () => {
  for (const split of ["train", "holdout"]) {
    const cases = VIDEO_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    assert.ok(cases.some((c) => c.planner === "generate"), `${split} covers generation`);
    assert.ok(cases.some((c) => c.planner === "render"), `${split} covers render`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreVideoEval(VIDEO_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", planner: "generate", expected: "deny", ...GEN, note: "deliberately wrong" }];
  const { passed, total, failures } = scoreVideoEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "allow");
});

test("the default generation plan is TI2V-5B, loopback, offline, new-file output", () => {
  const plan = planVideoGen(GEN);
  assert.equal(plan.ok, true);
  assert.equal(plan.request.endpointOrigin, "http://127.0.0.1:8188");
  assert.equal(plan.request.offline, true);
  assert.equal(plan.request.model, "wan22-ti2v-5b");
  assert.equal(plan.request.modelLicense, "Apache-2.0");
  assert.equal(plan.request.fps, 24);
  assert.equal(plan.request.outputMode, "new-file-only");
  assert.deepEqual(Object.keys(VIDEO_TEMPLATES), ["txt2video", "img2video"]);
});

test("the 14B models refuse on consumer hardware with the VRAM reason stated", () => {
  const refused = planVideoGen({ ...GEN, model: "wan22-t2v-14b" });
  assert.equal(refused.decision, "deny");
  assert.match(refused.reasons[0], /80 GB VRAM/);
  assert.match(refused.reasons[0], /24 GB/);
  const undeclared = planVideoGen({ endpoint: GEN.endpoint, prompt: GEN.prompt, model: "wan22-i2v-14b", template: "img2video", inputImage: { path: "Pictures/owl.png" }, outputFolder: GEN.outputFolder });
  assert.equal(undeclared.decision, "deny");
  assert.match(undeclared.reasons[0], /no GPU profile was declared/);
  const staged = planVideoGen({ ...GEN, model: "wan22-t2v-14b", gpuProfile: { vramGb: 96 } });
  assert.equal(staged.decision, "allow");
  assert.equal(VIDEO_MODELS["wan22-t2v-14b"].minVramGb, 80);
});

test("CogVideoX, hosted endpoints, cloud nodes and phone tier are never staged", () => {
  for (const extra of [
    { model: "cogvideox-5b" },
    { endpoint: "https://comfy.example.com" },
    { endpoint: "http://user:pw@127.0.0.1:8188" },
    { workflowNodes: ["PartnerVideoNode"] },
    { tier: "phone" },
    { frames: 999 },
  ]) {
    const plan = planVideoGen({ ...GEN, ...extra });
    assert.equal(plan.decision, "deny", JSON.stringify(extra));
    assert.equal(plan.request, null);
  }
});

test("the render plan stages ONE fixed melt argv and an Athena-authored project file", () => {
  const plan = planVideoRender({ ...RENDER, titles: ["First look"] });
  assert.equal(plan.ok, true);
  assert.deepEqual(plan.request.argv, [
    "melt",
    "Videos/project/athena-render.kdenlive",
    "-consumer",
    "avformat:Videos/out/athena-render.mp4",
  ]);
  assert.equal(plan.request.projectMode, "athena-authored-xml-new-file");
  assert.deepEqual(plan.request.titles, ["First look"]);
  for (const extra of [{ flags: ["-consumer", "xml"] }, { argv: ["melt", "x"] }, { command: "melt" }]) {
    assert.equal(planVideoRender({ ...RENDER, ...extra }).decision, "deny", JSON.stringify(extra));
  }
});

test("a failed or empty run shapes as an error, never a blank success", () => {
  for (const raw of [null, "", "not json", {}, { path: "" }]) {
    for (const shape of [shapeVideoResult, shapeRenderResult]) {
      const shaped = shape(raw);
      assert.equal(shaped.status, "error", JSON.stringify(raw));
      assert.equal(shaped.output, null);
    }
  }
  const ok = shapeVideoResult({ path: "Videos/Athena/clip.mp4", frames: 81, model: "Wan 2.2 TI2V-5B", prompt: "must not ride along" });
  assert.equal(ok.status, "ok");
  assert.deepEqual(Object.keys(ok.output), ["path", "frames", "model"]);
});

test("Windows drive paths are local files, not schemes (DRIVE-SCHEME-SWEEP-1)", () => {
  assert.equal(planVideoGen({ ...GEN, outputFolder: { path: "C:/Videos/Athena" } }).ok, true);
  assert.equal(planVideoGen({ ...GEN, outputFolder: { path: "C:\\Videos\\Athena" } }).ok, true);
  assert.equal(planVideoRender({ clips: [{ path: "C:\\Videos\\raw\\intro.mp4" }], projectFolder: { path: "D:/Videos/project" }, outputFolder: { path: "D:/Videos/out" } }).ok, true);
  assert.equal(planVideoGen({ ...GEN, outputFolder: { path: "https://example.com/out" } }).ok, false);
});

test("UNC network paths are refused in both spellings (UNC-SWEEP-1, 2026-12-08)", () => {
  for (const P of ["\\\\evilhost\\share\\", "//evilhost/share/"]) {
  assert.equal(planVideoGen({ endpoint: "http://127.0.0.1:8188", prompt: "waves", frames: 81, width: 1280, height: 720, gpuProfile: { vramGb: 24 }, outputFolder: { path: P + "Videos" } }).decision, "deny");
  }
});

test("NTFS alternate-data-stream paths are refused (ADS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planVideoGen({ endpoint: "http://127.0.0.1:8188", prompt: "waves", frames: 81, width: 1280, height: 720, gpuProfile: { vramGb: 24 }, outputFolder: { path: "docs/Videos:hidden" } }).decision, "deny");
});

test("trailing dot/space path segments are refused (TRAILING-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planVideoGen({ endpoint: "http://127.0.0.1:8188", prompt: "waves", frames: 81, width: 1280, height: 720, gpuProfile: { vramGb: 24 }, outputFolder: { path: "Videos/Athena." } }).decision, "deny");
});

test("Windows reserved device names are refused (RESERVED-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planVideoGen({ endpoint: "http://127.0.0.1:8188", prompt: "waves", frames: 81, width: 1280, height: 720, gpuProfile: { vramGb: 24 }, outputFolder: { path: "Videos/PRN" } }).decision, "deny");
});

test("Windows reserved device names padded with spaces before the extension are refused (RESERVED-SPACE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planVideoGen({ endpoint: "http://127.0.0.1:8188", prompt: "waves", frames: 81, width: 1280, height: 720, gpuProfile: { vramGb: 24 }, outputFolder: { path: "Videos/PRN .txt" } }).decision, "deny");
});
test("Windows console device names CONIN$/CONOUT$ are refused (RESERVED-CONSOLE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planVideoGen({ endpoint: "http://127.0.0.1:8188", prompt: "waves", frames: 81, width: 1280, height: 720, gpuProfile: { vramGb: 24 }, outputFolder: { path: "Videos/CONIN$.txt" } }).decision, "deny");
});
test("Windows-forbidden filename characters in a path segment are refused (INVALID-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planVideoGen({ endpoint: "http://127.0.0.1:8188", prompt: "waves", frames: 81, width: 1280, height: 720, gpuProfile: { vramGb: 24 }, outputFolder: { path: "Videos/a*b.txt" } }).decision, "deny");
});

test("paths carrying control characters are refused (CONTROL-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planVideoGen({ endpoint: "http://127.0.0.1:8188", prompt: "waves", frames: 81, width: 1280, height: 720, gpuProfile: { vramGb: 24 }, outputFolder: { path: "docs/Vid\u0001eos" } }).decision, "deny");
});

test("a path segment longer than 255 characters is refused (SEGMENT-LENGTH-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planVideoGen({ endpoint: "http://127.0.0.1:8188", prompt: "waves", frames: 81, width: 1280, height: 720, gpuProfile: { vramGb: 24 }, outputFolder: { path: `docs/${"a".repeat(256)}` } }).decision, "deny");
});

test("an expansion spelling in a path is refused (ENV-EXPANSION-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planVideoGen({ endpoint: "http://127.0.0.1:8188", prompt: "waves", frames: 81, width: 1280, height: 720, gpuProfile: { vramGb: 24 }, outputFolder: { path: "$HOME/docs" } }).decision, "deny");
});
