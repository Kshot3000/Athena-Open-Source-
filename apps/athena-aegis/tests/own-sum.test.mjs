import { test } from "node:test";
import assert from "node:assert/strict";
import { isOwnSum } from "../ui/own-sum.mjs";

test("a sum the owner gives every figure for needs no web", () => {
  for (const text of ["split 86.40 between 3 but i had the wine for 12 so i pay that extra", "so if i hit a pole and its 1800 damage and mine is 500 who pays what. and does it go up after", "i make 21 an hour and work 38 hours, how much is that a week and what do i have left after 950 rent",
    "a jacket is $120 with 25% off and 8% tax, how much do I pay", "We drove 412 miles on 14 gallons, how many miles per gallon in total"]) assert.equal(isOwnSum(text), true, text);
});
test("what has to be looked up still may be", () => {
  for (const text of ["how much is 100 dollars in euros right now", "what is the average rent for 2 people", "how much does it cost to split a 3 bedroom", "who won the 2026 super bowl", "how much is 5 shares of apple worth", "what happened in 1969", "how much did 2 tickets cost in 1999", "split the file into 2 parts and add 3 lines"]) assert.equal(isOwnSum(text), false, text);
});
