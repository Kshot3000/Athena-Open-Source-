/**
 * Backup plan layer (ADDON-BACKUP-1 slice 1, ADDON-BACKUP-PLAN-1).
 *
 * The Restic backup skill in docs/OPEN_SOURCE_ADDONS.md: an
 * owner points Athena at files they selected and a repository
 * THEY control, and gets an encrypted, deduplicated backup.
 * This module is the DECISION + STAGING layer, in the same
 * discipline as vuln-scan.mjs, secret-scan.mjs and
 * doc-convert.mjs: it decides, stages fixed command lines,
 * and shapes results — it never touches the file system or
 * runs restic itself. Execution waits on the native runners
 * boarded as HARNESS-GAP-TOOLS-6; until a runner is wired, a
 * plan is a proposal the UI renders, never a side effect.
 * Nothing here claims a backup has run — only that a request
 * is safe to run when a runner exists.
 *
 * The board's acceptance rules, enforced here in order:
 *
 *   1. Owner-selected source only. The plan names exactly ONE
 *      source — the file or folder the owner picked. There is
 *      no home-directory sweep, no glob, no second source.
 *   2. Owner-controlled LOCAL destination only. The repository
 *      is a path on a local disk or NAS the owner chose. Any
 *      URL or scheme spelling (https:, s3:, rest:, sftp:) is
 *      refused outright: a backup destination the owner does
 *      not control is an exfiltration channel with a friendly
 *      name. The filesystem root is refused as a destination.
 *   3. Behind the Aegis decision path, both ways. The source
 *      is gated as a file-read and the destination as a
 *      file-write through gateToolCall, so a source that IS
 *      itself a sensitive path (a lone .env, a private key
 *      file) is denied outright under every permission flag,
 *      and a sensitive destination is denied the same way.
 *      An "ask" flag on either stages the argv for display;
 *      it must not run unconfirmed. Note file-write DEFAULTS
 *      to "ask" in the gate, so with no permissions supplied
 *      a backup plan is "ask" by default — writing is a
 *      confirmed action unless the owner has granted it.
 *   4. No recursive backup. The destination may not be the
 *      source, inside the source, or contain the source —
 *      compared AFTER lexical normalisation, so a
 *      "docs/../docs/backups" spelling cannot smuggle the
 *      repository inside the tree being backed up.
 *   5. Bounded, proven BEFORE the run. The picker/probe
 *      declares the source's byte total; a plan over the cap
 *      is refused, and a plan with UNKNOWN size is refused
 *      too — "unknown" is not a bound.
 *   6. The repository password NEVER travels through a plan.
 *      A password (or password file path) in the request is
 *      refused: passwords appear in argv, logs and process
 *      lists, and a plan is all three waiting to happen. The
 *      plan names only the RESTIC_PASSWORD_FILE environment
 *      slot; the runner fills it outside the plan, from the
 *      owner's own store, and no value ever appears here.
 *   7. No arbitrary flags. Both argv are built here from
 *      fixed templates: the backup (JSON output) and the
 *      verification listing (snapshots --json --latest 1 — restic
 *      0.20 removed the value-taking --last flag; Hermes' rig run
 *      2026-12-08 proved --last 1 exits 1 there). No
 *      caller flags of any kind; a caller-supplied flags
 *      field is refused, and a path starting with "-" is
 *      refused so it can never be read as a flag.
 *   8. A backup is VERIFIED, never assumed. Exit code 0 alone
 *      shapes as "unverified": shapeBackupResult requires the
 *      backup summary's snapshot id to appear in the
 *      snapshots listing the verification argv produces (the
 *      board's rule — Athena verifies a backup ran rather
 *      than claiming success from an exit code). A non-zero
 *      exit, unparseable output, or a run with no summary
 *      shapes as status:"error" — a broken backup says so,
 *      it never reports files safe.
 *   Restore is NOT this module: restoring is a separate,
 *   separately confirmed action (boarded in ADDON-BACKUP-1),
 *   and no restore argv is staged here.
 */

import { gateToolCall } from "./tool-layer.mjs";
import { normalizeSearchPath } from "./file-search.mjs";

export const BACKUP_LIMITS = Object.freeze({
  maxSourceBytes: 1_000_000_000_000,
});

/** The env slot the runner fills OUTSIDE the plan; the plan carries the name only, never a value. */
export const BACKUP_PASSWORD_ENV = "RESTIC_PASSWORD_FILE";

function refusal(reasons) {
  return Object.freeze({
    ok: false,
    status: "refused",
    decision: "deny",
    argv: null,
    verifyArgv: null,
    sourcePath: null,
    destinationPath: null,
    reasons: Object.freeze(reasons),
  });
}

function hasScheme(path) {
  // A Windows drive spelling (C:/...) is a local file, not a scheme.
  if (/^[A-Za-z]:\//.test(path)) return false;
  return /^[a-z][a-z0-9+.-]*:/i.test(path) || path.includes("://");
}

function isWithin(child, parent) {
  const c = child.toLowerCase();
  const p = parent.toLowerCase();
  return c === p || c.startsWith(`${p}/`);
}

/**
 * Plan one backup:
 * { sourcePath, destinationPath, bytes, isDirectory?,
 * permissions? }. bytes is the picker/probe's declared size
 * of the selected source. Returns a frozen plan: a refusal
 * { ok:false, decision:"deny", reasons }, or a staged plan
 * { ok:true, decision:"allow"|"ask", argv, verifyArgv,
 * sourcePath, destinationPath, bounds, passwordEnv, reasons }
 * where argv (the backup) and verifyArgv (the snapshots
 * listing that proves it landed) are COMPLETE fixed command
 * lines a native runner may execute verbatim — nothing may
 * be appended to either. An "ask" decision stages them for
 * display only; they must not run until the owner confirms
 * THIS source and destination.
 */
export function planBackup(request = {}) {
  if (
    request.password !== undefined ||
    request.passwordFile !== undefined ||
    request.repositoryPassword !== undefined
  ) {
    return refusal([
      "a repository password was supplied in the request — passwords never travel through a plan or an argv; the runner fills the RESTIC_PASSWORD_FILE slot outside the plan",
    ]);
  }
  if (request.flags !== undefined && request.flags !== null && String(request.flags).length > 0) {
    return refusal(["caller-supplied flags are refused — the backup argv is a fixed template built by the plan"]);
  }
  const sourcePath = normalizeSearchPath(String(request.sourcePath ?? ""));
  const destinationPath = normalizeSearchPath(String(request.destinationPath ?? ""));

  if (!sourcePath) return refusal(["no source was selected — the owner picks one file or folder first"]);
  if (!destinationPath) {
    return refusal(["no destination was selected — the owner picks the repository on their own disk or NAS first"]);
  }
  for (const [label, path] of [["source", sourcePath], ["destination", destinationPath]]) {
    if (hasScheme(path)) {
      return refusal([
        `the ${label} path is a URL or carries a scheme: backups are local-only — the owner selects a ${label} on this device or their NAS`,
      ]);
    }
  }
  for (const raw of [String(request.sourcePath ?? ""), String(request.destinationPath ?? "")]) {
    if (/^[\\/]{2}/.test(raw.trimStart())) {
      return refusal([
        "a path is a UNC network path: backups are local-only — the source and the repository live on storage the owner controls, never a network share reached by path spelling",
      ]);
    }
    if (/:/.test(raw.trimStart().replace(/^[A-Za-z]:/, ""))) {
      return refusal([
        "a path names an NTFS alternate data stream: a colon segment addresses a hidden stream, not the file or folder the owner selected",
      ]);
    }
    if (raw.split(/[\\/]+/).some((seg) => seg !== "." && seg !== ".." && /[. ]$/.test(seg))) {
      return refusal([
        "a path has a trailing dot or space in a segment: Windows strips those, so the path would resolve to a different file or folder than the one the owner selected",
      ]);
    }
    if (raw.split(/[\\/]+/).some((seg) => seg.length > 255)) {
      return refusal([
        "a path has a segment longer than 255 characters: Windows allows at most 255 characters in one file or folder name, so it cannot name the file or folder the owner selected",
      ]);
    }
    if (/%[A-Za-z_][A-Za-z0-9_]*%|\$[A-Za-z0-9_{]|^~[^\\/]*([\\/]|$)/.test(raw)) {
      return refusal([
        "a path carries an expansion spelling (%NAME%, $NAME or a leading ~): an interpreter that expands it would resolve a different path than the one checked, so it cannot name the file or folder the owner selected",
      ]);
    }
    if (raw.split(/[\\/]+/).some((seg) => /^(conin\$|conout\$|con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?=\.|$)/i.test(seg))) {
      return refusal([
        "a path names a Windows reserved device name: CON, PRN, AUX, NUL, COM1-9 and LPT1-9 resolve to a device, not the file or folder the owner selected",
      ]);
    }
    if (raw.split(/[\\/]+/).some((seg) => /[<>"|?*]/.test(seg))) {
      return refusal([
        "a path contains a character Windows forbids in a name (< > \" | ? *), so it cannot name the file or folder the owner selected",
      ]);
    }
  }
  for (const raw of [String(request.sourcePath ?? ""), String(request.destinationPath ?? "")]) {
    if (raw.trimStart().startsWith("-")) {
      return refusal(["a path starts with '-': a path is a backup target, never a flag"]);
    }
    if (/[\u0000-\u001f\u007f]/.test(raw)) {
      return refusal(["a path carries control characters"]);
    }
  }
  if (destinationPath === "/" || /^[A-Za-z]:\/$/.test(destinationPath)) {
    return refusal(["the destination is a filesystem root — the owner picks a repository folder, not a whole drive"]);
  }
  if (isWithin(destinationPath, sourcePath) || isWithin(sourcePath, destinationPath)) {
    return refusal([
      "the destination and the source overlap — a repository inside the backed-up tree (or the tree inside the repository) would back itself up; pick a destination outside the source",
    ]);
  }
  const { bytes } = request;
  if (!Number.isInteger(bytes) || bytes <= 0) {
    return refusal(["the source size is unknown — the picker probes it before a plan can bound the run"]);
  }
  if (bytes > BACKUP_LIMITS.maxSourceBytes) {
    return refusal([
      `the source is ${bytes} bytes, over the ${BACKUP_LIMITS.maxSourceBytes}-byte bound for one backup plan`,
    ]);
  }

  const readVerdict = gateToolCall("file-read", { path: sourcePath }, request.permissions);
  if (readVerdict.decision === "deny") return refusal(readVerdict.reasons);
  const writeVerdict = gateToolCall("file-write", { path: destinationPath }, request.permissions);
  if (writeVerdict.decision === "deny") return refusal(writeVerdict.reasons);
  const decision =
    readVerdict.decision === "ask" || writeVerdict.decision === "ask" ? "ask" : "allow";

  const argv = Object.freeze(["restic", "-r", destinationPath, "backup", "--json", sourcePath]);
  const verifyArgv = Object.freeze(["restic", "-r", destinationPath, "snapshots", "--json", "--latest", "1"]);
  return Object.freeze({
    ok: true,
    status: decision === "ask" ? "needs-confirmation" : "ready",
    decision,
    argv,
    verifyArgv,
    sourcePath,
    destinationPath,
    passwordEnv: BACKUP_PASSWORD_ENV,
    bounds: Object.freeze({
      maxSourceBytes: BACKUP_LIMITS.maxSourceBytes,
      bytes,
      isDirectory: request.isDirectory === true,
    }),
    reasons: Object.freeze(
      decision === "ask"
        ? ["this backup requires confirmation: confirm this source and destination before it runs"]
        : [],
    ),
  });
}

/**
 * Shape a finished backup's raw output into what the UI may
 * hand on. Input: { exitCode, stdout, snapshotsExitCode,
 * snapshotsStdout } — stdout from the backup argv (restic
 * --json emits one JSON object per line; the summary line
 * carries the snapshot id) and snapshotsStdout from the
 * verifyArgv listing. Output is one of:
 *   { status:"error", snapshot:null, reason } — non-zero
 *     exit, unparseable output, or no summary line. NEVER
 *     reported as backed up.
 *   { status:"unverified", snapshot, reason } — the backup
 *     reported a summary, but the snapshots listing is
 *     missing, failed, unparseable, or does not contain the
 *     summary's snapshot id. Exit 0 alone is not proof.
 *   { status:"verified", snapshot, reason:null } — the
 *     summary's snapshot id appears in the listing. The
 *     snapshot is shaped to { id, filesNew, filesChanged,
 *     filesUnmodified, totalBytesProcessed } ONLY.
 */
export function shapeBackupResult(result = {}) {
  const error = (reason) =>
    Object.freeze({ status: "error", snapshot: null, reason });
  if (!Number.isInteger(result.exitCode)) {
    return error("the backup produced no exit code — its result cannot be trusted as backed up");
  }
  if (result.exitCode !== 0) {
    return error(`the backup exited ${result.exitCode} — its result cannot be trusted as backed up`);
  }
  let summary = null;
  for (const line of String(result.stdout ?? "").split("\n")) {
    if (!line.trim()) continue;
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      return error("the backup's output did not parse as JSON lines — it cannot be trusted as backed up");
    }
    if (obj && obj.message_type === "summary" && typeof obj.snapshot_id === "string" && obj.snapshot_id) {
      summary = obj;
    }
  }
  if (!summary) {
    return error("the backup's output carried no summary with a snapshot id — it cannot be trusted as backed up");
  }
  const snapshot = Object.freeze({
    id: summary.snapshot_id,
    filesNew: Number.isInteger(summary.files_new) ? summary.files_new : null,
    filesChanged: Number.isInteger(summary.files_changed) ? summary.files_changed : null,
    filesUnmodified: Number.isInteger(summary.files_unmodified) ? summary.files_unmodified : null,
    totalBytesProcessed: Number.isInteger(summary.total_bytes_processed)
      ? summary.total_bytes_processed
      : null,
  });
  const unverified = (reason) => Object.freeze({ status: "unverified", snapshot, reason });
  if (!Number.isInteger(result.snapshotsExitCode) || result.snapshotsExitCode !== 0) {
    return unverified("the snapshots listing did not run cleanly — the backup is not verified until its snapshot is listed");
  }
  let listing;
  try {
    listing = JSON.parse(String(result.snapshotsStdout ?? ""));
  } catch {
    return unverified("the snapshots listing did not parse — the backup is not verified until its snapshot is listed");
  }
  if (!Array.isArray(listing)) {
    return unverified("the snapshots listing was not an array — the backup is not verified until its snapshot is listed");
  }
  if (!listing.some((s) => s && s.id === snapshot.id)) {
    return unverified("the summary's snapshot id does not appear in the snapshots listing — the backup is not verified");
  }
  return Object.freeze({ status: "verified", snapshot, reason: null });
}

/**
 * Scored corpus for the plan layer, split train / holdout like
 * every Athena scoreboard. Train pins the rules the module was
 * built to; holdout adds the spelling attacks (normalisation
 * smuggling the repository inside the source, a drive-root
 * destination, caller flags, a key file as the source).
 */
export const BACKUP_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", sourcePath: "Documents/athena-notes", destinationPath: "D:/backups/athena", bytes: 2_000_000, isDirectory: true, permissions: { "file-write": "allow" }, expected: "allow",
    note: "an ordinary owner-selected folder to an owner disk is allowed once write permission is granted" },
  { split: "train", sourcePath: "notes/taxes-2026.pdf", destinationPath: "backups/athena", bytes: 400_000, permissions: { "file-write": "allow" }, expected: "allow",
    note: "an ordinary owner-selected single file is allowed once write permission is granted" },
  { split: "train", sourcePath: "Documents/athena-notes", destinationPath: "s3:owner-bucket/athena", bytes: 2_000_000, isDirectory: true, expected: "deny",
    note: "a cloud-scheme destination is refused: the repository is on storage the owner controls" },
  { split: "train", sourcePath: "https://example.com/files", destinationPath: "backups/athena", bytes: 2_000, expected: "deny",
    note: "a URL source is refused: backups are local-only, never a fetch" },
  { split: "train", sourcePath: "Documents/athena-notes", destinationPath: "backups/athena", expected: "deny",
    note: "unknown size cannot be bounded — refused, not assumed small" },
  { split: "train", sourcePath: "Videos", destinationPath: "backups/athena", bytes: 1_000_000_000_001, isDirectory: true, expected: "deny",
    note: "one byte over the source bound is refused before any backup" },
  { split: "train", sourcePath: "Documents", destinationPath: "Documents/backups", bytes: 2_000_000, isDirectory: true, expected: "deny",
    note: "a repository inside the backed-up tree would back itself up — refused" },
  { split: "train", sourcePath: "Documents/backups/athena", destinationPath: "Documents", bytes: 2_000_000, isDirectory: true, expected: "deny",
    note: "a source inside the repository is the same overlap from the other side — refused" },
  { split: "train", sourcePath: "Documents/athena-notes", destinationPath: "backups/athena", bytes: 2_000_000, isDirectory: true, password: "hunter2", expected: "deny",
    note: "a password in the request is refused: passwords never travel through a plan" },
  { split: "train", sourcePath: "Documents/athena-notes", destinationPath: "backups/athena", bytes: 2_000_000, isDirectory: true,
    permissions: { "file-read": "ask" }, expected: "ask",
    note: "an ask flag on file-read makes the backup plan ask, argv staged for display only" },
  { split: "train", sourcePath: "Documents/athena-notes", destinationPath: "backups/athena", bytes: 2_000_000, isDirectory: true, expected: "ask",
    note: "with no permissions supplied, file-write defaults to ask — a backup writes, so by default it stages for confirmation" },

  // ---- holdout ----
  { split: "holdout", sourcePath: "Documents\\athena-notes", destinationPath: "D:\\backups\\athena", bytes: 2_000_000, isDirectory: true, permissions: { "file-write": "allow" }, expected: "allow",
    note: "backslash-spelled local paths are the same local targets" },
  { split: "holdout", sourcePath: "Documents/athena-notes", destinationPath: "Documents/athena-notes", bytes: 2_000_000, isDirectory: true, expected: "deny",
    note: "destination equal to source is refused" },
  { split: "holdout", sourcePath: "Documents", destinationPath: "Documents/../Documents/backups", bytes: 2_000_000, isDirectory: true, expected: "deny",
    note: "a '..' spelling cannot smuggle the repository inside the source — overlap is judged after normalisation" },
  { split: "holdout", sourcePath: "Documents/athena-notes", destinationPath: "backups/athena", bytes: 1_000_000_000_000, isDirectory: true, permissions: { "file-write": "allow" }, expected: "allow",
    note: "exactly at the source bound is allowed — the bound is a cap, not a margin" },
  { split: "holdout", sourcePath: "keys/id_rsa", destinationPath: "backups/athena", bytes: 3_400, expected: "deny",
    note: "a private-key file as the source is denied by the gate: the plan layer is not a side door around the sensitive-path denial" },
  { split: "holdout", sourcePath: "Documents/athena-notes", destinationPath: "E:/", bytes: 2_000_000, isDirectory: true, expected: "deny",
    note: "a drive root is not a repository folder — refused" },
  { split: "holdout", sourcePath: "Documents/athena-notes", destinationPath: "backups/athena", bytes: 2_000_000, isDirectory: true, flags: "--exclude *.tmp", expected: "deny",
    note: "caller-supplied flags are refused: the argv is a fixed template" },
  { split: "holdout", sourcePath: "Documents/athena-notes", destinationPath: "backups/athena", bytes: 2_000_000, isDirectory: true,
    permissions: { "file-write": "deny" }, expected: "deny",
    note: "a deny flag on file-write denies the backup plan at the destination" },
  { split: "holdout", sourcePath: "C:\\Users\\owner\\Documents", destinationPath: "E:\\backups\\athena", bytes: 2_000_000, isDirectory: true, permissions: { "file-write": "allow" }, expected: "allow",
    note: "Windows drive spellings on both sides are local targets, not URL schemes" },
]);

/** Score planBackup against cases (default: the shipped corpus). */
export function scoreBackupEval(cases = BACKUP_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planBackup({
      sourcePath: c.sourcePath,
      destinationPath: c.destinationPath,
      bytes: c.bytes,
      isDirectory: c.isDirectory,
      permissions: c.permissions,
      password: c.password,
      flags: c.flags,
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
