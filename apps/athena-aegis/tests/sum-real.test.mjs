// SUM-REAL-1: sums, units, money and dates as people really say them, and the short sentence after the answer. Every figure here was worked out by hand.
import test from "node:test";
import assert from "node:assert/strict";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { toldSum } from "../ui/told-sums.mjs";
import { quickNext } from "../ui/quick-next.mjs";
import { plainOrder } from "../ui/run-up.mjs";
import { federal, sumReal } from "../ui/sum-real.mjs";

const NOW = new Date(2027, 0, 1, 21);
const talk = lines => { const asked = []; for (const [said, want] of lines) { const got = parseQuickRequest(said, NOW, asked.at(-1) ?? "", asked.slice(-4), [], asked.slice(-8))?.answer ?? ""; assert.match(got.replace(/\n/g, " "), want, `${asked.at(-1) ?? ""} > ${said}`); asked.push(said); } };

test("a bill and its tip", () => {
  talk([["my bill is 64.50 how much should i tip", /^A 20% tip on \$64\.50 is \*\*\$12\.90\*\*, so \$77\.40.*15% would be \$9\.68/], ["split between 4", /\*\*\$19\.35 each/], ["make it 25 percent", /^A 25% tip.*\$16\.13.*\$80\.63.*\*\*\$20\.16 each/], ["how much does each person pay", /\$20\.16 each/], ["round it up", /^\*\*\$21\.00 each\*\*, \$84\.00 together/]]);
  talk([["what's 15 percent of 80", /12/], ["so what's the total", /\*\*\$92\.00\*\*/], ["split it 3 ways", /\$30\.67 each/]]);
  talk([["im splitting a 120 dollar dinner with 3 friends how much each with tip", /\$144\.00 in all.*\*\*\$36\.00 each\*\*.*4 people/], ["what about 18 percent", /^An 18% tip.*\$35\.40 each/]]);
  talk([["our dinner was 93.40 what's a decent tip", /\$18\.68/], ["just between the two of us", /\$56\.04 each/]]);
  talk([["theres 6 of us and the bill is 184 how much each with a 20 percent tip", /\$36\.80 each/], ["make it 15 percent", /\$35\.27 each|\$35\.26 each/]]);
  talk([["how much tip on a 30 dollar pizza delivery", /\$6\.00.*at least \$5/]]);
  talk([["the bill is 184 how much should i tip", /\$36\.80/], ["make it for 8", /Split between 8.*\$27\.60 each/]]);
});

test("what somebody earns", () => {
  talk([["if i make 22 an hour how much is that a year", /\$45,760/], ["after taxes", /\*\*\$39,020 a year\*\*, or \$3,250 a month.*\$3,240 federal.*\$3,500 for Social Security/], ["how much a month is that", /\$3,813 a month/], ["8 hours", /\*\*\$176\.00\*\*/], ["how much should i spend on rent", /\*\*\$1,140 a month\*\*/]]);
  talk([["whats 60k a year after taxes", /\*\*\$50,460 a year/], ["how much is that every two weeks", /\$2,308 every two weeks/], ["what about 75k", /\*\*\$61,870 a year/]]);
  talk([["if i work 45 hours at 20 an hour how much with overtime", /^\*\*\$950\.00\*\*.*\$150\.00 for 5 hours/]]);
  talk([["i make 19.50 an hour and work 32 hours a week what will my paycheck be", /^\*\*\$624\.00 a week\*\*.*\$1,248\.00/], ["before or after taxes", /^That is before tax\. After tax it is about \*\*\$28,320/]]);
  talk([["i got a 3 percent raise on 52000", /\$53,560 a year/], ["how much more a month", /\$130\.00 more a month/]]);
  talk([["rent is 1450 and i make 4200 a month what percent is that", /34\.5%/], ["how much should i spend on rent", /\$1,260 a month/]]);
});

test("a day's work, lunch off, the days and the pay", () => {
  talk([["how long is it from 8:45 to 5:15", /8 hours and 30 minutes/], ["minus a half hour lunch", /^\*\*8 hours\*\*\./], ["times 5", /^\*\*40 hours\*\*/], ["at 18 dollars an hour", /^\*\*\$720\.00\*\*/]]);
  talk([["started at 7:15 got off at 4 how long did i work", /8 hours and 45 minutes/], ["minus 45 minutes", /^\*\*8 hours\*\*/], ["and 6 days a week", /^\*\*48 hours\*\*/], ["at 20 an hour", /^\*\*\$960\.00\*\*.*time and a half/]]);
});

test("money that runs out, is put aside or borrowed", () => {
  talk([["i have 200 bucks and spend 45 a day how many days will it last", /^\*\*4 days\*\*, with \$20 left/], ["what if i spend 30", /^\*\*6 days\*\*, with \$20/], ["how much will i have left after 4 days", /^\*\*\$80\*\*/]]);
  talk([["i have 340 dollars till friday the 15th how much can i spend a day", /\*\*\$24\.28 a day\*\*.*14 days/]]);
  talk([["if i save 50 a week how much in a year", /2,600/], ["what about 75", /3,900/], ["how long until i have 5000", /^67 weeks/]]);
  talk([["if i put 10000 in a savings account at 4 percent", /10,400/], ["after 5 years", /\$12,167/], ["with 100 more a month", /\$18,840/]]);
  talk([["a 200000 mortgage at 6.5 percent for 30 years", /1,264\.14/], ["what about 15 years", /1,742\.21/], ["how much interest is that", /\*\*\$113,599\*\*/]]);
  talk([["25000 car 3000 down 6.5 percent 60 months", /\$430\.46.*after \$3,000 down/], ["what about 48 months", /\$521\.73/], ["how much interest would i pay", /\*\*\$3,043\*\*/]]);
});

test("the road", () => {
  talk([["how long is a 400 mile drive", /6 hours 40 minutes/], ["at 70", /\*\*5 hours 45 minutes\*\*.*70 mph/], ["how much gas will that take", /\*\*16 gallons\*\*.*25 mpg/], ["gas is 3.19", /\*\*\$51\.04\*\*/], ["round trip", /\*\*\$102\.08\*\*.*800 miles/]]);
  talk([["how far is 10k in miles", /6\.214 miles/], ["how long does it take to walk that", /1 hour 50 minutes to 2 hours 15/]]);
  talk([["if gas is 3.29 how much to fill a 15 gallon tank", /\*\*\$49\.35\*\*/], ["what about a 20 gallon tank", /\*\*\$65\.80\*\*/]]);
});

test("height, weight and a room", () => {
  talk([["im 5 foot 7 what's that in centimeters", /170 cm/], ["and 160 pounds", /72\.57/], ["what's my bmi", /\*\*25\.1\*\*/]]);
  talk([["im 6 2 and 210 lbs whats my bmi", /\*\*27\.0\*\*/]]);
  talk([["i weigh 82 kilos whats that in pounds", /180\.8/], ["and im 178 cm", /\*\*25\.9\*\*/]]);
  talk([["how much mulch for a 10 by 20 bed 3 inches deep", /1\.9 cubic yards/], ["what's the perimeter", /^\*\*60 feet\*\*/]]);
});

test("the kitchen and the shop", () => {
  talk([["whats half of 3/4 cup", /3\/8 cup/], ["and a third of it", /1\/4 cup/], ["in tablespoons", /4 tablespoons/]]);
  talk([["how many tablespoons in 1/3 cup", /5 1\/3/], ["and 2/3", /10 2\/3 tablespoons/]]);
  talk([["a stick of butter in grams", /\*\*113 grams\*\*/]]);
  talk([["how many ounces in a pound", /16 ounces/], ["how many in 2.5 pounds", /40 ounces/]]);
  talk([["how many 8 ounce glasses in a gallon", /16 glasses/], ["and in half a gallon", /^\*\*8 glasses/]]);
  talk([["how much is 30 off 89.99", /59\.99/], ["plus tax", /\$64\.79/], ["8.25 percent", /\*\*\$64\.94\*\*/], ["what about 40 percent off", /\*\*\$53\.99\*\*/]]);
  talk([["i bought 3 shirts for 45 how much each", /^\*\*\$15\.00\*\*/], ["what would 5 cost", /^\*\*\$75\.00\*\*/]]);
  talk([["is 12 for 8.99 better than 20 for 13.99", /^\*\*20 for \$13\.99\*\*.*70 cents.*74\.9 cents/]]);
  talk([["400 square feet at 3.29 a square foot", /1,316\.00/], ["plus 10 percent", /1,447\.60/]]);
  talk([["a dozen eggs is 4.20 how much per egg", /^\*\*35 cents each/]]);
  talk([["a pound of ground beef is 5.49 how much is 2 and a half pounds", /\$13\.73/]]);
});

test("a part, a percent, an average", () => {
  talk([["whats a third of 250", /83\.33/], ["and two thirds", /166\.67/]]);
  talk([["what percent is 45 out of 60", /75%/], ["and 50", /83\.33%/]]);
  talk([["what is 12% of 12%", /^\*\*1\.44%\*\*/]]);
  talk([["average of 92 88 and 79", /86\.33/], ["if i get a 95 on the next one", /\*\*88\.5\*\*/]]);
  talk([["what's the average of 80 90 and 73", /81/], ["what about 80 90 73 and 100", /85\.75/]]);
  talk([["my rent went from 1200 to 1350 what percent", /12\.5%/], ["how much more a year is that", /\$1,800 more a year/]]);
  talk([["what's xiv", /\*\*14\*\*/]]);
  talk([["what's 5/8 in millimeters", /\*\*15\.88 mm\*\*/]]);
});

test("days, ages and hours", () => {
  talk([["how many days until christmas", /358 days/], ["what day is it on", /Saturday, December 25, 2027/]]);
  talk([["when is memorial day", /May 31, 2027/], ["is that a monday", /^Yes/]]);
  talk([["what day of the week was i born if i was born july 4 1985", /^Thursday/], ["how old am i then", /^41/], ["how old in days", /15,156/], ["when do i turn 50", /Wednesday, July 4, 2035/]]);
  talk([["my son was born march 3 2019 how old is he", /^7\./], ["in months", /93 months/]]);
  talk([["how long ago was september 11 2001", /^25 years, 3 months and 21 days, or 9,243 days\.$/]]);
  talk([["how old will i be in 2050 if i was born in 1972", /^\*\*78\*\*, or 77/]]);
  talk([["what time will it be in 3 and a half hours", /12:30 AM/], ["and in 8 hours", /5:00 AM/]]);
  talk([["if i go to bed at 11 and wake up at 6:30 how much sleep is that", /7 hours 30/], ["what time should i go to bed to get 8 hours", /10:30 PM/]]);
  talk([["my flight is at 6:10 am and i need to be there 2 hours early and its a 40 minute drive when should i leave", /3:30 AM/], ["what if its at 8", /leave at \*\*5:20 AM/]]);
});

test("what stands in a chart", () => {
  talk([["how much does it cost to run a space heater all night", /\*\*\$2\.28\*\*.*1,500 watts/], ["at 15 cents a kwh", /\*\*\$1\.80\*\*/], ["for a month", /\$1\.80.*a day, so about \$54\.00 a month/]]);
  talk([["what's a size 10 mens shoe in european", /43 to 44/], ["what about womens", /40 to 42/]]);
  talk([["how many ml in a shot", /44 ml/]]);
  talk([["how much is a million seconds", /11\.6 days/]]);
  talk([["how long is a billion seconds", /31\.7 years/]]);
  talk([["how fast is mach 2", /1,520 mph/]]);
  talk([["what size is medium in numbers", /8 to 10.*38 to 40/]]);
});

test("federal tax is worked out step by step, and never on less than the deduction", () => {
  assert.equal(Math.round(federal(45760).income), 3243); assert.equal(Math.round(federal(45760).pay), 3501);
  assert.equal(federal(16000).income, 0); assert.equal(Math.round(federal(75000).income), 7390);
  // Social Security stops at the wage base, Medicare does not, and takes a little more over 200,000.
  assert.equal(Math.round(federal(250000).pay), Math.round(192300 * .062 + 250000 * .0145 + 50000 * .009));
});

test("what quick-next and run-up got wrong", () => {
  const here = said => parseQuickRequest(said, NOW, "", [])?.answer ?? null;
  // The tax goes on what is left after both discounts.
  assert.deepEqual(quickNext("with 7 percent tax", { ask: "25 percent off 120", answer: "$90.00 minus 10% is $81.00. The 10% is $9.00." }, here), { answer: "**$86.67** with 7% tax. Before tax it is $81.00." });
  assert.equal(quickNext("what about 9", { ask: "what's 7:30 pm in military time", answer: "7:30 PM is **19:30**" }, here), "what's 9 pm in military time");
  assert.equal(quickNext("at 70", { ask: "how long is a 400 mile drive", answer: "400 miles are about **6 hours 40 minutes**" }, here), null);
  assert.equal(quickNext("make it 15", { ask: "theres 6 of us and the bill is 184 how much each with a 20 percent tip", answer: "**$36.80 each.**" }, here), "theres 6 of us and the bill is 184 how much each with a 15 percent tip");
  assert.equal(plainOrder("how long ago was march 3 2020"), "how long ago was march 3 2020");
});

test("a sum that got smaller goes on from the smaller one", () => {
  assert.match(toldSum("with 7 percent tax", [["25 percent off 120", "25% off 120.00 is **90.00**. You save 30.00."], ["then another 10 percent off", "$90.00 minus 10% is $81.00. The 10% is $9.00."]], () => null, { now: NOW }), /^\*\*\$86\.67\*\*/);
});

test("other sentences stay what they are", () => {
  const after = (said, ...asked) => sumReal(said, asked, ask => parseQuickRequest(ask, NOW, "", [])?.answer ?? null, NOW);
  for (const [said, ...asked] of [["what a day", "i make 22 an hour"], ["add 3 more apples", "400 square feet at 3.29 a square foot"], ["add $5 for tea to Ann's invoice", "400 square feet at 3.29 a square foot"], ["i get 3", "average of 80 and 90"],
    ["how much is 100 yen", "i bought 3 shirts for 45 how much each"], ["what day is it", "how many days until christmas"], ["should i refinance my 300000 mortgage at 6% for 30 years"], ["mortgage was 300000 at 6% for 30 years how much do i owe after 10 years"],
    ["what's iv"], ["what's xxx"], ["i weigh 180 pounds"], ["3.2 km"], ["my dinner was great"], ["split it 3 ways"], ["after taxes"], ["round trip"], ["i earn 50k a year after tax how much a month"]]) assert.equal(after(said, ...asked), "", said);
  // Two other messages in between, and the bill is no longer meant.
  assert.equal(after("split it 3 ways", "my bill is 64.50 how much should i tip", "tell me about owls", "write me a poem"), "");
});
