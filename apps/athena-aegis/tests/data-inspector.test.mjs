import assert from "node:assert/strict";
import test from "node:test";
import { inspectLocalData, dataFormatForName } from "../ui/data-inspector.mjs";

test("validates JSON without copying keys or values to its report", () => {
  assert.equal(inspectLocalData("json", '\uFEFF{"internal":"sample"}'),
    "JSON is valid.\nTop-level type: object.\nKeys: 1.");
  assert.match(inspectLocalData("json", "[1,2]"), /Items: 2/);
  assert.match(inspectLocalData("json", "null"), /Top-level type: null/);
  assert.throws(() => inspectLocalData("json", '{"private":}'), /^Error: Invalid JSON\./);
});

test("counts CSV records with quoted delimiters, escaped quotes, mixed lines and blank cells", () => {
  const report = inspectLocalData("csv",
    'region,notes,region,\r\nnorth,"comma, and ""quotes""",north,\r\nsouth,"two\nlines",south,ok\r\nwest,short\r\n\r\n');
  assert.match(report, /Columns in header: 4/);
  assert.match(report, /Data rows: 3/);
  assert.match(report, /Rows with a different column count: 1/);
  assert.match(report, /Empty cells: 1/);
  assert.match(report, /Blank column names: 1/);
  assert.match(report, /Repeated column names: 1/);
  assert.doesNotMatch(report, /north|quotes|region/);
});

test("reports unfinished CSV quoting and enforces the UTF-8 input budget", () => {
  assert.throws(() => inspectLocalData("csv", 'name,status\nhello,"pending'), /record 2/);
  assert.throws(() => inspectLocalData("csv", 'name,status\nhello,"ready"x'), /record 2/);
  assert.throws(() => inspectLocalData("log", "é".repeat(270_000)), /512 KiB/);
  assert.throws(() => inspectLocalData("log", "     "), /Choose a file/);
});

test("log reports count recognized severity markers without exposing log lines", () => {
  const report = inspectLocalData("log",
    "[ERROR] sample password\n2026-11-22 WARN: slow\nlevel=info started\nFATAL stopped\nplain line\n\n");
  assert.match(report, /Nonblank lines: 5/);
  assert.match(report, /error, fatal or critical markers: 2/);
  assert.match(report, /warning markers: 1/);
  assert.match(report, /info markers: 1/);
  assert.doesNotMatch(report, /password|slow|started/);
});
