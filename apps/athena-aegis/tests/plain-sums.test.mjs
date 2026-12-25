// SUMS-2: the everyday sums that used to go to the small model.
import assert from "node:assert/strict";
import test from "node:test";
import { plainSum } from "../ui/plain-sums.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const NOW = new Date(2026, 11, 25, 9);
const check = rows => { for (const [ask, want] of rows) assert.match(parseQuickRequest(ask, NOW)?.answer ?? "", want, ask); };

test("percentages, both ways round", () => check([
  ["20 is what percent of 80", /^20 is \*\*25%\*\* of 80\.$/], ["What percent of 80 is 20?", /^20 is \*\*25%\*\* of 80\.$/],
  ["what percentage is 20 out of 60", /^20 is about \*\*33\.33%\*\* of 60\.$/], ["I got 18 out of 25, what percent is that", /\*\*72%\*\*/], ["18 out of 25 as a percentage", /\*\*72%\*\*/],
  ["20 is 25% of what", /^20 is 25% of \*\*80\*\*\.$/],
  ["percent increase from 40 to 55", /^\*\*37\.5%\*\* more\. From 40 to 55 is up 15\.$/],
  // This one was answered "25% off. You save $50.00".
  ["what's the percent change from 200 to 150", /^\*\*25%\*\* less\. From 200 to 150 is down 50\.$/],
  ["my rent went from 1200 to 1350 what percent is that", /^\*\*12\.5%\*\* more/], ["increase 240 by 15%", /^\*\*276\*\*/], ["240 decreased by 15 percent", /^\*\*204\*\*/],
  ["60 dollars with 8.25% sales tax", /^\*\*\$64\.95\*\* with 8\.25% tax\. The tax is \$4\.95\.$/],
  ["64.95 including 8.25% tax, what was the price before tax", /^\*\*\$60\.00\*\* before tax/],
]));
test("averages of any list", () => check([
  ["average of 80, 90 and 75", /is about \*\*81\.67\*\*\. They add up to 245, and there are 3 of them\.$/], ["What is the average of 4 8 15 16 23 42?", /\*\*18\*\*/],
  ["average of 1,200 and 1,400", /\*\*1,300\*\*/], ["average of 100,200,300", /\*\*200\*\*/], ["average of $12.50, $14 and $9.99", /\*\*\$12\.16\*\*/],
  ["median of 3, 9, 4, 1", /\*\*3\.5\*\*.*1, 3, 4, 9\.$/], ["mode of 2, 3, 3, 5", /\*\*3\*\*, there 2 times/], ["sum of 12, 15, 22 and 8", /\*\*57\*\*/],
]));
test("rent, pay and what adds up", () => check([
  ["$1400 rent split 3 ways", /^\*\*\$466\.67 each\*\*/], ["split 1400 rent 3 ways", /^\*\*\$466\.67 each\*\*/], ["divide the electric bill of 184.20 by 4 people", /^\*\*\$46\.05 each\*\*/],
  ["40 hours at 17.50", /^\*\*\$700\.00\*\* before tax/], ["if I work 38 hours at $17.50 an hour how much do I make", /^\*\*\$665\.00\*\*/],
  ["46 hours at $20 an hour with overtime", /^\*\*\$980\.00\*\* before tax\. 40 hours at \$20\.00 is \$800\.00, and 6 over 40 at time and a half, \$30\.00, is \$180\.00\.$/],
  ["time and a half on 18 dollars", /^\*\*\$27\.00\*\* an hour/], ["18 dollars an hour salary", /^About \$37,440 a year/], ["50000 salary per week", /or \$962 a week/],
  ["save 50 a week for a year", /^\*\*\$2,600\.00\*\* in a year/], ["6 dollars a day on coffee how much a year", /^\*\*\$2,190\.00\*\* in a year/],
  ["3 for $5 how much each", /^About \*\*\$1\.67 each\*\*/], ["is 3 for 10 dollars better than 3.50 each", /^\*\*3 for \$10\.00\*\* is cheaper\..*you save \$0\.50\.$/], ["is 3 for 12 dollars better than 3.50 each", /^\*\*\$3\.50 each\*\* is cheaper/],
]));
test("school and numbers", () => check([
  ["I have an 85 in the class and the final is worth 20%, what do I need to get a 90", /^You need \*\*110%\*\*.*more than 100%.*you would finish with 88%\.$/],
  ["my grade is 78, final is 30%, what do I need on the final to get an 80", /^You need \*\*84\.7%\*\*/],
  ["roman numeral for 2026", /MMXXVI/], ["what is XIV", /\*\*14\*\*/], ["MMXXVI in numbers", /\*\*2026\*\*/], ["255 in hex", /\*\*FF\*\*/], ["what is 1101 in binary", /\*\*10001001101\*\*.*it is 13\.$/],
  ["8 factorial", /\*\*40,320\*\*/], ["is 97 prime", /^Yes/], ["is 91 a prime number", /7 × 13/], ["factors of 36", /1, 2, 3, 4, 6, 9, 12, 18, 36/], ["gcf of 12 and 18", /\*\*6\*\*/], ["lcm of 4, 6 and 10", /\*\*60\*\*/],
  ["round 3.14159 to 2 decimals", /\*\*3\.14\*\*/], ["round 1250 to the nearest hundred", /\*\*1,300\*\*/], ["how many seconds in a year", /31,536,000 seconds/], ["how far can I drive on 12 gallons at 28 mpg", /336 miles/],
]));
test("height and weight, for adults only", () => {
  check([
    ["what's my BMI, I'm 5'10 and 180 pounds", /^Your BMI is \*\*25\.8\*\*.*129 to 174 pounds.*rough guide/], ["bmi 178 cm 80 kg", /^Your BMI is \*\*25\.2\*\*.*59 to 79 kg/],
    ["what is my bmi", /^Tell me your height and weight/], ["what is a healthy weight for 5'10", /^About \*\*129 to 174 pounds\*\*/],
  ]);
  for (const ask of ["bmi for my 8 year old son 4 foot 2 60 pounds", "healthy weight for my daughter 5 foot 2", "healthy weight for a dog"]) assert.equal(plainSum(ask), null, ask);
});
test("a message that says more than the sum goes on", () => {
  for (const ask of ["what percentage of people are left handed", "what is the average rainfall in 2 cities", "what is the average of 80 and 90 degrees in june", "4 hours at 60 mph", "2 hours at 3", "how many days in a year", "run 3 miles a day for 2 weeks", "what is IV", "what is a MIX", "5 star hotels in paris for 3",
    "remind me at 5 to split the rent", "20% off 80 dollars", "was 100 now 70 what percent off", "what is 0 percent of", "20 is what percent of 0", "split the bill of 60 between 3 but I had wine for 12", "call me in 3 hours at 5", "add 2 eggs and 3 apples to my list", "add 12 and 30", ""]) assert.equal(plainSum(ask), null, ask);
});
