import { test } from "node:test";
import assert from "node:assert/strict";
import { planBlenderJob } from "../ui/blender-job.mjs";
import { planCodeTool } from "../ui/code-tools.mjs";
import { planDataQuery } from "../ui/data-query.mjs";
import { planGodotJob } from "../ui/godot-job.mjs";
import { planImageGen } from "../ui/image-gen.mjs";
import { planMcpFsGrant } from "../ui/mcp-fs-plan.mjs";
import { planMediaJob } from "../ui/media-tools.mjs";
import { planSiteBuild, planSitePublish } from "../ui/site-build.mjs";
import { planSiteTest } from "../ui/site-test.mjs";
import { planVideoGen } from "../ui/video-gen.mjs";

// PATH-MARKER-INVISIBLE-1: every plan module below screened path
// credential markers by raw substring, so a zero-width character
// spelled inside a marker (".s\u200bsh", "wal\u200blet") planned
// allow while the plain spelling was denied. Each screen now also
// judges a de-invisibled copy. The plain-spelling controls and a
// benign invisible spelling outside any marker are pinned too.
const ZW = "\u200b";

test("an invisible spelling inside a path credential marker is denied in every plan module", () => {
  const cases = [
    ["blender", planBlenderJob({ asset: { path: `Models/.s${ZW}sh/owl.blend` }, outputFolder: { path: "Renders/out" } })],
    ["code-tools", planCodeTool({ target: { path: `.s${ZW}sh/app.py`, kind: "file" }, pattern: "x", language: "python" })],
    ["data-query", planDataQuery({ file: { path: `wal${ZW}let/keys.csv`, bytes: 1 } })],
    ["godot", planGodotJob({ projectFolder: { path: `Games/.s${ZW}sh` }, outputFolder: { path: "Builds/out" } })],
    ["image-gen", planImageGen({ endpoint: "http://127.0.0.1:8188", prompt: "x", outputFolder: { path: `.s${ZW}sh/out` } })],
    ["mcp-fs-plan", planMcpFsGrant({ roots: [{ path: `/home/owner/.s${ZW}sh` }] })],
    ["media-tools", planMediaJob({ file: { path: `.s${ZW}sh/clip.mp4`, bytes: 1 } })],
    ["site-build", planSiteBuild({ generator: "hugo", projectFolder: { path: `Sites/.s${ZW}sh` }, stagingFolder: { path: "Sites/staging" } })],
    ["site-test path", planSiteTest({ siteFolder: { path: `Sites/.s${ZW}sh/dist` }, outputFolder: { path: "Reports/site" } })],
    ["video-gen", planVideoGen({ endpoint: "http://127.0.0.1:8188", prompt: "waves", gpuProfile: { vramGb: 24 }, outputFolder: { path: `.s${ZW}sh/out` } })],
  ];
  for (const [name, plan] of cases) assert.equal(plan.decision, "deny", name);
});

test("the site-test hostname and page screens judge de-invisibled copies too", () => {
  const host = planSiteTest({ baseUrl: `https://wal${ZW}let.example.com/`, confirmHost: "wallet.example.com", outputFolder: { path: "Reports/site" } });
  assert.equal(host.decision, "deny");
  const page = planSiteTest({ siteFolder: { path: "Sites/homepage/dist" }, outputFolder: { path: "Reports/site" }, pages: [`.s${ZW}sh.html`] });
  assert.equal(page.decision, "deny");
});

test("the site-build publish cloud-marker screen judges a de-invisibled copy too", () => {
  const plan = planSitePublish({
    stagedFolder: { path: "Sites/staging" },
    destinationFolder: { path: `Sites/net${ZW}lify` },
    fingerprint: "sha256:abc123",
    confirmFingerprint: "sha256:abc123",
  });
  assert.equal(plan.decision, "deny");
});

test("plain marker spellings still deny, and an invisible char outside any marker still allows", () => {
  assert.equal(planBlenderJob({ asset: { path: "Models/.ssh/owl.blend" }, outputFolder: { path: "Renders/out" } }).decision, "deny");
  assert.equal(planBlenderJob({ asset: { path: `Models/ow${ZW}l.blend` }, outputFolder: { path: "Renders/out" } }).decision, "allow");
  assert.equal(planMcpFsGrant({ roots: [{ path: `/home/owner/Doc${ZW}uments` }] }).decision, "allow");
});
