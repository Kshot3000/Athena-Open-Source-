// OPENER-1: she opens a talk when somebody has no subject, or names one they like, and keeps it going.
import test from "node:test";
import assert from "node:assert/strict";
import { openTalk, withOpenNote } from "../ui/openers.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { justTalking } from "../ui/just-talk.mjs";

const NOW = new Date(2027, 0, 2, 18), quick = (line, earlier = []) => parseQuickRequest(line, NOW, earlier.at(-1) ?? "", earlier, [], earlier)?.answer ?? "";

test("with no subject she asks something anyone can answer", () => {
  for (const line of ["what should we talk about", "let's talk", "let's talk about something", "talk to me", "i'm bored, talk to me", "ask me something", "ask me a question", "keep me company", "hey athena, what do you want to talk about?", "i'm driving home, talk to me", "i'm waiting at the doctor's, talk to me"]) assert.match(quick(line), /\?$/, line);
  assert.match(quick("i'm driving, talk to me"), /^Gladly, I'll keep you company/);
});

test("the same question doesn't come twice, and a line read twice gets the same one", () => {
  const seen = new Set(); for (let turn = 0; turn < 6; turn++) { const before = Array(turn).fill("yes"), first = openTalk("ask me something", before); assert.equal(openTalk("ask me something", before), first); assert.ok(!seen.has(first), first); seen.add(first); }
});

test("a subject they like gets something true and a question about it", () => {
  for (const [line, form] of [["i like space", /Venus/], ["let's talk about dinosaurs", /T\. rex/], ["i'm into cars", /1900/], ["i love baking", /flour/], ["i'm a big football fan", /11 minutes/], ["do you know anything about space", /Venus/], ["i love knitting", /proudest/]]) { assert.match(quick(line), form, line); assert.match(quick(line), /\?$/, line); }
  assert.match(quick("let's talk about music", ["thanks"]), /choir/);
  for (const [line, before] of [["i like tea", ["what should i drink in the morning"]], ["i like tea", ["my daughter has no friends"]], ["what about beer", []], ["i love my wife", []], ["i like turtles on toast", []], ["what do i talk about", []]]) assert.equal(openTalk(line, before), "", line);
});

test("news and something on one's mind: she listens", () => {
  for (const line of ["guess what", "you'll never guess what happened", "i have big news"]) assert.equal(quick(line), "Tell me, I'm curious.", line);
  for (const line of ["can i tell you something", "i need to talk", "can we talk"]) assert.match(quick(line), /I'm listening/, line);
  assert.equal(openTalk("guess what the capital of peru is"), "");
});

test("after something sad no cheerful question", () => {
  for (const before of [["my dad died last week"], ["i feel so lonely", "yeah"], ["she broke up with me"]]) for (const line of ["talk to me", "keep me company", "let's talk about music"]) assert.equal(openTalk(line, before), "", before.join(" / "));
  assert.match(openTalk("can we talk", ["my dad died last week"]), /listening/);
});

test("what follows is talk: no long thought, and one line of guidance for her model", () => {
  for (const talk of [["let's talk about space", "yeah the planets mostly"], ["what should we talk about", "paris"], ["talk to me", "italy in 2019 with my wife"], ["keep me company", "my grandma, she taught me to sew"]]) assert.ok(justTalking(talk.at(-1), talk.slice(0, -1), true), talk.join(" / "));
  assert.ok(!justTalking("remind me to call mom", ["ask me something"], true)); assert.ok(!justTalking("how much is 20 percent of 80", ["ask me something"], true));
  const chat = (ask, said) => withOpenNote([{ role: "user", content: "hi" }, { role: "assistant", content: ask }, { role: "user", content: said }], said).at(-1).content;
  assert.match(chat(openTalk("i love knitting"), "a blanket for my granddaughter"), /They answer what you asked/); assert.match(chat("Tell me, I'm curious.", "my sister is having twins"), /still to come/); assert.match(chat("Hello.", "i love bowling"), /something they like/);
  for (const [ask, said] of [["Hello.", "a blanket"], [openTalk("i love knitting"), "my grandma died"], [openTalk("i love knitting"), "what about you?"]]) assert.equal(chat(ask, said), said);
});
