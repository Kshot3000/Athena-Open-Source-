// MONEY-1: money sums are worked out, not guessed, and never when a figure has no place.
import test from "node:test";
import assert from "node:assert/strict";
import { moneySum } from "../ui/money-sums.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

test("a tip, a card, a loan, a goal and a wage", () => {
  assert.equal(moneySum("how much should i tip on 64.50"), "For a bill of $64.50:\n\n- 15% is $9.68, $74.18 in all\n- 18% is $11.61, $76.11 in all\n- 20% is $12.90, $77.40 in all");
  for (const [ask, start] of [
    ["whats a good tip on $80", /^For a bill of \$80\.00/], ["tip on €45?", /- 20% is €9\.00, €54\.00 in all$/],
    ["i owe 4200 on a credit card at 24% how long if i pay 150 a month", /^About 42 months, that is 3 years and 6 months\. You would pay about \$2,019 in interest on top of the \$4,200\./],
    ["how long to pay off 4200 at 24% with 80 a month on my card", /^It would never be paid off that way\./],
    ["whats the monthly payment on a 25000 car loan at 6% for 5 years", /^About \$483\.32 a month for 5 years\. Over that time you pay about \$28,999, of which \$3,999 is interest\.$/],
    ["mortgage of 320k at 6.5% for 30 years how much a month", /^About \$2,022\.62 a month for 30 years\..*Taxes and insurance come on top\.$/],
    ["if i save 45 a week how long till i have 1200", /^27 weeks, so about 6 months\. That makes \$1,215\.00\.$/], ["i need 3000 in 8 months how much should i save", /^\$375\.00 a month for 8 months makes \$3,000\.00\.$/],
    ["i want to save 5000 and i have 800 already, i can put away 200 a month, how long", /^21 months, that is 1 year and 9 months\./],
    ["i make 23.50 an hour how much is that a year", /^About \$48,880 a year, \$4,073 a month or \$940 a week\. That counts 40 hours a week, all 52 weeks, before tax\.$/], ["how much is 65000 a year per hour", /^About \$31\.25 an hour/], ["i make 18 an hour 30 hours a week what is that a month", /^About \$28,080 a year, \$2,340 a month/],
  ]) assert.match(moneySum(ask) ?? "", start, ask);
});
test("the loan is really paid off by the payment she names", () => {
  for (const [sum, rate, years] of [[25000, 6, 5], [320000, 6.5, 30], [1200, 19.9, 1]]) {
    const monthly = Number(/\$([\d,.]+) a month/.exec(moneySum(`loan of ${sum} at ${rate}% for ${years} years how much a month`))[1].replaceAll(",", ""));
    let left = sum; for (let month = 0; month < years * 12; month++) left = left * (1 + rate / 1200) - monthly;
    assert.ok(Math.abs(left) < years * 12, `${sum} ${rate} ${years}: ${left}`);
  }
});
test("a figure without a place, or a question for advice, goes to her", () => {
  for (const ask of ["how much should i tip my barber", "what is the interest on 5000", "should i save 200 a month for 10 years", "i earn 50k a year after tax how much a month", "my loan is 20000 for 4 years, what do i pay a month", "how long do i have to save", "i make 3 cakes an hour how many a day",
    "should i pay off my car or save", "how long is a mortgage", "i paid 40 for 3 shirts", "tips for saving 500 a month", ""]) assert.equal(moneySum(ask), null, ask);
  assert.match(parseQuickRequest("how much should i tip on 64.50").answer, /^For a bill of/);
});
