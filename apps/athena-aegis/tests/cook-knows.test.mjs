// KITCHEN-KNOWS-1: what the recipe itself answers, and the orders that came with it.
import test from "node:test";
import assert from "node:assert/strict";
import { cookWords, fromRecipe, readRecipe, resized, timesIn } from "../ui/cook.mjs";
import { asksForSize } from "../ui/recipe-scale.mjs";
import { kitchenLine } from "../ui/cook-view.mjs";

const PANCAKES = readRecipe(`## Fluffy pancakes

Serves 4

**Ingredients**
- 2 cups all-purpose flour
- 2 tbsp sugar
- 1 tbsp baking powder
- 1/2 tsp salt
- 1 3/4 cups milk
- 2 large eggs
- 4 tbsp butter, melted

**Instructions**
1. Whisk the flour, sugar, baking powder and salt in a large bowl.
2. Beat the milk, eggs and butter in a second bowl until smooth.
3. Pour the wet mix into the dry mix, stir until just combined, and let the batter rest for 10 minutes.
4. Heat a pan over medium heat and brush it with a little butter.
5. Pour in 1/4 cup of batter for each pancake and cook for 2 to 3 minutes, until bubbles appear.
6. Flip and cook the other side for 1 minute, until golden.`, "pancakes");
const CHICKEN = readRecipe(`## Roast chicken thighs

Serves 2

**Ingredients**
- 4 chicken thighs
- 1 tbsp olive oil
- 1 tsp salt
- 2 cloves garlic

**Instructions**
1. Heat the oven to 425°F (220°C).
2. Rub the chicken thighs with the olive oil, salt and garlic.
3. Sear the chicken in a pan over medium-high heat for 3 minutes on each side.
4. Roast for 25 to 30 minutes, until a thermometer reads 165°F in the middle.
5. Let the chicken rest for 5 minutes, then serve.`, "roast chicken");
const answers = (recipe, at, pairs) => { for (const [asked, want] of pairs) assert.equal(fromRecipe(asked, recipe, at), want, `${asked} (at ${at})`); };

test("how long comes from the step, in its own words", () => {
  answers(PANCAKES, 3, [["how long does the batter rest?", "10 minutes."], ["How long should it rest", "10 minutes."], ["how long", "10 minutes."], ["for how long?", "10 minutes."], ["how many minutes", "10 minutes."], ["ok how long does it need", "10 minutes."]]);
  // A step that is not the one in front of them is named.
  answers(PANCAKES, 3, [["how long do I cook them", "Step 5: 2 to 3 minutes. Step 6: 1 minute."], ["how long do the pancakes cook", "Step 5: 2 to 3 minutes."], ["how long for the other side", "Step 6: 1 minute."]]);
  answers(PANCAKES, 5, [["how long do I cook them", "2 to 3 minutes."], ["how long", "2 to 3 minutes."], ["how long do I cook the other side", "Step 6: 1 minute."]]);
  answers(PANCAKES, 0, [["how long does the batter rest", "Step 3: 10 minutes."]]);
  answers(CHICKEN, 3, [["how long on each side", "3 minutes."], ["how long do I roast it", "Step 4: 25 to 30 minutes."], ["how long does the chicken rest", "Step 5: 5 minutes."]]);
});

test("what the recipe does not say for sure is left to her", () => {
  // The whole dish, a step with no time, a verb no step with a time uses, and each side when two steps cook one side each.
  answers(PANCAKES, 3, [["how long does it take", ""], ["how long does the whole thing take", ""], ["how long in total", ""], ["how long do I whisk", ""], ["how long on each side", ""], ["how long do I bake it", ""], ["how long do I fry them", ""]]);
  answers(PANCAKES, 1, [["how long", ""], ["how many minutes", ""]]); answers(PANCAKES, 7, [["how long", ""]]);
  // Whether the meat is done is the chart's, never the oven's number.
  answers(CHICKEN, 4, [["what temperature should the chicken be", ""], ["how hot is it inside when done", ""]]);
  for (const talk of ["can I use oil instead", "I don't have butter", "why is it lumpy", "how many pancakes does this make", "how long do pancakes keep in the fridge until we eat everything", "what's next", "how much flour", ""]) assert.equal(fromRecipe(talk, PANCAKES, 3), "", talk);
  assert.equal(fromRecipe("how long", null, 1), ""); assert.equal(fromRecipe("how long", { steps: [] }, 1), "");
});

test("the heat is the one the recipe names, and never the warmth inside the meat", () => {
  answers(PANCAKES, 3, [["how hot should the pan be", "Step 4: medium heat."], ["what temperature?", "Step 4: medium heat."], ["what heat", "Step 4: medium heat."]]);
  answers(PANCAKES, 4, [["how hot", "Medium heat."]]); answers(PANCAKES, 5, [["what heat was it", "Step 4: medium heat."], ["how high do I set the stove", "Step 4: medium heat."]]);
  answers(CHICKEN, 4, [["what temperature", "Step 1: 425°F (220°C)."], ["how hot is the oven", "Step 1: 425°F (220°C)."], ["what do I set the oven to", "Step 1: 425°F (220°C)."], ["how hot should the pan be", "Step 3: medium-high heat."]]);
  answers(CHICKEN, 1, [["what temperature", "425°F (220°C)."]]);
  // No oven in the pancakes: nothing is made up for one.
  answers(PANCAKES, 3, [["what temperature is the oven", ""], ["how hot is the oven", ""]]);
});

test("how far along, what goes in now, and for how many", () => {
  answers(PANCAKES, 0, [["how many steps", "This recipe has 6 steps."], ["how many steps are left", "This recipe has 6 steps."]]);
  answers(PANCAKES, 3, [["how many steps are left?", "3 more steps after this one."], ["how many more steps", "3 more steps after this one."], ["am I almost done", "3 more steps after this one."], ["how much is left", "3 more steps after this one."], ["how many steps are there", "This recipe has 6 steps."]]);
  answers(PANCAKES, 5, [["is this the last step", "One more step after this one."]]); answers(PANCAKES, 6, [["how many steps are left", "This is the last step."]]); answers(PANCAKES, 7, [["are we almost done", "Every step is done."]]);
  answers(PANCAKES, 1, [["what do I need for this step", "2 cups all-purpose flour, 2 tbsp sugar, 1 tbsp baking powder and 1/2 tsp salt."], ["what goes in now", "2 cups all-purpose flour, 2 tbsp sugar, 1 tbsp baking powder and 1/2 tsp salt."]]);
  answers(PANCAKES, 2, [["which ingredients now", "1 3/4 cups milk, 2 large eggs and 4 tbsp butter, melted."], ["what do I add now", "1 3/4 cups milk, 2 large eggs and 4 tbsp butter, melted."]]);
  // A step that names nothing from the list: she is asked.
  answers(PANCAKES, 4, [["what goes in now", ""]]);
  answers(PANCAKES, 3, [["how many does it serve", "These amounts are for 4 people."], ["how many people is this for", "These amounts are for 4 people."], ["how many servings", "These amounts are for 4 people."]]);
  assert.equal(fromRecipe("how many does it serve", { ...PANCAKES, serves: 1 }, 2), "These amounts are for 1 person."); assert.equal(fromRecipe("how many does it serve", { ...PANCAKES, serves: null }, 2), "");
});

test("one minute stays one minute", () => {
  assert.deepEqual(timesIn("Flip and cook the other side for 1 minute."), [{ label: "1 minute", ms: 60_000 }]);
  assert.equal(timesIn("Den Teig 20 Minuten ruhen lassen.")[0].ms, 1_200_000); assert.equal(timesIn("1 Minute ziehen lassen.")[0].ms, 60_000);
});

test("orders that came with it", () => {
  const does = (words, want) => { for (const said of words) assert.deepEqual(cookWords(said), want, said); };
  does(["skip", "skip this step", "skip it", "skip ahead", "ok skip that one"], { do: "next" });
  does(["pause", "stop", "Stop."], { do: "wait" });
  does(["be quiet", "quiet", "stop reading", "stop reading to me", "stop talking", "don't read it aloud", "shh", "mute", "voice off", "turn off the voice"], { do: "voice", on: false });
  does(["read to me", "read the steps aloud", "read along", "start reading", "voice on", "turn your voice on"], { do: "voice", on: true });
  does(["where am I", "what step am I on?", "which step is this", "where were we"], { do: "where" });
  // One reading is not reading along.
  does(["read it out loud", "read the step", "read that again"], { do: "again", aloud: true });
  // A sum is no question about what the recipe needs.
  for (const sum of ["how many grams is 2 cups of flour", "how many tablespoons in a cup", "how many grams of flour in a cup", "how many ounces are a pound", "how much is 3 times 4"]) assert.equal(cookWords(sum), null, sum);
  does(["how much flour", "how much flour do I need"], { do: "amount", what: "flour" }); assert.equal(cookWords("how much flour is in it").do, "amount");
  // Talk in the kitchen is still no order.
  for (const talk of ["stop it you two", "be quiet you two", "quiet down kids", "read me a story", "skip the salt", "where is the salt", "pause the movie"]) assert.equal(cookWords(talk), null, talk);
});

test("an exact answer of the chat on the line under the step", () => {
  assert.equal(kitchenLine({ answer: "1 cup is 16 tablespoons." }), "1 cup is 16 tablespoons."); assert.equal(kitchenLine({ answer: "Half of 3/4 cup is **3/8 cup**, which is 6 tablespoons." }), "Half of 3/4 cup is 3/8 cup, which is 6 tablespoons.");
  // A whole list is hers to answer with the recipe in front of her. First aid is shown in full, in its lines.
  assert.equal(kitchenLine({ answer: "For **1 cup of butter** in baking, take:\n- 7/8 cup of oil\n- Or 1 cup of margarine" }), "");
  assert.equal(kitchenLine({ answer: "1. Hold it under cool running water for 20 minutes.\n2. Take off rings.", urgent: true }), "1. Hold it under cool running water for 20 minutes.\n2. Take off rings.");
  assert.equal(kitchenLine({ answer: "x".repeat(400) }), ""); assert.equal(kitchenLine(null), ""); assert.equal(kitchenLine(undefined), ""); assert.equal(kitchenLine({ answer: "" }), "");
});

// KITCHEN-SIZE-1
test("for more or fewer people, in the words of a kitchen", () => {
  const asks = (words, want) => { for (const said of words) assert.deepEqual(asksForSize(said), want, said); };
  asks(["double it", "Double the recipe.", "double everything", "double the amounts", "twice as much", "two batches", "make a double batch", "let's double it", "can you double it please"], { by: [2, 1], words: "twice" });
  asks(["halve it", "half the recipe", "cut it in half", "half a batch", "half as much"], { by: [1, 2], words: "half" }); asks(["triple it", "three times the amount"], { by: [3, 1], words: "three times" });
  asks(["make it for 8", "for 8 people", "for 8 instead", "I need it for 8", "I want to make this for eight people", "there are 8 of us", "actually we're eight", "we need to feed 8", "scale it to 8"], { people: 8 }); asks(["just for me", "it's just me"], { people: 1 }); asks(["just for two", "for the two of us", "make it for 2 again"], { people: 2 });
  asks(["original amounts", "back to the original recipe"], { first: true });
  asks(["das Doppelte", "el doble", "le double", "il doppio", "o dobro"], { by: [2, 1], words: "twice" }); asks(["für 8 Personen", "para 8 personas", "pour 8 personnes", "per 8 persone", "para 8 pessoas"], { people: 8 });
  // A time, a bare number, one ingredient, or a question about it is no change of the recipe.
  for (const talk of ["for 10 minutes", "for 10", "for two minutes", "double the butter", "half the butter", "we have 2 eggs", "there are 3 eggs", "what if I double it", "how much for 8 people", "make it bigger", "for me", "for the kids", "next", "", null]) assert.equal(asksForSize(talk), null, String(talk));
});

test("the amounts of the open recipe change, and come back exactly", () => {
  const twice = resized(PANCAKES, asksForSize("double it")); assert.equal(twice.words, "Now for 8 people. Use a bigger pan or two, and expect it to take longer.");
  assert.deepEqual(twice.recipe.needs, ["4 cups all-purpose flour", "4 tbsp sugar", "2 tbsp baking powder", "1 tsp salt", "3 1/2 cups milk", "4 large eggs", "8 tbsp butter, melted"]);
  assert.equal(twice.recipe.serves, 8); assert.equal(twice.recipe.from, 4); assert.deepEqual(twice.recipe.steps[1].uses, ["3 1/2 cups milk", "4 large eggs", "8 tbsp butter, melted"]);
  // The kitchen goes on where it was: the same dish and the same steps.
  assert.equal(twice.recipe.title, PANCAKES.title); assert.deepEqual(twice.recipe.steps.map(step => step.text), PANCAKES.steps.map(step => step.text));
  const four = resized(twice.recipe, asksForSize("make it for 2 people")), one = resized(four.recipe, asksForSize("halve it")), back = resized(one.recipe, asksForSize("make it for 4 again"));
  assert.equal(four.recipe.needs[5], "1 large egg"); assert.equal(one.recipe.serves, 1); assert.match(one.words, /^Now for 1 person\. One egg is a little much/);
  assert.deepEqual(back.recipe.needs, PANCAKES.needs); assert.equal(back.recipe.serves, 4); assert.equal(back.words, "Now for 4 people."); assert.equal(resized(back.recipe, { people: 4 }).words, "These amounts are for 4 people."); assert.equal(resized(back.recipe, { people: 4 }).recipe, back.recipe);
  assert.deepEqual(resized(one.recipe, { first: true }).recipe.needs, PANCAKES.needs);
  // Nobody knows for how many it is: it can be doubled, but not made for 8.
  const unsure = { ...PANCAKES, serves: null }; assert.equal(resized(unsure, { people: 8 }).recipe, unsure); assert.match(resized(unsure, { people: 8 }).words, /^This recipe does not say how many/);
  assert.equal(resized(unsure, { by: [2, 1], words: "twice" }).words, "Twice the amounts. Use a bigger pan or two, and expect it to take longer."); assert.equal(resized(unsure, { by: [2, 1], words: "twice" }).recipe.needs[0], "4 cups all-purpose flour");
  assert.equal(resized(PANCAKES, { people: 60 }).recipe.serves, 60); assert.equal(resized({ ...PANCAKES, needs: ["salt", "pepper"], steps: PANCAKES.steps }, { by: [2, 1], words: "twice" }), null, "nothing to multiply: she is asked");
});

test("a step that names an amount says that it is the old one", () => {
  const soup = readRecipe("## Tomato soup\n\nServes 2\n\n**Ingredients**\n- 2 cups tomatoes\n- 1 onion\n- 1 cup cream\n- 1 tsp salt\n\n**Instructions**\n1. Fry the onion in a pot for 5 minutes.\n2. Add 2 cups of tomatoes and simmer for 20 minutes.\n3. Stir in the cream and salt, then serve.", "tomato soup");
  assert.ok(soup.steps.every(step => !("dated" in step))); assert.deepEqual(soup.steps[1].uses, ["2 cups tomatoes"]);
  const four = resized(soup, { people: 4 }).recipe; assert.deepEqual(four.steps.map(step => !!step.dated), [false, true, false]); assert.deepEqual(four.steps[1].uses, ["4 cups tomatoes"]);
  assert.ok(resized(four, { people: 2 }).recipe.steps.every(step => !step.dated), "back at the amounts it names");
});
