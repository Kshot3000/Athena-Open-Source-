// ALLERGY-ALOUD-1: a menu for somebody with an allergy, said in half a minute instead of a hundred seconds.
import assert from "node:assert/strict";
import { test } from "node:test";
import { allergyFood, allergyMeals } from "../ui/allergy-meals.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { mayGist, mayShare } from "../ui/spoken-share.mjs";
import { shortPlan } from "../ui/spoken-short.mjs";
import { speechText } from "../ui/voice.mjs";

const aloud = asked => shortPlan(allergyMeals(asked), true).chunks.map(({ text }) => text).join(" ");
const NUTS = "what can i make for dinner for someone with a nut allergy", EGG = "my son is allergic to milk and eggs, what can i cook tonight";

test("the dishes are named, and the list of what hides where is not read out by half", () => {
  const said = aloud(NUTS); assert.ok(said.length < 560, `${said.length}`); assert.ok(speechText(allergyMeals(NUTS)).text.length > 1300);
  assert.match(said, /^Dinners with no peanut and no tree nut in them.* Tacos\. Sheet pan chicken with potatoes and carrots\. /);
  assert.match(said, /Peanut and tree nut can hide in foods where nobody expects them\. That list is on the screen: look at it before you shop, and read every label, every time\./);
  assert.doesNotMatch(said, /pesto|425/);
  assert.match(aloud("lunch ideas, my daughter is allergic to peanuts"), /A turkey sandwich or wrap\. .*Peanut can hide in foods where nobody expects it\./);
  assert.match(aloud("give me a week of dinners without nuts, my son has a nut allergy"), /Monday: Tacos\. .*Sunday: /);
});
test("what she cannot vouch for is always said", () => assert.match(aloud("breakfast ideas for someone allergic to eggs, milk and strawberries"), /About strawberries: I can only vouch for the nine foods .* for strawberries yourself\./));
test("'tell me more' begins at the first dish", () => { const answer = allergyMeals(EGG); assert.match(speechText(answer).text.slice(shortPlan(answer).more), /^Tacos, 25 minutes\./); });
test("only the menu is shortened: a single food and every warning stay whole", () => {
  assert.equal(mayShare(NUTS, allergyMeals(NUTS)), true); const pesto = allergyFood("can someone with a peanut allergy eat pesto");
  assert.ok(pesto); assert.equal(mayShare("can someone with a peanut allergy eat pesto", pesto), false);
});

// ALOUD-NO-1
test("where no checked answer fits, she says so in half a minute, and no warning is missing", () => {
  const brief = asked => { const full = parseQuickRequest(asked, new Date(2027, 0, 1, 18), "", []).answer; assert.ok(mayShare(asked, full), asked); const text = shortPlan(full).chunks.map(each => each.text).join(" "); assert.ok(text.length < 620 && text.length < speechText(full).text.length * .6, `${asked} ${text.length}`); return text; };
  const corn = brief("dinner ideas, allergic to eggs and corn");
  for (const words of ["I won't make this one up.", "ask the allergist where it hides", "dinner ideas, allergic to eggs", "Egg can hide in foods", "Read every label, every time."]) assert.ok(corn.includes(words), words);
  assert.match(brief("which restaurants are ok for a peanut allergy"), /Food from Asian, African and Mexican restaurants is a known risk\./);
  assert.match(brief("dinner ideas for a kid with food allergies"), /Tell me which food it is\./);
  assert.match(brief("can she eat rice, she is allergic to eggs"), /^I can't promise that for any food\. .*fresh fruit and vegetables, plain meat, rice and potatoes\. Whatever is mixed, breaded, baked or bought ready can\. Egg can hide/);
  const full = parseQuickRequest("dinner ideas, allergic to eggs and corn", new Date(2027, 0, 1, 18), "", []).answer; assert.match(speechText(full).text.slice(shortPlan(full).more), /^Egg hides in pasta/, "'tell me more' begins with the list");
});

// HEAVY-ALOUD-1
const said = (asked, now = new Date(2027, 0, 1, 18)) => parseQuickRequest(asked, now, "", [])?.answer ?? "", short = asked => mayGist(asked, said(asked)) ? shortPlan(said(asked))?.chunks.map(({ text }) => text).join(" ") ?? "" : "";
test("a heavy talk is said by its gist, with every number and every warning", () => {
  const gambling = short("I have a gambling problem"); assert.ok(gambling.length < speechText(said("I have a gambling problem")).text.length * .9);
  for (const words of ["Delete the apps and accounts", "Ask the bank to block gambling payments.", "1-800-697-3738", "Then 988 (call or text), right now.", "When does it get you"]) assert.ok(gambling.includes(words), words);
  for (const line of ["im pregnant and im 16", "found needles in my sons room", "my teenager hates me and locks herself in her room"]) { const full = said(line), brief = short(line); assert.ok(brief, line); for (const number of full.match(/\b(?:911|988)\b|1-\d{3}-\d{3}-\d{4}/g) ?? []) assert.ok(brief.includes(number), `${line}: ${number}`); }
});
test("first aid and what is hot or broken stay whole, and so does what sends for help at once", () => {
  for (const line of ["i cant keep water down", "the stove wont turn off", "i hit a dog", "my dad keeps falling", "i took a benadryl can i drive"]) assert.equal(short(line), "", line);
});
test("a week of dinners: seven dishes, and the shopping list is on the screen", () => {
  const week = shortPlan(said("plan dinners for the week")).chunks.map(({ text }) => text).join(" ");
  assert.match(week, /^Monday: .*Sunday: .* The shopping list for 4 people is on the screen\. .*Say no fish/); assert.doesNotMatch(week, /2 lb|onions\./); assert.ok(week.length < 650, `${week.length}`);
});
test("a list of short points is read whole, with the paragraph that helps", () => assert.equal(shortPlan(said("My dad keeps forgetting things.")), null));
