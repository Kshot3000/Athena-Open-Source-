// THAT-SAID-2: an ordinary day told in long conversations, where each sentence leans on the one before.
import assert from "node:assert/strict";
import test from "node:test";
import { planReminder } from "../ui/athena-reminders.mjs";
import { beforeDate, beforeDue } from "../ui/before-due.mjs";
import { parseCalendarAsk } from "../ui/calendar-talk.mjs";
import { dayOf } from "../ui/date-sums.mjs";
import { farNext, wayIn } from "../ui/how-far.mjs";
import { createLists, nameFor, parseListRequest } from "../ui/lists.mjs";
import { parseCardNext, parsePosterNext } from "../ui/page-next.mjs";
import { plainWish } from "../ui/plain-wish.mjs";
import { parsePosterRequest } from "../ui/poster-source.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { quickNext } from "../ui/quick-next.mjs";
import { parseResumeTalk, tellsResume } from "../ui/resume-talk.mjs";
import { plainOrder } from "../ui/run-up.mjs";
import { thatSaid } from "../ui/that-said.mjs";
import { parseTrackRequest } from "../ui/track-words.mjs";

const NOW = new Date(2026, 11, 31, 10, 5), quick = (text, now = NOW) => parseQuickRequest(text, now)?.answer ?? null;
/** @param talk what was said before, oldest first */
const say = (talk, then, answer = "All right.") => thatSaid(then, talk, answer)?.say ?? null;

test("a greeting before an order, and one day after another", () => {
  assert.equal(plainOrder("good morning, what do i have today"), "what do i have today"); assert.equal(plainOrder("good evening set an alarm for 6:30"), "set an alarm for 6:30"); assert.equal(plainOrder("good morning"), "good morning");
  assert.equal(say(["good morning, what do i have today"], "what about tomorrow"), "what do i have tomorrow"); assert.equal(say(["what do i have today", "what about tomorrow"], "and friday"), "what do i have friday"); assert.equal(say(["am i free on saturday"], "what about sunday"), "am i free sunday");
  assert.equal(say(["am i busy tonight?"], "what's on friday"), "what do i have friday"); assert.equal(say(["am i busy tonight?"], "and friday"), "am i busy friday"); assert.equal(say(["am i busy tonight?", "what's on friday"], "and saturday?"), "what do i have saturday"); assert.equal(say(["am i free tonight"], "what about friday"), "am i free friday");
  assert.equal(say(["what's the weather today"], "what about tomorrow"), null, "the weather has its own next day"); assert.equal(say(["tell me a joke"], "and friday"), null);
  assert.equal(parseCalendarAsk("what else do i have today", NOW)?.do, "look");
});

test("what was spent, and what it comes to", () => {
  const rows = text => parseTrackRequest(text, NOW)?.rows?.map(row => [row.value, row.text]) ?? null;
  assert.deepEqual(rows("i spent 42.50 at walmart"), [[42.5, "Walmart"]]); assert.deepEqual(rows("i spent 40 at the store"), [[40, "store"]]); assert.deepEqual(rows("i spent 12 at lunch"), [[12, "lunch"]]);
  for (const text of ["i paid 5 at the door", "i spent 2 at school", "i paid 5 to 10", "i spent 2019 at home"]) assert.equal(rows(text), null, text);
  const kept = "Written down: $18 for gas. That makes $60.50 today.";
  assert.equal(say(["i spent 42.50 at walmart", "and 18 on gas"], "how much is that this week", kept), "how much did i spend this week"); assert.equal(say(["and 18 on gas"], "what does that come to", kept), "how much did i spend today"); assert.equal(say(["what is 4 times 5"], "how much is that", "4 × 5 is 20."), null);
  const bill = "Added to your bills: Phone, $65.00, every month. Next on January 20.";
  assert.equal(say(["my phone bill is 65 due on the 20th"], "when is it due", bill), "when is my Phone bill due"); assert.equal(say(["when is it due"], "i paid it", "Phone, $65.00, is due on January 20, in 20 days."), "i paid my Phone bill"); assert.equal(say(["hello"], "i paid it", "Hi."), null);
  assert.equal(say(["lunch was 14 dollars"], "log that"), "log lunch 14 dollars");
});

test("a pill, a pressure and a walk", () => {
  assert.equal(say(["i took my blood pressure pill"], "when did i last take it"), "when did i last take my blood pressure pill"); assert.equal(say(["i took my vitamins", "tell me a joke"], "did i take them today"), "did i take my vitamins today"); assert.equal(say(["i took my dog out"], "did i take it"), null);
  assert.equal(say(["my blood pressure was 128 over 82"], "is that ok?"), "is a blood pressure of 128 over 82 normal"); assert.equal(say(["my blood pressure was 128 over 82", "is that ok?"], "log that"), "log my blood pressure 128 over 82"); assert.equal(say(["my blood sugar was 110 this morning"], "log that"), "log my blood sugar 110");
  assert.equal(say(["i ate too much"], "is that ok"), null);
  assert.equal(say(["i walked 2 miles"], "log that"), "log that i walked 2 miles"); assert.equal(say(["i walked 2 miles"], "how many calories is that"), "how many calories did i burn walking 2 miles"); assert.equal(say(["i'm so tired of work"], "log that"), null, "a feeling goes into no log by itself");
  for (const text of ["how many calories does walking 2 miles burn", "how many calories is 2 miles of walking", "how many calories did i burn walking 2 miles"]) assert.match(quick(text), /170 at 160/, text); assert.doesNotMatch(quick("how many calories is 2 miles of running") ?? "", /170 at 160/);
  assert.equal(say(["i weigh 182 pounds"], "what's my bmi if i'm 5 foot 10"), "bmi 5 foot 10, 182 pounds");
});

test("a drive, its gas and its time", () => {
  const way = wayIn("how long is the drive from dallas to austin"), next = (text, from = way) => farNext(text, from, NOW);
  assert.match(next("what if i leave at 3").answer, /^If you leave Dallas at 3:00 PM/); assert.match(next("if i leave at 9am when do i get there").answer, /at 9:00 AM/); assert.match(next("how far is it").answer, /^Dallas to Austin/);
  const gas = next("how much gas is that at 25 mpg"); assert.match(gas.answer, /about 8 to 10 gallons one way/); assert.match(next("3.20 a gallon", gas.way).answer, /\$3\.20 a gallon that is \$26 to \$31/); assert.equal(next("3.20 a gallon"), null);
  assert.match(next("what about houston to austin").answer, /^Houston to Austin/); for (const text of ["what about going to the movies", "what if it rains", "what should i take to eat"]) assert.equal(next(text), null, text);
});

test("a dinner for eight", () => {
  const talk = ["i'm having 8 people over for dinner saturday"];
  assert.equal(say(talk, "how much pasta do i need"), "how much pasta do i need for 8 people"); assert.equal(say(talk, "and how much wine"), "how much wine do i need for 8 people"); assert.equal(say(talk, "how much paint do i need"), null); assert.equal(say(talk, "how much is it"), null);
  assert.equal(say(talk, "put it on my calendar at 6"), "add dinner with 8 people to my calendar saturday at 6"); assert.equal(say(talk, "remind me to clean the house the day before"), "remind me to clean the house the day before saturday"); assert.equal(say(["my flight is june 12"], "remind me to pack the day before"), "remind me to pack the day before june 12");
  assert.equal(say(["my son's recital is on may 4"], "add it to my calendar"), "add son's recital to my calendar on may 4"); assert.equal(say(["i ate too much today"], "put it on my calendar"), null);
  assert.match(thatSaid("add that to my calendar", ["we're meeting tom friday at noon"], "I put it on your calendar: Meeting with Tom, tomorrow from 12 pm to 1 pm.").reply, /^That is on your calendar already: Meeting with Tom/);
});

test("a reminder says what it is about", () => {
  assert.equal(say(["take a note that the report is due friday"], "remind me about it thursday at 4"), "remind me thursday at 4 that the report is due friday"); assert.equal(say(["my car needs new tires"], "remind me of that on monday"), "remind me on monday that my car needs new tires");
  assert.equal(say(["i need to mail a package", "add that too"], "remind me of it tomorrow at 10"), "remind me to mail a package tomorrow at 10"); assert.equal(say(["what's up"], "remind me about it at 5"), null);
  const plan = planReminder([], { action: "set", text: "it", due: new Date(+NOW + 3600e3), reason: "ok" }, { now: NOW }); assert.equal(plan.ok, false); assert.equal(plan.reason, "empty");
  assert.equal(say(["and remind me an hour before"], "remind me to bring the library books too", "I will remind you tomorrow at 1:00 pm: haircut."), "remind me to bring the library books tomorrow at 1:00 pm");
  assert.equal(say(["remind me to pick up the kids at 3"], "cancel the one for the kids"), "cancel the reminder about kids"); assert.equal(say(["set an alarm for 7"], "another at 7:30", "I will remind you tomorrow at 7:00 am: your alarm."), "set an alarm for 7:30");
});

test("so long before a holiday", () => {
  const set = text => { const got = beforeDate(text, NOW, dayOf); return got && [got.text, got.due?.toDateString()]; };
  assert.deepEqual(set("remind me a week before easter"), ["Easter (Sunday, March 28)", "Sun Mar 21 2027"]); assert.deepEqual(set("remind me to buy flowers 3 days before mother's day"), ["buy flowers (Mother's Day is on Sunday, May 9)", "Thu May 06 2027"]); assert.deepEqual(set("remind me to clean the house the day before saturday"), ["clean the house", "Fri Jan 01 2027"]);
  for (const text of ["remind me an hour before easter", "remind me the day before it", "remind me a week before my flight", "remind me to call mom"]) assert.equal(set(text), null, text);
  assert.equal(beforeDue("remind me a week before", "87 days. It falls on **Sunday, March 28, 2027**.", NOW, "what day is easter this year").text, "Easter (Sunday, March 28)");
  assert.match(quick("how many work days until the end of the month"), /^None after today/); assert.match(quick("how many work days are left this month", new Date(2027, 0, 6, 10)), /^\d+ working days after today, up to and including Sunday, January 31/);
});

test("lists: what to pack, who is coming, and one more thing", () => {
  const packed = "For 3 days:\n\n- socks\n- shirts\n- charger"; assert.equal(say(["what should i pack for 3 days"], "put that on a list", packed), "save it as a list"); assert.equal(say(["hi"], "put that on a list", "Hello."), null);
  assert.equal(nameFor("what should i pack for 3 days"), "Packing"); assert.equal(nameFor("what should i pack for a beach trip"), "Packing for the beach trip"); assert.equal(nameFor("what should i pack for hawaii"), "Packing for hawaii");
  const book = createLists(), asked = parseListRequest("make a guest list with tom, anna and mike", book); assert.deepEqual(asked, { do: "start", name: "guest", items: ["tom", "anna", "mike"] }); const { list } = book.start("Guest", asked.items);
  assert.equal(parseListRequest("who is on it", book, list).do, "read"); assert.equal(parseListRequest("how many people are on it", book, list).do, "count"); assert.equal(parseListRequest("make a grocery list with healthy snacks", book), null);
  assert.equal(say(["i need to get an oil change", "where is the nearest place"], "add that to my to do list"), "add get an oil change to my to do list"); assert.equal(say(["add that to my to do list", "i also need to mail a package"], "add that too"), "add mail a package to my to do list");
  assert.equal(say(["i parked on level 3", "where did i park"], "remember that"), "remember that i parked on level 3"); assert.equal(plainWish("note my locker code is at the front desk"), "remember that my locker code is at the front desk");
});

test("a card, an invitation and a resume filled by talking", () => {
  assert.deepEqual(parseCardNext("her name is emily", true), { name: "Emily" }); assert.deepEqual(parseCardNext("it's for my friend tom", true), { name: "Tom" }); assert.deepEqual(parseCardNext("she's turning 40", true), { age: 40 }); assert.equal(parseCardNext("it's for tomorrow", true), null); assert.equal(parseCardNext("her name is hard to spell", true), null);
  assert.deepEqual(parsePosterRequest(plainWish("make an invitation for saturday at 2")).texts, { when: "Saturday at 2", title: "Party" }); assert.equal(plainWish("make an invitation letter for my visa"), "");
  assert.deepEqual(parsePosterNext("change it to 3", true), { set: { when: "3" }, part: "time" }); assert.deepEqual(parsePosterNext("make it sunday", true), { set: { when: "Sunday" }, part: "day" }); assert.deepEqual(parsePosterNext("where: 12 oak street", true), { set: { where: "12 Oak Street" } });
  assert.ok(tellsResume("my name is john smith and i worked at home depot for 5 years")); assert.equal(parseResumeTalk("add that i speak spanish", { jobs: [], schools: [] }, {})?.list, "languages");
});

test("prices and figures that go on", () => {
  assert.match(quick("how much is 3 lbs of beef at 5.99 a pound"), /\$17\.97/); assert.match(quick("6 yards of fabric at 8.99 a yard"), /\$53\.94/); assert.equal(quick("3 pounds of beef at 5.99 a yard"), null);
  const next = (ask, then, answer = quick(ask)) => quickNext(then, { ask, answer }, quick);
  assert.equal(next("split 86.40 three ways", "what if we're 4"), "split 86.40 4 ways"); assert.equal(next("split 86.40 three ways", "what if we're 4", "With a 20% tip it comes to $103.68. Each of the 3 pays $34.56."), "split 86.40 4 ways with 20% tip");
  assert.equal(next("how long would it take to save 2000 if i save 150 a month", "what about 200"), "how long would it take to save 2000 if i save 200 a month"); assert.match(quick(next("how much is 3 lbs of beef at 5.99 a pound", "and with 8% tax")), /\$19\.41/);
  assert.match(next("how much is 15 an hour for 40 hours", "how much after 22% tax").answer, /^\$468\.00 after 22% tax/); assert.equal(next("how do you say good night in spanish", "say it in french"), "how do you say good night in french");
  assert.equal(say(["how many square feet is a 12 by 14 room"], "how much paint do i need for it"), "how much paint do i need for a 12 by 14 foot room"); assert.equal(say(["how many square feet is a 12 by 14 room", "how much paint do i need for it"], "what about one coat"), "how much paint do i need for a 12 by 14 foot room with one coat");
  assert.match(thatSaid("how much is that at 35 a gallon", ["how much paint do i need for it"], "About 2 gallons for two coats on the walls.").reply, /\$70/); assert.equal(thatSaid("how much is that at 35 a gallon", ["hi"], "About 2 pounds."), null);
});
