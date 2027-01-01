// KITCHEN-REAL-1: short questions beside the stove.
import { test } from "node:test";
import assert from "node:assert/strict";
import { recipeAmong } from "../ui/cook.mjs";
import { foodKeeps } from "../ui/food-keeps.mjs";
import { kitchenReal } from "../ui/kitchen-real.mjs";
import { partySum } from "../ui/party-sums.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const ask = words => parseQuickRequest(words, new Date(2027, 0, 5, 10, 5), "", [])?.answer, RECIPE = "# Pancakes\n\nServes 4\n\n## Ingredients\n- 2 cups flour\n- 2 tablespoons sugar\n- 1 tablespoon baking powder\n- 2 eggs\n- 1 1/2 cups milk\n\n## Instructions\n1. Whisk the dry things.\n2. Beat the eggs with the milk.\n3. Pour it together. Let it rest for 10 minutes.\n4. Cook for 2 minutes on each side.";
/** One talk: each line is answered with what stands before it, "-" is her model's turn. */
function talk(rows, recipe = null) {
  let asked = "", answer = ""; for (const [said, want] of rows) { const got = kitchenReal(said, { asked, answer, recipe, ask }), told = got?.answer ?? (got ? ask(got.ask) : null) ?? ask(said) ?? "-"; assert.match(told, want, said); asked = said; answer = told; }
}

test("steak, then the other meat", () => {
  talk([["what temp should steak be for medium rare", /^A medium rare steak is about \*\*130°F \(54°C\)[\s\S]*145°F/], ["and well done", /^A well done steak is about \*\*160°F/], ["and pork chops", /Pork chops.*145°F/], ["what about chicken thighs", /^Chicken should reach \*\*165°F/]]);
  for (const said of ["rare earth metals", "a rare bird", "well done", "medium", "what temp for a medium rare burger"]) assert.equal(kitchenReal(said), null, said);
});

test("potatoes, pasta and rice, and the sentence after", () => {
  talk([["how long to bake a potato", /400°F.*an hour/], ["in the microwave", /5 minutes.*turn it over/]]); talk([["how long do i cook spaghetti", /package says it best[\s\S]*8 to 12 minutes/]]);
  talk([["how much rice for 4 people", /about \*\*1 cup\*\* of dry rice/], ["how much water", /^\*\*2 cups of water\*\* for 1 cup/], ["brown rice", /^\*\*2 1\/4 cups of water[\s\S]*40 to 45/], ["and how much water for 3 cups", /^\*\*6 3\/4 cups of water\*\* for 3 cups of dry brown rice/]]);
  talk([["how much rice do i need for 6 people", /1½ cups/], ["how much water does that need", /^\*\*3 cups of water\*\* for 1 1\/2 cups/]]);
  for (const said of ["how long is left on the rice timer", "how much water", "my phone fell in water, does rice help", "how much water should i drink", "how do i plant a potato", "how long do pasta leftovers keep", "in the microwave"]) assert.equal(kitchenReal(said), null, said);
});

test("the heat after the minutes, and gas marks", () => {
  talk([["how long do i cook a 5 lb chicken", /2 to 2¼ hours/], ["at what temperature", /oven at \*\*350°F \(177°C\)\*\*\. Done is 165°F/], ["in gas mark", /mark \*\*4\*\*/]]);
  for (const [said, want] of [["what is gas mark 6", /400°F.*200°C/], ["180 c to gas mark", /\*\*4\*\*/], ["what gas mark is 425", /\*\*7\*\*/]]) talk([[said, want]]);
  talk([["how do i know when salmon is done", /145°F.*flakes/]]); for (const said of ["what temperature", "how hot", "in gas"]) assert.equal(kitchenReal(said), null, said);
});

test("from the fridge to the freezer", () => {
  talk([["how long is chicken good in the fridge", /raw chicken keeps 1 to 2 days/], ["what about ground beef", /ground meat keeps 1 to 2 days/], ["can i freeze it", /3 to 4 months/], ["and shrimp", /6 to 18 months/]]);
  assert.match(foodKeeps("can i freeze chicken"), /whole one is at its best for a year and pieces for 9 months/); assert.match(foodKeeps("can i freeze cooked chicken"), /2 to 6 months/); assert.match(foodKeeps("can you freeze pork chops"), /4 to 12 months/);
});

test("the recipe in this chat: what is missing, grams, its steps and its time", () => {
  const recipe = recipeAmong([{ role: "user", content: "a recipe for pancakes" }, { role: "assistant", content: RECIPE }]); assert.equal(recipe.steps.length, 4);
  talk([["i only have 1 egg", /takes 2 eggs\. With 1 you can make half of it:[\s\S]*- 1 cup flour[\s\S]*- 3\/4 cup milk[\s\S]*applesauce/], ["we only have 1 cup of flour", /make half of it/], ["i only have 3 eggs", /That is enough/], ["i dont have baking powder", /cream of tartar/],
    ["in grams please", /- 240 g flour\n- 25 g sugar[\s\S]*ml milk/], ["how long does it take", /\*\*12 minutes\*\*[\s\S]*Step 3: 10 minutes/], ["whats step 2", /^Step 2 of 4: Beat the eggs/], ["and then", /^Step 3 of 4/], ["whats next", /^Step 4 of 4/], ["next", /last step/]], recipe);
  talk([["i dont have buttermilk", /lemon juice or vinegar/]]);
  for (const said of ["i only have 1 egg", "whats next", "how long does it take", "in grams please", "i dont have time", "i only have one life", "next"]) assert.equal(kitchenReal(said, { ask }), null, said);
  for (const said of ["i only have one question", "i dont have a clue", "make it without eggs"]) assert.equal(kitchenReal(said, { recipe, ask }), null, said);
});

test("one pound is a pound", () => { assert.match(partySum("how much chicken for 2 people"), /\*\*1 pound\*\* of/); assert.match(partySum("how much rice for 4 people"), /\*\*1 cup\*\* of/); assert.match(partySum("how much rice for 8 people"), /\*\*2 cups\*\*/); });
