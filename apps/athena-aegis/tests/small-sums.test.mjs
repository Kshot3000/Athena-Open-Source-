// SMALL-SUMS-1: little sums that went to the model, each with the figure that must come out, and the next sentence after it.
import assert from "node:assert/strict";
import test from "node:test";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

// A Thursday, the last day of 2026.
const NOW = new Date(2026, 11, 31, 10, 5);
function talk(...rows) { const before = []; for (const [said, want] of rows) { const got = parseQuickRequest(said, NOW, before.at(-1) ?? "", [...before])?.answer ?? null; if (want === null) assert.equal(got, null, said); else assert.match(got ?? "(the model)", want, said); before.push(said); } }
const each = rows => rows.forEach(row => talk(row));

test("a wrong figure is worse than none: these were wrong", () => each([
  ["how much is 2 dozen roses at 3 dollars each", /^\*\*\$72\.00\*\* for 24 roses at \$3\.00 each\. If \$3\.00 is the price of a dozen, it is \$6\.00\.$/],
  ["divide 90 by 1/2", /^\*\*180\*\*/], ["90 / 1/2", /^\*\*180\*\*/], ["4 times 3/4 cup", /^\*\*3 cups\*\*/],
  ["when is easter this year", /^It was Sunday, April 5, 2026, 270 days ago\. The next one is Sunday, March 28, 2027\.$/], ["20 minutes a day for a year how many hours", /^About \*\*121\.7 hours\*\*, 7,300 minutes\.$/],
  ["how long to drive 300 miles at 70", /4 hours 15 minutes\*\* of driving at 70 mph/], ["what's 95 minutes in hours", /that is 1 hour 35 minutes\.$/],
]));

test("money", () => each([
  ["how many quarters in 20 dollars", /^\*\*80 quarters\*\* make \$20\.00/], ["how many dimes in a dollar", /^\*\*10 dimes\*\*/], ["how long to pay off 1000 at 75 a week", /^\*\*14 weeks\*\*, the last one only \$25\.00/],
  ["gas is 3.49 a gallon how much for 12 gallons", /^\*\*\$41\.88\*\*/], ["buy one get one half off 30 dollars", /^\*\*\$45\.00\*\* for 2/], ["how much do i owe if the bill is 75 and i pay 2 thirds", /^\*\*\$50\.00\*\*/], ["split 100 dollars 60 40", /^\*\*\$60\.00\*\* and \*\*\$40\.00\*\*/],
  ["rent is 1500 and i make 4000 what percent is that", /^\*\*37\.5%\*\*/], ["pay 18.50 for 32 hours minus 20% tax", /^\*\*\$473\.60\*\*/], ["how much before tax if the total is 54 and tax is 8%", /^\*\*\$50\.00\*\*/], ["i got a raise from 18 to 20 an hour what percent is that", /11\.11%/],
  ["if i work 3 days a week 6 hours a day at 17 an hour how much a week", /^\*\*\$306\.00 a week\*\*.*\$15,912 a year/], ["how much does it cost to run a 1.5 kw space heater 5 hours a day", /^About \*\*\$1\.43\*\* a day, so about \$42\.75 a month/], ["how much is coffee at 6 dollars a day for a year", /\$2,190\.00/],
]));

test("the kitchen and the house", () => each([
  ["half a cup in ml", /118 ml/], ["three quarters of a cup in ml", /177 ml/], ["3 tablespoons of butter in grams", /42 grams/], ["what's 1/2 tsp times 3", /^\*\*1 1\/2 teaspoons\*\*/], ["recipe serves 4 i need 6 how much is 2 cups of flour", /^\*\*3 cups of flour\*\*/],
  ["what's 200 c in fahrenheit for a fan oven", /\*\*180°C\*\*.*\*\*375°F\*\*/], ["how many eggs is 200 grams", /\*\*4 large eggs\*\*/], ["70 inches in feet", /^\*\*5 feet 10 inches\*\*/], ["how many 16 oz bottles in a gallon", /^\*\*8 bottles\*\*/], ["how many cups in 2 gallons", /32 cups/],
  ["how many people fit at a 6 foot table", /^\*\*6 people\*\*.*\*\*8\*\*/], ["how many 2x4s for a 12 foot wall", /^\*\*10 studs\*\*/], ["half a mile in feet", /2,640 feet/],
]));

test("figures, and a body", () => each([
  ["next prime after 100", /^\*\*101\*\*/], ["what's the difference between 1985 and 2027", /^\*\*42\*\*/], ["count by 5s to 50", /^5, 10, .*, 50\.$/], ["count down from 5", /^5, 4, 3, 2, 1, 0!$/], ["how many zeros in a million", /\*\*6 zeros\*\*: 1,000,000/], ["what's half of a third", /1\/6/],
  ["max heart rate at 40", /\*\*180 beats.*\*\*90 to 153\*\*/], ["if i go to bed at 11 when should i wake up", /6:00 AM and 8:00 AM/], ["300 page book in 10 days how many pages a day", /^\*\*30 pages a day\*\*/], ["how many weeks to lose 20 pounds at 1.5 pounds a week", /14 weeks/],
]));

test("days", () => each([
  ["what day is christmas on this year", /^It was Friday, December 25, 2026, 6 days ago\. The next one is Saturday/], ["how many mondays in march", /^\*\*5 Mondays\*\* in March 2027: the 1st, 8th, 15th, 22nd and 29th\.$/], ["how many weekends until june", /^\*\*22 weekends\*\*/], ["how many days are left in january", /\*\*31 days\*\*/],
  ["how long until june", /^\*\*152 days\*\*, that is 21 weeks and 5 days/], ["how many months until june", /^\*\*5 months and 1 day\*\*/], ["how many days old am i if born june 5 1990", /^\*\*13,358 days\*\*/], ["when will i be 40 if born june 5 1990", /Wednesday, June 5, 2030/], ["my birthday is august 31 when's my half birthday", /Sunday, February 28, 2027/],
]));

test("the next sentence changes one piece of the sum", () => {
  talk(["how long to pay off 3000 at 150 a month", /^\*\*20 months/], ["what about 200 a month", /^\*\*15 months/], ["at 18%", /About 18 months/]);
  talk(["how much does it cost to run a 1500 watt heater for 8 hours", /\$2\.28/], ["what about 12 hours", /\$3\.42/], ["at 25 cents", /\$4\.50/], ["and 4 hours a day", /\$1\.50\*\* a day/]);
  talk(["how many quarters in 20 dollars", /80 quarters/], ["how many dimes", /^\*\*200 dimes\*\*/]); talk(["how many mondays in march", /5 Mondays/], ["thanks", null], ["what about june", /^\*\*4 Mondays\*\* in June/]);
  talk(["half a cup in ml", /118/], ["what about 2/3", /158 ml/]); talk(["next prime after 100", /101/], ["and after that", /103/]);
});

test("what only looks like a sum goes on", () => each([
  "what's the difference between 4k and 1080", "what's the difference between a 2 and a 3", "how many quarters in a year", "how many quarters are in a football game", "count on me", "count the cards", "how much to run a 5k", "how much does it cost to run a marathon", "how long to pay off my car", "rent is 1500", "how many mondays", "half a foot",
].map(said => [said, null])));
