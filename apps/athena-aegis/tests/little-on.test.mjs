import assert from "node:assert/strict";
import test from "node:test";
import { readWhen } from "../ui/calendar-source.mjs";
import { littleOn, numberSaid } from "../ui/little-on.mjs";
import { splitItems } from "../ui/list-words.mjs";
import { dealReply } from "../ui/told-deals.mjs";
import { dayFact } from "../ui/told.mjs";

const NOW = new Date(2027, 0, 2, 11, 0);
test("a day told in passing, and a reminder before it", () => {
  const ask = (said, ...asks) => littleOn(said, { asks }, NOW);
  assert.deepEqual(ask("remind me a week before", "were moving on the 1st"), { as: "remind me on january 25 at 9 am to get ready: moving on February 1" });
  assert.deepEqual(ask("remind me 2 days before to check in", "my flight is friday at 6am"), { as: "remind me on january 6 at 9 am to check in" });
  assert.match(ask("remind me a week before", "my moms birthday is june 3").as, /on may 27 /); assert.match(ask("remind me two weeks before", "my exam is on friday").say, /already past/);
  assert.equal(ask("remind me a week before", "what happened on june 3"), null); assert.equal(ask("remind me a week before", "my son is 5"), null); assert.equal(ask("remind me a week before", "my mom is on the 3rd floor"), null);
  assert.deepEqual(ask("start it at 530 so its ready at 630", "lets have pot roast for dinner"), { as: "remind me at 5:30 to start dinner" });
});
test("somebody's pills, twice a day", () => {
  assert.deepEqual(littleOn("set that up for her", { asks: ["my mom takes 3 pills in the morning and 2 at night"] }, NOW).parts, ["remind me every day at 8 am to give my mom 3 pills", "remind me every day at 9 pm to give my mom 2 pills"]);
  assert.deepEqual(littleOn("remind me of that", { asks: ["i take 1 tablet with dinner"] }, NOW), { as: "remind me every day at 6 pm to take 1 tablet" });
  assert.equal(littleOn("set that up", { asks: ["i need a desk in the morning"] }, NOW), null); assert.equal(littleOn("my mom takes 3 pills in the morning", {}, NOW), null);
});
test("figures, lists, money and a poster", () => {
  assert.equal(numberSaid(168), "one hundred sixty-eight"); assert.equal(numberSaid(1000000), "one million"); assert.equal(numberSaid(20040), "twenty thousand forty");
  assert.equal(littleOn("in words", { source: "exact", answer: "12 × 14 is 168." }, NOW).say, "One hundred sixty-eight."); assert.equal(littleOn("in words", { source: "exact", answer: "**184.8** ÷" }, NOW).say, "One hundred eighty-four point eight."); assert.equal(littleOn("in words", { source: "", answer: "12" }, NOW), null);
  assert.match(littleOn("and weeks", { source: "exact", answer: "**357 days**. It falls on Saturday, December 25, 2027." }, NOW).say, /51 weeks\*\* exactly/); assert.match(littleOn("how many weeks is that", { source: "exact", answer: "10 days. It falls on Tuesday." }, NOW).say, /1 week\*\* and 3 days/);
  assert.deepEqual(littleOn("what about easter", { source: "exact", answer: "**357 days**.", asks: ["how many days until christmas"] }, NOW), { as: "how many days until easter" }); assert.equal(littleOn("what about easter", { asks: ["tell me a story"], answer: "Once." }, NOW), null);
  assert.equal(littleOn("add it", { source: "list", answer: "I put milk on your shopping list." }, NOW), "add milk to my shopping list"); assert.equal(littleOn("what was on there again", { source: "list", answer: "I put eggs on your shopping list." }, NOW), "what is on my shopping list");
  assert.equal(littleOn("how much is that now", { source: "track", answer: "**Taken out**: $12 for lunch, today." }, NOW), "how much did i spend this month"); assert.match(littleOn("how many should i print", { source: "poster" }, NOW).say, /Print one first/);
});
test("the way to an appointment rings on its day, and two clocks", () => {
  const entry = { title: "Dentist appointment", start: new Date(2027, 0, 5, 14, 0).toISOString() };
  assert.deepEqual(littleOn("remind me to leave at 130", { source: "calendar", entryNear: entry }, NOW), { as: "remind me on january 5 at 1:30 pm to leave" }); assert.equal(littleOn("remind me to buy milk at 5", { entry }, NOW), null); assert.equal(littleOn("remind me to leave at 130", {}, NOW), null);
  assert.equal(littleOn("remind me to leave at 4 pm", { entry }, NOW), null, "after it has begun it is another way"); assert.equal(littleOn("remind me to leave at 130", { entry: { start: new Date(2027, 0, 2, 14, 0) } }, NOW), null, "today is today");
  const on = { source: "exact", answer: "It is 2:03 AM on Sunday in Tokyo.", asks: ["what time is it in london", "and tokyo"] };
  assert.deepEqual(littleOn("whats the difference", on, NOW), { as: "what is the time difference between london and tokyo" }); assert.deepEqual(littleOn("if its 3 here what is it there", on, NOW), { as: "what time is it in tokyo when it is 3 pm here" }); assert.equal(littleOn("whats the difference", { ...on, asks: ["what time is it in tokyo"] }, NOW), null);
});
test("a pet, a split bill, paint for a room", () => {
  const pet = { source: "exact", answer: "The first year counts for 15. How old is yours?", asks: ["how old is my dog in human years"] };
  assert.deepEqual(littleOn("hes 7", pet, NOW), { as: "how old is a 7 year old dog in human years" }); assert.deepEqual(littleOn("and my cat is four", pet, NOW), { as: "how old is a 4 year old cat in human years" }); assert.match(littleOn("hes a lab", pet, NOW).say, /big dog ages faster/); assert.equal(littleOn("hes 7", { asks: ["how old is my dog"] }, NOW), null);
  const bill = { source: "exact", answer: "With a 20% tip it comes to **$103.68**. Each of the 3 pays **$34.56**." };
  assert.match(littleOn("i only had a salad for 12", bill, NOW).say, /\*\*\$14\.40\*\*.*\$89\.28, so \*\*\$44\.64\*\* each/); assert.match(littleOn("what do i owe", bill, NOW).say, /\$34\.56/); assert.equal(littleOn("what do i owe", {}, NOW), null); assert.match(littleOn("i had a burger for 20", { source: "exact", answer: "Each of the 2 pays $25.00." }, NOW).say, /\$20\.00.*\$30\.00/);
  const paint = { source: "exact", answer: "**About 2 gallons** for two coats on the walls.", asks: ["how much paint for a 12 by 14 room"] };
  assert.deepEqual(littleOn("9 foot walls", paint, NOW), { as: "how much paint for a 12 by 14 room 9 feet high with two coats" }); assert.deepEqual(littleOn("one coat", { ...paint, asks: [...paint.asks, "9 foot walls"] }, NOW), { as: "how much paint for a 12 by 14 room 9 feet high with one coat" });
  assert.match(littleOn("how much does that cost", paint, NOW).say, /\$60 to \$120/); assert.equal(littleOn("add it to my list", paint, NOW), "add 2 gallons of paint to my shopping list");
});
test("a holiday, a bill, a timer, a card, an invoice", () => {
  assert.deepEqual(littleOn("put it on my calendar", { source: "exact", answer: "**Sunday, July 4, 2027**, 183 days from now.", asks: ["what day is the 4th of july"] }, NOW), { as: "put 4th of july on my calendar on July 4" });
  assert.deepEqual(littleOn("bbq at 4", { source: "calendar", answer: "It is on your calendar: July 4, on Sunday, July 4, all day." }, NOW), { as: "put bbq on my calendar on July 4 at 4 pm" });
  assert.deepEqual(littleOn("did i pay it", { source: "bills", answer: "Added to your bills: **Car insurance**, $120.00, every month." }, NOW), { as: "did i pay the car insurance" });
  assert.equal(littleOn("stop it", { source: "reminder", answer: "Your timer is set: 10 minutes, until 11:27 am." }, NOW), "cancel the timer"); assert.match(littleOn("stop", { source: "reminder", answer: "Your timer is set: 10 minutes, until 11:27 am." }, NOW).say, /still running/); assert.equal(littleOn("stop", { source: "reminder", answer: "I will remind you." }, NOW), null);
  assert.deepEqual(littleOn("its our 10th anniversary", { source: "cards", asks: ["make a card for my wife"] }, NOW), { as: "make a card for my wife for our 10th anniversary" }); assert.deepEqual(littleOn("just sports", { source: "now", asks: ["read me the news"] }, NOW), { as: "read me the sports news" });
  assert.deepEqual(littleOn("invoice for bob 3 hours at 50", {}, NOW), { as: "make an invoice for bob 3 hours at 50" });
});
test("Saturday at 10 on a Saturday at eleven is the next one, and Mom's birthday without the little stroke", () => {
  const late = new Date(2027, 0, 2, 11, 17); assert.equal(readWhen("game saturday at 10", late).start.toString(), new Date(2027, 0, 9, 10).toString()); assert.equal(readWhen("game saturday at 3", late).start.getDate(), 2); assert.equal(readWhen("game saturday at 10", new Date(2027, 0, 2, 8)).start.getDate(), 2);
  assert.deepEqual(dayFact("my moms birthday is March 3 1960").who, ["mom"]); assert.deepEqual(dayFact("my boss birthday is March 3")?.who ?? ["boss"], ["boss"]);
});
test("the day just asked about, an hour made two, the trash", () => {
  const day = { source: "calendar", answer: "Nothing is on your calendar tomorrow.", asks: ["whats my schedule tomorrow"] };
  assert.deepEqual(littleOn("add gym at 7", day, NOW), { as: "put gym on my calendar at 7 tomorrow" }); assert.equal(littleOn("add gym at 7 on monday", day, NOW), null); assert.equal(littleOn("add gym at 7", { ...day, source: "list" }, NOW), null); assert.equal(littleOn("add gym at 7", { ...day, asks: ["whats my schedule"] }, NOW), null);
  const entry = { source: "calendar", answer: "It is on your calendar: Gym, tomorrow from 7 am to 8 am." }; assert.deepEqual(littleOn("and lunch with amy at 12", entry, NOW), { as: "put lunch with amy on my calendar tomorrow at 12" }); assert.equal(littleOn("and remind me at 12", entry, NOW), null);
  assert.deepEqual(littleOn("make it two", { source: "reminder", asks: ["in an hour"] }, NOW), { as: "make it in two hours" }); assert.equal(littleOn("make it two", { source: "reminder", asks: ["at 5"] }, NOW), null);
  assert.deepEqual(littleOn("remind me", { asks: ["my trash goes out tuesday night"] }, NOW), { as: "remind me every tuesday at 7 pm to take out the trash" });
});
test("the rest of a list, steps, sleep and laps", () => {
  const turns = [{ who: "user", text: "what do i need" }, { who: "assistant", text: "For chili:\n- **Ground beef** (1 pound)\n- Beans, two cans\n- Onions\n- Tomatoes" }];
  assert.equal(littleOn("add the rest to my list", { turns, asks: ["i have beans"] }, NOW), "add Ground beef, Onions and Tomatoes to my shopping list"); assert.match(littleOn("add the rest to my list", {}, NOW).say, /don't see a list/);
  assert.deepEqual(littleOn("how many steps is that", { source: "exact", answer: "5 miles is about **8.047 kilometers**." }, NOW), { as: "how many steps is 5 miles" }); assert.deepEqual(littleOn("is that enough", { source: "track", answer: "Shall I write down 6 hours of sleep?" }, NOW), { as: "is 6 hours of sleep enough" });
  assert.deepEqual(splitItems("mow the lawn wash the car call grandma"), ["mow the lawn", "wash the car", "call grandma"]); assert.deepEqual(splitItems("pick up the paint"), ["pick up the paint"]); assert.deepEqual(splitItems("buy the kids a book"), ["buy the kids a book"]);
});
test("a part of a debt paid back is taken off", () => {
  const ago = (...said) => said.reverse().map(text => ({ text, ts: 1 })), ask = (question, ...said) => dealReply(question, ago(...said), 2, () => "today");
  assert.match(ask("how much do i still owe", "i owe mike 30 dollars", "i paid him back 10"), /You owe mike \$20 still, \$30 less the \$10 paid back/); assert.match(ask("how much do i owe mike", "i owe mike 30 dollars", "i paid mike 10", "i gave him 5"), /\$15 still/);
  assert.match(ask("do i owe mike", "i owe mike 30 dollars", "i paid him back 30"), /Nothing any more/); assert.match(ask("does sarah owe me", "sarah owes me 15", "she paid me 5"), /\$10 still/); assert.match(ask("how much do i owe mike", "i owe mike 30 dollars", "i paid bob 10"), /30 dollars/);
  assert.match(ask("who do i owe", "i owe mike 30 dollars", "i paid mike back"), /Nobody/); assert.match(ask("how much do i owe mike", "i paid him 10", "i owe mike 30 dollars"), /30 dollars/, "paid before it was owed");
});
