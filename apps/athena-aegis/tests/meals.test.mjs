import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dinnerAnswer, foodNoted } from "../ui/dinner-talk.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const over = (...lines) => lines.map((line, i) => dinnerAnswer(line, lines.slice(0, i)));
const names = answer => [...answer.matchAll(/\*\*(.+?)\*\*, \d+ minutes/g)].map(one => one[1]);

// MEALS-1
test("three ideas at once for dinner, dessert, breakfast and a snack, each from its own table", () => {
  const sweet = /cake|apple|brownie|berries|strawberr|banana|cookies|pudding|sundae/i, early = /egg|oatmeal|pancake|toast|yogurt|burrito|smoothie/i;
  for (const ask of ["what should we have for dessert", "dessert ideas", "I want something sweet", "what's an easy dessert", "I'm craving something sweet", "what can I make for dessert tonight"]) { const all = names(dinnerAnswer(ask)); assert.equal(all.length, 3, ask); assert.ok(all.every(one => sweet.test(one)), ask); }
  for (const ask of ["what should I have for breakfast", "breakfast ideas", "quick breakfast ideas"]) { const all = names(dinnerAnswer(ask)); assert.equal(all.length, 3, ask); assert.ok(all.every(one => early.test(one)), ask); }
  for (const ask of ["what should I have for a snack", "I need a healthy snack", "I want something to snack on"]) assert.equal(names(dinnerAnswer(ask)).length, 3, ask);
  for (const ask of ["what should I cook for dinner", "what's for dinner?", "what should I cook tonight", "I don't know what to cook for dinner", "lunch ideas"]) assert.equal(names(dinnerAnswer(ask)).length, 3, ask);
  assert.ok(names(dinnerAnswer("what can I make for dessert with apples")).every(one => /apple/i.test(one)));
});

test("and the talk goes on from there", () => {
  const [three, second] = over("dessert ideas", "the second one"); assert.match(second, new RegExp(`^\\*\\*${names(three)[1]}\\*\\*, \\d+ minutes\\. \\w`));
  const [all, , picked] = over("what should I cook tonight", "I have chicken and rice", "let's do the chicken fried rice"); assert.equal(names(all).length, 3); assert.match(picked, /^\*\*Chicken fried rice\*\*/);
  const [first, others] = over("dessert ideas", "something else"); assert.ok(names(others).length && names(others).every(one => !names(first).includes(one)));
  assert.match(over("dessert ideas", "I have apples", "the last one")[2], /^\*\*.*apple/i);
  assert.match(over("what's for dinner", "tacos sound good")[1], /^\*\*Tacos\*\*, 25 minutes/);
  assert.match(over("dessert ideas", "I have apples", "the apple crisp", "can I make it without an oven")[3], /^Not that one, it needs the oven\. This works without: \*\*Warm cinnamon apples/);
  assert.equal(over("dessert ideas", "I have apples", "the apple crisp", "can I make it without eggs")[3], "Yes, it needs no eggs."); assert.equal(over("dessert ideas", "can I make it without an oven")[1], "");
  assert.doesNotMatch(over("dessert ideas", "no oven")[1], /350 °F|375 °F/); assert.doesNotMatch(over("breakfast ideas", "I hate eggs")[1].replace("No eggs:", ""), /egg/i); assert.doesNotMatch(over("dessert ideas", "no nuts")[1] ?? "", /peanut/i);
});

test("who is ill, keeps a diet or has guests gets no list from a table", () => {
  assert.equal(over("I have the flu", "what should I have for breakfast")[1], ""); assert.equal(over("my wife is vegetarian", "what should I cook for dinner")[1], "");
  for (const ask of ["dessert ideas for christmas", "what should I make", "what should I cook for my parents", "vegan dessert ideas", "what can we do tonight", "what should I have", "I have a snack", "what did I have for breakfast", "how do I make brownies", "the second one"]) assert.equal(dinnerAnswer(ask), "", ask);
  assert.equal(over("dessert ideas", "my mom is sick", "the first one")[2], "");
  assert.ok(foodNoted(["My wife hates mushrooms"])); assert.ok(foodNoted(["I'm trying to eat less sugar"])); assert.ok(!foodNoted(["My wife's birthday is May 3", "I work nights"]));
  assert.equal(parseQuickRequest("dessert ideas", new Date()).meal, true);
  assert.match(readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"), /own\?\.meal && answers\.here\.foodNoted\(/);
});

test("the meat for five belongs to the dish they chose", () => {
  const ask = (...lines) => parseQuickRequest(lines.at(-1), new Date(), lines.at(-2) ?? "", lines.slice(0, -1))?.answer ?? "";
  assert.match(ask("what's for dinner", "tacos sound good", "how much meat for 5 people"), /1½ to 2 pounds\*\* of ground meat/);
  assert.match(ask("how much meat for 5 people"), /\*\*3 pounds\*\* of meat/);
});
