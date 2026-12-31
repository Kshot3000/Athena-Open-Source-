// NEXT-SENTENCE-1: the second sentence of a conversation with bills, spending, invoices, cards, workouts and recipes.
import test from "node:test";
import assert from "node:assert/strict";
import { createBills } from "../ui/bills-logic.mjs";
import { answerBill, parseBillRequest } from "../ui/bills-talk.mjs";
import { createTrack, answerTrack, parseTrackRequest } from "../ui/track.mjs";
import { parseWorkoutFollow } from "../ui/workout-source.mjs";
import { readRecipe, recipeSays } from "../ui/cook.mjs";
import { wantsDocument } from "../ui/answer-document.mjs";

const box = () => { const kept = new Map(); return { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: key => kept.delete(key) }; };
const NOW = new Date(2026, 11, 31, 10, 5);

test("a second bill and a price put right need no new beginning", () => {
  const bills = createBills({ storage: box, now: () => NOW }); let lately = null;
  const say = words => { const wish = parseBillRequest(words, bills, NOW, lately); if (!wish) return null; const told = answerBill(wish, bills, { locale: "en-US" }); lately = told.lately; return told.text; };
  say("add a bill: rent 1200 due on the 1st");
  assert.match(say("and internet 60 on the 15th"), /Internet, \$60\.00, every month\. Next on January 15/);
  assert.match(say("actually the internet is 65"), /\$65\.00/);
  assert.match(say("also water 30 on the 20th"), /Water/);
  for (const other of ["and my mom is coming on the 15th", "and dentist 60 on the 15th", "and what is 60 times 15", "and 3 eggs"]) assert.equal(parseBillRequest(other, bills, NOW, lately), null, other);
  assert.equal(parseBillRequest("and internet 60 on the 15th", bills, NOW), null, "nothing was said before");
});

test("another weight on another day, and one expense by its name", () => {
  const book = createTrack({ storage: box, now: () => NOW, changed() {}, pounds: true }); let lately = null;
  const say = words => { const wish = parseTrackRequest(words, NOW, { lately, book }); if (!wish) return null; const told = answerTrack(wish, book, { now: NOW, lately }); lately = told?.lately ?? null; return told?.reply; };
  say("I weighed 182 pounds today"); assert.match(say("and 180 yesterday"), /180 pounds, yesterday/); assert.equal(book.of("weight").length, 2);
  say("I spent $12 on gas"); assert.match(say("delete the gas one"), /Taken out: \$12 for gas/);
  say("log 7 hours of sleep"); assert.match(say("and 6 yesterday"), /6 hours/);
});

test("after a workout", () => {
  const gentle = { kind: "gentle", minutes: 10, parts: [] };
  assert.equal(parseWorkoutFollow("no jumping", gentle).kind, "gentle"); assert.equal(parseWorkoutFollow("no jumping", { ...gentle, kind: "strong" }).kind, "gentle");
  assert.deepEqual(parseWorkoutFollow("start", gentle), parseWorkoutFollow("again", gentle));
});

const PANCAKES = readRecipe("# Pancakes\n\nServes 4\n\n## Ingredients\n- 2 cups flour\n- 2 eggs\n- 1 1/2 cups milk\n\n## Instructions\n1. Whisk the flour, eggs and milk.\n2. Pour the batter into a hot pan and cook for 2 minutes.\n3. Flip and cook for 1 minute more. Serve warm.");
test("the recipe answers what stands in it, and nothing else", () => {
  assert.equal(recipeSays("how many eggs?", PANCAKES), "2 eggs."); assert.equal(recipeSays("how much milk do I need", PANCAKES), "1 1/2 cups milk.");
  assert.equal(recipeSays("how many people is that for", PANCAKES), "These amounts are for 4 people."); assert.match(recipeSays("what are the ingredients", PANCAKES), /flour, 2 eggs/);
  for (const other of ["how much is milk", "how much milk should I give my cat", "how many eggs does a hen lay", "how much sugar", "how much does it cost", "next", "what's the weather", "how many people live in Chicago"]) assert.equal(recipeSays(other, PANCAKES), "", other);
});

test("save this recipe", () => {
  for (const said of ["save this recipe", "save that recipe for later please", "save it as a file", "keep this poem"]) assert.ok(wantsDocument(said), said);
  for (const said of ["save this", "save this note", "save the list", "save this picture", "save the date", "keep this in mind", "save this recipe to my notes"]) assert.ok(!wantsDocument(said), said);
});
