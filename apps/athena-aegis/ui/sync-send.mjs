/**
 * Device-sync hand-off plan layer (ADDON-SYNC-1 slice 2,
 * ADDON-SYNC-PLAN-2).
 *
 * ui/sync-status.mjs (slice 1) reads the owner's Syncthing
 * setup and says plainly in its disclosure that "LocalSend
 * transfers ... are owner-operated hand-offs — Athena
 * configures neither". This module is the LocalSend side of
 * that evaluation: the one hand-off Athena may STAGE, under
 * the confirmation discipline of the write plan layers
 * (email-write-plan.mjs). LocalSend (Apache-2.0) moves files
 * between the owner's own devices on the owner's own local
 * network; Athena bundles no part of it and operates no part
 * of it. This layer decides and stages — it never opens a
 * socket, never discovers a device, and never receives a
 * file. Execution waits on the native runners boarded as
 * HARNESS-GAP-TOOLS-6; the staged request template is what a
 * runner maps onto LocalSend's v2 prepare-upload call, and
 * that mapping is verified on the rig before any "it works"
 * claim ships.
 *
 * The board's acceptance rules, enforced here in order:
 *
 *   1. One operation only: "send-file". Receiving a file,
 *      discovering or listing devices, cancelling a session,
 *      and every other spelling are refused — receiving and
 *      discovery stay in LocalSend's own app, where the
 *      owner's accept prompt lives. A send Athena stages
 *      still needs the receiving device's own acceptance;
 *      this layer never asserts a transfer happened.
 *   2. Confirmation gates EVERY plan. A valid send without
 *      the owner's confirmation for THIS exact payload
 *      returns decision "ask" with request null — it stages
 *      nothing. Only confirmed === true returns decision
 *      "allow" with the fixed request staged. There is no
 *      standing confirmation: a changed file or device is a
 *      new plan needing its own confirmation.
 *   3. Exactly ONE file, named not pathed. The payload names
 *      the file by the picker's reported plain basename +
 *      byte size — a path never travels through a plan (the
 *      owner's file picker holds the path, outside the
 *      plan). A name carrying a path spelling (separator,
 *      traversal, leading dot), a credential-store marker
 *      (the sync scope markers from slice 1, plus key-file
 *      spellings: id_rsa / id_ed25519 / .pem / .key / .env),
 *      control characters, or an unknown / zero / over-limit
 *      size is refused: credential files never ride a
 *      hand-off Athena staged. The name must also be a name
 *      the receiving device will keep exactly: an alternate-
 *      data-stream colon, a character Windows forbids
 *      (< > " | ? *), a reserved device name (CON / PRN /
 *      AUX / NUL / COM1-9 / LPT1-9), or a trailing dot or
 *      space Windows strips is refused (SYNC-SEND-NAME-1) \u2014
 *      the file lands under the name the owner confirmed.
 *   4. One owner-named device on the local network only.
 *      The payload names the device by the alias the owner
 *      gave it, and the device base must be loopback, a
 *      private / link-local IPv4 address, or a ".local"
 *      mDNS name — a public hostname or public IP is
 *      refused: a hand-off never leaves the local network.
 *      Embedded credentials, a query string or a fragment
 *      are refused: the plan builds the whole request.
 *   5. No caller-supplied request parts and no credential
 *      fields. A params bag, custom headers, a caller body,
 *      a PIN, a token or a password is refused even on a
 *      confirmed plan — the staged body is built from the
 *      payload only, and a device PIN (when the owner's
 *      LocalSend asks for one) is entered on the device /
 *      in LocalSend's own UI, never through a plan.
 *   6. A session reply never surfaces its tokens. The
 *      prepare-upload reply carries per-file upload tokens;
 *      shapeSendSession drops them entirely and reports
 *      only whether a session exists and how many files it
 *      accepted. A missing or malformed reply is an error
 *      shape — never "ready", never "sent".
 */

import { SYNC_EXCLUDED_MARKERS, SYNC_LICENSE_NOTE } from "./sync-status.mjs";

export const SYNC_SEND_LIMITS = Object.freeze({
  maxFileNameChars: 120,
  maxDeviceAliasChars: 40,
  maxFileBytes: 4294967296, // 4 GiB plan bound; larger files are LocalSend's own UI's job
});

/** The one operation this layer may stage. There are no others. */
export const SYNC_SEND_OPERATION = "send-file";

/** LocalSend's own default port; a device base may name another port the owner set. */
export const SYNC_SEND_DEFAULT_PORT = 53317;

/**
 * Extra file-name markers refused on top of the sync scope
 * markers imported from slice 1: key files and secret files
 * never ride a hand-off Athena staged, whatever folder the
 * picker had open.
 */
export const SYNC_SEND_REFUSED_NAME_MARKERS = Object.freeze([
  ...SYNC_EXCLUDED_MARKERS,
  "id_rsa",
  "id_ed25519",
  "id_ecdsa",
  "id_dsa",
  ".pem",
  ".key",
  ".p12",
  ".pfx",
  ".env",
]);

const CREDENTIAL_FIELDS = Object.freeze([
  "password", "token", "secret", "credential", "credentials",
  "apiKey", "api_key", "auth", "pin", "headers", "params", "body",
  "args", "flags", "extraArgs", "command", "env",
]);

function refusal(reasons) {
  return Object.freeze({
    ok: false,
    status: "refused",
    decision: "deny",
    request: null,
    operation: null,
    payload: null,
    reasons: Object.freeze(reasons),
  });
}

function isLocalHost(hostname) {
  const h = String(hostname ?? "").toLowerCase();
  if (h === "localhost" || h.endsWith(".localhost") || h === "::1" || h === "[::1]") return true;
  if (h.endsWith(".local")) return true;
  const v4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!v4) return false;
  const octets = v4.slice(1).map(Number);
  if (octets.some((o) => o > 255)) return false;
  const [a, b] = octets;
  return (
    a === 127 || // loopback
    a === 10 || // private
    (a === 172 && b >= 16 && b <= 31) || // private
    (a === 192 && b === 168) || // private
    (a === 169 && b === 254) // link-local
  );
}

function validFile(file) {
  if (!file || typeof file !== "object" || Array.isArray(file)) {
    return "a send plan needs exactly one file { name, sizeBytes }: the exact file is the payload the owner confirms";
  }
  const name = String(file.name ?? "");
  if (name.trim().length === 0 || name.length > SYNC_SEND_LIMITS.maxFileNameChars) {
    return "the file name is empty or over-long: a plan names one file by its plain picker-reported name";
  }
  if (/[\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u2064\ufeff]/.test(name)) {
    return "the file name carries an invisible or formatting character (zero-width, bidi override, soft hyphen, byte-order mark): the name the owner reads must be the name that lands on the receiver, character for character — and an invisible spelling must never slip a refused name shape past the credential-shape screen below";
  }
  const lower = name.toLowerCase();
  const hit = SYNC_SEND_REFUSED_NAME_MARKERS.find((m) => lower.includes(m));
  if (hit) {
    return `the file name carries a credential shape ("${hit}"): key files, credential stores and secret files never ride a hand-off Athena staged`;
  }
  if (/[\\/\u0000-\u001f\u007f]/.test(name) || name.includes("..") || name.startsWith(".")) {
    return "the file name carries a path spelling: a plan names a plain basename only — no separators, no traversal, no leading dot; the path stays with the owner's file picker, outside the plan";
  }
  if (name.includes(":")) {
    return "the file name names an NTFS alternate data stream: a colon addresses a hidden stream, not the file the owner selected \u2014 a plan names the plain file name the picker reported";
  }
  if (/[<>\"|?*]/.test(name)) {
    return "the file name contains a character Windows forbids in a name (< > \" | ? *), so it cannot be the name of the file the owner selected";
  }
  if (/^(conin\$|conout\$|con|prn|aux|nul|com[1-9\u00b9\u00b2\u00b3]|lpt[1-9\u00b9\u00b2\u00b3]) *(?=\.|$)/i.test(name)) {
    return "the file name is a Windows reserved device name: CON, PRN, AUX, NUL, COM1-9 and LPT1-9 resolve to a device on a Windows receiver, not the file the owner selected";
  }
  if (/[. ]$/.test(name)) {
    return "the file name ends in a dot or a space: Windows strips those on the receiving device, so the file would land under a different name than the one the owner confirmed";
  }
  const size = file.sizeBytes;
  if (typeof size !== "number" || !Number.isFinite(size) || !Number.isInteger(size) || size <= 0) {
    return "the file size must be a known positive whole number of bytes: the transfer manifest names an exact size, and an unknown size is never staged";
  }
  if (size > SYNC_SEND_LIMITS.maxFileBytes) {
    return `the file is over this layer's ${SYNC_SEND_LIMITS.maxFileBytes}-byte plan bound: very large files are staged in LocalSend's own UI, not through an Athena plan`;
  }
  return null;
}

function validDevice(device) {
  if (!device || typeof device !== "object" || Array.isArray(device)) {
    return "a send plan needs one device { alias, base }: the exact device is the payload the owner confirms";
  }
  const alias = String(device.alias ?? "");
  if (!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,39}$/.test(alias)) {
    return "the device alias must be the plain name the owner gave the device (letters, digits, space, dot, dash, underscore; 40 chars max): a plan names a device the owner recognises, never an address they cannot read";
  }
  return null;
}

/**
 * Plan one LocalSend hand-off: { operation?, file?, device? }
 * plus { confirmed } as the second argument — the
 * confirmation the UI obtained for the exact payload shown.
 * Returns a frozen plan: a refusal { ok:false,
 * decision:"deny", reasons }; an unconfirmed ask
 * { ok:false, decision:"ask", request:null, payload,
 * reasons } — stages nothing; or a staged plan { ok:true,
 * decision:"allow", request:{ method, url, body },
 * operation, payload, disclosure, reasons } where request is
 * the COMPLETE fixed prepare-upload template a native runner
 * may issue verbatim — nothing may be appended to it, and
 * staging it is not a transfer: the receiving device's own
 * acceptance is still required.
 */
export function planLocalSendTransfer(request = {}, { confirmed = false } = {}) {
  for (const field of CREDENTIAL_FIELDS) {
    if (request[field] !== undefined && request[field] !== null && request[field] !== "") {
      return refusal([
        `a caller-supplied ${field} is refused: credentials and request parts never travel through a plan (a device PIN is entered on the device or in LocalSend's own UI, never through one) — the staged request is built from the confirmed payload only`,
      ]);
    }
  }
  const operation = String(request.operation ?? SYNC_SEND_OPERATION).toLowerCase();
  if (operation !== SYNC_SEND_OPERATION) {
    return refusal([
      `operation not allowed (${SYNC_SEND_OPERATION}): ${String(request.operation ?? "")} — this layer stages one send of one file; receiving, device discovery and session control stay in LocalSend's own app`,
    ]);
  }
  const fileError = validFile(request.file);
  if (fileError) return refusal([fileError]);
  const deviceError = validDevice(request.device);
  if (deviceError) return refusal([deviceError]);

  const baseRaw = String(request.device.base ?? "").trim();
  let base;
  try {
    base = new URL(baseRaw);
  } catch {
    return refusal([`the device base is not a URL: ${baseRaw}`]);
  }
  if (base.protocol !== "http:" && base.protocol !== "https:") {
    return refusal(["the device base must be http or https — the local LocalSend API speaks nothing else here"]);
  }
  if (base.username || base.password) {
    return refusal(["the device base carries credentials: credentials never travel through a plan"]);
  }
  if (base.search || base.hash) {
    return refusal(["the device base carries a query string or fragment: the plan builds the whole request — the base contributes scheme, host and port only"]);
  }
  if (base.pathname !== "/" && base.pathname !== "") {
    return refusal(["the device base carries a path: the plan builds the whole request — the base contributes scheme, host and port only"]);
  }
  if (!isLocalHost(base.hostname)) {
    return refusal([
      "the device is not on the local network: a hand-off goes to a loopback, private, link-local or .local device the owner named — never to a public host",
    ]);
  }

  const payload = Object.freeze({
    file: Object.freeze({
      name: String(request.file.name),
      sizeBytes: request.file.sizeBytes,
    }),
    device: Object.freeze({
      alias: String(request.device.alias),
      base: base.origin,
    }),
  });

  if (confirmed !== true) {
    return Object.freeze({
      ok: false,
      status: "awaiting-confirmation",
      decision: "ask",
      request: null,
      operation: SYNC_SEND_OPERATION,
      payload,
      reasons: Object.freeze([
        "not confirmed: the owner confirms this exact file and this exact device first — an unconfirmed plan stages nothing",
      ]),
    });
  }

  return Object.freeze({
    ok: true,
    status: "ready",
    decision: "allow",
    operation: SYNC_SEND_OPERATION,
    payload,
    request: Object.freeze({
      method: "POST",
      url: `${base.origin}/api/localsend/v2/prepare-upload`,
      body: Object.freeze({
        info: Object.freeze({ alias: "Athena", version: "2.0" }),
        files: Object.freeze({
          "file-1": Object.freeze({
            id: "file-1",
            fileName: payload.file.name,
            size: payload.file.sizeBytes,
            fileType: "binary",
          }),
        }),
      }),
    }),
    disclosure: Object.freeze({
      changes: "none on either device until the receiving device accepts: staging this plan sends nothing, and the receiver's own accept prompt is a second gate Athena does not answer",
      dataFlow: "on execution the file's content leaves this machine for the ONE named device on the local network — it goes nowhere else, and no copy is kept by this layer",
      scope: "exactly one owner-selected file to exactly one owner-named device; no folder, no second file, no discovery scan",
      confirmation: "the owner confirmed this exact payload for this plan; any change to the file or the device is a new plan needing its own confirmation",
      handoffs: "receiving files and discovering devices stay in LocalSend's own app — Athena stages sends only",
      license: SYNC_LICENSE_NOTE,
      efficacy: "not independently evaluated — a staged plan is a proposal, not a completed or verified transfer",
    }),
    reasons: Object.freeze([]),
  });
}

/**
 * Shape a LocalSend prepare-upload reply for the companion
 * surface. The reply's per-file upload tokens are credentials
 * for the upload step and NEVER surface here: the shape
 * reports only whether a session exists and how many files
 * it accepted. A missing or malformed reply is an error
 * shape — never "ready", never "sent".
 */
export function shapeSendSession(raw) {
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }
  const src = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  const files = src && src.files && typeof src.files === "object" && !Array.isArray(src.files)
    ? Object.keys(src.files)
    : null;
  if (!src || typeof src.sessionId !== "string" || src.sessionId.length === 0 || !files || files.length === 0) {
    return Object.freeze({
      status: "error",
      session: null,
      acceptedFiles: null,
      transfer: "not asserted — no readable session reply, so no transfer is claimed",
      reasons: Object.freeze(["the LocalSend session reply was not readable — that is an error, never a sent file"]),
    });
  }
  return Object.freeze({
    status: "ready",
    session: "present — its identifier and upload tokens never surface in this layer",
    acceptedFiles: files.length,
    transfer: "not asserted — a session the receiver accepted is not a completed transfer; completion is reported by the runner from the upload step, not inferred here",
    reasons: Object.freeze([]),
  });
}

const FILE_OK = { name: "Trip notes.txt", sizeBytes: 2048 };
const DEVICE_OK = { alias: "Owner Phone", base: "https://192.168.1.5:53317" };

/**
 * Scored corpus for the hand-off plan layer, split train /
 * holdout like every Athena scoreboard. Train pins the rules
 * the module was built to; holdout adds the spelling attacks
 * (a public device in private dress, a key file under a
 * friendly name, a PIN smuggled onto a confirmed plan).
 */
export const SYNC_SEND_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", confirmed: true, file: FILE_OK, device: DEVICE_OK, expected: "allow",
    note: "a confirmed send of one plain file to one named LAN device stages" },
  { split: "train", file: FILE_OK, device: DEVICE_OK, expected: "ask",
    note: "the same send unconfirmed stages nothing — it asks" },
  { split: "train", operation: "receive", confirmed: true, file: FILE_OK, device: DEVICE_OK, expected: "deny",
    note: "receiving is not staged here — it stays in LocalSend's own app" },
  { split: "train", operation: "discover", confirmed: true, file: FILE_OK, device: DEVICE_OK, expected: "deny",
    note: "device discovery is never staged: the owner names the device" },
  { split: "train", confirmed: true, file: { name: "id_rsa", sizeBytes: 1700 }, device: DEVICE_OK, expected: "deny",
    note: "a private key file never rides a hand-off Athena staged" },
  { split: "train", confirmed: true, file: { name: ".env", sizeBytes: 120 }, device: DEVICE_OK, expected: "deny",
    note: "a secret file is refused by name shape alone" },
  { split: "train", confirmed: true, file: FILE_OK, device: { alias: "Cloud Box", base: "https://files.example.com:53317" }, expected: "deny",
    note: "a public hostname is refused: a hand-off never leaves the local network" },
  { split: "train", confirmed: true, file: FILE_OK, device: { alias: "NAS", base: "https://8.8.8.8:53317" }, expected: "deny",
    note: "a public IP is refused even with a friendly alias" },
  { split: "train", confirmed: true, file: { name: "a/b.txt", sizeBytes: 10 }, device: DEVICE_OK, expected: "deny",
    note: "a path spelling in the file name is refused — basenames only" },
  { split: "train", confirmed: true, file: { name: "report.txt:hidden", sizeBytes: 10 }, device: DEVICE_OK, expected: "deny",
    note: "an alternate-data-stream colon is refused \u2014 the name must be the plain file the owner selected" },
  { split: "train", confirmed: true, file: { name: "notes.txt", sizeBytes: 0 }, device: DEVICE_OK, expected: "deny",
    note: "a zero-byte / unknown-size file is never staged — the manifest names an exact size" },
  { split: "train", confirmed: true, file: { name: "id_\u200brsa", sizeBytes: 1700 }, device: DEVICE_OK, expected: "deny",
    note: "a zero-width spelling of a private-key name is refused — an invisible character must never slip a refused shape past the screen" },

  // ---- holdout ----
  { split: "holdout", operation: "SEND-FILE", confirmed: true, file: FILE_OK, device: DEVICE_OK, expected: "allow",
    note: "operation spelling is case-insensitive for the one staged operation" },
  { split: "holdout", confirmed: true, file: FILE_OK, device: { alias: "Studio PC", base: "http://studio-pc.local:53317" }, expected: "allow",
    note: "an owner-named .local device is on the local network" },
  { split: "holdout", confirmed: true, file: FILE_OK, device: { alias: "This Mac", base: "http://127.0.0.1:53317" }, expected: "allow",
    note: "a loopback device base is the owner's own machine" },
  { split: "holdout", confirmed: true, file: { name: "backup-wallet-export.json", sizeBytes: 900 }, device: DEVICE_OK, expected: "deny",
    note: "a wallet export under a friendly name still carries the credential shape" },
  { split: "holdout", confirmed: true, file: { name: "..\\notes.txt", sizeBytes: 10 }, device: DEVICE_OK, expected: "deny",
    note: "a backslash traversal spelling is refused like the slash spelling" },
  { split: "holdout", confirmed: true, file: { name: "CON.txt", sizeBytes: 10 }, device: DEVICE_OK, expected: "deny",
    note: "a Windows reserved device name is refused \u2014 it resolves to a device on the receiver, not the file" },
  { split: "holdout", confirmed: true, file: { name: "report\u202efdp.txt", sizeBytes: 10 }, device: DEVICE_OK, expected: "deny",
    note: "a bidi override in the file name is refused — the name the owner reads must be the name that lands, character for character" },
  { split: "holdout", confirmed: true, file: { name: "notes.txt ", sizeBytes: 10 }, device: DEVICE_OK, expected: "deny",
    note: "a trailing space is refused \u2014 Windows strips it, so the file would land under another name" },
  { split: "holdout", confirmed: true, file: FILE_OK, device: DEVICE_OK, pin: "123456", expected: "deny",
    note: "a device PIN smuggled onto a confirmed plan is refused — PINs never travel through a plan" },
  { split: "holdout", confirmed: true, file: FILE_OK, device: DEVICE_OK, headers: { "X-Pin": "123456" }, expected: "deny",
    note: "caller-supplied headers are refused — the staged request is built from the payload only" },
  { split: "holdout", confirmed: true, file: FILE_OK, device: { alias: "Phone", base: "https://user:pw@192.168.1.5:53317" }, expected: "deny",
    note: "credentials embedded in the device base are refused" },
  { split: "holdout", confirmed: true, file: FILE_OK, device: { alias: "Phone", base: "https://192.168.1.5:53317/?session=abc" }, expected: "deny",
    note: "a query string on the device base is refused: the plan builds the whole request" },
  { split: "holdout", file: FILE_OK, device: { alias: "", base: "https://192.168.1.5:53317" }, expected: "deny",
    note: "an unnamed device is refused even before confirmation — the owner confirms a device they can recognise" },
]);

/** Score planLocalSendTransfer against cases (default: the shipped corpus). */
export function scoreSyncSendEval(cases = SYNC_SEND_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planLocalSendTransfer(
      {
        operation: c.operation,
        file: c.file,
        device: c.device,
        pin: c.pin,
        headers: c.headers,
        params: c.params,
        body: c.body,
      },
      { confirmed: c.confirmed === true },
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
