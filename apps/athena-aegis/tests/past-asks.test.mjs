import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePastAsk, pastReply } from "../ui/past-asks.mjs";

test("asking what was asked is told from other questions", () => {
  for (const [text, when] of [["what did i ask you yesterday", "yesterday"], ["What did we talk about last week?", "last week"], ["what were we talking about", ""], ["what have I asked you today", "today"], ["can you remind me what we talked about last time", "last time"]]) assert.equal(parsePastAsk(text), when, text);
  for (const text of ["what did I ask you to buy", "what did my boss say yesterday", "what did Lincoln say", "what happened yesterday", "what did you say", "what did we do in Iraq"]) assert.equal(parsePastAsk(text), null, text);
});
const now = new Date(2026, 11, 23, 10), at = (day, hour) => new Date(2026, 11, day, hour), ask = (content, ts) => ({ role: "user", content, ts });
const threads = [{ id: "now", messages: [ask("hello", at(23, 9))] }, { id: "a", messages: [ask("Plan my dinners", at(22, 18)), { role: "assistant", content: "Sure", ts: at(22, 18) }, ask("plan my dinners", at(22, 19)), ask("What is a deductible?", at(22, 20))] }, { id: "b", messages: [ask("Old one", at(10, 8))] }];
test("the list comes from the chats, oldest first and each once", () => {
  assert.equal(pastReply("yesterday", threads, { now, current: "now" }), "Yesterday you asked:\n\n- plan my dinners\n- What is a deductible?");
  assert.equal(pastReply("", threads, { now, current: "now" }), "Last time you asked:\n\n- plan my dinners\n- What is a deductible?");
  assert.match(pastReply("today", threads, { now, current: "now" }), /^Today you asked:\n\n- hello$/);
  assert.match(pastReply("yesterday", threads, { now, private: m => /deductible/.test(m.content) }), /dinners$/);
});
test("nothing there is said, with the reason when chats are not kept", () => {
  assert.equal(pastReply("last week", [], { now }), "There is nothing from last week in the chats on this device.");
  assert.match(pastReply("", threads.slice(0, 1), { now, current: "now", kept: false }), /no earlier chat on this device\. Chats go when Athena closes/);
  const many = [{ id: "m", messages: Array.from({ length: 9 }, (_, i) => ask(`Question ${i}`, at(22, i + 1))) }];
  assert.match(pastReply("yesterday", many, { now }), /- Question 3\n[\s\S]*- Question 8\n\nAnd 3 more\. Open Chats/);
});
