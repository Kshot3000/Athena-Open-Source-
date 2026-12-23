import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { EDIT_LABELS, beginEdit, editStillValid, editableUserIndex, planEditSend } from "../ui/message-edit.mjs";

const u = c => ({ role: "user", content: c });
const a = c => ({ role: "assistant", content: c, mode: "athena" });
const thread = (...messages) => ({ id: "t1", messages });

test("only the owner's newest message is editable", () => {
  assert.equal(editableUserIndex([]), -1);
  assert.equal(editableUserIndex(undefined), -1);
  assert.equal(editableUserIndex([u("hi")]), 0);
  assert.equal(editableUserIndex([u("hi"), a("hello")]), 0);
  assert.equal(editableUserIndex([u("hi"), a("hello"), u("again")]), 2);
  assert.equal(editableUserIndex([u("hi"), a("hello"), u("x"), a("y")]), 2);
  // Two replies after it (e.g. an answer then a reminder delivery): not editable.
  assert.equal(editableUserIndex([u("hi"), a("hello"), a("reminder")]), -1);
  assert.equal(editableUserIndex([a("greeting")]), -1);
});

test("a memory-command reply is a store record, not an editable answer", () => {
  const memoryReply = { role: "assistant", content: "Noted.", mode: "athena", source: "memory" };
  assert.equal(editableUserIndex([u("remember buy milk"), memoryReply]), -1);
  assert.equal(beginEdit(thread(u("remember buy milk"), memoryReply), ""), null);
  // A reminder-source tail stays editable: it may be a delivery that
  // landed after an unanswered message (planEditSend keeps those),
  // and a reminder command reply is refused at Ask instead.
  const delivery = { role: "assistant", content: "Reminder: stretch", mode: "athena", source: "reminder" };
  assert.equal(editableUserIndex([u("hi"), delivery]), 0);
});

test("beginEdit keeps the original text and the owner's composer draft", () => {
  const t = thread(u("first"), a("one"), u("second"), a("two"));
  const edit = beginEdit(t, "half-typed");
  assert.equal(edit.index, 2);
  assert.equal(edit.original, "second");
  assert.equal(edit.stash, "half-typed");
  assert.equal(edit.message, t.messages[2]);
  assert.ok(Object.isFrozen(edit));
  assert.equal(beginEdit(thread(a("only Athena")), ""), null);
});

test("sending an edit replaces that message and its answer only", () => {
  const t = thread(u("first"), a("one"), u("second"), a("two"));
  const edit = beginEdit(t, "");
  const plan = planEditSend(edit, t, "  second, reworded  ");
  assert.equal(plan.ok, true);
  assert.equal(plan.content, "second, reworded");
  assert.deepEqual(plan.keep, t.messages.slice(0, 2));
  assert.deepEqual(plan.removed, t.messages.slice(2));
  // The plan does not mutate the thread; app.js splices after its checks.
  assert.equal(t.messages.length, 4);
});

test("an empty edit sends nothing", () => {
  const t = thread(u("q"), a("r"));
  assert.deepEqual(planEditSend(beginEdit(t), t, "   "), { ok: false, reason: "empty" });
});

test("an edit goes stale when the conversation moves on", () => {
  const t = thread(u("q"), a("r"));
  const edit = beginEdit(t);
  assert.equal(editStillValid(edit, t), true);
  t.messages.push(a("a reminder arrived"));
  assert.equal(editStillValid(edit, t), false);
  assert.deepEqual(planEditSend(edit, t, "new"), { ok: false, reason: "stale" });
  assert.equal(editStillValid(edit, { id: "other", messages: t.messages }), false);
  assert.equal(editStillValid(null, t), false);
});

test("labels are plain and truthful", () => {
  for (const value of Object.values(EDIT_LABELS)) {
    assert.doesNotMatch(value, /!/);
  }
  assert.match(EDIT_LABELS.started, /replace it and its answer/);
  assert.match(EDIT_LABELS.cancelled, /unchanged/);
});

test("app.js wires Edit through the replace-on-success send path", () => {
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8").replaceAll("\r\n", "\n");
  assert.match(app, /from "\.\/message-edit\.mjs"/);
  assert.match(app, /addEventListener\("submit",event=>\{event\.preventDefault\(\);submitPrompt\(\);\}\)/);
  assert.match(app, /sendMessage\(\{replaceTail:\{index:edit\.index,count:plan\.removed\.length\},keepDraft:edit\.stash,failureDraft:plan\.content,retitle\}\)/);
  // Leaving the chat or regenerating ends an edit first.
  assert.match(app, /function selectConversation\(thread\)\{\n  stopSpeech\(\);\n  if\(state\.editing\)cancelEdit\(false\);/);
  assert.match(app, /function regenerate\(thread,way="again"\)\{[\s\S]{0,700}if\(state\.editing\)cancelEdit\(false\);/);
  // Owner text is still rendered literally.
  assert.match(app, /if\(m\.role==="user"\|\|m\.plain\) text\.textContent=m\.content;/);
});

test("edit highlight is paint-only gold, no purple or red", () => {
  const css = readFileSync(new URL("../ui/chrome-materials.css", import.meta.url), "utf8");
  const rule = css.match(/\.message-user\.message-editing \.message-body\{[^}]*\}/);
  assert.ok(rule);
  assert.match(rule[0], /#eec96f/);
  assert.doesNotMatch(rule[0], /#b91c1c|purple|violet/i);
});
