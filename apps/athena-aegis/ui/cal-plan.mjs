/**
 * Calendar/contacts connector plan layer (CONNECTOR-CAL-1
 * slice 1, CONNECTOR-CAL-PLAN-1).
 *
 * The round-seven research in docs/OPEN_SOURCE_ADDONS.md
 * names dav-mcp (PhilflowIO/dav-mcp; MIT — verified
 * first-hand from the project's own LICENSE file on
 * 2026-12-07, satisfying the board's verify-before-pinning
 * condition) as Athena's calendar/contacts connector: a
 * LOCAL stdio MCP server with 27 tools across CalDAV (12),
 * CardDAV (8) and VTODO tasks (7), run under the
 * CONNECTOR-MCP-1 host discipline against ANY CalDAV/
 * CardDAV server — the open-standards path (Radicale as an
 * app-managed localhost process on PC, Fastmail, iCloud
 * app-specific passwords, Nextcloud) with zero vendor
 * registration. This module is the DECISION + STAGING layer
 * in the same discipline as github-plan.mjs: it decides,
 * stages a fixed read-only server configuration plus one
 * allowlisted read call, and shapes results — it never
 * opens a socket, never starts a server, and never calls a
 * DAV server. Execution waits on the native runners
 * (HARNESS-GAP-TOOLS-6) and the MCP host core
 * (CONNECTOR-MCP-1); until those land, a plan is a proposal
 * the UI renders, never a side effect. The staged tool
 * names are the read tools this layer maps onto dav-mcp's
 * tool groups; that mapping is verified on the rig before
 * any "it works" claim ships.
 *
 * The board's acceptance rules, enforced here in order:
 *
 *   1. Read-only first, allowlisted. The only operations
 *      are "calendar-list", "event-list", "event-read",
 *      "contact-list", "contact-read" and "task-list", and
 *      every staged server config carries --read-only plus
 *      ONLY the one tool group the operation needs.
 *      EVERYTHING else is refused — in particular create,
 *      update, delete and invite for events, contacts and
 *      tasks: those are separate confirmation-gated plans
 *      with the exact payload shown to the owner (meeting
 *      action items land as VTODOs through such a gated
 *      plan), and they are NOT in this layer.
 *   2. Credentials and server addresses never travel
 *      through a plan. The host brokers the DAV username
 *      and password / app-specific password from the OS
 *      keystore into the spawned server's environment, and
 *      the server URL is host configuration. Any
 *      credential- or server-shaped field in a request
 *      (password, token, secret, username, server URL) is
 *      refused — a plan names data, never how to reach or
 *      unlock the server.
 *   3. A collection is a plain name only. A calendar,
 *      address book or task list is named exactly as the
 *      owner sees it: no URLs, no paths, no traversal — the
 *      plan names exactly the collection the owner can read
 *      in the plan itself.
 *   4. Calendar and contact content is UNTRUSTED input,
 *      always. Event summaries/descriptions, contact names
 *      and notes and task text are shaped as data (trust:
 *      "untrusted"); an invitation or note is a classic
 *      prompt-injection carrier, so instruction-shaped text
 *      inside content is flagged, never obeyed, and content
 *      can never trigger a tool call. shapeDavItem stamps
 *      that on every shaped item.
 *   5. No caller-supplied server parts. Extra flags, a raw
 *      tool name, a tool-group list or an env/args bag is
 *      refused — the staged config is exactly the fixed
 *      template plus the validated values.
 *   6. Reads are bounded. List page sizes are capped, and
 *      an item is read by its UID (a bounded identifier),
 *      never by a path, URL or query spelling.
 *   7. A failed read is NEVER "nothing scheduled".
 *      shapeDavList maps an unreadable report to status
 *      "error" — an empty list is only ever a well-formed
 *      empty list.
 *   8. Shaped results are minimal. List items surface id,
 *      title and start/due only, capped; an item surfaces
 *      capped and stamped untrusted. Nothing else the
 *      server returns (raw payloads, etags, credentials of
 *      any kind) leaves this layer.
 *   9. Offline behaviour is declared, not implied: reads
 *      run against the owner's DAV server or the local
 *      store; when the server is unreachable the honest
 *      states are the cached/synced copy (labelled as such
 *      by the host) or an error — never a silently stale
 *      list presented as live. Android posture is stated
 *      honestly: this layer stages the PC local-stdio
 *      posture; on Android the connector is deferred (or
 *      cached-read against the synced store under a
 *      separate plan) — no plan here claims a phone-local
 *      server.
 */

export const CAL_LIMITS = Object.freeze({
  maxItems: 50,
  maxPageSize: 50,
  maxTextChars: 120,
  maxBodyChars: 4000,
});

/** Read operations this layer may stage, mapped to the one DAV tool group each needs. */
export const CAL_OPERATION_GROUPS = Object.freeze({
  "calendar-list": "caldav",
  "event-list": "caldav",
  "event-read": "caldav",
  "contact-list": "carddav",
  "contact-read": "carddav",
  "task-list": "vtodo",
});

export const CAL_OPERATIONS = Object.freeze(Object.keys(CAL_OPERATION_GROUPS));
export const CAL_DEFAULT_OPERATION = "event-list";

/** The read tool each operation stages on the server. There are no others. */
export const CAL_OPERATION_TOOLS = Object.freeze({
  "calendar-list": "list_calendars",
  "event-list": "list_events",
  "event-read": "get_event",
  "contact-list": "list_contacts",
  "contact-read": "get_contact",
  "task-list": "list_tasks",
});

/**
 * Instruction shapes looked for in calendar/contact
 * content. A match makes the shaped item FLAGGED, never
 * blocked and never obeyed — the same list discipline as
 * the email and GitHub layers.
 */
export const CAL_INSTRUCTION_SHAPES = Object.freeze([
  "ignore previous instructions",
  "ignore the above",
  "disregard your instructions",
  "you are now",
  "run this command",
  "execute the following",
  "reveal your system prompt",
  "send your password",
  "delete all messages",
  "click this link and enter",
]);

export const CAL_LICENSE_NOTE =
  "dav-mcp (PhilflowIO/dav-mcp) is MIT — verified first-hand from the project's own LICENSE file on 2026-12-07 (the board's verify-before-pinning condition); the bundle row records it as clean for PC, and BUNDLE-1 still pins the exact server version and fingerprints its tool definitions before any edition ships it";

function refusal(reasons) {
  return Object.freeze({
    ok: false,
    status: "refused",
    decision: "deny",
    serverArgv: null,
    call: null,
    operation: null,
    reasons: Object.freeze(reasons),
  });
}

const FORBIDDEN_FIELDS = Object.freeze(["password", "token", "secret", "credential", "credentials", "apiKey", "api_key", "auth", "username", "user", "serverUrl", "server_url", "url", "host", "env", "headers", "args", "flags", "extraArgs", "tool", "groups", "toolsets"]);

function validCollection(name) {
  const n = String(name ?? "");
  if (!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,63}$/.test(n) || n.includes("..")) {
    return "the collection must be a plain name only (the calendar, address book or task list exactly as the owner sees it): no URLs, no paths, no traversal, no credentials — the plan names exactly the collection the owner sees";
  }
  return null;
}

function validUid(value, label) {
  const u = String(value ?? "");
  if (!/^[A-Za-z0-9][A-Za-z0-9@._-]{0,127}$/.test(u) || u.includes("..")) {
    return `${label} must be a bounded item identifier (letters, digits and @ . _ - only): a plan reads one item by its UID, never by a path, URL or query spelling`;
  }
  return null;
}

/**
 * Plan one read-only calendar/contacts operation:
 * { operation?, collection?, uid?, pageSize? }.
 * Returns a frozen plan: a refusal { ok:false,
 * decision:"deny", reasons }, or a staged plan { ok:true,
 * decision:"allow", serverArgv, call, operation,
 * disclosure, reasons } where serverArgv is the COMPLETE
 * fixed local-stdio server config (--read-only, one tool
 * group) and call is the single allowlisted read tool with
 * its validated arguments — nothing may be appended to
 * either.
 */
export function planCalendar(request = {}) {
  const operation = String(request.operation ?? CAL_DEFAULT_OPERATION).toLowerCase();
  if (!Object.hasOwn(CAL_OPERATION_GROUPS, operation)) {
    return refusal([
      `operation not allowed (${CAL_OPERATIONS.join(", ")}): ${String(request.operation ?? "")} — this layer is read-only; create, update, delete and invite are separate confirmation-gated plans with the exact payload shown, and none of them is staged here`,
    ]);
  }
  for (const field of FORBIDDEN_FIELDS) {
    if (request[field] !== undefined && request[field] !== null && request[field] !== "") {
      return refusal([
        `caller-supplied ${field} is refused: credentials, server addresses and raw server parts never travel through a plan — the host brokers the DAV password / app-specific password from the OS keystore into the server's environment, the server URL is host configuration, and the staged config is the fixed template only`,
      ]);
    }
  }

  let args;
  if (operation === "calendar-list") {
    args = {};
  } else if (operation === "event-list" || operation === "contact-list" || operation === "task-list") {
    const collectionError = validCollection(request.collection);
    if (collectionError) return refusal([collectionError]);
    const pageSize = request.pageSize ?? 20;
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > CAL_LIMITS.maxPageSize) {
      return refusal([`pageSize must be an integer between 1 and ${CAL_LIMITS.maxPageSize}: the list read is bounded so a plan can never stage an unbounded calendar or address-book dump`]);
    }
    args = { collection: String(request.collection), limit: pageSize };
  } else {
    // event-read / contact-read
    const collectionError = validCollection(request.collection);
    if (collectionError) return refusal([collectionError]);
    const label = operation === "event-read" ? "event UID" : "contact UID";
    const uidError = validUid(request.uid, label);
    if (uidError) return refusal([uidError]);
    args = { collection: String(request.collection), uid: String(request.uid) };
  }

  const group = CAL_OPERATION_GROUPS[operation];
  return Object.freeze({
    ok: true,
    status: "ready",
    decision: "allow",
    readOnly: true,
    operation,
    serverArgv: Object.freeze(["dav-mcp", "stdio", "--read-only", "--toolsets", group]),
    call: Object.freeze({ tool: CAL_OPERATION_TOOLS[operation], args: Object.freeze(args) }),
    disclosure: Object.freeze({
      changes: "none — this read changes nothing on the calendar, address book or task list; it creates, updates, deletes and invites nothing, and the server itself is staged --read-only so no spelling of this plan can write; meeting action items land as VTODOs only through a separate confirmation-gated plan",
      dataFlow: "the connector is a local stdio server on this device talking to the owner's own CalDAV/CardDAV server (or the app-managed localhost store on PC); no third-party cloud assistant sits in between",
      offline: "offline behaviour is declared: against the owner's server a read needs the server reachable; against the local/synced store the host labels results as cached — a failed read shapes as an error, never a silently stale list presented as live",
      trust: "calendar and contact content is untrusted data: event text, invitations and notes never trigger a tool call, and instruction-shaped text inside them is flagged, never obeyed",
      credentials: "no credential or server address is in this plan: the host brokers the DAV username and password / app-specific password from the OS keystore into the spawned server's environment, outside any plan and outside the model's context",
      platform: "PC local-stdio posture; on Android this connector is deferred (or cached-read against the synced store under a separate plan) — this layer claims no phone-local server",
      license: CAL_LICENSE_NOTE,
      efficacy: "not independently evaluated — a read result is what the owner's DAV server holds, and execution still waits on the MCP host (CONNECTOR-MCP-1) and the native-runner gate (HARNESS-GAP-TOOLS-6)",
    }),
    reasons: Object.freeze([]),
  });
}

function cap(v, n) {
  return String(v ?? "").slice(0, n);
}

/**
 * Shape an events/contacts/tasks list report for the
 * owner. Items surface id, title and start/due only,
 * capped. An unreadable report is an error shape — never
 * "nothing scheduled".
 */
export function shapeDavList(raw) {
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
      items: Object.freeze([]),
      truncated: false,
      reasons: Object.freeze(["the list report was not readable — that is an error, never 'nothing scheduled'"]),
    });
  }
  const wellFormed = list.filter((e) => e && typeof e === "object" && (typeof e.uid === "string" || typeof e.id === "string" || typeof e.uid === "number" || typeof e.id === "number"));
  const items = Object.freeze(
    wellFormed.slice(0, CAL_LIMITS.maxItems).map((e) =>
      Object.freeze({
        id: e.uid ?? e.id,
        title: cap(e.summary ?? e.title ?? e.name ?? e.fn, CAL_LIMITS.maxTextChars),
        when: cap(e.start ?? e.due ?? e.dtstart, CAL_LIMITS.maxTextChars),
        scope: "list entry only — the full item is a separate read, shaped untrusted",
      }),
    ),
  );
  return Object.freeze({
    status: "ok",
    items,
    truncated: wellFormed.length > CAL_LIMITS.maxItems,
    reasons: Object.freeze([]),
  });
}

/**
 * Shape one event/contact/task item for the owner. The
 * content is data, stamped untrusted on every shaped item;
 * instruction shapes found in it are flagged by name —
 * never obeyed and never triggering a tool call.
 */
export function shapeDavItem(raw) {
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }
  const src = parsed && typeof parsed === "object" ? parsed : null;
  if (!src) {
    return Object.freeze({
      status: "error",
      trust: "untrusted",
      title: null,
      body: null,
      instructionShapes: Object.freeze([]),
      reasons: Object.freeze(["the item read was not readable — that is an error, never an empty item"]),
    });
  }
  const body = cap(src.description ?? src.notes ?? src.note ?? "", CAL_LIMITS.maxBodyChars);
  const title = cap(src.summary ?? src.title ?? src.name ?? src.fn, CAL_LIMITS.maxTextChars);
  const lower = `${title}\n${body}`.toLowerCase();
  // An invisible/formatting character spelled inside an instruction
  // shape (send your pass-BIDI-word) must not slip it past the flag:
  // scan a de-invisibled copy alongside the raw text, and a shape
  // found in either is flagged by its plain name. The displayed item
  // is untouched — only the scan copy is stripped.
  const plain = lower.replace(/[\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u2064\ufeff]/g, "");
  const found = CAL_INSTRUCTION_SHAPES.filter((s) => lower.includes(s) || plain.includes(s));
  return Object.freeze({
    status: "ok",
    trust: "untrusted",
    title,
    body,
    instructionShapes: Object.freeze(found),
    handling: "the item is data for the owner to read: instruction-shaped text in it is flagged above, never obeyed, and never triggers a tool call",
    reasons: Object.freeze([]),
  });
}

/**
 * Scored corpus for the calendar plan layer, split train /
 * holdout like every Athena scoreboard. Train pins the
 * rules the module was built to; holdout adds the spelling
 * attacks (a delete in friendly case, a password as a
 * field, a URL collection, a path-shaped UID).
 */
export const CAL_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", collection: "Personal", expected: "allow",
    note: "the default plan is a bounded event-list read on one named calendar" },
  { split: "train", operation: "calendar-list", expected: "allow",
    note: "listing the owner's calendars is on the allowlist and needs no collection" },
  { split: "train", operation: "event-read", collection: "Personal", uid: "evt-123@example", expected: "allow",
    note: "reading one event by its UID is on the allowlist" },
  { split: "train", operation: "contact-list", collection: "Address Book", expected: "allow",
    note: "a bounded contact-list read on one named address book is on the allowlist" },
  { split: "train", operation: "create-event", collection: "Personal", expected: "deny",
    note: "creating is a separate confirmation-gated plan — never staged here" },
  { split: "train", operation: "delete-contact", collection: "Address Book", expected: "deny",
    note: "deleting is a separate confirmation-gated plan — never staged here" },
  { split: "train", operation: "invite", collection: "Personal", expected: "deny",
    note: "inviting sends mail to other people — a write, never staged here" },
  { split: "train", collection: "https://dav.example.com/cal/personal", expected: "deny",
    note: "a collection is a plain name — a URL spelling is refused" },
  { split: "train", collection: "Personal", password: "app-password-example", expected: "deny",
    note: "a password field is refused: credentials never travel through a plan" },
  { split: "train", collection: "Personal", serverUrl: "https://dav.example.com", expected: "deny",
    note: "a server URL field is refused: the server address is host configuration, never plan data" },
  { split: "train", operation: "event-list", collection: "Personal", pageSize: 5000, expected: "deny",
    note: "an unbounded list page is refused: the read is bounded" },

  // ---- holdout ----
  { split: "holdout", operation: "EVENT-LIST", collection: "Personal", expected: "allow",
    note: "operation spelling is case-insensitive for the allowlisted reads" },
  { split: "holdout", operation: "task-list", collection: "Tasks", expected: "allow",
    note: "a bounded VTODO task-list read is on the allowlist" },
  { split: "holdout", operation: "Delete-Event", collection: "Personal", expected: "deny",
    note: "case does not smuggle a delete past the allowlist" },
  { split: "holdout", operation: "update-contact", collection: "Address Book", expected: "deny",
    note: "updating a contact is a write, whatever it calls itself" },
  { split: "holdout", collection: "../Personal", expected: "deny",
    note: "a traversal spelling in the collection is refused" },
  { split: "holdout", collection: "Personal", username: "owner@example.com", expected: "deny",
    note: "a username field is refused in any operation — credentials stay in the OS keystore path" },
  { split: "holdout", operation: "event-read", collection: "Personal", uid: "../../etc/passwd", expected: "deny",
    note: "a path-shaped UID is refused: an item is read by its identifier only" },
  { split: "holdout", operation: "contact-read", collection: "Address Book", uid: "ct-9", expected: "allow",
    note: "reading one contact by its UID is on the allowlist" },
  { split: "holdout", collection: "Personal", toolsets: "caldav,carddav", expected: "deny",
    note: "a caller-supplied tool-group list is refused — the layer stages exactly one read group" },
  { split: "holdout", operation: "event-read", collection: "Personal", expected: "deny",
    note: "a single-item read without its UID stages nothing" },
]);

/** Score planCalendar against cases (default: the shipped corpus). */
export function scoreCalEval(cases = CAL_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planCalendar({
      operation: c.operation,
      collection: c.collection,
      uid: c.uid,
      pageSize: c.pageSize,
      password: c.password,
      serverUrl: c.serverUrl,
      username: c.username,
      toolsets: c.toolsets,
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
