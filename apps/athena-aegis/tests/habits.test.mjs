// HABITS-1: days in a row, steps back, and which sentences are a habit's.
import assert from "node:assert/strict";
import test from "node:test";
import { HABITS_KEY, MOST, createHabits, dateOf, dayNumber, weekOf, weekdayOf } from "../ui/habits-logic.mjs";
import { answerHabit, parseHabitRequest, readPlan, runWords } from "../ui/habits-source.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { KEPT, countKept } from "../ui/privacy.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { routeOf } from "./everyday/route.mjs";

// A Wednesday.
const NOW = new Date(2026, 11, 23, 10), today = dayNumber(NOW), ALL = [0, 1, 2, 3, 4, 5, 6];
const store = value => { const map = new Map(value === undefined ? [] : [[HABITS_KEY, typeof value === "string" ? value : JSON.stringify(value)]]); return { getItem: key => map.get(key) ?? null, setItem: (key, text) => void map.set(key, text), removeItem: key => void map.delete(key) }; };
const some = (wishes = [{ name: "Reading" }], more = {}) => { const habits = createHabits({ now: () => NOW, ...more }); for (const wish of wishes) habits.add(wish); return habits; };
const done = (habits, ...ago) => { for (const back of ago) habits.mark(habits.list[0].id, today - back, true); return habits.stats(habits.list[0].id); };
const ask = (text, habits) => { const wish = parseHabitRequest(text, habits, NOW); return wish && answerHabit(wish, habits); };

test("a day is a day, also when the clocks change", () => {
  assert.equal(weekdayOf(today), 3); assert.equal(weekdayOf(weekOf(today)), 1); assert.equal(dateOf(today).getDate(), 23); assert.equal(dayNumber(new Date(2026, 2, 9)) - dayNumber(new Date(2026, 2, 8)), 1);
  for (let day = today - 800; day < today; day++) assert.equal(dayNumber(dateOf(day)), day);
});
test("every day: today may still be open, a day left out ends the row", () => {
  assert.deepEqual(done(some(), 1, 2, 3), { run: 3, best: 3, total: 3 }); assert.deepEqual(done(some(), 0, 1, 2), { run: 3, best: 3, total: 3 }); assert.deepEqual(done(some(), 2, 3, 4, 5), { run: 0, best: 4, total: 4 }); assert.deepEqual(done(some(), 0, 3, 4), { run: 1, best: 2, total: 3 }); assert.deepEqual(some().stats(1), { run: 0, best: 0, total: 0 });
});
test("certain days: the others are not missed and not counted", () => {
  // Monday, Friday, Thursday before; the weekend between them breaks nothing.
  assert.deepEqual(done(some([{ name: "Run", days: [1, 2, 3, 4, 5] }]), 1, 2, 5, 6, 3), { run: 4, best: 4, total: 5 });
  const habits = some([{ name: "Run", days: [1, 5] }]); assert.equal(habits.due(1), false); assert.deepEqual(habits.progress(), { done: 0, all: 0 });
});
test("times a week: whole weeks, and this one is still open", () => {
  const monday = today - weekOf(today); assert.equal(monday, 2);
  assert.deepEqual(done(some([{ name: "Gym", times: 2 }]), 1, 3, 5, 10, 11), { run: 2, best: 2, total: 5 }); assert.deepEqual(done(some([{ name: "Gym", times: 2 }]), 0, 1, 3, 5), { run: 2, best: 2, total: 4 }); assert.deepEqual(done(some([{ name: "Gym", times: 2 }]), 9, 15, 16), { run: 0, best: 1, total: 3 });
});
test("names are apart, the page has an end, and every step can be taken back", () => {
  const habits = some(); assert.equal(habits.add({ name: " reading " }), null); assert.equal(habits.add({ name: " " }), null); assert.equal(habits.mark(1, today + 1, true), false); assert.ok(habits.mark(1, today, true)); assert.equal(habits.mark(1, today, true), false); habits.undo(); assert.equal(habits.did(1), false); habits.undo(); assert.equal(habits.did(1), true);
  habits.add({ name: "Walk" }); assert.equal(habits.change(2, { name: "Reading" }), false); assert.ok(habits.change(2, { name: "Walk far", times: 3 })); assert.equal(habits.find(2).times, 3); habits.remove(1); assert.equal(habits.list.length, 1); habits.undo(); assert.equal(habits.did(1), true);
  for (let at = 0; at < MOST + 3; at++) habits.add({ name: `More ${at}` }); assert.equal(habits.list.length, MOST); assert.match(ask("new habit: chess", habits).text, /full/);
});
test("they are kept, and a broken store does no harm", () => {
  const storage = store(), habits = some([{ name: "Reading" }, { name: "Gym", times: 3 }], { storage }); habits.mark(1, today, true); const again = createHabits({ storage, now: () => NOW }); assert.deepEqual(again.list.map(({ name, times, marks }) => [name, times, marks]), [["Reading", 0, [today]], ["Gym", 3, []]]);
  const kept = KEPT.find(({ id }) => id === "habits"); assert.deepEqual(kept.keys, [HABITS_KEY]); assert.equal(countKept(kept, storage), 2); again.forget(); assert.equal(storage.getItem(HABITS_KEY), null);
  for (const broken of ["{", "[]", "null", { habits: 3 }, { habits: [null, {}, { name: 5, marks: "x" }] }]) assert.ok(createHabits({ storage: store(broken) }).list.length <= 1);
  assert.deepEqual(createHabits({ storage: store({ habits: [{ name: "Run", days: [9], times: 40, marks: [today, today, "a", -3, today - 1] }, { name: "run" }] }) }).list, [{ id: 1, name: "Run", days: ALL, times: 0, start: today - 1, marks: [today - 1, today] }]);
  assert.ok(CHILD_SCREENS.includes("nav-habits"));
});
test("who listens hears what was before", () => {
  const heard = [], habits = some([{ name: "Reading" }], { changed: (before, after) => heard.push([before.map(({ id, name }) => `${id} ${name}`), after.map(({ id, name }) => `${id} ${name}`)]) }); habits.change(1, { name: "Books" }); habits.remove(1); habits.undo();
  assert.deepEqual(heard, [[[], ["1 Reading"]], [["1 Reading"], ["1 Books"]], [["1 Books"], []], [[], ["1 Books"]]]);
});
test("a new one, with its days", () => {
  for (const [text, name, plan] of [["start a habit of reading every day", "Reading", { days: ALL }], ["Can you help me build a habit of drinking water?", "Drinking water", null], ["new habit: floss", "Floss", null], ["start a habit: gym 3 times a week", "Gym", { times: 3 }], ["Create a habit to meditate on Mondays and Fridays", "Meditate", { days: [1, 5] }], ["add yoga twice a week to my habits", "Yoga", { times: 2 }],
    ["make flossing a habit", "Flossing", null], ["start a new habit called no phone after 10 every weekday", "No phone after 10", { days: [1, 2, 3, 4, 5] }], ["track my running habit", "Running", null], ["neue Gewohnheit: Lesen", "Lesen", null], ["Nouvelle habitude : Lire", "Lire", null]]) assert.deepEqual(parseHabitRequest(text), { do: "add", name, plan }, text);
  assert.deepEqual(readPlan("walk every weekend"), { rest: "walk", plan: { days: [0, 6] } }); assert.deepEqual(readPlan("run seven times a week").plan, { days: ALL }); assert.equal(parseHabitRequest("start a habit").do, "new"); assert.equal(parseHabitRequest("track my habits").do, "open");
  for (const text of ["how do I build a good habit?", "what are good habits", "help me break the habit of biting my nails", "I have a habit of biting my nails", "is reading a good habit", "make it a habit", "I read today", "my reading streak", "I'm done"]) assert.equal(parseHabitRequest(text), null, text);
});
test("done, not done, and just talk", () => {
  const habits = some([{ name: "Reading" }, { name: "Drink water" }, { name: "Gym", times: 3 }, { name: "Go for a walk" }, { name: "Meditate" }]);
  for (const [text, id, back] of [["I read today", 1, 0], ["I did my reading.", 1, 0], ["check off reading", 1, 0], ["reading is done", 1, 0], ["I drank water yesterday", 2, 1], ["I went to the gym", 3, 0], ["I walked", 4, 0], ["I went for a walk last night", 4, 1], ["mark meditation as done", 5, 0], ["I've already meditated", 5, 0]]) assert.deepEqual(parseHabitRequest(text, habits, NOW), { do: "done", ids: [id], sure: true, day: today - back }, text);
  assert.deepEqual(parseHabitRequest("I read and meditated today", habits, NOW).ids, [1, 5]);
  for (const text of ["I read a book about dogs", "I read 20 pages", "I drank a beer", "I walked the dog to the vet", "I read and went to bed", "I want to read", "I can read", "I like reading", "did you read my letter", "I took my vitamins", "I did it", "done", "remind me to read", "I read last week", "can you read this?", "what should I read", "I meditate", "I never drink water"]) assert.equal(parseHabitRequest(text, habits, NOW), null, text);
  for (const text of ["I read today", "I walked"]) assert.equal(parseHabitRequest(text, some([]), NOW), null, text);
});
test("what she answers", () => {
  const habits = some([{ name: "Reading" }, { name: "Gym", times: 2 }]);
  for (const [text, want] of [["how are my habits", "0 of 1 done today. Still open: Reading."], ["did I read today?", "Not yet. Still open today: Reading."], ["I read yesterday", "Done yesterday: Reading."], ["I read", "Done: Reading. 2 days in a row. That was the last one for today."], ["I read", "Written down already: Reading. 2 days in a row."], ["did I read yesterday", "Yes, you did: Reading. 2 days in a row."], ["what's my reading streak?", "Reading: 2 days in a row. That is your best so far."], ["I went to the gym", "Done: Gym. 1 of 2 this week. That was the last one for today."], ["how are my habits doing", "All of today's habits are done."],
    ["I didn't read today", "That is all right. Still open today: Reading."], ["I didn't read yesterday", "I wrote it down, not done yesterday: Reading."], ["how many days in a row have I read", "Reading: no days in a row right now. Today is a good day to start."], ["start a habit of reading", "Reading is one of your habits already."], ["delete my reading habit", "I deleted your habit: Reading. Undo brings it back."]]) assert.equal(ask(text, habits).text, want, text);
  assert.equal(ask("how are my habits", some([])).text, "You have no habits here yet. What would you like to keep up?"); assert.equal(runWords({ days: ALL, times: 0 }, 0), "");
});
test("two that fit: she asks, and ticks nothing", () => {
  const habits = some([{ name: "Walk the dog" }, { name: "Walk to work" }]); assert.equal(ask("I walked", habits).text, "Which one do you mean: Walk the dog, Walk to work?"); assert.equal(habits.progress().done, 0); assert.equal(ask("I walked the dog", habits).text, "Done: Walk the dog.");
});
test("her answers are there in every language", async () => {
  for (const code of ["de", "es", "fr", "it", "pt"]) {
    const say = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default), words = text => say(text) ?? text, habits = some([]);
    for (const text of ["open my habits", "how are my habits", "new habit: Aikido every day", "new habit: Judo on mondays and wednesdays", "new habit: Karate 3 times a week", "I did aikido yesterday", "I did aikido", "I did aikido", "what's my aikido streak", "what's my streak", "did I do judo", "did I do judo yesterday", "I did karate", "I didn't do aikido yesterday", "I didn't do aikido", "what's my judo streak", "how are my habits", "I did judo and aikido", "delete my judo habit"]) { const wish = parseHabitRequest(text, habits, NOW); assert.ok(wish, text); const { text: told } = answerHabit(wish, habits, { words }); assert.ok(say(told), `${code}: ${told}`); }
  }
});
test("she finds the way", () => { for (const text of ["open my habits", "habit tracker", "start a habit of reading every day"]) assert.equal(routeOf(text), "habit", text); assert.equal(routeOf("remind me every day at 8 to read"), "routine"); });

test("HABITS-SEVERAL-1: several habits at once, one Undo for all, and two things joined stay one", () => {
  const habits = some([]), names = () => habits.list.map(({ name }) => name);
  assert.match(ask("add a habit to drink water and read for 20 minutes", habits).text, /^Your new habits: Drink water, Read for 20 minutes\. Every day\./); habits.undo(); assert.deepEqual(names(), []);
  ask("start new habits: reading, drinking water and stretching every weekday", habits); assert.deepEqual(names(), ["Reading", "Drinking water", "Stretching"]); assert.deepEqual(habits.list[2].days, [1, 2, 3, 4, 5]);
  assert.match(ask("add reading and walking to my habits", habits).text, /^Your new habit: Walking\./); assert.match(ask("add habits: reading and walking", habits).text, /already/);
  for (const text of ["start a habit of brushing and flossing", "add a habit to eat more fruit and vegetables"]) assert.equal(parseHabitRequest(text, habits, NOW).names, undefined, text);
  for (const text of ["give me good habits for sleep and focus", "healthy habits for kids and adults", "habits of rich and famous people", "bad habits and how to break them"]) assert.equal(parseHabitRequest(text, habits, NOW), null, text);
});
