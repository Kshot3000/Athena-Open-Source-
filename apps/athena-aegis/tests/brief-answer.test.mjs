// BRIEF-CARD-1: what she says about a briefing can be read into its parts, no letter is lost, and every part has its picture.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { briefThings, readBrief, splitSteps, stepThing } from "../ui/brief-answer.mjs";
import { knownPart, openingWords, parseRoutineCommand, planRoutine, routineListReply } from "../ui/routines.mjs";

const NOW = new Date(2027, 0, 4, 10, 0), whole = read => read.parts.map(({ text }) => text).join(""), of = (read, kind) => read.parts.find(each => each.kind === kind)?.text, steps = text => splitSteps(text).filter(({ kind }) => kind === "step").map(each => each.text);
const made = ask => planRoutine([], parseRoutineCommand(ask, NOW), { now: NOW });

test("a briefing that is set up", () => {
  const { reply } = made("every weekday at 7:30 tell me the weather, my calendar and the news"), read = readBrief(reply);
  assert.ok(read, reply); assert.equal(whole(read), reply); assert.equal(of(read, "most"), "Every weekday at 7:30 am"); assert.deepEqual(steps(read.steps), ["the weather", "your calendar", "the news"]);
});
test("one that is changed, paused, back, and told about", () => {
  for (const [text, most, count] of [
    ["All right, every day at 7:30 am: the weather, your calendar, the news and the scores. The next time is tomorrow at 7:30 am.", "every day at 7:30 am", 4], ["As it was: every day at 7:30 am, the weather and the scores.", "every day at 7:30 am", 2],
    ["Not tomorrow: the weather, your calendar and a joke. The next time is on Wednesday at 7:30 am.", "Not tomorrow", 3], ["Paused until Monday, January 4: the weather. The next time is on Monday at 7:30 am.", "Paused until Monday, January 4", 1],
    ["Every weekday at 7:30 am: the weather and a joke. Paused until Monday, January 4. The next time is on Monday at 7:30 am.", "Every weekday at 7:30 am", 2], ["It comes again as before: the weather and a joke. The next time is tomorrow at 7:30 am.", "It comes again as before", 2],
  ]) { const read = readBrief(text); assert.ok(read, text); assert.equal(whole(read), text); assert.equal(of(read, "most"), most); assert.equal(steps(read.steps).length, count, text); }
});
test("the greeting that opens it", () => {
  const { routine } = made("every day at 7 tell me the weather, my reminders and the news"), at = new Date(2027, 0, 5, 7, 0);
  for (const [asked, late, hello, most] of [[false, false, "morning", "Good morning"], [true, false, "", "Here is your routine"], [false, true, "morning", "Good morning"]]) { const text = openingWords({ routine, at, late, asked }, at), read = readBrief(text); assert.ok(read, text); assert.equal(whole(read), text); assert.equal(read.hello, hello); assert.equal(of(read, "most"), most); }
});
test("every part a briefing can have shows a picture, and each is there", () => {
  for (const words of ["weather", "weather in Paris", "calendar", "email", "reminders", "to-do list", "shopping list", "news", "world news", "scores", "stocks", "night sky", "bills", "habits", "bitcoin", "joke", "fun fact"]) assert.ok(stepThing(knownPart(words)?.label ?? ""), words);
  for (const file of briefThings()) assert.ok(existsSync(new URL(`../ui/assets/${file}.webp`, import.meta.url)), file);
});
test("anything else stays a sentence", () => {
  for (const text of [routineListReply([made("every day at 7 tell me the news").routine]), routineListReply([]), "I give you no briefing by myself yet. Say “every morning at 7 brief me” and I will: the weather, your calendar and the news.", "Until when? Say “until Monday”, “for a week” or “just today”. To end it for good, say “cancel it”.", "Cancelled. I will no longer do this every weekday at 7:00 am: the weather and a joke.", "Put back. It repeats as before.", "You already have that routine. Say “what are my routines?” to see them."]) assert.equal(readBrief(text), null, text);
});
