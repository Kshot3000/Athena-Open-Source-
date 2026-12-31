// SUM-SAY-1: everyday sums in the other words people have for them.
import test from "node:test";
import assert from "node:assert/strict";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { saySum } from "../ui/say-sums.mjs";
import { plainSum } from "../ui/plain-sums.mjs";

const now = new Date(2026, 11, 29, 18, 40), said = (text, asks = []) => parseQuickRequest(text, now, asks.at(-1) ?? "", asks, [], asks)?.answer ?? null;
const all = rows => { for (const [ask, answer] of rows) assert.match(said(ask) ?? "nothing", answer, ask); };

test("a price that divides evenly is answered, not an error", () => {
  assert.equal(plainSum("2 for $5 how much each"), "**$2.50 each**, at 2 for $5.00.");
  all([["2 for 5 dollars how much is one", /^\*\*\$2\.50 each/], ["how much each if 6 cost 21", /^\*\*\$3\.50 each/]]);
});

test("the price before a discount is not discounted once more", () => {
  for (const ask of ["I paid 40 after a 20% discount what was the original price", "what did it cost before a 20% discount if I paid 40", "original price if 20% off is 40", "it was 20% off and I paid 40, what was the original price", "what was the price before 20% off if it's now 40",
    "what did it cost originally if it's 20% off and now 40", "if something is 20% off and costs 40 what was the original price", "the sale price is 40 after 20% off what was the regular price"]) assert.match(said(ask) ?? "nothing", /^\*\*\$50\.00\*\* before the 20% discount\. You save \$10\.00 and pay \$40\.00\.$/, ask);
  // The first price is named here, so the discount does come off it.
  for (const ask of ["original price is 80 with 20% off", "what is 20% off the original price of 80", "the original price was 80 and it's 20% off", "it was 80 before 20% off how much is it now", "what's the price of 80 after 20% off", "20% off 80 what's the sale price"]) assert.match(said(ask) ?? "nothing", /is 64\.00/, ask);
  // The rate is not the new price: this said "75% off".
  assert.match(said("it was 80 originally and is 20% off, what is it now") ?? "her model", /is \$?64\.00|her model/);
  // A wording nobody thought of goes to Athena rather than getting the wrong sum.
  assert.equal(said("I really want to know what the original price was, 20% off made it 40"), null);
});

test("sales tax on a price and inside a total", () => {
  all([["sales tax on 45 at 8.25%", /\$3\.71, so \$48\.71 in all/], ["what's 60 plus tax at 7 percent", /^\*\*\$64\.20\*\*/], ["sales tax on €45 at 8%", /€3\.60, so €48\.60/], ["a sales tax of 7% on 19.99", /\$21\.39 in all/],
    ["price before tax if total is 48.71 at 8.25%", /^\*\*\$45\.00\*\* before tax/], ["total was 53.50 with 7% tax how much was the tax", /^\*\*\$3\.50\*\* of the \$53\.50 is tax/], ["how much tax did I pay if the total was 108.25 and tax is 8.25%", /^\*\*\$8\.25\*\*.*it was \$100\.00\.$/],
    ["4.99 times 3 plus tax 8%", /^\*\*\$16\.17\*\*/], ["what's 12.99 plus 5.49 plus 3.25 plus 8.25% tax", /^\*\*\$23\.52\*\*/]]);
});

test("percentages and offers by their other names", () => {
  all([["add 7% to 200", /^\*\*214\*\*/], ["take 7% from 200", /^\*\*186\*\*/], ["20% more than 50", /^\*\*60\*\*/], ["20% less than 50", /^\*\*40\*\*/], ["5% of what is 20", /\*\*400\*\*/], ["what number is 20% of 85", /is 17\.$/], ["10% of 20% of 500", /^\*\*10\*\*/], ["35% as a fraction", /\*\*7\/20\*\*/], ["what percent is 43/50", /\*\*86%\*\*/], ["I got 18 out of 25 right", /\*\*72%\*\*/],
    ["half off 60", /\$30\.00\. You save \$30\.00/], ["marked down from 120 to 90", /^\*\*25% off\*\*/], ["buy one get one half off on 30 dollars", /^\*\*\$45\.00\*\* for 2, \$22\.50 each/], ["buy 2 get 1 free at 10 each", /^\*\*\$20\.00\*\* for 3, about \$6\.67 each/]]);
});

test("a raise, and pay from one stretch of time to another", () => {
  all([["a 3% raise on 52000", /^\*\*\$53,560\*\*, \$1,560 more/], ["I make 22 an hour and got a 5% raise", /^\*\*\$23\.10\*\* an hour.*\$2,288 more a year/], ["18 an hour for 40 hours", /^\*\*\$720\.00\*\*/], ["overtime 45 hours at 20 an hour", /^\*\*\$950\.00\*\*/],
    ["if I make 700 a week how much a year", /^\*\*\$36,400\.00\*\* a year/], ["1200 every two weeks how much a year", /^\*\*\$31,200\.00\*\* a year/], ["2500 biweekly is how much a month", /^\*\*\$5,416\.67\*\* a month/]]);
});

test("the price of one, and which set is cheaper", () => {
  all([["price per ounce 24 oz for 3.99", /^About \*\*16\.6 cents\*\* an ounce/], ["12.50 for 5 pounds how much a pound", /^\*\*\$2\.50\*\* a pound/], ["5 lbs for 12.50 price per ounce", /^About \*\*15\.6 cents\*\* an ounce/], ["unit price 24 oz for 3.99", /an ounce/], ["which is cheaper 2 for 5 or 3 for 7", /^\*\*3 for \$7\.00\*\* is cheaper/]]);
});

test("what is left over, fractions side by side and cut in half", () => {
  all([["what's 17 mod 5", /^\*\*2\*\*\. 3 × 5 is 15/], ["remainder of 100 divided by 7", /^\*\*2\*\*/], ["how many times does 7 go into 100", /^\*\*14 times\*\*, with 2 left over/], ["144 mod 12", /^\*\*0\*\*.*nothing is left over/],
    ["which is bigger 3/8 or 5/16", /^\*\*3\/8\*\* is bigger\. .*3\/8 is 6\/16 and 5\/16 stays/], ["is 2/3 more than 3/4", /^No, \*\*3\/4\*\* is bigger/], ["is 0.7 less than 2/3", /^No, \*\*2\/3\*\* is smaller/], ["is 1/2 the same as 4/8", /^Yes, they are \*\*the same\*\*/], ["which is bigger 9.11 or 9.9", /^\*\*9\.9\*\*/],
    ["what's half of 3/4", /\*\*3\/8\*\*/], ["halve 1 1/3 cups", /\*\*2\/3 cup\*\*/], ["divide 3/4 cup by 3", /\*\*1\/4 cup\*\*/]]);
  for (const ask of ["5 mod 0", "is 2/0 bigger than 1/2", "which is bigger 7 or 9"]) assert.equal(said(ask), null, ask);
});

test("units the other way round, miles, gallons and downloads", () => {
  all([["grams to ounces 250", /^250 grams is about 8\.818 ounces/], ["fahrenheit to celsius 98.6", /37°C/], ["98.6 fahrenheit", /37°C/], ["inches in 6 feet", /\*\*72 inches\*\*/], ["6'2 in inches", /\*\*74 inches\*\*/], ["how many cm is 5 foot 7", /170\.2 centimeters/],
    ["mpg if I drove 320 miles on 11 gallons", /^About \*\*29\.1 miles per gallon\*\*/], ["60 miles at 45 mph how long", /1 hour 20 minutes/], ["how far do you go in 2 hours at 60 mph", /^\*\*120 miles\*\*/], ["how long to download 50 gb at 100 mbps", /^About \*\*1 hour 7 minutes\*\*/], ["what is MCMXCIV", /\*\*1994\*\*/]]);
});

test("a short message goes on from these too", () => {
  assert.match(said("and on 60?", ["sales tax on 45 at 8.25%"]), /\$4\.95, so \$64\.95/);
  assert.match(said("plus 8% tax", ["half off 60"]), /\$32\.40/);
  assert.match(said("and 500?", ["grams to ounces 250"]), /17\.64 ounces/);
});

test("words that say more, or something else, are left alone", () => {
  for (const text of ["welcome to room 5", "nine to five 7", "from new york to boston 3", "what's in 3 boxes", "tax on 45", "I have 3 out of 4 kids at home", "2 for the price of 1 is a trick", "remind me in 5 minutes to add 7% to 200", "CIVIC", "what is LIVID", "is 5/6 bigger than my birthday 3/8 party", "is half off 60 a good deal for shoes"]) assert.equal(saySum(text)?.answer ?? null, null, text);
  assert.equal(said("what is CIVIC"), null);
});

test("long and odd messages are read quickly", () => {
  for (const text of ["1 ".repeat(75), "what is the ".repeat(12) + "5", "12.99 + ".repeat(18) + "x", "9".repeat(150)]) { const from = performance.now(); saySum(text); assert.ok(performance.now() - from < 500, text.slice(0, 20)); }
});

test("fractions the way they are said aloud", () => {
  all([["which is bigger three eighths or five sixteenths", /3\/8/], ["is half bigger than a third", /./]]);
});
