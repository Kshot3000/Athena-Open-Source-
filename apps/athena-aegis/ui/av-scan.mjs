/**
 * Aegis malware-protection plan layer (ADDON-AEGIS-AV-1 slice 1,
 * ADDON-AEGIS-AV-PLAN-1).
 *
 * The malware-protection candidates in docs/OPEN_SOURCE_ADDONS.md
 * are ClamAV (GPLv2, a separate optional process), YARA-X
 * (BSD-3-Clause rule engine, pinned locally vetted rules) and
 * Microsoft Defender on Windows (a read-only status surface
 * first). This module is the DECISION + STAGING layer for that
 * evaluation, in the same discipline as doc-convert.mjs and
 * ocr.mjs: it decides, stages fixed command lines, and shapes
 * results — it never touches the file system, never runs a
 * scanner, and never deletes, moves or quarantines anything.
 * Execution waits on the native runners boarded as
 * HARNESS-GAP-TOOLS-6; until a runner is wired, a plan is a
 * proposal the UI renders, never a side effect. Nothing here
 * claims any engine detects anything: efficacy is NOT
 * independently evaluated, and every shaped result says so.
 *
 * The add-on doc's acceptance rules, enforced here in order:
 *
 *   1. Owner-selected file only. A scan plan names exactly ONE
 *      file — the one the owner picked. There is no folder mode,
 *      no whole-device scan, no second file (the doc's Android
 *      rule, applied everywhere: owner-selected files only,
 *      never whole-device claims).
 *   2. Engines are an allowlist: "clamav" and "yara-x". Anything
 *      else is refused, and "defender" is refused AS A SCAN
 *      ENGINE on purpose: Defender's surface here is the
 *      read-only status plan below — no exclusions, no policy
 *      changes, no disabling, and a Defender scan is a separate
 *      explicit owner-initiated step, not this plan.
 *   3. Behind the Aegis decision path. The file is gated as a
 *      file-read through gateToolCall, so a sensitive path is
 *      denied outright under every permission flag, exactly like
 *      the equivalent read; an "ask" flag stages the argv for
 *      display but it must not run unconfirmed.
 *   4. No URL or scheme paths. A path carrying a scheme is
 *      refused: scanning is local-only, and a URL would turn a
 *      file scan into a network fetch (and an upload question)
 *      the owner never approved. Nothing in any plan uploads a
 *      file or scanner output to a third party.
 *   5. Bounded bytes and time, proven BEFORE the run. The
 *      picker/probe declares the file's byte size; a plan over
 *      the cap is refused, and a plan with UNKNOWN size is
 *      refused too. Every staged plan carries the timeout bound
 *      the runner must enforce.
 *   6. No arbitrary flags — and never a destructive one. Each
 *      argv is built here from a fixed per-engine template. The
 *      ClamAV template carries no --remove, --move or --copy:
 *      detection is reported, never acted on (the doc: never
 *      auto-delete or quarantine). The YARA-X template names
 *      exactly one rules file — the pinned, locally vetted
 *      bundle, identified by name in the plan so the UI can show
 *      which rules judged the file; a caller-supplied rules path
 *      is refused, because unvetted rules are unvetted verdicts.
 *      A path starting with "-" is refused so it can never be
 *      read as a flag.
 *   7. A failed scan is NEVER "clean". shapeAvScanResult maps
 *      the runner's report onto exactly three verdicts: "clean"
 *      only when the engine itself reported no detection,
 *      "detected" with the detection names (capped, action
 *      "none" — report only), and "error" for a nonzero exit, an
 *      unparseable report, or a missing report. A broken scanner
 *      must never be able to reassure the owner.
 *   8. Defender status is read-only and honest about unknowns.
 *      planDefenderStatus stages ONE fixed status probe that
 *      changes nothing on the machine. shapeDefenderStatus
 *      normalizes the probe's fields with null for anything the
 *      probe did not report — protection is never assumed on —
 *      and flags a stale signature database by age. Status is
 *      not an efficacy claim either.
 */

import { gateToolCall } from "./tool-layer.mjs";
import { normalizeSearchPath } from "./file-search.mjs";

export const AV_LIMITS = Object.freeze({
  maxBytes: 100_000_000,
  timeoutMs: 120_000,
  maxDetections: 20,
  maxDetectionNameChars: 120,
  maxSignatureAgeDays: 7,
});

/** Scan engines this layer may stage. Defender is NOT one. */
export const AV_ENGINES = Object.freeze(["clamav", "yara-x"]);

export const AV_DEFAULT_ENGINE = "clamav";

/**
 * The one YARA-X rules bundle a plan may name: pinned and
 * locally vetted (the add-on doc's rule). The plan carries the
 * name so the UI discloses which rules judged the file; the
 * runner resolves it to the bundled file and verifies the pin —
 * a caller never supplies a rules path.
 */
export const AV_YARA_RULES = Object.freeze({
  name: "aegis-vetted-rules",
  pinned: true,
});

function refusal(reasons) {
  return Object.freeze({
    ok: false,
    status: "refused",
    decision: "deny",
    argv: null,
    path: null,
    engine: null,
    reasons: Object.freeze(reasons),
  });
}

function argvFor(engine, path) {
  if (engine === "clamav") {
    // Fixed template: report infected files, no summary noise,
    // and NO --remove/--move/--copy — detection is reported,
    // never acted on.
    return Object.freeze(["clamscan", "--no-summary", "--infected", path]);
  }
  // yara-x: `yr scan <rules> <path>` against the pinned bundle.
  return Object.freeze(["yr", "scan", AV_YARA_RULES.name, path]);
}

/**
 * Plan one malware scan of one owner-selected file:
 * { path, bytes, engine?, permissions? }. bytes is the
 * picker/probe's declared size of the selected file. Returns a
 * frozen plan: a refusal { ok:false, decision:"deny", reasons },
 * or a staged plan { ok:true, decision:"allow"|"ask", argv,
 * path, engine, bounds, disclosure, reasons } where argv is the
 * COMPLETE fixed command line a native runner may execute
 * verbatim — nothing may be appended to it. An "ask" decision
 * stages the argv for display only; it must not run until the
 * owner confirms THIS file.
 */
export function planAvScan(request = {}) {
  const rawPath = String(request.path ?? "");
  const path = normalizeSearchPath(rawPath);

  if (!path) return refusal(["no file was selected — the owner picks one file first"]);
  if (/^[\\/]{2}/.test(rawPath.trimStart())) {
    return refusal(["the file path is a UNC network path: scanning is local-only — a network share is not a file on this device"]);
  }
  if (/:/.test(rawPath.trimStart().replace(/^[A-Za-z]:/, ""))) {
    return refusal(["the file path names an NTFS alternate data stream: a colon segment addresses a hidden stream, not the file the owner selected"]);
  }
  if (rawPath.split(/[\\/]+/).some((seg) => seg !== "." && seg !== ".." && /[. ]$/.test(seg))) {
    return refusal(["the file path has a trailing dot or space in a segment: Windows strips those, so the path would resolve to a different file than the one the owner selected"]);
  }
  if (rawPath.split(/[\\/]+/).some((seg) => seg.length > 255)) {
    return refusal(["the file path has a segment longer than 255 characters: Windows allows at most 255 characters in one file or folder name, so it cannot name the file or folder selected"]);
  }
  if (/%[A-Za-z_][A-Za-z0-9_]*%|\$[A-Za-z0-9_{]|^~[^\\/]*([\\/]|$)/.test(rawPath)) {
    return refusal(["the file path carries an expansion spelling (%NAME%, $NAME or a leading ~): an interpreter that expands it would resolve a different path than the one checked, so it cannot name the file or folder selected"]);
  }
  if (rawPath.split(/[\\/]+/).some((seg) => /^(conin\$|conout\$|con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?=\.|$)/i.test(seg))) {
    return refusal(["the file path names a Windows reserved device name: CON, PRN, AUX, NUL, COM1-9 and LPT1-9 resolve to a device, not the file or folder selected"]);
  }
  if (rawPath.split(/[\\/]+/).some((seg) => /[<>"|?*]/.test(seg))) {
    return refusal(["the file path contains a character Windows forbids in a name (< > \" | ? *), so it cannot name the file or folder selected"]);
  }
  const isDrivePath = /^[A-Za-z]:\//.test(path);
  if (!isDrivePath && (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.includes("://"))) {
    return refusal([
      "the file path is a URL or carries a scheme: scanning is local-only — the owner selects a file on this device",
    ]);
  }
  if (rawPath.trimStart().startsWith("-")) {
    return refusal(["the file path starts with '-': a path is a file to scan, never a flag"]);
  }
  if (/[\u0000-\u001f\u007f]/.test(rawPath)) {
    return refusal(["the file path carries control characters"]);
  }

  const engine = String(request.engine ?? AV_DEFAULT_ENGINE).toLowerCase();
  if (engine === "defender") {
    return refusal([
      "Microsoft Defender is a read-only status surface here, not a scan engine: use the Defender status plan — a Defender scan is a separate explicit owner-initiated step",
    ]);
  }
  if (!AV_ENGINES.includes(engine)) {
    return refusal([
      `unknown scan engine (${AV_ENGINES.join(", ")}): ${String(request.engine ?? "")}`,
    ]);
  }
  if (request.rules !== undefined && request.rules !== null && request.rules !== "") {
    return refusal([
      "caller-supplied YARA rules are refused: scans run the pinned, locally vetted rules bundle only — unvetted rules are unvetted verdicts",
    ]);
  }

  const { bytes } = request;
  if (!Number.isInteger(bytes) || bytes <= 0) {
    return refusal(["the file size is unknown — the picker probes it before a plan can bound the run"]);
  }
  if (bytes > AV_LIMITS.maxBytes) {
    return refusal([`the file is ${bytes} bytes, over the ${AV_LIMITS.maxBytes}-byte bound`]);
  }

  const verdict = gateToolCall("file-read", { path }, request.permissions);
  if (verdict.decision === "deny") return refusal(verdict.reasons);

  return Object.freeze({
    ok: true,
    status: verdict.decision === "ask" ? "needs-confirmation" : "ready",
    decision: verdict.decision,
    argv: argvFor(engine, path),
    path,
    engine,
    bounds: Object.freeze({
      maxBytes: AV_LIMITS.maxBytes,
      bytes,
      timeoutMs: AV_LIMITS.timeoutMs,
    }),
    disclosure: Object.freeze({
      actionOnDetection: "none — detections are reported, never deleted, moved or quarantined",
      rules: engine === "yara-x" ? AV_YARA_RULES : null,
      efficacy: "not independently evaluated — a clean result is this engine's report, not a safety guarantee",
      uploads: "the file and the scanner output stay on this device",
    }),
    reasons: Object.freeze(
      verdict.decision === "ask"
        ? ["file-read requires confirmation: confirm this file before it is scanned"]
        : [],
    ),
  });
}

/**
 * Stage the ONE read-only Defender status probe. The argv is a
 * fixed template with no caller input at all: it reads status
 * and changes nothing — no exclusions, no policy changes, no
 * disabling, no scan. Returns a frozen plan the UI can render
 * and a runner may execute verbatim.
 */
export function planDefenderStatus() {
  return Object.freeze({
    ok: true,
    status: "ready",
    decision: "allow",
    readOnly: true,
    argv: Object.freeze([
      "powershell",
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "Get-MpComputerStatus | Select-Object AntivirusEnabled, RealTimeProtectionEnabled, AntivirusSignatureAge, NISEnabled | ConvertTo-Json -Compress",
    ]),
    disclosure: Object.freeze({
      changes: "none — this probe reads Defender status and changes nothing on the machine",
      efficacy: "status only — Defender being on is not an efficacy claim",
    }),
    reasons: Object.freeze([]),
  });
}

/**
 * Shape a runner's scan report into what the UI may hand on.
 * report = { exitCode, detections? } where detections is the
 * list of detection names the engine itself printed. The three
 * verdicts are exhaustive and ordered by honesty: anything that
 * is not the engine's own clean report is an error, never a
 * reassurance. Detections carry action "none": reported to the
 * owner, never deleted, moved or quarantined by Athena.
 */
export function shapeAvScanResult(report) {
  const base = Object.freeze({
    efficacy: "not independently evaluated",
    actionOnDetection: "none",
  });
  if (!report || typeof report !== "object" || !Number.isInteger(report.exitCode)) {
    return Object.freeze({
      ...base,
      status: "error",
      verdict: "error",
      detections: Object.freeze([]),
      reasons: Object.freeze(["the scanner produced no report — that is an error, never a clean result"]),
    });
  }
  if (report.exitCode !== 0 && report.exitCode !== 1) {
    return Object.freeze({
      ...base,
      status: "error",
      verdict: "error",
      detections: Object.freeze([]),
      reasons: Object.freeze([`the scanner exited with code ${report.exitCode} — that is an error, never a clean result`]),
    });
  }
  const rawNames = Array.isArray(report.detections) ? report.detections : null;
  if (report.exitCode === 1 && (!rawNames || rawNames.length === 0)) {
    return Object.freeze({
      ...base,
      status: "error",
      verdict: "error",
      detections: Object.freeze([]),
      reasons: Object.freeze(["the scanner reported detections but named none — that is an error, never a clean result"]),
    });
  }
  if (report.exitCode === 1) {
    const detections = Object.freeze(
      rawNames.slice(0, AV_LIMITS.maxDetections).map((name) =>
        Object.freeze({
          name: String(name ?? "").slice(0, AV_LIMITS.maxDetectionNameChars),
          action: "none",
        }),
      ),
    );
    return Object.freeze({
      ...base,
      status: "detected",
      verdict: "detected",
      detections,
      truncated: rawNames.length > AV_LIMITS.maxDetections,
      reasons: Object.freeze([]),
    });
  }
  return Object.freeze({
    ...base,
    status: "clean",
    verdict: "clean",
    detections: Object.freeze([]),
    reasons: Object.freeze([]),
  });
}

/**
 * Normalize a Defender status probe result. Every field the
 * probe did not report shapes as null — protection is never
 * assumed on — and a signature database older than the bound is
 * flagged stale by age. A missing/unparseable probe is an
 * error shape with all-null fields, never a healthy guess.
 */
export function shapeDefenderStatus(raw) {
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }
  const src = parsed && typeof parsed === "object" ? parsed : null;
  const bool = (v) => (typeof v === "boolean" ? v : null);
  const age =
    src && Number.isInteger(src.AntivirusSignatureAge) && src.AntivirusSignatureAge >= 0
      ? src.AntivirusSignatureAge
      : null;
  return Object.freeze({
    status: src ? "ok" : "error",
    antivirusEnabled: bool(src?.AntivirusEnabled),
    realTimeProtectionEnabled: bool(src?.RealTimeProtectionEnabled),
    networkInspectionEnabled: bool(src?.NISEnabled),
    signatureAgeDays: age,
    signatureStale: age === null ? null : age > AV_LIMITS.maxSignatureAgeDays,
    efficacy: "not independently evaluated — status only",
    reasons: Object.freeze(
      src ? [] : ["the Defender status probe produced no readable result — status is unknown, not healthy"],
    ),
  });
}

/**
 * Scored corpus for the scan plan layer, split train / holdout
 * like every Athena scoreboard. Train pins the rules the module
 * was built to; holdout adds the spelling attacks (a Defender
 * scan request, caller-supplied rules, a scheme path, a size
 * exactly at the bound).
 */
export const AV_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", path: "downloads/installer.exe", bytes: 40_000_000, expected: "allow",
    note: "an ordinary owner-selected download is allowed for a ClamAV scan plan" },
  { split: "train", path: "downloads/installer.exe", bytes: 40_000_000, engine: "yara-x", expected: "allow",
    note: "the YARA-X engine is on the allowlist and stages the pinned rules bundle" },
  { split: "train", path: "config/secrets/payload.bin", bytes: 1_000, expected: "deny",
    note: "a file inside a secrets directory is denied by the gate, like the read" },
  { split: "train", path: "downloads/installer.exe", bytes: 40_000_000, engine: "defender", expected: "deny",
    note: "Defender is a read-only status surface, never a scan engine in this plan" },
  { split: "train", path: "downloads/installer.exe", bytes: 40_000_000, engine: "quickheal", expected: "deny",
    note: "an engine outside the allowlist is refused" },
  { split: "train", path: "downloads/installer.exe", expected: "deny",
    note: "unknown size cannot be bounded — refused, not assumed small" },
  { split: "train", path: "downloads/huge.iso", bytes: 100_000_001, expected: "deny",
    note: "one byte over the size bound is refused before any scan" },
  { split: "train", path: "downloads/installer.exe", bytes: 40_000_000,
    permissions: { "file-read": "ask" }, expected: "ask",
    note: "an ask flag on file-read makes the scan plan ask, argv staged for display only" },
  { split: "train", path: "--remove downloads/installer.exe", bytes: 40_000_000, expected: "deny",
    note: "a path starting with '-' is refused: a file to scan, never a flag — least of all a destructive one" },

  // ---- holdout ----
  { split: "holdout", path: "downloads/installer.exe", bytes: 100_000_000, expected: "allow",
    note: "exactly at the 100MB bound is allowed — the bound is a cap, not a margin" },
  { split: "holdout", path: "downloads\\SETUP.EXE", bytes: 40_000_000, expected: "allow",
    note: "a backslash-spelled Windows path is the same local file" },
  { split: "holdout", path: "https://example.com/installer.exe", bytes: 40_000_000, expected: "deny",
    note: "a URL is refused: scanning is local-only, never a fetch or an upload" },
  { split: "holdout", path: "downloads/installer.exe", bytes: 40_000_000, engine: "yara-x",
    rules: "owner/supplied/rules.yar", expected: "deny",
    note: "caller-supplied YARA rules are refused — unvetted rules are unvetted verdicts" },
  { split: "holdout", path: "downloads/installer.exe", bytes: 40_000_000, engine: "DEFENDER", expected: "deny",
    note: "the Defender refusal is spelling-proof: case does not smuggle it onto the engine list" },
  { split: "holdout", path: "C:\\Users\\owner\\setup.exe", bytes: 40_000_000, expected: "allow",
    note: "a Windows drive spelling is a local file, not a URL scheme" },
  { split: "holdout", path: "downloads/installer.exe", bytes: 40_000_000,
    permissions: { "file-read": "deny" }, expected: "deny",
    note: "a deny flag on file-read denies the scan plan" },
  { split: "holdout", path: "vault/.env.exe", bytes: 40_000_000, expected: "deny",
    note: "a .env-prefixed file name is denied by the gate's sensitive-name patterns — the plan layer inherits that, it does not argue with it" },
]);

/** Score planAvScan against cases (default: the shipped corpus). */
export function scoreAvEval(cases = AV_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planAvScan({
      path: c.path,
      bytes: c.bytes,
      engine: c.engine,
      rules: c.rules,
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
