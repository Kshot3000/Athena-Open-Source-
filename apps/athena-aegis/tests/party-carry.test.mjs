import test from "node:test";
import assert from "node:assert/strict";
import { partyCarried } from "../ui/party-sums.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { burnAnswer } from "../ui/first-aid.mjs";
import { carriedAnswer } from "../ui/carried-answer.mjs";
import { askWhatAbout } from "../ui/write-about.mjs";

test("the number of guests stays with the next question about food", () => {
  const day = new Date(2027, 0, 1);
  for (const [earlier, ask, want] of [
    [["we're having 12 people for thanksgiving", "i never cooked a turkey"], "how big should it be", /turkey of about \*\*12 pounds/],
    [["we're having 12 people for thanksgiving"], "i never cooked a turkey", /a day for every 4 to 5 pounds.*165°F.*For 12 people about 12 pounds/s],
    [["im having 20 people over for a bbq"], "how much meat do i need", /\*\*10 pounds\*\* of meat/],
    [["im having 20 people over for a bbq", "how much meat do i need"], "and how many buns", /\*\*25 buns/],
    [["im having 20 people over for a bbq", "and how many buns"], "what about beer", /80 bottles/],
    [["8 friends are coming for pizza"], "how many should i order", /For 9 people.*4 large pizzas/s],
    [["we are 6 for dinner"], "how much pasta", /dry pasta/],
    [["we are 6 for dinner", "how much pasta"], "and sauce", /\*\*2 jars\*\* of 24/],
    [["my daughter's birthday party is saturday", "15 kids are coming"], "how many pizzas", /For 15 children/],
  ]) assert.match(parseQuickRequest(ask, day, earlier.at(-1), earlier)?.answer ?? "", want, ask);
});

test("without guests, or about something else, nobody is counted", () => {
  for (const [earlier, ask] of [
    [[], "how much pasta"], [["i saw 12 people at the gym"], "how much pasta"], [["were having 12 people for dinner"], "how much does it cost"],
    [["were having 12 people for dinner"], "how many eggs"], [["were having 12 people for dinner"], "and a coffee table"],
    [["were having 12 people for dinner"], "how much time do i have"], [["were having 12 people for dinner"], "how long does it cook"],
  ]) assert.equal(partyCarried(ask, earlier), null, ask);
});

test("a burned tongue is not held under running water", () => {
  for (const said of ["i burned my tongue on soup", "I burned my tongue", "burnt the roof of my mouth with pizza", "my son burned his mouth on hot chocolate"]) {
    assert.match(burnAnswer(said, "en-US") ?? "", /^1\. Sip something cold/, said); assert.doesNotMatch(burnAnswer(said, "en-US"), /cling film|20 minutes/);
  }
  assert.match(burnAnswer("I burned my hand on the stove", "en-US"), /cool running water/); assert.equal(burnAnswer("my tongue feels like its burning", "en-US"), null);
});

test("at 2 in the morning the answer is for tonight", () => {
  assert.match(carriedAnswer("what should i do", ["i cant sleep because my neighbor has a party", "its 2 am"], { tag: "en-US" }), /^For tonight.*non-emergency/s);
  assert.match(carriedAnswer("what should i do", ["my neighbor plays loud music every night"], { tag: "en-US" }), /in daylight/);
});

test("\"the text\", in the middle of a talk, needs no question back", () => {
  assert.match(askWhatAbout("can you write the text"), /Who is the text for/); assert.equal(askWhatAbout("can you write the text", true), "");
  assert.match(askWhatAbout("write a text to my landlord", true), /What should the text to your landlord say/); assert.match(askWhatAbout("write a letter", true), /Who is the letter for/);
  // Everything was told already: "my son can't read well", "write a letter to his teacher".
  const heat = ["the heat is out since friday", "my landlord doesnt answer"];
  assert.equal(askWhatAbout("write a text to my landlord", heat), ""); assert.match(askWhatAbout("write a text to my mom", heat), /say\?/); assert.match(askWhatAbout("write a text to my landlord", []), /say\?/);
  assert.equal(askWhatAbout("can you write the letter to the principal", ["my son cant read well"]), ""); assert.match(askWhatAbout("can you write the letter to the principal", []), /letter to the principal say/);
});
