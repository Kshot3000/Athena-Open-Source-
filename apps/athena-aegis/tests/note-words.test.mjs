// NOTE-WORDS-1: the everyday ways to ask for a note. Her model has no tool
// for notes, so each wording here used to end in a promise and nothing kept.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { namedNote, outdatedNote } from "../ui/note-truth.mjs";
import { NOTHING_TO_KEEP, noteFromChat, parseMemoryCommand, planForgetLast, planRemember } from "../ui/athena-memory.mjs";
import { planTold } from "../ui/told.mjs";
import { routeOf } from "./everyday/route.mjs";

const keeps = said => { const hit = parseMemoryCommand(said); return hit?.action === "remember" ? hit.note : hit; };

test("a note is kept however it is asked for", () => {
  for (const [said, note] of [
    ["take a note: the spare key is under the blue pot", "the spare key is under the blue pot"],
    ["Take a note, the plumber comes Thursday.", "the plumber comes Thursday"],
    ["take a note the plumber comes thursday", "the plumber comes thursday"],
    ["take note that the plumber comes thursday", "the plumber comes thursday"],
    ["Athena, please take a quick note: bins go out Friday", "bins go out Friday"],
    ["note to self: buy stamps", "buy stamps"],
    ["note to self buy stamps", "buy stamps"],
    ["note to self - call mom at 5", "call mom at 5"],
    ["memo to self call Dan back", "call Dan back"],
    ["take a memo: call Dan back", "call Dan back"],
    ["note: the spare key is under the blue pot", "the spare key is under the blue pot"],
    ["new note: filter size is 20x25", "filter size is 20x25"],
    ["add a note: filter size is 20x25", "filter size is 20x25"],
    ["save a note: the vet is on Elm street", "the vet is on Elm street"],
    ["create a note saying the filter size is 20x25", "the filter size is 20x25"],
    ["make a note: the gate code is in my wallet", "the gate code is in my wallet"],
    ["make a note of this: we parked on level 3", "we parked on level 3"],
    ["make a note for me: bins go out friday", "bins go out friday"],
    ["make a note to call the bank", "call the bank"],
    ["write this down: locker 14 at the gym", "locker 14 at the gym"],
    ["write down that the dog ate at 6", "the dog ate at 6"],
    ["jot this down: Sam’s teacher is Mrs Lee", "Sam's teacher is Mrs Lee"],
    ["jot down that the car is on level 3", "the car is on level 3"],
    ["note down the car is on level 3", "the car is on level 3"],
    ["save this: the vet is on Elm street", "the vet is on Elm street"],
    ["keep this in mind: Sam is allergic to peanuts", "Sam is allergic to peanuts"],
    ["remember this: filter size is 20x25", "filter size is 20x25"],
    ["don't forget: Sam is allergic to peanuts", "Sam is allergic to peanuts"],
    ["for future reference, the filter size is 20x25", "the filter size is 20x25"],
  ]) assert.equal(keeps(said), note, said);
});

test("words that only look like a note are left alone", () => {
  for (const said of [
    "take notes", "take notes in this meeting", "start taking notes for my call",
    "write a thank you note to my teacher", "write a note to my landlord about the heating", "leave a note for the babysitter",
    "add a note to the whiteboard: call the plumber", "add a note to my journal: felt good", "make a note in my calendar",
    "save a note on my desktop", "take a note of the time", "write down a recipe for pancakes", "save this as a pdf",
    "note the difference between weather and climate", "I need to remember this for the test", "delete that", "erase it",
    "Note: I use Python 3. How do I sort a dict by value?", "note to self: why is the sky blue?",
    "take a note: remind me to call the bank at 3", "note to self, don't let me forget the bank closes at 5", "never mind", "scratch that",
  ]) assert.equal(parseMemoryCommand(said), null, said);
  // The older wordings read as before.
  assert.deepEqual(parseMemoryCommand("remember when we went to Rome"), null);
  assert.deepEqual(parseMemoryCommand("forget that I work nights."), { action: "forget", query: "I work nights" });
  assert.deepEqual(parseMemoryCommand("note that the car is red"), { action: "remember", note: "the car is red" });
  assert.equal(routeOf("take notes"), "meeting");
  assert.notEqual(routeOf("take a note: remind me to call the bank at 3"), "memory", "a reminder is never filed as a note");
});

test("her notes are read back and counted by asking", () => {
  for (const said of [
    "what did I ask you to remember", "What did I tell you to remember?", "what have you got saved", "what notes do you have",
    "what are my notes", "read me my notes", "read my notes", "read my notes back to me", "list my notes", "list all my notes",
    "what's in your memory", "how many notes do you have", "how many notes do I have?", "tell me my notes please",
  ]) assert.deepEqual(parseMemoryCommand(said), { action: "recall" }, said);
  for (const said of ["read me my notes from the meeting", "read my notes on chapter 3", "what are my notes about"]) assert.equal(parseMemoryCommand(said), null, said);
  // NOTE-FIND-1 looks for the note instead of leaving this to her model.
  assert.deepEqual(parseMemoryCommand("what did I ask you to remember about the car"), { action: "find", query: "the car" });
});

test("a note is removed by asking for the last one, the one just kept, or one about something", () => {
  for (const said of ["delete my last note", "delete the last note", "forget the last note", "remove my latest note", "erase the newest note",
    "forget that last one", "forget the last thing I told you", "get rid of the most recent note"]) assert.deepEqual(parseMemoryCommand(said), { action: "forget_last" }, said);
  for (const said of ["delete that note", "erase that note", "forget that note", "forget what I just told you", "scratch that note"]) assert.deepEqual(parseMemoryCommand(said), { action: "forget_last", just: true }, said);
  for (const said of ["forget that", "forget it", "Forget that."]) assert.deepEqual(parseMemoryCommand(said), { action: "forget_last", just: true, loose: true }, said);
  for (const [said, query] of [["delete the note about the filter", "the filter"], ["remove my note about the gate code.", "the gate code"], ["erase the note that says buy stamps", "buy stamps"]])
    assert.deepEqual(parseMemoryCommand(said), { action: "forget", query, note: true }, said);

  let notes = [];
  for (const [text, now] of [["the filter is 20x25", 1000], ["the vet is on Elm street", 3000], ["bins go out Friday", 2000]]) notes = planRemember(notes, text, { now }).notes;
  const last = planForgetLast(notes);
  assert.equal(last.ok, true); assert.equal(last.removed.text, "The vet is on Elm street.", "the newest by its time, wherever it sits");
  assert.equal(last.reply, "Forgotten. The vet is on Elm street."); assert.equal(last.notes.length, 2);
  // "Forget that" removes the note she just kept and no other.
  const just = planForgetLast(notes, notes[0].id);
  assert.equal(just.removed.text, "The filter is 20x25.");
  const unclear = planForgetLast(notes, "");
  assert.equal(unclear.ok, false); assert.equal(unclear.notes, notes); assert.match(unclear.reply, /which note/);
  const none = planForgetLast([]);
  assert.equal(none.ok, true); assert.match(none.reply, /I hold no notes/);
});

test("“remember that” alone keeps what the owner just said, never a question or an errand", () => {
  for (const said of ["remember that", "Remember this.", "save that", "write that down", "note that down", "keep that in mind", "make a note of that", "don't forget that", "remember that please"])
    assert.deepEqual(parseMemoryCommand(said), { action: "remember", from: "last" }, said);
  for (const said of ["take a note", "make a note", "note to self", "new note", "write something down"]) assert.deepEqual(parseMemoryCommand(said), { action: "remember", note: "" }, said);
  const chat = (...said) => said.flatMap(content => [{ role: "user", content }, { role: "assistant", content: "Understood." }]);
  assert.equal(noteFromChat(chat("hello", "my filter size is 20x25")), "my filter size is 20x25");
  assert.equal(noteFromChat(chat("what size is my filter?")), null);
  assert.equal(noteFromChat(chat("how tall is Everest")), null);
  for (const asked of ["write a poem about my cat", "please tell me a joke about my boss", "can you plan my week", "thanks a lot Athena", "hello", "ok"]) assert.equal(noteFromChat(chat(asked)), null, asked);
  for (const fact of ["the plumber comes thursday", "I parked on level 3", "we keep the spare key under the blue pot", "Sam is allergic to peanuts"]) assert.equal(noteFromChat(chat(fact)), fact);
  assert.equal(noteFromChat(chat("set a timer for 5 minutes"), said => /timer/.test(said)), null);
  assert.equal(noteFromChat(chat("x".repeat(201))), null);
  assert.equal(noteFromChat([]), null);
  assert.match(NOTHING_TO_KEEP.reply, /take a note/);
});

test("the app keeps, names and removes the note", () => {
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  const section = app.slice(app.indexOf("function rejectLocalCommand("), app.indexOf("function deliverDueReminders("));
  const make = () => {
    const state = { memory: [], voice: { autoSpeak: false }, threads: [], statements: [] }, el = { prompt: { value: "" } }, said = [];
    const api = new Function("deps", `const {${["state", "el", "namedNote", "outdatedNote", "planTold", "planForgetLast", "noteFromChat", "NOTHING_TO_KEEP", "screenInput", "isLocalCommandText", "stopSpeech", "renderAll", "info", "persistMemory", "persistConversations", "conversationTitle", "talking", "scrollToLatest", "recallReply", "toldBesides", "share", "forgetInChats", "chatsMentioning"].join(",")}}=deps;let refusedLine="";${section}return {handleMemoryCommand,justKept}`)({
      state, el, namedNote, outdatedNote, planTold, planForgetLast, noteFromChat, NOTHING_TO_KEEP, screenInput: () => [], isLocalCommandText: text => Boolean(parseMemoryCommand(text)), stopSpeech() {}, renderAll() {}, info: line => said.push(line),
      persistMemory() {}, persistConversations() {}, conversationTitle: text => text, talking: () => false, scrollToLatest() {}, recallReply: notes => `I hold ${notes.length}`, toldBesides: () => [], share: { connected: () => false }, forgetInChats: () => 0, chatsMentioning: () => [] });
    const thread = { messages: [], title: "New conversation" };
    const tell = text => { el.prompt.value = text; api.handleMemoryCommand(parseMemoryCommand(text), text, thread, { failureDraft: text }); return thread.messages.at(-1)?.content; };
    return { state, el, said, thread, tell, api };
  };
  const a = make();
  assert.equal(a.tell("take a note: the spare key is under the blue pot"), "I will remember that: “The spare key is under the blue pot”.");
  assert.equal(a.state.memory.length, 1); assert.ok(a.api.justKept(a.thread));
  assert.equal(a.tell("forget that"), "Forgotten. The spare key is under the blue pot."); assert.deepEqual(a.state.memory, []);
  // Nothing was just kept now, so "delete that note" asks which one and removes nothing.
  a.tell("note to self: buy stamps"); a.tell("jot down that the car is on level 3"); a.tell("read me my notes");
  const before = a.thread.messages.length; a.tell("delete that note");
  assert.equal(a.thread.messages.length, before); assert.equal(a.state.memory.length, 2); assert.match(a.said.at(-1), /which note/); assert.equal(a.el.prompt.value, "delete that note");
  assert.equal(a.tell("delete my last note"), "Forgotten. The car is on level 3."); assert.deepEqual(a.state.memory.map(n => n.text), ["Buy stamps."]);
  // "Remember that" keeps the owner's sentence before it, and says which.
  const b = make();
  b.thread.messages.push({ role: "user", content: "my filter size is 20x25" }, { role: "assistant", content: "Good to know." });
  assert.equal(b.tell("remember that"), "I will remember that: “My filter size is 20x25”.");
  const c = make();
  c.thread.messages.push({ role: "user", content: "how tall is Everest?" }, { role: "assistant", content: "8,849 m." });
  assert.equal(c.tell("remember that"), "8,849 m.", "nothing was added to the chat"); assert.equal(c.thread.messages.length, 2); assert.deepEqual(c.state.memory, []); assert.equal(c.said.at(-1), NOTHING_TO_KEEP.reply);
  const d = make(); d.tell("take a note"); assert.deepEqual(d.thread.messages, []); assert.equal(d.said.at(-1), NOTHING_TO_KEEP.reply);
  // In the send path "forget it" is hers only right after a note.
  assert.match(app, /if\(!memoryCommand\.loose\|\|justKept\(mt\)\)\{handleMemoryCommand\(memoryCommand,content,mt,options,score\);return;\}/);
});
