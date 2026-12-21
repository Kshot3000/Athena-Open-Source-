import { test } from "node:test";
import assert from "node:assert/strict";
import {
  INDEX_EVAL_CASES,
  INDEX_FILE_EXTENSIONS,
  INDEX_LIMITS,
  INDEX_OPERATIONS,
  planLocalIndex,
  scoreIndexEval,
  shapeIndexAck,
  shapeIndexResult,
} from "../ui/local-index.mjs";

const NOTE = { id: "notes-1", path: "notes/shopping.md", bytes: 4200 };

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = INDEX_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreIndexEval(INDEX_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", operation: "search", query: "invoice", expected: "deny", note: "deliberately wrong" }];
  const { passed, total, failures } = scoreIndexEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "allow");
});

test("the staged statements are fixed templates with every caller value bound as a parameter", () => {
  const search = planLocalIndex({ query: "invoice total" });
  assert.equal(search.ok, true);
  assert.equal(search.readOnly, true);
  assert.equal(search.request.engine, "sqlite-fts5");
  assert.equal(search.request.template, INDEX_OPERATIONS.search.template);
  assert.ok(!search.request.template.includes("invoice"), "query words never enter SQL/FTS text");
  assert.deepEqual([...search.request.bindings], ["invoice total"]);
  const index = planLocalIndex({ operation: "index", source: NOTE });
  assert.equal(index.request.template, INDEX_OPERATIONS.index.template);
  assert.deepEqual([...index.request.bindings], ["notes-1"], "the source path/body are read by the runner, only the id is bound here");
  const remove = planLocalIndex({ operation: "remove", source: NOTE });
  assert.equal(remove.request.template, INDEX_OPERATIONS.remove.template);
});

test("SQL and FTS syntax are refused in every spelling and field", () => {
  for (const extra of [
    { operation: "search", query: "a AND b" },
    { operation: "search", query: "a or b" },
    { operation: "search", query: "NEAR(a b)" },
    { operation: "search", query: "title:invoice" },
    { operation: "search", query: "inv*" },
    { operation: "search", query: "invoice", sql: "SELECT 1" },
    { operation: "search", query: "invoice", match: "invoice" },
    { operation: "search", query: "invoice", orderBy: "rank" },
    { operation: "search", query: "invoice", extensions: ["fts5"] },
    { operation: "drop-table" },
  ]) {
    const plan = planLocalIndex(extra);
    assert.equal(plan.decision, "deny", JSON.stringify(extra));
    assert.equal(plan.request, null);
  }
});

test("the plan discloses scope, deletion, persistence and the owed reviews", () => {
  const plan = planLocalIndex({ query: "invoice" });
  assert.match(plan.disclosure.scope, /no directory, glob or home-folder indexing/);
  assert.match(plan.disclosure.deletion, /leaves no searchable trace/);
  assert.match(plan.disclosure.persistence, /encryption\/OS-vault review/);
  assert.match(plan.disclosure.dataFlow, /untrusted data/);
  assert.match(plan.disclosure.license, /still owed/);
  assert.match(plan.disclosure.efficacy, /not independently evaluated/);
  assert.match(plan.request.mode, /persistence not staged/);
});

test("the source gate: one local admitted file, sized under the bound, never a vault, URL or directory", () => {
  for (const source of [
    undefined,
    { id: "x", path: "", bytes: 1 },
    { id: "bad id!", path: "notes/a.md", bytes: 1 },
    { id: "x", path: "https://example.com/a.md", bytes: 1 },
    { id: "x", path: "/home/owner/.ssh/id.txt", bytes: 1 },
    { id: "x", path: "/home/owner", bytes: 1 },
    { id: "x", path: "notes/a.pdf", bytes: 1 },
    { id: "x", path: "notes/a.md" },
    { id: "x", path: "notes/a.md", bytes: INDEX_LIMITS.maxFileBytes + 1 },
    { id: "x", path: "notes/a.md", bytes: -1 },
  ]) {
    assert.equal(planLocalIndex({ operation: "index", source }).decision, "deny", JSON.stringify(source));
  }
  for (const ext of INDEX_FILE_EXTENSIONS) {
    assert.equal(
      planLocalIndex({ operation: "index", source: { id: "s1", path: `notes/a${ext}`, bytes: 0 } }).decision,
      "allow",
      ext,
    );
  }
});

test("a failed search shapes as an error, never as no results; a well-formed empty result is zero hits", () => {
  for (const raw of [null, undefined, "not json", 42, { hits: "nope" }]) {
    const shaped = shapeIndexResult(raw);
    assert.equal(shaped.status, "error", JSON.stringify(raw));
    assert.equal(shaped.hits, null);
  }
  const empty = shapeIndexResult({ hits: [] });
  assert.equal(empty.status, "ok");
  assert.deepEqual([...empty.hits], []);
});

test("hits are capped and stamped untrusted; an unreadable ack never claims done", () => {
  const many = Array.from({ length: INDEX_LIMITS.maxHits + 5 }, (_, i) => ({
    source_id: `s${i}`,
    title: "t".repeat(200),
    snippet: "x".repeat(300),
  }));
  const shaped = shapeIndexResult({ hits: many });
  assert.equal(shaped.hits.length, INDEX_LIMITS.maxHits);
  assert.equal(shaped.truncated, true);
  assert.ok(shaped.hits[0].title.length <= INDEX_LIMITS.maxTitleChars);
  assert.ok(shaped.hits[0].snippet.length <= INDEX_LIMITS.maxSnippetChars);
  assert.match(shaped.hits[0].trust, /untrusted/);
  for (const raw of [null, "junk", {}, { done: "yes" }]) {
    const ack = shapeIndexAck(raw);
    assert.equal(ack.status, "error", JSON.stringify(raw));
    assert.equal(ack.done, null);
  }
  const ok = shapeIndexAck({ done: true, source_id: "notes-1" });
  assert.equal(ok.status, "ok");
  assert.equal(ok.done, true);
  assert.equal(ok.sourceId, "notes-1");
});

test("Windows drive paths are local files, not schemes (DRIVE-SCHEME-SWEEP-1)", () => {
  assert.equal(planLocalIndex({ operation: "index", source: { id: "notes-1", path: "C:/notes/shopping.md", bytes: 4200 } }).ok, true);
  assert.equal(planLocalIndex({ operation: "index", source: { id: "notes-1", path: "C:\\notes\\shopping.md", bytes: 4200 } }).ok, true);
  assert.equal(planLocalIndex({ operation: "index", source: { id: "notes-1", path: "https://example.com/shopping.md", bytes: 4200 } }).ok, false);
});

test("UNC network paths are refused in both spellings (UNC-SWEEP-1, 2026-12-08)", () => {
  for (const P of ["\\\\evilhost\\share\\", "//evilhost/share/"]) {
  assert.equal(planLocalIndex({ operation: "index", source: { id: "unc-1", path: P + "shopping.md", bytes: 1000 } }).decision, "deny");
  }
});

test("trailing dot/space path segments are refused (TRAILING-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planLocalIndex({ operation: "index", source: { id: "trail-1", path: "notes /shopping.md", bytes: 1000 } }).decision, "deny");
});

test("Windows reserved device names are refused (RESERVED-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planLocalIndex({ operation: "index", source: { id: "res-1", path: "notes/aux.md", bytes: 1000 } }).decision, "deny");
});

test("Windows reserved device names padded with spaces before the extension are refused (RESERVED-SPACE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planLocalIndex({ operation: "index", source: { id: "res-1", path: "notes/aux .md", bytes: 1000 } }).decision, "deny");
});
test("Windows console device names CONIN$/CONOUT$ are refused (RESERVED-CONSOLE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planLocalIndex({ operation: "index", source: { id: "res-1", path: "notes/CONIN$.md", bytes: 1000 } }).decision, "deny");
});
test("Windows-forbidden filename characters in a path segment are refused (INVALID-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planLocalIndex({ operation: "index", source: { id: "res-1", path: "notes/a*b.md", bytes: 1000 } }).decision, "deny");
});

test("NTFS alternate data stream paths are refused in any segment (ADS-SWEEP-2, 2026-12-08)", () => {
  assert.equal(planLocalIndex({ operation: "index", source: { id: "notes-1", path: "C:/notes:hidden/shopping.md", bytes: 4200 } }).decision, "deny");
  assert.equal(planLocalIndex({ operation: "index", source: { id: "notes-1", path: "C:/notes/shopping.md:hidden", bytes: 4200 } }).decision, "deny");
});

test("paths carrying control characters are refused (CONTROL-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planLocalIndex({ operation: "index", source: { id: "notes-1", path: "C:/no\u0001tes/shopping.md", bytes: 4200 } }).decision, "deny");
});

test("a path segment longer than 255 characters is refused (SEGMENT-LENGTH-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planLocalIndex({ operation: "index", source: { id: "notes-1", path: `C:/notes/${"a".repeat(256)}.md`, bytes: 4200 } }).decision, "deny");
});

test("an expansion spelling in a path is refused (ENV-EXPANSION-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planLocalIndex({ operation: "index", source: { id: "notes-1", path: "%USERPROFILE%\\notes\\a.md", bytes: 4200 } }).decision, "deny");
});
