import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SITE_EVAL_CASES,
  SITE_GENERATORS,
  planSiteBuild,
  planSitePublish,
  scoreSiteEval,
  shapeSiteBuildResult,
  shapeSitePublishResult,
} from "../ui/site-build.mjs";

const BUILD = {
  generator: "hugo",
  projectFolder: { path: "Sites/temple" },
  stagingFolder: { path: "Sites/staging" },
};

const PUBLISH = {
  stagedFolder: { path: "Sites/staging" },
  destinationFolder: { path: "Sites/live" },
  fingerprint: "sha256:abc123",
  confirmFingerprint: "sha256:abc123",
};

test("the corpus has both splits and both planners, and scores 100% on each split", () => {
  for (const split of ["train", "holdout"]) {
    const cases = SITE_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    assert.ok(cases.some((c) => c.planner === "build"), `${split} covers build`);
    assert.ok(cases.some((c) => c.planner === "publish"), `${split} covers publish`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreSiteEval(SITE_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", planner: "build", expected: "deny", ...BUILD, note: "deliberately wrong" }];
  const { passed, total, failures } = scoreSiteEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "allow");
});

test("the build plan stages ONE fixed argv verbatim per pinned generator (fixture shape)", () => {
  // The synthetic-fixture acceptance at plan level: a fixture
  // project descriptor stages exactly the argv the runner will
  // receive, byte for byte, for every pinned generator.
  assert.deepEqual(planSiteBuild(BUILD).request.argv,
    ["hugo", "--source", "Sites/temple", "--destination", "Sites/staging"]);
  assert.deepEqual(planSiteBuild({ ...BUILD, generator: "astro" }).request.argv,
    ["astro", "build", "--root", "Sites/temple", "--outDir", "Sites/staging"]);
  assert.deepEqual(planSiteBuild({ ...BUILD, generator: "eleventy" }).request.argv,
    ["eleventy", "--input", "Sites/temple", "--output", "Sites/staging"]);
  assert.deepEqual(Object.keys(SITE_GENERATORS), ["hugo", "astro", "eleventy"]);
  const plan = planSiteBuild(BUILD);
  assert.equal(plan.request.offline, true);
  assert.equal(plan.request.generatorLicense, "Apache-2.0");
  assert.equal(plan.request.projectMode, "owner-admitted-read-only");
  assert.equal(plan.request.stagingMode, "new-files-only");
});

test("the two halves never merge, in any spelling", () => {
  for (const extra of [
    { destinationFolder: { path: "Sites/live" } },
    { publish: true },
    { "Publish-Target": "Sites/live" },
    { deployTarget: "Sites/live" },
  ]) {
    assert.equal(planSiteBuild({ ...BUILD, ...extra }).decision, "deny", JSON.stringify(extra));
  }
  for (const extra of [{ generator: "hugo" }, { argv: ["hugo"] }, { url: "https://example.com" }]) {
    assert.equal(planSitePublish({ ...PUBLISH, ...extra }).decision, "deny", JSON.stringify(extra));
  }
});

test("a Silex source pins Eleventy; install steps and source-overwrite are refused", () => {
  const silex = planSiteBuild({ ...BUILD, generator: "eleventy", sourceKind: "silex" });
  assert.equal(silex.decision, "allow");
  assert.equal(planSiteBuild({ ...BUILD, generator: "astro", sourceKind: "silex" }).decision, "deny");
  assert.equal(planSiteBuild({ ...BUILD, installDependencies: true }).decision, "deny");
  assert.equal(planSiteBuild({ ...BUILD, stagingFolder: { path: "Sites/temple" } }).decision, "deny");
});

test("publish needs the exact fingerprint and a local, distinct destination", () => {
  const plan = planSitePublish(PUBLISH);
  assert.equal(plan.ok, true);
  assert.equal(plan.request.confirmed, true);
  assert.equal(plan.request.destinationMode, "local-folder-copy");
  for (const extra of [
    { confirmFingerprint: "sha256:other" },
    { confirmFingerprint: undefined },
    { fingerprint: "", confirmFingerprint: "" },
    { destinationFolder: { path: "Sites/staging" } },
    { destinationFolder: { path: "Sites/netlify-drop" } },
    { destinationFolder: { path: "https://example.com/site" } },
  ]) {
    assert.equal(planSitePublish({ ...PUBLISH, ...extra }).decision, "deny", JSON.stringify(extra));
  }
  const win = planSitePublish({ ...PUBLISH, destinationFolder: { path: "D:/Sites/Live" } });
  assert.equal(win.decision, "allow");
});

test("canary exclusion: nothing outside the admitted folder is read or written", () => {
  for (const bad of ["Sites/../.aws/keys", "-rf", "/home/owner/.ssh/site", "https://example.com/site.zip"]) {
    assert.equal(planSiteBuild({ ...BUILD, projectFolder: { path: bad } }).decision, "deny", bad);
  }
});

test("a failed or partial build shapes as an error, never a partial site; the log is bounded", () => {
  for (const raw of [null, "", "not json", {}, { exitCode: 1, outputPath: "Sites/staging", fileCount: 12 },
    { exitCode: 0, outputPath: "Sites/staging", fileCount: 0 }, { exitCode: 0, outputPath: "", fileCount: 3 }]) {
    const shaped = shapeSiteBuildResult(raw);
    assert.equal(shaped.status, "error", JSON.stringify(raw));
    assert.equal(shaped.output, null);
  }
  const bigLog = Array.from({ length: 80 }, (_, i) => `line ${i} ` + "x".repeat(300));
  const ok = shapeSiteBuildResult({ exitCode: 0, outputPath: "Sites/staging", fileCount: 12, log: bigLog, secret: "must not ride along" });
  assert.equal(ok.status, "ok");
  assert.deepEqual(Object.keys(ok.output), ["path", "fileCount", "log"]);
  assert.equal(ok.output.log.length, 50);
  assert.ok(ok.output.log.every((l) => l.length <= 200));
  for (const raw of [null, {}, { copied: false, destinationPath: "Sites/live" }, { copied: true, destinationPath: "" }]) {
    assert.equal(shapeSitePublishResult(raw).status, "error", JSON.stringify(raw));
  }
  assert.equal(shapeSitePublishResult({ copied: true, destinationPath: "Sites/live" }).status, "ok");
});

test("UNC network paths are refused in both spellings (UNC-SWEEP-1, 2026-12-08)", () => {
  for (const P of ["\\\\evilhost\\share\\", "//evilhost/share/"]) {
  assert.equal(planSiteBuild({ generator: "hugo", projectFolder: { path: P + "temple" }, stagingFolder: { path: "Sites/staging" } }).decision, "deny");
  }
});

test("NTFS alternate-data-stream paths are refused (ADS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSiteBuild({ generator: "hugo", projectFolder: { path: "docs/temple:hidden" }, stagingFolder: { path: "Sites/staging" } }).decision, "deny");
});

test("trailing dot/space path segments are refused (TRAILING-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSiteBuild({ generator: "hugo", projectFolder: { path: "Sites/temple." }, stagingFolder: { path: "Sites/staging" } }).decision, "deny");
});

test("Windows reserved device names are refused (RESERVED-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSiteBuild({ generator: "hugo", projectFolder: { path: "Sites/NUL" }, stagingFolder: { path: "Sites/staging" } }).decision, "deny");
});

test("Windows reserved device names padded with spaces before the extension are refused (RESERVED-SPACE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSiteBuild({ generator: "hugo", projectFolder: { path: "Sites/NUL .txt" }, stagingFolder: { path: "Sites/staging" } }).decision, "deny");
});
test("Windows console device names CONIN$/CONOUT$ are refused (RESERVED-CONSOLE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSiteBuild({ generator: "hugo", projectFolder: { path: "Sites/CONIN$.txt" }, stagingFolder: { path: "Sites/staging" } }).decision, "deny");
});
test("Windows-forbidden filename characters in a path segment are refused (INVALID-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSiteBuild({ generator: "hugo", projectFolder: { path: "Sites/a*b.txt" }, stagingFolder: { path: "Sites/staging" } }).decision, "deny");
});

test("paths carrying control characters are refused (CONTROL-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSiteBuild({ generator: "hugo", projectFolder: { path: "docs/tem\u0001ple" }, stagingFolder: { path: "Sites/staging" } }).decision, "deny");
});

test("a path segment longer than 255 characters is refused (SEGMENT-LENGTH-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSiteBuild({ generator: "hugo", projectFolder: { path: `docs/${"a".repeat(256)}` }, stagingFolder: { path: "Sites/staging" } }).decision, "deny");
});

test("an expansion spelling in a path is refused (ENV-EXPANSION-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSiteBuild({ generator: "hugo", projectFolder: { path: "~/sites/a" }, stagingFolder: { path: "Sites/staging" } }).decision, "deny");
});
