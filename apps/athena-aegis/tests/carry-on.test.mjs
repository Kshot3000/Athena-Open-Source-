// CARRY-ON-1: what an answer leads to: gas for the way, one more fraction, several days in one reminder.
import test from "node:test";
import assert from "node:assert/strict";
import { carryOn } from "../ui/carry-on.mjs";

const NOW = new Date(2027, 0, 2, 9), u = text => ({ who: "user", text }), h = text => ({ who: "assistant", text });
/** A talk where every answer of the reader goes back into the chat. */
function talk(turns, rows) { for (const [said, want] of rows) { const got = carryOn(said, { source: "exact", answer: turns.findLast(each => each.who !== "user")?.text ?? "", asks: turns.filter(each => each.who === "user").map(each => each.text), turns }, NOW); assert.match(got?.say ?? got?.as ?? "-", want, said); turns.push(u(said), h(got.say ?? "")); } }

test("two days or more in one reminder are all kept", () => {
  for (const said of ["remind me to run monday wednesday and friday at 6", "remind me to run on monday, wednesday and friday at 6", "remind me monday wednesday and friday at 6 to run"]) assert.deepEqual(carryOn(said, {}, NOW), { as: "remind me to run every Monday, Wednesday and Friday at 6" }, said);
  assert.deepEqual(carryOn("remind me to call mom monday and dad tuesday", {}, NOW).parts, ["remind me on monday to call mom", "remind me on tuesday to call dad"]); assert.deepEqual(carryOn("remind me to pay rent friday and water the plants saturday at 5", {}, NOW).parts, ["remind me on friday to pay rent", "remind me on saturday at 5 to water the plants"]);
  for (const said of ["remind me to run every monday and friday at 6", "remind me friday to buy milk and eggs", "remind me between monday and friday", "remind me monday or tuesday"]) assert.equal(carryOn(said, {}, NOW), null, said);
});

test("an alarm that was just set can ring on weekdays only", () => {
  const on = { source: "reminder", answer: "I will remind you", lately: { ids: ["1"] }, open: [{ id: "1", text: "Wake up", due: new Date(2027, 0, 3, 7).toISOString() }] };
  assert.deepEqual(carryOn("only on weekdays", on, NOW), { parts: ["cancel that", "remind me every weekday at 7:00 am to wake up"], one: true }); assert.deepEqual(carryOn("just mondays and fridays", on, NOW).parts[1], "remind me every Monday and Friday at 7:00 am to wake up"); assert.equal(carryOn("only on weekdays", {}, NOW), null); assert.equal(carryOn("monday", on, NOW), null);
});

test("when the next dose is allowed stands in the reminder", () => {
  const turns = [u("i took 2 at noon"), h("**At 4 PM at the earliest**, 4 hours after the last one."), u("when can i take more"), h("Every 4 to 6 hours.")];
  assert.deepEqual(carryOn("remind me then", { asks: ["how much ibuprofen can i take", "i took 2 at noon"], turns }, NOW), { as: "remind me at 4 pm that I can take ibuprofen again if I still need it" }); assert.equal(carryOn("remind me then", {}, NOW), null);
});

test("gas for the way just asked about, there and back, and for three", () => {
  talk([u("how far is chicago from st louis"), h("By road it is roughly 280 to 340 miles, so about 4 to 5 hours.")], [["how much is gas for that", /How many miles does yours go on a gallon/], ["my car gets 28 miles a gallon", /^\*\*10 to 12\.1 gallons\*\*/], ["gas is 3.10", /^\*\*\$31\.00 to \$37\.64\*\*/], ["and back", /^\*\*\$62\.00 to \$75\.29\*\* there and back/], ["split it between 3 people", /^\*\*\$20\.67 to \$25\.10\*\* each, for 3 people there and back/]]);
  talk([u("gas for 300 miles"), h("300 miles at 28 mpg takes about 10.7 gallons. At $3.10 a gallon that is $33.21, or $66.43 there and back.")], [["and back", /^\*\*\$66\.43\*\*/], ["split it between 3 people", /^\*\*\$22\.14\*\*/]]);
  assert.deepEqual(carryOn("how far is it from st louis", { asks: ["whats the cheapest way to get to chicago"] }, NOW), { as: "how far is chicago from st louis" }); assert.equal(carryOn("gas is 3.10", {}, NOW), null); assert.equal(carryOn("and back", {}, NOW), null);
});

test("one more fraction, easier when it was too hard, and the answer looked at", () => {
  talk([u("whats 1/2 plus 1/3"), h("1/2 + 1/3 = **5/6**\n\nGive both the same bottom number, 6.")], [["give him a practice problem", /1\/4 \+ 1\/3/], ["he says 2/7", /^Not yet\. .*: 12 works/], ["he says 7/12", /^\*\*Right!\*\* 1\/4 \+ 1\/3 is 7\/12/], ["another one", /1\/2 \+ 1\/5/], ["thats too hard", /an easier one: \*\*5\/6 − 1\/6/], ["4/6", /^\*\*Right!\*\* 5\/6 − 1\/6 is 2\/3\. 4\/6 is the same/], ["another one", /2\/7 \+ 4\/7/], ["i dont know", /^what is 2\/7 \+ 4\/7$/]]);
  assert.equal(carryOn("another one", {}, NOW), null); assert.equal(carryOn("4/6", {}, NOW), null);
});

test("does it fit, a pace, a chore, a home that is not linked", () => {
  const fit = said => carryOn(said, { asks: ["measure my couch will it fit"] }, NOW)?.say; assert.match(fit("its 84 inches and the wall is 9 feet"), /^\*\*It fits\*\*, with 24 inches/); assert.match(fit("its 84 inches and the wall is 80 inches"), /^\*\*It doesn't fit\*\*, by 4 inches/);
  assert.match(carryOn("what pace is that", { source: "track", answer: "Written down: **3 miles in 28 minutes**, run." }, NOW).say, /^\*\*9:20\*\* a mile, or about 6\.4 miles an hour/);
  assert.equal(carryOn("add call the electric company", {}, NOW), "add call the electric company to my to do list"); assert.equal(carryOn("add call with Sam tomorrow", {}, NOW), null); assert.equal(carryOn("add buy stamps, its urgent", { source: "list" }, NOW), null, "the lists know it");
  assert.deepEqual(carryOn("and the toast for 3", { source: "reminder", answer: "Your eggs timer is set: 10 minutes." }, NOW), { as: "set a toast timer for 3 minutes" }); assert.deepEqual(carryOn("for 30 minutes", { source: "music" }, NOW), { as: "stop the music in 30 minutes" }); assert.equal(carryOn("for 30 minutes", {}, NOW), null);
  assert.deepEqual(carryOn("remind me an hour before that", { asks: ["what time does the sun set today"], answer: "The sun sets at **5:12 PM** today." }, NOW), { as: "remind me at 4:12 pm that the sun sets at 5:12" });
  assert.deepEqual(carryOn("goodnight turn everything off", { homeLinked: false }, NOW), { as: "turn off the lights" }); assert.equal(carryOn("goodnight turn everything off", {}, NOW), null);
});
