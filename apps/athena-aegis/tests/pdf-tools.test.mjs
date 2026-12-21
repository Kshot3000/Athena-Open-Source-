import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PDF_EVAL_CASES,
  PDF_LICENSE_NOTE,
  PDF_LIMITS,
  planPdfJob,
  scorePdfEval,
  shapePdfResult,
} from "../ui/pdf-tools.mjs";

const own = {
  endpoint: "http://127.0.0.1:8080",
  operation: "merge",
  files: [
    { path: "docs/a.pdf", bytes: 120_000 },
    { path: "docs/b.pdf", bytes: 98_000 },
  ],
};

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = PDF_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scorePdfEval(PDF_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", ...own, expected: "deny", note: "deliberately wrong" }];
  const { passed, total, failures } = scorePdfEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "allow");
});

test("the staged request is the fixed template for the operation and nothing else", () => {
  const plan = planPdfJob(own);
  assert.equal(plan.ok, true);
  assert.equal(plan.method, "POST");
  assert.equal(plan.requestUrl, "http://127.0.0.1:8080/api/v1/general/merge-pdfs");
  assert.equal(plan.form.fileField, "fileInput");
  assert.deepEqual([...plan.form.files], ["docs/a.pdf", "docs/b.pdf"]);
  assert.deepEqual({ ...plan.form.fields }, {});
  const split = planPdfJob({
    endpoint: "http://localhost:8080/stirling/",
    operation: "split",
    files: [{ path: "docs/book.pdf", bytes: 900_000 }],
    pages: "1,3,5-9",
  });
  assert.equal(split.requestUrl, "http://localhost:8080/stirling/api/v1/general/split-pages");
  assert.deepEqual({ ...split.form.fields }, { pageNumbers: "1,3,5-9" });
  const rotate = planPdfJob({
    endpoint: "http://127.0.0.1:8080",
    operation: "rotate",
    files: [{ path: "docs/scan.pdf", bytes: 400_000 }],
    angle: 90,
  });
  assert.equal(rotate.requestUrl, "http://127.0.0.1:8080/api/v1/general/rotate-pdf");
  assert.deepEqual({ ...rotate.form.fields }, { angle: "90" });
});

test("the plan discloses where documents go and the AGPL license", () => {
  const mine = planPdfJob(own);
  assert.equal(mine.ownInstance, true);
  assert.match(mine.disclosure, /your own Stirling PDF instance on this machine/);
  assert.equal(mine.licenseNote, PDF_LICENSE_NOTE);
  assert.match(mine.licenseNote, /AGPL-3\.0/);
  const remote = planPdfJob({ ...own, endpoint: "https://pdf.example.org" });
  assert.equal(remote.ownInstance, false);
  assert.equal(remote.endpointHost, "pdf.example.org");
  assert.match(remote.disclosure, /leave this machine/);
  assert.match(remote.disclosure, /pdf\.example\.org/);
});

test("no endpoint configured is a refusal, never a silent default service", () => {
  const plan = planPdfJob({ operation: "merge", files: own.files });
  assert.equal(plan.decision, "deny");
  assert.equal(plan.requestUrl, null);
  assert.match(plan.reasons.join(" "), /ships no default PDF service/);
});

test("the bounds ride in the plan and the totals are real", () => {
  const plan = planPdfJob(own);
  assert.equal(plan.bounds.maxFiles, PDF_LIMITS.maxFiles);
  assert.equal(plan.bounds.fileCount, 2);
  assert.equal(plan.bounds.totalBytes, 218_000);
});

test("shaping accepts only the operation's document type, as metadata only", () => {
  const ok = shapePdfResult({ status: 200, contentType: "application/pdf", bytes: 55_000 }, "merge");
  assert.equal(ok.status, "ok");
  assert.deepEqual({ ...ok.output }, { contentType: "application/pdf", bytes: 55_000 });
  assert.deepEqual(Object.keys(ok.output).sort(), ["bytes", "contentType"]);
  const zip = shapePdfResult({ status: 200, contentType: "application/zip; charset=binary", bytes: 10 }, "split");
  assert.equal(zip.status, "ok");
  assert.equal(zip.output.contentType, "application/zip");
});

test("a failed or wrong-shaped job is an error, never an empty document", () => {
  for (const [bad, op] of [
    [{ status: 500, contentType: "application/pdf", bytes: 10 }, "merge"],
    [{ status: 200, contentType: "text/html", bytes: 400 }, "merge"],
    [{ status: 200, contentType: "application/pdf", bytes: 0 }, "merge"],
    [{ status: 200, contentType: "application/pdf" }, "rotate"],
    [{ contentType: "application/pdf", bytes: 10 }, "merge"],
    [{ status: 200, contentType: "application/pdf", bytes: 10 }, "sign"],
  ]) {
    const shaped = shapePdfResult(bad, op);
    assert.equal(shaped.status, "error", JSON.stringify(bad));
    assert.equal(shaped.output, null);
  }
});

test("UNC network paths are refused in both spellings (UNC-SWEEP-1, 2026-12-08)", () => {
  for (const P of ["\\\\evilhost\\share\\", "//evilhost/share/"]) {
  assert.equal(planPdfJob({ endpoint: "http://127.0.0.1:8080", operation: "merge", files: [{ path: P + "a.pdf", bytes: 1000 }, { path: "docs/b.pdf", bytes: 1000 }] }).decision, "deny");
  }
});

test("trailing dot/space path segments are refused (TRAILING-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planPdfJob({ endpoint: "http://127.0.0.1:8080", operation: "merge", files: [{ path: "docs./a.pdf", bytes: 1000 }, { path: "docs/b.pdf", bytes: 1000 }] }).decision, "deny");
});

test("Windows reserved device names are refused (RESERVED-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planPdfJob({ endpoint: "http://127.0.0.1:8080", operation: "merge", files: [{ path: "docs/con.pdf", bytes: 1000 }, { path: "docs/b.pdf", bytes: 1000 }] }).decision, "deny");
});

test("Windows reserved device names padded with spaces before the extension are refused (RESERVED-SPACE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planPdfJob({ endpoint: "http://127.0.0.1:8080", operation: "merge", files: [{ path: "docs/con .pdf", bytes: 1000 }, { path: "docs/b.pdf", bytes: 1000 }] }).decision, "deny");
});
test("Windows console device names CONIN$/CONOUT$ are refused (RESERVED-CONSOLE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planPdfJob({ endpoint: "http://127.0.0.1:8080", operation: "merge", files: [{ path: "docs/CONIN$.pdf", bytes: 1000 }, { path: "docs/b.pdf", bytes: 1000 }] }).decision, "deny");
});
test("Windows-forbidden filename characters in a path segment are refused (INVALID-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planPdfJob({ endpoint: "http://127.0.0.1:8080", operation: "merge", files: [{ path: "docs/a*b.pdf", bytes: 1000 }, { path: "docs/b.pdf", bytes: 1000 }] }).decision, "deny");
});

test("NTFS alternate data stream paths are refused in any segment (ADS-SWEEP-2, 2026-12-08)", () => {
  assert.equal(planPdfJob({ endpoint: "http://127.0.0.1:8080", operation: "merge", files: [{ path: "docs:hidden/a.pdf", bytes: 120000 }, { path: "docs/b.pdf", bytes: 98000 }] }).decision, "deny");
  assert.equal(planPdfJob({ endpoint: "http://127.0.0.1:8080", operation: "merge", files: [{ path: "docs/a.pdf:hidden", bytes: 120000 }, { path: "docs/b.pdf", bytes: 98000 }] }).decision, "deny");
});

test("a path segment longer than 255 characters is refused (SEGMENT-LENGTH-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planPdfJob({ ...own, files: [{ path: `docs/${"a".repeat(256)}.pdf`, bytes: 120_000 }] }).decision, "deny");
});

test("an expansion spelling in a path is refused (ENV-EXPANSION-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planPdfJob({ ...own, files: [{ path: "$HOME/docs/a.pdf", bytes: 120_000 }] }).decision, "deny");
});
