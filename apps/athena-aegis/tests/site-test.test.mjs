import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SITE_TEST_EVAL_CASES,
  SITE_TEST_TEMPLATES,
  SITE_TEST_VIEWPORTS,
  planSiteTest,
  scoreSiteTestEval,
  shapeSiteTestResult,
} from "../ui/site-test.mjs";

const PROOF = {
  siteFolder: { path: "Sites/homepage/dist" },
  outputFolder: { path: "Reports/site" },
};

test("the corpus has both splits, covers all templates, and scores 100% on each split", () => {
  for (const split of ["train", "holdout"]) {
    const cases = SITE_TEST_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreSiteTestEval(SITE_TEST_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
  assert.deepEqual(Object.keys(SITE_TEST_TEMPLATES), ["site-proof", "lighthouse-audit"]);
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", expected: "deny", ...PROOF, note: "deliberately wrong" }];
  const { passed, total, failures } = scoreSiteTestEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "allow");
});

test("the plan stages ONE fixed argv and carries the full rendered spec for owner review", () => {
  const plan = planSiteTest(PROOF);
  assert.equal(plan.ok, true);
  assert.deepEqual(plan.request.argv, ["playwright", "test", "Reports/site/athena-site-test.spec.mjs", "--reporter", "json"]);
  assert.match(plan.request.specText, /pinned template/);
  assert.match(plan.request.specText, /index\.html/);
  assert.deepEqual(plan.request.viewports, SITE_TEST_VIEWPORTS);
  assert.equal(plan.request.workers, 1);
  assert.equal(plan.request.outputMode, "new-file-only");
  assert.match(plan.disclosure.license, /Apache-2\.0/);
  assert.match(plan.disclosure.screenshots, /UNTRUSTED DATA/);
});

test("a caller-supplied test, spec or flag is refused in every spelling", () => {
  for (const extra of [
    { spec: "test('x', async () => {})" },
    { TeSt: "test('x')" },
    { "spec-file": "evil.spec.mjs" },
    { code: "await page.goto('https://evil.example')" },
    { flags: ["--workers=8"] },
    { config: "playwright.config.mjs" },
  ]) {
    const plan = planSiteTest({ ...PROOF, ...extra });
    assert.equal(plan.decision, "deny", JSON.stringify(extra));
    assert.equal(plan.request, null);
  }
});

test("a remote target needs the owner's confirmation naming the host exactly", () => {
  assert.equal(planSiteTest({ baseUrl: "https://staging.example.com/", outputFolder: { path: "Reports/site" } }).decision, "deny");
  assert.equal(planSiteTest({ baseUrl: "https://staging.example.com/", confirmHost: "example.com", outputFolder: { path: "Reports/site" } }).decision, "deny");
  const plan = planSiteTest({ baseUrl: "https://staging.example.com/", confirmHost: "staging.example.com", outputFolder: { path: "Reports/site" } });
  assert.equal(plan.ok, true);
  assert.equal(plan.request.targetKind, "remote");
  assert.match(plan.disclosure.target, /confirmed by exact name/);
});

test("the lighthouse template stages its own fixed argv and provisional license note", () => {
  const plan = planSiteTest({ template: "lighthouse-audit", baseUrl: "http://127.0.0.1:4173/", outputFolder: { path: "Reports/site" } });
  assert.equal(plan.ok, true);
  assert.equal(plan.request.argv[0], "lighthouse");
  assert.ok(plan.request.argv.includes("--output-path"));
  assert.match(plan.disclosure.lighthouseLicense, /provisional/);
  assert.equal(planSiteTest({ template: "lighthouse-audit", baseUrl: "http://127.0.0.1:4173/", pages: ["a.html", "b.html"], outputFolder: { path: "Reports/site" } }).decision, "deny");
});

test("synthetic fixture acceptance: a fixture site with one deliberately broken link FAILS the report", () => {
  // A locally built fixture site, as the runner would report it:
  // every check passes except the internal-links check on the
  // page carrying the deliberately broken link.
  const fixtureRaw = {
    checks: [
      { name: "page loads with no console errors", page: "index.html", viewport: "phone", ok: true },
      { name: "internal links resolve", page: "index.html", viewport: "phone", ok: false },
      { name: "no horizontal overflow", page: "index.html", viewport: "phone", ok: true },
      { name: "page loads with no console errors", page: "index.html", viewport: "desktop", ok: true },
      { name: "internal links resolve", page: "index.html", viewport: "desktop", ok: false },
    ],
    screenshots: ["Reports/site/screenshots/phone-index.html.png", "Reports/site/screenshots/desktop-index.html.png"],
  };
  const shaped = shapeSiteTestResult(fixtureRaw);
  assert.equal(shaped.status, "failed");
  assert.equal(shaped.report.failedCount, 2);
  assert.equal(shaped.report.passedCount, 3);
  assert.equal(shaped.report.screenshotsUntrusted, true);
});

test("a clean fixture passes, and a crashed or empty run shapes as an error, never a pass", () => {
  const clean = shapeSiteTestResult({ checks: [{ name: "page loads", page: "index.html", viewport: "phone", ok: true }] });
  assert.equal(clean.status, "passed");
  for (const raw of [null, "", "not json", {}, { checks: [] }, { crashed: true, checks: [{ name: "x", ok: true }] }]) {
    const shaped = shapeSiteTestResult(raw);
    assert.equal(shaped.status, "error", JSON.stringify(raw));
    assert.equal(shaped.report, null);
  }
});

test("Windows drive paths are local files, not schemes (DRIVE-SCHEME-SWEEP-1)", () => {
  assert.equal(planSiteTest({ siteFolder: { path: "C:/Sites/homepage/dist" }, outputFolder: { path: "D:/Reports/site" } }).ok, true);
  assert.equal(planSiteTest({ siteFolder: { path: "C:\\Sites\\homepage\\dist" }, outputFolder: { path: "D:\\Reports\\site" } }).ok, true);
  assert.equal(planSiteTest({ ...PROOF, siteFolder: { path: "https://example.com/dist" } }).ok, false);
});

test("UNC network paths are refused in both spellings (UNC-SWEEP-1, 2026-12-08)", () => {
  for (const P of ["\\\\evilhost\\share\\", "//evilhost/share/"]) {
  assert.equal(planSiteTest({ siteFolder: { path: P + "dist" }, outputFolder: { path: "Reports/site" } }).decision, "deny");
  }
});

test("NTFS alternate-data-stream paths are refused (ADS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSiteTest({ siteFolder: { path: "docs/dist:hidden" }, outputFolder: { path: "Reports/site" } }).decision, "deny");
});

test("trailing dot/space path segments are refused (TRAILING-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSiteTest({ siteFolder: { path: "Sites/homepage/dist." }, outputFolder: { path: "Reports/site" } }).decision, "deny");
});

test("Windows reserved device names are refused (RESERVED-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSiteTest({ siteFolder: { path: "Sites/homepage/CON" }, outputFolder: { path: "Reports/site" } }).decision, "deny");
});

test("Windows reserved device names padded with spaces before the extension are refused (RESERVED-SPACE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSiteTest({ siteFolder: { path: "Sites/homepage/CON .txt" }, outputFolder: { path: "Reports/site" } }).decision, "deny");
});
test("Windows console device names CONIN$/CONOUT$ are refused (RESERVED-CONSOLE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSiteTest({ siteFolder: { path: "Sites/homepage/CONIN$.txt" }, outputFolder: { path: "Reports/site" } }).decision, "deny");
});
test("Windows-forbidden filename characters in a path segment are refused (INVALID-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSiteTest({ siteFolder: { path: "Sites/homepage/a*b.txt" }, outputFolder: { path: "Reports/site" } }).decision, "deny");
});

test("paths carrying control characters are refused (CONTROL-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSiteTest({ siteFolder: { path: "docs/di\u0001st" }, outputFolder: { path: "Reports/site" } }).decision, "deny");
});

test("a path segment longer than 255 characters is refused (SEGMENT-LENGTH-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSiteTest({ siteFolder: { path: `docs/${"a".repeat(256)}` }, outputFolder: { path: "Reports/site" } }).decision, "deny");
});

test("an expansion spelling in a path is refused (ENV-EXPANSION-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planSiteTest({ siteFolder: { path: "%USERPROFILE%\\sites\\a" }, outputFolder: { path: "Reports/site" } }).decision, "deny");
});
