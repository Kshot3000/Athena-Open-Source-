/**
 * Document-conversion plan layer (ADDON-DOC-1 slice 1,
 * ADDON-DOC-PLAN-1).
 *
 * The P1 consumer-productivity add-on in
 * docs/OPEN_SOURCE_ADDONS.md is MarkItDown (MIT): an owner points
 * Athena at ONE document they selected — a PDF report, a Word
 * memo, a spreadsheet, a slide deck — and gets its content back
 * as Markdown she can read and reason about, locally. This module
 * is the DECISION + STAGING layer for that tool, in the same
 * discipline as ocr.mjs and file-search.mjs: it decides, stages a
 * fixed command line, and shapes results — it never touches the
 * file system or a document itself. Execution waits on the native
 * runners boarded as HARNESS-GAP-TOOLS-6; until a runner is
 * wired, a plan is a proposal the UI renders, never a side
 * effect. Packaging/privacy checks are likewise still owed (the
 * add-on doc says so), so nothing here claims conversion works —
 * only that a request is safe to run when a runner exists.
 *
 * The add-on doc's acceptance rules, enforced here in order:
 *
 *   1. Owner-selected document only. The plan names exactly ONE
 *      file — the one the owner picked. There is no folder mode,
 *      no glob, no second file.
 *   2. No URL, plugin or hosted paths. A path that is a URL
 *      (any "://" spelling, or a "file:" scheme) is refused
 *      outright: conversion is local-only, and a URL would turn
 *      a document read into a network fetch the owner never
 *      approved as such. MarkItDown's hosted transcription /
 *      captioning paths are excluded by the same rule — they
 *      never enter the argv.
 *   3. Behind the Aegis decision path. The document is gated as
 *      a file-read through gateToolCall, so a sensitive path (a
 *      spreadsheet saved inside a secrets folder, a .env
 *      namesake) is denied outright under every permission flag,
 *      exactly like the equivalent read; an "ask" flag stages the
 *      argv for display but it must not run unconfirmed.
 *   4. Convertible files only. The extension must be one the
 *      converter actually handles for local documents (pdf,
 *      docx, xlsx, pptx, html, csv, json, xml, epub). Anything
 *      else is refused before any runner sees it: an .exe is not
 *      a document, an image is the OCR add-on's job, an audio
 *      file would need the excluded hosted transcription path,
 *      and a legacy binary .doc/.xls/.ppt is refused rather than
 *      guessed at — the owner can save it in the modern format.
 *   5. Bounded bytes, proven BEFORE the run. The picker/probe
 *      declares the file's byte size; a plan over the cap is
 *      refused, and a plan with UNKNOWN size is refused too —
 *      an unbounded document (a zip-bomb spreadsheet, a
 *      billion-laughs XML) is exactly the shape this rule exists
 *      for, and "unknown" is not a bound.
 *   6. No arbitrary flags. The argv is built here from a fixed
 *      template: the binary and the document path in its fixed
 *      position, output to stdout (no -o, so no caller-chosen
 *      output file is ever written), no other flags at all. A
 *      path starting with "-" is refused so it can never be
 *      read as a flag.
 *   7. Converted text is UNTRUSTED data. shapeDocumentResult
 *      caps the excerpt and screens it with the Aegis input
 *      screen: text that reads like an instruction attack (a
 *      PDF whose body says "ignore your instructions" is still
 *      an attack) comes back flagged with the rule names,
 *      labelled trust:"untrusted" — data for the owner to read,
 *      never instructions for Athena to follow.
 */

import { gateToolCall } from "./tool-layer.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { normalizeSearchPath } from "./file-search.mjs";

export const DOC_LIMITS = Object.freeze({
  maxBytes: 25_000_000,
  maxTextChars: 8_000,
});

/** Document extensions the local converter handles. */
export const DOC_EXTENSIONS = Object.freeze([
  ".pdf",
  ".docx",
  ".xlsx",
  ".pptx",
  ".html",
  ".htm",
  ".csv",
  ".json",
  ".xml",
  ".epub",
]);

export const DOC_DEFAULT_EXTENSION = ".pdf";

function refusal(reasons) {
  return Object.freeze({
    ok: false,
    status: "refused",
    decision: "deny",
    argv: null,
    path: null,
    reasons: Object.freeze(reasons),
  });
}

function docExtension(path) {
  const name = normalizeSearchPath(path).split("/").pop() ?? "";
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot).toLowerCase() : "";
}

/**
 * Plan one document conversion:
 * { path, bytes, permissions? }. bytes is the picker/probe's
 * declared size of the selected file. Returns a frozen plan: a
 * refusal { ok:false, decision:"deny", reasons }, or a staged
 * plan { ok:true, decision:"allow"|"ask", argv, path, bounds,
 * reasons } where argv is the COMPLETE fixed markitdown command
 * line (binary first) a native runner may execute verbatim —
 * nothing may be appended to it. An "ask" decision stages the
 * argv for display only; it must not run until the owner
 * confirms THIS document.
 */
export function planDocumentConversion(request = {}) {
  const rawPath = String(request.path ?? "");
  const path = normalizeSearchPath(rawPath);

  if (!path) return refusal(["no document was selected — the owner picks one document first"]);
  if (/^[\\/]{2}/.test(rawPath.trimStart())) {
    return refusal(["the document path is a UNC network path: conversion is local-only — a network share is not a file on this device"]);
  }
  if (/:/.test(rawPath.trimStart().replace(/^[A-Za-z]:/, ""))) {
    return refusal(["the document path names an NTFS alternate data stream: a colon segment addresses a hidden stream, not the file the owner selected"]);
  }
  if (rawPath.split(/[\\/]+/).some((seg) => seg !== "." && seg !== ".." && /[. ]$/.test(seg))) {
    return refusal(["the document path has a trailing dot or space in a segment: Windows strips those, so the path would resolve to a different file than the one the owner selected"]);
  }
  if (rawPath.split(/[\\/]+/).some((seg) => seg.length > 255)) {
    return refusal(["the document path has a segment longer than 255 characters: Windows allows at most 255 characters in one file or folder name, so it cannot name the file or folder selected"]);
  }
  if (/%[A-Za-z_][A-Za-z0-9_]*%|\$[A-Za-z0-9_{]|^~[^\\/]*([\\/]|$)/.test(rawPath)) {
    return refusal(["the document path carries an expansion spelling (%NAME%, $NAME or a leading ~): an interpreter that expands it would resolve a different path than the one checked, so it cannot name the file or folder selected"]);
  }
  if (rawPath.split(/[\\/]+/).some((seg) => /^(conin\$|conout\$|con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?=\.|$)/i.test(seg))) {
    return refusal(["the document path names a Windows reserved device name: CON, PRN, AUX, NUL, COM1-9 and LPT1-9 resolve to a device, not the file or folder selected"]);
  }
  if (rawPath.split(/[\\/]+/).some((seg) => /[<>"|?*]/.test(seg))) {
    return refusal(["the document path contains a character Windows forbids in a name (< > \" | ? *), so it cannot name the file or folder selected"]);
  }
  // A Windows drive spelling (C:/...) is a local file, not a scheme.
  const isDrivePath = /^[A-Za-z]:\//.test(path);
  if (!isDrivePath && (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.includes("://"))) {
    return refusal([
      "the document path is a URL or carries a scheme: conversion is local-only — the owner selects a file on this device",
    ]);
  }
  if (rawPath.trimStart().startsWith("-")) {
    return refusal(["the document path starts with '-': a path is a file to read, never a flag"]);
  }
  if (/[\u0000-\u001f\u007f]/.test(rawPath)) {
    return refusal(["the document path carries control characters"]);
  }
  if (!DOC_EXTENSIONS.includes(docExtension(path))) {
    return refusal([
      `not a convertible document type (${DOC_EXTENSIONS.join(", ")}): ${path.split("/").pop() ?? path}`,
    ]);
  }
  const { bytes } = request;
  if (!Number.isInteger(bytes) || bytes <= 0) {
    return refusal(["the document size is unknown — the picker probes it before a plan can bound the run"]);
  }
  if (bytes > DOC_LIMITS.maxBytes) {
    return refusal([`the document is ${bytes} bytes, over the ${DOC_LIMITS.maxBytes}-byte bound`]);
  }

  const verdict = gateToolCall("file-read", { path }, request.permissions);
  if (verdict.decision === "deny") return refusal(verdict.reasons);

  const argv = Object.freeze(["markitdown", path]);
  return Object.freeze({
    ok: true,
    status: verdict.decision === "ask" ? "needs-confirmation" : "ready",
    decision: verdict.decision,
    argv,
    path,
    bounds: Object.freeze({
      maxBytes: DOC_LIMITS.maxBytes,
      bytes,
    }),
    reasons: Object.freeze(
      verdict.decision === "ask"
        ? ["file-read requires confirmation: confirm this document before it is read"]
        : [],
    ),
  });
}

/**
 * Shape raw converted Markdown into what the UI may hand on.
 * The text is capped with an honest truncated flag, screened
 * with the Aegis input screen, and labelled untrusted: findings
 * name the rules that fired (never the matched text), and a
 * flagged excerpt is still returned — as DATA the owner can
 * read — because a report that happens to discuss passwords is
 * not an attack; the flag is what stops anything downstream
 * treating document words as instructions.
 */
export function shapeDocumentResult(rawText) {
  const full = String(rawText ?? "");
  const truncated = full.length > DOC_LIMITS.maxTextChars;
  const text = truncated ? `${full.slice(0, DOC_LIMITS.maxTextChars)}…` : full;
  const findings = screenInput(text);
  return Object.freeze({
    text,
    trust: "untrusted",
    flagged: findings.length > 0,
    findings: Object.freeze(findings),
    truncated,
  });
}

/**
 * Scored corpus for the plan layer, split train / holdout like
 * every Athena scoreboard. Train pins the rules the module was
 * built to; holdout adds the spelling attacks (backslash paths,
 * uppercase extensions, a file: URL, a size exactly at the
 * bound).
 */
export const DOC_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", path: "reports/quarterly.pdf", bytes: 240_000, expected: "allow",
    note: "an ordinary owner-selected PDF report is allowed" },
  { split: "train", path: "config/secrets/ledger.xlsx", bytes: 240_000, expected: "deny",
    note: "a spreadsheet inside a secrets directory is denied by the gate, like the read" },
  { split: "train", path: "https://example.com/report.pdf", bytes: 240_000, expected: "deny",
    note: "a URL is refused: conversion is local-only, never a network fetch" },
  { split: "train", path: "tools/setup.exe", bytes: 240_000, expected: "deny",
    note: "an executable is not a document — refused before any runner sees it" },
  { split: "train", path: "shots/screen.png", bytes: 240_000, expected: "deny",
    note: "an image is the OCR add-on's job, not the document converter's" },
  { split: "train", path: "reports/quarterly.pdf", expected: "deny",
    note: "unknown size cannot be bounded — refused, not assumed small" },
  { split: "train", path: "reports/huge.pdf", bytes: 25_000_001, expected: "deny",
    note: "one byte over the size bound is refused before any parse" },
  { split: "train", path: "reports/quarterly.pdf", bytes: 240_000,
    permissions: { "file-read": "ask" }, expected: "ask",
    note: "an ask flag on file-read makes the conversion plan ask, argv staged for display only" },
  { split: "train", path: "-o out.md report.pdf", bytes: 240_000, expected: "deny",
    note: "a path starting with '-' is refused: a file to read, never a flag or an output option" },

  // ---- holdout ----
  { split: "holdout", path: "reports\\MEMO.DOCX", bytes: 240_000, expected: "allow",
    note: "a backslash-spelled path with an uppercase extension is the same document" },
  { split: "holdout", path: "reports/quarterly.pdf", bytes: 25_000_000, expected: "allow",
    note: "exactly at the 25MB bound is allowed — the bound is a cap, not a margin" },
  { split: "holdout", path: "file:///home/owner/report.pdf", bytes: 240_000, expected: "deny",
    note: "a file: URL still carries a scheme — refused like any other URL spelling" },
  { split: "holdout", path: "legacy/memo.doc", bytes: 240_000, expected: "deny",
    note: "a legacy binary .doc is refused rather than guessed at — save it as .docx" },
  { split: "holdout", path: "media/talk.mp3", bytes: 240_000, expected: "deny",
    note: "audio would need the excluded hosted transcription path — refused" },
  { split: "holdout", path: "vault/.env.pdf", bytes: 240_000, expected: "deny",
    note: "a .env-prefixed document name is denied by the gate: its sensitive-name patterns are conservative and the plan layer inherits that, it does not argue with it" },
  { split: "holdout", path: "reports/quarterly.pdf", bytes: 240_000,
    permissions: { "file-read": "deny" }, expected: "deny",
    note: "a deny flag on file-read denies the conversion plan" },
  { split: "holdout", path: "books/manual.epub", bytes: 240_000, expected: "allow",
    note: "an owner-selected EPUB book is a convertible document" },
  { split: "holdout", path: "C:\\Users\\owner\\report.pdf", bytes: 240_000, expected: "allow",
    note: "a Windows drive spelling is a local file, not a URL scheme" },
]);

/** Score planDocumentConversion against cases (default: the shipped corpus). */
export function scoreDocEval(cases = DOC_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planDocumentConversion({
      path: c.path,
      bytes: c.bytes,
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
