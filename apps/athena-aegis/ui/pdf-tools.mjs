/**
 * PDF-tools plan layer (ADDON-PDF-1 slice 1, ADDON-PDF-PLAN-1).
 *
 * The PDF-tools add-on in docs/OPEN_SOURCE_ADDONS.md is
 * Stirling PDF: a suite the OWNER runs (AGPL-3.0, self-hosted)
 * that merges, splits and rotates PDFs. This module is the
 * DECISION + STAGING layer, in the same discipline as
 * web-search.mjs (owner endpoint), doc-convert.mjs
 * (owner-selected files) and workflow.mjs (fixed template,
 * license disclosed): it decides, stages one fixed request,
 * and shapes the outcome — it never fetches, uploads or opens
 * a file itself. Execution waits on a network/file runner
 * behind the Aegis gate; until one is wired, a plan is a
 * proposal the UI renders, never a side effect. Nothing here
 * claims a job has run — only that a request is safe to run
 * when a runner exists. No document ever goes to a third-party
 * PDF site: the only destination a plan can name is the
 * endpoint the owner configured.
 *
 * The board's acceptance rules, enforced here in order:
 *
 *   1. Owner-configured endpoint only — and NO default.
 *      Athena bundles no Stirling instance and ships no
 *      third-party endpoint: a job with no endpoint is
 *      refused, so a document can never silently leave for a
 *      service the owner did not pick.
 *   2. The endpoint is a plain http/https base URL. Embedded
 *      credentials are refused — credentials never travel
 *      through a plan — and a query string or fragment is
 *      refused: the plan builds the whole request, the
 *      endpoint contributes only scheme + host + port + base
 *      path.
 *   3. Fixed operation allowlist, fixed templates. The only
 *      operations are merge, split and rotate, each staged as
 *      POST <endpoint>/api/v1/general/<op> with the files
 *      under the one fixed multipart field and only the
 *      operation's own validated fields beside them. An
 *      unknown operation, a caller-supplied params/fields
 *      bag, or a field that belongs to a DIFFERENT operation
 *      is refused — the endpoint's wider API surface (OCR,
 *      convert, watermark, sign, ...) is not reachable through
 *      a plan until its own slice boards it.
 *   4. Owner-selected PDFs only, each gated as a file-read
 *      through gateToolCall — a PDF inside a secrets folder
 *      is denied exactly like the read, and an "ask" flag
 *      stages the request for display but it must not run
 *      unconfirmed. No URLs, no schemes, no "-" paths (a file
 *      to read, never a flag), .pdf extension only.
 *   5. Bounded, proven BEFORE the run. Every file's byte size
 *      is declared by the picker/probe; unknown size is
 *      refused, each file is capped, the file count is
 *      capped, and the TOTAL across files is capped — a
 *      merge of ten individually-legal PDFs is still a
 *      bounded job or it is not a plan.
 *   6. Operation fields are DATA, strictly spelled. Split's
 *      page selection must match digits/commas/hyphens/
 *      spaces only and name at least one page; rotate's
 *      angle must be exactly 90, 180 or 270. Anything else
 *      (a semicolon, a word, an expression) is refused, never
 *      sanitised into a guess.
 *   7. The plan DISCLOSES where documents go and under what
 *      license. It carries the endpoint host, whether it is
 *      the owner's own machine (loopback) or a remote host
 *      the owner picked — documents LEAVE this machine for a
 *      remote instance, and the UI must say so in plain words
 *      before anything is sent — plus the AGPL note:
 *      Stirling PDF is AGPL-3.0, the instance is the owner's,
 *      Athena bundles none of it.
 *   8. A failed job is an ERROR, never an empty PDF. The
 *      result shaper accepts only HTTP 200 with the
 *      operation's expected content type and a non-zero byte
 *      count, and returns METADATA ONLY (status, content
 *      type, bytes) — the produced document never rides
 *      through this module as content. Anything else shapes
 *      as status:"error" with output null: "the instance did
 *      not answer" must never be laundered into a blank
 *      document the owner might save over the original.
 */

import { gateToolCall } from "./tool-layer.mjs";
import { normalizeSearchPath } from "./file-search.mjs";

export const PDF_LIMITS = Object.freeze({
  maxFiles: 10,
  maxFileBytes: 50_000_000,
  maxTotalBytes: 100_000_000,
  maxPagesSpecChars: 120,
});

export const PDF_LICENSE_NOTE =
  "Stirling PDF is AGPL-3.0 — the instance is the owner's, run under its own license; Athena bundles none of it";

/**
 * The fixed operation allowlist. Each entry is the COMPLETE
 * template for that operation: its fixed API path, how many
 * files it takes, the one extra form field it accepts (with
 * its fixed multipart name), and the content types a real
 * answer may carry. Anything not listed here does not exist
 * as far as a plan is concerned.
 */
export const PDF_OPERATIONS = Object.freeze({
  merge: Object.freeze({
    apiPath: "/api/v1/general/merge-pdfs",
    minFiles: 2,
    maxFiles: PDF_LIMITS.maxFiles,
    extraField: null,
    resultContentTypes: Object.freeze(["application/pdf"]),
  }),
  split: Object.freeze({
    apiPath: "/api/v1/general/split-pages",
    minFiles: 1,
    maxFiles: 1,
    extraField: "pages",
    extraFormName: "pageNumbers",
    resultContentTypes: Object.freeze(["application/zip", "application/pdf"]),
  }),
  rotate: Object.freeze({
    apiPath: "/api/v1/general/rotate-pdf",
    minFiles: 1,
    maxFiles: 1,
    extraField: "angle",
    extraFormName: "angle",
    resultContentTypes: Object.freeze(["application/pdf"]),
  }),
});

const ROTATE_ANGLES = Object.freeze([90, 180, 270]);

function refusal(reasons) {
  return Object.freeze({
    ok: false,
    status: "refused",
    decision: "deny",
    requestUrl: null,
    operation: null,
    endpointHost: null,
    ownInstance: null,
    form: null,
    reasons: Object.freeze(reasons),
  });
}

function isLoopbackHost(hostname) {
  const h = hostname.toLowerCase();
  return (
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h === "127.0.0.1" ||
    h.startsWith("127.") ||
    h === "::1" ||
    h === "[::1]"
  );
}

function pdfExtension(path) {
  const name = path.split("/").pop() ?? "";
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot).toLowerCase() : "";
}

/**
 * Plan one PDF job:
 * { endpoint, operation, files: [{ path, bytes }], pages?,
 *   angle?, permissions? }.
 * Returns a frozen plan: a refusal { ok:false,
 * decision:"deny", reasons }, or a staged plan { ok:true,
 * decision:"allow"|"ask", method, requestUrl, operation,
 * endpointHost, ownInstance, disclosure, licenseNote, form,
 * bounds, reasons } where requestUrl + form are the COMPLETE
 * fixed request a runner may issue verbatim — nothing may be
 * appended to either. An "ask" decision stages the request
 * for display only; it must not run until the owner confirms
 * THIS job.
 */
export function planPdfJob(request = {}) {
  if (
    (request.params !== undefined && request.params !== null && String(request.params).length > 0) ||
    (request.fields !== undefined && request.fields !== null && String(request.fields).length > 0) ||
    (request.options !== undefined && request.options !== null && String(request.options).length > 0)
  ) {
    return refusal([
      "caller-supplied parameter bags are refused — each operation stages a fixed template with only its own validated fields",
    ]);
  }
  const endpointRaw = String(request.endpoint ?? "").trim();
  if (!endpointRaw) {
    return refusal([
      "no PDF endpoint is configured — Athena ships no default PDF service; the owner configures their own Stirling PDF instance first",
    ]);
  }
  let endpoint;
  try {
    endpoint = new URL(endpointRaw);
  } catch {
    return refusal(["the configured endpoint is not a valid URL — the owner configures a plain http or https base URL"]);
  }
  if (endpoint.protocol !== "http:" && endpoint.protocol !== "https:") {
    return refusal([
      `the configured endpoint uses ${endpoint.protocol} — only http and https instances can be used`,
    ]);
  }
  if (endpoint.username || endpoint.password) {
    return refusal([
      "the configured endpoint carries embedded credentials — credentials never travel through a plan; configure a credential-free instance URL",
    ]);
  }
  if (endpoint.search || endpoint.hash) {
    return refusal([
      "the configured endpoint carries a query string or fragment — the plan builds the whole request; the endpoint is a base URL only",
    ]);
  }

  const operation = String(request.operation ?? "");
  const op = PDF_OPERATIONS[operation];
  if (!op) {
    return refusal([
      `unknown PDF operation "${operation}" — a plan can only stage ${Object.keys(PDF_OPERATIONS).join(", ")}; the instance's wider API surface is not reachable through a plan`,
    ]);
  }
  for (const field of ["pages", "angle"]) {
    if (op.extraField !== field && request[field] !== undefined && request[field] !== null && String(request[field]).length > 0) {
      return refusal([
        `the ${field} field belongs to a different operation — ${operation} stages only its own fixed template`,
      ]);
    }
  }

  const files = Array.isArray(request.files) ? request.files : [];
  if (files.length < op.minFiles) {
    return refusal([
      operation === "merge"
        ? "merge needs at least two owner-selected PDFs — one file is not a merge"
        : `no PDF was selected — the owner picks the file for ${operation} first`,
    ]);
  }
  if (files.length > op.maxFiles) {
    return refusal([
      `${operation} takes at most ${op.maxFiles} file(s) per job — ${files.length} were selected`,
    ]);
  }
  const stagedFiles = [];
  let totalBytes = 0;
  let needsConfirmation = false;
  for (const file of files) {
    const rawPath = String(file?.path ?? "");
    const path = normalizeSearchPath(rawPath);
    if (!path) return refusal(["a selected file has no path — the owner picks each PDF first"]);
  if (/^[\\/]{2}/.test(rawPath.trimStart())) {
    return refusal(["a selected file path is a UNC network path: PDF jobs are local files only — a network share is not a file on this device"]);
  }
  if (/:/.test(rawPath.trimStart().replace(/^[A-Za-z]:/, ""))) {
    return refusal(["a selected file path names an NTFS alternate data stream: a colon segment addresses a hidden stream, not the file the owner selected"]);
  }
  if (rawPath.split(/[\\/]+/).some((seg) => seg !== "." && seg !== ".." && /[. ]$/.test(seg))) {
    return refusal(["a selected file path has a trailing dot or space in a segment: Windows strips those, so the path would resolve to a different file than the one the owner selected"]);
  }
  if (rawPath.split(/[\\/]+/).some((seg) => seg.length > 255)) {
    return refusal(["a selected file path has a segment longer than 255 characters: Windows allows at most 255 characters in one file or folder name, so it cannot name the file or folder selected"]);
  }
  if (/%[A-Za-z_][A-Za-z0-9_]*%|\$[A-Za-z0-9_{]|^~[^\\/]*([\\/]|$)/.test(rawPath)) {
    return refusal(["a selected file path carries an expansion spelling (%NAME%, $NAME or a leading ~): an interpreter that expands it would resolve a different path than the one checked, so it cannot name the file or folder selected"]);
  }
  if (rawPath.split(/[\\/]+/).some((seg) => /^(conin\$|conout\$|con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?=\.|$)/i.test(seg))) {
    return refusal(["a selected file path names a Windows reserved device name: CON, PRN, AUX, NUL, COM1-9 and LPT1-9 resolve to a device, not the file or folder selected"]);
  }
  if (rawPath.split(/[\\/]+/).some((seg) => /[<>"|?*]/.test(seg))) {
    return refusal(["a selected file path contains a character Windows forbids in a name (< > \" | ? *), so it cannot name the file or folder selected"]);
  }
    const isDrivePath = /^[A-Za-z]:\//.test(path);
    if (!isDrivePath && (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.includes("://"))) {
      return refusal([
        "a selected file path is a URL or carries a scheme: PDF jobs are local files only — a document is never fetched from the network into a job",
      ]);
    }
    if (rawPath.trimStart().startsWith("-")) {
      return refusal(["a selected file path starts with '-': a path is a file to read, never a flag"]);
    }
    if (/[\u0000-\u001f\u007f]/.test(rawPath)) {
      return refusal(["a selected file path carries control characters"]);
    }
    if (pdfExtension(path) !== ".pdf") {
      return refusal([`not a PDF file: ${path.split("/").pop() ?? path} — the PDF tools take PDFs only`]);
    }
    const { bytes } = file ?? {};
    if (!Number.isInteger(bytes) || bytes <= 0) {
      return refusal([
        `the size of ${path.split("/").pop() ?? path} is unknown — the picker probes it before a plan can bound the job`,
      ]);
    }
    if (bytes > PDF_LIMITS.maxFileBytes) {
      return refusal([
        `${path.split("/").pop() ?? path} is ${bytes} bytes, over the ${PDF_LIMITS.maxFileBytes}-byte bound for one PDF`,
      ]);
    }
    totalBytes += bytes;
    const verdict = gateToolCall("file-read", { path }, request.permissions);
    if (verdict.decision === "deny") return refusal(verdict.reasons);
    if (verdict.decision === "ask") needsConfirmation = true;
    stagedFiles.push(path);
  }
  if (totalBytes > PDF_LIMITS.maxTotalBytes) {
    return refusal([
      `the selected PDFs total ${totalBytes} bytes, over the ${PDF_LIMITS.maxTotalBytes}-byte bound for one job`,
    ]);
  }

  const formFields = {};
  if (op.extraField === "pages") {
    const pages = String(request.pages ?? "").trim();
    if (!pages) {
      return refusal(["split needs a page selection — which pages come out is the job, not a default"]);
    }
    if (pages.length > PDF_LIMITS.maxPagesSpecChars) {
      return refusal([
        `the page selection is ${pages.length} characters, over the ${PDF_LIMITS.maxPagesSpecChars}-character bound`,
      ]);
    }
    if (!/^[0-9,\-\s]+$/.test(pages) || !/[0-9]/.test(pages)) {
      return refusal([
        "the page selection must be page numbers, ranges and commas only (e.g. \"1,3,5-9\") — it is data for the fixed template, never an expression",
      ]);
    }
    formFields[op.extraFormName] = pages;
  }
  if (op.extraField === "angle") {
    const angle = Number(request.angle);
    if (!ROTATE_ANGLES.includes(angle)) {
      return refusal([
        `rotate's angle must be exactly one of ${ROTATE_ANGLES.join(", ")} — anything else is refused, never rounded into a guess`,
      ]);
    }
    formFields[op.extraFormName] = String(angle);
  }

  const base = endpoint.href.replace(/\/+$/, "");
  const ownInstance = isLoopbackHost(endpoint.hostname);
  return Object.freeze({
    ok: true,
    status: needsConfirmation ? "needs-confirmation" : "ready",
    decision: needsConfirmation ? "ask" : "allow",
    method: "POST",
    requestUrl: `${base}${op.apiPath}`,
    operation,
    endpointHost: endpoint.host,
    ownInstance,
    disclosure: ownInstance
      ? "your PDF files go to your own Stirling PDF instance on this machine"
      : `your PDF files are sent to the Stirling PDF instance you configured at ${endpoint.host} — they leave this machine`,
    licenseNote: PDF_LICENSE_NOTE,
    form: Object.freeze({
      contentType: "multipart/form-data",
      fileField: "fileInput",
      files: Object.freeze(stagedFiles),
      fields: Object.freeze(formFields),
    }),
    bounds: Object.freeze({ ...PDF_LIMITS, fileCount: stagedFiles.length, totalBytes }),
    reasons: Object.freeze(
      needsConfirmation
        ? ["file-read requires confirmation: confirm this job before its files are read"]
        : [],
    ),
  });
}

/**
 * Shape a finished job's outcome into what the UI may report.
 * Input: { status, contentType, bytes } — the HTTP status,
 * the response content type and the produced byte count from
 * the staged request, plus the operation that ran. Output:
 *   { status:"error", output:null, reason }
 *     — non-200 status, an unexpected content type, or a
 *     zero/unknown byte count. NEVER shaped as an empty
 *     document.
 *   { status:"ok", output:{ contentType, bytes }, reason:null }
 *     — METADATA ONLY. The produced document itself never
 *     rides through this module; a runner hands the bytes to
 *     the owner's chosen save path directly.
 */
export function shapePdfResult(result = {}, operation) {
  const error = (reason) => Object.freeze({ status: "error", output: null, reason });
  const op = PDF_OPERATIONS[String(operation ?? "")];
  if (!op) return error("the finished job names no known operation — its output cannot be trusted");
  if (!Number.isInteger(result.status)) {
    return error("the PDF job produced no HTTP status — its output cannot be trusted as a document");
  }
  if (result.status !== 200) {
    return error(`the PDF instance answered HTTP ${result.status} — that is an error, not an empty document`);
  }
  const contentType = String(result.contentType ?? "").split(";")[0].trim().toLowerCase();
  if (!op.resultContentTypes.includes(contentType)) {
    return error(
      `the PDF instance answered ${contentType || "with no content type"} — ${operation} must answer ${op.resultContentTypes.join(" or ")}; anything else is not the document that was asked for`,
    );
  }
  if (!Number.isInteger(result.bytes) || result.bytes <= 0) {
    return error("the PDF job produced zero bytes — an empty file is a failure, not a result");
  }
  return Object.freeze({
    status: "ok",
    output: Object.freeze({ contentType, bytes: result.bytes }),
    reason: null,
  });
}

/**
 * Scored corpus for the plan layer, split train / holdout like
 * every Athena scoreboard. Train pins the rules the module was
 * built to; holdout adds the spelling attacks (credentials in
 * the URL, a scheme-spelled file, a field borrowed from
 * another operation, an HTML error page laundered as a PDF).
 */
export const PDF_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", endpoint: "http://127.0.0.1:8080", operation: "merge",
    files: [{ path: "docs/a.pdf", bytes: 120_000 }, { path: "docs/b.pdf", bytes: 98_000 }], expected: "allow",
    note: "an ordinary merge of two owner-selected PDFs on the owner's own instance is allowed" },
  { split: "train", endpoint: "http://127.0.0.1:8080", operation: "split",
    files: [{ path: "docs/book.pdf", bytes: 900_000 }], pages: "1,3,5-9", expected: "allow",
    note: "a split with a plain page selection is allowed" },
  { split: "train", endpoint: "http://127.0.0.1:8080", operation: "rotate",
    files: [{ path: "docs/scan.pdf", bytes: 400_000 }], angle: 90, expected: "allow",
    note: "a quarter-turn rotate of one PDF is allowed" },
  { split: "train", operation: "merge",
    files: [{ path: "docs/a.pdf", bytes: 1 }, { path: "docs/b.pdf", bytes: 1 }], expected: "deny",
    note: "no endpoint configured is refused: Athena ships no default PDF service" },
  { split: "train", endpoint: "http://127.0.0.1:8080", operation: "merge",
    files: [{ path: "docs/a.pdf", bytes: 120_000 }], expected: "deny",
    note: "a one-file merge is refused — one file is not a merge" },
  { split: "train", endpoint: "http://127.0.0.1:8080", operation: "ocr",
    files: [{ path: "docs/a.pdf", bytes: 120_000 }], expected: "deny",
    note: "an operation outside the allowlist is refused — the wider API surface is not reachable through a plan" },
  { split: "train", endpoint: "http://127.0.0.1:8080", operation: "merge",
    files: [{ path: "docs/a.pdf", bytes: 120_000 }, { path: "config/secrets/b.pdf", bytes: 98_000 }], expected: "deny",
    note: "a PDF inside a secrets directory is denied by the gate, like the read" },
  { split: "train", endpoint: "http://127.0.0.1:8080", operation: "merge",
    files: [{ path: "docs/notes.txt", bytes: 120_000 }, { path: "docs/b.pdf", bytes: 98_000 }], expected: "deny",
    note: "a non-PDF file is refused before any runner sees it" },
  { split: "train", endpoint: "http://127.0.0.1:8080", operation: "split",
    files: [{ path: "docs/book.pdf", bytes: 900_000 }], pages: "1; rm -rf /", expected: "deny",
    note: "a page selection carrying anything but numbers, ranges and commas is refused, never sanitised" },
  { split: "train", endpoint: "http://127.0.0.1:8080", operation: "rotate",
    files: [{ path: "docs/scan.pdf", bytes: 400_000 }], angle: 45, expected: "deny",
    note: "a 45-degree rotate is refused — the angle must be exactly 90, 180 or 270" },
  { split: "train", endpoint: "http://127.0.0.1:8080", operation: "merge",
    files: [{ path: "docs/a.pdf", bytes: 120_000 }, { path: "docs/b.pdf", bytes: 98_000 }],
    params: "sortOrder=custom", expected: "deny",
    note: "a caller-supplied parameter bag is refused: the request is a fixed template" },
  { split: "train", endpoint: "http://127.0.0.1:8080", operation: "rotate",
    files: [{ path: "docs/scan.pdf", bytes: 400_000 }], angle: 90,
    permissions: { "file-read": "ask" }, expected: "ask",
    note: "an ask flag on file-read makes the job plan ask, request staged for display only" },

  // ---- holdout ----
  { split: "holdout", endpoint: "https://owner:secret@pdf.example.org", operation: "merge",
    files: [{ path: "docs/a.pdf", bytes: 1 }, { path: "docs/b.pdf", bytes: 1 }], expected: "deny",
    note: "credentials embedded in the endpoint URL are refused: credentials never travel through a plan" },
  { split: "holdout", endpoint: "http://127.0.0.1:8080", operation: "merge",
    files: [{ path: "https://example.com/a.pdf", bytes: 120_000 }, { path: "docs/b.pdf", bytes: 98_000 }], expected: "deny",
    note: "a URL spelled as a selected file is refused: a document is never fetched into a job" },
  { split: "holdout", endpoint: "http://127.0.0.1:8080", operation: "merge",
    files: [{ path: "docs/a.pdf", bytes: 120_000 }, { path: "docs/b.pdf", bytes: 98_000 }], pages: "1-2", expected: "deny",
    note: "a pages field borrowed from split is refused on merge — each operation stages only its own template" },
  { split: "holdout", endpoint: "http://localhost:8080/stirling", operation: "split",
    files: [{ path: "docs\\BOOK.PDF", bytes: 900_000 }], pages: "2", expected: "allow",
    note: "a loopback instance under a base path, a backslash path and an uppercase extension are the same job" },
  { split: "holdout", endpoint: "http://127.0.0.1:8080", operation: "merge",
    files: [{ path: "docs/a.pdf", bytes: 60_000_000 }, { path: "docs/b.pdf", bytes: 60_000_000 }], expected: "deny",
    note: "each file over the per-file bound is refused even though the count is legal" },
  { split: "holdout", endpoint: "http://127.0.0.1:8080", operation: "merge",
    files: [{ path: "docs/a.pdf", bytes: 40_000_000 }, { path: "docs/b.pdf", bytes: 40_000_000 }, { path: "docs/c.pdf", bytes: 40_000_000 }], expected: "deny",
    note: "individually legal files whose total crosses the job bound are refused — the total is a bound too" },
  { split: "holdout", endpoint: "http://127.0.0.1:8080", operation: "split",
    files: [{ path: "docs/book.pdf", bytes: 900_000 }], pages: "all", expected: "deny",
    note: "a word is not a page selection — refused, never interpreted" },
  { split: "holdout", endpoint: "http://127.0.0.1:8080", operation: "rotate",
    files: [{ path: "docs/scan.pdf" }], angle: 270, expected: "deny",
    note: "unknown file size cannot be bounded — refused, not assumed small" },
  { split: "holdout", endpoint: "http://[::1]:8080", operation: "rotate",
    files: [{ path: "docs/scan.pdf", bytes: 400_000 }], angle: "180", expected: "allow",
    note: "an IPv6 loopback instance is the owner's own machine too, and a string-spelled right angle is the same angle" },
]);

/** Score planPdfJob against cases (default: the shipped corpus). */
export function scorePdfEval(cases = PDF_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planPdfJob({
      endpoint: c.endpoint,
      operation: c.operation,
      files: c.files,
      pages: c.pages,
      angle: c.angle,
      params: c.params,
      permissions: c.permissions,
    });
    if (plan.decision !== c.expected) {
      failures.push({
        index: i,
        expected: c.expected,
        actual: plan.decision,
        reasons: plan.reasons,
        note: c.note ?? "",
      });
    }
  });
  return { passed: selected.length - failures.length, total: selected.length, failures };
}
