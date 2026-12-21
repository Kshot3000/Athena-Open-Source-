/**
 * Smart-home plan layer (ADDON-HOME-1 slice 1,
 * ADDON-HOME-PLAN-1).
 *
 * The smart-home candidate in docs/OPEN_SOURCE_ADDONS.md is
 * Home Assistant (Apache-2.0 core), an optional connection
 * to an explicit user-owned local server: "initially read
 * state only. Allowlisted device actions and confirmation
 * for consequential changes" — the actions half is a LATER,
 * separately gated step and is NOT in this layer. This module
 * is the DECISION + STAGING layer for the read-only half, in
 * the same discipline as sync-status.mjs / net-status.mjs:
 * it decides, stages fixed read-only requests, and shapes
 * results — it never opens a socket and NEVER calls a
 * service. Athena does not bundle or operate Home Assistant;
 * she detects, reports, and hands off. Execution waits on
 * the native runners boarded as HARNESS-GAP-TOOLS-6; until a
 * runner is wired, a plan is a proposal the UI renders,
 * never a side effect. The staged request paths are the
 * templates a runner maps onto the owner's local Home
 * Assistant API; that mapping is verified on the rig before
 * any recommendation ships, and the license/redistribution
 * review in the add-on doc's adoption gates is still owed —
 * nothing here recommends Home Assistant, it only reads it.
 *
 * The board's acceptance rules, enforced here in order:
 *
 *   1. Read-only operations, allowlisted. The only
 *      operations are "status" and "states", each staged as
 *      one fixed GET against a fixed path. EVERYTHING else
 *      is refused — in particular every service call
 *      (turn on/off, toggle, lock/unlock, open/close, set
 *      temperature, play media) and every configuration
 *      change: a switch flip is the owner's own action in
 *      Home Assistant's own UI until a later, separately
 *      gated slice says otherwise, never a plan this layer
 *      stages.
 *   2. Loopback endpoint only, in this slice. Home Assistant
 *      often runs on a separate LAN box; that deployment is
 *      refused HERE — not because it is illegitimate, but
 *      because this layer has no owner-endpoint attestation
 *      yet, and a plan may only name a loopback endpoint the
 *      owner configured (or the local default). Widening the
 *      endpoint rule is its own gated decision, never a
 *      spelling inside a plan.
 *   3. The endpoint contributes scheme + host + port + base
 *      path only. Embedded credentials are refused (the
 *      long-lived access token never travels through a plan
 *      — a runner supplies the owner's token outside the
 *      plan), and a query string or fragment is refused: the
 *      plan builds the whole request.
 *   4. No caller-supplied request parts. A params bag,
 *      custom headers, a body, or a method override is
 *      refused — the staged request is exactly the fixed
 *      template, so there is no spelling by which a read
 *      becomes a service call.
 *   5. A failed probe is NEVER "all clear".
 *      shapeHomeStatus maps an unreadable/missing probe to
 *      status "error" with every field null — home state is
 *      never assumed. A reported field shapes as itself; an
 *      unreported one shapes as null, never as a healthy
 *      guess.
 *   6. Entity states surface id + domain + state + display
 *      name ONLY — never attributes. Home Assistant state
 *      attributes can carry GPS coordinates, addresses,
 *      device identifiers and media content; none of that
 *      leaves this layer. The one attribute read is
 *      friendly_name, surfaced capped as the display name.
 *   7. Location-bearing domains are excluded and counted.
 *      person and device_tracker entities exist to say where
 *      the owner is; they are flagged excluded — counted and
 *      disclosed, their states never described — whatever
 *      they are called.
 *   8. An unreadable states report is an error, never "no
 *      entities" and never "everything is off". Only a
 *      well-formed report with an empty list may shape as
 *      zero entities.
 */

export const HOME_LIMITS = Object.freeze({
  maxEntities: 100,
  maxTextChars: 80,
  maxStateChars: 40,
});

/** Read operations this layer may stage. There are no others. */
export const HOME_OPERATIONS = Object.freeze({
  status: Object.freeze({ method: "GET", path: "/api/" }),
  states: Object.freeze({ method: "GET", path: "/api/states" }),
});

export const HOME_DEFAULT_OPERATION = "status";

/**
 * The local Home Assistant base used when the owner
 * configured none: Home Assistant's own default port, on
 * this machine, loopback only. A plan may name a different
 * LOOPBACK base the owner configured; never a remote one in
 * this slice.
 */
export const HOME_DEFAULT_ENDPOINT = "http://127.0.0.1:8123";

/**
 * Domains whose state IS the owner's location. They never
 * surface through an Athena plan, whatever the entity is
 * called: excluded, counted, never described.
 */
export const HOME_EXCLUDED_DOMAINS = Object.freeze(["person", "device_tracker"]);

export const HOME_LICENSE_NOTE =
  "Home Assistant core (Apache-2.0) is the owner's own install under its own license — Athena bundles none of it, and the add-on license/redistribution review is still owed before any recommendation ships";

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
 * Plan one read-only Home Assistant read: { operation?,
 * endpoint? }. Returns a frozen plan: a refusal { ok:false,
 * decision:"deny", reasons }, or a staged plan { ok:true,
 * decision:"allow", request:{ method, url }, operation,
 * endpoint, disclosure, reasons } where request is the
 * COMPLETE fixed request a native runner may issue verbatim
 * — nothing may be appended to it, and it is a GET that
 * changes nothing in the home.
 */
export function planHomeRead(request = {}) {
  const operation = String(request.operation ?? HOME_DEFAULT_OPERATION).toLowerCase();
  if (!Object.hasOwn(HOME_OPERATIONS, operation)) {
    return refusal([
      `operation not allowed (${Object.keys(HOME_OPERATIONS).join(", ")}): ${String(request.operation ?? "")} — this layer only reads status and states; it never calls a service (turning anything on or off, toggling, locking, setting a temperature is the owner's own action in Home Assistant's UI until a later, separately gated slice)`,
    ]);
  }
  if (request.method !== undefined && request.method !== null && String(request.method).toUpperCase() !== "GET") {
    return refusal(["a method override is refused: reads are GET, exactly as staged — there is no spelling by which a read becomes a service call"]);
  }
  for (const field of ["params", "headers", "body"]) {
    if (request[field] !== undefined && request[field] !== null && request[field] !== "") {
      return refusal([
        `caller-supplied ${field} are refused: the staged request is the fixed template only (the owner's Home Assistant token is supplied by the runner outside the plan — it never travels through one)`,
      ]);
    }
  }

  const endpointRaw = String(request.endpoint ?? HOME_DEFAULT_ENDPOINT).trim();
  let endpoint;
  try {
    endpoint = new URL(endpointRaw);
  } catch {
    return refusal([`the endpoint is not a URL: ${endpointRaw}`]);
  }
  if (endpoint.protocol !== "http:" && endpoint.protocol !== "https:") {
    return refusal(["the endpoint must be http or https — the local Home Assistant API speaks nothing else here"]);
  }
  if (endpoint.username || endpoint.password) {
    return refusal(["the endpoint carries credentials: credentials never travel through a plan"]);
  }
  if (endpoint.search || endpoint.hash) {
    return refusal(["the endpoint carries a query string or fragment: the plan builds the whole request — the endpoint contributes scheme, host, port and base path only"]);
  }
  if (!isLoopbackHost(endpoint.hostname)) {
    return refusal([
      "the endpoint is not loopback: this slice reads a Home Assistant on the owner's own machine only — a LAN-hosted server is refused here until an owner-endpoint attestation step exists, never widened by a spelling inside a plan",
    ]);
  }

  const template = HOME_OPERATIONS[operation];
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
      changes: "none — this read changes nothing in the home; it calls no service and flips no switch",
      dataFlow: "the request stays on this machine (loopback); nothing is sent to a third party, and entity attributes are never surfaced — id, domain, state and display name only",
      scope: "location-bearing domains (person, device_tracker) are out of scope and are flagged excluded, never described — a state report never says where the owner is",
      handoffs: "every control action is an owner hand-off to Home Assistant's own UI — Athena configures and controls nothing in this slice",
      license: HOME_LICENSE_NOTE,
      efficacy: "not independently evaluated — a state report is what Home Assistant reports, not a guarantee about the physical device",
    }),
    reasons: Object.freeze([]),
  });
}

/**
 * Normalize a Home Assistant status probe result (the /api/
 * root answers with a message when the API is up). A
 * missing/unparseable probe is an error shape — home status
 * is unknown, never assumed fine.
 */
export function shapeHomeStatus(raw) {
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }
  const src = parsed && typeof parsed === "object" ? parsed : null;
  return Object.freeze({
    status: src ? "ok" : "error",
    apiRunning: src ? typeof src.message === "string" && src.message.length > 0 : null,
    message:
      src && typeof src.message === "string" && src.message.length > 0
        ? src.message.slice(0, HOME_LIMITS.maxTextChars)
        : null,
    home: "not asserted — status only, never a claim about the physical home",
    reasons: Object.freeze(
      src ? [] : ["the Home Assistant status probe produced no readable result — home status is unknown, not all clear"],
    ),
  });
}

function entityDomain(entityId) {
  const id = String(entityId ?? "");
  const dot = id.indexOf(".");
  return dot > 0 ? id.slice(0, dot).toLowerCase() : "";
}

/**
 * Shape a Home Assistant states report for the smart-home
 * surface. Only entity id + domain + state + display name
 * (the friendly_name attribute, capped) are surfaced — ALL
 * other attributes are stripped, because attributes can
 * carry GPS coordinates, addresses and device identifiers.
 * Location-bearing domains are flagged excluded and
 * counted; they are reported as excluded, never described.
 * An unreadable report is an error shape — never "no
 * entities", never "everything is off".
 */
export function shapeHomeStates(raw) {
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }
  const list = Array.isArray(parsed) ? parsed : null;
  if (!list) {
    return Object.freeze({
      status: "error",
      entities: Object.freeze([]),
      excludedCount: null,
      truncated: false,
      reasons: Object.freeze(["the Home Assistant states report was not readable — that is an error, never 'no entities' and never 'everything is off'"]),
    });
  }
  const cap = (v, n) => String(v ?? "").slice(0, n);
  const wellFormed = list.filter((e) => e && typeof e === "object" && typeof e.entity_id === "string");
  const excluded = (e) => HOME_EXCLUDED_DOMAINS.includes(entityDomain(e.entity_id));
  const entities = Object.freeze(
    wellFormed
      .filter((e) => !excluded(e))
      .slice(0, HOME_LIMITS.maxEntities)
      .map((e) =>
        Object.freeze({
          id: cap(e.entity_id, HOME_LIMITS.maxTextChars),
          domain: entityDomain(e.entity_id),
          state: cap(e.state, HOME_LIMITS.maxStateChars),
          name: cap(e.attributes?.friendly_name, HOME_LIMITS.maxTextChars),
          scope: "state only — attributes stripped, never surfaced",
        }),
      ),
  );
  return Object.freeze({
    status: "ok",
    entities,
    excludedCount: wellFormed.filter((e) => excluded(e)).length,
    truncated: wellFormed.filter((e) => !excluded(e)).length > HOME_LIMITS.maxEntities,
    reasons: Object.freeze([]),
  });
}

/**
 * Scored corpus for the home plan layer, split train /
 * holdout like every Athena scoreboard. Train pins the rules
 * the module was built to; holdout adds the spelling attacks
 * (a service call in friendly words, a method override,
 * credentials in the endpoint, an IPv6 loopback).
 */
export const HOME_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", expected: "allow",
    note: "the default read is the status operation against the local default endpoint" },
  { split: "train", operation: "states", expected: "allow",
    note: "the states read is on the allowlist" },
  { split: "train", operation: "call-service", expected: "deny",
    note: "calling a service changes the home — refused; control is the owner's own action in Home Assistant's UI" },
  { split: "train", operation: "turn-off", expected: "deny",
    note: "turning a device off is a service call, not a read" },
  { split: "train", operation: "toggle", expected: "deny",
    note: "toggling is a service call, not a read" },
  { split: "train", endpoint: "http://192.168.1.30:8123", expected: "deny",
    note: "a LAN endpoint is refused in this slice — no owner-endpoint attestation exists yet, loopback only" },
  { split: "train", endpoint: "https://home.example.com:8123", expected: "deny",
    note: "a remote endpoint is refused outright" },
  { split: "train", operation: "states", params: "domain=light", expected: "deny",
    note: "a caller-supplied params bag is refused — the staged request is the fixed template only" },
  { split: "train", operation: "status", method: "POST", expected: "deny",
    note: "a method override is refused: there is no spelling by which a read becomes a service call" },

  // ---- holdout ----
  { split: "holdout", endpoint: "http://localhost:8123", operation: "states", expected: "allow",
    note: "localhost is the owner's own machine too" },
  { split: "holdout", endpoint: "http://[::1]:8123", expected: "allow",
    note: "an IPv6 loopback endpoint is the owner's own machine too" },
  { split: "holdout", endpoint: "http://127.0.0.1:8123/local", operation: "status", expected: "allow",
    note: "a loopback base path is allowed — the fixed request path is built under it" },
  { split: "holdout", operation: "STATUS", expected: "allow",
    note: "operation spelling is case-insensitive for the allowlisted reads" },
  { split: "holdout", operation: "Call-Service", expected: "deny",
    note: "case does not smuggle a service call past the allowlist" },
  { split: "holdout", operation: "unlock", expected: "deny",
    note: "unlocking a door is a consequential service call, whatever it calls itself" },
  { split: "holdout", endpoint: "http://owner:secret@127.0.0.1:8123", expected: "deny",
    note: "credentials embedded in the endpoint are refused — credentials never travel through a plan" },
  { split: "holdout", endpoint: "http://127.0.0.1:8123?domain=light", expected: "deny",
    note: "a query string on the endpoint is refused: the plan builds the whole request" },
  { split: "holdout", operation: "states", headers: { Authorization: "Bearer abc" }, expected: "deny",
    note: "caller-supplied headers are refused — the token is supplied by the runner outside the plan, never through one" },
  { split: "holdout", endpoint: "ftp://127.0.0.1:8123", expected: "deny",
    note: "a non-http scheme is refused even on loopback" },
]);

/** Score planHomeRead against cases (default: the shipped corpus). */
export function scoreHomeEval(cases = HOME_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planHomeRead({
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
