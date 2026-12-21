/**
 * Device-sync plan layer (ADDON-SYNC-1 slice 1,
 * ADDON-SYNC-PLAN-1).
 *
 * The sync candidates in docs/OPEN_SOURCE_ADDONS.md are
 * Syncthing (MPL-2.0, P2P sync) and LocalSend (Apache-2.0,
 * local transfer) as optional companions for the phone<->PC
 * story, with Headscale + WireGuard as the owner-operated
 * mesh transport underneath. This module is the DECISION +
 * STAGING layer for the Syncthing side of that evaluation,
 * in the same discipline as net-status.mjs: it decides,
 * stages fixed read-only requests, and shapes results — it
 * never opens a socket, never runs a sync, and NEVER changes
 * sync configuration. Athena does not bundle or operate the
 * sync engine; she detects, reports, and hands off. Execution
 * waits on the native runners boarded as HARNESS-GAP-TOOLS-6;
 * until a runner is wired, a plan is a proposal the UI
 * renders, never a side effect. The staged request paths are
 * the templates a runner maps onto the owner's local
 * Syncthing API; that mapping is verified on the rig before
 * any recommendation ships, and the license/redistribution
 * review in the add-on doc's adoption gates is still owed —
 * nothing here recommends Syncthing, it only reads it.
 * LocalSend and the Headscale/WireGuard mesh have no read
 * API for Athena here at all: they stay owner-operated
 * hand-offs, named in the disclosure, never configured.
 *
 * The board's acceptance rules, enforced here in order:
 *
 *   1. Read-only operations, allowlisted. The only operations
 *      are "status" and "folders", each staged as one fixed
 *      GET against a fixed path. EVERYTHING else is refused —
 *      in particular every configuration-changing operation
 *      (add or remove a folder or a device, share a folder,
 *      pause or resume sync, override remote changes, trigger
 *      a scan): Syncthing syncs, the owner configures, and a
 *      config change is the owner's own action in Syncthing's
 *      own UI, never a plan Athena stages.
 *   2. Loopback endpoint only. Syncthing runs on the owner's
 *      own machine, so the only endpoint a plan may name is a
 *      loopback one the owner configured (or the local
 *      default). A remote host is refused: Athena does not
 *      read — or appear to read — a sync engine on a machine
 *      the owner did not point her at.
 *   3. The endpoint contributes scheme + host + port + base
 *      path only. Embedded credentials are refused (the
 *      Syncthing API key never travels through a plan — a
 *      runner supplies the owner's key outside the plan), and
 *      a query string or fragment is refused: the plan builds
 *      the whole request.
 *   4. No caller-supplied request parts. A params bag, custom
 *      headers, a body, or a method override is refused — the
 *      staged request is exactly the fixed template, so there
 *      is no spelling by which a read becomes a write.
 *   5. A failed probe is NEVER "in sync". shapeSyncStatus
 *      maps an unreadable/missing probe to status "error"
 *      with every field null — sync health is never assumed.
 *      A reported field shapes as itself; an unreported one
 *      shapes as null, never as a healthy guess.
 *   6. Folder reports surface id + label only — never paths.
 *      A folder's path is the owner's filesystem layout and
 *      never leaves this layer. A folder whose id, label, or
 *      path names a credential store or an Aegis-denied
 *      container (ssh/gnupg/aws/keystore/wallet/vault/
 *      credential/password/secret markers) is flagged
 *      excluded: sync scope must exclude credential stores,
 *      so an excluded folder is reported as excluded —
 *      counted and disclosed, its contents never described.
 *   7. An unreadable folders report is an error, never "no
 *      folders". Only a well-formed report with an empty list
 *      may shape as zero folders.
 */

export const SYNC_LIMITS = Object.freeze({
  maxFolders: 50,
  maxFolderTextChars: 80,
  maxVersionChars: 40,
});

/** Read operations this layer may stage. There are no others. */
export const SYNC_OPERATIONS = Object.freeze({
  status: Object.freeze({ method: "GET", path: "/rest/system/status" }),
  folders: Object.freeze({ method: "GET", path: "/rest/config/folders" }),
});

export const SYNC_DEFAULT_OPERATION = "status";

/**
 * The local Syncthing API base used when the owner configured
 * none: the sync engine's own machine, loopback only. A plan
 * may name a different LOOPBACK base the owner configured;
 * never a remote one.
 */
export const SYNC_DEFAULT_ENDPOINT = "http://127.0.0.1:8384";

/**
 * Markers that make a folder out of sync scope: credential
 * stores and Aegis-denied containers never sync through an
 * Athena-surfaced plan, whatever the folder is called.
 */
export const SYNC_EXCLUDED_MARKERS = Object.freeze([
  ".ssh",
  ".gnupg",
  ".aws",
  "credential",
  "password",
  "keystore",
  "wallet",
  "vault",
  "secret",
]);

export const SYNC_LICENSE_NOTE =
  "Syncthing (MPL-2.0), LocalSend (Apache-2.0) and the Headscale/WireGuard mesh are the owner's own installs under their own licenses — Athena bundles none of them, and the add-on license/redistribution review is still owed before any recommendation ships";

function refusal(reasons) {
  return Object.freeze({
    ok: false,
    status: "refused",
    decision: "deny",
    request: null,
    operation: null,
    endpoint: null,
    reasons: Object.freeze(reasons),
  });
}

function isLoopbackHost(hostname) {
  const h = String(hostname ?? "").toLowerCase();
  return (
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h === "127.0.0.1" ||
    h === "::1" ||
    h === "[::1]"
  );
}

/**
 * Plan one read-only Syncthing read: { operation?, endpoint? }.
 * Returns a frozen plan: a refusal { ok:false, decision:"deny",
 * reasons }, or a staged plan { ok:true, decision:"allow",
 * request:{ method, url }, operation, endpoint, disclosure,
 * reasons } where request is the COMPLETE fixed request a
 * native runner may issue verbatim — nothing may be appended
 * to it, and it is a GET that changes nothing on the machine.
 */
export function planSyncRead(request = {}) {
  const operation = String(request.operation ?? SYNC_DEFAULT_OPERATION).toLowerCase();
  if (!Object.hasOwn(SYNC_OPERATIONS, operation)) {
    return refusal([
      `operation not allowed (${Object.keys(SYNC_OPERATIONS).join(", ")}): ${String(request.operation ?? "")} — this layer only reads status and folders; it never changes sync configuration (adding/removing a folder or device, sharing, pausing/resuming, overriding or scanning is the owner's own action in Syncthing's UI)`,
    ]);
  }
  if (request.method !== undefined && request.method !== null && String(request.method).toUpperCase() !== "GET") {
    return refusal(["a method override is refused: reads are GET, exactly as staged — there is no spelling by which a read becomes a write"]);
  }
  for (const field of ["params", "headers", "body"]) {
    if (request[field] !== undefined && request[field] !== null && request[field] !== "") {
      return refusal([
        `caller-supplied ${field} are refused: the staged request is the fixed template only (the owner's Syncthing API key is supplied by the runner outside the plan — it never travels through one)`,
      ]);
    }
  }

  const endpointRaw = String(request.endpoint ?? SYNC_DEFAULT_ENDPOINT).trim();
  let endpoint;
  try {
    endpoint = new URL(endpointRaw);
  } catch {
    return refusal([`the endpoint is not a URL: ${endpointRaw}`]);
  }
  if (endpoint.protocol !== "http:" && endpoint.protocol !== "https:") {
    return refusal(["the endpoint must be http or https — the local Syncthing API speaks nothing else here"]);
  }
  if (endpoint.username || endpoint.password) {
    return refusal(["the endpoint carries credentials: credentials never travel through a plan"]);
  }
  if (endpoint.search || endpoint.hash) {
    return refusal(["the endpoint carries a query string or fragment: the plan builds the whole request — the endpoint contributes scheme, host, port and base path only"]);
  }
  if (!isLoopbackHost(endpoint.hostname)) {
    return refusal([
      "the endpoint is not loopback: Syncthing runs on the owner's own machine — Athena reads a sync engine only on the machine the owner pointed her at, never a remote host",
    ]);
  }

  const template = SYNC_OPERATIONS[operation];
  const base = endpoint.href.replace(/\/+$/, "");
  return Object.freeze({
    ok: true,
    status: "ready",
    decision: "allow",
    readOnly: true,
    operation,
    endpoint: base,
    request: Object.freeze({ method: template.method, url: `${base}${template.path}` }),
    disclosure: Object.freeze({
      changes: "none — this read changes no sync configuration; Syncthing syncs, the owner configures",
      dataFlow: "the request stays on this machine (loopback); nothing is sent to a third party, and no file content is read — status and folder names only",
      scope: "credential stores and Aegis-denied containers are out of sync scope and are flagged excluded, never described",
      handoffs: "LocalSend transfers and the Headscale/WireGuard mesh are owner-operated hand-offs — Athena configures neither",
      license: SYNC_LICENSE_NOTE,
      efficacy: "not independently evaluated — a status report is what Syncthing reports, not a sync guarantee",
    }),
    reasons: Object.freeze([]),
  });
}

/**
 * Normalize a Syncthing status probe result. Every field the
 * probe did not report shapes as null — sync health is never
 * assumed. A missing/unparseable probe is an error shape with
 * all-null fields, never a healthy guess.
 */
export function shapeSyncStatus(raw) {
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
  const version =
    src && typeof src.version === "string" && src.version.length > 0
      ? src.version.slice(0, SYNC_LIMITS.maxVersionChars)
      : null;
  return Object.freeze({
    status: src ? "ok" : "error",
    running: bool(src?.running),
    uptimeSeconds:
      src && typeof src.uptime === "number" && Number.isFinite(src.uptime) && src.uptime >= 0
        ? Math.floor(src.uptime)
        : null,
    version,
    sync: "not asserted — status only, never a sync guarantee",
    reasons: Object.freeze(
      src ? [] : ["the Syncthing status probe produced no readable result — sync status is unknown, not in sync"],
    ),
  });
}

function folderExcluded(folder) {
  const haystack = [folder?.id, folder?.label, folder?.path]
    .map((v) => String(v ?? "").toLowerCase())
    .join(" ");
  return SYNC_EXCLUDED_MARKERS.some((marker) => haystack.includes(marker));
}

/**
 * Shape a Syncthing folders report for the companion surface.
 * Only id + label are surfaced (capped) — a folder's path is
 * the owner's filesystem layout and never leaves this layer.
 * Credential-store / Aegis-denied folders are flagged
 * excluded and counted; they are reported as excluded, never
 * described. An unreadable report is an error shape — never
 * "no folders".
 */
export function shapeSyncFolders(raw) {
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }
  const list = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object" && Array.isArray(parsed.folders)
      ? parsed.folders
      : null;
  if (!list) {
    return Object.freeze({
      status: "error",
      folders: Object.freeze([]),
      excludedCount: null,
      truncated: false,
      reasons: Object.freeze(["the Syncthing folders report was not readable — that is an error, never 'no folders'"]),
    });
  }
  const cap = (v) => String(v ?? "").slice(0, SYNC_LIMITS.maxFolderTextChars);
  const wellFormed = list.filter((f) => f && typeof f === "object");
  const folders = Object.freeze(
    wellFormed.slice(0, SYNC_LIMITS.maxFolders).map((f) => {
      const excluded = folderExcluded(f);
      return Object.freeze({
        id: cap(f.id),
        label: cap(f.label),
        excluded,
        scope: excluded
          ? "excluded — credential store or Aegis-denied container: out of sync scope, contents never described"
          : "in scope as Syncthing reports it",
      });
    }),
  );
  return Object.freeze({
    status: "ok",
    folders,
    excludedCount: wellFormed.filter((f) => folderExcluded(f)).length,
    truncated: wellFormed.length > SYNC_LIMITS.maxFolders,
    reasons: Object.freeze([]),
  });
}

/**
 * Scored corpus for the sync plan layer, split train / holdout
 * like every Athena scoreboard. Train pins the rules the module
 * was built to; holdout adds the spelling attacks (a config
 * operation in different words, a method override, credentials
 * in the endpoint, an IPv6 loopback).
 */
export const SYNC_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", expected: "allow",
    note: "the default read is the status operation against the local default endpoint" },
  { split: "train", operation: "folders", expected: "allow",
    note: "the folders read is on the allowlist" },
  { split: "train", operation: "add-folder", expected: "deny",
    note: "adding a folder changes sync configuration — refused; the owner configures in Syncthing's own UI" },
  { split: "train", operation: "add-device", expected: "deny",
    note: "adding a device is a configuration change, not a read" },
  { split: "train", operation: "pause", expected: "deny",
    note: "pausing sync is a configuration change, not a read" },
  { split: "train", endpoint: "http://192.168.1.20:8384", expected: "deny",
    note: "a LAN endpoint is not loopback — Athena reads the sync engine on the owner's own machine only" },
  { split: "train", endpoint: "https://syncthing.example.com", expected: "deny",
    note: "a remote endpoint is refused outright" },
  { split: "train", operation: "status", params: "folder=docs", expected: "deny",
    note: "a caller-supplied params bag is refused — the staged request is the fixed template only" },
  { split: "train", operation: "status", method: "POST", expected: "deny",
    note: "a method override is refused: there is no spelling by which a read becomes a write" },

  // ---- holdout ----
  { split: "holdout", endpoint: "http://localhost:8384", operation: "folders", expected: "allow",
    note: "localhost is the owner's own machine too" },
  { split: "holdout", endpoint: "http://[::1]:8384", expected: "allow",
    note: "an IPv6 loopback endpoint is the owner's own machine too" },
  { split: "holdout", endpoint: "http://127.0.0.1:8384/syncthing", operation: "status", expected: "allow",
    note: "a loopback base path is allowed — the fixed request path is built under it" },
  { split: "holdout", operation: "STATUS", expected: "allow",
    note: "operation spelling is case-insensitive for the allowlisted reads" },
  { split: "holdout", operation: "Add-Folder", expected: "deny",
    note: "case does not smuggle a configuration operation past the allowlist" },
  { split: "holdout", operation: "override", expected: "deny",
    note: "overriding remote changes is a write, whatever it calls itself" },
  { split: "holdout", endpoint: "http://owner:secret@127.0.0.1:8384", expected: "deny",
    note: "credentials embedded in the endpoint are refused — credentials never travel through a plan" },
  { split: "holdout", endpoint: "http://127.0.0.1:8384?folder=docs", expected: "deny",
    note: "a query string on the endpoint is refused: the plan builds the whole request" },
  { split: "holdout", operation: "folders", headers: { "X-API-Key": "abc" }, expected: "deny",
    note: "caller-supplied headers are refused — the API key is supplied by the runner outside the plan, never through one" },
  { split: "holdout", endpoint: "ftp://127.0.0.1:8384", expected: "deny",
    note: "a non-http scheme is refused even on loopback" },
]);

/** Score planSyncRead against cases (default: the shipped corpus). */
export function scoreSyncEval(cases = SYNC_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planSyncRead({
      operation: c.operation,
      endpoint: c.endpoint,
      method: c.method,
      params: c.params,
      headers: c.headers,
      body: c.body,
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
