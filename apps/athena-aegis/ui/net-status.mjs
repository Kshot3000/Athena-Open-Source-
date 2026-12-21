/**
 * Aegis network plan layer (ADDON-AEGIS-NET-1 slice 1,
 * ADDON-AEGIS-NET-PLAN-1).
 *
 * The network candidate in docs/OPEN_SOURCE_ADDONS.md is
 * Portmaster (application firewall: it blocks trackers and
 * telemetry per app) as an Aegis security companion next to
 * ClamAV/YARA-X (ADDON-AEGIS-AV-1). This module is the
 * DECISION + STAGING layer for that evaluation, in the same
 * discipline as av-scan.mjs and pdf-tools.mjs: it decides,
 * stages fixed read-only requests, and shapes results — it
 * never opens a socket, never runs a firewall, and NEVER
 * changes firewall policy. Execution waits on the native
 * runners boarded as HARNESS-GAP-TOOLS-6; until a runner is
 * wired, a plan is a proposal the UI renders, never a side
 * effect. The staged request paths are the templates a runner
 * maps onto the owner's local Portmaster API; that mapping is
 * verified on the rig before any recommendation ships, and
 * the license/redistribution review in the add-on doc's
 * adoption gates is still owed — nothing here recommends
 * Portmaster, it only reads it.
 *
 * The board's acceptance rules, enforced here in order:
 *
 *   1. Read-only operations, allowlisted. The only operation
 *      is "status", staged as one fixed GET against a fixed
 *      path that EXISTS in Portmaster's real API. EVERYTHING
 *      else is refused — in particular every policy-changing
 *      operation (allow or block an app or a connection, set
 *      a profile, change a rule, update settings): Portmaster
 *      FLAGS, the owner decides, and a policy change is the
 *      owner's own action in Portmaster's own UI, never a
 *      plan Athena stages. REAL-API GROUNDING (Hermes,
 *      HERMES-CARGO-RUNNERS-1 step 9, 2026-12-08): the first
 *      staging named /api/v1/status and /api/v1/alerts, which
 *      Hermes checked endpoint-by-endpoint against the
 *      official Portmaster source (release v2.2.9 and
 *      development HEAD f6d4471) — neither path is registered
 *      anywhere, so both staged GETs would be route-not-found
 *      on any real install. The status read is therefore
 *      staged against the API's real liveness surface,
 *      GET /api/v1/ping (text "Pong"). A richer status surface
 *      (debug/info) exists but returns a text/plain dump whose
 *      exact shape is unobserved, so it is NOT staged until
 *      the rig captures it — a template is staged only
 *      against a response shape that has been observed.
 *   2. Loopback endpoint only. Portmaster runs on the owner's
 *      own machine, so the only endpoint a plan may name is a
 *      loopback one the owner configured (or the local
 *      default). A remote host is refused: Athena does not
 *      read — or appear to read — a firewall on a machine the
 *      owner did not point her at, and nothing here phones
 *      anywhere else either.
 *   3. The endpoint contributes scheme + host + port + base
 *      path only. Embedded credentials are refused (credentials
 *      never travel through a plan), and a query string or
 *      fragment is refused: the plan builds the whole request.
 *   4. No caller-supplied request parts. A params bag, custom
 *      headers, a body, or a method override is refused — the
 *      staged request is exactly the fixed template, so there
 *      is no spelling by which a read becomes a write.
 *   5. A failed probe is NEVER "protected". shapeNetStatus
 *      maps an unreadable/missing probe to status "error" with
 *      every field null — protection is never assumed on. A
 *      reported field shapes as itself; an unreported one
 *      shapes as null, never as a healthy guess.
 *   6. There is NO alerts operation, because the real API
 *      offers none. Hermes' step-9 source check found no
 *      read-only GET alerts endpoint of any name in
 *      Portmaster's current API; the closest surface
 *      (broadcast notifications) is Admin-scoped and
 *      POST-heavy, which a read-only, credential-free plan
 *      layer may not stage. An "alerts" request is therefore
 *      refused like any other unstaged operation, with the
 *      reason stated — Athena does not stage a read she
 *      cannot name a real endpoint for, and never shapes an
 *      alerts report from a surface that does not exist.
 */

export const NET_LIMITS = Object.freeze({
  maxVersionChars: 40,
});

/**
 * Read operations this layer may stage. There are no others.
 * The path is Portmaster's real liveness endpoint, verified
 * against the official source by Hermes (step 9, 2026-12-08):
 * GET /api/v1/ping answers the text "Pong".
 */
export const NET_OPERATIONS = Object.freeze({
  status: Object.freeze({ method: "GET", path: "/api/v1/ping" }),
});

export const NET_DEFAULT_OPERATION = "status";

/**
 * The local Portmaster API base used when the owner configured
 * none: the firewall's own machine, loopback only. A plan may
 * name a different LOOPBACK base the owner configured; never a
 * remote one.
 */
export const NET_DEFAULT_ENDPOINT = "http://127.0.0.1:817";

export const NET_LICENSE_NOTE =
  "Portmaster is the owner's own install under its own license (GPL-3.0, per the official repo's root LICENSE, observed by Hermes 2026-12-08) — Athena bundles none of it, and the add-on license/redistribution review is still owed before any recommendation ships";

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
 * Plan one read-only Portmaster read: { operation?, endpoint? }.
 * Returns a frozen plan: a refusal { ok:false, decision:"deny",
 * reasons }, or a staged plan { ok:true, decision:"allow",
 * request:{ method, url }, operation, endpoint, disclosure,
 * reasons } where request is the COMPLETE fixed request a
 * native runner may issue verbatim — nothing may be appended
 * to it, and it is a GET that changes nothing on the machine.
 */
export function planNetRead(request = {}) {
  const operation = String(request.operation ?? NET_DEFAULT_OPERATION).toLowerCase();
  if (!Object.hasOwn(NET_OPERATIONS, operation)) {
    return refusal([
      `operation not allowed (${Object.keys(NET_OPERATIONS).join(", ")}): ${String(request.operation ?? "")} — this layer only reads status; it never changes firewall policy (allowing/blocking an app or connection, setting a profile or a rule is the owner's own action in Portmaster's UI), and it stages no alerts read because Portmaster's current API registers no read-only alerts endpoint`,
    ]);
  }
  if (request.method !== undefined && request.method !== null && String(request.method).toUpperCase() !== "GET") {
    return refusal(["a method override is refused: reads are GET, exactly as staged — there is no spelling by which a read becomes a write"]);
  }
  for (const field of ["params", "headers", "body"]) {
    if (request[field] !== undefined && request[field] !== null && request[field] !== "") {
      return refusal([
        `caller-supplied ${field} are refused: the staged request is the fixed template only`,
      ]);
    }
  }

  const endpointRaw = String(request.endpoint ?? NET_DEFAULT_ENDPOINT).trim();
  let endpoint;
  try {
    endpoint = new URL(endpointRaw);
  } catch {
    return refusal([`the endpoint is not a URL: ${endpointRaw}`]);
  }
  if (endpoint.protocol !== "http:" && endpoint.protocol !== "https:") {
    return refusal(["the endpoint must be http or https — the local Portmaster API speaks nothing else here"]);
  }
  if (endpoint.username || endpoint.password) {
    return refusal(["the endpoint carries credentials: credentials never travel through a plan"]);
  }
  if (endpoint.search || endpoint.hash) {
    return refusal(["the endpoint carries a query string or fragment: the plan builds the whole request — the endpoint contributes scheme, host, port and base path only"]);
  }
  if (!isLoopbackHost(endpoint.hostname)) {
    return refusal([
      "the endpoint is not loopback: Portmaster runs on the owner's own machine — Athena reads a firewall only on the machine the owner pointed her at, never a remote host",
    ]);
  }

  const template = NET_OPERATIONS[operation];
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
      changes: "none — this read changes no firewall policy; Portmaster flags, the owner decides",
      dataFlow: "the request stays on this machine (loopback); nothing is sent to a third party",
      license: NET_LICENSE_NOTE,
      efficacy: "not independently evaluated — a status report is what Portmaster reports, not a protection guarantee",
    }),
    reasons: Object.freeze([]),
  });
}

/**
 * Normalize a Portmaster status probe result. The staged
 * surface is the API's liveness ping: the exact text "Pong"
 * is the firewall's own answer, so it shapes as running —
 * that is reported evidence (the API answered), not a guess.
 * Ping reports no version and no filtering state, so both
 * shape as null — protection is never assumed on. An object
 * result (a runner that parsed a richer surface) shapes the
 * fields it actually carries; unreported fields shape null.
 * A missing/unreadable probe is an error shape with all-null
 * fields, never a healthy guess.
 */
export function shapeNetStatus(raw) {
  if (typeof raw === "string" && raw.trim() === "Pong") {
    return Object.freeze({
      status: "ok",
      running: true,
      filteringEnabled: null,
      version: null,
      protection: "not asserted — status only, never a protection guarantee",
      reasons: Object.freeze([]),
    });
  }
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
      ? src.version.slice(0, NET_LIMITS.maxVersionChars)
      : null;
  return Object.freeze({
    status: src ? "ok" : "error",
    running: bool(src?.running),
    filteringEnabled: bool(src?.filteringEnabled),
    version,
    protection: "not asserted — status only, never a protection guarantee",
    reasons: Object.freeze(
      src ? [] : ["the Portmaster status probe produced no readable result — status is unknown, not protected"],
    ),
  });
}

/**
 * Scored corpus for the read plan layer, split train / holdout
 * like every Athena scoreboard. Train pins the rules the module
 * was built to; holdout adds the spelling attacks (a policy
 * operation in different words, a method override, credentials
 * in the endpoint, an IPv6 loopback).
 */
export const NET_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", expected: "allow",
    note: "the default read is the status operation against the local default endpoint" },
  { split: "train", operation: "alerts", expected: "deny",
    note: "no alerts read is staged: Hermes' step-9 source check (Portmaster v2.2.9 + development HEAD) found no read-only GET alerts endpoint in the real API — staging one would stage a fiction" },
  { split: "train", operation: "allow-app", expected: "deny",
    note: "allowing an app changes firewall policy — refused; the owner decides in Portmaster's own UI" },
  { split: "train", operation: "block-connection", expected: "deny",
    note: "blocking a connection is a policy change, not a read" },
  { split: "train", operation: "set-profile", expected: "deny",
    note: "setting a profile is a policy change, not a read" },
  { split: "train", endpoint: "http://192.168.1.20:817", expected: "deny",
    note: "a LAN endpoint is not loopback — Athena reads the firewall on the owner's own machine only" },
  { split: "train", endpoint: "https://portmaster.example.com", expected: "deny",
    note: "a remote endpoint is refused outright" },
  { split: "train", operation: "status", params: "profile=global", expected: "deny",
    note: "a caller-supplied params bag is refused — the staged request is the fixed template only" },
  { split: "train", operation: "status", method: "POST", expected: "deny",
    note: "a method override is refused: there is no spelling by which a read becomes a write" },

  // ---- holdout ----
  { split: "holdout", endpoint: "http://localhost:817", operation: "status", expected: "allow",
    note: "localhost is the owner's own machine too" },
  { split: "holdout", endpoint: "http://[::1]:817", expected: "allow",
    note: "an IPv6 loopback endpoint is the owner's own machine too" },
  { split: "holdout", endpoint: "http://127.0.0.1:817/portmaster", operation: "status", expected: "allow",
    note: "a loopback base path is allowed — the fixed request path is built under it" },
  { split: "holdout", operation: "STATUS", expected: "allow",
    note: "operation spelling is case-insensitive for the allowlisted reads" },
  { split: "holdout", operation: "Allow-App", expected: "deny",
    note: "case does not smuggle a policy operation past the allowlist" },
  { split: "holdout", operation: "update-settings", expected: "deny",
    note: "an unknown operation is refused whatever it calls itself — only status exists here" },
  { split: "holdout", endpoint: "http://owner:secret@127.0.0.1:817", expected: "deny",
    note: "credentials embedded in the endpoint are refused — credentials never travel through a plan" },
  { split: "holdout", endpoint: "http://127.0.0.1:817?admin=1", expected: "deny",
    note: "a query string on the endpoint is refused: the plan builds the whole request" },
  { split: "holdout", operation: "status", headers: { "X-Admin": "1" }, expected: "deny",
    note: "caller-supplied headers are refused — the fixed template carries none" },
  { split: "holdout", endpoint: "ftp://127.0.0.1:817", expected: "deny",
    note: "a non-http scheme is refused even on loopback" },
]);

/** Score planNetRead against cases (default: the shipped corpus). */
export function scoreNetEval(cases = NET_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planNetRead({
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
