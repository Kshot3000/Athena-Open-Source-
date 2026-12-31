// NOTE-SAY-1: notes asked for politely, by pointing at what was said, and all at once.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { namedNote, outdatedNote } from "../ui/note-truth.mjs";
import { MEMORY_LIMITS, NOTHING_TO_KEEP, noteFromChat, parseMemoryCommand, planForgetLast, planForgetNotes, planRemember } from "../ui/athena-memory.mjs";
import { noteMeant } from "../ui/note-find.mjs";
import { saysYes } from "../ui/note-say.mjs";
import { parseListRequest } from "../ui/lists.mjs";
import { planTold } from "../ui/told.mjs";
import { routeOf } from "./everyday/route.mjs";

test("a polite ask keeps the same note as a plain one", () => {
  for (const [said, note] of [
    ["can you remember that I parked on level 3?", "I parked on level 3"],
    ["Could you please write down that the car needs oil", "the car needs oil"],
    ["hey Athena, take a note: the car needs oil", "the car needs oil"],
    ["ok athena remember that my locker is 212", "my locker is 212"],
    ["I need you to remember that my locker is 212", "my locker is 212"],
    ["can you remember that Sam is allergic to nuts", "Sam is allergic to nuts"],
    ["can you remember my wife's name is Ana", "my wife's name is Ana"],
    ["add a note that the car needs oil", "the car needs oil"],
    ["add the gate code is 4411 to my notes", "the gate code is 4411"],
    ["add to my notes: the gate code is 4411", "the gate code is 4411"],
    ["put in my notes that Mia likes tulips", "Mia likes tulips"],
    ["write down my locker number is 212", "my locker number is 212"],
    ["write down gate code 4411", "gate code 4411"],
  ]) assert.deepEqual(parseMemoryCommand(said), { action: "remember", note }, said);
  for (const said of ["can you take a note for me", "I need to write something down", "let me make a note", "start a note"]) assert.deepEqual(parseMemoryCommand(said), { action: "remember", note: "" }, said);
});

test("a question or an errand behind “can you” stays hers", () => {
  for (const said of ["can you remember my birthday", "can you remember when we met", "can you remember that movie with the blue people", "can you remember that time we talked about dogs",
    "can you forget my birthday", "can you write down the steps to change a tire", "write down the lyrics to hello", "write down 5 ideas for dinner", "can you write a note to my landlord", "write a note that says happy birthday mom",
    "add a summary to my notes", "save this page to my notes", "save that picture to my notes", "add a joke to my notes", "turn that note into a poem", "save that as a pdf",
    "delete my meeting notes", "clear my notes on the whiteboard", "delete my notes from last week", "delete my notes file", "what did I write in my essay", "what's in my meeting notes"]) assert.equal(parseMemoryCommand(said), null, said);
});

test("a note never lands on the shopping list, and a note pad still does", () => {
  for (const said of ["add a note that the car needs oil", "add a note: buy milk", "add another note: eggs"]) { assert.equal(parseListRequest(said), null, said); assert.equal(routeOf(said), "memory", said); }
  assert.deepEqual(parseListRequest("add a note pad to my shopping list").items, ["a note pad"]);
});

test("“that” is the owner's sentence, or else her answer with its question", () => {
  for (const said of ["save that as a note", "make that a note", "add that to my notes", "can you put this in my notes?"]) assert.deepEqual(parseMemoryCommand(said), { action: "remember", from: "either" }, said);
  for (const said of ["save your answer as a note", "remember what you just said", "remember your answer", "make a note of what you just said", "save the recipe as a note"]) assert.deepEqual(parseMemoryCommand(said), { action: "remember", from: "answer" }, said);
  assert.deepEqual(parseMemoryCommand("make a note of what I just said"), { action: "remember", from: "said" });
  const chat = (ask, answer, more = {}) => [{ role: "user", content: ask }, { role: "assistant", content: answer, ...more }];
  assert.deepEqual(noteMeant(chat("my filter is 20x25", "Good to know."), "either"), { note: "my filter is 20x25" });
  assert.deepEqual(noteMeant(chat("my filter is 20x25", "It fits **most** heaters."), "answer"), { note: "It fits most heaters." });
  assert.deepEqual(noteMeant(chat("hey athena, how tall is everest", "**8,849 m**"), "either"), { note: "How tall is everest? 8,849 m" });
  assert.equal(noteMeant(chat("how tall is Everest?", "8,849 m"), "said"), null);
  assert.equal(noteMeant(chat("how tall is Everest?", "8,8", { cut: true }), "either"), null, "half an answer is not kept");
  assert.equal(noteMeant(chat("read my notes", "I hold 2 notes", { source: "memory" }), "either"), null);
  assert.equal(noteMeant([], "either"), null);
  const long = noteMeant(chat("how do I bake bread?", "Mix flour and water. " + "Knead it well for ten minutes. ".repeat(12)), "either");
  assert.equal(long.note, undefined); assert.match(long.draft, /^Take a note: Mix flour and water\. Knead .*minutes\.$/); assert.match(long.reply, /too long for one note/);
  const sent = parseMemoryCommand(long.draft); assert.ok(planRemember([], sent.note).ok, "the draft can be sent as it stands"); assert.ok(sent.note.length < MEMORY_LIMITS.maxNoteChars);
  const endless = noteMeant(chat("go on", "word ".repeat(100)), "answer"); assert.ok(planRemember([], parseMemoryCommand(endless.draft).note).ok);
});

test("all the notes go only after a yes", () => {
  for (const said of ["delete all my notes", "clear my notes", "forget all my notes", "can you erase all of my notes?", "delete all your notes about me"]) assert.deepEqual(parseMemoryCommand(said), { action: "forget_notes" }, said);
  assert.deepEqual(parseMemoryCommand("yes, delete all my notes"), { action: "forget_notes", sure: true });
  assert.deepEqual(parseMemoryCommand("delete all my notes about the plumber"), { action: "forget", query: "the plumber", note: true });
  assert.deepEqual(parseMemoryCommand("forget everything"), { action: "forget_all" });
  for (const said of ["yes", "Yes please", "yeah, do it", "go ahead"]) assert.ok(saysYes(said), said);
  for (const said of ["no", "yes but keep the gate code", "ok what's the weather", ""]) assert.ok(!saysYes(said), said);
  let notes = planRemember([], "the gate code is in my wallet").notes;
  assert.deepEqual(planForgetNotes(notes).notes, [], "one note is named as it goes"); assert.match(planForgetNotes(notes).reply, /gate code/);
  notes = planRemember(notes, "bins go out Friday").notes;
  const asks = planForgetNotes(notes); assert.equal(asks.notes, notes); assert.equal(asks.ask, true); assert.match(asks.reply, /2 notes/);
  assert.deepEqual(planForgetNotes(notes, true).notes, []);
  assert.match(planForgetNotes([]).reply, /no notes/);
});

test("notes are found by what was written and when", () => {
  for (const [said, want] of [
    ["what did I write about the plumber", { action: "find", query: "the plumber" }], ["what have I written about the car?", { action: "find", query: "the car" }],
    ["any notes about the plumber?", { action: "find", query: "the plumber" }], ["what's in my notes about the car", { action: "find", query: "the car" }],
    ["notes from last week", { action: "find", day: "last week" }], ["what did I write yesterday", { action: "find", day: "yesterday" }],
    ["what's in my notes", { action: "recall" }], ["what did I write down", { action: "recall" }], ["can you read my notes", { action: "recall" }],
  ]) assert.deepEqual(parseMemoryCommand(said), want, said);
});

test("the app keeps her answer, drafts a long one, and deletes all after yes", () => {
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  const section = app.slice(app.indexOf("function rejectLocalCommand("), app.indexOf("function deliverDueReminders("));
  const state = { memory: [], voice: { autoSpeak: false }, threads: [], statements: [] }, el = { prompt: { value: "" } }, told = [];
  const deps = { state, el, planTold, namedNote, outdatedNote, planForgetLast, planForgetNotes, noteFromChat, noteMeant, NOTHING_TO_KEEP, screenInput: () => [], isLocalCommandText: text => Boolean(parseMemoryCommand(text)), stopSpeech() {}, renderAll() {}, info: line => told.push(line),
    persistMemory() {}, persistConversations() {}, conversationTitle: text => text, talking: () => false, scrollToLatest() {} };
  const api = new Function("deps", `const {${Object.keys(deps).join(",")}}=deps;let refusedLine="";${section}return {handleMemoryCommand,notesAsked}`)(deps);
  const thread = { messages: [], title: "New conversation" }, last = () => thread.messages.at(-1);
  const tell = text => { api.handleMemoryCommand(parseMemoryCommand(text), text, thread, { failureDraft: text }); return last()?.content; };
  thread.messages.push({ role: "user", content: "how tall is Everest?" }, { role: "assistant", content: "8,849 m." });
  assert.equal(tell("save that as a note"), "I will remember that: “How tall is Everest? 8,849 m”.");
  assert.equal(tell("save that as a note"), "I already hold that.");
  thread.messages.push({ role: "user", content: "how do I bake bread?" }, { role: "assistant", content: "Mix flour and water. ".repeat(20) });
  assert.match(tell("save that as a note"), /too long/); assert.match(el.prompt.value, /^Take a note: Mix/); assert.equal(state.memory.length, 1);
  tell("note to self: buy stamps");
  tell("delete all my notes"); assert.equal(state.memory.length, 2); assert.ok(api.notesAsked.has(last()));
  assert.match(tell("yes, delete all my notes"), /All 2 notes/); assert.deepEqual(state.memory, []); assert.ok(!api.notesAsked.has(last()));
  assert.match(app, /notesAsked\.has\(current\(\)\?\.messages\.at\(-1\)\)&&saysYes\(said\)\?\{action:"forget_notes",sure:true\}/);
});
