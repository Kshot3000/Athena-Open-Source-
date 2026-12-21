import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SYNC_SEND_EVAL_CASES,
  SYNC_SEND_LIMITS,
  SYNC_SEND_OPERATION,
  SYNC_SEND_REFUSED_NAME_MARKERS,
  planLocalSendTransfer,
  scoreSyncSendEval,
  shapeSendSession,
} from "../ui/sync-send.mjs";

const FILE = { name: "Trip notes.txt", sizeBytes: 2048 };
const DEVICE = { alias: "Owner Phone", base: "https://192.168.1.5:53317" };

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = SYNC_SEND_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreSyncSendEval(SYNC_SEND_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", confirmed: true, file: FILE, device: DEVICE, expected: "deny", note: "deliberately wrong" }];
  const { passed, total, failures } = scoreSyncSendEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "allow");
});

test("an unconfirmed send asks and stages nothing, carrying the exact payload", () => {
  const plan = planLocalSendTransfer({ file: FILE, device: DEVICE });
  assert.equal(plan.decision, "ask");
  assert.equal(plan.request, null);
  assert.deepEqual({ ...plan.payload.file }, FILE);
  assert.deepEqual({ ...plan.payload.device }, { alias: "Owner Phone", base: "https://192.168.1.5:53317" });
});

test("a confirmed send stages the fixed prepare-upload template and nothing else", () => {
  const plan = planLocalSendTransfer({ file: FILE, device: DEVICE }, { confirmed: true });
  assert.equal(plan.ok, true);
  assert.equal(plan.operation, SYNC_SEND_OPERATION);
  assert.equal(plan.request.method, "POST");
  assert.equal(plan.request.url, "https://192.168.1.5:53317/api/localsend/v2/prepare-upload");
  assert.deepEqual(JSON.parse(JSON.stringify(plan.request.body)), {
    info: { alias: "Athena", version: "2.0" },
    files: { "file-1": { id: "file-1", fileName: "Trip notes.txt", size: 2048, fileType: "binary" } },
  });
});

test("receiving, discovery and session control are refused in any spelling", () => {
  for (const operation of ["receive", "discover", "list-devices", "cancel", "Receive"]) {
    const plan = planLocalSendTransfer({ operation, file: FILE, device: DEVICE }, { confirmed: true });
    assert.equal(plan.decision, "deny", operation);
    assert.equal(plan.request, null);
  }
});

test("credential-shaped files are refused, whatever they are called", () => {
  for (const name of ["id_rsa", "id_ed25519", ".env", "prod.pem", "keystore.json", "backup-wallet-export.json", "passwords.txt"]) {
    const plan = planLocalSendTransfer({ file: { name, sizeBytes: 100 }, device: DEVICE }, { confirmed: true });
    assert.equal(plan.decision, "deny", name);
    assert.match(plan.reasons.join(" "), /credential shape/);
  }
  for (const marker of SYNC_SEND_REFUSED_NAME_MARKERS) assert.equal(typeof marker, "string");
});

test("path spellings, unknown sizes and over-limit files are refused", () => {
  for (const file of [
    { name: "a/b.txt", sizeBytes: 1 },
    { name: "..\\notes.txt", sizeBytes: 1 },
    { name: ".hidden", sizeBytes: 1 },
    { name: "notes.txt", sizeBytes: 0 },
    { name: "notes.txt" },
    { name: "notes.txt", sizeBytes: 1.5 },
    { name: "notes.txt", sizeBytes: SYNC_SEND_LIMITS.maxFileBytes + 1 },
  ]) {
    const plan = planLocalSendTransfer({ file, device: DEVICE }, { confirmed: true });
    assert.equal(plan.decision, "deny", JSON.stringify(file));
  }
});

test("windows-name spellings are refused: ADS colon, forbidden chars, reserved devices, trailing dot/space", () => {
  for (const [name, pattern] of [
    ["report.txt:hidden", /alternate data stream/],
    ["report?.txt", /Windows forbids/],
    ["a<b>.txt", /Windows forbids/],
    ["file|name.txt", /Windows forbids/],
    ["CON.txt", /reserved device name/],
    ["nul", /reserved device name/],
    ["com1.txt", /reserved device name/],
    ["report.", /ends in a dot or a space/],
    ["report.txt ", /ends in a dot or a space/],
  ]) {
    const plan = planLocalSendTransfer({ file: { name, sizeBytes: 100 }, device: DEVICE }, { confirmed: true });
    assert.equal(plan.decision, "deny", name);
    assert.match(plan.reasons.join(" "), pattern, name);
  }
  // near-misses that are ordinary names stay stageable
  for (const name of ["console.txt", "contact list.txt", "notes (final).txt"]) {
    const plan = planLocalSendTransfer({ file: { name, sizeBytes: 100 }, device: DEVICE }, { confirmed: true });
    assert.equal(plan.decision, "allow", name);
  }
});

test("invisible/formatting characters in the file name are refused (SYNC-SEND-INVISIBLE-1, 2026-12-08)", () => {
  for (const name of [
    "id_\u200brsa", // zero-width space defeats the credential-marker screen if allowed
    "report\u202efdp.txt", // bidi override misdisplays the name the owner confirms
    "notes\u00ad.txt", // soft hyphen
    "\ufeffnotes.txt", // byte-order mark
    "no\u2060tes.txt", // word joiner
    "plain\u200etwin.txt", // left-to-right mark inside an ordinary name
  ]) {
    const plan = planLocalSendTransfer({ file: { name, sizeBytes: 100 }, device: DEVICE }, { confirmed: true });
    assert.equal(plan.decision, "deny", name);
    assert.match(plan.reasons.join(" "), /invisible or formatting character/, name);
  }
});

test("only local-network devices stage: loopback, private, link-local and .local", () => {
  for (const base of ["http://127.0.0.1:53317", "https://10.0.0.4:53317", "https://172.16.0.9:53317", "https://169.254.1.2:53317", "http://studio-pc.local:53317"]) {
    const plan = planLocalSendTransfer({ file: FILE, device: { alias: "Dev", base } }, { confirmed: true });
    assert.equal(plan.decision, "allow", base);
  }
  for (const base of ["https://files.example.com:53317", "https://8.8.8.8:53317", "https://172.32.0.9:53317", "ftp://192.168.1.5:53317"]) {
    const plan = planLocalSendTransfer({ file: FILE, device: { alias: "Dev", base } }, { confirmed: true });
    assert.equal(plan.decision, "deny", base);
  }
});

test("credentials and caller request parts are refused even on a confirmed plan", () => {
  for (const extra of [{ pin: "123456" }, { password: "hunter2" }, { headers: { "X-Pin": "1" } }, { body: { files: {} } }, { params: "session=abc" }]) {
    const plan = planLocalSendTransfer({ file: FILE, device: DEVICE, ...extra }, { confirmed: true });
    assert.equal(plan.decision, "deny", JSON.stringify(extra));
    assert.equal(plan.request, null);
  }
  const credBase = planLocalSendTransfer(
    { file: FILE, device: { alias: "Phone", base: "https://user:pw@192.168.1.5:53317" } },
    { confirmed: true },
  );
  assert.equal(credBase.decision, "deny");
});

test("every staged plan discloses: receiver acceptance, one-device flow, scope, confirmation, hand-offs, license owed, no efficacy claim", () => {
  const plan = planLocalSendTransfer({ file: FILE, device: DEVICE }, { confirmed: true });
  assert.match(plan.disclosure.changes, /receiving device accepts/);
  assert.match(plan.disclosure.dataFlow, /ONE named device on the local network/);
  assert.match(plan.disclosure.scope, /exactly one owner-selected file/);
  assert.match(plan.disclosure.confirmation, /owner confirmed this exact payload/);
  assert.match(plan.disclosure.handoffs, /LocalSend's own app/);
  assert.match(plan.disclosure.license, /license\/redistribution review is still owed/);
  assert.match(plan.disclosure.efficacy, /not independently evaluated/);
});

test("a session reply shapes without its tokens ever surfacing", () => {
  const shaped = shapeSendSession({
    sessionId: "sess-123",
    files: { "file-1": { token: "UPLOAD-TOKEN-CANARY" } },
  });
  assert.equal(shaped.status, "ready");
  assert.equal(shaped.acceptedFiles, 1);
  assert.match(shaped.transfer, /not asserted/);
  assert.ok(!JSON.stringify(shaped).includes("UPLOAD-TOKEN-CANARY"), "an upload token may never leak into the shaped reply");
  assert.ok(!JSON.stringify(shaped).includes("sess-123"), "the session identifier may never leak either");
});

test("a missing or malformed session reply is an error, never a sent file", () => {
  for (const raw of [null, undefined, "not json", 42, {}, { sessionId: "s" }, { files: { a: {} } }, { sessionId: "s", files: {} }]) {
    const shaped = shapeSendSession(raw);
    assert.equal(shaped.status, "error", JSON.stringify(raw));
    assert.equal(shaped.acceptedFiles, null);
    assert.match(shaped.transfer, /not asserted/);
  }
});
