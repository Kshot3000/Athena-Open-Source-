// TOLD-DATES-1: days told in passing, asked about a sentence later. Nothing is kept by itself.
import assert from "node:assert/strict";
import test from "node:test";
import { foundNow, toldDate } from "../ui/told-dates.mjs";
import { thatSaid } from "../ui/that-said.mjs";

const NOW = new Date(2027, 0, 5, 10, 5), TWO = "I have a chem midterm on the 14th and a history paper due the 19th";
const tell = ask => toldDate(ask, [], NOW, { late: true }), next = (ask, asks = [TWO], more) => toldDate(ask, asks, NOW, more);
const day = due => due && `${due.getMonth() + 1}/${due.getDate()} ${due.getHours()}`;

test("two days told at once are said back, and she offers to keep them", () => {
  const { answer } = tell(TWO); assert.match(answer, /Chem midterm: Thursday, January 14, in 9 days/); assert.match(answer, /History paper due: Tuesday, January 19, in 14 days/); assert.match(answer, /Shall I put them on your calendar\?$/);
});
test("what nobody tells a calendar stays talk", () => {
  for (const ask of ["I have chemo on Monday", "I have a first date on Friday", "I have to work Friday", "I have a lot on Friday", "the store is closed Monday", "I have a feeling Friday will be bad", "the funeral is on Friday and the wake on Thursday", "take a note that the report is due friday"]) assert.equal(tell(ask), null, ask);
});
test("asked about one of them", () => {
  assert.match(next("when is the history paper due").answer, /January 19/); assert.match(next("how many days until the midterm").answer, /\b9 days/); assert.match(next("what about the paper").answer, /January 19/);
  const piano = next("when is piano", ["Emma has soccer Tuesdays at 4 and piano Thursdays at 3:30"]).answer; assert.match(piano, /Thursday at 3:30/); assert.doesNotMatch(piano, /soccer/i);
});
test("\"yes, remind me\" to her offer of the calendar sets the reminder", () => {
  const due = next("yes, remind me", ["my car payment is due on the 20th"]).remind; assert.equal(day(due.due), "1/20 9"); assert.equal(due.text, "car payment due");
  const timed = next("remind me about it instead", ["I have a midterm Thursday at 2"]).remind; assert.equal(day(timed.due), "1/7 13", "an hour before"); assert.match(timed.text, /^midterm \(at 2:00/);
});
test("a reminder counts from the day it is for", () => {
  assert.equal(day(next("remind me to start the paper 3 days before").remind.due), "1/16 9", "the paper, not the midterm");
  assert.equal(day(next("remind me to start studying a week before").remind.due), "1/7 9");
  // After that reminder "the day before" is the day before the midterm, not before the reminder.
  const after = next("remind me the day before", [TWO], { lastAsk: "remind me to start studying a week before" }).remind; assert.equal(day(after.due), "1/13 9"); assert.match(after.text, /midterm/i);
  assert.match(next("remind me the day before").answer, /Before which one/);
  assert.equal(thatSaid("remind me the day before", [TWO], "- Chem midterm\n\nShall I put them on your calendar?"), null, "left to this one");
  assert.equal(thatSaid("remind me to start the paper 3 days before", [TWO], "All right."), null, "not from the first day it finds");
});
test("a yes puts all of them on the calendar, a no none", () => {
  const { parts } = next("yes please"); assert.equal(parts.length, 2); assert.ok(parts.some(part => /chem midterm on my calendar on January 14, 2027/.test(part))); assert.ok(parts.some(part => /history paper due on my calendar on January 19, 2027/.test(part)));
  assert.ok(next("no thanks").answer);
});
test("how far away the day in her last answer is", () => {
  const far = ask => next(ask, [], { lastAnswer: "It is on your calendar: Dentist, on Saturday, March 6 from 2 pm to 3 pm." })?.answer;
  assert.match(far("how many weeks away is it"), /8 weeks and 4 days/); assert.match(far("how many days away is it"), /60 days/);
  assert.equal(next("how many weeks away is it", [], { lastAnswer: "Mars has two moons." }), null);
});
test("the day she could not find, told by the owner", () => {
  assert.ok(foundNow("it's next Thursday at 2:15 with Dr. Patel", "I can't find “doctor's appointment” on your calendar.")); assert.ok(!foundNow("it's next Thursday at 2:15", "It is sunny."));
});
test("talk about something else is left alone", () => { for (const ask of ["thank you", "I'm so nervous", "what should I eat", "how are you", "when is Easter", "what about you"]) assert.equal(next(ask), null, ask); });
