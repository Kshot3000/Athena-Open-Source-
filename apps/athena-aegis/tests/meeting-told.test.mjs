// MEETING-TOLD-1: what stands in the notes of a meeting is read out of them, from the meeting that was meant.
import assert from "node:assert/strict";
import test from "node:test";
import { tellMeeting } from "../ui/meeting-told.mjs";

const NOW = new Date(2026, 11, 31, 10), day = back => NOW - back * 864e5;
const note = (kind, text, more = {}) => ({ kind, text, line: 0, ...(kind === "todo" ? { who: "", when: "", ticked: false } : {}), ...more });
const meeting = (id, title, back, items, more = {}) => ({ id, title, at: day(back), seconds: 1800, lines: [{ t: 0, text: "Hello everybody." }], items, read: 1, summary: `${title} went well.`, marks: [], done: true, ...more });
const MET = [
  meeting("a", "Team meeting", 0, [note("decision", "The launch moves to March 15."), note("todo", "Send the revised budget", { who: "Maria", when: "Friday" }), note("todo", "Order boxes", { who: "Ben", ticked: true }), note("question", "Who has the keys?"), note("point", "Sales are up.")]),
  meeting("b", "Call with the insurance", 1, [note("todo", "Mail the photos", { who: "Ana" }), note("point", "They pay half.")]),
  meeting("c", "Budget", 6, [note("decision", "No new forklift.")]),
];
const ask = (said, more) => tellMeeting(said, MET, { now: NOW, ...more });

test("the newest meeting is the one that is meant", () => {
  assert.equal(ask("what did we decide in the last meeting?").text, "Decided in “Team meeting” today:\n\n- The launch moves to March 15.".replace("15.", "15"));
  assert.match(ask("what are the action items from the meeting").text, /- Maria: Send the revised budget \(Friday\)\n\nOne more is ticked off\.$/);
  assert.match(ask("summarize the meeting").text, /Team meeting went well\.\n\n- Sales are up\.$/); assert.match(ask("what are the open questions from our last meeting").text, /- Who has the keys\?$/);
});
test("a meeting is found by its name and by its day", () => {
  for (const said of ["what was the insurance call about", "what was my call with the insurance about?", "what was said in the insurance call", "what did we talk about in yesterday's meeting", "sum up the meeting yesterday"]) assert.equal(ask(said)?.id, "b", said);
  assert.equal(ask("what did we decide in the budget meeting").id, "c"); assert.match(ask("what are the open questions from the budget meeting").text, /^No open question is in the notes/);
  assert.match(ask("what was the marketing meeting about").text, /^I have no notes of that meeting\./);
});
test("one person's part", () => { assert.match(ask("what did Maria say she would do in the team meeting").text, /^For Maria from “Team meeting” today:\n\n- Send the revised budget \(Friday\)$/); assert.equal(ask("what does Carl have to do from the team meeting")?.text, undefined); });
test("all meetings at once", () => {
  const { text } = ask("what do I have to do from my meetings"); assert.match(text, /Maria: Send/); assert.match(text, /Ana: Mail/); assert.ok(!text.includes("Order boxes"));
  assert.match(ask("what meetings do I have notes of").text, /^I have notes of 3 meetings:\n\n- Team meeting, today\n/);
});
test("the next sentence stays with the meeting, and \"the last one\" does not", () => { assert.equal(ask("and the decisions?", { lately: "c" }).id, "c"); assert.equal(ask("and the decisions?"), null); assert.equal(ask("sum up the last meeting", { lately: "c" }).id, "a"); });
test("anything else about a named meeting goes to her, with that meeting", () => assert.deepEqual(ask("who said yes in the insurance call"), { id: "b", ask: "who said yes in the insurance call" }));
test("other questions are left alone", () => {
  for (const said of ["when is my next meeting", "what time is the team meeting", "when is the team meeting", "what's on my calendar for the team meeting", "what did we decide", "what is the meaning of life", "remind me of the meeting", "call the insurance", "what should I wear to the meeting", "write a summary of the civil war"]) assert.equal(ask(said), null, said);
  assert.equal(tellMeeting("what did we decide in the last meeting", []), null);
  // Notes that are not written yet are read by her.
  assert.equal(tellMeeting("what did we decide in the last meeting", [meeting("d", "", 0, [], { summary: "", done: false })], { now: NOW }), null);
});
