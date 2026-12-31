// RECORDING-TALK-1: what is said about voice recordings reaches them, and
// nothing about any other kind of recording does.
import assert from "node:assert/strict";
import test from "node:test";
import { answerRecorderTalk, justRecorded, parseRecorderTalk, recordingDocument, savedWords } from "../ui/recorder-talk.mjs";
import { createRecordings } from "../ui/recorder-store.mjs";
import { documentForModel, pickPassages } from "../ui/document-passages.mjs";
import { requests, routeOf } from "./everyday/route.mjs";

const now = new Date(2026, 11, 31, 15, 0), on = (back, hour) => +new Date(2026, 11, 31 - back, hour, 10);
const LINES = { a: ["Pick up milk and eggs.", "And the code for the garage is four seven one one."], b: ["Call the dentist about Friday."], c: ["The left hand has to be slower."], d: [] };
function shelf({ heard = {} } = {}) {
  const kept = new Map([["athena.recordings.v1", JSON.stringify({ v: 1, recordings: [
    { id: "a", name: "Shopping list", first: LINES.a[0], at: on(0, 10), seconds: 40, cuts: [] }, { id: "b", name: "", first: LINES.b[0], at: on(1, 15), seconds: 90, cuts: [] },
    { id: "c", name: "Piano lesson", first: LINES.c[0], at: on(3, 9), seconds: 600, cuts: [] }, { id: "d", name: "", first: "", at: on(9, 9), seconds: 20, cuts: [] }] })]]), gone = [];
  const storage = { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: key => kept.delete(key) };
  const store = createRecordings({ storage, sounds: { remove: async id => { gone.push(id); }, about: async id => ({ lines: LINES[id].map((text, nr) => ({ t: nr * 12, end: nr * 12 + 5, text })), heard: heard[id] ?? store.find(id).seconds }) } }); return { store, gone };
}
const { store: shelved } = shelf(), ALL = shelved.all(), read = (said, more = {}) => parseRecorderTalk(said, { all: ALL, now, ...more }), meant = (said, more) => { const wish = read(said, more); return wish && [wish.do, ...(wish.ref?.ids ?? [])].join(" "); };

test("a recording is found by when, by name and by what is in it", () => {
  for (const [said, want] of [["play my last recording", "play a"], ["Hey Athena, can you play back my latest voice memo?", "play a"], ["play the recording called Piano lesson", "play c"], ["play the dentist recording", "play b"], ["play yesterday's recording", "play b"], ["play the recording I made on Monday", "play c"], ["play the oldest recording", "play d"], ["play the longest recording", "play c"],
    ["what did I say in my last recording", "read a"], ["read me my last voice note", "read a"], ["transcribe my last voice memo", "read a"], ["turn my recording into text", "read a"], ["what does my last recording say?", "read a"],
    ["find the recording about the dentist", "find b"], ["which recording mentions the garage code", "find"], ["search my recordings for dentist", "find"], ["did I say anything about the car in my recordings", "find"], ["where is the recording from Monday", "find c"],
    ["what time did I say in my last recording", "ask a"], ["summarize my last recording", "ask a"], ["what is my last recording about", "ask a"], ["give me the key points of my last recording", "ask a"], ["what did I say about the dentist in my last recording", "ask a"],
    ["delete my last recording", "delete a"], ["delete all my recordings", "delete a b c d"], ["trim my last recording", "cut a"], ["email my last recording to Sam", "send a"], ["how long is my last recording", "tell a"], ["open the piano lesson recording", "open c"], ["how many recordings do I have", "count"], ["what did I record yesterday", "list"], ["list my recordings", "list"]]) assert.equal(meant(said), want, said);
  assert.deepEqual(read("rename my last recording to Garden Plans"), { do: "rename", ref: { ids: ["a"] }, name: "Garden Plans" }); assert.deepEqual(read("call my last recording Garden plans"), { do: "rename", ref: { ids: ["a"] }, name: "Garden plans" });
  assert.equal(read("save my last recording as mp3").as, "MP3"); assert.equal(read("save the words of my last recording").kind, "words"); assert.equal(read("save my last recording as a text file").kind, "words"); assert.equal(read("save my last recording").kind, "sound");
});
test("a length of time ends the recording, and an hour is the most", () => {
  for (const [said, wish] of [["record for 5 minutes", { do: "record", most: 300 }], ["record a 30 second voice note", { do: "record", most: 30 }], ["record my voice for half an hour", { do: "record", most: 1800 }], ["record a voice memo called Rain for two minutes", { do: "record", most: 120, name: "Rain" }], ["record 2 hours of audio", { do: "record", most: 3600, over: true }]]) assert.deepEqual(read(said), wish, said);
  assert.equal(meant("stop recording", { live: true }), "stop"); assert.equal(meant("pause the recording", { live: true }), "pause"); assert.equal(meant("resume recording", { live: true }), "go"); assert.equal(meant("stop recording"), "idle");
});
test("after her answer, a short sentence is enough", () => {
  const lately = { id: "b", again: "play" };
  for (const [said, want] of [["play it", "play b"], ["read it to me", "read b"], ["call it Teeth", "rename b"], ["delete it", "delete b"], ["and the one before that?", "play c"], ["what about the next one", "play a"], ["what did I say in it", "read b"], ["summarize it", "ask b"], ["save it", "save b"], ["how long is it", "tell b"]]) assert.equal(meant(said, { lately }), want, said);
  for (const said of ["play it", "delete it", "read it to me", "summarize it", "save it", "the second one", "yes", "undo that", "call it Teeth", "what is it about"]) assert.equal(meant(said), null, `${said}, with nothing before it`);
  for (const said of ["thanks", "what's the weather", "what is the capital of France", "remind me to call the dentist", "call it a day", "set a timer for 5 minutes", "add milk to my list", "play some jazz", "write a poem about it"]) assert.equal(meant(said, { lately }), null, said);
  const asked = { among: ["a", "c"], wish: { do: "read" } }; assert.equal(meant("the second one", { lately: asked }), "read c"); assert.equal(meant("piano lesson", { lately: asked }), "read c"); assert.equal(meant("what is 5 plus 5", { lately: asked }), null);
});
test("other recordings and other wishes are left alone", () => {
  for (const said of ["play a recording of rain", "play the recording of the concert", "record the meeting", "record my screen", "record the meeting for 5 minutes", "what is a recording studio", "delete my last note", "delete my last message", "transcribe this voice message", "transcribe an audio file for me", "record my weight for 5 days", "what did I say in the meeting", "summarize my last meeting", "find my last photo", "call my last boss", "call my mom", "play my last song", "read my last email", "save my last answer", "how many records do the beatles have", "what is the world record for running", "rename my list to Garden", "stop", "pause", "play the last one", "open the last one", "find the recording studio nearest to me", "cut the grass", "edit my last photo", "send my last invoice", "write down that I paid the rent", "make a recording studio playlist"]) assert.equal(read(said), null, said);
  // Nothing an ordinary person asks of another tool ends here, with recordings or without.
  for (const { want, ask } of requests) if (!want.includes("recorder")) for (const all of [ALL, []]) assert.equal(parseRecorderTalk(ask, { all, now }), null, ask);
  assert.equal(routeOf("what did I say in my last recording"), "recorder");
});
const ask = async (store, said, lately = null, more = {}) => { const wish = parseRecorderTalk(said, { all: store.all(), lately, now }); assert.ok(wish, `read: ${said}`); return answerRecorderTalk(wish, store, { now, lately, ...more }); };
test("she answers from the words that were written down", async () => {
  const { store } = shelf(); let told = await ask(store, "what did I say in my last recording"); assert.equal(told.text, `“Shopping list”, from today at 10:10 AM:\n\n${LINES.a.join(" ")}`); assert.equal(told.open, undefined);
  told = await ask(store, "which recording mentions the garage code"); assert.equal(told.text, "In “Shopping list”, from today at 10:10 AM, at 0:12: “And the code for the garage is four seven one one.”\n\nSay “play it” and I start there.");
  told = await ask(store, "play it", told.lately); assert.deepEqual(told.open, { do: "one", id: "a", play: true, at: 12 });
  told = await ask(store, "and the one before that", told.lately); assert.deepEqual(told.open, { do: "one", id: "b", play: true });
  assert.equal((await ask(store, "find the recording about bananas")).text, "None of your 4 recordings says anything about “bananas”.");
  assert.equal((await ask(store, "play the recording from last month")).text, "You recorded nothing last month. Your newest is “Shopping list”, from today at 10:10 AM.");
  assert.equal((await ask(store, "how many recordings do I have")).text, "You have 4 recordings, 12 minutes and 30 seconds in all. The newest is “Shopping list”, from today at 10:10 AM.");
  assert.match((await ask(store, "list my recordings")).text, /^You have 4 recordings.*:\n\n1\. “Shopping list”, 0:40, today at 10:10 AM\n2\. “Call the dentist about Friday”, 1:30, yesterday at 3:10 PM\n3\. “Piano lesson”, 10:00, December 28 at 9:10 AM\n4\. 0:20, December 22 at 9:10 AM$/);
  assert.equal((await ask(store, "read the oldest recording")).text, "I heard no words in the recording from December 22 at 9:10 AM. Say “play it” to listen to it.");
  const empty = createRecordings({ storage: null, sounds: {} }); assert.equal((await answerRecorderTalk(parseRecorderTalk("play my last recording"), empty)).text, "You have no recordings yet. Say “record a voice note” to make one.");
});
test("what was not written down yet is said, never guessed", async () => {
  const { store } = shelf({ heard: { a: 0, b: 0 } }); let told = await ask(store, "summarize my last recording"); assert.equal(told.document, undefined); assert.deepEqual(told.open, { do: "one", id: "a" }); assert.match(told.text, /^I haven't written down “Shopping list” yet/);
  told = await ask(store, "read my last recording", null, { hearing: "She needs her hearing." }); assert.deepEqual([told.text, told.open], ["She needs her hearing.", undefined]);
  assert.match((await ask(store, "find the recording about bananas")).text, /2 of them are not written down yet, so I can't tell for those/);
});
test("deleting waits for a yes, and a new name can be taken back", async () => {
  const { store, gone } = shelf(); let told = await ask(store, "delete my last recording"); assert.match(told.text, /^Shall I delete “Shopping list”, from today at 10:10 AM, 40 seconds long\? It can't be brought back/); assert.equal(store.all().length, 4);
  let next = await ask(store, "no", told.lately); assert.equal(next.text, "Okay, nothing is deleted."); assert.deepEqual([store.all().length, gone], [4, []]);
  next = await ask(store, "yes", told.lately); assert.equal(next.text, "“Shopping list” is deleted."); assert.deepEqual([store.all().map(({ id }) => id), gone, next.gone], [["b", "c", "d"], ["a"], ["a"]]);
  told = await ask(store, "delete all my recordings"); assert.match(told.text, /^Shall I delete all 3 recordings\?/); assert.equal(store.all().length, 3); assert.equal(parseRecorderTalk("play some music", { all: store.all(), lately: told.lately, now }), null);
  told = await ask(store, "rename my last recording to Teeth"); assert.deepEqual([told.text, store.find("b").name], ["It is called “Teeth” now.", "Teeth"]); told = await ask(store, "undo that", told.lately); assert.equal(store.find("b").name, "");
});
test("two that fit are asked about, and the answer goes on with the same wish", async () => {
  const { store } = shelf(); store.change("c", { name: "Shopping for Ana" }); let told = await ask(store, "delete the shopping recording"); assert.match(told.text, /^Which one\?\n\n1\. “Shopping list”.*\n2\. “Shopping for Ana”/); assert.equal(store.all().length, 4);
  told = await ask(store, "the second one", told.lately); assert.match(told.text, /^Shall I delete “Shopping for Ana”/);
});
test("a question goes to her model with the words, their time and where they come from", async () => {
  const { store } = shelf(), told = await ask(store, "what is my last recording about"); assert.deepEqual([told.document.name, told.document.kind, told.document.of], ["Shopping list", "recording", "a"]);
  const sent = documentForModel(told.document, pickPassages(told.document, "what is it about")); assert.match(sent, /speech recognition/); assert.match(sent, /“0:00”\] Pick up milk/);
  const cut = recordingDocument({ ...store.find("a"), cuts: [[0, 10]] }, { lines: [{ t: 12, text: "Later." }] }, now); assert.equal(cut.parts[0].heading, "0:02", "time as it is heard, without what was cut");
  assert.equal(savedWords({ kind: "sound", as: "MP3" }, "Shopping list.wav"), "Saved as Shopping list.wav. It is a WAV file, because I can't make MP3 files."); assert.equal(savedWords({ kind: "sound" }, null), "It was not saved.");
});
test("right after a recording, short sentences are about that one", () => {
  const { store } = shelf(), all = store.all(), read = (said, live = false) => parseRecorderTalk(justRecorded(said), { all, live, now });
  assert.equal(read("stop", true).do, "stop"); assert.equal(read("I'm done", true).do, "stop"); assert.equal(read("pause", true).do, "pause"); assert.equal(read("go on", true).do, "go");
  for (const [said, act] of [["play it back", "play"], ["save it", "save"], ["delete it", "delete"], ["read it to me", "read"]]) { const wish = read(said); assert.equal(wish?.do, act, said); assert.deepEqual(wish.ref.ids, [all[0].id], said); }
  for (const said of ["tell me a joke", "play some music", "what's the weather", "open the calendar"]) assert.equal(justRecorded(said), said);
});
