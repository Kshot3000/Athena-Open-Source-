import { test } from "node:test";
import assert from "node:assert/strict";
import {
  IMAGE_EVAL_CASES,
  IMAGE_MODELS,
  IMAGE_TEMPLATES,
  planImageGen,
  scoreImageEval,
  shapeImageResult,
} from "../ui/image-gen.mjs";

const BASE = {
  endpoint: "http://127.0.0.1:8188",
  prompt: "a marble temple on a hill at dawn",
  outputFolder: { path: "Pictures/Athena" },
};

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = IMAGE_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreImageEval(IMAGE_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", expected: "deny", ...BASE, note: "deliberately wrong" }];
  const { passed, total, failures } = scoreImageEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "allow");
});

test("the default plan is schnell, loopback, offline, new-file output", () => {
  const plan = planImageGen(BASE);
  assert.equal(plan.ok, true);
  assert.equal(plan.request.endpointOrigin, "http://127.0.0.1:8188");
  assert.equal(plan.request.offline, true);
  assert.equal(plan.request.model, "flux-schnell");
  assert.equal(plan.request.modelLicense, "Apache-2.0");
  assert.equal(plan.request.outputMode, "new-file-only");
  assert.match(plan.disclosure.endpoint, /run --offline/);
  assert.deepEqual(Object.keys(IMAGE_TEMPLATES), ["txt2img", "img2img", "inpaint", "upscale", "remove-background"]);
});

test("flux-dev is labelled NON-COMMERCIAL and is never the silent default", () => {
  assert.equal(IMAGE_MODELS["flux-dev"].commercial, false);
  const chosen = planImageGen({ ...BASE, model: "flux-dev" });
  assert.equal(chosen.decision, "allow");
  assert.match(chosen.disclosure.model, /NON-COMMERCIAL/);
  assert.match(planImageGen(BASE).disclosure.model, /Apache-2\.0/);
});

test("no hosted endpoint, credential, or API-node workflow is ever staged", () => {
  for (const extra of [
    { endpoint: "https://comfy.example.com" },
    { endpoint: "http://user:pw@127.0.0.1:8188" },
    { endpoint: "http://127.0.0.1:8188/#frag" },
    { workflowNodes: ["CloudUpscaleNode"] },
    { tier: "phone" },
    { model: "sdxl" },
  ]) {
    const plan = planImageGen({ ...BASE, ...extra });
    assert.equal(plan.decision, "deny", JSON.stringify(extra));
    assert.equal(plan.request, null);
  }
  assert.match(planImageGen({ ...BASE, endpoint: undefined }).reasons[0], /no default service/);
});

test("a failed or empty run shapes as an error, never a blank success", () => {
  for (const raw of [null, "", "not json", {}, { path: "" }]) {
    const shaped = shapeImageResult(raw);
    assert.equal(shaped.status, "error", JSON.stringify(raw));
    assert.equal(shaped.output, null);
  }
  const ok = shapeImageResult({ path: "Pictures/Athena/img-1.png", width: 1024, height: 1024, model: "FLUX.1 [schnell]", seed: 42, prompt: "must not ride along" });
  assert.equal(ok.status, "ok");
  assert.deepEqual(Object.keys(ok.output), ["path", "width", "height", "model", "seed"]);
});

test("Windows drive paths are local files, not schemes (DRIVE-SCHEME-SWEEP-1)", () => {
  assert.equal(planImageGen({ ...BASE, outputFolder: { path: "C:/Pictures/Athena" } }).ok, true);
  assert.equal(planImageGen({ ...BASE, outputFolder: { path: "C:\\Pictures\\Athena" } }).ok, true);
  assert.equal(planImageGen({ ...BASE, template: "img2img", inputImage: { path: "C:\\Pictures\\in.png" } }).ok, true);
  assert.equal(planImageGen({ ...BASE, outputFolder: { path: "https://example.com/out" } }).ok, false);
});

test("UNC network paths are refused in both spellings (UNC-SWEEP-1, 2026-12-08)", () => {
  for (const P of ["\\\\evilhost\\share\\", "//evilhost/share/"]) {
  assert.equal(planImageGen({ endpoint: "http://127.0.0.1:8188", prompt: "a marble temple", outputFolder: { path: P + "Pictures" } }).decision, "deny");
  }
});

test("NTFS alternate-data-stream paths are refused (ADS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planImageGen({ endpoint: "http://127.0.0.1:8188", prompt: "a marble temple", outputFolder: { path: "docs/Pictures:hidden" } }).decision, "deny");
});

test("trailing dot/space path segments are refused (TRAILING-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planImageGen({ endpoint: "http://127.0.0.1:8188", prompt: "a marble temple", outputFolder: { path: "Pictures/Athena " } }).decision, "deny");
});

test("Windows reserved device names are refused (RESERVED-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planImageGen({ endpoint: "http://127.0.0.1:8188", prompt: "a marble temple", outputFolder: { path: "Pictures/CON" } }).decision, "deny");
});

test("Windows reserved device names padded with spaces before the extension are refused (RESERVED-SPACE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planImageGen({ endpoint: "http://127.0.0.1:8188", prompt: "a marble temple", outputFolder: { path: "Pictures/CON .txt" } }).decision, "deny");
});
test("Windows console device names CONIN$/CONOUT$ are refused (RESERVED-CONSOLE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planImageGen({ endpoint: "http://127.0.0.1:8188", prompt: "a marble temple", outputFolder: { path: "Pictures/CONIN$.txt" } }).decision, "deny");
});
test("Windows-forbidden filename characters in a path segment are refused (INVALID-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planImageGen({ endpoint: "http://127.0.0.1:8188", prompt: "a marble temple", outputFolder: { path: "Pictures/a*b.txt" } }).decision, "deny");
});

test("paths carrying control characters are refused (CONTROL-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planImageGen({ endpoint: "http://127.0.0.1:8188", prompt: "a marble temple", outputFolder: { path: "docs/Pict\u0001ures" } }).decision, "deny");
});

test("a path segment longer than 255 characters is refused (SEGMENT-LENGTH-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planImageGen({ endpoint: "http://127.0.0.1:8188", prompt: "a marble temple", outputFolder: { path: `docs/${"a".repeat(256)}` } }).decision, "deny");
});

test("an expansion spelling in a path is refused (ENV-EXPANSION-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planImageGen({ endpoint: "http://127.0.0.1:8188", prompt: "a marble temple", outputFolder: { path: "$HOME/docs" } }).decision, "deny");
});
