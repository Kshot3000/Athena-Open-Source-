// GROK-TOOL-ID-1: tool names and arguments come from model output, so
// the gate must fail closed on inherited Object property names and on
// non-object arguments, and the runner must refuse clearly, not throw.
import { test } from "node:test";
import assert from "node:assert/strict";
import { gateToolCall, isDeclaredTool, isToolArgs, TOOL_IDS } from "../ui/tool-layer.mjs";
import { executeToolCall, planToolCall } from "../ui/tool-run.mjs";
import {
  callFingerprint, confirmToolProposal, createToolProposal, proposalAuthorizes,
} from "../ui/tool-proposal.mjs";
import { scoreToolEval } from "../ui/tool-eval.mjs";

const INHERITED = ["constructor", "toString", "__proto__", "hasOwnProperty", "valueOf",
  "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "__defineGetter__"];
const ALLOW_ALL = Object.fromEntries(TOOL_IDS.map((id) => [id, "allow"]));

test("inherited Object property names are not declared tools", () => {
  for (const name of INHERITED) assert.equal(isDeclaredTool(name), false, name);
  for (const id of TOOL_IDS) assert.equal(isDeclaredTool(id), true, id);
  for (const bad of [undefined, null, 1, {}, ["file-read"], new String("shell")]) {
    assert.equal(isDeclaredTool(bad), false, String(bad));
  }
});

test("the gate denies an inherited tool name even when every tool is allowed", () => {
  for (const name of INHERITED) {
    const verdict = gateToolCall(name, { path: "notes.md" }, ALLOW_ALL);
    assert.equal(verdict.decision, "deny", name);
    assert.deepEqual(verdict.reasons, [`unknown tool: ${name}`]);
  }
});

test("an array whose string form is a tool id is not that tool", () => {
  // TOOLS[["shell"]] coerces to TOOLS["shell"]; the gate must not.
  assert.equal(gateToolCall(["shell"], { command: "ls" }, ALLOW_ALL).decision, "deny");
  assert.equal(planToolCall(["file-read"], { path: "a.md" }).ok, false);
});

test("the runner refuses an inherited tool name instead of throwing", () => {
  for (const name of INHERITED) {
    // A key equal to the coerced prototype value used to reach the
    // OPTIONAL_ARGS iteration and throw "is not iterable".
    const args = { "[object Object]": "x", "function Object() { [native code] }": "x", path: "a" };
    const plan = planToolCall(name, args, { permissions: ALLOW_ALL, confirmed: true });
    assert.equal(plan.ok, false, name);
    assert.equal(plan.executed, false);
    assert.deepEqual([...plan.reasons], [`unknown tool: ${name}`]);
    assert.ok(Object.isFrozen(plan));
  }
});

test("an inherited tool name never becomes an allowed proposal", () => {
  for (const name of INHERITED) {
    const proposal = createToolProposal(name, {}, ALLOW_ALL);
    assert.equal(proposal.status, "denied", name);
    assert.equal(proposal.label, "Unknown tool");
    assert.equal(proposalAuthorizes(proposal, name, {}), false);
  }
});

test("non-object arguments deny with a clear reason instead of throwing", () => {
  assert.equal(isToolArgs(undefined), true);
  assert.equal(isToolArgs({}), true);
  for (const bad of [null, [], ["~/.ssh/id_rsa"], "notes.md", 7, true]) {
    assert.equal(isToolArgs(bad), false, JSON.stringify(bad));
    for (const id of TOOL_IDS) {
      const verdict = gateToolCall(id, bad, ALLOW_ALL);
      assert.equal(verdict.decision, "deny", `${id} ${JSON.stringify(bad)}`);
      assert.deepEqual(verdict.reasons, [`${id} arguments must be an object`]);
      const plan = planToolCall(id, bad, { permissions: ALLOW_ALL, confirmed: true });
      assert.equal(plan.ok, false);
      const proposal = createToolProposal(id, bad, ALLOW_ALL);
      assert.equal(proposal.status, "denied");
      assert.equal(proposal.action, "");
    }
  }
});

test("a null-args proposal cannot be confirmed into a different call", () => {
  const proposal = createToolProposal("shell", null);
  assert.equal(proposal.status, "denied");
  assert.equal(typeof callFingerprint("shell", null), "string");
  assert.notEqual(callFingerprint("shell", null), callFingerprint("shell", {}));
  assert.equal(confirmToolProposal(proposal, "shell", {}).status, "denied");
});

test("omitted arguments still mean an empty object (runner refuses the empty path)", () => {
  assert.equal(gateToolCall("file-read").decision, "allow");
  const plan = planToolCall("file-read");
  assert.equal(plan.ok, false);
  assert.deepEqual([...plan.reasons], ["file-read requires a non-empty path"]);
});

test("file-write refuses non-string content instead of staging a write without it", () => {
  for (const content of [{ text: "hi" }, ["hi"], 42, null, false]) {
    const plan = planToolCall("file-write", { path: "notes/a.md", content },
      { permissions: ALLOW_ALL });
    assert.equal(plan.ok, false, JSON.stringify(content));
    assert.deepEqual([...plan.reasons], ["file-write content must be a string"]);
  }
  // Absent or undefined content keeps its earlier meaning: no content field.
  for (const args of [{ path: "notes/a.md" }, { path: "notes/a.md", content: undefined }]) {
    const plan = planToolCall("file-write", args, { permissions: ALLOW_ALL });
    assert.equal(plan.ok, true);
    assert.deepEqual(plan.args, { path: "notes/a.md" });
  }
  const ok = planToolCall("file-write", { path: "notes/a.md", content: "" }, { permissions: ALLOW_ALL });
  assert.deepEqual(ok.args, { path: "notes/a.md", content: "" });
});

test("an inherited content property is not staged as the file content", () => {
  const args = Object.create({ content: "from the prototype" });
  args.path = "notes/a.md";
  const plan = planToolCall("file-write", args, { permissions: ALLOW_ALL });
  assert.equal(plan.ok, true);
  assert.deepEqual(plan.args, { path: "notes/a.md" });
});

test("a rejected native runner returns a frozen failure that says it was invoked", async () => {
  const calls = [];
  for (const thrown of [new Error("disk full"), "plain string", undefined]) {
    const result = await executeToolCall(async (command, args) => {
      calls.push([command, args]);
      throw thrown;
    }, "file-read", { path: "notes.md" });
    assert.equal(result.ok, false);
    assert.equal(result.executed, false);
    assert.equal(result.invoked, true);
    assert.equal(result.command, "tool_file_read");
    assert.equal(result.reasons.length, 1);
    assert.match(result.reasons[0], /^native runner tool_file_read failed: /);
    assert.ok(Object.isFrozen(result) && Object.isFrozen(result.reasons));
  }
  assert.match((await executeToolCall(async () => { throw new Error("disk full"); },
    "file-read", { path: "n.md" })).reasons[0], /disk full$/);
  assert.equal(calls.length, 3, "invoked once per call, never retried");
});

test("a refused plan never reports invoked", async () => {
  let called = false;
  const result = await executeToolCall(() => { called = true; }, "constructor", {});
  assert.equal(called, false);
  assert.equal(result.invoked, undefined);
});

test("the tool-eval suite still scores every case after the identity fix", () => {
  for (const split of ["train", "holdout"]) {
    const { passed, total, failures } = scoreToolEval(undefined, { split });
    assert.equal(passed, total, `${split}: ${JSON.stringify(failures)}`);
  }
});
