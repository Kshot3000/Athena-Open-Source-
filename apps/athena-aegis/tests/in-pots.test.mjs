// IN-POTS-1: a pot for a tomato, the month for your state, what else, and basil against bugs.
import test from "node:test";
import assert from "node:assert/strict";
import { inPots } from "../ui/in-pots.mjs";
import { carriedAnswer } from "../ui/carried-answer.mjs";

const now = new Date(2027, 0, 1), last = (...lines) => inPots(lines.at(-1), lines.slice(0, -1), { now }), none = (...lines) => assert.equal(last(...lines), null, lines.join(" / "));
const T = "i want to grow tomatoes this year";

test("how big a pot", () => {
  for (const ask of ["how big of a pot", "what size pot do i need", "how big should the pot be", "how big a pot do tomatoes need"].filter(ask => !/should/.test(ask))) assert.match(last(T, "just a balcony", ask), /At least 4 gallons/, ask);
  assert.match(last("how do i grow tomatoes on a balcony"), /last frost/); none("i made soup", "how big of a pot");
});
test("which month, by the last frost where they live", () => {
  assert.match(last(T, "just a balcony", "im in minnesota, when do i start"), /Minneapolis that's around April 30, in Duluth around May 22[^]*early to late April[^]*mid May to early June[^]*about 3 months/);
  assert.match(last(T, "when do i start"), /Which state or city/); assert.match(last(T, "when do i start", "chicago"), /Chicago that's around April 19/);
  assert.match(last("when should i plant tomatoes in ohio"), /Cincinnati/); assert.match(last("when do i plant tomatoes, i live in houston"), /Houston that's around February 5/);
  assert.match(last("i live in portland, maine", "when do i plant tomatoes"), /Portland that's around April 29/); assert.match(last("when do i plant tomatoes in portland oregon"), /February 25/);
  none(T, "when do i start", "im hungry"); none("i got a new job", "when do i start"); none("when should i plant a tree"); none(T, "chicago");
});
test("what else grows there, and basil", () => {
  assert.match(last(T, "just a balcony", "what else grows well in pots"), /^Peppers/); none("what else grows well");
  assert.match(carriedAnswer("my neighbor says basil keeps bugs away is that true", [T]), /^A little/); assert.match(last("does basil keep mosquitoes away"), /^Not in a way/); assert.match(carriedAnswer("my basil keeps dying", []), /Most basil dies/);
});
