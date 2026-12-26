// SUMS-3: sums in everyday words, and sums that go on from the last answer.
import test from "node:test";
import assert from "node:assert/strict";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { inFigures } from "../ui/sum-words.mjs";

const NOW = new Date(2026, 11, 26, 12);
const ask = (text, asks = []) => parseQuickRequest(text, NOW, asks.at(-1) ?? "", asks.slice(-4), [], asks)?.answer ?? null;
/** The answer to the last of several messages in one chat. */
const talk = (...asks) => ask(asks.at(-1), asks.slice(0, -1));

test("number words, dollars and big round numbers become figures", () => {
  for (const [said, figures] of [["one hundred and twenty five times two", "125 times 2"], ["twenty-five percent of 1.2 million", "25% of 1200000"], ["64 dollars", "$64"], ["an 80 dollar bill", "$80 bill"], ["5 dollars and 20 cents", "$5.20"], ["50 cents", "$0.50"], ["2k times 12", "2000 times 12"], ["two point five", "2.5"], ["two thirds of 90", "2/3 of 90"], ["fifty fifty", "50 50"], ["what about 5 people", "what about 5 people"]]) assert.equal(inFigures(said), figures, said);
});

test("sums said with dollars or in words are worked out", () => {
  for (const [said, answer] of [["What's $64 times 3?", "$64 × 3 is $192.00."], ["$12.99 plus $4.50", "$12.99 + $4.50 is $17.49."], ["$100 divided by 3", "$100 ÷ 3 is about $33.33."], ["twelve times twelve", "12 × 12 is 144."], ["one hundred divided by four", "100 ÷ 4 is 25."], ["what's 15% tip on 64 dollars", "A 15% tip on $64.00 is $9.60, so $73.60 in all."], ["a twenty percent tip on an 80 dollar bill", "A 20% tip on $80.00 is $16.00, so $96.00 in all."], ["what is 10 to the 6th power", "10^6 is 1,000,000."]]) assert.equal(ask(said), answer, said);
  // Two ways to read it, or not a sum at all.
  for (const said of ["$5 times $3", "$5 plus 3 times 2", "$5 plus €3", "nine eleven", "fifty fifty", "one on one", "four score", "3 to the 5th", "one more time"]) assert.equal(ask(said), null, said);
});

test("prices times how many, with a tip or tax on top", () => {
  assert.equal(ask("3 shirts at $15 each"), "**$45.00** for 3 shirts at $15.00 each.");
  assert.equal(ask("if I buy 3 shirts at 15 dollars each how much is that"), "**$45.00** for 3 shirts at $15.00 each.");
  assert.equal(ask("how much is 2.5 pounds at 3.99 a pound"), "**$9.98** for 2.5 pounds at $3.99 a pound.");
  // The tax is on the pizzas, not on the tip.
  assert.equal(ask("how much are 2 pizzas at 14.99 and a 5 dollar tip and 8% tax"), "**$37.38** in all.\n\n- 2 pizzas at $14.99 each: $29.98\n- Tip: $5.00\n- 8% tax: $2.40");
  for (const said of ["table for 4 at 7", "2 meetings at 3.30", "8 ounces at $12 a pound", "I bought 3 shirts at $15 each", "2 adults at $15 each and 3 kids", "120 miles at 60 mph", "buy 2 shares at $120"]) assert.equal(ask(said), null, said);
});

test("change from a note, and what is left", () => {
  assert.equal(ask("how much change do I get from a 20 if it costs 13.47"), "**$6.53** change: $20.00 minus $13.47. For example a $5 bill, a $1 bill, 2 quarters and 3 pennies.");
  assert.equal(ask("change from $10 for $12.50"), "$10.00 is not enough. **$2.50** is missing.");
  assert.equal(ask("i have 50 dollars and spend 32.50 how much is left"), "**$17.50** left: $50.00 minus $32.50.");
  assert.equal(ask("i need a change from 20 years of this"), null);
});

test("a short message works on with the last result", () => {
  assert.equal(talk("48 times 7", "double that"), "336 × 2 is 672.");
  assert.equal(talk("48 times 7", "double that", "thanks", "then take away 72"), "672 - 72 is 600.");
  assert.equal(talk("what's $64 times 3", "plus 8% tax"), "$192.00 plus 8% is $207.36. The 8% is $15.36.");
  assert.equal(talk("what's $64 times 3", "plus 8% tax", "round it up"), "$207.36 rounded up is $208.00.");
  assert.equal(talk("48 times 7", "split it 3 ways"), "336 ÷ 3 is 112.");
  // Worked with in full, not with the rounded 14.2857.
  assert.equal(talk("100 divided by 7", "times 7"), "14.2857 × 7 is 100.");
  assert.equal(talk("$100 divided by 3", "times 3"), "$33.33 × 3 is $100.00.");
  assert.equal(talk("$100 divided by 3", "plus 20%"), "$33.33 plus 20% is $40.00. The 20% is $6.67.");
  assert.equal(talk("10 minus 60", "squared"), "(-50)^2 is 2,500.");
});

test("a bill is split with its tip in it", () => {
  assert.equal(talk("15% tip on 64 dollars", "split it 3 ways"), "Each of the 3 pays $24.54.");
  assert.equal(talk("15% tip on 64 dollars", "how much is that each for 3 people"), "Each of the 3 pays $24.54.");
  assert.equal(talk("15% tip on 64 dollars", "split that with me and 2 friends"), "**$24.54 each**, $73.60 split 3 ways.");
  assert.equal(talk("split 90 dollars 3 ways", "with a 20% tip", "what about 5 people"), "With a 20% tip it comes to $108.00. Each of the 5 pays $21.60.");
});

test("another figure goes into the same question", () => {
  assert.equal(talk("what's 15% tip on $64", "and 20%?"), "A 20% tip on $64.00 is $12.80, so $76.80 in all.");
  assert.equal(talk("what's 15% tip on $64", "and 20%?", "what about on 80 dollars"), "A 20% tip on $80.00 is $16.00, so $96.00 in all.");
  assert.equal(talk("30% off 80 dollars", "what about 40% off"), "40% off $80.00 is $48.00. You save $32.00.");
  assert.equal(talk("30% off 80 dollars", "and another 10% off"), "$56.00 minus 10% is $50.40. The 10% is $5.60.");
  assert.equal(talk("convert 5 miles to km", "and 10?"), "10 miles is about 16.09 kilometers.");
  assert.equal(talk("how many cups in a liter", "what about 2 liters", "and in quarts"), "2 liters is about 2.113 quarts.");
  assert.equal(talk("350 f in c", "what about 400"), "400°F is 204.4°C.");
});

test("what could mean two things, or follows no sum, goes to Athena", () => {
  for (const asks of [["48 times 7", "and 20%"], ["48 times 7", "what about 8"], ["48 times 7", "why"], ["15% tip on 64 dollars", "double that"], ["15% tip on 64 dollars", "what about 15"], ["average of 80, 90 and 75", "times 3"], ["convert 5 miles to km", "in pounds"], ["48 times 7", "what is the capital of peru", "double that"], ["what time is it", "double that"], ["set a timer for 5 minutes", "what about 10"], ["how much tylenol can i take", "double that"]]) assert.equal(talk(...asks), null, asks.join(" > "));
  for (const said of ["double that", "and 20%", "split it 3 ways"]) assert.equal(ask(said), null, said);
});
