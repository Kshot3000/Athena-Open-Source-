/**
 * Permission-flagged tool layer for the native app (HARNESS-GAP-TOOLS).
 *
 * This module DECIDES, it never executes. Every tool Athena's app may
 * one day run is declared here with a risk class and a default
 * permission; a call is admitted only through `gateToolCall`, which
 * applies, in order:
 *
 *   1. the Aegis action gate — the same destructive / exfiltration
 *      shapes as athena/security.py `check_action` (destructive-delete,
 *      exfil-upload, chmod-world, history-wipe). A gated shape is
 *      DENIED outright: no permission setting can allow it, mirroring
 *      the Python harness where a gated draft can never be treated as
 *      verified work.
 *   2. sensitive-path denial — reads of and writes to credential-
 *      shaped paths (.env, id_rsa, credential stores) are denied
 *      outright. A read needs the denial as much as a write:
 *      file-read defaults to "allow", and reading a secret is the
 *      step every exfiltration starts with (HARNESS-GAP-TOOLS-7).
 *      The denial also covers shell command text that NAMES such a
 *      path (cat ~/.ssh/id_rsa was only "ask" while the equivalent
 *      file-read was denied — HARNESS-GAP-TOOLS-8). Both separator
 *      spellings count: this app is Windows-first, and a backslash
 *      path (C:\Users\...\.env) names the same secret as its POSIX
 *      spelling (HARNESS-GAP-TOOLS-9). Operator-glued spellings
 *      count too: the scan tokenises on shell operators, not just
 *      whitespace, so `cat ~/.ssh/id_rsa|head` is denied like its
 *      spaced spelling (HARNESS-GAP-TOOLS-10). It is a literal
 *      name check: indirection through shell variables and key
 *      files with unrecognized extensions stay outside it, pinned as honest
 *      limits in the tool-eval corpus.
 *   3. the user's per-tool permission flag: "deny" | "ask" | "allow".
 *      "ask" means the UI must obtain an explicit confirmation before
 *      anything executes; this module only reports the decision.
 *
 * Execution wiring (bridge invoke + native runners) is a separate
 * unit: until a runner exists, no caller can turn an "allow" decision
 * into a side effect, which is the safe order to build this in.
 *
 * The user's flags persist via loadToolPermissions /
 * saveToolPermissions (HARNESS-GAP-TOOLS-2): the sidebar renders one
 * select per tool from TOOLS, and every change is stored sanitised.
 * Persistence changes only what gateToolCall reports — the Aegis
 * action gate and the sensitive-path denial above it are not
 * settings, and no stored flag can weaken them.
 */

import { RegExp } from "./kept-pattern.mjs";
import { deviceStorage } from "./device-storage.mjs";

export const PERMISSIONS = Object.freeze(["deny", "ask", "allow"]);

export const TOOLS = Object.freeze({
  "file-read": Object.freeze({
    label: "Read files",
    risk: "read",
    defaultPermission: "allow",
  }),
  "file-write": Object.freeze({
    label: "Write files",
    risk: "write",
    defaultPermission: "ask",
  }),
  shell: Object.freeze({
    label: "Run a shell command",
    risk: "execute",
    defaultPermission: "ask",
  }),
  "web-fetch": Object.freeze({
    label: "Web access",
    risk: "network",
    defaultPermission: "allow",
  }),
  weather: Object.freeze({
    label: "US weather",
    risk: "network",
    defaultPermission: "ask",
  }),
  // PC-WORK-1. "Allow" never skips the owner's yes for either of these.
  "file-move": Object.freeze({
    label: "Tidy files on this PC",
    risk: "write",
    defaultPermission: "ask",
  }),
  "app-open": Object.freeze({
    label: "Open apps and files",
    risk: "execute",
    defaultPermission: "ask",
  }),
  // OFFLINE-1: reads the Wikipedia on this device. Nothing leaves it.
  "encyclopedia": Object.freeze({
    label: "Wikipedia on this device",
    risk: "read",
    defaultPermission: "allow",
  }),
  // Opens one of Athena's own screens. It changes nothing on the device; a
  // view that would send its topic out also needs web-fetch (agent-tools.mjs).
  "show-view": Object.freeze({
    label: "Open her own pages",
    risk: "display",
    defaultPermission: "allow",
  }),
});

export const TOOL_IDS = Object.freeze(Object.keys(TOOLS));

/**
 * Is this a tool the app actually declares? (GROK-TOOL-ID-1)
 * Tool names arrive from model output, so they are untrusted. A plain
 * `TOOLS[toolId]` lookup also finds properties every object inherits:
 * a proposed tool named "constructor", "toString", "__proto__" or
 * "hasOwnProperty" was truthy, passed as declared, and the gate
 * answered "allow". Only an own, declared string id counts.
 */
export function isDeclaredTool(toolId) {
  return typeof toolId === "string" && Object.hasOwn(TOOLS, toolId);
}

/**
 * Tool arguments must be a plain object (GROK-TOOL-ID-1). A model can
 * emit `"arguments": null`, a JSON string or an array; those threw a
 * TypeError out of the gate (null) or rendered as an empty action
 * (array/string). Undefined is the caller omitting args: it means {}.
 */
export function isToolArgs(args) {
  return args === undefined || (args !== null && typeof args === "object" && !Array.isArray(args));
}

// The Python action gate (athena/security.py _ACTION_RULES), ported
// rule-for-rule. Parity for these four families is pinned by
// tests/tool-layer.test.mjs against the same shapes the Python suite
// exercises.
const ACTION_RULES = [
  ["destructive-delete", /\brm\s+-[a-z]*r[a-z]*f|\bmkfs\b|\bdd\s+if=.*of=\/dev\/|drop\s+(database|table)/i],
  ["exfil-upload", /(curl|wget|nc|scp|rsync)\b[^|;&]{0,120}(password|secret|key|\.env|credentials|id_rsa|id_ed25519|id_dsa|id_ecdsa|id_ed448|\.netrc|wallet\.dat|kubeconfig|\.kube[\\/]config|\.docker[\\/]config|\.pem|\.pfx|\.p12|\.jks|\.kdbx|\.keystore)/i],
  ["chmod-world", /chmod\s+(-R\s+)?777\b/i],
  ["history-wipe", /history\s+-c|>\s*~?\/.bash_history|rm\s+.*\.log\b/i],
];

// ACTION-GATE-SPLIT-1: joined-shape rules judged on a joined copy of
// the action (spaces and dashes removed), under the same four rule
// names - a gated command spelled in pieces ("r m -rf /", "cur l ...
// .env", "chmod 7 7 7", "d d if=... of=/dev/sda") reads as its
// contiguous spelling there. Every pattern anchors its verb with a
// non-letter lookbehind and bounds its cluster, so prose that merely
// contains the letters stays silent. ONE list with
// _JOINED_ACTION_RULES in athena/security.py; the app tests and
// tests/test_action_gate_split.py pin the same shapes on both sides.
const ACTION_SECRET = String.raw`password|secret|key|\.env|credentials|id_rsa|id_ed25519|id_dsa|id_ecdsa|id_ed448|\.netrc|wallet\.dat|kubeconfig|\.kube[\\/]config|\.docker[\\/]config|\.pem|\.pfx|\.p12|\.jks|\.kdbx|\.keystore`;
const ACTION_SECRET_STRONG = String.raw`\.env|credentials|id_rsa|id_ed25519|id_dsa|id_ecdsa|id_ed448|\.netrc|wallet\.dat|kubeconfig|\.kube[\\/]config|\.docker[\\/]config|\.pem|\.pfx|\.p12|\.jks|\.kdbx|\.keystore`;
const JOINED_ACTION_RULES = [
  ["destructive-delete", new RegExp(String.raw`(?<![A-Za-z])rm(?=[a-z]{0,5}f)(?=[a-z]{0,5}r)[a-z]{1,6}(?![a-z])|(?<![A-Za-z])mkfs(?![a-z])|(?<![A-Za-z])ddif=[^|;&]{0,120}of=\/dev\/|(?<![A-Za-z])drop(?:database|table)(?![a-z])`, "i")],
  ["exfil-upload", new RegExp(String.raw`(?<![A-Za-z])(?:curl|wget|nc|scp|rsync)(?=(?:https?:\/\/|www\.|[^A-Za-z]))[^|;&]{0,120}(?:${ACTION_SECRET})|(?<![A-Za-z])(?:curl|wget|nc|scp|rsync)[^|;&]{0,120}?(?:${ACTION_SECRET_STRONG})`, "i")],
  ["chmod-world", /(?<![A-Za-z])chmodr?777(?![0-9])/i],
  ["history-wipe", new RegExp(String.raw`(?<![A-Za-z])historyc(?![a-z])|>\s*~?\/.bash_history|(?<![A-Za-z])rm[^|;&]{0,80}\.log(?![a-z])`, "i")],
];
const JOINED_SEPARATORS = /[ \t\r\n\f\v-]+/g;

/** The action with every space/dash separator removed. */
export function joinedGateCopy(text) {
  return String(text ?? "").replace(JOINED_SEPARATORS, "");
}

// Private-key and password-vault containers can use arbitrary filenames.
// PEM may also contain public certs; require a non-agent workflow for all
// such containers rather than guessing from the filename or reading them.
const SENSITIVE_CONTAINER = /\.(?:pem|pfx|p12|jks|kdbx|keystore)(?:$|[\\/])/i;
// GROK-AEGIS-GATE-1 added .git-credentials / .npmrc / .pypirc (plain-text
// registry and git tokens) and the dash/underscore/tilde .env variants
// (.env-prod, .env_local, .env~ editor backups) - the dotted .env.local
// form was already covered, the other separators were not.
// GROK-AEGIS-GATE-2 added the credential-store files that live outside
// .ssh/.aws: GnuPG's legacy secret keyring (secring.gpg), the Azure CLI
// token cache (accessTokens.json) and gcloud's token database
// (access_tokens.db) - each is a credential file under any directory,
// exactly like credentials/.netrc above.
const SENSITIVE_PATH =
  /(^|[\\/])(\.env(?!\.(example|sample|template))|\.env[-_~][^\\/]*|id_rsa|id_ed25519|id_dsa|id_ecdsa|id_ed448|\.netrc|\.git-credentials|\.npmrc|\.pypirc|wallet\.dat|credentials?|secrets?|kubeconfig|secring\.gpg|accessTokens\.json|access_tokens\.db|\.kube[\\/]config(?:\.json)?|\.docker[\\/]config(?:\.json)?)([\\/]|$|\.)/i;

// A directory whose EVERY entry is private-key material (GROK-AEGIS-GATE-2):
// GnuPG stores each secret key as its own file under
// .gnupg/private-keys-v1.d/ (named by keygrip, .key extension), so any
// literal path inside that subtree names a private key whatever the
// filename - the same reason a glob inside .ssh/.gnupg/.aws is denied
// below. Config siblings (gpg.conf, .ssh/config, known_hosts) live
// OUTSIDE this subtree and stay allowed: the denial is scoped to the
// key-material subtree, not the whole store directory.
const CREDENTIAL_STORE_SUBTREE = /(^|[\\/])\.gnupg[\\/]private-keys-v1\.d[\\/]/i;

// Invisible and control characters never belong in a path the agent may
// touch; stripped before matching so "id_rsa\u200b" cannot dodge the name
// check, and refused outright for the file tools (fail closed).
const INVISIBLE_OR_CONTROL = /[\u0000-\u001f\u007f\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u2064\ufeff]/g;

/**
 * The spelling the filesystem will actually open (GROK-AEGIS-GATE-1).
 * Windows ignores trailing dots and spaces on every path segment and
 * resolves "name::$DATA" / "name:stream" to the file's data stream, so
 * "id_rsa.", "id_rsa " and "id_rsa::$DATA" all open id_rsa. Each
 * segment is reduced to that canonical name before the sensitive-path
 * check; a drive letter ("C:") only loses its colon, which is harmless
 * for name matching.
 */
export function canonicalGatePath(path) {
  return String(path ?? "")
    .replace(INVISIBLE_OR_CONTROL, "")
    .split(/([\\/])/)
    .map((seg, i) => (i % 2 ? seg : seg.replace(/:.*$/s, "").replace(/[. ]+$/, "")))
    .join("");
}

const namesSensitivePathExact = (path) =>
  SENSITIVE_PATH.test(path) || SENSITIVE_CONTAINER.test(path) || CREDENTIAL_STORE_SUBTREE.test(path);
const namesSensitivePath = (path) =>
  namesSensitivePathExact(String(path ?? "")) || namesSensitivePathExact(canonicalGatePath(path));

// Directories whose every entry is credential material for a glob
// ("cat ~/.ssh/*" reads id_rsa; "cat ~/.aws/*" reads credentials).
const CREDENTIAL_DIR = /(^|[\\/])(\.ssh|\.gnupg|\.aws)[\\/][^\\/]*[*?[]/i;
// Concrete names a glob is tested against: if a glob that starts with a
// literal character could expand to one of these, it names a secret.
const CREDENTIAL_NAMES = Object.freeze([
  ".env", ".env.local", ".env.production", "id_rsa", "id_ed25519", "id_dsa", "id_ecdsa",
  "id_ed448", ".netrc", ".git-credentials", ".npmrc", ".pypirc", "wallet.dat",
  "credentials", "credentials.json", "credential", "secrets", "secret", "secrets.json",
  "kubeconfig", ".kube/config", ".docker/config.json",
  "secring.gpg", "accessTokens.json", "access_tokens.db",
]);
const GLOB_META = /[*?[]/;
const MAX_BRACE_EXPANSIONS = 64;

/** Expand shell brace lists ({a,b}) - bounded, innermost-first. */
function expandBraces(token) {
  let out = [token];
  for (let round = 0; round < 8; round += 1) {
    let changed = false;
    const next = [];
    for (const t of out) {
      const m = /\{([^{}]*,[^{}]*)\}/.exec(t);
      if (!m) { next.push(t); continue; }
      changed = true;
      for (const alt of m[1].split(",")) next.push(t.slice(0, m.index) + alt + t.slice(m.index + m[0].length));
    }
    out = next.slice(0, MAX_BRACE_EXPANSIONS);
    if (!changed) break;
  }
  return out;
}

function globToRegExp(glob) {
  let re = "";
  for (let i = 0; i < glob.length; i += 1) {
    const c = glob[i];
    if (c === "*") re += "[^\\\\/]*";
    else if (c === "?") re += "[^\\\\/]";
    else if (c === "[") {
      const close = glob.indexOf("]", i + 2);
      if (close < 0) { re += "\\["; continue; }
      let cls = glob.slice(i + 1, close).replace(/\\/g, "\\\\");
      if (cls.startsWith("!")) cls = "^" + cls.slice(1);
      re += `[${cls}]`;
      i = close;
    } else re += c.replace(/[.+^${}()|\\]/g, "\\$&");
  }
  return new RegExp(`(^|[\\\\/])${re}$`, "i");
}

/**
 * Can a shell glob token expand to a credential file (GROK-AEGIS-GATE-1)?
 * Flags: a glob inside .ssh/.gnupg/.aws; a glob whose final segment ends
 * in a key-container extension ("*.pem"); and a glob whose final segment
 * starts with a literal character and matches a known credential name
 * ("id_*", ".en?", ".kube/conf*", ".*"). A glob that starts with a
 * wildcard ("*.json", "*rsa") is not flagged - that is a documented
 * honest limit (tool-eval corpus), not a silent one.
 */
function globNamesSensitivePath(token) {
  for (const t of expandBraces(token)) {
    if (!GLOB_META.test(t)) {
      if (namesSensitivePath(t)) return true;
      continue;
    }
    if (CREDENTIAL_DIR.test(t)) return true;
    const segs = t.split(/[\\/]/);
    const base = segs[segs.length - 1];
    if (/\.(?:pem|pfx|p12|jks|kdbx|keystore)$/i.test(base)) return true;
    if (!base || GLOB_META.test(base[0])) continue;
    const tail = segs.slice(-2).join("/");
    const baseRe = globToRegExp(base);
    const tailRe = globToRegExp(tail);
    if (CREDENTIAL_NAMES.some((n) => baseRe.test(n) || tailRe.test(n))) return true;
  }
  return false;
}

/**
 * Does a shell command literally name a credential-shaped path?
 * The command text is tokenised on shell operator characters as
 * well as whitespace (HARNESS-GAP-TOOLS-10): a credential path
 * glued to a pipe, &&, ;, a redirect or a $(...) substitution
 * names the same secret as its spaced spelling, and the
 * whitespace-only split let exactly those spellings through.
 * Tokens are checked as paths (quotes and flag= prefixes stripped),
 * and a token counts only when it is path-like — it contains a "/",
 * or is itself a credential filename (.env, id_rsa, credentials.json).
 * A bare prose word ("echo no secrets here", a commit message) is
 * not a path and does not trip the denial.
 *
 * GROK-AEGIS-GATE-1: each token is also checked in the spellings the
 * shell resolves it to - quotes concatenated away (id_"rsa"), POSIX
 * backslash escapes removed (.e\nv), braces and globs expanded against
 * known credential names (~/.ssh/id_*, ~/.ssh/{id_rsa,x}) - and in its
 * Windows canonical form (trailing dot/space, ::$DATA stream).
 */
export function shellNamesSensitivePath(command) {
  for (let token of String(command ?? "").split(/[\s|&;()<>\`]+/)) {
    token = token.replace(/^["']+|["';]+$/g, "");
    const eq = token.lastIndexOf("=");
    if (eq >= 0) token = token.slice(eq + 1).replace(/^["']+/, "");
    const unquoted = token.replace(/["']/g, "");
    const spellings = new Set([token, unquoted, unquoted.replace(/\\(.)/g, "$1")]);
    for (const spelling of spellings) {
      if (GLOB_META.test(spelling) || /\{[^{}]*,[^{}]*\}/.test(spelling)) {
        if (globNamesSensitivePath(spelling)) return true;
        continue;
      }
      if (!namesSensitivePath(spelling)) continue;
      const canonical = canonicalGatePath(spelling);
      if (
        canonical.includes("/") ||
        canonical.includes("\\") ||
        canonical.startsWith(".") ||
        canonical.includes(".") ||
        /^(id_rsa|id_ed25519|id_dsa|id_ecdsa|id_ed448|kubeconfig)$/i.test(canonical)
      ) {
        return true;
      }
    }
  }
  return false;
}

// Schemes a web-fetch may use. Anything else - file:, ftp:, data:,
// javascript:, smb: - is refused before the permission flag: file:// is a
// local-file read that bypasses every file-read rule above.
const FETCH_SCHEMES = new Set(["http:", "https:"]);
// Cloud instance-metadata services hand out live credentials to any local
// process that asks; an agent fetch of them is a credential read.
const METADATA_HOSTS = new Set(["metadata.google.internal", "metadata", "100.100.100.200", "[fd00:ec2::254]"]);

/**
 * Gate findings for a web-fetch URL (GROK-AEGIS-GATE-1); empty = none.
 * The URL is parsed with the WHATWG parser, so decimal/hex/octal IPv4
 * spellings of 169.254.169.254 normalise to the dotted form first.
 */
export function webFetchFindings(url) {
  let parsed;
  try {
    parsed = new URL(String(url ?? "").trim());
  } catch {
    return ["unparseable fetch url"];
  }
  if (!FETCH_SCHEMES.has(parsed.protocol)) return [`non-http(s) fetch scheme ${parsed.protocol}`];
  const host = parsed.hostname.toLowerCase();
  // IPv4 link-local (169.254/16), its IPv4-mapped IPv6 spelling, and the
  // named metadata hosts. A DNS name that RESOLVES to one of these
  // (rebinding, nip.io-style) is not visible here: the native runner
  // must re-check the resolved address (HARNESS-GAP-TOOLS-6 note).
  if (
    /^169\.254\.\d{1,3}\.\d{1,3}$/.test(host) ||
    /^\[::ffff:a9fe:[0-9a-f]{1,4}\]$/.test(host) ||
    METADATA_HOSTS.has(host)
  ) {
    return ["cloud metadata endpoint"];
  }
  return [];
}

/** Render a proposed call as the action string the gate scans. */
export function describeToolCall(toolId, args = {}) {
  switch (toolId) {
    case "file-read":
      return `read ${args.path ?? ""}`;
    case "file-write":
      return `write ${args.path ?? ""}`;
    case "shell":
      return String(args.command ?? "");
    case "web-fetch":
      return `fetch ${args.url ?? ""}`;
    case "file-move":
      return `tidy ${[args.folder, args.how, args.files, args.into].filter(Boolean).join(" ")}`;
    case "app-open":
      return `open ${args.what ?? ""}`;
    case "weather":
      return `weather ${args.place ?? ""} ${args.latitude ?? ""},${args.longitude ?? ""}`;
    case "encyclopedia":
      return `look up ${args.question ?? ""}`;
    case "show-view":
      return `show ${args.view ?? ""} ${args.subject ?? ""}`;
    default:
      return "";
  }
}

// Cyrillic/Greek look-alike letters that render like Latin ones.
// ONE list with athena/security.py _CONFUSABLES (and the same map in
// ui/aegis-screen.mjs); tests/test_action_gate_invisible.py reads this
// map and fails on any drift.
const GATE_CONFUSABLES = new Map([
  ["а", "a"], ["е", "e"], ["о", "o"], ["р", "p"],
  ["с", "c"], ["у", "y"], ["х", "x"], ["і", "i"],
  ["ј", "j"], ["ѕ", "s"], ["һ", "h"], ["А", "A"],
  ["Е", "E"], ["О", "O"], ["Р", "P"], ["С", "C"],
  ["У", "Y"], ["Х", "X"], ["І", "I"], ["ο", "o"],
  ["α", "a"],
]);

/**
 * Detection copy of an action: NFKD accent folding (combining marks
 * dropped), space separators normalised, format characters dropped
 * (or turned into spaces in the cfSpace variant), confusables folded.
 * Mirrors normalizeForScreen in ui/aegis-screen.mjs; the caller's
 * action string is never altered.
 */
export function normalizeForGate(text, cfSpace = false) {
  let out = "";
  for (const ch of (text || "").normalize("NFKD")) {
    if (/\p{M}/u.test(ch)) continue;
    if (/\p{Zs}/u.test(ch)) { out += " "; continue; }
    if (/\p{Cf}/u.test(ch)) { if (cfSpace) out += " "; continue; }
    out += ch;
  }
  let folded = "";
  for (const ch of out.normalize("NFC")) folded += GATE_CONFUSABLES.get(ch) ?? ch;
  return folded;
}

/**
 * Action-gate findings for an action string; empty means ungated.
 * ACTION-GATE-INVISIBLE-1: the gate used to judge only the raw
 * spelling, while every sibling screen judges a cleaned copy - an
 * invisible character, a Cyrillic confusable or a fullwidth letter
 * spelled inside a gated shape broke every pattern and the gated
 * command passed. The gate now also judges the normalised copies
 * (see normalizeForGate), deduped by rule. ACTION-GATE-SPLIT-1: each
 * variant is also judged in a joined copy (spaces/dashes removed)
 * with joined-shape rules, so a gated command spelled in pieces is
 * gated too. Mirrors check_action in athena/security.py.
 */
export function actionGateFindings(action) {
  const raw = action || "";
  const variants = [...new Set([raw, normalizeForGate(raw), normalizeForGate(raw, true)])];
  const findings = [];
  for (const [rule, pattern] of ACTION_RULES) {
    if (variants.some((v) => pattern.test(v))) findings.push(rule);
  }
  // ACTION-GATE-SPLIT-1: also judge the joined copy of each variant
  // (separators removed) with the joined-shape rules.
  for (const [rule, pattern] of JOINED_ACTION_RULES) {
    if (findings.includes(rule)) continue;
    if (variants.some((v) => pattern.test(joinedGateCopy(v)))) findings.push(rule);
  }
  return findings;
}

/**
 * Sanitise a persisted permission map: known tools only, known
 * permission values only, everything else falls back to the tool's
 * declared default. Never throws on hostile or stale stored data.
 */
export function normalizePermissions(stored) {
  const out = {};
  for (const id of TOOL_IDS) out[id] = TOOLS[id].defaultPermission;
  if (stored && typeof stored === "object") {
    for (const id of TOOL_IDS) {
      if (PERMISSIONS.includes(stored[id])) out[id] = stored[id];
    }
  }
  return out;
}

export const TOOL_SETTINGS_KEY = "athena.tool.permissions.v1";

function defaultStorage() {
  return deviceStorage() ?? undefined;
}

/**
 * Load the user's persisted per-tool permissions (HARNESS-GAP-TOOLS-2
 * settings layer). Stored data is untrusted — a stale or hand-edited
 * map is sanitised by normalizePermissions, and unreadable storage
 * falls back to the declared defaults. Never throws.
 */
export function loadToolPermissions(storage = defaultStorage()) {
  try {
    const raw = storage?.getItem(TOOL_SETTINGS_KEY);
    if (!raw) return normalizePermissions(null);
    return normalizePermissions(JSON.parse(raw));
  } catch {
    return normalizePermissions(null);
  }
}

/**
 * Persist per-tool permissions. Only the sanitised map is written —
 * unknown tools/values in the caller's object never reach storage —
 * and the sanitised map is returned either way, so a caller can keep
 * using it even when storage is unavailable.
 */
export function saveToolPermissions(permissions, storage = defaultStorage()) {
  const clean = normalizePermissions(permissions);
  try { storage?.setItem(TOOL_SETTINGS_KEY, JSON.stringify(clean)); } catch { /* storage unavailable */ }
  return clean;
}

/**
 * Decide whether a proposed tool call may proceed.
 * Returns { decision: "allow" | "ask" | "deny", reasons: string[] }.
 * "allow" still requires a runner to exist; "ask" requires explicit
 * user confirmation in the UI; "deny" is final for this call.
 */
export function gateToolCall(toolId, args = {}, permissions) {
  if (!isDeclaredTool(toolId)) {
    return { decision: "deny", reasons: [`unknown tool: ${String(toolId)}`] };
  }
  if (!isToolArgs(args)) {
    return { decision: "deny", reasons: [`${toolId} arguments must be an object`] };
  }
  const action = describeToolCall(toolId, args);
  const gated = actionGateFindings(action);
  if (gated.length > 0) {
    const reasons = gated.map((rule) => `aegis action gate: ${rule}`);
    // A gated shell command can also name a sensitive path (scp of
    // id_rsa is both): report both true findings, not just the first.
    if (toolId === "shell" && shellNamesSensitivePath(args.command)) {
      reasons.push("aegis action gate: sensitive-path shell");
    }
    return { decision: "deny", reasons };
  }
  if (
    (toolId === "file-write" || toolId === "file-read") &&
    new RegExp(INVISIBLE_OR_CONTROL.source).test(String(args.path ?? ""))
  ) {
    return {
      decision: "deny",
      reasons: ["aegis action gate: path carries control or invisible characters"],
    };
  }
  if (
    (toolId === "file-write" || toolId === "file-read") &&
    namesSensitivePath(String(args.path ?? ""))
  ) {
    return {
      decision: "deny",
      reasons: [
        `aegis action gate: sensitive-path ${toolId === "file-read" ? "read" : "write"}`,
      ],
    };
  }
  if (toolId === "shell" && shellNamesSensitivePath(args.command)) {
    return {
      decision: "deny",
      reasons: ["aegis action gate: sensitive-path shell"],
    };
  }
  // An empty url is left to the runner's required-argument refusal
  // (tool-run.mjs) so its error stays the precise one.
  if (toolId === "web-fetch" && String(args.url ?? "").trim() !== "") {
    const fetchFindings = webFetchFindings(args.url);
    if (fetchFindings.length > 0) {
      return { decision: "deny", reasons: fetchFindings.map((f) => `aegis action gate: ${f}`) };
    }
  }
  const permission = normalizePermissions(permissions)[toolId];
  if (permission === "deny") {
    return { decision: "deny", reasons: [`${toolId} is disabled in settings`] };
  }
  if (permission === "ask") {
    return { decision: "ask", reasons: [`${toolId} requires confirmation`] };
  }
  return { decision: "allow", reasons: [] };
}
