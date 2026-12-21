import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CODE_ENGINES,
  CODE_EVAL_CASES,
  CODE_FILE_EXTENSIONS,
  CODE_LANGUAGES,
  CODE_LIMITS,
  planCodeTool,
  scoreCodeEval,
  shapeCodeResult,
} from "../ui/code-tools.mjs";

const PY = { path: "src/app.py", kind: "file" };
const SEARCH = { target: PY, pattern: "print($A)", language: "python" };

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = CODE_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreCodeEval(CODE_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", expected: "deny", ...SEARCH, note: "deliberately wrong" }];
  const { passed, total, failures } = scoreCodeEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "allow");
});

test("each engine stages exactly its one fixed read-only operation", () => {
  const search = planCodeTool(SEARCH);
  assert.equal(search.ok, true);
  assert.equal(search.readOnly, true);
  assert.equal(search.request.engine, "ast-grep");
  assert.equal(search.request.operation, "search");
  assert.equal(search.request.mode, "read-only-search");
  assert.equal(search.request.writes, false);
  assert.match(search.request.patternBinding, /never enters a command line/);
  const check = planCodeTool({ engine: "ruff", target: PY });
  assert.equal(check.request.operation, "check");
  assert.equal(check.request.mode, "diagnostic-only");
  assert.deepEqual(Object.keys(CODE_ENGINES), ["ast-grep", "ruff"]);
});

test("rewrites, fixes and formats are refused — this layer never writes", () => {
  for (const extra of [
    { operation: "rewrite" },
    { operation: "replace" },
    { replace: "print($B)" },
    { rewrite: "print($B)" },
    { engine: "ruff", operation: "fix" },
    { engine: "ruff", operation: "format" },
    { engine: "ruff", fix: true },
  ]) {
    const plan = planCodeTool({ ...SEARCH, ...extra });
    assert.equal(plan.decision, "deny", JSON.stringify(extra));
    assert.equal(plan.request, null);
  }
});

test("caller commands, args and configs are refused; the plan discloses all of it", () => {
  for (const extra of [{ command: "sg" }, { args: ["--fix"] }, { flags: "--unsafe" }, { config: "sg.toml" }, { rules: ["x"] }, { output: "out.txt" }]) {
    assert.equal(planCodeTool({ ...SEARCH, ...extra }).decision, "deny", JSON.stringify(extra));
  }
  const plan = planCodeTool(SEARCH);
  assert.match(plan.disclosure.writes, /no rewrite, fix or format is staged or applied/);
  assert.match(plan.disclosure.dataFlow, /read on this machine only/);
  assert.match(plan.disclosure.scope, /credential-store paths are refused/);
  assert.match(plan.disclosure.license, /license\/redistribution review is still owed/);
  assert.match(plan.disclosure.efficacy, /not independently evaluated/);
});

test("the target gate: one local admitted target, never a vault, a URL, or a flag", () => {
  for (const target of [
    undefined,
    { path: "", kind: "file" },
    { path: "https://example.com/app.py", kind: "file" },
    { path: "file:///src/app.py", kind: "file" },
    { path: "/home/owner/.aws/app.py", kind: "file" },
    { path: "--fix", kind: "file" },
    { path: "notes.txt", kind: "file" },
    { path: "src/app.py", kind: "symlink" },
  ]) {
    assert.equal(planCodeTool({ target, pattern: "print($A)", language: "python" }).decision, "deny", JSON.stringify(target));
  }
  for (const ext of CODE_FILE_EXTENSIONS["ast-grep"]) {
    assert.equal(planCodeTool({ target: { path: `a${ext}`, kind: "file" }, pattern: "x", language: "python" }).decision, "allow", ext);
  }
  assert.equal(planCodeTool({ target: { path: "src", kind: "dir" }, pattern: "x", language: "python" }).decision, "allow", "a folder target carries no extension gate");
});

test("the pattern is bounded structural data: shell spellings and unknown languages refused", () => {
  for (const extra of [
    { pattern: "" },
    { pattern: "x".repeat(CODE_LIMITS.maxPatternChars + 1) },
    { pattern: "print($A); rm -rf /" },
    { pattern: "print(`id`)" },
    { pattern: "a | b" },
    { pattern: "a $(b)" },
    { pattern: "line1\nline2" },
    { language: "cobol" },
    { language: "" },
  ]) {
    assert.equal(planCodeTool({ ...SEARCH, ...extra }).decision, "deny", JSON.stringify(extra));
  }
  for (const language of CODE_LANGUAGES) {
    assert.equal(planCodeTool({ ...SEARCH, language }).decision, "allow", language);
  }
  assert.equal(planCodeTool({ engine: "ruff", target: PY, pattern: "E501" }).decision, "deny", "ruff takes no pattern");
});

test("a failed run shapes as an error, never as no findings; a well-formed empty result is zero findings", () => {
  for (const raw of [null, undefined, "not json", 42, { findings: "nope" }]) {
    const shaped = shapeCodeResult(raw);
    assert.equal(shaped.status, "error", JSON.stringify(raw));
    assert.equal(shaped.findings, null);
  }
  const empty = shapeCodeResult({ findings: [] });
  assert.equal(empty.status, "ok");
  assert.deepEqual([...empty.findings], []);
});

test("results are capped: findings, field length; a bad line shapes as null, never a location", () => {
  const many = Array.from({ length: CODE_LIMITS.maxFindings + 5 }, () => ({ label: "x".repeat(300), line: -3, message: "m" }));
  const shaped = shapeCodeResult({ findings: many });
  assert.equal(shaped.findings.length, CODE_LIMITS.maxFindings);
  assert.equal(shaped.truncated, true);
  assert.ok(shaped.findings[0].label.length <= CODE_LIMITS.maxLabelChars);
  assert.equal(shaped.findings[0].line, null);
  const good = shapeCodeResult({ findings: [{ label: "print-call", line: 12.9, message: "found" }] });
  assert.equal(good.findings[0].line, 12);
});

test("Windows drive paths are local targets, not schemes (DRIVE-SCHEME-SWEEP-1)", () => {
  assert.equal(planCodeTool({ ...SEARCH, target: { path: "C:/src/app.py", kind: "file" } }).ok, true);
  assert.equal(planCodeTool({ ...SEARCH, target: { path: "C:\\src\\app.py", kind: "file" } }).ok, true);
  assert.equal(planCodeTool({ ...SEARCH, target: { path: "https://example.com/app.py", kind: "file" } }).ok, false);
  assert.equal(planCodeTool({ ...SEARCH, target: { path: "C:app.py", kind: "file" } }).ok, false);
});

test("UNC network paths are refused in both spellings (UNC-SWEEP-1, 2026-12-08)", () => {
  for (const P of ["\\\\evilhost\\share\\", "//evilhost/share/"]) {
  assert.equal(planCodeTool({ target: { path: P + "app.py", kind: "file" }, pattern: "print($A)", language: "python" }).decision, "deny");
  }
});

test("trailing dot/space path segments are refused (TRAILING-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planCodeTool({ target: { path: "src /app.py", kind: "file" }, pattern: "print($A)", language: "python" }).decision, "deny");
});

test("Windows reserved device names are refused (RESERVED-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planCodeTool({ target: { path: "src/prn.py", kind: "file" }, pattern: "print($A)", language: "python" }).decision, "deny");
});

test("Windows reserved device names padded with spaces before the extension are refused (RESERVED-SPACE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planCodeTool({ target: { path: "src/prn .py", kind: "file" }, pattern: "print($A)", language: "python" }).decision, "deny");
});
test("Windows console device names CONIN$/CONOUT$ are refused (RESERVED-CONSOLE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planCodeTool({ target: { path: "src/CONIN$.py", kind: "file" }, pattern: "print($A)", language: "python" }).decision, "deny");
});
test("Windows-forbidden filename characters in a path segment are refused (INVALID-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planCodeTool({ target: { path: "src/a*b.py", kind: "file" }, pattern: "print($A)", language: "python" }).decision, "deny");
});

test("NTFS alternate data stream paths are refused in any segment (ADS-SWEEP-2, 2026-12-08)", () => {
  assert.equal(planCodeTool({ target: { path: "C:/src:hidden/app.py", kind: "file" }, pattern: "x", language: "python" }).decision, "deny");
  assert.equal(planCodeTool({ target: { path: "C:/src/app.py:hidden", kind: "file" }, pattern: "x", language: "python" }).decision, "deny");
});

test("paths carrying control characters are refused (CONTROL-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planCodeTool({ target: { path: "C:/sr\u0001c/app.py", kind: "file" }, pattern: "x", language: "python" }).decision, "deny");
});

test("a path segment longer than 255 characters is refused (SEGMENT-LENGTH-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planCodeTool({ target: { path: `C:/src/${"a".repeat(256)}.py`, kind: "file" }, pattern: "x", language: "python" }).decision, "deny");
});

test("an expansion spelling in a path is refused (ENV-EXPANSION-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planCodeTool({ target: { path: "%USERPROFILE%\\src\\x.py", kind: "file" }, pattern: "x", language: "python" }).decision, "deny");
});
