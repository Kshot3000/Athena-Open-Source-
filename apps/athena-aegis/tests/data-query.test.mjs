import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DATA_EVAL_CASES,
  DATA_FILE_EXTENSIONS,
  DATA_LIMITS,
  DATA_OPERATIONS,
  planDataQuery,
  scoreDataEval,
  shapeDataResult,
} from "../ui/data-query.mjs";

const CSV = { path: "sales.csv", bytes: 1200 };

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = DATA_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreDataEval(DATA_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", expected: "deny", file: CSV, note: "deliberately wrong" }];
  const { passed, total, failures } = scoreDataEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "allow");
});

test("the staged request is a fixed template with the file bound as a parameter", () => {
  const plan = planDataQuery({ file: CSV });
  assert.equal(plan.ok, true);
  assert.equal(plan.readOnly, true);
  assert.equal(plan.request.engine, "duckdb");
  assert.equal(plan.request.mode, "memory-read-only");
  assert.equal(plan.request.externalAccess, "disabled");
  assert.equal(plan.request.extensions, "disabled");
  assert.ok(!plan.request.template.includes("sales.csv"), "the file path never enters SQL text");
  const grouped = planDataQuery({ operation: "group-sum", groupColumn: "region", valueColumn: "amount", file: CSV });
  assert.equal(grouped.request.template, DATA_OPERATIONS["group-sum"].template);
  assert.deepEqual([...grouped.request.columns], ["region", "amount"]);
});

test("arbitrary SQL is refused in every spelling and field", () => {
  for (const extra of [
    { sql: "SELECT 1" },
    { query: "SELECT 1" },
    { SQL: "SELECT 1" },
    { operation: "query" },
    { operation: "attach" },
    { operation: "group-count", groupColumn: "x; DROP TABLE y" },
    { operation: "group-count", groupColumn: "region name" },
    { operation: "group-sum", groupColumn: "region", valueColumn: "drop" },
  ]) {
    const plan = planDataQuery({ file: CSV, ...extra });
    assert.equal(plan.decision, "deny", JSON.stringify(extra));
    assert.equal(plan.request, null);
  }
});

test("writes, exports and extensions are refused; the plan discloses all of it", () => {
  for (const extra of [{ export: "out.csv" }, { output: "out.csv" }, { extensions: ["httpfs"] }, { flags: "--allow-unsigned" }]) {
    assert.equal(planDataQuery({ file: CSV, ...extra }).decision, "deny", JSON.stringify(extra));
  }
  const plan = planDataQuery({ file: CSV });
  assert.match(plan.disclosure.writes, /no write or export path/);
  assert.match(plan.disclosure.dataFlow, /external access and extensions are disabled/);
  assert.match(plan.disclosure.scope, /byte bound proven before the run/);
  assert.match(plan.disclosure.license, /license\/redistribution review is still owed/);
  assert.match(plan.disclosure.efficacy, /not independently evaluated/);
});

test("the file gate: one local admitted file, sized under the bound, never a vault or a URL", () => {
  for (const file of [
    undefined,
    { path: "", bytes: 1 },
    { path: "https://example.com/x.csv", bytes: 1 },
    { path: "file:///data/x.csv", bytes: 1 },
    { path: "/home/owner/.aws/x.csv", bytes: 1 },
    { path: "book.xlsx", bytes: 1 },
    { path: "sales.csv" },
    { path: "sales.csv", bytes: DATA_LIMITS.maxFileBytes + 1 },
    { path: "sales.csv", bytes: -1 },
  ]) {
    assert.equal(planDataQuery({ file }).decision, "deny", JSON.stringify(file));
  }
  for (const ext of DATA_FILE_EXTENSIONS) {
    assert.equal(planDataQuery({ file: { path: `data${ext}`, bytes: 0 } }).decision, "allow", ext);
  }
});

test("a failed query shapes as an error, never as no rows; a well-formed empty result is zero rows", () => {
  for (const raw of [null, undefined, "not json", 42, { rows: "nope" }]) {
    const shaped = shapeDataResult(raw);
    assert.equal(shaped.status, "error", JSON.stringify(raw));
    assert.equal(shaped.rows, null);
  }
  const empty = shapeDataResult({ columns: ["rows"], rows: [] });
  assert.equal(empty.status, "ok");
  assert.deepEqual([...empty.rows], []);
});

test("results are capped: rows, columns, string length; non-finite numbers shape as null", () => {
  const many = Array.from({ length: DATA_LIMITS.maxRows + 5 }, () => [1, "x".repeat(200), Infinity]);
  const shaped = shapeDataResult({ columns: ["n", "label", "v"], rows: many });
  assert.equal(shaped.rows.length, DATA_LIMITS.maxRows);
  assert.equal(shaped.truncated, true);
  assert.ok(shaped.rows[0][1].length <= DATA_LIMITS.maxLabelChars);
  assert.equal(shaped.rows[0][2], null, "a non-finite number is never presented as a value");
  assert.equal(shaped.rows[0][0], 1);
});

test("Windows drive paths are local files, not schemes (DRIVE-SCHEME-SWEEP-1)", () => {
  assert.equal(planDataQuery({ file: { path: "C:/data/sales.csv", bytes: 1200 } }).ok, true);
  assert.equal(planDataQuery({ file: { path: "C:\\data\\sales.csv", bytes: 1200 } }).ok, true);
  assert.equal(planDataQuery({ file: { path: "s3://bucket/sales.csv", bytes: 1200 } }).ok, false);
  assert.equal(planDataQuery({ file: { path: "C:sales.csv", bytes: 1200 } }).ok, false);
});

test("UNC network paths are refused in both spellings (UNC-SWEEP-1, 2026-12-08)", () => {
  for (const P of ["\\\\evilhost\\share\\", "//evilhost/share/"]) {
  assert.equal(planDataQuery({ file: { path: P + "sales.csv", bytes: 1200 } }).decision, "deny");
  }
});

test("trailing dot/space path segments are refused (TRAILING-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planDataQuery({ file: { path: "data /sales.csv", bytes: 1200 } }).decision, "deny");
});

test("Windows reserved device names are refused (RESERVED-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planDataQuery({ file: { path: "data/com1.csv", bytes: 1200 } }).decision, "deny");
});

test("Windows reserved device names padded with spaces before the extension are refused (RESERVED-SPACE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planDataQuery({ file: { path: "data/com1 .csv", bytes: 1200 } }).decision, "deny");
});
test("Windows console device names CONIN$/CONOUT$ are refused (RESERVED-CONSOLE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planDataQuery({ file: { path: "data/CONIN$.csv", bytes: 1200 } }).decision, "deny");
});
test("Windows-forbidden filename characters in a path segment are refused (INVALID-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planDataQuery({ file: { path: "data/a*b.csv", bytes: 1200 } }).decision, "deny");
});

test("NTFS alternate data stream paths are refused in any segment (ADS-SWEEP-2, 2026-12-08)", () => {
  assert.equal(planDataQuery({ file: { path: "C:/data:hidden/sales.csv", bytes: 1200 } }).decision, "deny");
  assert.equal(planDataQuery({ file: { path: "C:/data/sales.csv:hidden", bytes: 1200 } }).decision, "deny");
});

test("paths carrying control characters are refused (CONTROL-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planDataQuery({ file: { path: "C:/da\u0001ta/sales.csv", bytes: 1200 } }).decision, "deny");
});

test("a path segment longer than 255 characters is refused (SEGMENT-LENGTH-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planDataQuery({ file: { path: `C:/data/${"a".repeat(256)}.csv`, bytes: 1200 } }).decision, "deny");
});

test("an expansion spelling in a path is refused (ENV-EXPANSION-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planDataQuery({ file: { path: "$HOME/data/x.csv", bytes: 1200 } }).decision, "deny");
});
