// PRACTICE-TALK-1, DID-TELL-1: practice questions before a job interview, and "did I tell you".
import test from "node:test";
import assert from "node:assert/strict";
import { answersPractice, practiceTurn, thenNext, withPractice } from "../ui/practice-talk.mjs";
import { toldNow, withToldNow } from "../ui/did-tell.mjs";
import { isFlagged } from "../ui/aegis-screen.mjs";

const talk = (...lines) => lines.map((content, at) => ({ role: at % 2 ? "assistant" : "user", content }));
const BEFORE = talk("i have a job interview on thursday", "Good luck!", "its at a dentist office, front desk", "A good place to start.");
const asks = messages => /\*\*“(.+)”\*\*$/.exec(messages)?.[1];

test("she asks the questions, one after the other, and never one twice", () => {
  for (const words of ["ask me a question like they would", "can we practice", "interview me", "do a mock interview", "pretend you're the interviewer", "ok ask me some questions they might ask"]) assert.match(practiceTurn(words, BEFORE), /\*\*“Tell me a little about yourself\.”\*\*$/, words);
  assert.match(practiceTurn("can we practice for my interview", []), /Tell me a little/);
  const messages = [...BEFORE], seen = []; let reply = practiceTurn("interview me", messages);
  for (let i = 0; i < 7; i++) { seen.push(asks(reply)); messages.push({ role: "user", content: i ? "next" : "interview me" }, { role: "assistant", content: reply }); reply = practiceTurn("another one", messages); }
  assert.equal(new Set(seen).size, 7); assert.ok(seen.some(one => /angry about a mistake/.test(one)), "one for work with people"); assert.match(reply, /last one I have/);
  const plainJob = practiceTurn("interview me", talk("i have an interview at a warehouse", "Good luck!")); assert.ok(asks(plainJob));
});
test("an answer goes to her model with the question, and the next question follows", () => {
  const messages = [...BEFORE, ...talk("interview me", practiceTurn("interview me", BEFORE))], said = "um im dave and i worked at a store for 4 years";
  assert.ok(answersPractice(said, messages)); const beside = withPractice([...messages, { role: "user", content: said }], said).at(-1).content;
  assert.match(beside, /Tell me a little about yourself/); assert.ok(!isFlagged(beside));
  const reply = thenNext("That's warm and clear. Add why you want this job. What did you do there?", said, messages);
  assert.match(reply, /^That's warm and clear\. Add why you want this job\.\n\nNext one:\n\n\*\*“Why do you want to work here\?”\*\*$/);
  assert.equal(thenNext("That's warm. What did", said, messages, { done: false }).includes("Next one"), false);
  for (const other of ["was that ok?", "what should i wear", "set a timer for 5 minutes", "no", "next"]) assert.ok(!answersPractice(other, messages), other);
  assert.equal(thenNext("Yes, it was.", "was that ok?", messages), "Yes, it was.");
  // "Next" still goes on after a question in between.
  assert.match(practiceTurn("next", [...messages, ...talk("was that ok?", "Yes, it was.")]), /Why do you want to work here/);
});
test("stuck, done, and a no", () => {
  const messages = [...BEFORE, ...talk("interview me", practiceTurn("interview me", BEFORE))];
  assert.match(practiceTurn("i dont know what to say", messages), /Three short pieces[^]*Tell me a little about yourself\.”\*\*$/); assert.match(practiceTurn("ok thats enough thanks", messages), /You'll do fine/);
  const second = [...messages, ...talk("i like people and im organized", thenNext("That's warm.", "i like people and im organized", messages))]; assert.match(practiceTurn("was that ok?", second), /^Yes\. It was in your own words[^]*Why do you want to work here/);
  assert.match(practiceTurn("what if i dont get it", messages), /one real interview behind you/);
});
test("without an interview nothing starts", () => {
  for (const words of ["ask me a question", "quiz me", "next", "i dont know", "practice", "what if i dont get it", "thanks"]) assert.equal(practiceTurn(words, talk("i like history", "So do I.")), null, words);
  for (const words of ["what should i wear to the interview", "remind me of the interview at 9", "practice piano", "interview tips"]) assert.equal(practiceTurn(words, BEFORE), null, words);
});
test("did I tell you", () => {
  assert.equal(toldNow("did i tell you my husbands birthday is march 14"), "my husbands birthday is march 14"); assert.equal(toldNow("Have I told you that I'm allergic to nuts?"), "I'm allergic to nuts");
  for (const other of ["did i tell you about my trip", "did i lock the door", "what did i tell you about my trip", "did my boss tell you i am late"]) assert.equal(toldNow(other), null, other);
  const line = "did i tell you my husbands birthday is march 14", beside = (notes, ...before) => withToldNow([...talk(...before), { role: "user", content: line }], line, notes).at(-1).content;
  assert.match(beside([]), /hadn't told you/); assert.match(beside([{ text: "My husband's birthday is March 14." }]), /did tell you/); assert.match(beside([], "my husband's birthday is march 14", "Noted."), /did tell you/); assert.match(beside([{ text: "My husband is a cook." }]), /hadn't/); assert.ok(!isFlagged(beside([])));
});
