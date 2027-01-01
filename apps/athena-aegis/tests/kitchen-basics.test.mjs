import test from "node:test";
import assert from "node:assert/strict";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { kitchenBasics } from "../ui/kitchen-basics.mjs";
import { readRecipe } from "../ui/cook.mjs";

const NOW = new Date(2027, 0, 1, 18), says = (text, known = []) => parseQuickRequest(text, NOW, "", [], known)?.answer ?? "";

test("the plain dishes come with amounts that are right, and Cook can read each of them", () => {
  for (const [ask, title, serves, steps] of [["how do I make gravy", "Pan gravy", 4, 5], ["how to make a white sauce", "White sauce", 4, 5], ["pancake recipe", "", 0, 0], ["how do I make fluffy pancakes?", "Pancakes", 4, 5],
    ["how do you make french toast", "French toast", 4, 4], ["How do I make scrambled eggs", "Scrambled eggs", 2, 4], ["how do I make an omelet", "Cheese omelet", 1, 5], ["how do i make a grilled cheese sandwich", "Grilled cheese", 1, 4],
    ["how do I cook bacon", "Bacon in the pan", 2, 3], ["how do I cook bacon in the oven", "Bacon in the oven", 4, 5], ["how do I cook a steak", "Steak in the pan", 2, 5], ["how do I cook chicken breast", "Chicken breast in the pan", 2, 5],
    ["how do I make mashed potatoes", "Mashed potatoes", 4, 5], ["how do I bake a potato", "Baked potatoes", 4, 4], ["how do I make hot chocolate", "Hot chocolate", 2, 3], ["how do I make lemonade", "Lemonade", 6, 4],
    ["how do I make popcorn on the stove", "Popcorn on the stove", 3, 5], ["how do I make oatmeal", "Oatmeal", 1, 4], ["how do I make whipped cream", "Whipped cream", 6, 3], ["how do I make garlic bread", "Garlic bread", 6, 4], ["give me a recipe for brownies", "Brownies", 12, 5]]) {
    const answer = says(ask); if (!title) continue;
    assert.match(answer, new RegExp(`^## ${title}\\n`), ask);
    if (/^Bacon/.test(title)) continue; // one ingredient is no list to cook from
    const read = readRecipe(answer, ask); assert.ok(read, `${ask}: Cook reads it`);
    assert.equal(read.title, title); assert.equal(read.serves, serves, ask); assert.ok(read.steps.length >= steps, `${ask}: ${read.steps.length} steps`);
  }
  assert.match(says("how do I make gravy"), /2 tablespoons flour\n- 1 cup broth/);
  assert.match(says("how do I cook chicken breast"), /165 °F/);
});
test("anything more than the plain dish stays with her model, and so does an allergy", () => {
  for (const ask of ["how do I make gravy without flour", "how do I make pancakes for 12 people", "let's make pancakes on sunday", "how do I make vegan brownies", "I made brownies today", "how long do I bake a potato", "how do I make money", "remind me to make gravy", "what goes with mashed potatoes", "how do I make grilled cheese in the air fryer"]) assert.equal(kitchenBasics(ask), "", ask);
  assert.doesNotMatch(says("how do I make pancakes", [{ text: "my son is allergic to eggs", from: "chat" }]), /^## Pancakes/);
});
test("what is missing for the dish gets what takes its place", () => {
  const after = (said, dish, known = []) => parseQuickRequest(said, NOW, "", [dish], known)?.answer ?? "";
  for (const said of ["I don't have any milk", "no milk", "I'm out of milk what can I use"]) assert.match(after(said, "how do I make pancakes"), /1 cup of milk\*\*, take:[\s\S]*Everything else stays/, said);
  assert.match(after("can I make them without butter", "how do I make brownies"), /1 cup of butter/);
  for (const [said, dish] of [["no eggs", "how do I make an omelet"], ["no milk", "I had a fight with my mom"], ["no thanks", "how do I make pancakes"], ["I don't have any money", "how do I make pancakes"]]) assert.doesNotMatch(after(said, dish), /take:/, said);
  assert.doesNotMatch(after("no eggs", "how do I make pancakes", [{ text: "my son is allergic to eggs", from: "chat" }]), /No problem/);
});
