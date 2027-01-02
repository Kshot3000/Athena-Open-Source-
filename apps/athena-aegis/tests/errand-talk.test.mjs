// ERRAND-TALK-1, BUDGET-TALK-1, NO-COMMAS-1: small orders that lean on a line before, a month's money line by line, things said without commas.
import test from "node:test";
import assert from "node:assert/strict";
import { budgetTalk } from "../ui/budget-talk.mjs";
import { errandTalk } from "../ui/errand-talk.mjs";
import { apart } from "../ui/list-aisles.mjs";
import { splitItems } from "../ui/list-words.mjs";

const NOW = new Date(2027, 0, 2, 9);
const errand = (said, ...asks) => errandTalk(said, { asks, knows: place => /^(?:denver|chicago)$/i.test(place), onCalendar: () => false }, NOW);
function month(rows) { const asks = []; for (const [said, want] of rows) { const got = budgetTalk(said, asks); if (want) assert.match(got?.say ?? got?.as ?? "-", want, said); else assert.equal(got, null, said); asks.push(said); } }

test("a month's money, told line by line, is added up and never guessed", () => {
  month([["can you help me with my budget", /what comes in/], ["i make 3200 a month", /\$3,200 a month comes in/], ["rent is 1100", /\*\*\$2,100\*\* is left/], ["car is 340", /\$1,760/], ["food is about 500", /\$1,260/], ["whats left", /\$1,260.*\$1,100 for rent, \$340 for car, \$500 for food/], ["how much should i save", /\$640/], ["put 400 a month in savings how long till 5000", /\*\*13 months\*\*.*\$860/], ["make a chart of it", /^make a pie chart of rent 1100, car 340, food 500, savings 400, left over 860$/], ["actually rent is 1150", /\$810.*changed rent to \$1,150/], ["take off the car", /\$1,150/]]);
  month([["i make 52000 a year", null], ["rent 1100 car 340 and food 120 a week", /\$2,373\.33/], ["remind me at 5", null], ["the game is at 7", null], ["my daughter is 7", null], ["taxes 2024", null], ["whats left", /\$2,373\.33/]]);
  // Without a word about the month's money nothing is a budget, and money spent today stays with Keep track.
  month([["rent is 900", null], ["i make 15 an hour", null], ["bus is 42", null], ["whats left", null]]); month([["i make 3200 a month", null], ["$45 for gas", null]]);
  assert.equal(budgetTalk("whats left", ["help me with my budget", "3200 a month", "rent is 1100", "add milk to my list"], "list"), null);
});

test("an order that leans on a line before it", () => {
  const trip = "were driving to denver tomorrow"; assert.deepEqual(errand("how far is it", trip), { as: "how far is denver" }); assert.deepEqual(errand("whats the weather there", trip), { as: "what's the weather in denver tomorrow" }); assert.equal(errand("how far is it", "were driving to moms"), null);
  assert.deepEqual(errand("remind me in 3 months", "i changed the oil today"), { as: "remind me in 3 months to change the oil" }); assert.match(errand("when is the next one", "i changed the oil today at 84500 miles").say, /89,500 to 92,000 miles/);
  assert.deepEqual(errand("remind me every other day", "how often do i water tomatoes"), { as: "remind me every other day to water tomatoes" }); assert.equal(errand("remind me tomorrow at 8 to run", "how often do i water tomatoes"), null);
  assert.deepEqual(errand("remind me the night before", "i have a job interview on tuesday at 9", "what should i wear"), { as: "remind me the night before my job interview on tuesday" });
  assert.deepEqual(errand("write him a letter", "my landlord wont fix the heater", "what are my rights"), { as: "write a letter to my landlord that the heater is broken" });
  assert.deepEqual(errand("now make an invitation", "im planning my sons birthday party on saturday at 2"), { as: "make an invitation for my sons birthday party on saturday at 2" });
  assert.match(errand("how much do i need to lose a week to do it by april", "i need to lose 10 pounds").say, /^\*\*0\.9 pounds a week\*\*: 10 pounds in the 12 weeks until April 1/);
  assert.deepEqual(errand("convert 2 cups to grams", "how much rice for 6 people"), { as: "convert 2 cups of rice to grams" }); assert.match(errand("convert 2 cups to grams").say, /^Of what\?/);
  assert.equal(errandTalk("cross off tyler he cant come", { list: { name: "Guest", things: ["Jake", "Tyler"] } }, NOW), "cross off tyler");
});

test("what is told in passing is offered, and kept only after a yes", () => {
  const offer = errand("its parked at joes bar on 5th"); assert.match(offer.say, /Shall I remember that for later\? “I parked at joes bar on 5th”/);
  assert.deepEqual(errandTalk("yes", { source: "memory", answer: offer.say }, NOW), { as: "remember that I parked at joes bar on 5th" }); assert.equal(errandTalk("no", { source: "memory", answer: offer.say }, NOW), null); assert.equal(errandTalk("ok i sent it", { source: "memory", answer: offer.say }, NOW), null);
  assert.match(errand("i changed the oil today at 84500 miles").say, /84,500 miles\. Shall I remember that for later\? “I changed the oil on January 2, 2027 at 84,500 miles”/);
  assert.match(errand("when did i last change the oil").say, /isn't written down here/); assert.equal(errandTalk("when did i last change the oil", { memory: ["I changed the oil on January 2, 2027"] }, NOW), null);
  assert.equal(errand("i parked in the wrong spot"), null);
});

test("the cards come from the phrases that were translated", () => {
  const phrases = [{ ask: "translate where is the bathroom to spanish", answer: "In **Spanish**: **¿Dónde está el baño?**\n\nSay it: DOHN-deh" }, { ask: "how do i say thank you", answer: "In **Spanish**: **Gracias**" }, { ask: "and in french", answer: "In **French**: **Merci**" }];
  assert.deepEqual(errandTalk("make flash cards with those", { phrases }, NOW), { as: "make flash cards: ¿Dónde está el baño? = where is the bathroom\nGracias = thank you\nMerci = thank you" });
});

test("nobody says a comma: known things and names stand apart, and one thing stays one", () => {
  const shop = text => splitItems(text, true).flatMap(apart);
  assert.deepEqual(shop("jake emma tyler and ava"), ["jake", "emma", "tyler", "ava"]); assert.deepEqual(shop("milk eggs bread balloons cups and plates"), ["milk", "eggs", "bread", "balloons", "cups", "plates"]); assert.deepEqual(shop("paper towels dish soap and trash bags"), ["paper towels", "dish soap", "trash bags"]); assert.deepEqual(shop("hot dogs buns ketchup and chips"), ["hot dogs", "buns", "ketchup", "chips"]);
  for (const one of ["banana bread", "mary ann", "emma james", "phone charger", "doritos chips", "chocolate milk", "tomatoes sauce", "call emma jake"]) assert.deepEqual(shop(one), [one], one);
});

test("everyday sentences stay with their own tools", () => {
  for (const said of ["change dinner to steak", "check if they are waterproof too", "move the table to the left", "how far is it", "whats the weather", "remind me tomorrow", "next", "yes", "make a list of movies to watch", "i need a ride to think about it", "where is it"]) assert.equal(errand(said), null, said);
});
