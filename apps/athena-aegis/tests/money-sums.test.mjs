// MONEY-1: money sums are worked out, not guessed, and never when a figure has no place.
import test from "node:test";
import assert from "node:assert/strict";
import { moneySum } from "../ui/money-sums.mjs";
import { nextLoanSum } from "../ui/loan-sums.mjs";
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
  for (const ask of ["how much should i tip my barber", "what is the interest on 5000", "should i save 200 a month for 10 years", "i earn 50k a year after tax how much a month", "how long do i have to save", "i make 3 cakes an hour how many a day",
    "should i pay off my car or save", "how long is a mortgage", "i paid 40 for 3 shirts", "tips for saving 500 a month", ""]) assert.equal(moneySum(ask), null, ask);
  assert.match(parseQuickRequest("how much should i tip on 64.50").answer, /^For a bill of/);
});

// MONEY-2: the words people use. Every one of these went to the small model, which guessed.
const NOW = new Date(2026, 11, 25, 9);
test("loans, mortgages and savings in plain words", () => {
  for (const [ask, start] of [
    ["Mortgage on 300000 at 6.5% for 30 years", /^About \$1,896\.20 a month for 30 years\..*\$382,633 is interest\. Taxes and insurance come on top\.$/],
    ["car payment on 25000 at 7 percent for 60 months", /^About \$495\.03 a month for 5 years\./],
    ["how much is a 20 grand loan at 6 and a half percent over 4 years", /^About \$474\.30 a month for 4 years\./],
    ["what would the payment be on a 350k house with 50k down at 6.5% for 30 years", /^About \$1,896\.20 a month.*a loan of \$300,000, after \$50,000 down\./],
    ["car payment on 25000 with a 5000 trade in at 7% for 5 years", /^About \$396\.02 a month.*after \$5,000 for the trade-in\./],
    ["15 year vs 30 year mortgage on 300000 at 6%", /- 15 years: \*\*\$2,531\.57 a month\*\*, \$155,683 interest in all\n- 30 years: \*\*\$1,798\.65 a month\*\*, \$347,515 interest in all\n\nOver 15 years you pay \$732\.92 more each month and \$191,832 less in all\./],
    ["what would my mortgage be on a 300k house with 20% down at 6.5%", /^For a loan of \$240,000 at 6\.5%:\n\n- 15 years: .*\n- 30 years: \*\*\$1,516\.96 a month/],
    ["mortgage on 300000 at 6% for 30 years if I pay 200 extra a month", /With \$200 more a month it is paid off after 23 years and 3 months, 6 years and 9 months sooner, and costs about \$91,173 less in interest\./],
    ["my loan is 20000 for 4 years, what do i pay a month", /^You did not name a rate, so here are three, for \$20,000 over 4 years:\n\n- 0%: \*\*\$416\.67 a month/],
    ["how much can I borrow for 400 a month at 7% for 5 years", /^About \*\*\$20,200\*\*\. Paid back at 7% over 5 years, that is \$400 a month\./],
    ["how much can I borrow for 1500 a month", /^That depends on the rate and the time\./],
    ["how long to pay off a 200000 mortgage at 5% paying 2000 a month", /^About 130 months, that is 10 years and 10 months\./],
    ["compound interest on 10000 at 4% for 20 years", /^\*\*\$21,911\*\* after 20 years at 4% a year\. \$11,911 of it is interest\./],
    ["10000 at 4% for 5 years compounded monthly", /^\*\*\$12,210\*\*.*interest added every month/],
    ["simple interest on 5000 at 3% for 2 years", /^\*\*\$5,300\.00\*\* after 2 years/],
    ["how much interest does 5000 earn at 4% a year", /^\*\*\$200\.00\*\* in interest after 1 year/],
    ["retirement 500 a month for 30 years at 7%", /^About \*\*\$609,985\*\* after 30 years/],
    ["how long to double my money at 6%", /^About \*\*11\.9 years\*\*/],
    ["how much do I need to save each month to have 6000 by next Christmas", /^\$500\.00 a month for 12 months makes \$6,000\.00 by December 25, 2027\.$/],
    ["how much should i save a month to have 3000 by june", /^\$600\.00 a month for 5 months makes \$3,000\.00 by June 1, 2027\.$/],
  ]) assert.match(moneySum(ask, NOW) ?? "", start, ask);
});
test("sale prices and the cheaper size", () => {
  for (const [ask, start] of [
    ["30% off 80 dollars", /^30% off \$80\.00 is \$56\.00\. You save \$24\.00\.$/], ["how much is 80 euros with 30% off", /^30% off €80\.00 is €56\.00\./],
    ["20% off and another 10% off 120 dollars", /^\*\*\$86\.40\*\*.*You save \$33\.60, which is 28% in all, not 30%\.$/],
    ["20% off 50 dollars plus 8% tax", /^\*\*\$43\.20\*\* with 8% tax\. Before tax it is \$40\.00\./],
    ["was 100 now 70 what percent off", /^\*\*30% off\*\*\. You save \$30\.00 on \$100\.00\.$/],
    ["price per ounce 16 oz for 4.99 or 24 oz for 6.99", /^\*\*The 24 oz for \$6\.99\*\* is cheaper, by about 7%[^]*31\.2 cents per oz[^]*29\.1 cents per oz$/],
    ["500g for 3.20 or 1kg for 5.99 which is the better deal", /^\*\*The 1 kg for \$5\.99\*\*[^]*59\.9 cents per 100 g$/],
    ["$5 for 2 lbs or $3 for 20 oz", /^\*\*The 20 oz for \$3\.00\*\*/],
  ]) assert.match(moneySum(ask, NOW) ?? "", start, ask);
});
test("a short question after a sum changes that one figure", () => {
  const talk = ["mortgage on 300000 at 6.5% for 30 years"], ask = words => { const answer = nextLoanSum(words, talk); talk.push(words); return answer; };
  assert.match(ask("and over 15 years?"), /^About \$2,613\.32 a month for 15 years/);
  assert.match(ask("at 6%"), /^About \$2,531\.57 a month for 15 years/);
  assert.match(ask("what if I put 60000 down"), /^About \$2,025\.26 a month.*after \$60,000 down/);
  assert.equal(ask("thanks"), null);
  assert.match(ask("and for 30 years"), /^About \$1,438\.92 a month for 30 years/);
  assert.match(ask("what if I pay 200 more a month"), /With \$200 more a month it is paid off after/);
  assert.match(nextLoanSum("what if I pay 300 a month", ["how long to pay off 5000 credit card at 22% paying 150 a month"]), /^About 21 months/);
  assert.match(nextLoanSum("and for 20 years", ["if i save 200 a month at 7% for 10 years how much will i have"]), /^About \*\*\$104,185\*\* after 20 years/);
  // The app hands over the owner's earlier messages.
  assert.match(parseQuickRequest("at 6%", NOW, talk[0], [talk[0]], [], [talk[0]]).answer, /^About \$1,798\.65 a month/);
  for (const words of ["and for 4 people?", "what about the year 2008", "tell me more", "15 degrees in celsius", "and over there"]) assert.equal(nextLoanSum(words, talk.slice(0, 1)), null, words);
  assert.equal(nextLoanSum("and over 15 years", [talk[0], "tell me a joke"]), null, "another subject ends it");
  assert.equal(nextLoanSum("and over 15 years", []), null);
});
test("advice, news and other people's figures still go to her", () => {
  for (const ask of ["i took out a loan of 20000 for 4 years", "is 6.5% a good rate on a 300000 mortgage", "should i refinance my 300000 mortgage at 6% for 30 years", "i borrowed 5000 from my brother 3 years ago at 5%",
    "mortgage was 300000 at 6% for 30 years how much do i owe after 10 years", "whats the best way to invest 500 a month for 10 years", "what will 100 dollars be worth in 10 years at 3% inflation", "is 30% off 80 a good deal",
    "was 180 pounds now 160 what percent is that", "the recipe needs 16 oz of beef or 2 lbs for 6 people", "translate 30% off 80 dollars to spanish", "the store has 30% off", "write a story about a loan of 100 dollars for 5 years", "car loan for 5 years"]) assert.equal(moneySum(ask, NOW), null, ask);
});
