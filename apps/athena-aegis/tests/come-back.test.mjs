// COME-BACK-1: one long chat that jumps from tool to tool, and a sentence that leans on something a few turns back.
import assert from "node:assert/strict";
import test from "node:test";
import { comeBack, olderQuestions } from "../ui/come-back.mjs";
import { parseListRequest } from "../ui/lists.mjs";
import { parsePosterNext } from "../ui/page-next.mjs";
import { plainWish } from "../ui/plain-wish.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { quickNext } from "../ui/quick-next.mjs";
import { thatSaid } from "../ui/that-said.mjs";
import { parseToldAsk } from "../ui/told.mjs";
import { toldSum } from "../ui/told-sums.mjs";

const turn = (ask, answer, source = "") => ({ ask, answer, source }), SUM = turn("what's 19 times 23", "19 × 23 is **437**.", "exact"), FREE = turn("what do you think of cats", "I like them.");
const MILK = turn("add milk to my shopping list", "I put milk on your shopping list.", "list"), TOM = turn("add a meeting with Tom at 1", "It is on your calendar: Meeting with Tom, today from 1 pm to 2 pm.", "calendar"), JAKE = turn("remind me to pick up Jake at 3:15", "I will remind you today at 3:15 pm: pick up Jake. Reminders appear while Athena is open.", "reminder");
const say = (said, trail, held) => comeBack(said, trail, held)?.say ?? null, reply = (said, trail) => comeBack(said, trail)?.reply ?? null;

test("the list goes on after a sum, and ends with a free talk", () => {
  assert.equal(say("and bread", [MILK, SUM]), "add bread to my shopping list"); assert.equal(say("and 3 bottles of soda", [MILK, SUM]), "add 3 bottles of soda to my shopping list"); assert.equal(say("take the milk off again", [MILK, SUM]), "remove milk from my shopping list");
  for (const said of ["and what about rice", "add a column for due dates", "plus buy stamps", "delete the list", "and New Zealand"]) assert.equal(say(said, [MILK, SUM]), null, said);
  assert.equal(say("and bread", [MILK, FREE]), null); assert.equal(say("and bread", [SUM]), null); assert.equal(say("and bread", []), null);
  const party = turn("make a to do list", "I started a list called To-do for birthday party and put order cake on it.", "list"); assert.equal(say("add invite Grandma", [party, SUM]), "add invite Grandma to my To-do for birthday party list");
  assert.equal(say("who's coming", [turn("x", "I started a list called Guests for the cookout and put Ana and Ben on it.", "list"), SUM]), "what's on my Guests for the cookout list"); assert.equal(say("who's coming", [SUM]), null);
});
test("a word, a day and a reminder from before", () => {
  const word = turn("how do you spell necessary", "Necessary: N-E-C-E-S-S-A-R-Y.", "app"); assert.equal(say("what does it mean", [word, MILK]), "what does necessary mean"); assert.equal(say("what does it mean", [MILK, SUM]), null);
  assert.equal(say("actually it's at 2", [TOM, SUM]), "move meeting with tom to 2 pm on my calendar"); assert.equal(say("make the meeting 2", [TOM, SUM]), "move meeting with tom to 2 pm on my calendar"); assert.equal(say("make the Jake one 3:30", [JAKE, SUM]), "move the Jake reminder to 3:30 pm"); assert.equal(say("make the font 12", [TOM, JAKE, SUM]), null);
  assert.equal(say("how long is that from now", [TOM]), "how long until my Meeting with Tom");
  const alarms = [{ due: new Date(2027, 0, 6, 8) }, { due: new Date(2027, 0, 6, 6, 30) }], ring = turn("set an alarm for 6:30", "I will remind you tomorrow at 6:30 am: your alarm.", "reminder");
  assert.equal(say("turn the first one off", [ring, SUM], { alarms }), "cancel the 6:30 am alarm"); assert.equal(say("and one for 8", [ring, SUM]), "set an alarm for 8"); assert.equal(say("turn the first one off", [SUM], { alarms }), null);
  assert.equal(say("remind me 3 days before", [turn("my electric bill is 120 due the 15th", "Added to your bills: Electricity, $120.00, every month. Next on January 15.", "bills")]), "remind me 3 days before January 15 to pay Electricity");
});
test("the time between two meetings is worked out of the calendar's own answers", () => {
  const lunch = (from, to, day = "on Friday") => turn("x", `It is on your calendar: Lunch with Ana, ${day} from ${from} to ${to}.`, "calendar"), tom = turn("x", "It is on your calendar: Meeting with Tom, on Friday from 2 pm to 3 pm.", "calendar");
  assert.match(reply("how much time do I have between them", [lunch("12 pm", "1 pm"), tom]), /^\*\*1 hour\*\*: Lunch with Ana ends at 1 pm, and Meeting with Tom begins at 2 pm\./); assert.match(reply("how much time is between them", [tom, lunch("11:15 am", "12:15 pm")]), /^\*\*1 hour and 45 minutes\*\*/);
  assert.match(reply("how much time between them", [lunch("1:30 pm", "2:30 pm"), tom]), /^\*\*None, they overlap\*\*/); assert.match(reply("how long between them", [lunch("12 pm", "1 pm"), tom, lunch("1 pm", "2 pm")]), /^\*\*None\*\*/, "moved since");
  assert.equal(reply("how much time between them", [lunch("12 pm", "1 pm", "on Monday"), tom]), null, "two days"); assert.equal(reply("how much time between them", [tom]), null);
});
test("what a sum came to goes on a list, in a note and among friends", () => {
  const chicken = turn("how much chicken do I need", "For 12 people about **6 pounds** of boneless chicken, or 9 to 12 pounds with the bone in.", "app"), burgers = turn("how many burgers do I need", "For 14 people about **4½ to 6 pounds** of ground beef. That makes **18 burgers**, one each.", "app"), pizza = turn("how much pizza for 18 kids", "For 18 children about **5 large pizzas**.", "app");
  assert.equal(say("add that to my shopping list", [chicken]), "add 6 pounds of boneless chicken to my shopping list"); assert.equal(say("add that to the list", [burgers]), "add 18 burgers to my shopping list"); assert.equal(say("add that to the list", [pizza]), "add 5 large pizzas to my shopping list"); assert.equal(say("add that to my list", [FREE]), null);
  assert.equal(say("and what about for 15 people", [chicken]), "how much chicken for 15 people");
  assert.equal(say("write that down", [SUM]), "remember that 19 × 23 is 437"); assert.equal(say("write that down", [FREE]), null, "what her model said is not kept");
  const noted = turn("write that down", "I will remember that: “19 × 23 is 437”.", "memory"); assert.equal(reply("what did you write down", [noted, FREE]), "I wrote down: “19 × 23 is 437”."); assert.equal(say("delete that note", [noted, FREE]), "forget that 19 × 23 is 437");
  assert.match(reply("split it with my brother", [turn("the cake is 60 dollars", "Nice.")]), /^\*\*\$30\.00 each\*\*/); assert.match(reply("split that with Ben and Ana", [turn("I spent 62 on meat", "Written down: $62 for meat.", "track")]), /^\*\*\$20\.67 each\*\*/); assert.match(reply("split the groceries with Sam", [turn("I spent 42 on groceries", "Written down: $42 for groceries.", "track"), SUM]), /^\*\*\$21\.00 each\*\*/); assert.equal(reply("split it with my brother", [FREE]), null);
  assert.match(reply("how much is that a year", [turn("add netflix 15.49 monthly", "When is it due next: Netflix, $15.49?", "bills")]), /^\*\*\$185\.88\*\* a year/);
});
test("a party told once has its day everywhere", () => {
  const told = turn("we have 12 people coming for dinner saturday at 6", "Fun!"), party = turn("I need to plan my sister's birthday party on the 23rd at 2", "Lovely.");
  assert.equal(say("put the dinner on my calendar", [told, SUM]), "add dinner to my calendar saturday at 6"); assert.equal(say("make an invitation for it", [told, SUM]), "make an invitation for dinner saturday at 6"); assert.equal(say("put the party on my calendar", [party, SUM]), "add birthday party to my calendar on the 23rd at 2");
  assert.equal(say("make a to do list for it: order cake, buy balloons", [party]), "make a to do list for the birthday party: order cake, buy balloons");
  assert.equal(say("make an invitation for it", [party, turn("move the party to 3", "Changed. It is on your calendar: Birthday party, on Saturday, January 23 from 3 pm to 4 pm.", "calendar")]), "make an invitation for birthday party on Saturday, January 23 at 3 pm", "the day it has by now");
  assert.equal(say("make an invitation for it", [SUM]), null); assert.equal(say("who's coming: Ana, Ben, Carla", [told]), "make a guest list: Ana, Ben, Carla");
});
test("when to leave, the stopwatch, timers", () => {
  const trail = [turn("I have to be at work at 9", "Good."), turn("it takes 35 minutes to get there", "I see.")]; assert.equal(say("when should I leave", trail), "what time should i leave to be there at 9 if it takes 35 minutes"); assert.equal(say("when should I leave", [FREE]), null);
  const leave = turn("when should I leave", "Leave by **8:25** to be there at 9:00.", "exact"); assert.equal(say("set an alarm for that", [leave]), "set an alarm for 8:25"); assert.equal(say("set an alarm for that", [FREE]), null);
  const watch = turn("start a stopwatch", "Go. The stopwatch is running.", "clock"); assert.equal(say("stop it", [watch, SUM]), "stop the stopwatch"); assert.equal(say("stop it", [SUM]), null);
  assert.equal(say("another for 12 for the bread", [turn("set a timer for 8 minutes for the eggs", "Your eggs timer is set: 8 minutes, until 10:13 am.", "reminder")]), "set a bread timer for 12 minutes");
  assert.equal(say("call him tomorrow at 10", [turn("what's the plumber's number", "555-0188.", "app")]), "remind me to call the plumber tomorrow at 10"); assert.equal(say("add that to my calendar as tax day", [turn("how many days until april 15", "100 days. It falls on Thursday, April 15, 2027.", "exact")]), "add tax day to my calendar on April 15");
});
test("questions before the last one", () => {
  const cups = turn("how many cups in a liter", "1 liter is about 4.227 cups.", "exact"); assert.deepEqual(olderQuestions("and in grams", [cups, MILK]), [cups]); assert.deepEqual(olderQuestions("and in grams", [cups, FREE]), []); assert.deepEqual(olderQuestions("thanks", [cups, MILK]), []);
  const answers = ask => parseQuickRequest(ask, new Date())?.answer ?? null, next = said => quickNext(said, cups, answers);
  assert.equal(next("and in a gallon"), "how many cups in a gallon"); assert.equal(next("and how many tablespoons"), "how many tablespoons in a liter"); assert.notEqual(next("and a joke too"), "how many cups in a joke");
  assert.match(toldSum("divide that by 7", [[SUM.ask, SUM.answer]], answers), /437 ÷ 7 is about \*\*62\.4286\*\*/, "no dollars where none were named");
});
test("the tools themselves: a name's number, a last weight, a sign, a call", () => {
  const facts = [{ text: "The plumber is Mike 555-0188", ts: Date.now() }, { text: "Anna's email is anna@example.com", ts: Date.now() }], ask = said => parseToldAsk(said, facts)?.answer ?? null;
  assert.match(ask("what's the plumber's number"), /^555-0188\./); assert.match(ask("what's the plumber's name"), /^Mike\./); assert.match(ask("what's Anna's email"), /^anna@example\.com\./i); assert.equal(ask("what's the dentist's number"), null); assert.equal(ask("what's Anna's number"), null);
  assert.deepEqual(thatSaid("what was it last time", ["log my weight 186", "I weigh 184 today"], "Written down: 184 pounds."), { say: "what was my weight last time" }); assert.equal(thatSaid("what's my BMI, I'm 5 foot 11", ["I weigh 184"], "Nice."). say, "bmi 5 foot 11, 184 pounds");
  assert.equal(thatSaid("save it", ["Draw a circle graph of rent and food", "what is rent"], "Rent is money."), null, "an order is no note");
  assert.deepEqual(parsePosterNext("put the address on it, 14 Elm Street", true), { set: { where: "14 Elm Street" } });
  assert.equal(plainWish("call mom tomorrow at 10"), "remind me to call mom tomorrow at 10"); for (const said of ["call mom", "call me at 5", "call it a day", "call with Sam monday at 9", "call him tomorrow"]) assert.ok(!/^remind/.test(plainWish(said) || ""), said);
});
