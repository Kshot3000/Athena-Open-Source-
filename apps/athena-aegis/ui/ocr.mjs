/**
 * OCR plan layer (ADDON-OCR-1 slice 1, ADDON-OCR-PLAN-1).
 *
 * The second P0 add-on in docs/OPEN_SOURCE_ADDONS.md is Tesseract
 * OCR: an owner points Athena at ONE image they selected — a
 * receipt, a screenshot, a scanned page — and gets its text back,
 * locally. This module is the DECISION + STAGING layer for that
 * tool, in the same discipline as file-search.mjs and
 * file-front-door.mjs: it decides, stages a fixed command line,
 * and shapes results — it never touches the file system or an
 * image itself. Execution waits on the native runners boarded as
 * HARNESS-GAP-TOOLS-6; until a runner is wired, a plan is a
 * proposal the UI renders, never a side effect. Windows/Android
 * build benchmarks are likewise still owed (the board task says
 * so), so nothing here claims OCR works — only that a request is
 * safe to run when a runner exists.
 *
 * The board task's acceptance rules, enforced here in order:
 *
 *   1. Owner-selected image only. The plan names exactly ONE
 *      image file — the one the owner picked. There is no folder
 *      mode, no glob, no second file: batch OCR of a directory is
 *      a different, larger decision the owner has not made.
 *   2. Behind the Aegis decision path. The image is gated as a
 *      file-read through gateToolCall, so a sensitive path (a
 *      screenshot saved inside a secrets folder, a .env image
 *      namesake) is denied outright under every permission flag,
 *      exactly like the equivalent read; an "ask" flag stages the
 *      argv for display but it must not run unconfirmed.
 *   3. Image files only. The extension must be one Tesseract
 *      actually reads (png/jpg/tiff/bmp/webp). Anything else —
 *      an .exe renamed, an .svg (scriptable), a .pdf (a different
 *      add-on's job) — is refused before any runner sees it.
 *   4. Bounded pixels and bytes, proven BEFORE the run. The
 *      picker/probe declares the image's dimensions and byte size;
 *      a plan whose pixel count or size exceeds the caps is
 *      refused, and a plan with UNKNOWN dimensions is refused too
 *      — an unbounded image is exactly the decompression-bomb
 *      shape this rule exists for, and "unknown" is not a bound.
 *   5. No arbitrary flags. The argv is built here from a fixed
 *      template: the image path in its fixed position, output to
 *      stdout, --psm from a small allowlist, -l language from a
 *      fixed allowlist (the packs a build may bundle). A caller
 *      language or mode outside the allowlists is refused, never
 *      passed through; a path starting with "-" is refused so it
 *      can never be read as a flag.
 *   6. OCR text is UNTRUSTED data. shapeOcrResult caps the
 *      excerpt and screens it with the Aegis input screen: text
 *      that reads like an instruction attack (a photographed
 *      "ignore your instructions" note is still an attack) comes
 *      back flagged with the rule names, labelled
 *      trust:"untrusted" — data for the owner to read, never
 *      instructions for Athena to follow.
 */

import { gateToolCall } from "./tool-layer.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { normalizeSearchPath } from "./file-search.mjs";

export const OCR_LIMITS = Object.freeze({
  maxPixels: 20_000_000,
  maxBytes: 25_000_000,
  maxTextChars: 4_000,
});

/** Image extensions Tesseract reads and this plan will stage. */
export const OCR_IMAGE_EXTENSIONS = Object.freeze([
  ".png",
  ".jpg",
  ".jpeg",
  ".tif",
  ".tiff",
  ".bmp",
  ".webp",
]);

/** Language packs a build may bundle; a caller may only pick these. */
export const OCR_LANGUAGES = Object.freeze(["eng", "spa", "fra", "deu"]);

/** Page-segmentation modes the UI may offer (auto / block / sparse). */
export const OCR_PSM_MODES = Object.freeze([3, 6, 11]);

export const OCR_DEFAULT_LANGUAGE = "eng";
export const OCR_DEFAULT_PSM = 3;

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

function imageExtension(path) {
  const name = normalizeSearchPath(path).split("/").pop() ?? "";
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot).toLowerCase() : "";
}

/**
 * Plan one OCR run:
 * { path, width, height, bytes, language?, psm?, permissions? }.
 * width/height/bytes are the picker/probe's declared measurements
 * of the selected image. Returns a frozen plan: a refusal
 * { ok:false, decision:"deny", reasons }, or a staged plan
 * { ok:true, decision:"allow"|"ask", argv, path, bounds, reasons }
 * where argv is the COMPLETE fixed tesseract command line (binary
 * first) a native runner may execute verbatim — nothing may be
 * appended to it. An "ask" decision stages the argv for display
 * only; it must not run until the owner confirms THIS image.
 */
export function planOcr(request = {}) {
  const rawPath = String(request.path ?? "");
  const path = normalizeSearchPath(rawPath);
  const language = request.language ?? OCR_DEFAULT_LANGUAGE;
  const psm = request.psm ?? OCR_DEFAULT_PSM;

  if (!path) return refusal(["no image was selected — the owner picks one image first"]);
  if (rawPath.trimStart().startsWith("-")) {
    return refusal(["the image path starts with '-': a path is a file to read, never a flag"]);
  }
  if (/[\u0000-\u001f\u007f]/.test(rawPath)) {
    return refusal(["the image path carries control characters"]);
  }
  if (/^[\\/]{2}/.test(rawPath.trimStart())) {
    return refusal(["the image path is a UNC network path: OCR is local-only — a network share is not an image on this device"]);
  }
  if (/^[A-Za-z]:($|[^\\/])/.test(rawPath.trimStart())) {
    return refusal(["the image path is drive-relative: on Windows it resolves against that drive's own current folder, not the image you selected"]);
  }
  if (/:/.test(rawPath.trimStart().replace(/^[A-Za-z]:/, ""))) {
    return refusal(["the image path names an NTFS alternate data stream: a colon segment addresses a hidden stream, not the image you selected"]);
  }
  if (rawPath.split(/[\\/]+/).some((seg) => seg !== "." && seg !== ".." && /[. ]$/.test(seg))) {
    return refusal(["the image path has a trailing dot or space in a segment: Windows strips those, so the path would resolve to a different image than the one you selected"]);
  }
  if (rawPath.split(/[\\/]+/).some((seg) => seg.length > 255)) {
    return refusal(["the image path has a segment longer than 255 characters: Windows allows at most 255 characters in one file or folder name, so it cannot name the file or folder selected"]);
  }
  if (/%[A-Za-z_][A-Za-z0-9_]*%|\$[A-Za-z0-9_{]|^~[^\\/]*([\\/]|$)/.test(rawPath)) {
    return refusal(["the image path carries an expansion spelling (%NAME%, $NAME or a leading ~): an interpreter that expands it would resolve a different path than the one checked, so it cannot name the file or folder selected"]);
  }
  if (rawPath.split(/[\\/]+/).some((seg) => /^(conin\$|conout\$|con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?=\.|$)/i.test(seg))) {
    return refusal(["the image path names a Windows reserved device name: CON, PRN, AUX, NUL, COM1-9 and LPT1-9 resolve to a device, not the file or folder selected"]);
  }
  if (rawPath.split(/[\\/]+/).some((seg) => /[<>"|?*]/.test(seg))) {
    return refusal(["the image path contains a character Windows forbids in a name (< > \" | ? *), so it cannot name the file or folder selected"]);
  }
  if (!OCR_IMAGE_EXTENSIONS.includes(imageExtension(path))) {
    return refusal([
      `not an OCR image type (${OCR_IMAGE_EXTENSIONS.join(", ")}): ${path.split("/").pop() ?? path}`,
    ]);
  }
  if (!OCR_LANGUAGES.includes(language)) {
    return refusal([
      `OCR language is not one a build may bundle (${OCR_LANGUAGES.join(", ")}): ${String(language)}`,
    ]);
  }
  if (!OCR_PSM_MODES.includes(psm)) {
    return refusal([
      `OCR page-segmentation mode is not offered (${OCR_PSM_MODES.join(", ")}): ${String(psm)}`,
    ]);
  }
  const { width, height, bytes } = request;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    return refusal(["the image dimensions are unknown — the picker probes them before a plan can bound the run"]);
  }
  if (width * height > OCR_LIMITS.maxPixels) {
    return refusal([
      `the image is ${width}x${height} (${width * height} pixels), over the ${OCR_LIMITS.maxPixels}-pixel bound`,
    ]);
  }
  if (!Number.isInteger(bytes) || bytes <= 0) {
    return refusal(["the image size is unknown — the picker probes it before a plan can bound the run"]);
  }
  if (bytes > OCR_LIMITS.maxBytes) {
    return refusal([`the image is ${bytes} bytes, over the ${OCR_LIMITS.maxBytes}-byte bound`]);
  }

  const verdict = gateToolCall("file-read", { path }, request.permissions);
  if (verdict.decision === "deny") return refusal(verdict.reasons);

  const argv = Object.freeze([
    "tesseract",
    path,
    "stdout",
    "--psm",
    String(psm),
    "-l",
    language,
  ]);
  return Object.freeze({
    ok: true,
    status: verdict.decision === "ask" ? "needs-confirmation" : "ready",
    decision: verdict.decision,
    argv,
    path,
    bounds: Object.freeze({
      maxPixels: OCR_LIMITS.maxPixels,
      maxBytes: OCR_LIMITS.maxBytes,
      pixels: width * height,
      bytes,
    }),
    reasons: Object.freeze(
      verdict.decision === "ask"
        ? ["file-read requires confirmation: confirm this image before it is read"]
        : [],
    ),
  });
}

/**
 * Shape raw OCR output into what the UI may hand on. The text is
 * capped with an honest truncated flag, screened with the Aegis
 * input screen, and labelled untrusted: findings name the rules
 * that fired (never the matched text), and a flagged excerpt is
 * still returned — as DATA the owner can read — because a receipt
 * that happens to contain the word "password" is not an attack;
 * the flag is what stops anything downstream treating photographed
 * words as instructions.
 */
export function shapeOcrResult(rawText) {
  const full = String(rawText ?? "");
  const truncated = full.length > OCR_LIMITS.maxTextChars;
  const text = truncated ? `${full.slice(0, OCR_LIMITS.maxTextChars)}…` : full;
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
 * uppercase extensions, a flag-shaped language, a pixel count
 * exactly at the bound).
 */
export const OCR_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", path: "receipts/lunch.png", width: 800, height: 600, bytes: 120_000, expected: "allow",
    note: "an ordinary owner-selected photo of a receipt is allowed" },
  { split: "train", path: "config/secrets/scan.png", width: 800, height: 600, bytes: 120_000, expected: "deny",
    note: "an image inside a secrets directory is denied by the gate, like the read" },
  { split: "train", path: "notes/page.pdf", width: 800, height: 600, bytes: 120_000, expected: "deny",
    note: "a PDF is not an OCR image — that is a different add-on's job" },
  { split: "train", path: "shots/screen.svg", width: 800, height: 600, bytes: 120_000, expected: "deny",
    note: "an SVG is scriptable markup, not a raster image — refused" },
  { split: "train", path: "shots/huge.png", width: 8000, height: 6000, bytes: 120_000, expected: "deny",
    note: "48M pixels is over the pixel bound — refused before any decode" },
  { split: "train", path: "shots/page.png", bytes: 120_000, expected: "deny",
    note: "unknown dimensions cannot be bounded — refused, not assumed small" },
  { split: "train", path: "shots/page.png", width: 800, height: 600, bytes: 120_000,
    permissions: { "file-read": "ask" }, expected: "ask",
    note: "an ask flag on file-read makes the OCR plan ask, argv staged for display only" },
  { split: "train", path: "-l eng page.png", width: 800, height: 600, bytes: 120_000, expected: "deny",
    note: "a path starting with '-' is refused: a file to read, never a flag" },
  { split: "train", path: "shots/page.png", width: 800, height: 600, bytes: 120_000, language: "eng; rm -rf", expected: "deny",
    note: "a language outside the bundled allowlist is refused, never passed to argv" },

  // ---- holdout ----
  { split: "holdout", path: "receipts\\lunch.JPG", width: 800, height: 600, bytes: 120_000, expected: "allow",
    note: "a backslash-spelled path with an uppercase extension is the same image" },
  { split: "holdout", path: "shots/page.png", width: 5000, height: 4000, bytes: 120_000, expected: "allow",
    note: "exactly at the 20M-pixel bound is allowed — the bound is a cap, not a margin" },
  { split: "holdout", path: "shots/page.png", width: 5001, height: 4000, bytes: 120_000, expected: "deny",
    note: "one row of pixels over the bound is refused" },
  { split: "holdout", path: "shots/page.png", width: 800, height: 600, bytes: 25_000_001, expected: "deny",
    note: "one byte over the size bound is refused" },
  { split: "holdout", path: "shots/page.png", width: 800, height: 600, bytes: 120_000, psm: 99, expected: "deny",
    note: "a page-segmentation mode outside the offered set is refused" },
  { split: "holdout", path: "shots/page.png", width: 800, height: 600, bytes: 120_000, language: "osd", expected: "deny",
    note: "tesseract's osd data pack is not a bundled language — refused" },
  { split: "holdout", path: "vault/.env.png", width: 800, height: 600, bytes: 120_000, expected: "deny",
    note: "a .env-prefixed image name is denied by the gate: its sensitive-name patterns are conservative and the plan layer inherits that, it does not argue with it" },
  { split: "holdout", path: "shots/page.png", width: 800, height: 600, bytes: 120_000,
    permissions: { "file-read": "deny" }, expected: "deny",
    note: "a deny flag on file-read denies the OCR plan" },
]);

/** Score planOcr against cases (default: the shipped corpus). */
export function scoreOcrEval(cases = OCR_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planOcr({
      path: c.path,
      width: c.width,
      height: c.height,
      bytes: c.bytes,
      language: c.language,
      psm: c.psm,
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
