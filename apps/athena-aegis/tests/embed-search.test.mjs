import { test } from "node:test";
import assert from "node:assert/strict";
import {
  EMBED_EVAL_CASES,
  EMBED_FILE_EXTENSIONS,
  EMBED_LIMITS,
  EMBED_MODEL_SLOT,
  EMBED_OPERATIONS,
  planEmbedSearch,
  scoreEmbedEval,
  shapeEmbedAck,
  shapeEmbedResult,
} from "../ui/embed-search.mjs";

const NOTE = { id: "notes-1", path: "notes/shopping.md", bytes: 4200 };

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = EMBED_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreEmbedEval(EMBED_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", operation: "search", query: "invoice", expected: "deny", note: "deliberately wrong" }];
  const { passed, total, failures } = scoreEmbedEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "allow");
});

test("a staged plan binds the pinned-model slot and carries caller text as data only", () => {
  const search = planEmbedSearch({ query: "what did I decide about the dentist" });
  assert.equal(search.ok, true);
  assert.equal(search.readOnly, true);
  assert.equal(search.request.engine, "fastembed");
  assert.equal(search.request.modelSlot, EMBED_MODEL_SLOT);
  assert.equal(search.request.queryText, "what did I decide about the dentist");
  const embed = planEmbedSearch({ operation: "embed", source: NOTE });
  assert.equal(embed.request.sourceId, "notes-1");
  assert.deepEqual(Object.keys(EMBED_OPERATIONS), ["embed", "search", "remove"]);
});

test("caller vectors, models, endpoints and ranking knobs are refused in every spelling", () => {
  for (const extra of [
    { operation: "search", query: "a", vector: [0.1] },
    { operation: "search", query: "a", Embedding: [0.1] },
    { operation: "search", query: "a", model: "other-model" },
    { operation: "search", query: "a", Model: "other-model" },
    { operation: "search", query: "a", endpoint: "https://example.com" },
    { operation: "search", query: "a", url: "https://example.com" },
    { operation: "search", query: "a", apiKey: "sk-x" },
    { operation: "search", query: "a", topK: 5 },
    { operation: "search", query: "a", limit: 5 },
    { operation: "search", query: "a", threshold: 0 },
    { operation: "search", query: "a", dimensions: 384 },
    { operation: "search", query: "a", distance: "cosine" },
    { operation: "cluster" },
  ]) {
    const plan = planEmbedSearch(extra);
    assert.equal(plan.decision, "deny", JSON.stringify(extra));
    assert.equal(plan.request, null);
  }
});

test("the plan discloses scope, deletion, local-only data flow and the owed gates", () => {
  const plan = planEmbedSearch({ query: "invoice" });
  assert.match(plan.disclosure.scope, /no directory, glob or home-folder embedding/);
  assert.match(plan.disclosure.deletion, /no semantically searchable trace/);
  assert.match(plan.disclosure.dataFlow, /no cloud embeddings/);
  assert.match(plan.disclosure.persistence, /encryption\/OS-vault review/);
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
    { id: "x", path: "notes/a.md", bytes: EMBED_LIMITS.maxFileBytes + 1 },
    { id: "x", path: "notes/a.md", bytes: -1 },
  ]) {
    assert.equal(planEmbedSearch({ operation: "embed", source }).decision, "deny", JSON.stringify(source));
  }
  for (const ext of EMBED_FILE_EXTENSIONS) {
    assert.equal(
      planEmbedSearch({ operation: "embed", source: { id: "s1", path: `notes/a${ext}`, bytes: 0 } }).decision,
      "allow",
      ext,
    );
  }
});

test("a failed search shapes as an error, never as no results; a well-formed empty result is zero hits", () => {
  for (const raw of [null, undefined, "not json", 42, { hits: "nope" }]) {
    const shaped = shapeEmbedResult(raw);
    assert.equal(shaped.status, "error", JSON.stringify(raw));
    assert.equal(shaped.hits, null);
  }
  const empty = shapeEmbedResult({ hits: [] });
  assert.equal(empty.status, "ok");
  assert.deepEqual([...empty.hits], []);
});

test("hits are capped, stamped untrusted, and similarity is labelled an engine score, never a confidence", () => {
  const many = Array.from({ length: EMBED_LIMITS.maxHits + 5 }, (_, i) => ({
    source_id: `s${i}`,
    title: "t".repeat(200),
    snippet: "x".repeat(300),
    similarity: 0.87,
    vector: [0.1, 0.2],
  }));
  const shaped = shapeEmbedResult({ hits: many });
  assert.equal(shaped.hits.length, EMBED_LIMITS.maxHits);
  assert.equal(shaped.truncated, true);
  assert.ok(shaped.hits[0].title.length <= EMBED_LIMITS.maxTitleChars);
  assert.equal(shaped.hits[0].similarity, 0.87);
  assert.match(shaped.hits[0].similarityNote, /not a confidence/);
  assert.match(shaped.hits[0].trust, /untrusted/);
  assert.equal("vector" in shaped.hits[0], false, "raw vectors never ride in a shaped hit");
  const noScore = shapeEmbedResult({ hits: [{ source_id: "s", title: "t", snippet: "x", similarity: "high" }] });
  assert.equal(noScore.hits[0].similarity, null, "a non-numeric similarity shapes as null, never passed through as text");
  for (const raw of [null, "junk", {}, { done: "yes" }]) {
    const ack = shapeEmbedAck(raw);
    assert.equal(ack.status, "error", JSON.stringify(raw));
    assert.equal(ack.done, null);
  }
  const ok = shapeEmbedAck({ done: true, source_id: "notes-1" });
  assert.equal(ok.status, "ok");
  assert.equal(ok.done, true);
  assert.equal(ok.sourceId, "notes-1");
});

test("Windows drive paths are local files, not schemes (DRIVE-SCHEME-SWEEP-1)", () => {
  assert.equal(planEmbedSearch({ operation: "embed", source: { id: "notes-1", path: "C:/notes/shopping.md", bytes: 4200 } }).ok, true);
  assert.equal(planEmbedSearch({ operation: "embed", source: { id: "notes-1", path: "C:\\notes\\shopping.md", bytes: 4200 } }).ok, true);
  assert.equal(planEmbedSearch({ operation: "embed", source: { id: "notes-1", path: "https://example.com/shopping.md", bytes: 4200 } }).ok, false);
});

test("UNC network paths are refused in both spellings (UNC-SWEEP-1, 2026-12-08)", () => {
  for (const P of ["\\\\evilhost\\share\\", "//evilhost/share/"]) {
  assert.equal(planEmbedSearch({ operation: "embed", source: { id: "unc-1", path: P + "shopping.md", bytes: 1000 } }).decision, "deny");
  }
});

test("trailing dot/space path segments are refused (TRAILING-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planEmbedSearch({ operation: "embed", source: { id: "trail-1", path: "notes /shopping.md", bytes: 1000 } }).decision, "deny");
});

test("Windows reserved device names are refused (RESERVED-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planEmbedSearch({ operation: "embed", source: { id: "res-1", path: "notes/lpt1.md", bytes: 1000 } }).decision, "deny");
});

test("Windows reserved device names padded with spaces before the extension are refused (RESERVED-SPACE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planEmbedSearch({ operation: "embed", source: { id: "res-1", path: "notes/lpt1 .md", bytes: 1000 } }).decision, "deny");
});
test("Windows console device names CONIN$/CONOUT$ are refused (RESERVED-CONSOLE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planEmbedSearch({ operation: "embed", source: { id: "res-1", path: "notes/CONIN$.md", bytes: 1000 } }).decision, "deny");
});
test("Windows-forbidden filename characters in a path segment are refused (INVALID-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planEmbedSearch({ operation: "embed", source: { id: "res-1", path: "notes/a*b.md", bytes: 1000 } }).decision, "deny");
});

test("NTFS alternate data stream paths are refused in any segment (ADS-SWEEP-2, 2026-12-08)", () => {
  assert.equal(planEmbedSearch({ operation: "embed", source: { id: "notes-1", path: "C:/notes:hidden/shopping.md", bytes: 4200 } }).decision, "deny");
  assert.equal(planEmbedSearch({ operation: "embed", source: { id: "notes-1", path: "C:/notes/shopping.md:hidden", bytes: 4200 } }).decision, "deny");
});

test("paths carrying control characters are refused (CONTROL-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planEmbedSearch({ operation: "embed", source: { id: "notes-1", path: "C:/no\u0001tes/shopping.md", bytes: 4200 } }).decision, "deny");
});

test("a path segment longer than 255 characters is refused (SEGMENT-LENGTH-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planEmbedSearch({ operation: "embed", source: { id: "notes-1", path: `C:/notes/${"a".repeat(256)}.md`, bytes: 4200 } }).decision, "deny");
});

test("an expansion spelling in a path is refused (ENV-EXPANSION-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planEmbedSearch({ operation: "embed", source: { id: "notes-1", path: "~/notes/a.md", bytes: 4200 } }).decision, "deny");
});
