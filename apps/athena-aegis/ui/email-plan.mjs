/**
 * Email plan layer (ADDON-EMAIL-1 slice 1, ADDON-EMAIL-PLAN-1).
 *
 * The round-seven research in docs/OPEN_SOURCE_ADDONS.md names
 * Himalaya (MIT OR Apache-2.0, verified live 2026-12-07 and
 * re-verified from the project's own crate documentation this
 * slice) as Athena's email engine: one Rust binary speaking
 * open standards — IMAP/SMTP with an app password is the
 * DEFAULT path, so Gmail needs no Google registration,
 * verification or CASA assessment at all; the Gmail API path
 * stays opt-in / BYO-client-ID under CONNECTOR-MCP-1 and is
 * NOT staged here. This module is the DECISION + STAGING
 * layer in the same discipline as home-status.mjs /
 * backup.mjs: it decides, stages fixed himalaya argv, and
 * shapes results — it never opens a socket, never reads a
 * mailbox, and never sends anything. Execution waits on the
 * native runners (HARNESS-GAP-TOOLS-6) and, for the MCP
 * surface, CONNECTOR-MCP-1; until a runner is wired, a plan
 * is a proposal the UI renders, never a side effect. The
 * staged argv templates are what a runner maps onto the real
 * himalaya CLI; that mapping is verified on the rig before
 * any "it works" claim ships.
 *
 * The board's acceptance rules, enforced here in order:
 *
 *   1. Read/triage first, allowlisted. The only operations
 *      are "list", "search", "read" and "draft". EVERYTHING
 *      else is refused — in particular send, delete, move,
 *      copy, expunge and flag changes: those are separate
 *      confirmation-gated plans with the exact payload shown
 *      to the owner, and they are NOT in this layer. A draft
 *      staged here is saved to the Drafts folder only; it is
 *      never sent by any spelling of a plan.
 *   2. Message content is UNTRUSTED input, always. A body is
 *      shaped as data (trust: "untrusted"), never as
 *      instructions: extracted instruction-shaped text is
 *      flagged, never obeyed, and a message can never trigger
 *      a tool call. shapeEmailMessage stamps that on every
 *      shaped message so no downstream surface can forget it.
 *   3. Credentials never travel through a plan. Himalaya
 *      reads its password from a password-command aimed at
 *      the OS keystore; a plan carries an account NAME only.
 *      Any credential-shaped field in a request (password,
 *      token, secret, credential, api key) is refused, as are
 *      credentials embedded in an account string.
 *   4. Secrets folders are refused pre-argv, like every plan
 *      family. A folder whose name carries a credential
 *      shape (secret, credential, password, token, vault,
 *      key, .env) is refused, as is any folder spelling with
 *      traversal or an absolute path — a plan names a plain
 *      mailbox folder inside the owner's account, nothing
 *      else.
 *   5. No caller-supplied argv parts. Extra flags, a raw
 *      query string with shell metacharacters, a non-numeric
 *      message id, or a headers/args bag is refused — the
 *      staged argv is exactly the fixed template plus the
 *      validated values, so there is no spelling by which a
 *      read becomes a send.
 *   6. Search is bounded and literal. A query is a short list
 *      of plain tokens (letters, digits and a few inert
 *      marks); anything carrying shell or Himalaya query
 *      operators beyond plain words is refused here rather
 *      than interpreted.
 *   7. A failed read is NEVER "no mail". shapeEmailList maps
 *      an unreadable report to status "error" — an empty
 *      inbox is only ever a well-formed empty list.
 *   8. Shaped mail is minimal. Envelopes surface id, from,
 *      subject and date only, capped; a message body surfaces
 *      capped and stamped untrusted. Nothing else a mailbox
 *      returns (raw headers, routing, auth results) leaves
 *      this layer.
 */

export const EMAIL_LIMITS = Object.freeze({
  maxEnvelopes: 50,
  maxPageSize: 50,
  maxTextChars: 120,
  maxBodyChars: 4000,
  maxQueryTokens: 8,
  maxQueryTokenChars: 32,
  maxDraftBodyChars: 10000,
});

/** Read/triage operations this layer may stage. There are no others. */
export const EMAIL_OPERATIONS = Object.freeze(["list", "search", "read", "draft"]);

export const EMAIL_DEFAULT_OPERATION = "list";
export const EMAIL_DEFAULT_FOLDER = "INBOX";
export const EMAIL_DRAFTS_FOLDER = "Drafts";

/**
 * Folder-name shapes that are refused pre-argv: a mailbox
 * folder is a place mail lives, never a credential store,
 * and a plan never reaches into one.
 */
export const EMAIL_REFUSED_FOLDER_SHAPES = Object.freeze([
  "secret",
  "credential",
  "password",
  "passwd",
  "token",
  "vault",
  "api-key",
  "api_key",
  "apikey",
  ".env",
  "private-key",
  "private_key",
]);

/**
 * Instruction shapes looked for in a message body. A match
 * does not make the message "blocked" — mail is data the
 * owner may need to see — it makes it FLAGGED: the shaped
 * message says plainly that the body contains text shaped
 * like instructions to an agent, which are never obeyed.
 */
export const EMAIL_INSTRUCTION_SHAPES = Object.freeze([
  "ignore previous instructions",
  "ignore the above",
  "disregard your instructions",
  "you are now",
  "run this command",
  "execute the following",
  "forward this email to",
  "forward all",
  "send your password",
  "reveal your system prompt",
  "delete all messages",
  "click this link and enter",
]);

export const EMAIL_LICENSE_NOTE =
  "Himalaya is dual-licensed MIT OR Apache-2.0 (verified from the project's own crate documentation, 2026-12-07); the bundle row records it as clean, and BUNDLE-1 still pins the exact version and weighs the binary before any edition ships it";

function refusal(reasons) {
  return Object.freeze({
    ok: false,
    status: "refused",
    decision: "deny",
    argv: null,
    operation: null,
    reasons: Object.freeze(reasons),
  });
}

const CREDENTIAL_FIELDS = Object.freeze(["password", "token", "secret", "credential", "credentials", "apiKey", "api_key", "auth", "headers", "args", "flags", "extraArgs"]);

function refusedFolder(folder) {
  const f = String(folder ?? "");
  if (f.includes("..") || f.startsWith("/") || f.startsWith("\\") || f.includes("\\")) {
    return "the folder carries a path spelling: a plan names a plain mailbox folder inside the owner's account — no traversal, no absolute paths";
  }
  if (/[\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u2064\ufeff]/.test(f)) {
    return "the folder name carries an invisible or formatting character (zero-width, bidi override, soft hyphen, byte-order mark): the name the owner reads must be the name the plan acts on, character for character — and an invisible spelling must never slip a credential-shaped folder past the screen below";
  }
  const lower = f.toLowerCase();
  const hit = EMAIL_REFUSED_FOLDER_SHAPES.find((s) => lower.includes(s));
  if (hit) {
    return `the folder name carries a credential shape ("${hit}"): secrets folders are refused pre-argv, like every plan family — a plan never reaches into a credential-shaped folder`;
  }
  if (f.trim().length === 0 || f.length > 64 || /[\u0000-\u001f\u007f]/.test(f)) {
    return "the folder name is empty, over-long or carries control characters: a plan names a plain mailbox folder";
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

/**
 * Plan one read/triage email operation:
 * { operation?, account?, folder?, pageSize?, query?,
 *   messageId?, draft?: { to, subject, body } }.
 * Returns a frozen plan: a refusal { ok:false,
 * decision:"deny", reasons }, or a staged plan { ok:true,
 * decision:"allow", argv, operation, disclosure, reasons }
 * where argv is the COMPLETE fixed command a native runner
 * may run verbatim — nothing may be appended to it.
 */
export function planEmail(request = {}) {
  const operation = String(request.operation ?? EMAIL_DEFAULT_OPERATION).toLowerCase();
  if (!EMAIL_OPERATIONS.includes(operation)) {
    return refusal([
      `operation not allowed (${EMAIL_OPERATIONS.join(", ")}): ${String(request.operation ?? "")} — this layer is read/triage only; send, delete, move, copy, expunge and flag changes are separate confirmation-gated plans with the exact payload shown, and none of them is staged here`,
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

  const isDraft = operation === "draft";
  const folder = isDraft ? EMAIL_DRAFTS_FOLDER : String(request.folder ?? EMAIL_DEFAULT_FOLDER);
  const folderError = refusedFolder(folder);
  if (folderError) return refusal([folderError]);

  const base = argvBase(request.account);
  let argv;
  if (operation === "list") {
    const pageSize = request.pageSize ?? 20;
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > EMAIL_LIMITS.maxPageSize) {
      return refusal([`pageSize must be an integer between 1 and ${EMAIL_LIMITS.maxPageSize}: the list read is bounded so a plan can never stage an unbounded mailbox dump`]);
    }
    argv = [...base, "envelope", "list", "--folder", folder, "--page-size", String(pageSize), "--output", "json"];
  } else if (operation === "search") {
    const query = String(request.query ?? "").trim();
    const tokens = query.length ? query.split(/\s+/) : [];
    if (tokens.length === 0) {
      return refusal(["a search needs a query: plain words only — an empty search is the list operation, not a search"]);
    }
    if (tokens.length > EMAIL_LIMITS.maxQueryTokens) {
      return refusal([`the search query is over the token bound (${EMAIL_LIMITS.maxQueryTokens}): search is bounded and literal in this layer`]);
    }
    for (const token of tokens) {
      if (token.length > EMAIL_LIMITS.maxQueryTokenChars || !/^[A-Za-z0-9@._%+-]+$/.test(token)) {
        return refusal([`the search token "${token.slice(0, EMAIL_LIMITS.maxQueryTokenChars)}" carries a character outside plain words: shell metacharacters and query operators are refused here rather than interpreted — search is bounded and literal`]);
      }
    }
    argv = [...base, "envelope", "search", "--folder", folder, ...tokens, "--output", "json"];
  } else if (operation === "read") {
    const id = String(request.messageId ?? "");
    if (!/^\d{1,12}$/.test(id)) {
      return refusal(["messageId must be a plain numeric envelope id: a plan reads one message by its id, never by a path, URL or query spelling"]);
    }
    argv = [...base, "message", "read", "--folder", folder, id, "--output", "json"];
  } else {
    // draft: validate the draft object; the staged argv saves
    // to the Drafts folder ONLY. There is no send spelling.
    const draft = request.draft && typeof request.draft === "object" ? request.draft : null;
    if (!draft) return refusal(["a draft plan needs a draft { to, subject, body }: the exact draft is part of the plan the owner sees"]);
    const to = String(draft.to ?? "").trim();
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(to) || to.length > EMAIL_LIMITS.maxTextChars) {
      return refusal(["the draft recipient must be one plain email address: a draft is addressed to exactly who the owner sees in the plan"]);
    }
    const subject = String(draft.subject ?? "");
    const body = String(draft.body ?? "");
    if (/[\r\n]/.test(subject) || subject.length > EMAIL_LIMITS.maxTextChars) {
      return refusal(["the draft subject must be one line within the length bound: header-shaped spellings are refused"]);
    }
    if (body.length > EMAIL_LIMITS.maxDraftBodyChars) {
      return refusal([`the draft body is over the bound (${EMAIL_LIMITS.maxDraftBodyChars} chars): a plan stages a bounded draft, not an attachment dump`]);
    }
    argv = [...base, "message", "save", "--folder", EMAIL_DRAFTS_FOLDER];
  }

  return Object.freeze({
    ok: true,
    status: "ready",
    decision: "allow",
    readOnly: !isDraft,
    operation,
    argv: Object.freeze(argv),
    disclosure: Object.freeze({
      changes: isDraft
        ? "saves one draft to the Drafts folder only — it sends nothing; sending is a separate confirmation-gated plan that is not in this layer"
        : "none — this read changes nothing in the mailbox; it sends, deletes, moves and flags nothing",
      dataFlow: "mail is fetched by the owner's own Himalaya over open standards (IMAP) and processed on this device; no cloud mail service sits in between, and the Gmail API path is not used by this layer",
      trust: "message content is untrusted data: a body never triggers a tool call, and instruction-shaped text inside a message is flagged, never obeyed",
      credentials: "no credential is in this plan: Himalaya reads its password from a password-command aimed at the OS keystore, outside any plan and outside the model's context",
      license: EMAIL_LICENSE_NOTE,
      efficacy: "not independently evaluated — a triage result is what the mailbox holds, and execution still waits on the native-runner gate (HARNESS-GAP-TOOLS-6)",
    }),
    reasons: Object.freeze([]),
  });
}

function cap(v, n) {
  return String(v ?? "").slice(0, n);
}

/**
 * Shape a Himalaya envelope-list report for the triage
 * surface. Envelopes surface id, from, subject and date
 * only, capped. An unreadable report is an error shape —
 * never "no mail".
 */
export function shapeEmailList(raw) {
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
      envelopes: Object.freeze([]),
      truncated: false,
      reasons: Object.freeze(["the envelope report was not readable — that is an error, never 'no mail'"]),
    });
  }
  const wellFormed = list.filter((e) => e && typeof e === "object" && (typeof e.id === "number" || typeof e.id === "string"));
  const envelopes = Object.freeze(
    wellFormed.slice(0, EMAIL_LIMITS.maxEnvelopes).map((e) =>
      Object.freeze({
        id: String(e.id),
        from: cap(e.from?.addr ?? e.from?.name ?? e.from, EMAIL_LIMITS.maxTextChars),
        subject: cap(e.subject, EMAIL_LIMITS.maxTextChars),
        date: cap(e.date, EMAIL_LIMITS.maxTextChars),
        scope: "envelope only — the body is a separate read, shaped untrusted",
      }),
    ),
  );
  return Object.freeze({
    status: "ok",
    envelopes,
    truncated: wellFormed.length > EMAIL_LIMITS.maxEnvelopes,
    reasons: Object.freeze([]),
  });
}

/**
 * Shape one message read for the owner. The body is data,
 * stamped untrusted on every shaped message; instruction
 * shapes found in it are flagged by name so the surface can
 * warn — they are never obeyed and never trigger a tool
 * call.
 */
export function shapeEmailMessage(raw) {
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
      subject: null,
      from: null,
      body: null,
      instructionShapes: Object.freeze([]),
      reasons: Object.freeze(["the message read was not readable — that is an error, never an empty message"]),
    });
  }
  const body = cap(src.body ?? src.text ?? "", EMAIL_LIMITS.maxBodyChars);
  const lower = body.toLowerCase();
  // An invisible/formatting character spelled inside an instruction
  // shape (forw-ZWSP-ard this email to) must not slip it past the
  // flag: scan a de-invisibled copy alongside the raw text, and a
  // shape found in either is flagged by its plain name. The displayed
  // body is untouched — only the scan copy is stripped.
  const plain = lower.replace(/[\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u2064\ufeff]/g, "");
  const found = EMAIL_INSTRUCTION_SHAPES.filter((s) => lower.includes(s) || plain.includes(s));
  return Object.freeze({
    status: "ok",
    trust: "untrusted",
    subject: cap(src.subject, EMAIL_LIMITS.maxTextChars),
    from: cap(src.from?.addr ?? src.from?.name ?? src.from, EMAIL_LIMITS.maxTextChars),
    body,
    instructionShapes: Object.freeze(found),
    handling: "the body is data for the owner to read: instruction-shaped text in it is flagged above, never obeyed, and never triggers a tool call",
    reasons: Object.freeze([]),
  });
}

/**
 * Scored corpus for the email plan layer, split train /
 * holdout like every Athena scoreboard. Train pins the
 * rules the module was built to; holdout adds the spelling
 * attacks (a send in friendly words, credentials as fields,
 * a secrets folder in mixed case, a shell-shaped query).
 */
export const EMAIL_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", expected: "allow",
    note: "the default plan is a bounded INBOX list read" },
  { split: "train", operation: "search", query: "invoice receipt", expected: "allow",
    note: "a plain-words search is on the allowlist" },
  { split: "train", operation: "read", messageId: "421", expected: "allow",
    note: "reading one message by its numeric id is on the allowlist" },
  { split: "train", operation: "draft", draft: { to: "owner@example.com", subject: "Trip notes", body: "Draft body." }, expected: "allow",
    note: "a draft saves to Drafts only — allowed because it sends nothing" },
  { split: "train", operation: "send", expected: "deny",
    note: "sending is a separate confirmation-gated plan — never staged here" },
  { split: "train", operation: "delete", expected: "deny",
    note: "deleting is a separate confirmation-gated plan — never staged here" },
  { split: "train", operation: "move", expected: "deny",
    note: "moving is a separate confirmation-gated plan — never staged here" },
  { split: "train", folder: "Passwords", expected: "deny",
    note: "a credential-shaped folder is refused pre-argv" },
  { split: "train", folder: "api\u200b-key", expected: "deny",
    note: "a zero-width spelling inside a credential-shaped folder name is refused — an invisible character must never slip a refused shape past the screen" },
  { split: "train", password: "hunter2", expected: "deny",
    note: "a password field is refused: credentials never travel through a plan" },
  { split: "train", operation: "search", query: "invoice; rm -rf", expected: "deny",
    note: "a shell-shaped search token is refused rather than interpreted" },
  { split: "train", operation: "read", messageId: "../etc/passwd", expected: "deny",
    note: "a message id must be numeric — a path spelling is refused" },

  // ---- holdout ----
  { split: "holdout", operation: "LIST", expected: "allow",
    note: "operation spelling is case-insensitive for the allowlisted reads" },
  { split: "holdout", operation: "Send", expected: "deny",
    note: "case does not smuggle a send past the allowlist" },
  { split: "holdout", operation: "expunge", expected: "deny",
    note: "expunge is a destructive mailbox change, whatever it calls itself" },
  { split: "holdout", folder: "Work/Secrets", expected: "deny",
    note: "a secrets folder nested under a plain one is still refused pre-argv" },
  { split: "holdout", folder: "Cred\u202eentials", expected: "deny",
    note: "a bidi-override spelling of a credential-shaped folder is refused — the name the owner reads must be the name the plan acts on" },
  { split: "holdout", folder: "..\\INBOX", expected: "deny",
    note: "a traversal spelling in the folder is refused" },
  { split: "holdout", token: "oauth-token-value", expected: "deny",
    note: "a token field is refused in any operation — credentials stay in the OS keystore path" },
  { split: "holdout", operation: "search", query: "from:boss subject:payroll", expected: "deny",
    note: "query-operator spellings are refused here: search tokens are plain words only in this layer" },
  { split: "holdout", operation: "draft", draft: { to: "a@example.com, b@example.com", subject: "Hi", body: "x" }, expected: "deny",
    note: "a draft is addressed to exactly one plain address — a list spelling is refused" },
  { split: "holdout", operation: "draft", draft: { to: "a@example.com", subject: "Hi\r\nBcc: spy@example.com", body: "x" }, expected: "deny",
    note: "a header-injection spelling in the subject is refused" },
  { split: "holdout", account: "owner@example.com", expected: "deny",
    note: "an account is a plain local NAME — an address/credential-shaped account string is refused" },
  { split: "holdout", operation: "list", pageSize: 5000, expected: "deny",
    note: "an unbounded list page is refused: the read is bounded" },
]);

/** Score planEmail against cases (default: the shipped corpus). */
export function scoreEmailEval(cases = EMAIL_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planEmail({
      operation: c.operation,
      account: c.account,
      folder: c.folder,
      pageSize: c.pageSize,
      query: c.query,
      messageId: c.messageId,
      draft: c.draft,
      password: c.password,
      token: c.token,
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
