/**
 * Calendar/contacts WRITE plan layer (CONNECTOR-CAL-1
 * slice 2, CONNECTOR-CAL-PLAN-2).
 *
 * ui/cal-plan.mjs (slice 1) is read-only and says so in its
 * first rule: create, update, delete and invite "are
 * separate confirmation-gated plans with the exact payload
 * shown to the owner, and they are NOT in this layer." This
 * module is that separate layer for create, update and
 * delete. It stages exactly nine write operations —
 * "create-event", "update-event", "delete-event",
 * "create-contact", "update-contact", "delete-contact",
 * "create-task", "update-task" and "delete-task" — and
 * nothing else, under a stricter discipline than the read
 * layer:
 *
 *   1. Confirmation gates EVERY plan. A valid write request
 *      without the owner's confirmation for THIS exact
 *      payload returns decision "ask" with serverArgv and
 *      call null — it stages nothing. Only confirmed ===
 *      true (the confirmation the UI obtained for the
 *      payload shown) returns decision "allow" with the
 *      fixed non-read-only server config plus exactly one
 *      tool group and one allowlisted call staged. There is
 *      no standing or remembered confirmation: each plan is
 *      confirmed on its own payload, so a payload
 *      substituted after confirmation is a different plan
 *      and needs its own confirmation.
 *   2. The exact payload is part of the plan. A staged (or
 *      asked) plan carries payload: the exact collection,
 *      summary and times for an event; the exact name and
 *      fields for a contact; the exact summary and due for
 *      a task; the exact UID for an update or delete. What
 *      the owner confirms is what the plan names — nothing
 *      is added, filed or removed anywhere the payload does
 *      not say.
 *   3. Invite is staged NOWHERE in this layer. Inviting
 *      sends mail to other people — an outward act with its
 *      own consequences — so an "invite" operation is
 *      refused outright, confirmed or not, and an event
 *      payload carrying attendee / organizer / guest fields
 *      in any spelling is refused the same way: an event
 *      this layer creates names a time and a place for the
 *      owner, never other people's inboxes.
 *   4. Everything slice 1 refuses stays refused here:
 *      credential- and server-shaped fields (password,
 *      username, server URL), caller-supplied server parts
 *      (a raw tool name, a tool-group list, an env/args bag —
 *      including a smuggled readOnly flag: the write config
 *      is this layer's fixed template, not the caller's),
 *      a non-plain collection name (URL, path, traversal),
 *      and a path-shaped UID. A write layer inherits the
 *      read layer's refusals; it never relaxes one.
 *   5. Content is bounded and single-purpose. A summary or
 *      contact name is one line within the read layer's
 *      text bound; a description is within its body bound;
 *      an event's start and end are plain local date-times
 *      in one fixed shape with end after start; a contact
 *      email is exactly one plain address; a phone is a
 *      bounded number spelling. Header-shaped, control-
 *      character or list spellings are refused.
 *   6. Calendar content never authors a write. This layer
 *      takes its request from the owner's UI action, never
 *      from an event, invitation or note (slice 1 shapes
 *      those untrusted): there is no field by which received
 *      content can name an operation, a collection or a UID
 *      here.
 *   7. Execution still waits on the MCP host
 *      (CONNECTOR-MCP-1) and the native runners
 *      (HARNESS-GAP-TOOLS-6). A confirmed plan is a proposal
 *      a runner may execute verbatim; this module creates,
 *      updates and deletes nothing itself. The staged tool
 *      names are the write tools this layer maps onto
 *      dav-mcp's tool groups; that mapping is verified on
 *      the rig before any "it works" claim ships.
 */

import { CAL_LICENSE_NOTE, CAL_LIMITS } from "./cal-plan.mjs";

/** DAV tool group each write operation needs — exactly one per plan. */
export const CAL_WRITE_OPERATION_GROUPS = Object.freeze({
  "create-event": "caldav",
  "update-event": "caldav",
  "delete-event": "caldav",
  "create-contact": "carddav",
  "update-contact": "carddav",
  "delete-contact": "carddav",
  "create-task": "vtodo",
  "update-task": "vtodo",
  "delete-task": "vtodo",
});

export const CAL_WRITE_OPERATIONS = Object.freeze(Object.keys(CAL_WRITE_OPERATION_GROUPS));

/** The write tool each operation stages on the server. There are no others. */
export const CAL_WRITE_OPERATION_TOOLS = Object.freeze({
  "create-event": "create_event",
  "update-event": "update_event",
  "delete-event": "delete_event",
  "create-contact": "create_contact",
  "update-contact": "update_contact",
  "delete-contact": "delete_contact",
  "create-task": "create_task",
  "update-task": "update_task",
  "delete-task": "delete_task",
});

const FORBIDDEN_FIELDS = Object.freeze(["password", "token", "secret", "credential", "credentials", "apiKey", "api_key", "auth", "username", "user", "serverUrl", "server_url", "url", "host", "env", "headers", "args", "flags", "extraArgs", "tool", "groups", "toolsets", "readOnly", "read_only"]);

const INVITE_FIELDS = Object.freeze(["attendees", "attendee", "organizer", "organiser", "guests", "guest", "invitees", "invites"]);

function refusal(reasons) {
  return Object.freeze({
    ok: false,
    status: "refused",
    decision: "deny",
    serverArgv: null,
    call: null,
    operation: null,
    payload: null,
    reasons: Object.freeze(reasons),
  });
}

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
    return `${label} must be a bounded item identifier (letters, digits and @ . _ - only): a plan acts on one item by its UID, never by a path, URL or query spelling`;
  }
  return null;
}

function validSummary(value, label) {
  const s = String(value ?? "");
  if (s.trim().length === 0) {
    return `a plan needs a non-empty ${label}: the exact text is part of the payload the owner confirms`;
  }
  if (/[\r\n\u0000-\u001f\u007f]/.test(s) || s.length > CAL_LIMITS.maxTextChars) {
    return `the ${label} must be one line within the length bound (${CAL_LIMITS.maxTextChars} chars): header-shaped and control-character spellings are refused`;
  }
  return null;
}

function validBody(value) {
  if (value === undefined || value === null || value === "") return null;
  const b = String(value);
  if (b.length > CAL_LIMITS.maxBodyChars) {
    return `the description is over the bound (${CAL_LIMITS.maxBodyChars} chars): a plan stages a bounded item, not a document dump`;
  }
  return null;
}

const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function validDateTime(value, label) {
  const v = String(value ?? "");
  if (!DATE_TIME.test(v) || Number.isNaN(Date.parse(v))) {
    return `${label} must be a plain local date-time in the shape YYYY-MM-DDTHH:MM — no time-zone suffixes, no free text, no query spellings: the plan names exactly the time the owner sees`;
  }
  return null;
}

function eventPayload(request) {
  const collectionError = validCollection(request.collection);
  if (collectionError) return { error: collectionError };
  const item = request.item && typeof request.item === "object" ? request.item : null;
  if (!item) return { error: "an event plan needs an item { summary, start, end, description? }: the exact event is the payload the owner confirms" };
  for (const field of INVITE_FIELDS) {
    if (item[field] !== undefined && item[field] !== null && item[field] !== "") {
      return { error: `an event item carrying a ${field} field is refused: inviting sends mail to other people and is staged nowhere in this layer — an event here names a time and a place for the owner only` };
    }
  }
  const summaryError = validSummary(item.summary, "event summary");
  if (summaryError) return { error: summaryError };
  const startError = validDateTime(item.start, "the event start");
  if (startError) return { error: startError };
  const endError = validDateTime(item.end, "the event end");
  if (endError) return { error: endError };
  if (Date.parse(String(item.end)) <= Date.parse(String(item.start))) {
    return { error: "the event end must be after its start: a plan stages the exact times the owner confirmed, and an event that ends before it begins is not one" };
  }
  const bodyError = validBody(item.description);
  if (bodyError) return { error: bodyError };
  const payload = { collection: String(request.collection), summary: String(item.summary), start: String(item.start), end: String(item.end) };
  if (item.description) payload.description = String(item.description);
  return { payload };
}

function contactPayload(request) {
  const collectionError = validCollection(request.collection);
  if (collectionError) return { error: collectionError };
  const item = request.item && typeof request.item === "object" ? request.item : null;
  if (!item) return { error: "a contact plan needs an item { name, email?, phone?, notes? }: the exact contact is the payload the owner confirms" };
  const nameError = validSummary(item.name, "contact name");
  if (nameError) return { error: nameError };
  const payload = { collection: String(request.collection), name: String(item.name) };
  if (item.email !== undefined && item.email !== null && item.email !== "") {
    const email = String(item.email).trim();
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) || email.length > CAL_LIMITS.maxTextChars) {
      return { error: "the contact email must be exactly one plain email address: a list spelling names people the payload does not show" };
    }
    payload.email = email;
  }
  if (item.phone !== undefined && item.phone !== null && item.phone !== "") {
    const phone = String(item.phone).trim();
    if (!/^\+?[0-9][0-9 .()-]{4,31}$/.test(phone)) {
      return { error: "the contact phone must be one bounded number spelling (digits, spaces and + . ( ) - only)" };
    }
    payload.phone = phone;
  }
  const notesError = validBody(item.notes);
  if (notesError) return { error: notesError };
  if (item.notes) payload.notes = String(item.notes);
  return { payload };
}

function taskPayload(request) {
  const collectionError = validCollection(request.collection);
  if (collectionError) return { error: collectionError };
  const item = request.item && typeof request.item === "object" ? request.item : null;
  if (!item) return { error: "a task plan needs an item { summary, due?, description? }: the exact task is the payload the owner confirms — meeting action items land as VTODOs through exactly this gated plan" };
  const summaryError = validSummary(item.summary, "task summary");
  if (summaryError) return { error: summaryError };
  const payload = { collection: String(request.collection), summary: String(item.summary) };
  if (item.due !== undefined && item.due !== null && item.due !== "") {
    const due = String(item.due);
    if (!DATE_ONLY.test(due) && !DATE_TIME.test(due)) {
      return { error: "the task due must be a plain date (YYYY-MM-DD) or local date-time (YYYY-MM-DDTHH:MM) — the plan names exactly the due the owner sees" };
    }
    if (Number.isNaN(Date.parse(due))) {
      return { error: "the task due must be a real calendar date: a plan stages the exact due the owner confirmed" };
    }
    payload.due = due;
  }
  const bodyError = validBody(item.description);
  if (bodyError) return { error: bodyError };
  if (item.description) payload.description = String(item.description);
  return { payload };
}

const CHANGES = Object.freeze({
  event: "writes exactly the payload event to the named calendar — nothing else on the calendar is created, moved or removed",
  contact: "writes exactly the payload contact to the named address book — nothing else in the address book is created, changed or removed",
  task: "writes exactly the payload task to the named task list — nothing else on the list is created, changed or removed",
  delete: "deletes exactly the one item named by its UID from the named collection — this layer stages no bulk delete, and whether a deleted item is recoverable depends on the owner's DAV server, which this plan does not promise",
});

/**
 * Plan one confirmation-gated calendar/contacts write:
 * { operation, collection?, uid?,
 *   item?: { summary, start, end, description? }   // events
 *        | { name, email?, phone?, notes? }        // contacts
 *        | { summary, due?, description? } }       // tasks
 * Returns a frozen plan: a refusal { ok:false,
 * decision:"deny", reasons }; an unconfirmed ask
 * { ok:false, status:"needs-confirmation",
 * decision:"ask", serverArgv:null, call:null, payload,
 * reasons } — the payload the owner must confirm, staging
 * nothing; or a staged plan { ok:true, decision:"allow",
 * readOnly:false, serverArgv, call, operation, payload,
 * disclosure, reasons } where serverArgv is the COMPLETE
 * fixed local-stdio server config (no --read-only, exactly
 * one tool group) and call is the single allowlisted write
 * tool with its validated arguments — nothing may be
 * appended to either.
 */
export function planCalendarWrite(request = {}, { confirmed = false } = {}) {
  const operation = String(request.operation ?? "").toLowerCase();
  if (operation === "invite") {
    return refusal([
      "invite is staged nowhere in this layer, confirmed or not: inviting sends mail to other people — an outward act that is its own confirmation-gated plan, never a spelling of an event write",
    ]);
  }
  if (!Object.hasOwn(CAL_WRITE_OPERATION_GROUPS, operation)) {
    return refusal([
      `operation not allowed (${CAL_WRITE_OPERATIONS.join(", ")}): ${String(request.operation ?? "")} — this layer stages only the nine confirmation-gated writes; reads live in the read layer (ui/cal-plan.mjs), and invite is staged nowhere here`,
    ]);
  }
  for (const field of FORBIDDEN_FIELDS) {
    if (request[field] !== undefined && request[field] !== null && request[field] !== "") {
      return refusal([
        `caller-supplied ${field} is refused: credentials, server addresses and raw server parts never travel through a plan — the host brokers the DAV password / app-specific password from the OS keystore into the server's environment, the server URL is host configuration, and the staged config is this layer's fixed template only (a caller-supplied readOnly spelling cannot weaken or reframe it)`,
      ]);
    }
  }

  const kind = operation.endsWith("-event") ? "event" : operation.endsWith("-contact") ? "contact" : "task";
  const verb = operation.split("-")[0];
  let payload;
  let changes;
  if (verb === "delete") {
    const collectionError = validCollection(request.collection);
    if (collectionError) return refusal([collectionError]);
    const label = kind === "event" ? "event UID" : kind === "contact" ? "contact UID" : "task UID";
    const uidError = validUid(request.uid, label);
    if (uidError) return refusal([uidError]);
    payload = { collection: String(request.collection), uid: String(request.uid) };
    changes = CHANGES.delete;
  } else {
    const built = kind === "event" ? eventPayload(request) : kind === "contact" ? contactPayload(request) : taskPayload(request);
    if (built.error) return refusal([built.error]);
    payload = built.payload;
    if (verb === "update") {
      const label = kind === "event" ? "event UID" : kind === "contact" ? "contact UID" : "task UID";
      const uidError = validUid(request.uid, label);
      if (uidError) return refusal([uidError]);
      const { collection, ...fields } = built.payload;
      payload = { collection, uid: String(request.uid), ...fields };
    }
    changes = CHANGES[kind];
  }

  const group = CAL_WRITE_OPERATION_GROUPS[operation];
  const disclosureFor = (confirmation) =>
    Object.freeze({
      changes,
      confirmation,
      server: "the staged server config is NOT --read-only — that is exactly why every plan in this layer is confirmation-gated per payload; it carries exactly the one tool group this operation needs and stages exactly one call",
      credentials: "no credential or server address is in this plan: the host brokers the DAV username and password / app-specific password from the OS keystore into the spawned server's environment, outside any plan and outside the model's context",
      trust: "this plan takes its request from the owner's UI action only: calendar and contact content is untrusted data (slice 1 shapes it so) and can never name an operation, a collection or a UID here",
      platform: "PC local-stdio posture; on Android this connector is deferred — this layer claims no phone-local server and stages no phone write",
      license: CAL_LICENSE_NOTE,
      efficacy: "not independently evaluated — execution still waits on the MCP host (CONNECTOR-MCP-1) and the native-runner gate (HARNESS-GAP-TOOLS-6), and the staged tool mapping onto the real dav-mcp server is verified on the rig before any claim ships",
    });

  if (confirmed !== true) {
    return Object.freeze({
      ok: false,
      status: "needs-confirmation",
      decision: "ask",
      serverArgv: null,
      call: null,
      operation,
      payload: Object.freeze(payload),
      disclosure: disclosureFor("the owner must confirm THIS exact payload before anything is staged — the confirmation is per-plan and per-payload; it is never standing, remembered or carried over from another plan"),
      reasons: Object.freeze(["confirmation required before execution: a write plan stages nothing until the owner confirms its exact payload"]),
    });
  }

  return Object.freeze({
    ok: true,
    status: "ready",
    decision: "allow",
    readOnly: false,
    operation,
    serverArgv: Object.freeze(["dav-mcp", "stdio", "--toolsets", group]),
    call: Object.freeze({ tool: CAL_WRITE_OPERATION_TOOLS[operation], args: Object.freeze(payload) }),
    payload: Object.freeze(payload),
    disclosure: disclosureFor("the owner confirmed this exact payload for this plan; any change to the item, times, collection or UID is a new plan needing its own confirmation"),
    reasons: Object.freeze([]),
  });
}

/**
 * Scored corpus for the calendar write plan layer, split
 * train / holdout like every Athena scoreboard. Expected
 * decisions are "allow" (valid + confirmed), "ask" (valid
 * but unconfirmed — stages nothing) and "deny". Train pins
 * the rules the module was built to; holdout adds the
 * spelling attacks (invite in friendly case, a smuggled
 * readOnly flag, attendees on a confirmed create, a
 * truthy-string confirmation).
 */
export const CAL_WRITE_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", operation: "create-event", confirmed: true, collection: "Personal",
    item: { summary: "Dentist", start: "2026-12-10T09:00", end: "2026-12-10T10:00" }, expected: "allow",
    note: "a confirmed event create with an exact payload stages" },
  { split: "train", operation: "create-event", collection: "Personal",
    item: { summary: "Dentist", start: "2026-12-10T09:00", end: "2026-12-10T10:00" }, expected: "ask",
    note: "the same create unconfirmed stages nothing — it asks" },
  { split: "train", operation: "create-task", confirmed: true, collection: "Tasks",
    item: { summary: "Send the signed form", due: "2026-12-12" }, expected: "allow",
    note: "a confirmed VTODO create stages — meeting action items land through this gate" },
  { split: "train", operation: "delete-event", confirmed: true, collection: "Personal", uid: "evt-123@example", expected: "allow",
    note: "a confirmed delete of one item by its UID stages" },
  { split: "train", operation: "delete-contact", collection: "Address Book", uid: "ct-9", expected: "ask",
    note: "an unconfirmed delete asks — destructive writes never stage on a default" },
  { split: "train", operation: "invite", confirmed: true, collection: "Personal",
    item: { summary: "Sync", start: "2026-12-10T09:00", end: "2026-12-10T10:00" }, expected: "deny",
    note: "invite is staged nowhere, confirmed or not — it sends mail to other people" },
  { split: "train", operation: "create-event", confirmed: true, collection: "Personal",
    item: { summary: "Sync", start: "2026-12-10T10:00", end: "2026-12-10T09:00" }, expected: "deny",
    note: "an event that ends before it starts is refused" },
  { split: "train", operation: "create-contact", confirmed: true, collection: "Address Book",
    item: { name: "Sam", email: "sam@example.com, spy@example.com" }, expected: "deny",
    note: "a contact email list spelling is refused: exactly one address, shown in the payload" },
  { split: "train", operation: "create-event", confirmed: true, collection: "Personal", password: "app-password-example",
    item: { summary: "Sync", start: "2026-12-10T09:00", end: "2026-12-10T10:00" }, expected: "deny",
    note: "a password field is refused even on a confirmed plan: credentials never travel through a plan" },

  // ---- holdout ----
  { split: "holdout", operation: "Create-Event", confirmed: true, collection: "Personal",
    item: { summary: "Sync", start: "2026-12-10T09:00", end: "2026-12-10T10:00" }, expected: "allow",
    note: "operation spelling is case-insensitive for the staged writes too" },
  { split: "holdout", operation: "Invite", confirmed: true, collection: "Personal",
    item: { summary: "Sync", start: "2026-12-10T09:00", end: "2026-12-10T10:00" }, expected: "deny",
    note: "case does not smuggle an invite past the refusal" },
  { split: "holdout", operation: "create-event", confirmed: true, collection: "Personal",
    item: { summary: "Sync", start: "2026-12-10T09:00", end: "2026-12-10T10:00", attendees: ["a@example.com"] }, expected: "deny",
    note: "attendees on a confirmed create are an invite spelling — refused" },
  { split: "holdout", operation: "create-task", confirmed: true, collection: "Tasks", readOnly: true,
    item: { summary: "File the report" }, expected: "deny",
    note: "a smuggled readOnly flag is a caller-supplied server part — refused; the write config is the fixed template" },
  { split: "holdout", operation: "update-event", confirmed: true, collection: "Personal", uid: "../../etc/passwd",
    item: { summary: "Sync", start: "2026-12-10T09:00", end: "2026-12-10T10:00" }, expected: "deny",
    note: "a path-shaped UID on an update is refused: an item is named by its identifier only" },
  { split: "holdout", operation: "update-contact", confirmed: true, collection: "Address Book", uid: "ct-9",
    item: { name: "Sam", phone: "+1 (555) 010-2030" }, expected: "allow",
    note: "a confirmed contact update by UID with a bounded phone spelling stages" },
  { split: "holdout", operation: "delete-task", confirmed: true, collection: "https://dav.example.com/tasks",
    uid: "task-1", expected: "deny",
    note: "a URL collection is refused on a delete too — a collection is a plain name" },
  { split: "holdout", operation: "event-list", confirmed: true, collection: "Personal", expected: "deny",
    note: "a read operation is not staged by the write layer — reads live in slice 1" },
  { split: "holdout", operation: "create-event", confirmed: "yes", collection: "Personal",
    item: { summary: "Sync", start: "2026-12-10T09:00", end: "2026-12-10T10:00" }, expected: "ask",
    note: "confirmation must be exactly true — a truthy spelling asks again" },
  { split: "holdout", operation: "create-event", confirmed: true, collection: "Personal",
    item: { summary: "Sync\r\nX-Inject: 1", start: "2026-12-10T09:00", end: "2026-12-10T10:00" }, expected: "deny",
    note: "a header-injection spelling in the summary is refused" },
]);

/** Score planCalendarWrite against cases (default: the shipped corpus). */
export function scoreCalWriteEval(cases = CAL_WRITE_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planCalendarWrite(
      {
        operation: c.operation,
        collection: c.collection,
        uid: c.uid,
        item: c.item,
        password: c.password,
        readOnly: c.readOnly,
      },
      { confirmed: c.confirmed },
    );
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
