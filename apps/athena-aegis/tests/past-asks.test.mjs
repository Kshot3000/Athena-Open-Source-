import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePastAsk, pastReply } from "../ui/past-asks.mjs";

test("asking what was asked is told from other questions", () => {
  for (const [text, when] of [["what did i ask you yesterday", "yesterday"], ["What did we talk about last week?", "last week"], ["what were we talking about", ""], ["what have I asked you today", "today"], ["can you remind me what we talked about last time", "last time"]]) assert.deepEqual(parsePastAsk(text), { when, pick: "" }, text);
  for (const text of ["what did I ask you to buy", "what did my boss say yesterday", "what did Lincoln say", "what happened yesterday", "what did you say", "what did we do in Iraq"]) assert.equal(parsePastAsk(text), null, text);
});
const now = new Date(2026, 11, 23, 10), at = (day, hour) => new Date(2026, 11, day, hour), ask = (content, ts) => ({ role: "user", content, ts });
const threads = [{ id: "now", messages: [ask("hello", at(23, 9))] }, { id: "a", messages: [ask("Plan my dinners", at(22, 18)), { role: "assistant", content: "Sure", ts: at(22, 18) }, ask("plan my dinners", at(22, 19)), ask("What is a deductible?", at(22, 20))] }, { id: "b", messages: [ask("Old one", at(10, 8))] }];
test("the list comes from the chats, oldest first and each once", () => {
  assert.equal(pastReply({ when: "yesterday" }, threads, { now, current: "now" }), "Yesterday you asked:\n\n- plan my dinners\n- What is a deductible?");
  assert.equal(pastReply({ when: "" }, threads, { now, current: "now" }), "Last time you asked:\n\n- plan my dinners\n- What is a deductible?");
  assert.match(pastReply({ when: "today" }, threads, { now, current: "now" }), /^Today you asked:\n\n- hello$/);
  assert.match(pastReply({ when: "yesterday" }, threads, { now, private: m => /deductible/.test(m.content) }), /dinners$/);
});
test("nothing there is said, with the reason when chats are not kept", () => {
  assert.equal(pastReply({ when: "last week" }, [], { now }), "There is nothing from last week in the chats on this device.");
  assert.match(pastReply({ when: "" }, threads.slice(0, 1), { now, current: "now", kept: false }), /no earlier chat on this device\. Chats go when Athena closes/);
  const many = [{ id: "m", messages: Array.from({ length: 9 }, (_, i) => ask(`Question ${i}`, at(22, i + 1))) }];
  assert.match(pastReply({ when: "yesterday" }, many, { now }), /- Question 3\n[\s\S]*- Question 8\n\nAnd 3 more\. Open Chats/);
});
test("only the first or the last one, when that is what they want", () => {
  for (const [text, when, pick] of [["what was the first thing i asked you today", "today", "first"], ["whats the last thing I said to you", "", "last"], ["what was my last question", "", "last"], ["tell me the first thing we talked about yesterday", "yesterday", "first"], ["what was the first thing i asked in this chat", "here", "first"]]) assert.deepEqual(parsePastAsk(text), { when, pick }, text);
  for (const text of ["what was the first thing", "what was the first car", "what is the last thing you said", "what was the last question on the test", "whats my first class today"]) assert.equal(parsePastAsk(text), null, text);
  const tell = (when, pick, more) => pastReply({ when, pick }, threads, { now, current: "now", ...more });
  assert.equal(tell("today", "first"), "The first thing you asked today, at 9:00 AM, was: “hello”.");
  assert.equal(tell("yesterday", "last"), "The last thing you asked yesterday, on Tuesday, December 22 at 8:00 PM, was: “What is a deductible?”.");
  assert.equal(tell("", "first"), "The first thing you asked in this chat, at 9:00 AM, was: “hello”.");
  assert.equal(tell("", "last"), "The last thing you asked, at 9:00 AM, was: “hello”.");
  assert.match(tell("last week", "first"), /nothing from last week/);
});
