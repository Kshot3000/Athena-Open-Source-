// BILL-1: one bill, and something on it that only the owner pays.
import test from "node:test";
import assert from "node:assert/strict";
import { splitBill } from "../ui/bill-split.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

test("what the owner had alone comes off first and goes back on their share", () => {
  assert.equal(splitBill("split 86.40 between 3 but i had the wine for 12 so i pay that extra"),
    "You pay $36.80 and the other 2 pay $24.80 each. That is $12.00 for the wine, and the other $74.40 split 3 ways comes to $24.80 each.");
  const starts = {
    "split $86.40 between 3 people, my steak was 30": "You pay $48.80 and the other 2 pay $18.80 each.",
    "the bill was 120 for 4 of us and i had a cocktail for 14, how much does each pay": "You pay $40.50 and the other 3 pay $26.50 each.",
    "dinner was 95.50 split 2 ways but i got dessert for 9.50": "You pay $52.50 and the other pays $43.00.",
    "split 200 between me and 3 friends, i had the lobster for 45, with 20% tip": "You pay $100.50 and the other 3 pay $46.50 each.",
    "can you split 64 between 4, 16 of it was mine": "You pay $28.00 and the other 3 pay $12.00 each.",
    "split 90 between 3 my wine was 12 and my cake was 6": "You pay $42.00 and the other 2 pay $24.00 each.",
    "dinner came to €84 between 3 of us and i had wine for €12 how much do i pay": "You pay €36.00 and the other 2 pay €24.00 each.",
  };
  for (const [ask, start] of Object.entries(starts)) assert.ok(splitBill(ask)?.startsWith(start), `${ask}: ${splitBill(ask)}`);
});
test("the shares always add up to the bill", () => {
  for (const [bill, people, mine] of [[100, 3, 10], [86.41, 7, 12.35], [59.99, 4, 0.5], [1234.56, 9, 99.99]]) {
    const [me, other] = splitBill(`split ${bill} between ${people}, i had the wine for ${mine}`).match(/\$[\d,.]+\d/g).map(text => Number(text.replace(/[$,]/g, "")));
    assert.equal(Math.round((me + other * (people - 1)) * 100), Math.round(bill * 100), `${bill} ${people} ${mine}`);
  }
});
test("a message with a figure that has no place goes to her", () => {
  for (const ask of ["split 86.40 between 3", "the airbnb is 640 split 4 ways but jen only stays 2 of the 4 nights", "split 100 between 3, i had the wine for 12 and sam had the steak for 30", "split 60 three ways, my part is 25",
    "the damage is 1800 and mine is 500, who pays what", "split 86 between 3 but i had the wine", "split 40 between 2, i had a beer for 50", "divide 50 by 5", "i had 3 meetings for 2 hours split between 4 people", ""]) assert.equal(splitBill(ask), null, ask);
  assert.deepEqual(parseQuickRequest("split 86.40 between 3"), { answer: "Each of the 3 pays $28.80." });
});
