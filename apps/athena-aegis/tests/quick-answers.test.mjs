import test from "node:test";
import assert from "node:assert/strict";
import { calculate, nextDate, parseQuickRequest } from "../ui/quick-answers.mjs";

const now = new Date(2026, 11, 22, 13, 5);
const answers = pairs => { for (const [ask, want] of Object.entries(pairs)) assert.equal(parseQuickRequest(ask, now)?.answer ?? null, want, ask); };

test("the time, dates and days until something", () => answers({
  "What time is it?": "It is 1:05 PM.",
  "Hey Athena, what day is it": "It is Tuesday, December 22, 2026.",
  "how many days until Christmas": "3 days. It falls on Friday, December 25, 2026.",
  "when is Thanksgiving": "Thursday, November 25, 2027, 338 days from now.",
  "days until June 4": "164 days. It falls on Friday, June 4, 2027.",
}));
test("the time somewhere else", () => {
  const at = new Date(Date.UTC(2026, 11, 22, 19, 5));
  for (const [ask, want] of Object.entries({ "what time is it in Tokyo": "It is 4:05 AM on Wednesday in Tokyo.", "what's the time in new york right now": "It is 2:05 PM on Tuesday in New York.", "What time is it in the UK?": "It is 7:05 PM on Tuesday in the UK.", "time in India": "It is 12:35 AM on Wednesday in India." }))
    assert.equal(parseQuickRequest(ask, at)?.answer, want);
});
test("moving holidays fall on the right day", () => {
  const on = (name, year) => { const d = nextDate(name, new Date(year, 0, 2)); return [d.getMonth() + 1, d.getDate()]; };
  assert.deepEqual(on("thanksgiving", 2026), [11, 26]);
  assert.deepEqual(on("memorial day", 2026), [5, 25]);
  assert.deepEqual(on("mother's day", 2026), [5, 10]);
  assert.deepEqual(on("labor day", 2026), [9, 7]);
  assert.equal(nextDate("february 30", now), null);
  assert.equal(nextDate("christmas", new Date(2026, 11, 25, 23)).getFullYear(), 2026, "today counts");
});
test("sums", () => {
  answers({
    "what's 15% of 80": "15% of 80 is 12.", "what is 347 times 29": "347 × 29 is 10,063.",
    "20% tip on $64.50": "A 20% tip on $64.50 is $12.90, so $77.40 in all.", "30% off $80": "30% off $80.00 is $56.00. You save $24.00.",
    "1,250 / 5": "1250 ÷ 5 is 250.", "square root of 2": "The square root of 2 is about 1.4142.", "what is 0.1 + 0.2": "0.1 + 0.2 is 0.3.",
  });
  assert.equal(calculate("2+3*4^2/(1-5)"), -10);
  assert.equal(calculate("2^3^2"), 512);
  assert.throws(() => calculate("alert(1)"));
});
test("units", () => answers({
  "convert 5 miles to kilometers": "5 miles is about 8.047 kilometers.", "how many ounces in a cup": "1 cup is 8 fluid ounces.",
  "how many feet in a mile": "1 mile is 5,280 feet.", "72 f to c": "72°F is 22.2°C.", "-40 celsius in fahrenheit": "-40°C is -40°F.",
  "180 pounds in kg": "180 pounds is about 81.65 kilograms.",
}));
test("anything unsure goes to Athena", () => {
  for (const ask of ["555-1234", "9/11", "what is 9/11", "24/7", "what is 5", "what is 1/0", "what is love", "when is the next Packers game", "how long until dinner",
    "how many people in France", "how many pounds in a mile", "what time is it in Narnia", "what time is it in Russia", "remind me at 5", "2 + 2\nand more", "", null]) assert.equal(parseQuickRequest(ask, now), null, String(ask));
});
