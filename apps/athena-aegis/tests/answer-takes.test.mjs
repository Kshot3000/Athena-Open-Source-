// ANOTHER-WAY-1: another answer to the same question, and the ones before it.
import test from "node:test";
import assert from "node:assert/strict";
import { MOST_ANSWERS, answerPlace, answersOf, keepEarlier, onlyTheAnswer, parseTurnBack, turnTo, waysAgain, workedOn } from "../ui/answer-takes.mjs";
import { decodeConversations, encodeConversations } from "../ui/conversation-store.mjs";

const at = minute => new Date(Date.UTC(2026, 11, 23, 9, minute)), answer = (content, minute, more = {}) => ({ role: "assistant", content, mode: "athena", ts: at(minute), ...more });
const three = () => { const web = [{ url: "https://example.org/a", title: "A", kind: "read" }], first = answer("one", 1, { web, cut: true }), second = keepEarlier(answer("two", 2), first); return keepEarlier(answer("three", 3, { quick: "4B" }), second); };

test("every answer stays, in the order they came, with what belongs to it", () => {
  const m = three();
  assert.equal(m.content, "three"); assert.deepEqual(answerPlace(m), { at: 2, of: 3 }); assert.deepEqual(answersOf(m).map(a => a.content), ["one", "two", "three"]);
  assert.equal(turnTo(m, 0), true); assert.equal(m.content, "one"); assert.equal(m.web[0].title, "A"); assert.equal(m.cut, true); assert.equal(m.quick, undefined, "what belonged to another answer goes with it"); assert.equal(+m.ts, +at(1));
  assert.deepEqual(answersOf(m).map(a => a.content), ["one", "two", "three"]); assert.equal(turnTo(m, 1), true); assert.equal(m.web, undefined); assert.deepEqual(answerPlace(m), { at: 1, of: 3 });
  assert.equal(turnTo(m, 1), false); assert.equal(turnTo(m, 3), false); assert.equal(turnTo(m, -1), false); assert.equal(m.role, "assistant");
  // A box ticked on the screen stays ticked behind another answer.
  m.content = "two, ticked"; turnTo(m, 2); assert.equal(answersOf(m)[1].content, "two, ticked");
  // A new one comes last, also when an earlier one was on the screen.
  turnTo(m, 0); const next = keepEarlier(answer("four", 4), m); assert.deepEqual(answersOf(next).map(a => a.content), ["one", "two, ticked", "three", "four"]); assert.deepEqual(answerPlace(next), { at: 3, of: 4 });
});

test("the oldest goes when there are too many", () => {
  let m = answer("a0", 0); for (let i = 1; i < 10; i++) m = keepEarlier(answer(`a${i}`, i), m);
  assert.equal(answerPlace(m).of, MOST_ANSWERS); assert.equal(answerPlace(m).at, MOST_ANSWERS - 1); assert.equal(m.content, "a9"); assert.equal(answersOf(m)[0].content, `a${10 - MOST_ANSWERS}`);
});

test("they are kept with the chat, and a turned one is written again", () => {
  const m = three(); turnTo(m, 0); const thread = { id: "t1", title: "Sky", messages: [{ role: "user", content: "why", mode: "athena", ts: at(0) }, m], draft: "" };
  const back = decodeConversations(encodeConversations([thread]).json); assert.equal(back.problem, null); const kept = back.threads[0].messages[1];
  assert.deepEqual(answersOf(kept).map(a => a.content), ["one", "two", "three"]); assert.equal(kept.content, "one"); assert.ok(answersOf(kept).every(a => a.ts instanceof Date)); assert.equal(kept.takes.others[0].role, undefined);
  turnTo(kept, 2); assert.equal(kept.content, "three"); turnTo(kept, 0); assert.equal(kept.web[0].url, "https://example.org/a");
  turnTo(m, 2); assert.equal(decodeConversations(encodeConversations([thread]).json).threads[0].messages[1].content, "three");
  // A damaged store costs the other answers, never the chat.
  const odd = JSON.parse(encodeConversations([thread]).json); odd.threads[0].messages[1].takes = { at: 99, others: [{ content: 5 }, null, { content: "x", ts: "never" }] };
  const got = decodeConversations(JSON.stringify(odd)); assert.equal(got.threads[0].messages.length, 2); assert.equal(got.threads[0].messages[1].takes, undefined);
});

test("Try again offers only what makes sense for this answer", () => {
  const ids = (m, more) => waysAgain(m, more).map(way => way.id), long = "Many words stand in this answer. ".repeat(20);
  assert.deepEqual(ids(answer(long, 1), { thinks: true }), ["again", "think", "shorter", "detail", "simpler"]); assert.deepEqual(ids(answer("Lima.", 1)), ["again"]); assert.deepEqual(ids(answer("The capital of Peru is Lima.", 1)), ["again", "detail"]);
  assert.deepEqual(ids(answer(long, 1, { cut: true })), ["again"], "one that broke off is asked for again"); assert.deepEqual(ids(answer(long, 1, { plain: true })), ["again"], "a text for another program is changed there");
  assert.deepEqual(ids(answer(long.repeat(20), 1), { room: 6000 }), ["again"], "one that fills her memory cannot be worked on");
});

test("her model works on her own answer, and its small talk stays away", () => {
  const sent = workedOn([{ role: "user", content: "why" }], "Because.", "shorter"); assert.deepEqual(sent.map(m => m.role), ["user", "assistant", "user"]); assert.match(sent[2].content, /shorter.*Keep the language/);
  assert.match(workedOn([], "Die Preise steigen, und das Geld ist weniger wert.", "detail").at(-1).content, /Write it in Deutsch/); assert.match(workedOn([], "The sky is blue and that is all.", "simpler").at(-1).content, /Write it in English/);
  assert.equal(onlyTheAnswer("Here is a shorter version:\n\nAir scatters blue light.\n\nLet me know if you want more!", "Long."), "Air scatters blue light.");
  assert.equal(onlyTheAnswer("**Rome** is old.\n\n## Why\n\nIt was built early.", "Rome is old."), "**Rome** is old.\n\n## Why\n\nIt was built early.", "bold words and headings are hers"); assert.equal(onlyTheAnswer("Sure:\n\n", "x"), "Sure:");
});

test("the owner can say which one is meant", () => {
  const m = three(), to = text => parseTurnBack(text, m);
  for (const text of ["go back to the first answer", "show me the original answer again", "the first one was better", "I liked your first answer better", "ok, back to your first answer please".replace("back to", "go back to")]) assert.equal(to(text), 0, text);
  for (const text of ["show me the previous answer", "go back to the other one", "the second answer was better", "give me the earlier version back", "use the one before"]) assert.equal(to(text), 1, text);
  for (const text of ["show the last answer", "the new one is better"]) assert.equal(to(text), 2, text);
  for (const text of ["show me the first photo", "who was the first president", "the first", "what was your first answer about", "give me another answer", "the fourth one was better", "go back"]) assert.equal(to(text), null, text);
  assert.equal(parseTurnBack("go back to the first answer", answer("only", 1)), null, "with one answer it is a message for her"); assert.equal(parseTurnBack("the first one", undefined), null);
  turnTo(m, 0); assert.equal(parseTurnBack("show me the other answer", m), 1);
});
