import assert from "node:assert/strict";
import test from "node:test";
import { allergies, allergyFood, allergyMeals } from "../ui/allergy-meals.mjs";
import { mealsWithoutEggs } from "../ui/without-eggs.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { asTyped } from "../ui/typing.mjs";

const now = new Date(2026, 11, 23, 10), quick = text => parseQuickRequest(asTyped(text), now), said = text => quick(text)?.answer ?? "";
const dishes = answer => answer.slice(answer.indexOf("\n\n- "), answer.indexOf("**Where it hides"));
const SAID = { egg: "eggs", peanut: "peanuts", treenut: "tree nuts", milk: "milk", wheat: "wheat", soy: "soy", fish: "fish", shellfish: "shellfish", sesame: "sesame" };
// What may stand in no dish offered to somebody with that allergy.
const NEVER = {
  egg: /egg|omelet|mayo|pasta|noodle|spaghetti|meatball|meatloaf|breaded|nugget|sandwich|toast|pancake|waffle|substitute/i, peanut: /peanut|pesto|granola|satay|\bnuts?\b/i, treenut: /\bnuts?\b|pesto|almond|walnut|pecan|cashew|granola/i,
  milk: /cheese|butter|yogurt|milk|cream|quesadilla|sandwich|toast/i, wheat: /flour|bread|toast|pasta|noodle|spaghetti|sandwich|wrap|pita|soy sauce|oat|quesadilla|couscous|breaded/i, soy: /soy|tofu|edamame|miso|sandwich|toast/i,
  fish: /salmon|tuna|\bfish|anchov|worcestershire|caesar/i, shellfish: /shrimp|crab|lobster|clam|mussel/i, sesame: /hummus|sesame|tahini|sandwich|toast|pita|bagel|\bbuns?\b/i,
};

// Round 6 on a real PC: asked five times, the model offered pesto once and breaded nuggets twice.
test("Dinner for a child allergic to eggs and peanuts is the same every time, with neither in it", () => {
  const first = said("dinner ideas for tonight, my son Max is allergic to eggs and peanuts");
  for (const text of ["dinner ideas for tonight, my son Max is allergic to eggs and peanuts", "dinner ideas, my son is allergic to eggs and peanuts", "what can I make for dinner, my daughter has an egg and peanut allergy", "supper ideas, she cant have eggs or peanuts",
    "my son is allergic to peanuts and eggs what should i cook for dinner tonight"]) {
    const answer = said(text);
    assert.equal(answer.replace("no peanut and no egg", "no egg and no peanut"), first, text);
    assert.match(answer, /^\*\*Dinners with no egg and no peanut in them\*\*, made at home from plain things:\n\n- \*\*Tacos\*\*[^]*\*\*Egg\*\* hides in pasta and noodles, meatballs and meatloaf, anything breaded, mayonnaise[^]*\*\*Peanut\*\* hides in pesto, chili[^]*Ask the allergist whether tree nuts must be avoided too\.[^]*\*\*Read every label, every time\*\*[^]*“may contain” is up to the maker, so a label without one promises nothing/, text);
    assert.equal(dishes(answer).match(/^- /gm).length, 6, text);
    assert.doesNotMatch(dishes(answer), NEVER.egg, text); assert.doesNotMatch(dishes(answer), NEVER.peanut, text);
    assert.equal(quick(text).urgent, undefined, text);
  }
});

test("For every mix of the nine allergies, no dish that is offered carries one of them", () => {
  const kinds = Object.keys(SAID);
  for (let mix = 1; mix < 2 ** kinds.length; mix += 1) {
    const named = kinds.filter((_, i) => mix & 2 ** i), list = named.map(kind => SAID[kind]), words = list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list.at(-1)}` : list[0];
    for (const [meal, least] of [["dinner", 6], ["lunch", 5], ["breakfast", 4]]) {
      const text = `${meal} ideas, my daughter is allergic to ${words}`, answer = allergyMeals(text);
      assert.ok(answer, text);
      assert.ok(dishes(answer).match(/^- /gm).length >= least, text);
      for (const kind of named) { assert.doesNotMatch(dishes(answer), NEVER[kind], `${text}: ${kind}`); assert.match(answer, new RegExp(`\\*\\*${kind === "treenut" ? "Tree nut" : kind[0].toUpperCase() + kind.slice(1)}\\*\\* hides in `), text); }
      // It names what is in a dish and where the allergen hides. It never calls anything safe.
      assert.doesNotMatch(answer, /\bsafe\b|guarantee|allergen-free|allergy-friendly/i, text);
    }
    const week = allergyMeals(`plan a week of dinners, we have allergies to ${words}`);
    assert.match(week, /^\*\*A week of dinners with no [^]*- \*\*Monday: [^]*- \*\*Sunday: /, words);
    assert.equal(dishes(week).match(/^- /gm).length, 7, words);
    for (const kind of named) assert.doesNotMatch(dishes(week), NEVER[kind], `week: ${words}: ${kind}`);
  }
});

test("How people say it: a list, an allergy named after the food, can't have, nut free", () => {
  for (const [text, kinds] of [["my son is allergic to eggs, peanuts, and dairy", "egg peanut milk"], ["she has a tree nut and sesame allergy", "treenut sesame"], ["a kid with egg and nut allergies", "egg peanut treenut"], ["allergic to all nuts", "peanut treenut"],
    ["he has food allergies: eggs and milk", "egg milk"], ["allergic to eggs and also to milk", "egg milk"], ["she cant have eggs or peanuts", "egg peanut"], ["he isnt allowed to have milk", "milk"], ["nut free lunch ideas for school", "peanut treenut"],
    ["my wife is allergic to seafood", "fish shellfish"], ["egg-allergic son", "egg"], ["allergic to eggs and needs something fast", "egg"], ["allergic to eggs and i am tired", "egg"], ["a severe peanut allergy", "peanut"]]) {
    const found = allergies(text.toLowerCase().replace(/['’]/g, ""));
    assert.deepEqual([found.kinds.join(" "), found.unknown], [kinds, false], text);
  }
  // Anything else named beside them is known as "other", by its name.
  for (const text of ["allergic to eggs and strawberries", "allergic to peanuts and corn", "a strawberry allergy", "peanut allergy and corn allergy", "allergic to tomatoes", "she doesnt eat eggs or vegetables"]) assert.equal(allergies(text).unknown, true, text);
  // Round 7: after a comma the list goes on. "Eggs, strawberries and kiwi" was read as eggs alone, and got yogurt with berries.
  for (const [text, kinds, others] of [["allergic to eggs and strawberries", "egg", "strawberries"], ["allergic to eggs, strawberries and kiwi", "egg", "strawberries|kiwi"], ["allergic to strawberries and peanuts", "peanut", "strawberries"],
    ["allergic to kiwi fruit and eggs", "egg", "kiwi fruit"], ["peanut allergy and corn allergy", "peanut", "corn"], ["allergic to eggs, corn, and milk", "egg milk", "corn"], ["a strawberry allergy", "", "strawberry"]]) {
    const found = allergies(text);
    assert.deepEqual([found.kinds.join(" "), found.unknown, found.others.join("|")], [kinds, true, others], text);
  }
  for (const text of ["allergic to eggs, what can i make", "allergic to eggs, dinner ideas", "my son is allergic to eggs, milk, and peanuts", "allergic to eggs and tree nuts, and he hates fish", "allergic to eggs. dinner ideas for tonight"]) assert.deepEqual([allergies(text).unknown, allergies(text).others], [false, []], text);
  assert.deepEqual(allergies("we dont have any eggs").kinds, []);
  assert.match(said("lunch ideas for a kid with a peanut allergy"), /^\*\*Lunches with no peanut in them\*\*[^]*A turkey sandwich or wrap/);
  assert.doesNotMatch(dishes(said("lunch ideas, my son is allergic to milk")), /sandwich|cheese/);
  assert.match(said("breakfast ideas, she is allergic to milk, eggs and wheat"), /^\*\*Breakfasts with no egg, no milk and no wheat in them\*\*[^]*A smoothie[^]*Bacon with fried potatoes/);
  assert.match(said("dairy free dinner ideas"), /^\*\*Dinners with no milk in them\*\*/);
});

test("A week of dinners for an allergy is seven dishes without it", () => {
  // Asked of the model four times, a week for an egg allergy had turkey meatballs, lasagna and homemade pasta in it.
  for (const text of ["plan a week of dinners, my son is allergic to eggs", "week of dinners for a kid with an egg allergy", "meal plan for the week, dinners, my daughter is allergic to eggs and milk"]) {
    const answer = said(text);
    assert.match(answer, /^\*\*A week of dinners with no egg(?: and no milk)? in them\*\*[^]*- \*\*Monday: Tacos\*\*[^]*- \*\*Sunday: [^]*\*\*Egg\*\* hides in/, text);
    assert.doesNotMatch(dishes(answer), NEVER.egg, text);
  }
});

test("Other allergies, other diets, a party, a restaurant and a child who already ate it are not a list of meals", () => {
  for (const text of ["dinner ideas, allergic to eggs and corn", "dinner ideas, allergic to eggs and beef", "dinner ideas, allergic to eggs and really loves fish", "breakfast ideas, my son is allergic to eggs and strawberries", "dinner ideas, my son has a strawberry allergy", "gluten free dinner ideas", "dinner ideas for someone allergic to dairy and gluten", "vegan dinner ideas, allergic to peanuts",
    "dinner ideas, we dont have any eggs", "im out of milk, dinner ideas", "restaurants for dinner, my son is allergic to peanuts", "what should we order for dinner, she is allergic to milk", "dinner ideas for a birthday party, my son is allergic to peanuts",
    "my dog is allergic to fish, dinner ideas", "dinner ideas for my 9 month old baby, allergic to milk", "my son ate dinner at a friends and hes allergic to peanuts, ideas", "his lips are swollen after dinner, he is allergic to peanuts, what can i do",
    "dinner ideas for tonight", "my son is allergic to peanuts", "peanut free snack ideas", "egg free meatloaf recipe for dinner", "lactose intolerant dinner ideas", "write a poem about dinner with a peanut allergy", "week of lunches for a peanut allergy"]) {
    assert.equal(allergyMeals(text), null, text); assert.equal(allergyFood(text), null, text);
  }
  assert.equal(mealsWithoutEggs("dinner ideas, allergic to eggs and strawberries"), null);
  assert.equal(mealsWithoutEggs("dinner ideas, allergic to eggs, strawberries and kiwi"), null);
  // Somebody who ate it gets the emergency answer.
  assert.equal(quick("my son ate pasta and hes allergic to eggs").urgent, true);
});

// Round 6 on a real PC: "Pasta is safe for your son if the sauce and toppings are free of eggs."
test("Asked whether a food is all right with an allergy, she says what is in it and never yes", () => {
  for (const [text, shape] of [
    ["is pasta ok for dinner, my son is allergic to eggs", /^\*\*Not without reading the label\.\*\*\n\n- \*\*Egg:\*\* Many pastas and noodles are made with egg\. Egg noodles are, and fresh pasta usually is\. Dried pasta is often only wheat and water, but the box decides\.\n\n\*\*Read every label, every time\.\*\*/],
    ["can he eat spaghetti, hes allergic to eggs", /^\*\*Not without reading the label\.\*\*[^]*Many pastas and noodles are made with egg/], ["is mayonnaise ok, my son has an egg allergy", /^\*\*No\.\*\*\n\n- \*\*Egg:\*\* Mayonnaise is made with egg/],
    ["can my daughter have pasta, she is allergic to wheat and eggs", /^\*\*No\.\*\*[^]*\*\*Egg:\*\* Many pastas[^]*\*\*Wheat:\*\* Pasta is made from wheat/], ["are chicken nuggets ok for a kid allergic to eggs", /^\*\*Not without reading the label\.\*\*[^]*The breading is often stuck on with egg/],
    ["can he eat pesto, hes allergic to peanuts", /^\*\*Not without reading the label\.\*\*[^]*on the list of foods where peanut turns up\. Whether tree nuts must be avoided too is a question for the allergist/], ["is pesto ok with a tree nut allergy", /^\*\*No\.\*\*[^]*pine nuts, which count as tree nuts/],
    ["does bread have egg in it, my son is allergic to eggs", /^\*\*Not without reading the label\.\*\*[^]*a shiny top may be brushed-on egg/], ["can she have ice cream, she has a milk allergy", /^\*\*No\.\*\*[^]*Ice cream is made from milk and cream/],
    ["is soy sauce ok for a wheat allergy", /^\*\*Not without reading the label\.\*\*[^]*list of foods where wheat turns up/], ["can he eat hummus with a sesame allergy", /^\*\*No\.\*\*[^]*Tahini is sesame paste/],
    ["can he eat pesto, hes allergic to peanuts and eggs", /\*\*Peanut:\*\* Pesto is made with nuts[^]*\*\*Egg:\*\* I know no rule for this food\. It hides in pasta and noodles/],
    // A food that is in no table: how to tell, and no promise.
    ["can she eat rice, she is allergic to eggs", /^\*\*I can't promise that for any food\. This is how to tell\.\*\*\n\nPlain, single foods have no egg in them by nature: fresh fruit and vegetables, plain meat, rice and potatoes\. Whatever is mixed, breaded, baked or bought ready can\.[^]*\*\*Egg\*\* hides in[^]*Read every label/],
    ["is quinoa ok for dinner, he is allergic to peanuts and milk", /^\*\*I can't promise that[^]*have no peanut and no milk in them by nature/], ["does ketchup have egg in it, my son is allergic to eggs", /^\*\*I can't promise that/]]) {
    const answer = said(text);
    assert.match(answer, shape, text);
    assert.match(answer, /a label without one promises nothing, and recipes change without warning\.$/, text);
    assert.doesNotMatch(answer, /\bsafe\b|\byes\b|is fine|are fine|no problem/i, text);
    assert.equal(quick(text).urgent, undefined, text);
  }
  for (const text of ["can he have a flu shot with an egg allergy", "is benadryl ok for a peanut allergy", "is chipotle safe for a peanut allergy", "is it safe to fly with a peanut allergy", "will he outgrow his egg allergy", "can he have a sleepover, he is allergic to peanuts",
    "is my son ok, he is allergic to eggs", "can my dog eat pasta, he is allergic to eggs", "is pasta ok for dinner", "can i eat pasta", "is pasta ok, my son is allergic to strawberries", "is pasta ok, my son is allergic to eggs and corn", "is gluten free pasta ok for an egg allergy", "how do i make pasta for an egg allergy",
    "my son ate pesto and he is allergic to peanuts", "is school lunch ok for a peanut allergy", "what can i use instead of mayonnaise, allergic to eggs"]) assert.equal(allergyFood(text), null, text);
});

test("A fruit beside the nine: the fixed dishes with no fruit in them, and a plain line about it", () => {
  // Round 7 on a real PC: her model offered pasta for "eggs and strawberries" and said nothing of the egg in it.
  const dinner = said("dinner ideas, my son is allergic to eggs and strawberries");
  assert.match(dinner, /^\*\*Dinners with no egg in them\*\*/);
  assert.match(dinner, /\*\*About strawberries:\*\* I can only vouch for the nine foods a US label must name in plain words, and these are not among them\. No dish above names a fruit, a salad or a sauce, but look at each one, and at every label, for strawberries yourself\./);
  assert.match(dinner, /\*\*Egg\*\* hides in pasta and noodles/);
  const plates = answer => dishes(answer).split("\n\n**About ")[0];
  const FRUITY = /fruit|berr|smoothie|\bjam\b|jelly|juice|granola|salsa|guacamole|banana|apple|avocado|lemon|lime|orange|raisin|salad|sauce|dessert|pasta|noodle|pesto|breaded|nugget|mayonnaise/i;
  for (const [text, about] of [["dinner ideas, my son is allergic to eggs and strawberries", "strawberries"], ["dinner ideas, allergic to eggs, strawberries and kiwi", "strawberries and kiwi"], ["lunch ideas for school, allergic to peanuts and kiwi", "kiwi"],
    ["dinner ideas, she is allergic to milk, eggs, bananas, and avocado", "bananas and avocado"], ["plan a week of dinners, my son is allergic to eggs and citrus fruits", "citrus fruits"], ["dinner ideas, allergic to berries and tree nuts", "berries"]]) {
    const answer = said(text);
    assert.ok(answer, text);
    assert.ok(answer.includes(`**About ${about}:**`), text);
    assert.doesNotMatch(plates(answer), FRUITY, text);
    assert.ok((plates(answer).match(/^- /gm) ?? []).length >= 4, text);
    assert.doesNotMatch(answer, /\bsafe\b/i, text);
    assert.equal(quick(text).answer, answer, text);
  }
  // Every mix of the nine, with a fruit beside it: a list with no fruit, or nothing fixed at all.
  const ALL = ["eggs", "peanuts", "tree nuts", "milk", "wheat", "soy", "fish", "shellfish", "sesame"];
  let lists = 0;
  for (let mix = 1; mix < 512; mix += 1) for (const meal of ["dinner", "lunch", "breakfast"]) {
    const answer = allergyMeals(`${meal} ideas, my son is allergic to ${ALL.filter((_, i) => mix & 1 << i).join(", ")} and strawberries`);
    if (!answer) continue;
    lists += 1; assert.doesNotMatch(plates(answer), FRUITY, `${mix} ${meal}`); assert.match(answer, /\*\*About strawberries:\*\*/);
  }
  assert.ok(lists > 200, String(lists));
  // "Is pasta ok": the answer for the egg, and a line that it says nothing of the fruit.
  const pasta = allergyFood("is pasta ok, my son is allergic to eggs and strawberries");
  assert.match(pasta, /^\*\*Not without reading the label\.\*\*[^]*\*\*Egg:\*\* Many pastas and noodles are made with egg/);
  assert.match(pasta, /\*\*About strawberries:\*\*[^]*What stands above is about egg only\. Read the list of ingredients for strawberries yourself\./);
  // No fruit is named: nothing about fruit is said.
  assert.doesNotMatch(said("dinner ideas for tonight, my son Max is allergic to eggs and peanuts"), /About /);
});
