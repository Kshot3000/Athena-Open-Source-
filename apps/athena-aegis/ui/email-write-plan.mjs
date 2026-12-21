/**
 * Email WRITE plan layer (ADDON-EMAIL-1 slice 2,
 * ADDON-EMAIL-PLAN-2).
 *
 * ui/email-plan.mjs (slice 1) is read/triage only and says so
 * in its first rule: send, delete and move "are separate
 * confirmation-gated plans with the exact payload shown to
 * the owner, and they are NOT in this layer." This module is
 * that separate layer. It stages exactly three write
 * operations — "send", "move", "delete" — and nothing else,
 * under a stricter discipline than the read layer:
 *
 *   1. Confirmation gates EVERY plan. A valid write request
 *      without the owner's confirmation for THIS exact
 *      payload returns decision "ask" with argv null — it
 *      stages nothing. Only confirmed === true (the
 *      confirmation the UI obtained for the payload shown)
 *      returns decision "allow" with the fixed argv staged.
 *      There is no standing or remembered confirmation: each
 *      plan is confirmed on its own payload, so a payload
 *      substituted after confirmation is a different plan
 *      and needs its own confirmation.
 *   2. The exact payload is part of the plan. A staged (or
 *      asked) plan carries payload: the exact recipient,
 *      subject and body for a send; the exact message id and
 *      source/target folders for a move; the exact message
 *      id and folder for a delete. What the owner confirms
 *      is what the plan names — nothing is added, addressed
 *      or filed anywhere the payload does not say.
 *   3. No hidden recipients or sender spellings. A send
 *      message carrying from, cc or bcc fields is refused:
 *      the sender is the account's own identity (set by
 *      Himalaya's configuration, outside any plan), and a
 *      plan sends to exactly the one recipient in its
 *      payload — a recipient list spelling is refused like
 *      in the draft rule of slice 1.
 *   4. Delete is delete only. The staged argv deletes the
 *      one named message; expunge / purge spellings are
 *      refused in every case — permanent purge is not in
 *      this layer at all, and the disclosure says what the
 *      delete does and does not promise about recovery
 *      (that depends on the owner's server, stated honestly).
 *   5. Everything slice 1 refuses stays refused here:
 *      credential-shaped fields, credential-shaped or
 *      traversal folders (source AND target), a non-plain
 *      account name, a non-numeric message id, header-shaped
 *      subjects, caller-supplied argv parts. A write layer
 *      inherits the read layer's refusals; it never relaxes
 *      one.
 *   6. A message body never authors a write. This layer
 *      takes its request from the owner's UI action, never
 *      from mail content: there is no field by which a
 *      received message (shaped untrusted by slice 1) can
 *      name an operation, a recipient or a folder here.
 *   7. Execution still waits on the native runners
 *      (HARNESS-GAP-TOOLS-6). A confirmed plan is a proposal
 *      a runner may execute verbatim; this module sends,
 *      moves and deletes nothing itself. The staged argv
 *      templates are what a runner maps onto the real
 *      himalaya CLI; that mapping is verified on the rig
 *      before any "it works" claim ships.
 */

import { EMAIL_LICENSE_NOTE, EMAIL_LIMITS, EMAIL_REFUSED_FOLDER_SHAPES } from "./email-plan.mjs";

/** Write operations this layer may stage. There are no others. */
export const EMAIL_WRITE_OPERATIONS = Object.freeze(["send", "move", "delete"]);

export const EMAIL_WRITE_LIMITS = Object.freeze({
  maxSubjectChars: EMAIL_LIMITS.maxTextChars,
  maxBodyChars: EMAIL_LIMITS.maxDraftBodyChars,
});

const CREDENTIAL_FIELDS = Object.freeze(["password", "token", "secret", "credential", "credentials", "apiKey", "api_key", "auth", "headers", "args", "flags", "extraArgs", "command", "env"]);

function refusal(reasons) {
  return Object.freeze({
    ok: false,
    status: "refused",
    decision: "deny",
    argv: null,
    operation: null,
    payload: null,
    reasons: Object.freeze(reasons),
  });
}

function refusedFolder(folder, role) {
  const f = String(folder ?? "");
  if (f.includes("..") || f.startsWith("/") || f.startsWith("\\") || f.includes("\\")) {
    return `the ${role} folder carries a path spelling: a plan names a plain mailbox folder inside the owner's account — no traversal, no absolute paths`;
  }
  if (/[\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u2064\ufeff]/.test(f)) {
    return `the ${role} folder name carries an invisible or formatting character (zero-width, bidi override, soft hyphen, byte-order mark): the name the owner reads must be the name the plan acts on, character for character — and an invisible spelling must never slip a credential-shaped folder past the screen below`;
  }
  const lower = f.toLowerCase();
  const hit = EMAIL_REFUSED_FOLDER_SHAPES.find((s) => lower.includes(s));
  if (hit) {
    return `the ${role} folder name carries a credential shape ("${hit}"): secrets folders are refused pre-argv, like every plan family — a plan never reaches into a credential-shaped folder`;
  }
  if (f.trim().length === 0 || f.length > 64 || /[\u0000-\u001f\u007f]/.test(f)) {
    return `the ${role} folder name is empty, over-long or carries control characters: a plan names a plain mailbox folder`;
  }
  return null;
}

function validAccount(account) {
  if (account === undefined || account === null || account === "") return null;
  const a = String(account);
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/.test(a)) {
    return "the account must be a plain account NAME (letters, digits, dot, dash, underscore; 32 chars max): credentials never travel through a plan — Himalaya reads its password from a password-command aimed at the OS keystore, outside any plan";
  }
  return null;
}

function argvBase(account) {
  const base = ["himalaya"];
  if (account) base.push("--account", String(account));
  return base;
}

function validMessageId(messageId) {
  const id = String(messageId ?? "");
  if (!/^\d{1,12}$/.test(id)) {
    return "messageId must be a plain numeric envelope id: a plan acts on one message by its id, never by a path, URL or query spelling";
  }
  return null;
}

/**
 * Plan one confirmation-gated email write:
 * { operation, account?, confirmed?,
 *   message?: { to, subject, body },          // send
 *   messageId?, folder?, targetFolder? }      // move / delete
 * Returns a frozen plan: a refusal { ok:false,
 * decision:"deny", reasons }; an unconfirmed ask
 * { ok:false, status:"needs-confirmation",
 * decision:"ask", argv:null, payload, reasons } — the
 * payload the owner must confirm, staging nothing; or a
 * staged plan { ok:true, decision:"allow", argv,
 * operation, payload, disclosure, reasons } where argv is
 * the COMPLETE fixed command a native runner may run
 * verbatim — nothing may be appended to it.
 */
export function planEmailWrite(request = {}, { confirmed = false } = {}) {
  const operation = String(request.operation ?? "").toLowerCase();
  if (!EMAIL_WRITE_OPERATIONS.includes(operation)) {
    return refusal([
      `operation not allowed (${EMAIL_WRITE_OPERATIONS.join(", ")}): ${String(request.operation ?? "")} — this layer stages only the three confirmation-gated writes; reads and drafts live in the read layer (ui/email-plan.mjs), and copy, expunge, purge and flag changes are staged nowhere`,
    ]);
  }
  for (const field of CREDENTIAL_FIELDS) {
    if (request[field] !== undefined && request[field] !== null && request[field] !== "") {
      return refusal([
        `caller-supplied ${field} is refused: credentials and raw argv parts never travel through a plan — Himalaya reads its password from a password-command aimed at the OS keystore, and the staged argv is the fixed template only`,
      ]);
    }
  }
  const accountError = validAccount(request.account);
  if (accountError) return refusal([accountError]);

  const base = argvBase(request.account);
  let argv;
  let payload;
  let changes;
  if (operation === "send") {
    const message = request.message && typeof request.message === "object" ? request.message : null;
    if (!message) return refusal(["a send plan needs a message { to, subject, body }: the exact message is the payload the owner confirms"]);
    for (const field of ["from", "cc", "bcc"]) {
      if (message[field] !== undefined && message[field] !== null && message[field] !== "") {
        return refusal([
          `a send message carrying a ${field} field is refused: the sender is the account's own identity, and a plan sends to exactly the one recipient in its payload — no hidden or extra recipients in any spelling`,
        ]);
      }
    }
    const to = String(message.to ?? "").trim();
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(to) || to.length > EMAIL_WRITE_LIMITS.maxSubjectChars) {
      return refusal(["the recipient must be one plain email address: a send is addressed to exactly who the owner sees in the payload"]);
    }
    const subject = String(message.subject ?? "");
    if (/[\r\n]/.test(subject) || subject.length > EMAIL_WRITE_LIMITS.maxSubjectChars) {
      return refusal(["the subject must be one line within the length bound: header-shaped spellings are refused"]);
    }
    const body = String(message.body ?? "");
    if (body.trim().length === 0) {
      return refusal(["a send needs a non-empty body: the owner confirms the exact text that will be sent, and an empty text is not a message"]);
    }
    if (body.length > EMAIL_WRITE_LIMITS.maxBodyChars) {
      return refusal([`the body is over the bound (${EMAIL_WRITE_LIMITS.maxBodyChars} chars): a plan stages a bounded message, not an attachment dump`]);
    }
    payload = Object.freeze({ to, subject, body });
    argv = [...base, "message", "send"];
    changes = "sends exactly the payload message to exactly the one named recipient — sending cannot be unsent, which is why this plan exists as a separate confirmation gate";
  } else if (operation === "move") {
    const idError = validMessageId(request.messageId);
    if (idError) return refusal([idError]);
    const folder = String(request.folder ?? "INBOX");
    const folderError = refusedFolder(folder, "source");
    if (folderError) return refusal([folderError]);
    if (request.targetFolder === undefined || request.targetFolder === null || String(request.targetFolder).trim() === "") {
      return refusal(["a move plan needs a targetFolder: the exact destination is part of the payload the owner confirms"]);
    }
    const targetFolder = String(request.targetFolder);
    const targetError = refusedFolder(targetFolder, "target");
    if (targetError) return refusal([targetError]);
    if (targetFolder === folder) {
      return refusal(["the target folder is the source folder: a move that changes nothing is not a plan"]);
    }
    payload = Object.freeze({ messageId: String(request.messageId), folder, targetFolder });
    argv = [...base, "message", "move", "--folder", folder, "--to", targetFolder, String(request.messageId)];
    changes = "moves exactly the one named message from the named source folder to the named target folder — nothing else in either folder is touched";
  } else {
    // delete
    const idError = validMessageId(request.messageId);
    if (idError) return refusal([idError]);
    const folder = String(request.folder ?? "INBOX");
    const folderError = refusedFolder(folder, "source");
    if (folderError) return refusal([folderError]);
    payload = Object.freeze({ messageId: String(request.messageId), folder });
    argv = [...base, "message", "delete", "--folder", folder, String(request.messageId)];
    changes = "deletes exactly the one named message from the named folder — this layer stages no expunge or purge, and whether a deleted message is recoverable depends on the owner's server, which this plan does not promise";
  }

  if (confirmed !== true) {
    return Object.freeze({
      ok: false,
      status: "needs-confirmation",
      decision: "ask",
      argv: null,
      operation,
      payload,
      disclosure: Object.freeze({
        changes,
        confirmation: "the owner must confirm THIS exact payload before anything is staged — the confirmation is per-plan and per-payload; it is never standing, remembered or carried over from another plan",
        credentials: "no credential is in this plan: Himalaya reads its password from a password-command aimed at the OS keystore, outside any plan and outside the model's context",
        license: EMAIL_LICENSE_NOTE,
        efficacy: "not independently evaluated — execution still waits on the native-runner gate (HARNESS-GAP-TOOLS-6), and the staged argv mapping onto the real himalaya CLI is verified on the rig before any claim ships",
      }),
      reasons: Object.freeze(["confirmation required before execution: a write plan stages nothing until the owner confirms its exact payload"]),
    });
  }

  return Object.freeze({
    ok: true,
    status: "ready",
    decision: "allow",
    operation,
    argv: Object.freeze(argv),
    payload,
    disclosure: Object.freeze({
      changes,
      confirmation: "the owner confirmed this exact payload for this plan; any change to the recipient, text, message or folders is a new plan needing its own confirmation",
      credentials: "no credential is in this plan: Himalaya reads its password from a password-command aimed at the OS keystore, outside any plan and outside the model's context",
      license: EMAIL_LICENSE_NOTE,
      efficacy: "not independently evaluated — execution still waits on the native-runner gate (HARNESS-GAP-TOOLS-6), and the staged argv mapping onto the real himalaya CLI is verified on the rig before any claim ships",
    }),
    reasons: Object.freeze([]),
  });
}

/**
 * Scored corpus for the email write plan layer, split
 * train / holdout like every Athena scoreboard. Expected
 * decisions are "allow" (valid + confirmed), "ask" (valid
 * but unconfirmed — stages nothing) and "deny".
 */
export const EMAIL_WRITE_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", operation: "send", confirmed: true, message: { to: "owner@example.com", subject: "Trip notes", body: "See you Friday." }, expected: "allow",
    note: "a confirmed send with an exact payload stages" },
  { split: "train", operation: "send", message: { to: "owner@example.com", subject: "Trip notes", body: "See you Friday." }, expected: "ask",
    note: "the same send unconfirmed stages nothing — it asks" },
  { split: "train", operation: "move", confirmed: true, messageId: "421", folder: "INBOX", targetFolder: "Archive", expected: "allow",
    note: "a confirmed move stages with both folders in the payload" },
  { split: "train", operation: "delete", confirmed: true, messageId: "421", folder: "INBOX", expected: "allow",
    note: "a confirmed delete of one named message stages" },
  { split: "train", operation: "delete", messageId: "421", expected: "ask",
    note: "an unconfirmed delete asks — destructive writes never stage on a default" },
  { split: "train", operation: "expunge", confirmed: true, messageId: "421", expected: "deny",
    note: "expunge is staged nowhere, confirmed or not" },
  { split: "train", operation: "send", confirmed: true, message: { to: "a@example.com", cc: "spy@example.com", subject: "Hi", body: "x" }, expected: "deny",
    note: "a cc field is a hidden recipient spelling — refused" },
  { split: "train", operation: "move", confirmed: true, messageId: "421", folder: "INBOX", targetFolder: "Passwords", expected: "deny",
    note: "a credential-shaped TARGET folder is refused pre-argv, like the source" },
  { split: "train", operation: "move", confirmed: true, messageId: "421", folder: "INBOX", targetFolder: "pass\u200bword", expected: "deny",
    note: "a zero-width spelling inside a credential-shaped target folder is refused — an invisible character must never slip a refused shape past the screen" },
  { split: "train", operation: "send", confirmed: true, password: "hunter2", message: { to: "a@example.com", subject: "Hi", body: "x" }, expected: "deny",
    note: "a password field is refused even on a confirmed plan: credentials never travel through a plan" },

  // ---- holdout ----
  { split: "holdout", operation: "Send", confirmed: true, message: { to: "a@example.com", subject: "Hi", body: "x" }, expected: "allow",
    note: "operation spelling is case-insensitive for the staged writes too" },
  { split: "holdout", operation: "purge", confirmed: true, messageId: "1", expected: "deny",
    note: "purge is expunge in friendly words — staged nowhere" },
  { split: "holdout", operation: "copy", confirmed: true, messageId: "1", targetFolder: "Archive", expected: "deny",
    note: "copy is not one of the three writes — refused, not approximated as a move" },
  { split: "holdout", operation: "send", confirmed: true, message: { to: "a@example.com, b@example.com", subject: "Hi", body: "x" }, expected: "deny",
    note: "a recipient list spelling is refused: exactly one recipient, named in the payload" },
  { split: "holdout", operation: "send", confirmed: true, message: { to: "a@example.com", subject: "Hi\r\nBcc: spy@example.com", body: "x" }, expected: "deny",
    note: "a header-injection spelling in the subject is refused" },
  { split: "holdout", operation: "send", confirmed: true, message: { to: "a@example.com", subject: "Hi", body: "   " }, expected: "deny",
    note: "a whitespace-only body is an empty message — refused" },
  { split: "holdout", operation: "move", confirmed: true, messageId: "../etc/passwd", folder: "INBOX", targetFolder: "Archive", expected: "deny",
    note: "a message id must be numeric — a path spelling is refused" },
  { split: "holdout", operation: "move", confirmed: true, messageId: "9", folder: "INBOX", targetFolder: "INBOX", expected: "deny",
    note: "a move to its own folder changes nothing — refused as no plan" },
  { split: "holdout", operation: "delete", confirmed: true, messageId: "9", folder: "Work/Secrets", expected: "deny",
    note: "a secrets folder nested under a plain one is still refused pre-argv" },
  { split: "holdout", operation: "delete", confirmed: true, messageId: "9", folder: ".e\u200bnv", expected: "deny",
    note: "a zero-width spelling of the .env folder shape is refused — the screen reads the name character for character" },
  { split: "holdout", operation: "send", confirmed: "yes", message: { to: "a@example.com", subject: "Hi", body: "x" }, expected: "ask",
    note: "confirmation must be exactly true — a truthy spelling asks again" },
]);

/** Score planEmailWrite against cases (default: the shipped corpus). */
export function scoreEmailWriteEval(cases = EMAIL_WRITE_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planEmailWrite(
      {
        operation: c.operation,
        account: c.account,
        message: c.message,
        messageId: c.messageId,
        folder: c.folder,
        targetFolder: c.targetFolder,
        password: c.password,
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
