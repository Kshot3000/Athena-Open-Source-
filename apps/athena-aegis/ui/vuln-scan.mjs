/**
 * Vulnerability-scan plan layer (ADDON-AEGIS-SCAN-1 slice 2,
 * ADDON-AEGIS-SCAN-PLAN-2).
 *
 * The second half of the Aegis scanner tooling in
 * docs/OPEN_SOURCE_ADDONS.md: Syft + Grype (Anchore) for local
 * dependency inventory + vulnerability scanning. An owner
 * points Athena at ONE project they selected and learns WHICH
 * package carries WHICH known vulnerability, so they can
 * update it. This module is the DECISION + STAGING layer, in
 * the same discipline as secret-scan.mjs, ocr.mjs,
 * doc-convert.mjs and file-search.mjs: it decides, stages
 * fixed command lines, and shapes results — it never touches
 * the file system or runs a scanner itself. Execution waits
 * on the native runners boarded as HARNESS-GAP-TOOLS-6; until
 * a runner is wired, a plan is a proposal the UI renders,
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
 *      fetch the owner never approved as such. Neither staged
 *      argv carries a registry, DB-update or download flag.
 *   3. Behind the Aegis decision path. The target is gated as
 *      a file-read through gateToolCall, so a target that IS
 *      itself a sensitive path (a lone .env, a private key
 *      file) is denied outright under every permission flag.
 *      An "ask" flag stages the argv for display; it must not
 *      run unconfirmed.
 *   4. Bounded, proven BEFORE the run. The picker/probe
 *      declares the target's byte total; a plan over the cap
 *      is refused, and a plan with UNKNOWN size is refused
 *      too — "unknown" is not a bound.
 *   5. The vulnerability DB must be present and FRESH, proven
 *      BEFORE the run. The probe declares the local Grype
 *      DB's age; a plan with an unknown age is refused, and a
 *      DB older than VULN_LIMITS.maxDbAgeMs is refused too —
 *      a stale DB must never produce a "clean" verdict, so the
 *      refusal happens at plan time, not as a footnote after
 *      one. The runner must also disable DB auto-update
 *      (GRYPE_DB_AUTO_UPDATE=false): no network by default.
 *   6. No arbitrary flags, no caller config. Both argv are
 *      built here from fixed templates: the Syft inventory
 *      (packages, syft-json to stdout) and the Grype scan
 *      (JSON to stdout, no --fail-on so findings are data,
 *      not a process failure, no --only-fixed so unfixed
 *      vulnerabilities are not hidden). No caller flags of
 *      any kind; a path starting with "-" is refused so it
 *      can never be read as a flag.
 *   7. Findings are SHAPED before anything downstream sees
 *      them. shapeVulnScanResult parses Grype's JSON report
 *      and keeps only the fix-it facts (vulnerability id,
 *      package, installed version, severity, first fixed
 *      version) — descriptions, URLs, related entries and
 *      every other field are stripped.
 *   8. Scanner error is NEVER clean. A non-zero exit,
 *      unparseable output, or a report whose matches field
 *      is not an array all shape as status:"error" with
 *      findings:null — a broken scanner says so, it never
 *      reports a target clean.
 */

import { gateToolCall } from "./tool-layer.mjs";
import { normalizeSearchPath } from "./file-search.mjs";

export const VULN_LIMITS = Object.freeze({
  maxFileBytes: 50_000_000,
  maxTreeBytes: 500_000_000,
  maxFindings: 200,
  maxDbAgeMs: 7 * 24 * 60 * 60 * 1000,
});

/** Environment the runner must set so the scan never reaches the network for a DB update. */
export const VULN_SCAN_ENV = Object.freeze({ GRYPE_DB_AUTO_UPDATE: "false" });

function refusal(reasons) {
  return Object.freeze({
    ok: false,
    status: "refused",
    decision: "deny",
    argv: null,
    inventoryArgv: null,
    path: null,
    reasons: Object.freeze(reasons),
  });
}

/**
 * Plan one vulnerability scan:
 * { path, bytes, isDirectory?, dbAgeMs, permissions? }. bytes
 * is the picker/probe's declared size of the selected target;
 * dbAgeMs is the probe's declared age of the local Grype
 * vulnerability DB. Returns a frozen plan: a refusal
 * { ok:false, decision:"deny", reasons }, or a staged plan
 * { ok:true, decision:"allow"|"ask", argv, inventoryArgv,
 * path, bounds, reasons } where argv (the Grype scan) and
 * inventoryArgv (the Syft inventory) are COMPLETE fixed
 * command lines a native runner may execute verbatim with
 * VULN_SCAN_ENV set — nothing may be appended to either. An
 * "ask" decision stages them for display only; they must not
 * run until the owner confirms THIS target.
 */
export function planVulnScan(request = {}) {
  const rawPath = String(request.path ?? "");
  const path = normalizeSearchPath(rawPath);

  if (!path) return refusal(["no target was selected — the owner picks one file or project first"]);
  if (/^[\\/]{2}/.test(rawPath.trimStart())) {
    return refusal(["the target path is a UNC network path: scanning is local-only — a network share is not a file or project on this device"]);
  }
  if (/:/.test(rawPath.trimStart().replace(/^[A-Za-z]:/, ""))) {
    return refusal(["the target path names an NTFS alternate data stream: a colon segment addresses a hidden stream, not the file or project the owner selected"]);
  }
  if (rawPath.split(/[\\/]+/).some((seg) => seg !== "." && seg !== ".." && /[. ]$/.test(seg))) {
    return refusal(["the target path has a trailing dot or space in a segment: Windows strips those, so the path would resolve to a different file or project than the one the owner selected"]);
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
      "the target path is a URL or carries a scheme: scanning is local-only — the owner selects a file or project on this device",
    ]);
  }
  if (rawPath.trimStart().startsWith("-")) {
    return refusal(["the target path starts with '-': a path is a target to scan, never a flag"]);
  }
  if (/[\u0000-\u001f\u007f]/.test(rawPath)) {
    return refusal(["the target path carries control characters"]);
  }
  const isDirectory = request.isDirectory === true;
  const cap = isDirectory ? VULN_LIMITS.maxTreeBytes : VULN_LIMITS.maxFileBytes;
  const { bytes } = request;
  if (!Number.isInteger(bytes) || bytes <= 0) {
    return refusal(["the target size is unknown — the picker probes it before a plan can bound the run"]);
  }
  if (bytes > cap) {
    return refusal([
      `the target is ${bytes} bytes, over the ${cap}-byte bound for a ${isDirectory ? "directory" : "file"} scan`,
    ]);
  }
  const { dbAgeMs } = request;
  if (!Number.isInteger(dbAgeMs) || dbAgeMs < 0) {
    return refusal([
      "the vulnerability database age is unknown — the probe checks the local DB before a plan can trust its verdicts",
    ]);
  }
  if (dbAgeMs > VULN_LIMITS.maxDbAgeMs) {
    return refusal([
      `the vulnerability database is ${dbAgeMs} ms old, over the ${VULN_LIMITS.maxDbAgeMs}-ms freshness bound — update the DB first; a stale DB never reports a target clean`,
    ]);
  }

  const verdict = gateToolCall("file-read", { path }, request.permissions);
  if (verdict.decision === "deny") return refusal(verdict.reasons);

  const inventoryArgv = Object.freeze(["syft", "packages", path, "-o", "syft-json"]);
  const argv = Object.freeze(["grype", path, "-o", "json"]);
  return Object.freeze({
    ok: true,
    status: verdict.decision === "ask" ? "needs-confirmation" : "ready",
    decision: verdict.decision,
    argv,
    inventoryArgv,
    env: VULN_SCAN_ENV,
    path,
    bounds: Object.freeze({
      maxBytes: cap,
      bytes,
      isDirectory,
      maxDbAgeMs: VULN_LIMITS.maxDbAgeMs,
      dbAgeMs,
    }),
    reasons: Object.freeze(
      verdict.decision === "ask"
        ? ["file-read requires confirmation: confirm this target before it is scanned"]
        : [],
    ),
  });
}

/**
 * Shape a finished Grype scan's raw report into what the UI
 * may hand on. Input: { exitCode, stdout } from the runner.
 * Output is one of:
 *   { status:"error", findings:null, reason } — the scanner
 *     failed, its output did not parse, or the report's
 *     matches field was not an array. NEVER reported clean.
 *   { status:"clean", findings:[], count:0 } — the report
 *     parsed and named no matches.
 *   { status:"findings", findings, count, truncated } —
 *     each match reduced to { id, package, version,
 *     severity, fixedIn } ONLY: descriptions, URLs and all
 *     other scanner fields are stripped here. Capped at
 *     VULN_LIMITS.maxFindings with an honest truncated flag.
 */
export function shapeVulnScanResult(result = {}) {
  const error = (reason) =>
    Object.freeze({ status: "error", findings: null, count: null, truncated: false, reason });
  if (!Number.isInteger(result.exitCode)) {
    return error("the scanner produced no exit code — its result cannot be trusted as clean");
  }
  if (result.exitCode !== 0) {
    return error(`the scanner exited ${result.exitCode} — its result cannot be trusted as clean`);
  }
  let report;
  try {
    report = JSON.parse(String(result.stdout ?? ""));
  } catch {
    return error("the scanner's report did not parse as JSON — it cannot be trusted as clean");
  }
  if (!report || !Array.isArray(report.matches)) {
    return error("the scanner's report had no matches array — it cannot be trusted as clean");
  }
  const findings = report.matches.slice(0, VULN_LIMITS.maxFindings).map((m) => {
    const fixVersions = m?.vulnerability?.fix?.versions;
    return Object.freeze({
      id: String(m?.vulnerability?.id ?? "unknown-id"),
      package: String(m?.artifact?.name ?? "unknown-package"),
      version: String(m?.artifact?.version ?? "unknown-version"),
      severity: String(m?.vulnerability?.severity ?? "unknown"),
      fixedIn: Array.isArray(fixVersions) && fixVersions.length > 0 ? String(fixVersions[0]) : null,
    });
  });
  return Object.freeze({
    status: findings.length === 0 ? "clean" : "findings",
    findings: Object.freeze(findings),
    count: report.matches.length,
    truncated: report.matches.length > VULN_LIMITS.maxFindings,
    reason: null,
  });
}

/**
 * Scored corpus for the plan layer, split train / holdout like
 * every Athena scoreboard. Train pins the rules the module was
 * built to; holdout adds the spelling attacks (backslash
 * paths, a file: URL, a DB exactly at the freshness bound, a
 * key file as the target).
 */
export const VULN_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", path: "projects/athena-app", bytes: 120_000_000, isDirectory: true, dbAgeMs: 3_600_000, expected: "allow",
    note: "an ordinary owner-selected project with a fresh DB is allowed" },
  { split: "train", path: "images/app.sbom.json", bytes: 12_000, dbAgeMs: 3_600_000, expected: "allow",
    note: "an ordinary owner-selected single SBOM file is allowed" },
  { split: "train", path: "https://example.com/project", bytes: 120_000, dbAgeMs: 3_600_000, expected: "deny",
    note: "a URL is refused: scanning is local-only, never a fetch" },
  { split: "train", path: "projects/athena-app", dbAgeMs: 3_600_000, expected: "deny",
    note: "unknown size cannot be bounded — refused, not assumed small" },
  { split: "train", path: "notes/big.log", bytes: 50_000_001, dbAgeMs: 3_600_000, expected: "deny",
    note: "one byte over the single-file bound is refused before any scan" },
  { split: "train", path: "projects/athena-app", bytes: 120_000_000, isDirectory: true, expected: "deny",
    note: "unknown DB age cannot be trusted — refused, not assumed fresh" },
  { split: "train", path: "projects/athena-app", bytes: 120_000_000, isDirectory: true, dbAgeMs: 8 * 24 * 60 * 60 * 1000, expected: "deny",
    note: "a DB older than the freshness bound is refused at plan time — a stale DB never reports clean" },
  { split: "train", path: "projects/athena-app", bytes: 120_000_000, isDirectory: true, dbAgeMs: 3_600_000,
    permissions: { "file-read": "ask" }, expected: "ask",
    note: "an ask flag on file-read makes the scan plan ask, argv staged for display only" },
  { split: "train", path: "--output evil.json projects/app", bytes: 120_000, dbAgeMs: 3_600_000, expected: "deny",
    note: "a path starting with '-' is refused: a target to scan, never a flag" },
  { split: "train", path: "keys/id_rsa", bytes: 3_400, dbAgeMs: 3_600_000, expected: "deny",
    note: "a private-key file as the target is denied by the gate: the plan layer is not a side door around the sensitive-path denial" },

  // ---- holdout ----
  { split: "holdout", path: "projects\\athena-app", bytes: 120_000_000, isDirectory: true, dbAgeMs: 3_600_000, expected: "allow",
    note: "a backslash-spelled project path is the same local target" },
  { split: "holdout", path: "notes/app.sbom.json", bytes: 50_000_000, dbAgeMs: 3_600_000, expected: "allow",
    note: "exactly at the single-file bound is allowed — the bound is a cap, not a margin" },
  { split: "holdout", path: "projects/athena-app", bytes: 120_000_000, isDirectory: true, dbAgeMs: 7 * 24 * 60 * 60 * 1000, expected: "allow",
    note: "a DB exactly at the freshness bound is allowed" },
  { split: "holdout", path: "projects/athena-app", bytes: 120_000_000, isDirectory: true, dbAgeMs: 7 * 24 * 60 * 60 * 1000 + 1, expected: "deny",
    note: "a DB one millisecond over the freshness bound is refused" },
  { split: "holdout", path: "projects/athena-app", bytes: 500_000_001, isDirectory: true, dbAgeMs: 3_600_000, expected: "deny",
    note: "one byte over the directory bound is refused" },
  { split: "holdout", path: "file:///home/owner/project", bytes: 120_000, dbAgeMs: 3_600_000, expected: "deny",
    note: "a file: URL still carries a scheme — refused like any other URL spelling" },
  { split: "holdout", path: "config/.env", bytes: 900, dbAgeMs: 3_600_000, expected: "deny",
    note: "a lone .env as the target is denied by the gate's sensitive-name patterns" },
  { split: "holdout", path: "projects/athena-app", bytes: 120_000_000, isDirectory: true, dbAgeMs: 3_600_000,
    permissions: { "file-read": "deny" }, expected: "deny",
    note: "a deny flag on file-read denies the scan plan" },
  { split: "holdout", path: "C:\\Users\\owner\\project", bytes: 120_000_000, isDirectory: true, dbAgeMs: 3_600_000, expected: "allow",
    note: "a Windows drive spelling is a local target, not a URL scheme" },
]);

/** Score planVulnScan against cases (default: the shipped corpus). */
export function scoreVulnEval(cases = VULN_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planVulnScan({
      path: c.path,
      bytes: c.bytes,
      isDirectory: c.isDirectory,
      dbAgeMs: c.dbAgeMs,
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
