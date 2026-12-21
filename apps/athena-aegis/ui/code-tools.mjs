/**
 * Dev Edition code-tools plan layer (docs/OPEN_SOURCE_ADDONS.md
 * round two, ADDON-CODE-PLAN-1).
 *
 * ast-grep (MIT) and Ruff (MIT) are the P1 Dev candidates:
 * ast-grep for "structure-aware code search and refactor
 * proposals — Dev Edition read-only search then diff-based
 * approval; no unreviewed rewrites", Ruff for "Python lint and
 * formatting — Dev Edition diagnostic-only first; proposed diff
 * and full eval before adoption". This module is the DECISION +
 * STAGING layer for that evaluation: it decides, stages one
 * fixed operation per engine, and shapes results — it never
 * opens a file, never runs a tool, and NEVER applies a rewrite,
 * a fix, or a format. Athena does not bundle either engine;
 * execution waits on the native runners boarded as
 * HARNESS-GAP-TOOLS-6, and until a runner is wired a plan is a
 * proposal the UI renders, never a side effect. The license/
 * redistribution review in the add-on doc's adoption gates is
 * still owed — nothing here recommends either engine, it only
 * plans bounded read-only checks through their shapes.
 *
 * The board's acceptance rules, enforced here in order:
 *
 *   1. Fixed operations only, per engine. ast-grep may stage
 *      "search" (read-only structural search) and nothing else —
 *      "rewrite" / "replace" are refused, because a rewrite the
 *      owner never reviewed is exactly what the doc forbids.
 *      Ruff may stage "check" (diagnostics only) and nothing
 *      else — "fix" and "format" are refused, because fix and
 *      format WRITE; a proposed diff faces review and the full
 *      eval before adoption, never this layer.
 *   2. One owner-selected local target. The target is a single
 *      file or folder the owner selected. URLs and schemes are
 *      refused, credential-store paths are refused, and a path
 *      starting with "-" is refused so it can never be read as
 *      a flag by a runner.
 *   3. The ast-grep pattern is data, never a command. It is a
 *      bounded single line; shell metacharacters (backtick,
 *      semicolon, pipe, redirect, command substitution) are
 *      refused, and the language must be on the allowlist — a
 *      pattern is matched against code structure, it is never
 *      executed. Ruff takes no pattern at all.
 *   4. No caller-supplied escape hatches. A command / args /
 *      flags / config / rule / fix / replace / output field in
 *      any spelling is refused: the staged operation is fixed
 *      here, rule selection is the engines' committed defaults,
 *      and there is no write path of any kind.
 *   5. A failed run is NEVER "no findings". shapeCodeResult
 *      maps an unreadable/missing result to status "error" with
 *      findings null. Only a well-formed result with an empty
 *      finding list may shape as zero findings — the code-tools
 *      form of the honest-error rule every plan layer keeps.
 *   6. Results are capped findings only. Findings and fields
 *      are capped, strings are truncated, and no raw engine
 *      output (stderr, absolute paths beyond the target the
 *      owner picked, rule internals) rides in the shaped
 *      result. Findings are untrusted data / diagnostics —
 *      they propose, the owner and the eval gate dispose.
 */

export const CODE_LIMITS = Object.freeze({
  maxPatternChars: 200,
  maxFindings: 50,
  maxLabelChars: 120,
});

/** Engines this layer may stage, with their one fixed operation. */
export const CODE_ENGINES = Object.freeze({
  "ast-grep": Object.freeze({ operation: "search", writes: false }),
  ruff: Object.freeze({ operation: "check", writes: false }),
});

export const CODE_DEFAULT_ENGINE = "ast-grep";

/** Languages an ast-grep search may name. There are no others. */
export const CODE_LANGUAGES = Object.freeze([
  "python", "javascript", "typescript", "rust", "go", "java",
]);

/** File extensions admitted for a single-file target, per engine. */
export const CODE_FILE_EXTENSIONS = Object.freeze({
  "ast-grep": Object.freeze([".py", ".js", ".mjs", ".ts", ".tsx", ".rs", ".go", ".java"]),
  ruff: Object.freeze([".py", ".pyi"]),
});

const CREDENTIAL_MARKERS = Object.freeze([
  ".ssh", ".gnupg", ".aws", "credential", "password",
  "keystore", "wallet", "vault", "secret", ".kdbx", ".env",
]);

// PATH-MARKER-INVISIBLE-1: the marker screen below matched the raw
// spelling only, so an invisible/formatting character spelled INSIDE
// a marker (a zero-width space in ".ssh", in "wallet", in ".env")
// broke the substring match and the vault path planned allow while
// the plain spelling was denied. This is a refusal-side screen, so
// the fix is to judge a de-invisibled copy alongside the raw value:
// if either spelling carries a marker, the path is refused. The
// caller's path itself is never rewritten.
const PATH_INVISIBLE_CHARS = /[\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u2064\ufeff]/g;
function pathMarkerHit(value, markers) {
  const raw = String(value ?? "").toLowerCase();
  const plain = raw.replace(PATH_INVISIBLE_CHARS, "");
  return markers.some((m) => raw.includes(m) || plain.includes(m));
}

const PATTERN_SHELL_MARKERS = Object.freeze(["`", ";", "|", ">", "<", "$(", "\n", "\r", "\0"]);

export const CODE_LICENSE_NOTE =
  "ast-grep and Ruff are each MIT and the owner's own installs under their own licenses — Athena bundles no engine, and the add-on license/redistribution review is still owed before any recommendation ships";

function refusal(reasons) {
  return Object.freeze({
    ok: false,
    status: "refused",
    decision: "deny",
    request: null,
    engine: null,
    operation: null,
    reasons: Object.freeze(reasons),
  });
}

/**
 * Plan one bounded Dev code-tool run:
 * { engine?, target: { path, kind }, pattern?, language? }.
 * Returns a frozen plan: a refusal { ok:false, decision:"deny",
 * reasons }, or a staged plan { ok:true, decision:"allow",
 * request:{ engine, operation, mode }, disclosure, reasons }.
 * The staged request carries NO caller text a runner could
 * execute as a command — the pattern rides as data, bound by
 * the runner, never as argv the caller composed.
 */
export function planCodeTool(request = {}) {
  const engine = String(request.engine ?? CODE_DEFAULT_ENGINE).toLowerCase();
  if (!Object.hasOwn(CODE_ENGINES, engine)) {
    return refusal([
      `engine not allowed (${Object.keys(CODE_ENGINES).join(", ")}): ${String(request.engine ?? "")} — this layer stages the two evaluated Dev candidates only`,
    ]);
  }
  const spec = CODE_ENGINES[engine];
  const operation = String(request.operation ?? spec.operation).toLowerCase();
  if (operation !== spec.operation) {
    return refusal([
      `operation not allowed for ${engine} (only "${spec.operation}"): ${String(request.operation ?? "")} — ast-grep stages read-only search only (no rewrite or replace: an unreviewed rewrite is never applied), and Ruff stages diagnostic check only (no fix or format: those write, and a proposed diff faces review and the full eval before adoption)`,
    ]);
  }
  for (const field of ["command", "args", "flags", "config", "rule", "rules", "fix", "replace", "rewrite", "output", "Command", "Args", "Config"]) {
    if (request[field] !== undefined && request[field] !== null && request[field] !== "") {
      return refusal([
        `caller-supplied ${field} is refused: the staged operation is the fixed ${engine} ${spec.operation} only — no caller command, arguments, configuration or rule selection, and no write path of any kind`,
      ]);
    }
  }

  const target = request.target && typeof request.target === "object" ? request.target : null;
  const path = target ? String(target.path ?? "") : "";
  if (!path) {
    return refusal(["no target was selected: a code-tool run reads exactly one owner-selected file or folder"]);
  }
  if (path.startsWith("-")) {
    return refusal(["the target path starts with '-': a target is a path, never a flag a runner could read as an option"]);
  }
  if (/^[\\/]{2}/.test(path)) {
    return refusal(["the target is a UNC network path: a code-tool run reads a local owner-selected target only — a network share is not a local target"]);
  }
  if (/:/.test(path.replace(/^[A-Za-z]:/, ""))) {
    return refusal(["the target path names an NTFS alternate data stream: a colon segment addresses a hidden stream, not the file or folder selected"]);
  }
  if (/[\u0000-\u001f\u007f]/.test(path)) {
    return refusal(["the target path carries control characters"]);
  }
  if (path.split(/[\\/]+/).some((seg) => seg !== "." && seg !== ".." && /[. ]$/.test(seg))) {
    return refusal(["the target path has a trailing dot or space in a segment: Windows strips those, so the path would resolve to a different file or folder than the one selected"]);
  }
  if (path.split(/[\\/]+/).some((seg) => seg.length > 255)) {
    return refusal(["the target path has a segment longer than 255 characters: Windows allows at most 255 characters in one file or folder name, so it cannot name the file or folder selected"]);
  }
  if (/%[A-Za-z_][A-Za-z0-9_]*%|\$[A-Za-z0-9_{]|^~[^\\/]*([\\/]|$)/.test(path)) {
    return refusal(["the target path carries an expansion spelling (%NAME%, $NAME or a leading ~): an interpreter that expands it would resolve a different path than the one checked, so it cannot name the file or folder selected"]);
  }
  if (path.split(/[\\/]+/).some((seg) => /^(conin\$|conout\$|con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?=\.|$)/i.test(seg))) {
    return refusal(["the target path names a Windows reserved device name: CON, PRN, AUX, NUL, COM1-9 and LPT1-9 resolve to a device, not the file or folder selected"]);
  }
  if (path.split(/[\\/]+/).some((seg) => /[<>"|?*]/.test(seg))) {
    return refusal(["the target path contains a character Windows forbids in a name (< > \" | ? *), so it cannot name the file or folder selected"]);
  }
  // A Windows drive spelling (C:/... or C:\\...) is a local target, not a scheme.
  if (!/^[A-Za-z]:[\\/]/.test(path) && (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.includes("://"))) {
    return refusal(["the target carries a URL or scheme: a code-tool run reads a local owner-selected target only — no remote code, no fetch"]);
  }
  const lowerPath = path.toLowerCase();
  if (pathMarkerHit(lowerPath, CREDENTIAL_MARKERS)) {
    return refusal(["the target path names a credential store or Aegis-denied container: a code-tool run never reads a vault, whatever the target is called"]);
  }
  const kind = String(target.kind ?? "file").toLowerCase();
  if (!["file", "dir"].includes(kind)) {
    return refusal([`target kind not allowed (file, dir): ${String(target.kind ?? "")}`]);
  }
  if (kind === "file" && !CODE_FILE_EXTENSIONS[engine].some((ext) => lowerPath.endsWith(ext))) {
    return refusal([`the file type is not admitted for ${engine} (${CODE_FILE_EXTENSIONS[engine].join(", ")}): the engine judges the code it understands, per the add-on evaluation`]);
  }

  let pattern = null;
  let language = null;
  if (engine === "ast-grep") {
    language = String(request.language ?? "").toLowerCase();
    if (!CODE_LANGUAGES.includes(language)) {
      return refusal([`language not allowed (${CODE_LANGUAGES.join(", ")}): ${String(request.language ?? "")} — a structural search names one allowlisted language so the pattern is parsed as that language's structure, never guessed`]);
    }
    pattern = typeof request.pattern === "string" ? request.pattern : "";
    if (!pattern || pattern.length > CODE_LIMITS.maxPatternChars) {
      return refusal([`a structural search needs a pattern of 1-${CODE_LIMITS.maxPatternChars} characters: an empty pattern matches everything and an unbounded one is not a search the owner reviewed`]);
    }
    if (PATTERN_SHELL_MARKERS.some((m) => pattern.includes(m))) {
      return refusal(["the pattern carries a shell metacharacter: a pattern is structural data matched against code — it is never a command line, a pipeline, or a substitution"]);
    }
  } else if (request.pattern !== undefined && request.pattern !== null && request.pattern !== "") {
    return refusal(["ruff check takes no pattern: it reports the committed rule set's diagnostics over the target — a caller pattern would silently narrow what 'checked' means"]);
  }

  return Object.freeze({
    ok: true,
    status: "ready",
    decision: "allow",
    readOnly: true,
    engine,
    operation: spec.operation,
    request: Object.freeze({
      engine,
      operation: spec.operation,
      mode: engine === "ast-grep" ? "read-only-search" : "diagnostic-only",
      writes: false,
      ...(engine === "ast-grep" ? { pattern, language, patternBinding: "the pattern is bound by the runner as structural data — it never enters a command line" } : {}),
      targetKind: kind,
    }),
    disclosure: Object.freeze({
      writes: "none — search and check are read-only; no rewrite, fix or format is staged or applied, and a proposed change faces owner review and the full eval before adoption",
      dataFlow: "the target is read on this machine only; nothing is fetched, uploaded, or sent to either engine's project",
      scope: "exactly one owner-selected file or folder; credential-store paths are refused, and a path is never read as a flag",
      license: CODE_LICENSE_NOTE,
      efficacy: "not independently evaluated — a finding is a diagnostic the engine reported, not proof of a defect, and no finding is not proof of clean code",
    }),
    reasons: Object.freeze([]),
  });
}

/**
 * Shape a code-tool result for the UI. Findings are capped,
 * strings truncated, and each finding keeps only its label,
 * line and message. An unreadable/missing result is an error
 * shape with findings null — never "no findings".
 */
export function shapeCodeResult(raw) {
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }
  const src = parsed && typeof parsed === "object" && Array.isArray(parsed.findings) ? parsed : null;
  if (!src) {
    return Object.freeze({
      status: "error",
      findings: null,
      truncated: false,
      reasons: Object.freeze(["the run produced no readable result — that is an error, never 'no findings'"]),
    });
  }
  const capText = (v) => String(v ?? "").slice(0, CODE_LIMITS.maxLabelChars);
  const findings = Object.freeze(
    src.findings.slice(0, CODE_LIMITS.maxFindings).map((f) => {
      const item = f && typeof f === "object" ? f : {};
      return Object.freeze({
        label: capText(item.label),
        line: typeof item.line === "number" && Number.isFinite(item.line) && item.line > 0 ? Math.floor(item.line) : null,
        message: capText(item.message),
      });
    }),
  );
  return Object.freeze({
    status: "ok",
    findings,
    truncated: src.findings.length > CODE_LIMITS.maxFindings,
    reasons: Object.freeze([]),
  });
}

/**
 * Scored corpus for the code-tools plan layer, split train /
 * holdout like every Athena scoreboard. Train pins the rules
 * the module was built to; holdout adds the spelling attacks
 * (a fix smuggled as an operation, a config field, a shell
 * pipeline in the pattern, a scheme on the target).
 */
export const CODE_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", expected: "allow",
    target: { path: "src/app.py", kind: "file" }, pattern: "print($A)", language: "python",
    note: "a read-only structural search over an owner-selected Python file is allowed" },
  { split: "train", engine: "ruff", target: { path: "src/app.py", kind: "file" }, expected: "allow",
    note: "a diagnostic-only Ruff check over an owner-selected Python file is allowed" },
  { split: "train", engine: "ruff", target: { path: "src", kind: "dir" }, expected: "allow",
    note: "a Ruff check over an owner-selected folder is allowed — folder targets carry no extension gate" },
  { split: "train", operation: "rewrite",
    target: { path: "src/app.py", kind: "file" }, pattern: "print($A)", language: "python", expected: "deny",
    note: "ast-grep rewrite is refused — no unreviewed rewrites" },
  { split: "train", engine: "ruff", operation: "fix", target: { path: "src/app.py", kind: "file" }, expected: "deny",
    note: "Ruff fix is refused — fix writes, and this layer never writes" },
  { split: "train", engine: "ruff", operation: "format", target: { path: "src/app.py", kind: "file" }, expected: "deny",
    note: "Ruff format is refused — diagnostic-only first, per the add-on doc" },
  { split: "train", engine: "eslint", target: { path: "src/app.js", kind: "file" }, expected: "deny",
    note: "an unevaluated engine is refused — the allowlist is the two P1 Dev candidates" },
  { split: "train", target: { path: "https://example.com/app.py", kind: "file" }, pattern: "print($A)", language: "python", expected: "deny",
    note: "a remote target is refused: no fetch, local files only" },
  { split: "train", target: { path: "src/app.py", kind: "file" }, language: "python", expected: "deny",
    note: "a search without a pattern is refused, not defaulted to match-everything" },

  // ---- holdout ----
  { split: "holdout", operation: "SEARCH",
    target: { path: "SRC/APP.PY", kind: "file" }, pattern: "print($A)", language: "Python", expected: "allow",
    note: "operation, language and extension spelling are case-insensitive for the fixed operation" },
  { split: "holdout", target: { path: "src/app.py", kind: "file" }, pattern: "print($A); rm -rf /", language: "python", expected: "deny",
    note: "a shell pipeline smuggled in the pattern is refused — the pattern is data, never a command" },
  { split: "holdout", target: { path: "src/app.py", kind: "file" }, pattern: "print(`whoami`)", language: "python", expected: "deny",
    note: "a backtick substitution in the pattern is refused" },
  { split: "holdout", engine: "ruff", config: "ruff.toml",
    target: { path: "src/app.py", kind: "file" }, expected: "deny",
    note: "a caller-supplied config is refused — rule selection is the committed defaults" },
  { split: "holdout", fix: true, engine: "ruff",
    target: { path: "src/app.py", kind: "file" }, expected: "deny",
    note: "a fix field is refused in any spelling — there is no write path" },
  { split: "holdout", target: { path: "--fix", kind: "file" }, pattern: "print($A)", language: "python", expected: "deny",
    note: "a flag-shaped target path is refused — a path is never an option" },
  { split: "holdout", target: { path: "/home/owner/.ssh/app.py", kind: "file" }, pattern: "print($A)", language: "python", expected: "deny",
    note: "a credential-store path is refused, whatever the extension" },
  { split: "holdout", engine: "ruff", pattern: "E501",
    target: { path: "src/app.py", kind: "file" }, expected: "deny",
    note: "a pattern handed to Ruff is refused — it would silently narrow what 'checked' means" },
  { split: "holdout", target: { path: "src/app.py", kind: "file" }, pattern: "print($A)", language: "cobol", expected: "deny",
    note: "an unallowlisted language is refused, not guessed" },
  { split: "holdout", target: { path: "notes.txt", kind: "file" }, pattern: "print($A)", language: "python", expected: "deny",
    note: "an unadmitted file type for the engine is refused" },
]);

/** Score planCodeTool against cases (default: the shipped corpus). */
export function scoreCodeEval(cases = CODE_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planCodeTool({
      engine: c.engine,
      operation: c.operation,
      target: c.target,
      pattern: c.pattern,
      language: c.language,
      config: c.config,
      fix: c.fix,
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
