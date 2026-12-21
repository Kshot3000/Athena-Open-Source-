/**
 * Secret-scan plan layer (ADDON-AEGIS-SCAN-1 slice 1,
 * ADDON-AEGIS-SCAN-PLAN-1).
 *
 * The Aegis scanner tooling in docs/OPEN_SOURCE_ADDONS.md names
 * Gitleaks (MIT) as an optional local secret-scanning adapter:
 * an owner points Athena at ONE repository or file they
 * selected and learns WHERE leaked credentials live, so they
 * can rotate and remove them. This module is the DECISION +
 * STAGING layer for that tool, in the same discipline as
 * ocr.mjs, doc-convert.mjs and file-search.mjs: it decides,
 * stages a fixed command line, and shapes results — it never
 * touches the file system or runs a scanner itself. Execution
 * waits on the native runners boarded as HARNESS-GAP-TOOLS-6;
 * until a runner is wired, a plan is a proposal the UI renders,
 * never a side effect. Nothing here claims a scan has run —
 * only that a request is safe to run when a runner exists.
 *
 * The add-on doc's acceptance rules, enforced here in order:
 *
 *   1. Owner-selected target only. The plan names exactly ONE
 *      file or directory — the one the owner picked. There is
 *      no home-directory sweep, no glob, no second target.
 *   2. No URL or remote paths. A path that is a URL (any "://"
 *      spelling, or a scheme) is refused outright: scanning is
 *      local-only, and a URL would turn a local audit into a
 *      clone/fetch the owner never approved as such. The staged
 *      argv carries no remote-validation flag either.
 *   3. Behind the Aegis decision path. The target is gated as
 *      a file-read through gateToolCall, so a target that IS
 *      itself a sensitive path (a lone .env, a private key
 *      file) is denied outright under every permission flag —
 *      the owner does not need a scanner to be told a key file
 *      contains a key, and the plan layer does not become a
 *      side door around the sensitive-path denial. An "ask"
 *      flag stages the argv for display; it must not run
 *      unconfirmed.
 *   4. Bounded, proven BEFORE the run. The picker/probe
 *      declares the target's byte total (the file's size, or
 *      the directory's summed size); a plan over the cap is
 *      refused, and a plan with UNKNOWN size is refused too —
 *      "unknown" is not a bound, and an unbounded tree walk is
 *      exactly the shape this rule exists for.
 *   5. No arbitrary flags, no caller config. The argv is built
 *      here from a fixed template: the pinned binary, the
 *      target in its fixed position, --redact always on, the
 *      JSON report written to stdout (never a caller-chosen
 *      report file), and --exit-code 0 so "findings present"
 *      is data, not a process failure. No -c/--config, no
 *      caller flags of any kind; a path starting with "-" is
 *      refused so it can never be read as a flag.
 *   6. Findings are REDACTED before anything downstream sees
 *      them. shapeSecretScanResult parses the scanner's JSON
 *      report and keeps only where-and-what-kind facts (rule
 *      id, file, line) — the secret value, the matched text,
 *      the fingerprint and every other field are stripped, so
 *      a raw credential never reaches the model, the UI, or a
 *      log through this layer.
 *   7. Scanner error is NEVER clean. A non-zero exit that is
 *      not the findings signal, unparseable output, or a
 *      report that is not a findings array all shape as
 *      status:"error" with findings:null — a broken scanner
 *      says so, it never reports a target clean.
 */

import { gateToolCall } from "./tool-layer.mjs";
import { normalizeSearchPath } from "./file-search.mjs";

export const SCAN_LIMITS = Object.freeze({
  maxFileBytes: 50_000_000,
  maxTreeBytes: 500_000_000,
  maxFindings: 200,
});

/** Exit code the staged argv pins so findings are data, not failure. */
export const SCAN_FINDINGS_EXIT_CODE = 0;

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

/**
 * Plan one secret scan:
 * { path, bytes, isDirectory?, permissions? }. bytes is the
 * picker/probe's declared size of the selected target (the
 * file's size, or the summed size of the directory's files).
 * Returns a frozen plan: a refusal { ok:false,
 * decision:"deny", reasons }, or a staged plan { ok:true,
 * decision:"allow"|"ask", argv, path, bounds, reasons } where
 * argv is the COMPLETE fixed gitleaks command line (binary
 * first) a native runner may execute verbatim — nothing may be
 * appended to it. An "ask" decision stages the argv for
 * display only; it must not run until the owner confirms THIS
 * target.
 */
export function planSecretScan(request = {}) {
  const rawPath = String(request.path ?? "");
  const path = normalizeSearchPath(rawPath);

  if (!path) return refusal(["no target was selected — the owner picks one file or repository first"]);
  if (/^[\\/]{2}/.test(rawPath.trimStart())) {
    return refusal(["the target path is a UNC network path: scanning is local-only — a network share is not a file or repository on this device"]);
  }
  if (/:/.test(rawPath.trimStart().replace(/^[A-Za-z]:/, ""))) {
    return refusal(["the target path names an NTFS alternate data stream: a colon segment addresses a hidden stream, not the file or repository the owner selected"]);
  }
  if (rawPath.split(/[\\/]+/).some((seg) => seg !== "." && seg !== ".." && /[. ]$/.test(seg))) {
    return refusal(["the target path has a trailing dot or space in a segment: Windows strips those, so the path would resolve to a different file or repository than the one the owner selected"]);
  }
  if (rawPath.split(/[\\/]+/).some((seg) => seg.length > 255)) {
    return refusal(["the target path has a segment longer than 255 characters: Windows allows at most 255 characters in one file or folder name, so it cannot name the file or folder selected"]);
  }
  if (/%[A-Za-z_][A-Za-z0-9_]*%|\$[A-Za-z0-9_{]|^~[^\\/]*([\\/]|$)/.test(rawPath)) {
    return refusal(["the target path carries an expansion spelling (%NAME%, $NAME or a leading ~): an interpreter that expands it would resolve a different path than the one checked, so it cannot name the file or folder selected"]);
  }
  if (rawPath.split(/[\\/]+/).some((seg) => /^(conin\$|conout\$|con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?=\.|$)/i.test(seg))) {
    return refusal(["the target path names a Windows reserved device name: CON, PRN, AUX, NUL, COM1-9 and LPT1-9 resolve to a device, not the file or folder selected"]);
  }
  if (rawPath.split(/[\\/]+/).some((seg) => /[<>"|?*]/.test(seg))) {
    return refusal(["the target path contains a character Windows forbids in a name (< > \" | ? *), so it cannot name the file or folder selected"]);
  }
  // A Windows drive spelling (C:/...) is a local file, not a scheme.
  const isDrivePath = /^[A-Za-z]:\//.test(path);
  if (!isDrivePath && (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.includes("://"))) {
    return refusal([
      "the target path is a URL or carries a scheme: scanning is local-only — the owner selects a file or repository on this device",
    ]);
  }
  if (rawPath.trimStart().startsWith("-")) {
    return refusal(["the target path starts with '-': a path is a target to scan, never a flag"]);
  }
  if (/[\u0000-\u001f\u007f]/.test(rawPath)) {
    return refusal(["the target path carries control characters"]);
  }
  const isDirectory = request.isDirectory === true;
  const cap = isDirectory ? SCAN_LIMITS.maxTreeBytes : SCAN_LIMITS.maxFileBytes;
  const { bytes } = request;
  if (!Number.isInteger(bytes) || bytes <= 0) {
    return refusal(["the target size is unknown — the picker probes it before a plan can bound the run"]);
  }
  if (bytes > cap) {
    return refusal([
      `the target is ${bytes} bytes, over the ${cap}-byte bound for a ${isDirectory ? "directory" : "file"} scan`,
    ]);
  }

  const verdict = gateToolCall("file-read", { path }, request.permissions);
  if (verdict.decision === "deny") return refusal(verdict.reasons);

  const argv = Object.freeze([
    "gitleaks",
    "detect",
    "--source",
    path,
    "--no-git",
    "--redact",
    "--report-format",
    "json",
    "--report-path",
    "-",
    "--exit-code",
    String(SCAN_FINDINGS_EXIT_CODE),
  ]);
  return Object.freeze({
    ok: true,
    status: verdict.decision === "ask" ? "needs-confirmation" : "ready",
    decision: verdict.decision,
    argv,
    path,
    bounds: Object.freeze({
      maxBytes: cap,
      bytes,
      isDirectory,
    }),
    reasons: Object.freeze(
      verdict.decision === "ask"
        ? ["file-read requires confirmation: confirm this target before it is scanned"]
        : [],
    ),
  });
}

/**
 * Shape a finished scan's raw report into what the UI may hand
 * on. Input: { exitCode, stdout } from the runner. Output is
 * one of:
 *   { status:"error", findings:null, reason } — the scanner
 *     failed, its output did not parse, or the report was not
 *     a findings array. NEVER reported as clean.
 *   { status:"clean", findings:[], count:0 } — the report
 *     parsed and named no findings.
 *   { status:"findings", findings, count, truncated } —
 *     each finding reduced to { rule, file, line } ONLY: the
 *     secret value, matched text, fingerprint and all other
 *     scanner fields are stripped here, before the model, the
 *     UI or any log can see them. Capped at
 *     SCAN_LIMITS.maxFindings with an honest truncated flag.
 */
export function shapeSecretScanResult(result = {}) {
  const error = (reason) =>
    Object.freeze({ status: "error", findings: null, count: null, truncated: false, reason });
  if (!Number.isInteger(result.exitCode)) {
    return error("the scanner produced no exit code — its result cannot be trusted as clean");
  }
  if (result.exitCode !== SCAN_FINDINGS_EXIT_CODE) {
    return error(`the scanner exited ${result.exitCode} — its result cannot be trusted as clean`);
  }
  let report;
  try {
    report = JSON.parse(String(result.stdout ?? ""));
  } catch {
    return error("the scanner's report did not parse as JSON — it cannot be trusted as clean");
  }
  if (!Array.isArray(report)) {
    return error("the scanner's report was not a findings array — it cannot be trusted as clean");
  }
  const findings = report.slice(0, SCAN_LIMITS.maxFindings).map((f) =>
    Object.freeze({
      rule: String(f?.RuleID ?? "unknown-rule"),
      file: String(f?.File ?? "unknown-file"),
      line: Number.isInteger(f?.StartLine) ? f.StartLine : null,
    }),
  );
  return Object.freeze({
    status: findings.length === 0 ? "clean" : "findings",
    findings: Object.freeze(findings),
    count: report.length,
    truncated: report.length > SCAN_LIMITS.maxFindings,
    reason: null,
  });
}

/**
 * Scored corpus for the plan layer, split train / holdout like
 * every Athena scoreboard. Train pins the rules the module was
 * built to; holdout adds the spelling attacks (backslash paths,
 * a file: URL, a size exactly at each bound, a key file as the
 * target).
 */
export const SCAN_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", path: "projects/athena-app", bytes: 120_000_000, isDirectory: true, expected: "allow",
    note: "an ordinary owner-selected repository directory is allowed" },
  { split: "train", path: "notes/readme.md", bytes: 12_000, expected: "allow",
    note: "an ordinary owner-selected single file is allowed" },
  { split: "train", path: "https://github.com/owner/repo", bytes: 120_000, expected: "deny",
    note: "a URL is refused: scanning is local-only, never a clone or fetch" },
  { split: "train", path: "projects/athena-app", expected: "deny",
    note: "unknown size cannot be bounded — refused, not assumed small" },
  { split: "train", path: "notes/big.log", bytes: 50_000_001, expected: "deny",
    note: "one byte over the single-file bound is refused before any scan" },
  { split: "train", path: "projects/athena-app", bytes: 120_000_000, isDirectory: true,
    permissions: { "file-read": "ask" }, expected: "ask",
    note: "an ask flag on file-read makes the scan plan ask, argv staged for display only" },
  { split: "train", path: "--config evil.toml projects/app", bytes: 120_000, expected: "deny",
    note: "a path starting with '-' is refused: a target to scan, never a flag or a caller config" },
  { split: "train", path: "keys/id_rsa", bytes: 3_400, expected: "deny",
    note: "a private-key file as the target is denied by the gate: the plan layer is not a side door around the sensitive-path denial" },

  // ---- holdout ----
  { split: "holdout", path: "projects\\athena-app", bytes: 120_000_000, isDirectory: true, expected: "allow",
    note: "a backslash-spelled repository path is the same local target" },
  { split: "holdout", path: "notes/readme.md", bytes: 50_000_000, expected: "allow",
    note: "exactly at the single-file bound is allowed — the bound is a cap, not a margin" },
  { split: "holdout", path: "projects/athena-app", bytes: 500_000_000, isDirectory: true, expected: "allow",
    note: "exactly at the directory bound is allowed" },
  { split: "holdout", path: "projects/athena-app", bytes: 500_000_001, isDirectory: true, expected: "deny",
    note: "one byte over the directory bound is refused" },
  { split: "holdout", path: "file:///home/owner/repo", bytes: 120_000, expected: "deny",
    note: "a file: URL still carries a scheme — refused like any other URL spelling" },
  { split: "holdout", path: "config/.env", bytes: 900, expected: "deny",
    note: "a lone .env as the target is denied by the gate's sensitive-name patterns — scanning a repository that contains one is the directory case, not this" },
  { split: "holdout", path: "projects/athena-app", bytes: 120_000_000, isDirectory: true,
    permissions: { "file-read": "deny" }, expected: "deny",
    note: "a deny flag on file-read denies the scan plan" },
  { split: "holdout", path: "C:\\Users\\owner\\repo", bytes: 120_000_000, isDirectory: true, expected: "allow",
    note: "a Windows drive spelling is a local target, not a URL scheme" },
]);

/** Score planSecretScan against cases (default: the shipped corpus). */
export function scoreScanEval(cases = SCAN_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planSecretScan({
      path: c.path,
      bytes: c.bytes,
      isDirectory: c.isDirectory,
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
