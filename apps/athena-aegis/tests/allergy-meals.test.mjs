import assert from "node:assert/strict";
import test from "node:test";
import { allergies, allergyFood, allergyKept, allergyMeals, allergyNet } from "../ui/allergy-meals.mjs";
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
  for (const text of ["dinner ideas, allergic to eggs and corn", "dinner ideas, allergic to eggs and beef", "dinner ideas, allergic to eggs and really loves fish", "breakfast ideas, my son is allergic to eggs, wheat and strawberries", "dinner ideas, my son has a strawberry allergy", "gluten free dinner ideas", "dinner ideas for someone allergic to dairy and gluten", "vegan dinner ideas, allergic to peanuts",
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

// Round 8 on a real PC: all four allergy questions that still reached her model were answered wrongly, one with
// "Whole grain toast with avocado and soft boiled eggs" for a child allergic to eggs.
test("A question about food that names an allergy is never left to her model", () => {
  const breakfast = said("breakfast ideas, my son is allergic to eggs and strawberries");
  assert.match(breakfast, /^\*\*Breakfasts with no egg in them\*\*, made at home from plain things:\n\n- \*\*Oatmeal\*\* cooked with water, with cinnamon and a little brown sugar\.\n- \*\*Bacon with fried potatoes\.\*\*\n- \*\*A hash of potatoes, peppers and onions\*\*, fried in oil\.\n- \*\*Corn tortillas\*\* with beans and rice\.\n\n\*\*About strawberries:\*\*/);
  assert.doesNotMatch(dishes(breakfast).split("\n\n**About ")[0], /egg|toast|frittata|berr|fruit|banana|avocado|salsa|smoothie|yogurt/i);
  const NET = /^\*\*I won't make this one up\.\*\* Where a food must be left out for an allergy, I only give answers that were checked beforehand\. What I write freely can name a wrong ingredient, and here a wrong one is dangerous\.\n\n/;
  for (const [text, ...shapes] of [["egg free pasta recipe", /\*\*What I know for certain:\*\*\n\n- \*\*Egg\*\* hides in pasta and noodles/, /- \*dinner ideas, allergic to eggs\* \(the same works for lunch ideas, breakfast ideas and a week of dinners\)\n- \*is pasta ok to eat, allergic to eggs\* \(or any other food, one at a time\)\n- \*a cake without eggs\*\n- \*meatballs without egg\*/],
    ["dinner ideas, allergic to eggs and corn", /\*\*Egg\*\* hides in/, /\*\*About corn:\*\* I can only vouch for the nine foods a US label must name in plain words, and this is not among them\. Read every list of ingredients for corn yourself, and ask the allergist where it hides\./],
    ["recipe for meatballs, allergic to eggs and peanuts", /\*\*Egg\*\* hides in pasta and noodles, meatballs and meatloaf/, /\*\*Peanut\*\* hides in pesto/, /\*dinner ideas, allergic to eggs and peanuts\*/],
    ["snack ideas for a kid with a peanut allergy", /\*\*Peanut\*\* hides in/], ["nut free snacks for school", /\*\*Peanut\*\* hides in/, /\*\*Tree nut\*\* hides in/], ["recipe for chicken soup, my son is allergic to peanuts", /\*\*Peanut\*\* hides in/],
    ["what can i make with ground beef for my daughter, she is allergic to milk and eggs", /\*\*Milk\*\* hides in butter/], ["which restaurants are ok for a peanut allergy", /Food from Asian, African and Mexican restaurants is a known risk/], ["is chipotle safe for a peanut allergy", /\*\*Peanut\*\* hides in/],
    ["my son is allergic to eggs and we are vegetarian, dinner ideas", /\*\*Egg\*\* hides in/], ["thanksgiving menu, my niece is allergic to tree nuts", /Pine nuts count as tree nuts/], ["dinner for someone who cant have gluten or eggs", /\*\*Egg\*\* hides in/],
    ["diabetic friendly dessert, my son is allergic to eggs", /\*\*Egg\*\* hides in/], ["make it egg free", /\*\*Egg\*\* hides in/], ["lunch ideas, allergic to corn", /\*\*About corn:\*\*/],
    ["allergy friendly dinner ideas", /Tell me which food it is\. I have checked answers for the nine that a US label must name in plain words: milk, egg, fish, shellfish, tree nuts, peanuts, wheat, soy and sesame\./],
    ["dinner ideas for a kid with food allergies", /Tell me which food it is\./], ["dinner ideas for a birthday party, my son is allergic to peanuts", /\*\*Peanut\*\* hides in/], ["what foods should he avoid with an egg allergy", /\*\*Egg\*\* hides in/]]) {
    const answer = said(text);
    assert.match(answer, NET, text); for (const shape of shapes) assert.match(answer, shape, text);
    assert.match(answer, /\*\*For a recipe\*\*, start from one you already trust, or from a collection made for allergies: Kids with Food Allergies \(kidswithfoodallergies\.org\) has one that can be searched by the foods to leave out\. Then check every ingredient on its label\.\n\n\*\*Read every label, every time\.\*\*[^]*recipes change without warning\.$/, text);
    assert.doesNotMatch(answer, /\bsafe\b|\byes\b|is fine|no problem/i, text); assert.equal(quick(text).urgent, undefined, text);
  }
  // A cook who names no meal gets the checked dinners, not a refusal.
  for (const [text, head] of [["what can i make for my daughter, she is allergic to milk and eggs", "Dinners with no egg and no milk"], ["what can i cook for a guest with a sesame allergy", "Dinners with no sesame"], ["what should i cook, my son is allergic to peanuts", "Dinners with no peanut"]]) assert.ok(said(text).startsWith(`**${head} in them**`), text);
  for (const text of ["what can i bake, he is allergic to eggs and wheat", "what snacks can i make, he is allergic to peanuts", "what can i cook for my dog, he is allergic to wheat"]) assert.doesNotMatch(said(text) ?? "", /^\*\*Dinners/, text);
  // Whatever names an allergy and asks about food gets an answer from the app, one way or another.
  for (const text of ["what snacks can i buy for a nut allergy", "what can my son eat, he is allergic to wheat", "dessert ideas for a kid allergic to milk", "how do i make pancakes for someone allergic to eggs and milk", "make me a meal plan, im allergic to shellfish",
    "what can i use instead of peanut butter, my son is allergic to peanuts", "can he eat mayonnaise, he is allergic to eggs", "is rice ok for dinner, my son is allergic to peanuts", "is pasta ok, my son is allergic to peanuts", "dairy free dessert recipe",
    "what can i pack for school lunch, my son is allergic to peanuts", "birthday cake for a child allergic to eggs and nuts", "what candy is safe for a peanut allergy", "what can i cook for a guest with a sesame allergy", "recipe without soy, my husband is allergic",
    "is ice cream ok for a kid with an egg allergy", "kid friendly dinner ideas, one is allergic to fish", "my son is allergic to peanuts what can i bake", "recipe for someone who has a nut allergy", "my son has a peanut allergy what snacks can i bring to the party"]) assert.ok(said(text), text);
  // A food the table knows, for an allergen it has no line for: the way to tell, as for any other food.
  assert.match(said("is pasta ok, my son is allergic to peanuts"), /^\*\*I can't promise that for any food\. This is how to tell\.\*\*[^]*\*\*Peanut\*\* hides in/);
  // An allergy that is spoken of with nothing to eat asked for, and what other parts of her answer.
  for (const text of ["my son is allergic to eggs", "remember that my son is allergic to eggs", "remember that max cant eat eggs", "what is an egg allergy", "what are the symptoms of a peanut allergy", "can you outgrow an egg allergy", "is an egg allergy common",
    "does my son have an egg allergy", "how do i know if my baby is allergic to milk", "can he get the flu shot with an egg allergy", "is it safe to fly with a peanut allergy", "write a note to the teacher about my sons peanut allergy",
    "write a story about a boy who is allergic to peanuts", "my dog is allergic to chicken what can i feed him", "im allergic to cats", "im allergic to pollen what can i do", "im allergic to penicillin", "add egg free pasta to my shopping list",
    "remind me to buy epipens, my son is allergic to peanuts", "what is the difference between an allergy and an intolerance", "what medicine helps with allergies", "can i take benadryl for a food allergy", "is my son allergic to eggs if he gets a rash",
    "my wife is allergic to shellfish, where should we go on vacation", "how do i tell the school about my sons allergy", "what can i make for dinner", "does bread have egg in it", "recipe for lasagna, no allergy this time", "egg free pasta recipe, not for the allergy", "are eggs free range better", "where can i buy egg free cake", "is the wifi free", "are you free tomorrow"]) assert.equal(allergyNet(text), null, text);
  for (const text of ["are eggs free range better", "where can i buy egg free cake", "free range eggs or regular for baking"]) assert.equal(quick(text), null, text);
  // "Is it egg free" asks what is in it.
  assert.match(said("are meatballs egg free"), /^\*\*Not without reading the label\.\*\*\n\n- \*\*Egg:\*\* Egg often holds them together\./); assert.match(said("is mayonnaise egg free"), /^\*\*No\.\*\*/);
  // Somebody who ate it still gets the emergency answer.
  assert.equal(quick("my son ate a peanut and he is allergic").urgent, true);
});

test("Every question she tells the owner to ask has a checked answer, for every mix of the nine", () => {
  const ALL = Object.values(SAID);
  for (let mix = 1; mix < 512; mix += 1) {
    const to = ALL.filter((_, i) => mix & 1 << i), answer = said(`snack ideas, my son is allergic to ${to.length > 1 ? `${to.slice(0, -1).join(", ")} and ${to.at(-1)}` : to[0]}`);
    assert.match(answer, /^\*\*I won't make this one up\.\*\*/, to.join());
    const asks = [...answer.matchAll(/^- \*([^*\n]+)\*(?: \(the same works for ([^)]+)\))?/gm)].flatMap(([, ask, more]) => [ask, ...(more ? more.split(/, | and /).map(meal => ask.replace(/^[^,]+/, meal)) : [])]);
    for (const ask of asks) { const checked = said(ask); assert.ok(checked && !/^\*\*I won't make this one up/.test(checked), `${to.join()}: ${ask}`); }
    if (mix === 1) assert.deepEqual(asks, ["dinner ideas, allergic to eggs", "lunch ideas, allergic to eggs", "breakfast ideas, allergic to eggs", "a week of dinners, allergic to eggs", "is pasta ok to eat, allergic to eggs", "a cake without eggs", "meatballs without egg"]);
  }
});

test("An allergy named earlier in the chat or kept in a note goes along with a question about food", () => {
  const note = [{ text: "My son Max is allergic to eggs.", from: "note" }], chat = [{ text: "is pasta ok, my son is allergic to eggs", from: "chat" }];
  const kept = (text, known = note) => parseQuickRequest(asTyped(text), now, "", [], known)?.answer ?? "";
  const NOTE = "**Your notes name an allergy to eggs, so I am keeping to it.** If this is not for that person, ask again and add *no allergy this time*.\n\n", CHAT = NOTE.replace("Your notes name", "Earlier in this chat you named");
  for (const [text, shape] of [["dinner ideas", /^\*\*Dinners with no egg in them:\*\*/], ["what can i make for dinner", /^\*\*Dinners with no egg in them:\*\*/], ["breakfast ideas", /^\*\*Breakfasts with no egg in them:\*\*/], ["what should i pack for lunch", /^\*\*Lunches with no egg in them:\*\*/],
    ["plan a week of dinners", /^\*\*A week of dinners with no egg in them\*\*/], ["meal plan for the week", /^\*\*A week of dinners with no egg in them\*\*/], ["is pasta ok for dinner", /^\*\*Not without reading the label\.\*\*[^]*Many pastas and noodles are made with egg/],
    ["can he eat ice cream", /^\*\*Not without reading the label\.\*\*/], ["does bread have egg in it", /a shiny top may be brushed-on egg/], ["how do i make pancakes", /^In your own recipe, each egg becomes/], ["bake me a cake", /^\*\*A chocolate cake with no egg in it at all\*\*/],
    ["recipe for lasagna", /^\*\*I won't make this one up\.\*\*[^]*\*\*Egg\*\* hides in pasta and noodles/], ["pot roast recipe", /^\*\*I won't make this one up\.\*\*/], ["how do i make chili", /^\*\*I won't make this one up\.\*\*/], ["snack ideas", /^\*\*I won't make this one up\.\*\*/],
    ["vegetarian dinner ideas", /^\*\*I won't make this one up\.\*\*/], ["what should i bring to a potluck", /^\*\*I won't make this one up\.\*\*/], ["find me a recipe", /^\*\*I won't make this one up\.\*\*/], ["diabetic friendly dessert recipe", /^\*\*I won't make this one up\.\*\*/]]) {
    for (const [known, lead] of [[note, NOTE], [chat, CHAT]]) {
      const answer = kept(text, known);
      assert.ok(answer.startsWith(lead), `${text}: ${answer.slice(0, 80)}`); assert.match(answer.slice(lead.length), shape, text);
      if (/^\*\*(?:Dinners|Breakfasts|Lunches|A week)/.test(answer.slice(lead.length))) assert.doesNotMatch(answer.slice(answer.indexOf("\n\n- "), answer.indexOf("**Where ")), /omelet|scrambled|boiled egg|frittata|quiche|meatball|meatloaf|breaded|nugget|pancake|waffle/i, text);
      assert.doesNotMatch(answer, /\bsafe\b|\byes\b/i, text);
    }
  }
  // "And what about rice" follows a question about the allergy in the same chat. A note alone does not make it one.
  assert.match(kept("and what about mayonnaise", chat), /^\*\*Earlier in this chat you named an allergy to eggs, so I am keeping to it\.\*\*[^]*\n\n\*\*No\.\*\*\n\n- \*\*Egg:\*\* Mayonnaise is made with egg/);
  assert.match(kept("what about rice", chat), /\n\n\*\*I can't promise that for any food\. This is how to tell\.\*\*/);
  assert.equal(kept("what about rice", note), ""); assert.equal(kept("what about tomorrow", chat), "");
  // Every allergy that is known counts, whoever has it.
  assert.ok(kept("dinner ideas", [...note, { text: "my daughter is allergic to peanuts and sesame, what is that", from: "chat" }]).startsWith("**Earlier in this chat you named an allergy to eggs, peanuts and sesame, so I am keeping to it.**"));
  assert.match(kept("dinner ideas", [{ text: "We are allergic to shellfish and kiwi.", from: "note" }]), /^\*\*Your notes name an allergy to shellfish and kiwi, so I am keeping to it\.\*\*[^]*\*\*About kiwi:\*\*/);
  // A note about somebody outside the house, or about something nobody eats, changes nothing. Neither does a question that says so.
  for (const known of [[{ text: "My friend Dana is allergic to shellfish.", from: "note" }], [{ text: "I am allergic to penicillin.", from: "note" }], [{ text: "My wife is allergic to cats.", from: "note" }], [{ text: "My son likes eggs.", from: "note" }], []]) for (const text of ["dinner ideas", "recipe for lasagna", "is pasta ok for dinner"]) assert.equal(allergyKept(text, known), null, `${known[0]?.text} ${text}`);
  for (const text of ["recipe for lasagna, no allergy this time", "dinner ideas, not for the allergy"]) assert.equal(kept(text), "", text);
  // What is not a wish for something to eat is left alone, and so is what another part of her answers.
  for (const text of ["dinner is at 6", "remind me at 5 to start dinner", "dinner is at 6, remind me at 5", "put lunch with Sam on my calendar friday at noon", "email Sam that dinner is at 8", "print the recipe", "follow the recipe", "how do i pin a recipe", "walk me through this recipe", "how do i make slime", "how do i make a paper airplane",
    "where can i eat near me", "whats a good restaurant for dinner", "how do you say dinner in spanish", "is it ok to eat before swimming", "is it ok to eat rice from yesterday", "what do cats eat", "we had pizza yesterday", "set the table for dinner", "how long until dinner",
    "find me a recipe for banana bread online", "what wine goes with steak", "what is the weather tomorrow", "recipe for 6 people but we are only 2, it says 900g potatoes and 6 eggs", "I spent 12 dollars on lunch", "how do i get out of a dinner with my boss",
    "make me a workout plan", "what should i feed my dog", "add eggs to my shopping list", "remember that we like tacos", "set a timer for 10 minutes", "my son ate dinner and has hives"]) assert.equal(allergyKept(text, note), null, text);
  for (const text of ["my sugar cookies are flat", "how do i make hard cookies soft again", "cake sank in the middle", "how long do i cook a 12 lb turkey", "how long is cooked chicken good in the fridge", "what can i use instead of buttermilk", "how do i boil an egg", "what should i get my wife for christmas", "what is a 15% tip on $47.80"])
    assert.equal(kept(text), said(text), text);
  // The Ask bar tries unfinished words with the text alone, and then nothing is remembered.
  assert.equal(parseQuickRequest("dinner ideas"), null);
});
