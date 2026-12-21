import { test } from "node:test";
import assert from "node:assert/strict";
import { TOOL_COMMANDS, executeToolCall, planToolCall } from "../ui/tool-run.mjs";

test("an allowed read stages the native command with only its gated argument", () => {
  const plan = planToolCall("file-read", { path: "notes.md", content: "ignored", extra: 1 });
  assert.equal(plan.ok, true);
  assert.equal(plan.command, "tool_file_read");
  assert.deepEqual(plan.args, { path: "notes.md" });
  assert.equal(plan.executed, false);
});

test("every declared tool has a distinct native command name", () => {
  const names = Object.values(TOOL_COMMANDS);
  assert.equal(new Set(names).size, names.length);
});

test("a gated shape is refused at execution time under every permission", () => {
  for (const permission of ["deny", "ask", "allow"]) {
    const plan = planToolCall(
      "shell",
      { command: "rm -rf ~/work" },
      { permissions: { shell: permission }, confirmed: true },
    );
    assert.equal(plan.ok, false);
    assert.ok(plan.reasons.some((r) => r.includes("destructive-delete")));
  }
});

test("the runner re-gates: a stale allow does not survive tightened settings", () => {
  const plan = planToolCall(
    "file-write",
    { path: "notes.md", content: "x" },
    { permissions: { "file-write": "deny" }, confirmed: true },
  );
  assert.equal(plan.ok, false);
  assert.match(plan.reasons[0], /disabled in settings/);
});

test("an ask decision stages nothing until this call is confirmed", () => {
  const unconfirmed = planToolCall("shell", { command: "ls" });
  assert.equal(unconfirmed.ok, false);
  assert.ok(unconfirmed.reasons.some((r) => r.includes("confirmation required")));
  const confirmed = planToolCall("shell", { command: "ls" }, { confirmed: true });
  assert.equal(confirmed.ok, true);
  assert.equal(confirmed.command, "tool_shell");
});

test("a sensitive-path write is refused even when confirmed and allowed", () => {
  const plan = planToolCall(
    "file-write",
    { path: "config/.env", content: "x" },
    { permissions: { "file-write": "allow" }, confirmed: true },
  );
  assert.equal(plan.ok, false);
  assert.ok(plan.reasons.some((r) => r.includes("sensitive-path")));
});

test("a sensitive-path read is refused at execution time, never staged", () => {
  const plan = planToolCall(
    "file-read",
    { path: "~/.ssh/id_rsa" },
    { permissions: { "file-read": "allow" }, confirmed: true },
  );
  assert.equal(plan.ok, false);
  assert.ok(plan.reasons.some((r) => r.includes("sensitive-path")));
});

test("a call missing its required argument is refused, never staged vacuously", () => {
  for (const [toolId, args] of [
    ["file-read", {}],
    ["file-read", { path: "  " }],
    ["shell", { command: "" }],
    ["web-fetch", {}],
  ]) {
    const plan = planToolCall(toolId, args, { confirmed: true });
    assert.equal(plan.ok, false, toolId);
    assert.ok(plan.reasons.some((r) => r.includes("requires a non-empty")));
  }
});

test("an unknown tool is refused, never staged", () => {
  const plan = planToolCall("teleport", { path: "x" }, { confirmed: true });
  assert.equal(plan.ok, false);
  assert.ok(plan.reasons.some((r) => r.includes("unknown tool")));
});

test("file-write stages its content, other tools stage no extra fields", () => {
  const write = planToolCall(
    "file-write",
    { path: "a.txt", content: "hello", command: "rm -rf /" },
    { confirmed: true },
  );
  assert.equal(write.ok, true);
  assert.deepEqual(write.args, { path: "a.txt", content: "hello" });
});

test("execute refuses without invoking when the gate refuses", async () => {
  let calls = 0;
  const invoke = async () => { calls += 1; return {}; };
  const plan = await executeToolCall(invoke, "shell", { command: "history -c" }, { confirmed: true });
  assert.equal(plan.ok, false);
  assert.equal(calls, 0);
});

test("execute refuses honestly when no native runner is wired", async () => {
  const plan = await executeToolCall(null, "file-read", { path: "notes.md" });
  assert.equal(plan.ok, false);
  assert.equal(plan.executed, false);
  assert.ok(plan.reasons.some((r) => r.includes("no native tool runner")));
});

test("execute invokes the staged command once and carries the result back", async () => {
  const seen = [];
  const invoke = async (command, args) => { seen.push([command, args]); return { bytes: 3 }; };
  const plan = await executeToolCall(invoke, "web-fetch", { url: "https://example.com" }, { confirmed: true });
  assert.equal(plan.ok, true);
  assert.equal(plan.executed, true);
  assert.deepEqual(seen, [["tool_web_fetch", { url: "https://example.com" }]]);
  assert.deepEqual(plan.result, { bytes: 3 });
});
