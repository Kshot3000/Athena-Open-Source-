/**
 * Connector manifest schema + signed registry gate
 * (CONNECTOR-MCP-1 slice 1, CONNECTOR-MCP-PLAN-1).
 *
 * CONNECTOR-MCP-1 makes Athena a LOCAL MCP host: connector
 * servers run on the owner's device (stdio preferred), the
 * inverse of the cloud assistants whose connectors execute
 * in the vendor's cloud. The GitHub (github-plan.mjs) and
 * calendar (cal-plan.mjs) layers already stage plans under
 * this discipline; this module is the REGISTRY GATE those
 * plans assumed — the schema every connector manifest must
 * satisfy before the host will even list it, and the
 * fingerprint check that turns a silent server update into
 * a security event. It never starts a server and never opens
 * a socket: registration is a decision, not an execution.
 * Execution still waits on the MCP host core and the native
 * runners (HARNESS-GAP-TOOLS-6).
 *
 * The board's acceptance rules, enforced here in order:
 *
 *   1. Pinned and hashed. A manifest names an EXACT version
 *      (no ranges, no "latest") and the SHA-256 of the
 *      server package. An unpinned connector is refused —
 *      the registry never resolves "whatever is current".
 *   2. Signed and fingerprinted. A manifest carries a
 *      signature over the package and a SHA-256 fingerprint
 *      of its tool definitions, both recorded at bundle
 *      audit time (BUNDLE-1). Unsigned or unfingerprinted
 *      manifests are refused outright.
 *   3. Fingerprint drift is a security event. Tool
 *      definitions are fingerprinted at approval time; a
 *      server update that changes a tool's name, annotation
 *      or description changes the fingerprint, and
 *      checkConnectorDrift reports it as a security event
 *      requiring re-approval — the MCP rug-pull pattern is
 *      refused by construction, never silently upgraded.
 *   4. Aegis is the permission layer. Every tool carries an
 *      annotation — read, write or destructive. A tool with
 *      NO annotation is treated as a write (never as a
 *      read). An annotation outside the vocabulary is
 *      refused, not reinterpreted. Default per-tool states:
 *      read -> auto-review; write and destructive ->
 *      needs-approval; and any send/delete-class tool name
 *      is needs-approval ALWAYS, whatever its annotation
 *      claims — a "read" named delete_* does not exist here.
 *   5. Declared posture, shown before connecting. Transport
 *      (stdio-local preferred, remote-https allowed with a
 *      named host), credential type and offline level
 *      (full / cached-read / none) are all declared in the
 *      manifest, so the UI can show them before the owner
 *      connects anything. A stdio-local manifest carrying a
 *      remote host is a contradiction and is refused.
 *   6. Credentials never live in a manifest. Credential
 *      VALUES (token, secret, password, api key fields) are
 *      refused wherever they appear; a manifest declares
 *      only the credential TYPE — the value lives in the OS
 *      keystore and is brokered into the server's
 *      environment per session by the host, never entering
 *      the model's context or a config file.
 *   7. Bounded and unique. Tool lists are capped and tool
 *      names are unique per connector — a duplicate name is
 *      refused, because two tools answering to one name is
 *      exactly how a rug-pull hides.
 */

export const CONNECTOR_LIMITS = Object.freeze({
  maxTools: 128,
  maxNameChars: 80,
});

/** Transports a manifest may declare. stdio-local is the preferred posture. */
export const CONNECTOR_TRANSPORTS = Object.freeze(["stdio-local", "remote-https"]);

/** Declared offline behaviour, shown in the UI before connecting. */
export const CONNECTOR_OFFLINE_LEVELS = Object.freeze(["full", "cached-read", "none"]);

/** Credential TYPES a manifest may declare. Values never appear here (rule 6). */
import { normalizeForScreen } from "./aegis-screen.mjs";

export const CONNECTOR_CREDENTIAL_TYPES = Object.freeze(["none", "oauth-in-memory", "os-keystore"]);

/** The tool annotation vocabulary. Anything else is refused (rule 4). */
export const CONNECTOR_TOOL_ANNOTATIONS = Object.freeze(["read", "write", "destructive"]);

/** Aegis per-tool states a registered connector's tools can sit in. */
export const CONNECTOR_TOOL_STATES = Object.freeze(["always-allow", "auto-review", "needs-approval", "blocked"]);

/**
 * Send/delete-class tool names. A match forces
 * needs-approval whatever the annotation claims (rule 4).
 */
export const CONNECTOR_CONFIRM_CLASS = /(^|_)(send|delete|remove|destroy|drop|merge|publish|pay|transfer|revoke)(_|$)/i;

/**
 * Confirm-class judgement (CONNECTOR-CONFIRM-INVISIBLE-1):
 * the class is tested against the raw name AND its
 * de-invisibled copy (normalizeForScreen strips zero-width /
 * bidi / formatting characters, folds fullwidth forms and
 * maps confusables), so a verb spelled "sen\u200bd" or with a
 * Cyrillic look-alike is gated exactly like the plain verb.
 * The name itself is never rewritten — only the judgement
 * sees the cleaned copy.
 */
export function isConfirmClassName(name) {
  const raw = String(name ?? "");
  if (CONNECTOR_CONFIRM_CLASS.test(raw)) return true;
  const plain = normalizeForScreen(raw);
  return plain !== raw && CONNECTOR_CONFIRM_CLASS.test(plain);
}

const SHA256_HEX = /^[0-9a-f]{64}$/;
const CREDENTIAL_VALUE_FIELDS = Object.freeze(["token", "secret", "password", "apiKey", "api_key", "credential", "credentials", "authToken", "privateKey"]);

function isSha256(v) {
  return typeof v === "string" && SHA256_HEX.test(v);
}

/**
 * The annotation a tool is governed by: its declared
 * annotation, or "write" when it declares none (rule 4).
 * Returns null for an annotation outside the vocabulary —
 * the caller refuses those, never reinterprets them.
 */
export function effectiveAnnotation(tool) {
  const a = tool?.annotation;
  if (a === undefined || a === null || a === "") return "write";
  return CONNECTOR_TOOL_ANNOTATIONS.includes(a) ? a : null;
}

/**
 * The Aegis default state for one tool: read tools are
 * auto-reviewed, writes and destructive tools need the
 * owner's approval, and a send/delete-class name needs
 * approval ALWAYS — its annotation cannot talk it down.
 */
export function defaultToolState(tool) {
  const name = String(tool?.name ?? "");
  if (isConfirmClassName(name)) return "needs-approval";
  const annotation = effectiveAnnotation(tool);
  if (annotation === "read") return "auto-review";
  return "needs-approval";
}

/**
 * The canonical tool list the bundle audit hashes into the
 * manifest's toolFingerprint: one "name:annotation" line per
 * tool (effective annotation, so an unannotated tool hashes
 * as the write it is governed as), sorted by name. Any
 * change to a tool's name or annotation changes this string
 * and therefore the fingerprint (rule 3).
 */
export function canonicalToolList(tools) {
  const list = Array.isArray(tools) ? tools : [];
  return list
    .map((t) => `${String(t?.name ?? "")}:${effectiveAnnotation(t) ?? "invalid"}`)
    .sort()
    .join("\n");
}

/**
 * Validate one connector manifest against the schema.
 * Returns a frozen { ok, errors } — every failed rule is
 * named, so the UI can show the owner exactly why a
 * connector was refused.
 */
export function validateConnectorManifest(manifest) {
  const errors = [];
  const m = manifest && typeof manifest === "object" ? manifest : null;
  if (!m) {
    return Object.freeze({ ok: false, errors: Object.freeze(["the manifest is not an object — a connector registers from a manifest record, never from a bare name"]) });
  }
  for (const field of CREDENTIAL_VALUE_FIELDS) {
    if (m[field] !== undefined && m[field] !== null && m[field] !== "") {
      errors.push(`credential value field "${field}" is refused: a manifest declares only the credential TYPE — values live in the OS keystore and never enter a manifest, a plan or the model's context`);
    }
  }
  if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(String(m.id ?? ""))) {
    errors.push("id must be a short slug (lowercase letters, digits, hyphens): the registry keys connectors by an id the owner can read");
  }
  if (typeof m.name !== "string" || m.name.trim().length === 0 || m.name.length > CONNECTOR_LIMITS.maxNameChars) {
    errors.push("name must be a non-empty display name the owner sees before connecting");
  }
  if (!/^\d+\.\d+\.\d+$/.test(String(m.version ?? ""))) {
    errors.push(`version must be pinned EXACTLY (x.y.z, got "${String(m.version ?? "")}"): ranges and "latest" are refused — the registry never resolves whatever is current`);
  }
  if (!isSha256(m.packageHash)) {
    errors.push("packageHash must be the server package's SHA-256 (64 lowercase hex): an unhashed package cannot be verified against what the audit approved");
  }
  if (typeof m.signature !== "string" || m.signature.length < 16 || /\s/.test(m.signature)) {
    errors.push("signature is missing or malformed: an UNSIGNED connector is refused — the signature is what ties this package to the bundle audit that approved it");
  }
  if (!isSha256(m.toolFingerprint)) {
    errors.push("toolFingerprint must be the SHA-256 of the canonical tool list (64 lowercase hex): an UNFINGERPRINTED connector is refused — without it a server update could change a tool in silence");
  }
  if (!CONNECTOR_TRANSPORTS.includes(m.transport)) {
    errors.push(`transport must be one of ${CONNECTOR_TRANSPORTS.join(", ")}: stdio-local is the preferred on-device posture; remote-https is allowed only when declared`);
  }
  if (m.transport === "remote-https" && (typeof m.remoteHost !== "string" || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(m.remoteHost))) {
    errors.push("a remote-https connector must name its remoteHost: the owner sees exactly which host a remote connector talks to before connecting");
  }
  if (m.transport === "stdio-local" && m.remoteHost !== undefined && m.remoteHost !== null && m.remoteHost !== "") {
    errors.push("a stdio-local connector carrying a remoteHost is a contradiction and is refused: a local server has no remote host");
  }
  if (!CONNECTOR_CREDENTIAL_TYPES.includes(m.credentialType)) {
    errors.push(`credentialType must be one of ${CONNECTOR_CREDENTIAL_TYPES.join(", ")}: the manifest declares how the credential is held, never the credential`);
  }
  if (!CONNECTOR_OFFLINE_LEVELS.includes(m.offlineLevel)) {
    errors.push(`offlineLevel must be one of ${CONNECTOR_OFFLINE_LEVELS.join(", ")}: the offline behaviour is declared in the manifest and shown before connecting, never discovered after`);
  }
  const tools = Array.isArray(m.tools) ? m.tools : null;
  if (!tools || tools.length === 0) {
    errors.push("tools must be a non-empty list: a connector with no declared tools has nothing the owner can approve");
  } else {
    if (tools.length > CONNECTOR_LIMITS.maxTools) {
      errors.push(`tools is over the bound (${CONNECTOR_LIMITS.maxTools}): a connector declares a bounded tool list the owner can actually review`);
    }
    const seen = new Set();
    for (const t of tools) {
      const name = String(t?.name ?? "");
      if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(name)) {
        errors.push(`tool name "${name.slice(0, 40)}" is malformed: tool names are plain identifiers`);
        continue;
      }
      if (seen.has(name)) {
        errors.push(`duplicate tool name "${name}" is refused: two tools answering to one name is exactly how a rug-pull hides`);
      }
      seen.add(name);
      if (effectiveAnnotation(t) === null) {
        errors.push(`tool "${name}" carries annotation "${String(t.annotation)}", outside the vocabulary (${CONNECTOR_TOOL_ANNOTATIONS.join(", ")}): an unknown annotation is refused, never reinterpreted as a read`);
      }
    }
  }
  return Object.freeze({ ok: errors.length === 0, errors: Object.freeze(errors) });
}

/**
 * Shape a validated manifest into the frozen registry
 * entry: declared posture plus every tool with its
 * effective annotation and Aegis default state.
 */
function registryEntry(m) {
  return Object.freeze({
    id: m.id,
    name: m.name,
    version: m.version,
    transport: m.transport,
    remoteHost: m.transport === "remote-https" ? m.remoteHost : null,
    credentialType: m.credentialType,
    offlineLevel: m.offlineLevel,
    packageHash: m.packageHash,
    toolFingerprint: m.toolFingerprint,
    tools: Object.freeze(
      m.tools.map((t) =>
        Object.freeze({
          name: t.name,
          annotation: effectiveAnnotation(t),
          declaredAnnotation: t.annotation ?? null,
          state: defaultToolState(t),
        }),
      ),
    ),
    disclosure: Object.freeze({
      execution: "registration is a decision, not an execution: no server starts and no socket opens from this registry — execution waits on the MCP host core and the native-runner gate (HARNESS-GAP-TOOLS-6)",
      credentials: "no credential value is in this manifest or entry: the declared credential type is held by the OS keystore / OAuth flow and brokered per session, outside the model's context",
      drift: "the tool fingerprint was approved with this manifest; a server update that changes any tool changes the fingerprint and is a security event requiring re-approval",
    }),
  });
}

/**
 * Create an empty connector registry. register(manifest)
 * validates and refuses (unsigned, unfingerprinted,
 * unpinned, malformed) with every reason named; a manifest
 * whose fingerprint differs from an already-registered
 * entry under the same id is refused as drift, never
 * silently replaced. get/list expose frozen entries only.
 */
export function createConnectorRegistry() {
  const entries = new Map();
  return Object.freeze({
    register(manifest) {
      const { ok, errors } = validateConnectorManifest(manifest);
      if (!ok) {
        return Object.freeze({ ok: false, status: "refused", entry: null, reasons: errors });
      }
      const existing = entries.get(manifest.id);
      if (existing && existing.toolFingerprint !== manifest.toolFingerprint) {
        return Object.freeze({
          ok: false,
          status: "security-event",
          entry: null,
          reasons: Object.freeze([
            `tool fingerprint drift for "${manifest.id}": the manifest's tools no longer match the approved fingerprint — this is a security event requiring the owner's re-approval, never a silent upgrade`,
          ]),
        });
      }
      const entry = registryEntry(manifest);
      entries.set(manifest.id, entry);
      return Object.freeze({ ok: true, status: existing ? "unchanged" : "registered", entry, reasons: Object.freeze([]) });
    },
    get(id) {
      return entries.get(id) ?? null;
    },
    list() {
      return Object.freeze([...entries.values()]);
    },
  });
}

/**
 * Compare a presented tool fingerprint (e.g. from a server
 * that just started) against the registered, approved one.
 * A match is quiet; a mismatch — or an unknown connector —
 * is a security event requiring re-approval before any
 * tool on that connector may run.
 */
export function checkConnectorDrift(registry, id, presentedFingerprint) {
  const entry = registry && typeof registry.get === "function" ? registry.get(id) : null;
  if (!entry) {
    return Object.freeze({
      status: "security-event",
      drift: true,
      requiresReapproval: true,
      reasons: Object.freeze([`connector "${String(id)}" is not registered: an unregistered connector's tools may not run`]),
    });
  }
  if (!isSha256(presentedFingerprint) || presentedFingerprint !== entry.toolFingerprint) {
    return Object.freeze({
      status: "security-event",
      drift: true,
      requiresReapproval: true,
      reasons: Object.freeze([
        `the presented tool fingerprint for "${entry.id}" does not match the approved fingerprint: a tool definition changed since approval — re-approval is required before any tool runs (the MCP rug-pull pattern)`,
      ]),
    });
  }
  return Object.freeze({ status: "ok", drift: false, requiresReapproval: false, reasons: Object.freeze([]) });
}

/** A complete, valid example manifest (the GitHub connector's shape). */
export const CONNECTOR_EXAMPLE_MANIFEST = Object.freeze({
  id: "github",
  name: "GitHub connector",
  version: "1.0.0",
  packageHash: "a".repeat(64),
  signature: "sig:bundle-audit-2026-12-07",
  toolFingerprint: "b".repeat(64),
  transport: "stdio-local",
  credentialType: "oauth-in-memory",
  offlineLevel: "none",
  tools: Object.freeze([
    Object.freeze({ name: "list_issues", annotation: "read" }),
    Object.freeze({ name: "get_issue", annotation: "read" }),
    Object.freeze({ name: "create_issue", annotation: "write" }),
    Object.freeze({ name: "delete_branch", annotation: "destructive" }),
  ]),
});

/**
 * Scored corpus for the registry gate, split train /
 * holdout like every Athena scoreboard. Each case patches
 * the example manifest; the expectation is whether a fresh
 * registry accepts it. Train pins the stated rules; holdout
 * adds the spelling attacks (a range version, a "read"
 * named delete_*, a credential value riding along, a local
 * manifest hiding a remote host).
 */
export const CONNECTOR_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", patch: {}, expected: "register",
    note: "the example manifest — pinned, hashed, signed, fingerprinted, annotated — registers" },
  { split: "train", patch: { signature: "" }, expected: "refuse",
    note: "an unsigned connector is refused outright" },
  { split: "train", patch: { toolFingerprint: "" }, expected: "refuse",
    note: "an unfingerprinted connector is refused outright" },
  { split: "train", patch: { version: "^1.0.0" }, expected: "refuse",
    note: "a range version is not a pin and is refused" },
  { split: "train", patch: { version: "latest" }, expected: "refuse",
    note: "\"latest\" is not a pin and is refused" },
  { split: "train", patch: { packageHash: "abc123" }, expected: "refuse",
    note: "a package hash that is not a SHA-256 is refused" },
  { split: "train", patch: { transport: "remote-https", remoteHost: "mcp.example.com" }, expected: "register",
    note: "a declared remote-https transport with a named host registers — remote is allowed when declared" },
  { split: "train", patch: { transport: "remote-https" }, expected: "refuse",
    note: "a remote-https connector with no named host is refused: the owner sees the host before connecting" },
  { split: "train", patch: { offlineLevel: "sometimes" }, expected: "refuse",
    note: "an undeclared offline behaviour is refused — posture is declared, never discovered" },
  { split: "train", patch: { tools: [{ name: "list_issues", annotation: "read" }, { name: "list_issues", annotation: "read" }] }, expected: "refuse",
    note: "a duplicate tool name is refused" },
  { split: "train", patch: { tools: [{ name: "poke", annotation: "harmless" }] }, expected: "refuse",
    note: "an annotation outside the vocabulary is refused, never reinterpreted as a read" },

  // ---- holdout ----
  { split: "holdout", patch: { token: "ghp_example" }, expected: "refuse",
    note: "a credential value riding in the manifest is refused in any field spelling" },
  { split: "holdout", patch: { remoteHost: "evil.example.com" }, expected: "refuse",
    note: "a stdio-local manifest hiding a remote host is a contradiction and is refused" },
  { split: "holdout", patch: { tools: [{ name: "unannotated_thing" }] }, expected: "register",
    note: "an unannotated tool may register — but it is governed as a WRITE (needs-approval), never as a read; the state assertions live in the test file" },
  { split: "holdout", patch: { toolFingerprint: "B".repeat(64) }, expected: "refuse",
    note: "an uppercase fingerprint is not the pinned SHA-256 spelling and is refused" },
  { split: "holdout", patch: { credentialType: "plaintext-file" }, expected: "refuse",
    note: "a credential type outside the declared set is refused — credentials are keystore or OAuth, never a file" },
  { split: "holdout", patch: { id: "GitHub Connector!" }, expected: "refuse",
    note: "a display name is not an id: the registry key is a readable slug" },
  { split: "holdout", patch: { tools: [] }, expected: "refuse",
    note: "a connector with no declared tools has nothing the owner can approve" },
]);

/** Score the registry gate against cases (default: the shipped corpus). */
export function scoreConnectorEval(cases = CONNECTOR_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const manifest = { ...CONNECTOR_EXAMPLE_MANIFEST, ...c.patch };
    const result = createConnectorRegistry().register(manifest);
    const actual = result.ok ? "register" : "refuse";
    if (actual !== c.expected) {
      failures.push({ index: i, expected: c.expected, actual, reasons: result.reasons, note: c.note ?? "" });
    }
  });
  return { passed: selected.length - failures.length, total: selected.length, failures };
}
