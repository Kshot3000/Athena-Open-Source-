import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FILE_NAME_SEARCH_EVAL_CASES,
  FILE_SEARCH_EVAL_CASES,
  NAME_SEARCH_LIMITS,
  SEARCH_EXCLUSION_GLOBS,
  SEARCH_LIMITS,
  fileNameMatches,
  isWithinAdmitted,
  normalizeSearchPath,
  planFileNameSearch,
  planFileSearch,
  scoreFileNameSearchEval,
  scoreFileSearchEval,
  shapeFileNameResults,
  shapeSearchResults,
} from "../ui/file-search.mjs";

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = FILE_SEARCH_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreFileSearchEval(FILE_SEARCH_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [
    { split: "train", query: "invoice", roots: ["etc"], admittedFolders: ["docs"], expected: "allow", note: "deliberately wrong" },
  ];
  const { passed, total, failures } = scoreFileSearchEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "deny");
});

test("the staged argv is a fixed template: query after '--', exclusions before access", () => {
  const plan = planFileSearch({ query: "invoice total", roots: ["docs"], admittedFolders: ["docs"] });
  assert.equal(plan.ok, true);
  assert.equal(plan.argv[0], "rg");
  for (const flag of ["--json", "--fixed-strings", "--no-follow", "--max-count", "--max-filesize"]) {
    assert.ok(plan.argv.includes(flag), `argv carries ${flag}`);
  }
  // Every exclusion glob is staged as a -g pair before the query.
  const dashDash = plan.argv.indexOf("--");
  assert.ok(dashDash > 0);
  assert.equal(plan.argv[dashDash + 1], "invoice total");
  assert.equal(plan.argv[dashDash + 2], "docs");
  const globArgs = plan.argv.slice(0, dashDash).filter((a) => a.startsWith("!"));
  assert.deepEqual(globArgs, [...SEARCH_EXCLUSION_GLOBS]);
  // The credential names the gate denies all appear in the exclusions.
  const joined = SEARCH_EXCLUSION_GLOBS.join(" ");
  for (const name of [".env", "id_rsa", ".pem", "secrets", ".ssh", ".gnupg"]) {
    assert.ok(joined.includes(name), `exclusions cover ${name}`);
  }
});

test("no caller input can add a flag: extra fields are ignored, dash queries refused", () => {
  const plan = planFileSearch({
    query: "invoice",
    roots: ["docs"],
    admittedFolders: ["docs"],
    flags: ["--hidden"],
    glob: ["!**/*"],
  });
  assert.equal(plan.ok, true);
  assert.ok(!plan.argv.includes("--hidden"));
  assert.equal(planFileSearch({ query: "--hidden", roots: ["docs"], admittedFolders: ["docs"] }).ok, false);
});

test("path normalisation resolves escapes before the admitted check", () => {
  assert.equal(normalizeSearchPath("docs/./finance/../finance"), "docs/finance");
  assert.equal(normalizeSearchPath("docs\\finance"), "docs/finance");
  assert.equal(isWithinAdmitted("docs/../etc", ["docs"]), false);
  assert.equal(isWithinAdmitted("docs2", ["docs"]), false);
  assert.equal(isWithinAdmitted("docs", ["docs"]), true);
  assert.equal(isWithinAdmitted("../docs", ["docs"]), false);
});

test("canary: a secret file's hit never surfaces in shaped results", () => {
  const shaped = shapeSearchResults(
    [
      { path: "docs/.env", line: 1, text: "CANARY_SECRET=hunter2" },
      { path: "docs/notes.txt", line: 3, text: "invoice total is due" },
      { path: "docs/keys/prod.pem", line: 1, text: "CANARY_KEY" },
      { path: "elsewhere/notes.txt", line: 1, text: "outside the admitted folder" },
    ],
    { admittedFolders: ["docs"] },
  );
  assert.equal(shaped.results.length, 1);
  assert.equal(shaped.results[0].path, "docs/notes.txt");
  assert.equal(shaped.dropped, 3);
  assert.ok(!JSON.stringify(shaped).includes("CANARY"));
});

test("shaping caps results and line text, and says so", () => {
  const many = Array.from({ length: SEARCH_LIMITS.maxResults + 5 }, (_, i) => ({
    path: `docs/f${i}.txt`,
    line: i + 1,
    text: "y".repeat(SEARCH_LIMITS.maxLineChars + 50),
  }));
  const shaped = shapeSearchResults(many, { admittedFolders: ["docs"] });
  assert.equal(shaped.results.length, SEARCH_LIMITS.maxResults);
  assert.equal(shaped.truncated, true);
  assert.ok(shaped.results[0].text.length <= SEARCH_LIMITS.maxLineChars + 1);
  assert.ok(shaped.results[0].text.endsWith("…"));
});

test("filename corpus: both splits score 100% and the scorer can fail", () => {
  for (const split of ["train", "holdout"]) {
    const cases = FILE_NAME_SEARCH_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreFileNameSearchEval(FILE_NAME_SEARCH_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
  const rigged = [
    { split: "train", pattern: "invoice", roots: ["etc"], admittedFolders: ["docs"], expected: "allow", note: "deliberately wrong" },
  ];
  const bad = scoreFileNameSearchEval(rigged);
  assert.equal(bad.passed, 0);
  assert.equal(bad.failures[0].actual, "deny");
});

test("the filename argv is a bare listing: the pattern never enters it", () => {
  const plan = planFileNameSearch({ pattern: "invoice", roots: ["docs"], admittedFolders: ["docs"] });
  assert.equal(plan.ok, true);
  assert.deepEqual(plan.argv.slice(0, 3), ["rg", "--files", "--no-follow"]);
  assert.ok(!plan.argv.includes("invoice"), "pattern is matched by the shaper, never staged");
  assert.ok(!plan.argv.includes("--fixed-strings"), "a listing has no content query");
  const dashDash = plan.argv.indexOf("--");
  assert.deepEqual(plan.argv.slice(dashDash + 1), ["docs"]);
  const globArgs = plan.argv.slice(0, dashDash).filter((a) => a.startsWith("!"));
  assert.deepEqual(globArgs, [...SEARCH_EXCLUSION_GLOBS]);
});

test("filename matching is basename-only, literal and case-insensitive", () => {
  assert.equal(fileNameMatches("docs/finance/Invoice-2026.pdf", "invoice"), true);
  assert.equal(fileNameMatches("docs/invoice/notes.txt", "invoice"), false, "a folder named like the pattern is not a match");
  assert.equal(fileNameMatches("docs/a.b", "a.b"), true, "dots are literal text, not regex");
  assert.equal(fileNameMatches("docs/axb", "a.b"), false);
  assert.equal(fileNameMatches("docs/x.txt", ""), false);
});

test("canary: a secret file's NAME never surfaces in shaped filename results", () => {
  const shaped = shapeFileNameResults(
    ["docs/.env", "docs/Invoice-2026.pdf", "docs/keys/prod.pem", "elsewhere/invoice.txt", "docs/notes.txt"],
    { admittedFolders: ["docs"], pattern: "invoice" },
  );
  assert.deepEqual(shaped.results.map((r) => r.path), ["docs/Invoice-2026.pdf"]);
  assert.equal(shaped.dropped, 3, "the .env, the .pem and the outside path are dropped before matching");
  assert.ok(!JSON.stringify(shaped).includes(".env"));
  assert.ok(!JSON.stringify(shaped).includes("prod.pem"));
});

test("filename shaping caps matches and says so", () => {
  const many = Array.from({ length: NAME_SEARCH_LIMITS.maxResults + 5 }, (_, i) => `docs/invoice-${i}.txt`);
  const shaped = shapeFileNameResults(many, { admittedFolders: ["docs"], pattern: "invoice" });
  assert.equal(shaped.results.length, NAME_SEARCH_LIMITS.maxResults);
  assert.equal(shaped.truncated, true);
  assert.equal(shaped.dropped, 0);
});

test("an ask filename plan stages the listing but is not ready to run", () => {
  const plan = planFileNameSearch({
    pattern: "invoice",
    roots: ["docs"],
    admittedFolders: ["docs"],
    permissions: { "file-read": "ask" },
  });
  assert.equal(plan.decision, "ask");
  assert.equal(plan.status, "needs-confirmation");
  assert.ok(Array.isArray(plan.argv));
});

test("an ask plan stages the argv but is not ready to run", () => {
  const plan = planFileSearch({
    query: "invoice",
    roots: ["docs"],
    admittedFolders: ["docs"],
    permissions: { "file-read": "ask" },
  });
  assert.equal(plan.decision, "ask");
  assert.equal(plan.status, "needs-confirmation");
  assert.ok(Array.isArray(plan.argv));
});

test("UNC network paths are refused in both spellings (UNC-SWEEP-1, 2026-12-08)", () => {
  for (const P of ["\\\\evilhost\\share\\", "//evilhost/share/"]) {
  assert.equal(planFileSearch({ query: "invoice", roots: [P + "docs"], admittedFolders: [P + "docs"] }).decision, "deny");
  }
});

test("drive-relative roots are refused in both spellings (DRIVE-RELATIVE-SWEEP-1, 2026-12-08)", () => {
  for (const P of ["C:evil\\", "C:evil/"]) {
    assert.equal(planFileSearch({ query: "invoice", roots: [P + "docs"], admittedFolders: [P + "docs"] }).decision, "deny");
    assert.equal(planFileNameSearch({ pattern: "invoice", roots: [P + "docs"], admittedFolders: [P + "docs"] }).decision, "deny");
  }
});

test("NTFS alternate-data-stream roots are refused (ADS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planFileSearch({ query: "invoice", roots: ["docs/invoice.txt:hidden"], admittedFolders: ["docs/invoice.txt:hidden"] }).decision, "deny");
  assert.equal(planFileSearch({ query: "invoice", roots: ["docs:secret/invoice.txt"], admittedFolders: ["docs:secret/invoice.txt"] }).decision, "deny");
});

test("trailing dot/space path segments are refused (TRAILING-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planFileSearch({ query: "invoice", roots: ["docs."], admittedFolders: ["docs."] }).decision, "deny");
  assert.equal(planFileSearch({ query: "invoice", roots: ["docs "], admittedFolders: ["docs "] }).decision, "deny");
});

test("Windows reserved device names are refused (RESERVED-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planFileSearch({ query: "invoice", roots: ["docs/CON"], admittedFolders: ["docs"] }).decision, "deny");
  assert.equal(planFileSearch({ query: "invoice", roots: ["docs/nul.txt"], admittedFolders: ["docs"] }).decision, "deny");
});

test("Windows reserved device names padded with spaces before the extension are refused (RESERVED-SPACE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planFileSearch({ query: "invoice", roots: ["docs/con .txt"], admittedFolders: ["docs"] }).decision, "deny");
  assert.equal(planFileSearch({ query: "invoice", roots: ["docs/lpt9 .png"], admittedFolders: ["docs"] }).decision, "deny");
});
test("Windows console device names CONIN$/CONOUT$ are refused (RESERVED-CONSOLE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planFileSearch({ query: "invoice", roots: ["docs/CONIN$.txt"], admittedFolders: ["docs"] }).decision, "deny");
  assert.equal(planFileSearch({ query: "invoice", roots: ["docs/CONOUT$.png"], admittedFolders: ["docs"] }).decision, "deny");
});
test("Windows-forbidden filename characters in a path segment are refused (INVALID-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planFileSearch({ query: "invoice", roots: ["docs/a*b.txt"], admittedFolders: ["docs"] }).decision, "deny");
  assert.equal(planFileSearch({ query: "invoice", roots: ["docs/CONOUT$.png"], admittedFolders: ["docs"] }).decision, "deny");
});

test("a search root segment longer than 255 characters is refused (SEGMENT-LENGTH-SWEEP-1, 2026-12-08)", () => {
  const plan = planFileSearch({ query: "invoice", roots: [`docs/${"a".repeat(256)}`], admittedFolders: ["docs"] });
  assert.equal(plan.ok, false);
  assert.ok(plan.reasons.join(" ").includes("255"), plan.reasons.join(" "));
});

test("an expansion spelling in a path is refused (ENV-EXPANSION-SWEEP-1, 2026-12-08)", () => {
  const plan = planFileSearch({ query: "invoice", roots: ["%USERPROFILE%/docs"], admittedFolders: ["docs"] });
  assert.equal(plan.ok, false);
  assert.ok(plan.reasons.join(" ").includes("expansion spelling"), plan.reasons.join(" "));
});
