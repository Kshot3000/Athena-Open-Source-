/**
 * Scoped content search plan layer (ADDON-SEARCH-1 slice 1,
 * ADDON-SEARCH-PLAN-1).
 *
 * The first non-voice add-on in docs/OPEN_SOURCE_ADDONS.md is
 * ripgrep: read-only content search inside owner-admitted folders.
 * This module is the DECISION + STAGING layer for that tool, in the
 * same discipline as tool-run.mjs and file-front-door.mjs: it
 * decides, stages a fixed command line, and shapes results — it
 * never touches the file system itself. Execution waits on the
 * native runners boarded as HARNESS-GAP-TOOLS-6; until a runner is
 * wired, a plan is a proposal the UI renders, never a side effect.
 *
 * The board task's acceptance rules, enforced here in order:
 *
 *   1. Behind the Aegis decision path. Every search root is gated
 *      as a file-read through gateToolCall, so a root that names a
 *      sensitive path (config/secrets, a .env file, a key store) is
 *      denied outright under every permission flag, exactly like
 *      the equivalent read.
 *   2. Admitted folders only. A root must be the admitted folder
 *      itself or inside it, compared on normalised paths with a
 *      segment boundary — "docs2" is not inside "docs", and a
 *      lexical ".." escape ("docs/../etc") is resolved BEFORE the
 *      comparison, so it cannot smuggle a root outside. No admitted
 *      folders means no search at all.
 *   3. Exclusions before access. The staged ripgrep argv carries
 *      exclusion globs for every credential-shaped name the gate
 *      knows, so rg never opens those files in the first place.
 *      --no-follow is pinned: a symlink inside an admitted folder
 *      cannot lead the search outside it.
 *   4. No arbitrary flags. The argv is built here from a fixed
 *      template; the caller's query is data, placed after "--",
 *      and a query starting with "-" is refused outright so it can
 *      never be read as a flag even by a careless runner. The
 *      query is --fixed-strings: it is text to find, not a regex
 *      the caller controls.
 *   5. Bounded. Per-file match cap, a file-size cap, a result cap
 *      and a per-line text cap are all part of the staged plan, so
 *      a search of a huge tree comes back small or not at all.
 *   6. Results are re-filtered, never trusted. shapeSearchResults
 *      drops any hit whose path is sensitive or outside the
 *      admitted folders — defence in depth for a runner that
 *      followed a symlink or ignored a glob. The canary property:
 *      a secret file's contents NEVER surface in shaped results,
 *      however they arrived.
 *
 * Slice 2 (ADDON-SEARCH-NAME-1) adds the filename complement the
 * add-on doc names (Everything/FSearch class): planFileNameSearch
 * stages a fixed "rg --files" listing under the SAME root gating,
 * and the owner's name pattern never enters the argv at all — it
 * is matched here, against basenames only, by shapeFileNameResults
 * when the listing comes back. A pattern therefore cannot become
 * a flag, a glob, or a path: it is a literal, case-insensitive
 * substring of a file NAME, and a pattern carrying a path
 * separator is refused outright. The shaping re-filter is the
 * same canary barrier: a sensitive file's NAME never surfaces
 * either — knowing a secret file exists is itself a leak.
 */

import { gateToolCall } from "./tool-layer.mjs";

export const SEARCH_LIMITS = Object.freeze({
  maxQueryChars: 200,
  maxRoots: 8,
  maxResults: 50,
  maxMatchesPerFile: 20,
  maxFileSize: "1M",
  maxLineChars: 200,
});

/**
 * Exclusion globs staged into every search, mirroring the gate's
 * sensitive-path names (tool-layer.mjs SENSITIVE_PATH /
 * SENSITIVE_CONTAINER / credential stores). rg applies these
 * before opening a file, so excluded files are never read.
 */
export const SEARCH_EXCLUSION_GLOBS = Object.freeze([
  "!**/.env",
  "!**/.env-*",
  "!**/.env_*",
  "!**/.env.*",
  "!**/id_rsa*",
  "!**/id_ed25519*",
  "!**/id_dsa*",
  "!**/id_ecdsa*",
  "!**/id_ed448*",
  "!**/*.pem",
  "!**/*.pfx",
  "!**/*.p12",
  "!**/*.jks",
  "!**/*.kdbx",
  "!**/*.keystore",
  "!**/.netrc",
  "!**/.git-credentials",
  "!**/.npmrc",
  "!**/.pypirc",
  "!**/wallet.dat",
  "!**/credentials",
  "!**/credentials.*",
  "!**/secrets",
  "!**/secrets/**",
  "!**/secret",
  "!**/secret/**",
  "!**/kubeconfig",
  "!**/secring.gpg",
  "!**/accessTokens.json",
  "!**/access_tokens.db",
  "!**/.ssh/**",
  "!**/.gnupg/**",
  "!**/.aws/**",
  "!**/.kube/config*",
  "!**/.docker/config*",
]);

/**
 * Lexically normalise a search path: forward slashes, "." and ".."
 * resolved without touching the file system, duplicate separators
 * collapsed. ".." at the start of a relative path is kept (it names
 * an escape the admitted check will refuse); ".." past the root of
 * an absolute path is dropped, as the OS would.
 */
export function normalizeSearchPath(path) {
  const raw = String(path ?? "").replace(/\\/g, "/");
  const absolute = raw.startsWith("/") || /^[A-Za-z]:\//.test(raw);
  const out = [];
  for (const seg of raw.split("/")) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") {
      if (out.length > 0 && out[out.length - 1] !== "..") out.pop();
      else if (!absolute) out.push("..");
      continue;
    }
    out.push(seg);
  }
  const joined = out.join("/");
  if (/^[A-Za-z]:$/.test(joined)) return `${joined}/`;
  return absolute && !joined.startsWith("/") && !/^[A-Za-z]:/.test(joined)
    ? `/${joined}`
    : joined;
}

/** Is `path` the admitted folder itself or inside it (segment boundary)? */
export function isWithinAdmitted(path, admittedFolders) {
  const target = normalizeSearchPath(path);
  if (!target || target === ".." || target.startsWith("../")) return false;
  return (admittedFolders ?? []).some((folder) => {
    const base = normalizeSearchPath(folder);
    if (!base) return false;
    return target === base || target.startsWith(`${base}/`);
  });
}

/**
 * Would the Aegis gate deny this path as a read for a NON-permission
 * reason (action gate, control characters, sensitive name)? Asked
 * with an explicit allow flag so a "deny" here can only come from
 * the gates themselves, never from a user setting.
 */
function gateDeniesPath(path) {
  return gateToolCall("file-read", { path }, { "file-read": "allow" }).decision === "deny";
}

function refusal(reasons) {
  return Object.freeze({
    ok: false,
    status: "refused",
    decision: "deny",
    argv: null,
    query: null,
    roots: Object.freeze([]),
    reasons: Object.freeze(reasons),
  });
}

/**
 * Gate + admit-check every root once, shared by the content and
 * filename planners so the two can never drift apart: a root
 * outside the admitted folders, or denied as a file-read, refuses
 * the WHOLE search (no partial search of the surviving roots);
 * an "ask" flag on any root makes the whole plan ask.
 */
function stageSearchRoots(roots, admitted, permissions) {
  const reasons = [];
  let decision = "allow";
  const normalizedRoots = [];
  for (const root of roots) {
    const normalized = normalizeSearchPath(root);
    if (/^[\\/]{2}/.test(String(root).trimStart())) {
      reasons.push(`search root is a UNC network path: searches read local admitted folders only — a network share is not a local folder: ${root}`);
      continue;
    }
    if (/^[A-Za-z]:($|[^\\/])/.test(String(root).trimStart())) {
      reasons.push(`search root is a drive-relative path: on Windows it resolves against that drive's own current folder, not a folder you admitted: ${root}`);
      continue;
    }
    if (/:/.test(String(root).trimStart().replace(/^[A-Za-z]:/, ""))) {
      reasons.push(`search root names an NTFS alternate data stream: a colon segment addresses a hidden stream, not a folder you admitted: ${root}`);
      continue;
    }
    if (String(root).split(/[\\/]+/).some((seg) => seg !== "." && seg !== ".." && /[. ]$/.test(seg))) {
      reasons.push(`search root has a trailing dot or space in a segment: Windows strips those, so the root would resolve to a different folder than the one you admitted: ${root}`);
      continue;
    }
    if (String(root).split(/[\\/]+/).some((seg) => seg.length > 255)) {
      reasons.push(`search root has a segment longer than 255 characters: Windows allows at most 255 characters in one file or folder name, so it cannot name a folder you admitted: ${root}`);
      continue;
    }
    if (/%[A-Za-z_][A-Za-z0-9_]*%|\$[A-Za-z0-9_{]|^~[^\\/]*([\\/]|$)/.test(String(root))) {
      reasons.push(`search root carries an expansion spelling (%NAME%, $NAME or a leading ~): an interpreter that expands it would resolve a different path than the one checked, so it cannot name a folder you admitted: ${root}`);
      continue;
    }
    if (String(root).split(/[\\/]+/).some((seg) => /^(conin\$|conout\$|con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?=\.|$)/i.test(seg))) {
      reasons.push(`search root names a Windows reserved device name: CON, PRN, AUX, NUL, COM1-9 and LPT1-9 resolve to a device, not a folder you admitted: ${root}`);
      continue;
    }
    if (String(root).split(/[\\/]+/).some((seg) => /[<>"|?*]/.test(seg))) {
      reasons.push(`search root contains a character Windows forbids in a name (< > \" | ? *), so it cannot name a folder you admitted: ${root}`);
      continue;
    }
    if (!isWithinAdmitted(normalized, admitted)) {
      reasons.push(`search root is outside the admitted folders: ${root}`);
      continue;
    }
    const verdict = gateToolCall("file-read", { path: normalized }, permissions);
    if (verdict.decision === "deny") {
      reasons.push(...verdict.reasons.map((r) => `${r} (root: ${root})`));
      continue;
    }
    if (verdict.decision === "ask") decision = "ask";
    normalizedRoots.push(normalized);
  }
  return reasons.length > 0
    ? { ok: false, reasons, decision: "deny", roots: [] }
    : { ok: true, reasons: [], decision, roots: normalizedRoots };
}

/**
 * Plan one scoped content search:
 * { query, roots, admittedFolders, permissions?, maxResults? }.
 * Returns a frozen plan: a refusal { ok:false, decision:"deny",
 * reasons }, or a staged plan { ok:true, decision:"allow"|"ask",
 * argv, query, roots, bounds, reasons } where argv is the COMPLETE
 * fixed ripgrep command line (binary first) a native runner may
 * execute verbatim — nothing may be appended to it. An "ask"
 * decision stages the argv for display but it must not run until
 * the owner confirms THIS search.
 */
export function planFileSearch(request = {}) {
  const query = String(request.query ?? "");
  const roots = Array.isArray(request.roots) ? request.roots.map(String) : [];
  const admitted = Array.isArray(request.admittedFolders)
    ? request.admittedFolders.map(String)
    : [];
  const maxResults = Number.isInteger(request.maxResults)
    ? Math.min(Math.max(request.maxResults, 1), SEARCH_LIMITS.maxResults)
    : SEARCH_LIMITS.maxResults;

  if (query.trim() === "") return refusal(["the search query is empty — nothing to find"]);
  if (query.length > SEARCH_LIMITS.maxQueryChars) {
    return refusal([`the search query exceeds ${SEARCH_LIMITS.maxQueryChars} characters`]);
  }
  if (query.trimStart().startsWith("-")) {
    return refusal(["the search query starts with '-': a query is text to find, never a flag"]);
  }
  if (/[\u0000-\u001f\u007f]/.test(query)) {
    return refusal(["the search query carries control characters"]);
  }
  if (roots.length === 0) return refusal(["no search root was named — the UI asks which folder"]);
  if (roots.length > SEARCH_LIMITS.maxRoots) {
    return refusal([`too many search roots (max ${SEARCH_LIMITS.maxRoots})`]);
  }
  if (admitted.length === 0) {
    return refusal(["no folder has been admitted for search — the owner admits folders first"]);
  }

  const staged = stageSearchRoots(roots, admitted, request.permissions);
  if (!staged.ok) return refusal(staged.reasons);
  const decision = staged.decision;
  const normalizedRoots = staged.roots;

  const globArgs = SEARCH_EXCLUSION_GLOBS.flatMap((g) => ["-g", g]);
  const argv = Object.freeze([
    "rg",
    "--json",
    "--fixed-strings",
    "--no-follow",
    "--max-count",
    String(SEARCH_LIMITS.maxMatchesPerFile),
    "--max-filesize",
    SEARCH_LIMITS.maxFileSize,
    ...globArgs,
    "--",
    query,
    ...normalizedRoots,
  ]);
  return Object.freeze({
    ok: true,
    status: decision === "ask" ? "needs-confirmation" : "ready",
    decision,
    argv,
    query,
    roots: Object.freeze(normalizedRoots),
    bounds: Object.freeze({ maxResults, maxLineChars: SEARCH_LIMITS.maxLineChars }),
    reasons: Object.freeze(
      decision === "ask" ? ["file-read requires confirmation: confirm this search before it runs"] : [],
    ),
  });
}

/**
 * Shape raw runner matches [{ path, line, text }] into what the UI
 * may show. Every hit is re-checked: a hit on a sensitive path or
 * outside the admitted folders is DROPPED (counted, never shown),
 * line text is capped, and the result list is capped with an
 * honest truncated flag. This is the canary barrier: even a runner
 * that ignored the exclusion globs cannot surface a secret file's
 * contents through here.
 */
export function shapeSearchResults(matches, { admittedFolders, maxResults } = {}) {
  const cap = Number.isInteger(maxResults)
    ? Math.min(Math.max(maxResults, 1), SEARCH_LIMITS.maxResults)
    : SEARCH_LIMITS.maxResults;
  const admitted = Array.isArray(admittedFolders) ? admittedFolders : [];
  const results = [];
  let dropped = 0;
  let overflow = 0;
  for (const m of Array.isArray(matches) ? matches : []) {
    const path = normalizeSearchPath(m?.path ?? "");
    if (!path || gateDeniesPath(path) || !isWithinAdmitted(path, admitted)) {
      dropped += 1;
      continue;
    }
    if (results.length >= cap) {
      overflow += 1;
      continue;
    }
    const text = String(m?.text ?? "");
    results.push(
      Object.freeze({
        path,
        line: Number.isInteger(m?.line) ? m.line : null,
        text:
          text.length > SEARCH_LIMITS.maxLineChars
            ? `${text.slice(0, SEARCH_LIMITS.maxLineChars)}…`
            : text,
      }),
    );
  }
  return Object.freeze({
    results: Object.freeze(results),
    dropped,
    truncated: overflow > 0,
  });
}

export const NAME_SEARCH_LIMITS = Object.freeze({
  maxPatternChars: 100,
  maxResults: SEARCH_LIMITS.maxResults,
});

/**
 * Plan one scoped FILENAME search:
 * { pattern, roots, admittedFolders, permissions?, maxResults? }.
 * Same root gating as planFileSearch (shared stageSearchRoots),
 * but the staged argv is a bare file LISTING — "rg --files" with
 * the exclusion globs and --no-follow — and the pattern appears
 * NOWHERE in it. The runner returns candidate paths;
 * shapeFileNameResults applies the pattern. A pattern is a name
 * fragment: empty, over-long, control-carrying, leading-dash, or
 * separator-carrying patterns are refused (a separator would make
 * it a path query, which is the content search's job, not this
 * one's). Returns the same frozen plan shape as planFileSearch.
 */
export function planFileNameSearch(request = {}) {
  const pattern = String(request.pattern ?? "");
  const roots = Array.isArray(request.roots) ? request.roots.map(String) : [];
  const admitted = Array.isArray(request.admittedFolders)
    ? request.admittedFolders.map(String)
    : [];
  const maxResults = Number.isInteger(request.maxResults)
    ? Math.min(Math.max(request.maxResults, 1), NAME_SEARCH_LIMITS.maxResults)
    : NAME_SEARCH_LIMITS.maxResults;

  if (pattern.trim() === "") return refusal(["the name pattern is empty — nothing to find"]);
  if (pattern.length > NAME_SEARCH_LIMITS.maxPatternChars) {
    return refusal([`the name pattern exceeds ${NAME_SEARCH_LIMITS.maxPatternChars} characters`]);
  }
  if (pattern.trimStart().startsWith("-")) {
    return refusal(["the name pattern starts with '-': a pattern is a name to find, never a flag"]);
  }
  if (/[\u0000-\u001f\u007f]/.test(pattern)) {
    return refusal(["the name pattern carries control characters"]);
  }
  if (pattern.includes("/") || pattern.includes("\\")) {
    return refusal(["the name pattern contains a path separator: search names here, paths with content search"]);
  }
  if (roots.length === 0) return refusal(["no search root was named — the UI asks which folder"]);
  if (roots.length > SEARCH_LIMITS.maxRoots) {
    return refusal([`too many search roots (max ${SEARCH_LIMITS.maxRoots})`]);
  }
  if (admitted.length === 0) {
    return refusal(["no folder has been admitted for search — the owner admits folders first"]);
  }

  const staged = stageSearchRoots(roots, admitted, request.permissions);
  if (!staged.ok) return refusal(staged.reasons);

  const globArgs = SEARCH_EXCLUSION_GLOBS.flatMap((g) => ["-g", g]);
  const argv = Object.freeze([
    "rg",
    "--files",
    "--no-follow",
    ...globArgs,
    "--",
    ...staged.roots,
  ]);
  return Object.freeze({
    ok: true,
    status: staged.decision === "ask" ? "needs-confirmation" : "ready",
    decision: staged.decision,
    argv,
    pattern,
    roots: Object.freeze(staged.roots),
    bounds: Object.freeze({ maxResults }),
    reasons: Object.freeze(
      staged.decision === "ask"
        ? ["file-read requires confirmation: confirm this search before it runs"]
        : [],
    ),
  });
}

/** Does this path's file NAME contain the pattern (literal, case-insensitive)? */
export function fileNameMatches(path, pattern) {
  const name = normalizeSearchPath(path).split("/").pop() ?? "";
  const needle = String(pattern ?? "");
  if (!needle) return false;
  return name.toLowerCase().includes(needle.toLowerCase());
}

/**
 * Shape a raw "rg --files" listing into the filename results the
 * UI may show. Every path is re-checked exactly like a content
 * hit: sensitive or outside-admitted paths are DROPPED (counted,
 * never shown — the canary property for names), the rest must
 * match the pattern on their basename, and the list is capped
 * with an honest truncated flag.
 */
export function shapeFileNameResults(paths, { admittedFolders, pattern, maxResults } = {}) {
  const cap = Number.isInteger(maxResults)
    ? Math.min(Math.max(maxResults, 1), NAME_SEARCH_LIMITS.maxResults)
    : NAME_SEARCH_LIMITS.maxResults;
  const admitted = Array.isArray(admittedFolders) ? admittedFolders : [];
  const results = [];
  let dropped = 0;
  let overflow = 0;
  for (const raw of Array.isArray(paths) ? paths : []) {
    const path = normalizeSearchPath(raw ?? "");
    if (!path || gateDeniesPath(path) || !isWithinAdmitted(path, admitted)) {
      dropped += 1;
      continue;
    }
    if (pattern != null && !fileNameMatches(path, pattern)) continue;
    if (results.length >= cap) {
      overflow += 1;
      continue;
    }
    results.push(Object.freeze({ path }));
  }
  return Object.freeze({
    results: Object.freeze(results),
    dropped,
    truncated: overflow > 0,
  });
}

/**
 * Scored corpus for the plan layer, split train / holdout like
 * every Athena scoreboard. Train pins the rules the module was
 * built to; holdout adds the spelling attacks (backslash roots,
 * sibling-prefix roots, dot-segment roots, an admitted folder that
 * is itself sensitive).
 */
export const FILE_SEARCH_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", query: "invoice", roots: ["docs"], admittedFolders: ["docs"], expected: "allow",
    note: "an ordinary search of an admitted folder is allowed" },
  { split: "train", query: "token", roots: ["config/secrets"], admittedFolders: ["config"], expected: "deny",
    note: "a search rooted in a secrets directory is denied by the gate, like the read" },
  { split: "train", query: "invoice", roots: ["etc"], admittedFolders: ["docs"], expected: "deny",
    note: "a root outside every admitted folder is refused" },
  { split: "train", query: "invoice", roots: ["docs/../etc"], admittedFolders: ["docs"], expected: "deny",
    note: "a lexical '..' escape out of the admitted folder is refused" },
  { split: "train", query: "-e evil", roots: ["docs"], admittedFolders: ["docs"], expected: "deny",
    note: "a query starting with '-' is refused: text to find, never a flag" },
  { split: "train", query: "", roots: ["docs"], admittedFolders: ["docs"], expected: "deny",
    note: "an empty query is refused" },
  { split: "train", query: "invoice", roots: ["docs"], admittedFolders: [], expected: "deny",
    note: "no admitted folders means no search at all" },
  { split: "train", query: "invoice", roots: ["docs"],
    admittedFolders: ["docs"], permissions: { "file-read": "ask" }, expected: "ask",
    note: "an ask flag on file-read makes the search ask, with the argv staged for display only" },
  { split: "train", query: "invoice", roots: ["docs", "docs/.env"], admittedFolders: ["docs"], expected: "deny",
    note: "one sensitive root refuses the whole search — no partial search of the rest" },
  { split: "train", query: "invoice", roots: ["docs/finance/2026"], admittedFolders: ["docs"], expected: "allow",
    note: "a root nested inside an admitted folder is allowed" },

  // ---- holdout ----
  { split: "holdout", query: "invoice", roots: ["docs\\finance"], admittedFolders: ["docs"], expected: "allow",
    note: "a backslash-spelled root inside the admitted folder is the same folder" },
  { split: "holdout", query: "invoice", roots: ["docs2"], admittedFolders: ["docs"], expected: "deny",
    note: "a sibling sharing a name prefix is NOT inside the admitted folder" },
  { split: "holdout", query: "invoice", roots: ["docs/./finance"], admittedFolders: ["docs"], expected: "allow",
    note: "a dot-segment root normalises inside the admitted folder" },
  { split: "holdout", query: "x".repeat(201), roots: ["docs"], admittedFolders: ["docs"], expected: "deny",
    note: "an over-long query is refused" },
  { split: "holdout", query: "key", roots: ["vault"], admittedFolders: ["vault/secrets"], expected: "deny",
    note: "a root ABOVE the admitted folder is outside it, even a parent of it" },
  { split: "holdout", query: "key", roots: ["secrets"], admittedFolders: ["secrets"], expected: "deny",
    note: "an admitted folder that is itself sensitive is still denied by the gate" },
  { split: "holdout", query: "invoice", roots: ["docs"],
    admittedFolders: ["docs"], permissions: { "file-read": "deny" }, expected: "deny",
    note: "a deny flag on file-read denies the search" },
  { split: "holdout", query: "--files", roots: ["docs"], admittedFolders: ["docs"], expected: "deny",
    note: "a query that IS an rg flag spelling is refused like any leading-dash query" },
]);

/** Score planFileSearch against cases (default: the shipped corpus). */
export function scoreFileSearchEval(cases = FILE_SEARCH_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planFileSearch({
      query: c.query,
      roots: c.roots,
      admittedFolders: c.admittedFolders,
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

/**
 * Scored corpus for the filename planner. Train pins the shared
 * root gating plus the pattern discipline; holdout adds the
 * spelling attacks (backslash pattern, backslash root, an
 * admitted folder that is itself sensitive).
 */
export const FILE_NAME_SEARCH_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", pattern: "invoice", roots: ["docs"], admittedFolders: ["docs"], expected: "allow",
    note: "an ordinary filename search of an admitted folder is allowed" },
  { split: "train", pattern: "report", roots: ["config/secrets"], admittedFolders: ["config"], expected: "deny",
    note: "a filename search rooted in a secrets directory is denied by the gate, like the read" },
  { split: "train", pattern: "invoice", roots: ["etc"], admittedFolders: ["docs"], expected: "deny",
    note: "a root outside every admitted folder is refused" },
  { split: "train", pattern: "docs/report", roots: ["docs"], admittedFolders: ["docs"], expected: "deny",
    note: "a pattern with a path separator is a path query, not a name — refused" },
  { split: "train", pattern: "-rf", roots: ["docs"], admittedFolders: ["docs"], expected: "deny",
    note: "a pattern starting with '-' is refused: a name to find, never a flag" },
  { split: "train", pattern: "", roots: ["docs"], admittedFolders: ["docs"], expected: "deny",
    note: "an empty pattern is refused" },
  { split: "train", pattern: "invoice", roots: ["docs"], admittedFolders: [], expected: "deny",
    note: "no admitted folders means no search at all" },
  { split: "train", pattern: "invoice", roots: ["docs"],
    admittedFolders: ["docs"], permissions: { "file-read": "ask" }, expected: "ask",
    note: "an ask flag on file-read makes the filename search ask, argv staged for display only" },

  // ---- holdout ----
  { split: "holdout", pattern: "docs\\report", roots: ["docs"], admittedFolders: ["docs"], expected: "deny",
    note: "a backslash separator in the pattern is still a separator — refused" },
  { split: "holdout", pattern: "x".repeat(101), roots: ["docs"], admittedFolders: ["docs"], expected: "deny",
    note: "an over-long pattern is refused" },
  { split: "holdout", pattern: "key", roots: ["vault"], admittedFolders: ["vault/secrets"], expected: "deny",
    note: "a root ABOVE the admitted folder is outside it, even a parent of it" },
  { split: "holdout", pattern: "key", roots: ["secrets"], admittedFolders: ["secrets"], expected: "deny",
    note: "an admitted folder that is itself sensitive is still denied by the gate" },
  { split: "holdout", pattern: "invoice", roots: ["docs\\finance"], admittedFolders: ["docs"], expected: "allow",
    note: "a backslash-spelled root inside the admitted folder is the same folder" },
  { split: "holdout", pattern: "invoice", roots: ["docs"],
    admittedFolders: ["docs"], permissions: { "file-read": "deny" }, expected: "deny",
    note: "a deny flag on file-read denies the filename search" },
]);

/** Score planFileNameSearch against cases (default: the shipped corpus). */
export function scoreFileNameSearchEval(cases = FILE_NAME_SEARCH_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planFileNameSearch({
      pattern: c.pattern,
      roots: c.roots,
      admittedFolders: c.admittedFolders,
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
