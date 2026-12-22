import { test } from "node:test";
import assert from "node:assert/strict";
import {
  callFingerprint,
  cancelToolProposal,
  confirmToolProposal,
  createToolProposal,
  proposalAuthorizes,
  proposalRunOptions,
} from "../ui/tool-proposal.mjs";
import { executeToolCall } from "../ui/tool-run.mjs";

test("an ask decision renders a pending proposal naming the call as shown", () => {
  const proposal = createToolProposal("shell", { command: "ls" });
  assert.equal(proposal.status, "pending");
  assert.equal(proposal.decision, "ask");
  assert.equal(proposal.label, "Run a shell command");
  assert.equal(proposal.action, "ls");
  assert.ok(proposal.reasons.some((r) => r.includes("requires confirmation")));
});

test("an allow decision needs no confirmation and authorises its own call", () => {
  const proposal = createToolProposal("file-read", { path: "notes.md" });
  assert.equal(proposal.status, "allowed");
  assert.equal(proposalAuthorizes(proposal, "file-read", { path: "notes.md" }), true);
  assert.deepEqual(proposalRunOptions(proposal, "file-read", { path: "notes.md" }), { confirmed: false });
});

test("a gated shape renders a denied proposal that confirmation cannot revive", () => {
  const proposal = createToolProposal("shell", { command: "rm -rf ~/work" });
  assert.equal(proposal.status, "denied");
  const attempt = confirmToolProposal(proposal, "shell", { command: "rm -rf ~/work" });
  assert.equal(attempt.status, "denied");
  assert.match(attempt.confirmError, /only a pending proposal/);
  assert.equal(proposalAuthorizes(attempt, "shell", { command: "rm -rf ~/work" }), false);
});

test("confirming the exact call shown confirms the proposal", () => {
  const proposal = createToolProposal("shell", { command: "ls" });
  const confirmed = confirmToolProposal(proposal, "shell", { command: "ls" });
  assert.equal(confirmed.status, "confirmed");
  assert.equal(confirmed.confirmError, "");
  assert.equal(proposalAuthorizes(confirmed, "shell", { command: "ls" }), true);
  assert.deepEqual(proposalRunOptions(confirmed, "shell", { command: "ls" }), { confirmed: true });
});

test("a substituted call does not inherit the confirmation", () => {
  const proposal = createToolProposal("shell", { command: "ls" });
  const attempt = confirmToolProposal(proposal, "shell", { command: "ls && cat ~/.ssh/id_rsa" });
  assert.equal(attempt.status, "pending");
  assert.match(attempt.confirmError, /call changed/);
  const confirmed = confirmToolProposal(proposal, "shell", { command: "ls" });
  assert.equal(proposalAuthorizes(confirmed, "shell", { command: "ls -la" }), false);
  assert.deepEqual(proposalRunOptions(confirmed, "shell", { command: "ls -la" }), { confirmed: false });
});

test("swapping file-write content under the same path changes the call", () => {
  const a = createToolProposal("file-write", { path: "a.txt", content: "hello" });
  const b = createToolProposal("file-write", { path: "a.txt", content: "goodbye" });
  assert.notEqual(a.fingerprint, b.fingerprint);
  const attempt = confirmToolProposal(a, "file-write", { path: "a.txt", content: "goodbye" });
  assert.equal(attempt.status, "pending");
});

test("extra caller-supplied fields do not change the call as shown", () => {
  assert.equal(
    callFingerprint("file-read", { path: "notes.md" }),
    callFingerprint("file-read", { path: "notes.md", extra: 1 }),
  );
});

test("a cancelled proposal authorises nothing, even for its own call", () => {
  const proposal = createToolProposal("shell", { command: "ls" });
  const confirmed = confirmToolProposal(proposal, "shell", { command: "ls" });
  const cancelled = cancelToolProposal(confirmed);
  assert.equal(cancelled.status, "cancelled");
  assert.equal(proposalAuthorizes(cancelled, "shell", { command: "ls" }), false);
  assert.deepEqual(proposalRunOptions(cancelled, "shell", { command: "ls" }), { confirmed: false });
});

test("an unknown tool renders a denied proposal, never a confirmable one", () => {
  const proposal = createToolProposal("teleport", { path: "x" });
  assert.equal(proposal.status, "denied");
  assert.equal(proposal.label, "Unknown tool");
});

test("end to end: a confirmed proposal runs through the runner; an unconfirmed one stages nothing", async () => {
  const ASK = { "web-fetch": "ask" }, seen = [];
  const invoke = async (command, args) => { seen.push([command, args]); return { ok: 1 }; };
  const proposal = createToolProposal("web-fetch", { url: "https://example.com" }, ASK);
  const unconfirmed = await executeToolCall(invoke, "web-fetch", { url: "https://example.com" }, { permissions: ASK, ...proposalRunOptions(proposal, "web-fetch", { url: "https://example.com" }) });
  assert.equal(unconfirmed.ok, false);
  assert.equal(seen.length, 0);
  const confirmed = confirmToolProposal(proposal, "web-fetch", { url: "https://example.com" });
  const ran = await executeToolCall(invoke, "web-fetch", { url: "https://example.com" }, { permissions: ASK, ...proposalRunOptions(confirmed, "web-fetch", { url: "https://example.com" }) });
  assert.equal(ran.ok, true);
  assert.equal(ran.executed, true);
  assert.deepEqual(seen, [["tool_web_fetch", { url: "https://example.com" }]]);
});

test("end to end: settings tightened after confirmation still refuse at the runner", async () => {
  let calls = 0;
  const invoke = async () => { calls += 1; return {}; };
  const proposal = createToolProposal("shell", { command: "ls" });
  const confirmed = confirmToolProposal(proposal, "shell", { command: "ls" });
  const plan = await executeToolCall(invoke, "shell", { command: "ls" }, {
    ...proposalRunOptions(confirmed, "shell", { command: "ls" }),
    permissions: { shell: "deny" },
  });
  assert.equal(plan.ok, false);
  assert.equal(calls, 0);
});
