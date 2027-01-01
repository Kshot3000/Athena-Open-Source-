// THAT-SAID-1, CALENDAR-PAST-1: the second sentence says "that", and the thing stands in the one before it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { lookReply } from "../ui/calendar-source.mjs";
import { aboutReply, parseCalendarAsk } from "../ui/calendar-talk.mjs";
import { parsePosterRequest } from "../ui/poster-source.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { thatSaid } from "../ui/that-said.mjs";
import { timersApart } from "../ui/timer-words.mjs";

const whole = (first, then, answer = "All right.") => thatSaid(then, [first], answer)?.say ?? null;

test("the thing of the sentence before goes to the tool named now", () => {
  for (const [first, then, say] of [
    ["I weigh 182 pounds", "log that", "log my weight 182 pounds"], ["this morning i weighed 181.5", "write it down please", "log my weight 181.5"],
    ["i slept 6 hours last night", "yes write that down", "log that i slept 6 hours"],
    ["my netflix is 15.99 a month", "add that to my bills", "add netflix 15.99 a month to my bills"], ["i pay 89 a month for internet", "ok put it in my bills", "add internet 89 a month to my bills"],
    ["i need to fix the sink", "put that on my to do list", "add fix the sink to my to do list"], ["we need eggs and bread", "add those to my shopping list", "add eggs and bread to my shopping list"],
    ["i have to call the bank tomorrow", "remind me of that at 9", "remind me to call the bank tomorrow at 9"], ["i need to call the bank", "remind me on friday", "remind me to call the bank on friday"], ["i owe tom 20 dollars", "remind me on friday", "remind me to pay tom 20 dollars back on friday"],
    ["my son is turning 8 on may 4", "put that on my calendar", "add son's 8th birthday on may 4 to my calendar"], ["the meeting is moved to thursday at 2", "put it on my calendar", "put meeting on my calendar thursday at 2"],
    ["my mom's birthday is march 3", "remind me a week before her birthday", "my mom's birthday is march 3, remind me a week before"],
    ["my vacation starts june 12", "how many days until then", "how many days until june 12"], ["i get paid on the 15th", "how many days is that", "how many days until the 15th"],
    ["i was born in 1961", "how old am i", "how old is someone born in 1961"], ["my dad was born in 1948", "how old is he", "how old is someone born in 1948"],
    ["i weigh 182 pounds and i'm 5 foot 10", "what's my bmi", "bmi 5 foot 10, 182 pounds"],
  ]) assert.equal(whole(first, then), say, `${first} / ${then}`);
});

test("a second reminder for the same errand", () => assert.equal(thatSaid("remind me tomorrow", ["i need to call the bank", "remind me at 5"], "I will remind you today at 5:00 pm: call the bank.")?.say, "remind me to call the bank tomorrow"));

test("what is there already is not put there twice", () => {
  assert.match(thatSaid("add that to my list", ["we're out of milk"], "I put milk on your shopping list.").reply, /^Milk: already there/);
  assert.match(thatSaid("write that down", ["i took my blood pressure pill"], "Written down: you took your pill at 10:05 am.").reply, /already/);
});

test("without a thing in the sentence before, nothing is made up", () => {
  for (const [first, then] of [["tell me a joke", "log that"], ["i'm tired", "write that down"], ["i am 45", "log that"], ["what's the weather", "remind me on friday"], ["my mom's birthday is march 3", "remind me a week before my dad's birthday"], ["i make 4000 a month", "add that to my bills"], ["tell me a story", "how long is that"], ["i need to call the bank", "what's the weather"], ["i need to call the bank", "remind me"]]) assert.equal(thatSaid(then, [first], "Sure."), null, `${first} / ${then}`);
  assert.equal(thatSaid("log that", [], ""), null); assert.equal(thatSaid("", ["x"], ""), null);
  // No sentence of everyday use is taken after another one of them.
  const list = readFileSync(new URL("./everyday/requests.txt", import.meta.url), "utf8").split("\n").filter(line => line && !line.startsWith("#")), taken = list.filter(line => thatSaid(line.split("|").at(-1).trim(), ["i need to call the bank tomorrow"], "All right."));
  assert.deepEqual(taken, []);
});

test("days gone by on the calendar", () => {
  const now = new Date(2027, 0, 6, 10, 5), at = (d, h, title) => ({ id: title, source: "own", title, start: new Date(2027, 0, d, h), end: new Date(2027, 0, d, h + 1), allDay: false }), events = [at(1, 12, "Lunch"), at(5, 9, "Dentist"), at(5, 19, "Dinner with Tom"), at(20, 7, "Flight")];
  const said = text => { const ask = parseCalendarAsk(text, now, events); return ask && lookReply(events, ask.span, now); };
  assert.match(said("what was on my calendar yesterday"), /^You had 2 things yesterday:\n- 9 am to 10 am: \*\*Dentist/); assert.match(said("what did i do yesterday"), /Dinner with Tom/); assert.match(said("what meetings did i have last week"), /^You had one thing last week:[^]*Lunch/);
  assert.equal(said("what was on my calendar on monday"), "Nothing was on your calendar last Monday.");
  for (const text of ["what did i do last month", "what was the score yesterday", "what happened yesterday", "what did i do wrong"]) assert.equal(said(text), null, text);
  // From 10 in the morning to 7 in the morning are still fourteen days.
  const ask = parseCalendarAsk("how many days until my flight", now, events); assert.match(aboutReply([events[3]], ask, now), /^14 days until Flight/);
});

test("dates with a name before them, an age, a clock, a timer with a break, and a sign", () => {
  const now = new Date(2027, 0, 1, 10, 5), answer = text => parseQuickRequest(text, now)?.answer ?? "";
  assert.match(answer("how many days until my vacation on june 12"), /^162 days/); assert.match(answer("how many weeks until my wedding on october 3"), /^39 weeks/);
  assert.match(answer("how old is my mom if she was born in 1961"), /^66, or 65/); assert.match(answer("what time is it for me when it is 9am in london"), /^9:00 AM in London is/);
  assert.deepEqual(timersApart("set a timer for 25 minutes then a 5 minute break"), ["set a timer for 25 minutes", "set a timer for 30 minutes for the end of the break"]); assert.equal(timersApart("set a timer for 10 minutes"), null);
  for (const [text, title] of [["make a no smoking sign", "No smoking"], ["make a beware of dog sign", "Beware of dog"], ["make a please take your shoes off sign", "Please take your shoes off"]]) assert.equal(parsePosterRequest(text)?.texts.title, title, text);
});

test("a pill taken after its reminder, and a chore that waits for tomorrow", () => {
  assert.equal(whole("remind me every day at 8 am to take my pill", "I took it"), "i took my pill"); assert.equal(whole("did I take my vitamins today", "yes, I just took them"), "i took my vitamins");
  assert.equal(whole("what a nice photo", "I took it"), null);
  const list = "I put “laundry”, “groceries” and “call mom” on your to-do list."; assert.equal(whole("put laundry, groceries and call mom on my to do list", "move groceries to tomorrow", list), "remind me tomorrow about groceries");
  assert.equal(whole("put laundry on my to do list", "move the meeting to tomorrow", "I put “laundry” on your to-do list."), null);
});
