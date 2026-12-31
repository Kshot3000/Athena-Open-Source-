import { test } from "node:test";
import assert from "node:assert/strict";
import { everydaySum } from "../ui/everyday-sums.mjs";
import { gasFor } from "../ui/trip-sums.mjs";
import { holidayAnswer, holidayOn } from "../ui/holidays.mjs";
import { nextDate } from "../ui/named-days.mjs";
import { moneySum } from "../ui/money-sums.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const starts = (text, said) => assert.ok(everydaySum(text)?.startsWith(said), `${text}: ${everydaySum(text)}`);
test("fractions come out whole, with the steps a child writes down", () => {
  starts("whats 2/3 + 1/6", "2/3 + 1/6 = **5/6**"); assert.match(everydaySum("help me with fractions 2/3 + 1/6"), /same bottom number, 6: 2\/3 is 4\/6 and 1\/6 stays\. Then add the tops: 4 \+ 1 = 5/);
  starts("3/4 + 3/4", "3/4 + 3/4 = **1 1/2**"); starts("1 1/2 + 2 3/4", "1 1/2 + 2 3/4 = **4 1/4**"); starts("2/3 - 1/6", "2/3 - 1/6 = **1/2**"); starts("1/2 of 3/4", "1/2 × 3/4 = **3/8**"); starts("5/6 ÷ 2/3", "5/6 ÷ 2/3 = **1 1/4**"); starts("½ plus ⅓", "1/2 + 1/3 = **5/6**");
  starts("simplify 18/24", "18/24 is **3/4**. Both divide by 6."); starts("0.375 as a fraction", "0.375 is **3/8**"); starts("3/8 as a percent", "3/8 is **37.5%**"); starts("2/3 as a decimal", "2/3 is about **0.6667**");
  for (const text of ["9/11", "24/7", "1/2", "what happened on 9/11", "is 3/4 bigger than 2/3", "we need 3/4 cup of milk", "1/0 + 1/2", "whats 5 + 5"]) assert.equal(everydaySum(text), null, text);
});
test("every fraction sum agrees with plain arithmetic", () => {
  for (const a of ["1/2", "2/3", "5/8", "7/12", "1 1/4", "3"]) for (const b of ["1/6", "3/4", "2/5", "2 1/2"]) for (const [sign, run] of [["+", (x, y) => x + y], ["-", (x, y) => x - y], ["times", (x, y) => x * y], ["divided by", (x, y) => x / y]]) {
    const value = said => said.replace("-", "").split(" ").reduce((sum, part) => sum + part.split("/").map(Number).reduce((n, d) => n / d), 0) * (said.startsWith("-") ? -1 : 1);
    const said = /\*\*(-?[\d /]+)\*\*/.exec(everydaySum(`${a} ${sign} ${b}`))[1]; assert.ok(Math.abs(value(said) - run(value(a), value(b))) < 1e-9, `${a} ${sign} ${b}: ${said}`);
  }
});
test("the kitchen: measures, half of a measure, grams in a cup, fewer people", () => {
  assert.equal(everydaySum("turn 3/4 cup into tablespoons"), "3/4 cup is 12 tablespoons."); assert.equal(everydaySum("1/3 cup in tablespoons"), "1/3 cup is 5 1/3 tablespoons, so 5 tablespoons and 1 teaspoon.");
  assert.equal(everydaySum("half of 3/4 cup"), "Half of 3/4 cup is **3/8 cup**, which is 6 tablespoons."); assert.equal(everydaySum("double 2/3 cup"), "Double 2/3 cup is **1 1/3 cups**.");
  assert.match(everydaySum("how many grams in a cup of flour"), /about 120 grams/); assert.match(everydaySum("250g flour in cups"), /about 2 1\/8 cups/); assert.match(everydaySum("how many grams in a stick of butter"), /113 grams/);
  assert.match(everydaySum("recipe for 6 people but we are only 2, it says 900g potatoes and 6 eggs"), /a third of everything:\n\n- 300 g potatoes\n- 2 eggs\n/);
  assert.match(everydaySum("the recipe is for 4 but we're 6: it says 2 cups flour, 3 eggs, 1/2 cup sugar and 250 ml milk"), /- 3 cups flour\n- 4 1\/2 eggs \(use 5\)\n- 3\/4 cup sugar\n- 375 ml milk/);
  assert.equal(everydaySum("recipe for 6 people with chicken"), null); assert.equal(everydaySum("how many cups of flour"), null);
});
test("how tall, how far, how big", () => {
  assert.equal(everydaySum("convert 5 foot 11 to cm"), "5 foot 11 is 180 cm, or 1.8 m."); assert.equal(everydaySum("180 cm in feet"), "180 cm is about 5 foot 11."); assert.equal(everydaySum("how many miles is a 5k"), "A 5K is 3.1 miles.");
});

const now = new Date(2026, 11, 23, 9), asked = (text, at = now, tag = "en-US") => holidayAnswer(text, at, tag);
test("Easter and the days around it", () => {
  // Checked against the table of Easter dates of the U.S. Census Bureau.
  for (const [year, month, day] of [[2024, 3, 31], [2025, 4, 20], [2026, 4, 5], [2027, 3, 28], [2028, 4, 16], [2029, 4, 1], [2030, 4, 21], [2038, 4, 25]]) assert.deepEqual(nextDate("easter", new Date(year, 0, 1)), new Date(year, month - 1, day), String(year));
  assert.equal(parseQuickRequest("when is easter next year", now).answer, "Sunday, March 28, 2027, 95 days from now."); assert.deepEqual(nextDate("good friday", now), new Date(2027, 2, 26)); assert.deepEqual(nextDate("black friday", now), new Date(2027, 10, 26));
});
test("holidays, banks and the mail follow the rules", () => {
  assert.match(asked("is tomorrow a holiday"), /^No\. Tomorrow, Thursday, December 24, is Christmas Eve, which is not a federal holiday/); assert.match(asked("is friday a holiday"), /^Yes\. .*Christmas Day/);
  assert.match(asked("are banks open on friday"), /^Banks are closed on Friday, December 25\. It is Christmas Day/); assert.match(asked("are banks open tomorrow"), /^Banks are open tomorrow/); assert.match(asked("is the bank open sunday"), /closed on Sunday/); assert.match(asked("is there mail on christmas"), /^No regular mail/);
  // July 4, 2026 is a Saturday: federal offices close on Friday, banks do not.
  const june = new Date(2026, 5, 1); assert.match(asked("is july 3 a holiday", june), /Banks and the post office stay open/); assert.match(asked("are banks open july 3", june), /^Banks are open/); assert.equal(holidayOn(new Date(2027, 6, 5)).name, "Independence Day");
  assert.equal(asked("is tomorrow a holiday", now, "de-DE"), null); assert.match(asked("is tomorrow a us holiday", now, "de-DE"), /^No/); for (const text of ["is the store open tomorrow", "are schools open tomorrow", "is there mail", "open the bank website"]) assert.equal(asked(text), null, text);
});
test("what is left of a day's pay and of a month", () => {
  assert.match(moneySum("i work 7.5 hours a day at 23.50 and they take 18% how much is left per day"), /^\*\*\$144\.53\*\* a day\. 7\.5 hours at \$23\.50 is \$176\.25/); assert.match(moneySum("i work 40 hours a week at 21 an hour and lose 22% to tax, how much is that a month"), /^\*\*\$2,839\.20\*\* a month/);
  assert.match(moneySum("i make 3200 a month, rent 1300, car 280, food 600, how much can i save"), /^\*\*\$1,020\*\* a month is left\. Rent \$1,300, car \$280 and food \$600 come to \$2,180, out of \$3,200\./); assert.match(moneySum("i earn 2000 a month, rent 1500, food 700, how much is left"), /\*\*\$200\*\* a month short/);
  for (const text of ["i make 3000 a month, food 150 a week, rent 1000, how much is left", "i have 400 dollars how much can i spend"]) assert.equal(moneySum(text), null, text);
  assert.equal(parseQuickRequest("whats 15% off 89.99", now).answer, "15% off 89.99 is 76.49. You save 13.50.");
});
test("sticks of butter, jugs of milk, a dog's years, and gas for the money", () => {
  for (const [ask, reply] of [
    ["how many grams is a stick of butter", "A stick of butter is about 113 grams, or 4 ounces. That is 8 tablespoons."], ["how much does two sticks of butter weigh", "2 sticks of butter are about 226 grams, or 8 ounces. That is 16 tablespoons."],
    ["how many cups is 2 sticks of butter", "2 sticks of butter is 1 cup."], ["how much does a gallon of milk weigh", "1 gallon of milk weighs about **8.6 pounds**, or 3.9 kg, without the jug."],
  ]) assert.equal(everydaySum(ask), reply, ask);
  for (const [ask, years] of [["how old is a 7 year old dog in human years", 49], ["how old is my dog in human years if he is 7", 49], ["my cat is 12, how old is she in human years", 64], ["how old is a 1 year old puppy in dog years", 15]]) assert.match(everydaySum(ask) ?? "", new RegExp(`person of \\*\\*${years}\\*\\*`), ask);
  for (const text of ["how old is my dog", "my dog is 7", "how old is my cat and my dog in human years if they are 7", "how much does a gallon cost", "how many gallons is a pool"]) assert.equal(everydaySum(text), null, text);
  assert.equal(gasFor("how much gas can I get for 30 dollars at 3.29 a gallon"), "$30 at $3.29 a gallon buys about **9.1 gallons**."); assert.match(gasFor("20 dollars worth of gas at 3.10 at 25 mpg"), /6\.5 gallons\*\*\. At 25 mpg that is about 161 miles/);
  assert.match(gasFor("how many miles can I drive on 10 gallons at 28 mpg"), /about \*\*280 miles\*\*/); for (const text of ["how much is gas", "I spent 30 dollars on gas", "what is a gallon"]) assert.equal(gasFor(text), null, text);
  assert.match(parseQuickRequest("what's the tax on 45 dollars", now).answer, /^Sales tax depends on where you buy\./);
});
