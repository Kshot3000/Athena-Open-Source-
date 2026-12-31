// QUICK-NEXT-1: the second question about a figure, a day, a word or a phrase, held as whole talks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { quickNext } from "../ui/quick-next.mjs";
import { parseSayInRequest } from "../ui/say-in.mjs";

const now = new Date(2026, 11, 31, 10, 5), answers = ask => parseQuickRequest(ask, now, "", [])?.answer ?? !!parseSayInRequest(ask);
/** Null is what goes on to other tools and her model. */
function talk(first, ...rows) {
  let last = { ask: first, answer: answers(first) }; assert.ok(last.answer, first);
  for (const [said, want] of rows) {
    const got = quickNext(said, last, answers); if (want === null) { assert.equal(got, null, said); continue; }
    assert.ok(got, `${said}: not read`); if (typeof got === "string") { const told = answers(got); assert.ok(told, got); if (want instanceof RegExp) assert.match(typeof told === "string" ? told : got, want, said); last = { ask: got, answer: told }; } else { assert.match(got.answer, want, said); last = { ...last, wants: got.wants }; }
  }
}

test("days", () => {
  talk("how many days until March 14", ["how many days until then", /^73 days/], ["what day of the week is that", /^Sunday, March 14, 2027/], ["what about April 1", /^Thursday, April 1/]);
  talk("how many days until March 14", ["what about April 1", /^91 days/], ["and Christmas", /^359 days/]); talk("what is 45 days from today", ["and 60", /March 1, 2027/], ["what day is that", /^Monday/]); talk("how many days between June 3 and August 19", ["and until September 1", /^90 days/]);
  talk("how old am I if I was born in March 1984", ["what about my wife born in 1986", /^40, or 39/], ["and Emma, born March 3, 2015", /^11\.$/]);
});

test("money", () => {
  talk("what's 18% tip on 64.50", ["and 20%", /\$77\.40 in all/], ["what about with 8% tax", /^An 8% tax on \$64\.50 is \$5\.16\. With the tip that is \*\*\$82\.56\*\* in all\.$/]);
  talk("what's 30% off 89.99", ["and 40%", /53\.99/], ["how much do I save", /^You save 36\.00\.$/], ["plus tax", /sales tax where you are/], ["8%", /with 8% tax/], ["2 of them", /116\.62/]);
  talk("I make 22 an hour, how much is that a year", ["and a month", /^About \$3,813 a month/], ["what about 25 an hour", /\$52,000/], ["and a day", /^About \$200\.00 a day/]);
});

test("units, clocks, chance and phrases", () => {
  talk("how many cups in 2 gallons", ["what about liters", /7\.571 liters/]); talk("what's 5 miles in km", ["and 10", /16\.09/], ["how many feet is that", /52,800 feet/]);
  talk("what time is it in London", ["how far ahead is that", /London/], ["and Paris", /Paris/]); talk("pick a number between 1 and 50", ["another", /^\d+\.$/]); talk("how do you say good morning in Spanish", ["and in French", /Bonjour/], ["and good night", /Bonne nuit/]);
});

test("a word", () => {
  const last = { ask: "how do you spell necessary", answer: "Necessary: N-E-C-E-S-S-A-R-Y.", word: "necessary" }, any = () => true;
  assert.equal(quickNext("what does it mean", last, any), "what does necessary mean"); assert.equal(quickNext("use it in a sentence", last, any), "use necessary in a sentence"); assert.equal(quickNext("what rhymes with it", last, any), "what rhymes with necessary"); assert.equal(quickNext("another word for it", last, any), "another word for necessary");
});

test("anything else stays what it is", () => {
  for (const first of ["how many days until March 14", "what's 18% tip on 64.50", "what's 5 miles in km", "what time is it in Tokyo", "pick a number between 1 and 50"])
    talk(first, ...["I'm tired", "thanks", "why", "what's the weather", "tell me a joke", "remind me then", "set a timer for 5 minutes", "is that a lot", "and what should I cook", "what about dinner", "how do you know that"].map(said => [said, null]));
  talk("how many days until March 14", ["and 60", null], ["what about 3", null]); assert.equal(quickNext("and Christmas", {}, answers), null);
});
