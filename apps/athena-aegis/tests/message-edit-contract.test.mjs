import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beginEdit, editInvolvesCommand, editRetitlesTitle, planEditSend } from "../ui/message-edit.mjs";

const u = c => ({ role: "user", content: c });
const a = c => ({ role: "assistant", content: c, mode: "athena" });
const thread = (...messages) => ({ id: "t1", title: "New conversation", messages });
const isCommand = text => /^(remember|forget|remind me)\b/i.test(String(text ?? "").trim());
const derive = text => String(text).slice(0, 38);

test("an edit that starts or replaces a local command is refused, never executed", () => {
  // Editing a plain message INTO a command would run the command from an edit.
  const t1 = thread(u("buy milk"), a("ok"));
  assert.equal(editInvolvesCommand(beginEdit(t1), "remember buy milk", isCommand), true);
  // Editing a command message away would pretend its store effect was undone.
  const t2 = thread(u("remember buy milk"), a("Noted.", ));
  assert.equal(editInvolvesCommand(beginEdit(t2), "buy milk, please", isCommand), true);
  // An ordinary rewording involves no command on either side.
  const t3 = thread(u("buy milk"), a("ok"));
  assert.equal(editInvolvesCommand(beginEdit(t3), "buy oat milk", isCommand), false);
  assert.equal(editInvolvesCommand(null, "remember x", isCommand), false);
  assert.equal(editInvolvesCommand(beginEdit(t3), "buy oat milk", null), false);
});

test("only an auto-derived title follows an edit of the first message", () => {
  const original = "what is the weather in springfield tomorrow";
  const t = thread(u(original), a("rain"));
  t.title = derive(original);
  assert.equal(editRetitlesTitle(beginEdit(t), t, derive), true);
  // A title the owner (or an earlier message) chose is never rewritten.
  const custom = thread(u(original), a("rain"));
  custom.title = "Trip planning";
  assert.equal(editRetitlesTitle(beginEdit(custom), custom, derive), false);
  // Editing a later message never retitles, even if the text matches.
  const later = thread(u("first ask"), a("one"), u(original), a("two"));
  later.title = derive(original);
  const edit = beginEdit(later);
  assert.equal(edit.index, 2);
  assert.equal(editRetitlesTitle(edit, later, derive), false);
  assert.equal(editRetitlesTitle(null, t, derive), false);
});

test("a reminder delivery after an unanswered message is not part of the replaced tail", () => {
  const delivery = { role: "assistant", content: "Reminder: stretch", mode: "athena", source: "reminder" };
  const t = thread(u("note to self"), delivery);
  const edit = beginEdit(t);
  assert.equal(edit.index, 0);
  const plan = planEditSend(edit, t, "note to self, reworded");
  assert.equal(plan.ok, true);
  // Only the owner's message is replaced; the delivery record stays.
  assert.deepEqual(plan.removed, [t.messages[0]]);
  // An ordinary answer IS part of the tail.
  const t2 = thread(u("q"), a("the answer"));
  const plan2 = planEditSend(beginEdit(t2), t2, "q, reworded");
  assert.equal(plan2.removed.length, 2);
});

const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8").replaceAll("\r\n", "\n");
const submitBody = app.match(/function submitPrompt\(\)\{[\s\S]*?\n\}/)?.[0] ?? "";
const sendBody = app.match(/async function sendMessage\(options=\{\}\)\{[\s\S]*?\n\}/)?.[0] ?? "";

test("submitPrompt refuses command edits plainly and keeps the edit open", () => {
  assert.match(submitBody, /editInvolvesCommand\(edit,plan\.content,isLocalCommandText\)/);
  assert.match(submitBody, /Edits can't start or replace a memory, reminder or task command/);
  // The refusal returns before the transcript or the editing state changes.
  const refuseAt = submitBody.indexOf("Edits can't start or replace");
  assert.ok(refuseAt > 0 && submitBody.indexOf("state.editing=null") > refuseAt);
});

test("a stale edit keeps the owner's edited words as the draft", () => {
  assert.match(submitBody, /const editedText=el\.prompt\.value;\s*cancelEdit\(false\);\s*el\.prompt\.value=editedText;t\.draft=editedText;renderComposer\(\);/);
  assert.match(submitBody, /Nothing was replaced; your edited words are kept as a draft\./);
});

test("the old pair stays in the transcript until the new answer lands", () => {
  // submitPrompt no longer splices; it hands sendMessage a replaceTail plan.
  assert.doesNotMatch(submitBody, /splice/);
  assert.match(submitBody, /sendMessage\(\{replaceTail:\{index:edit\.index,count:plan\.removed\.length\},keepDraft:edit\.stash,failureDraft:plan\.content,retitle\}\)/);
  // The model context is built from the kept prefix only.
  assert.match(sendBody, /const baseMessages=options\.replaceTail\?t\.messages\.slice\(0,options\.replaceTail\.index\):t\.messages;/);
  assert.match(sendBody, /prepareRecentMessages\(baseMessages,question/);
  assert.match(sendBody, /validRecap\(baseMessages,t\.recap\)/);
  // Success removes the old pair only after the reply exists.
  assert.match(sendBody, /t\.messages\.push\(reply\);\s*if\(options\.replaceTail\)\{t\.messages\.splice\(options\.replaceTail\.index,options\.replaceTail\.count\);tailReplaced=true;\}/);
  // Failure pops only the unanswered question; the old pair was never removed.
  assert.match(sendBody, /if\(options\.replaceTail\)\{\s*t\.draft=options\.failureDraft\?\?options\.keepDraft\?\?"";\s*el\.prompt\.value=t\.draft;\s*\}/);
});

test("a successful edit-send keeps the composer stash as the thread draft", () => {
  assert.match(sendBody, /el\.prompt\.value=options\.keepDraft\?\?"";t\.draft=el\.prompt\.value;renderAll\(\);/);
});

test("a failure after the replacement splice never claims the old pair was kept", () => {
  assert.match(sendBody, /if\(options\.replaceTail\)\{t\.messages\.splice\(options\.replaceTail\.index,options\.replaceTail\.count\);tailReplaced=true;\}/);
  assert.match(sendBody, /if\(options\.replaceTail&&tailReplaced\)\{\s*t\.draft=options\.keepDraft\?\?"";/);
  assert.match(sendBody, /options\.replaceTail&&tailReplaced\?" Your edited message and its new answer are kept\."/);
});

test("an empty edit is explained, never a silent return", () => {
  assert.match(submitBody, /plan\.reason==="empty"/);
  assert.match(submitBody, /Write the edited message before pressing Ask, or press Esc to cancel the edit\./);
  // The explanation returns before any transcript or editing change.
  const at = submitBody.indexOf("Write the edited message");
  assert.ok(at > 0 && submitBody.indexOf("state.editing=null") > at);
  assert.match(submitBody.slice(at, at + 140), /return;/);
});

test("Esc cancels an open edit outside the composer too, not only in it", () => {
  const docHandler = app.match(/document\.addEventListener\("keydown",event=>\{[\s\S]*?\n\}\);/)?.[0] ?? "";
  assert.match(docHandler, /if\(event\.key==="Escape"\)\{[\s\S]{0,480}if\(state\.editing\)\{event\.preventDefault\(\);cancelEdit\(true\);return;\}/);
  // The edit branch comes before the queued-send and busy branches.
  const escAt = docHandler.indexOf('if(event.key==="Escape")');
  assert.ok(docHandler.indexOf("state.editing", escAt) < docHandler.indexOf("state.pendingSend", escAt));
});

test("regenerate itself refuses an app-answered tail, like its button does", () => {
  const regenBody = app.match(/function regenerate\(thread\)\{[\s\S]*?\n\}/)?.[0] ?? "";
  assert.match(regenBody, /if\(last\?\.source\)return;/);
});

test("direct sends never strand an open edit or its pre-edit stash", () => {
  // The Obelisk ends the edit and preserves the stash as the draft
  // when its caller preserved none of its own.
  const obeliskSend = app.match(/send: async \(text, preservedDraft\) => \{[\s\S]*?await response;/)?.[0] ?? "";
  assert.match(obeliskSend, /const stash = state\.editing \? state\.editing\.stash : undefined;\s*if\(state\.editing\)cancelEdit\(false\);\s*const keep = preservedDraft \|\| stash;/);
  assert.match(obeliskSend, /thread\.draft = keep;/);
  // A voice final is refused plainly while an edit is open, before
  // the composer is touched, so the edit and its stash stay intact.
  const voiceBody = app.match(/function receiveVoiceTranscript\(text,isFinal\)\{[\s\S]*?\n\}/)?.[0] ?? "";
  assert.match(voiceBody, /if\(state\.editing\)\{info\("Finish or cancel the edit before sending a voice message\."\);return plan;\}/);
  assert.ok(voiceBody.indexOf("Finish or cancel the edit") < voiceBody.indexOf("el.prompt.value=plan.text"));
});

test("an auto-derived title is retitled from the edited message on success", () => {
  assert.match(submitBody, /const retitle=editRetitlesTitle\(edit,t,conversationTitle\);/);
  assert.match(sendBody, /if\(t\.title==="New conversation"\|\|options\.retitle\)t\.title=conversationTitle\(content\);/);
});
