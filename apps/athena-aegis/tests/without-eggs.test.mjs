import assert from "node:assert/strict";
import test from "node:test";
import { mealsWithoutEggs, withoutEggs } from "../ui/without-eggs.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { asTyped } from "../ui/typing.mjs";
import { withDiet } from "../ui/everyday-help.mjs";
import { screenInput } from "../ui/aegis-screen.mjs";

const now = new Date(2026, 11, 23, 10), quick = text => parseQuickRequest(asTyped(text), now), said = text => quick(text)?.answer ?? "";

// Asked five times on a real PC, the model gave five answers, one with a quiche made of egg substitute.
test("Baking for a child who is allergic to eggs is answered by the app, the same every time", () => {
  for (const text of ["my son Max is allergic to eggs, what can I bake for his party?", "my daughter has an egg allergy what can i bake for her birthday", "egg free cake recipe", "a cake without eggs", "eggless cupcakes for school", "what can i bake without eggs", "my grandson cant have eggs what treats can i bake"]) {
    const answer = said(text);
    assert.match(answer, /^\*\*A chocolate cake with no egg in it at all\*\*[^]*1 1\/2 cups flour, 1 cup sugar, 1\/4 cup unsweetened cocoa, 1 teaspoon baking soda, 1\/2 teaspoon salt[^]*1 cup water, 1\/3 cup vegetable oil, 1 tablespoon vinegar, 1 teaspoon vanilla[^]*350 °F[^]*30 to 35 minutes/, text);
    assert.match(answer, /1\/4 cup of mashed banana[^]*1\/4 cup of unsweetened applesauce with 1\/2 teaspoon of baking powder[^]*1 tablespoon of ground flaxseed stirred into 3 tablespoons of water/, text);
    assert.match(answer, /Read every label[^]*egg substitute” are made from egg white/, text);
    assert.doesNotMatch(answer, /quiche|custard|meringue|mayonnaise|I will not|source/i, text);
  }
  assert.equal(quick("my son Max is allergic to eggs, what can I bake for his party?").urgent, undefined);
});

test("A second allergy changes the answer, or leaves it to the hint for both", () => {
  assert.match(said("my son is allergic to eggs and milk what can i bake"), /only if the label of the chips lists no milk/);
  assert.doesNotMatch(said("a cake without eggs"), /lists no milk|nut allergy/);
  assert.match(said("i need a birthday cake but my daughter is allergic to eggs and nuts"), /With the nut allergy, read the chips and the cocoa for nuts as well/);
  for (const text of ["my son is allergic to eggs and wheat what can i bake", "egg free and gluten free cake", "cake without eggs or soy"]) assert.equal(withoutEggs(text), null, text);
});

test("Cookies and a question about what stands in for an egg get the amounts and the labels", () => {
  for (const text of ["cookies without eggs", "my son is allergic to eggs what can i use instead of eggs in his cake", "egg allergy substitute for eggs in cookies"]) {
    assert.match(said(text), /^In your own recipe, each egg becomes \*\*1\/4 cup of mashed banana\*\*[^]*Read every label[^]*say \*a cake without eggs\*\.$/, text);
  }
  assert.match(withoutEggs("egg substitute for baking"), /^In baking, each egg becomes/);
  assert.doesNotMatch(withoutEggs("egg substitute for baking"), /Read every label/);
});

test("Eggs in other questions are not a cake", () => {
  for (const text of ["how long do i boil eggs", "can dogs eat eggs", "how many eggs in a cake", "add eggs to my shopping list", "dinner ideas my son is allergic to eggs", "is mayonnaise egg free", "my son is allergic to eggs", "vegan cake recipe",
    "no eggs left", "where can i buy egg free cake", "write a poem about a cake without eggs", "breakfast without eggs", "are eggs free range better", "is the flu shot safe with an egg allergy", "my son is allergic to nuts what can i bake for his party", "give me a cookie recipe for Max",
    "how do i make scrambled eggs without milk", "easter eggs without dye", "what can i bake for the party", "remind me to buy eggs for the cake"]) assert.equal(withoutEggs(text), null, text);
});

test("What the model is told about eggs names what was once offered", () => {
  const [message] = withDiet([{ role: "user", content: "dinner ideas, my son is allergic to eggs and wheat" }], "dinner ideas, my son is allergic to eggs and wheat");
  assert.match(message.content, /no omelet, no scrambled, fried or boiled eggs, no frittata[^]*custard, quiche or egg noodles, and nothing sold as egg substitute, which is often made from egg white/);
  assert.match(message.content, /without gluten: no wheat flour/);
  // Told what stands in for an egg in a batter, the small model once offered "scrambled eggs made with mashed banana" for dinner.
  assert.doesNotMatch(message.content, /banana|applesauce|flaxseed/);
  assert.deepEqual(screenInput(message.content), []);
  const [baking] = withDiet([{ role: "user", content: "what can i bake, he is allergic to eggs and wheat" }], "what can i bake, he is allergic to eggs and wheat");
  assert.match(baking.content, /In baking, for each egg: 1\/4 cup mashed banana/);
});

// Asked five times on a real PC, one answer offered scrambled eggs "made with mashed banana" as an omelet substitute.
test("A meal for an egg allergy is the same every time, and has no egg in it", () => {
  for (const text of ["dinner ideas for tonight, my son Max is allergic to eggs", "dinner ideas, my son is allergic to eggs", "what can I make for dinner, my daughter has an egg allergy", "egg free dinner ideas", "supper ideas my husband cant eat eggs",
    "my son is allergic to eggs what should i cook for dinner tonight", "need a meal idea for someone with an egg allergy"]) {
    const answer = said(text);
    assert.match(answer, /^\*\*Dinners with no egg in them:\*\*\n\n- \*\*Tacos\*\*[^]*Where egg hides at dinner[^]*Pasta and noodles[^]*Meatballs, meatloaf and lasagna[^]*Mayonnaise[^]*Read every label[^]*egg substitute” are made from egg white\.$/, text);
    // No dish of eggs among the six, and nothing made with a stand-in for one.
    const dishes = answer.slice(0, answer.indexOf("**Where egg hides"));
    assert.doesNotMatch(dishes, /omelet|scrambled|quiche|frittata|substitute|banana|fried rice|pasta|spaghetti|cornbread|meatball|mayo/i, text);
    assert.equal(dishes.match(/^- /gm).length, 6, text);
    assert.equal(quick(text).urgent, undefined, text);
  }
  assert.match(said("lunch ideas for a kid with an egg allergy"), /^\*\*Lunches with no egg in them:\*\*[^]*in place of mayonnaise[^]*tuna salad, chicken salad, potato salad and coleslaw[^]*Read every label/);
  assert.match(said("what should i pack for lunch, my daughter can't have eggs"), /^\*\*Lunches with no egg in them/);
  for (const text of ["breakfast ideas without eggs", "what can he eat for breakfast, he is allergic to eggs"])
    assert.match(said(text), /^\*\*Breakfasts with no egg in them:\*\*[^]*Oatmeal[^]*Pancakes, waffles and French toast usually have egg in them[^]*Sausages can have it too[^]*say \*pancakes without eggs\*\.$/, text);
  assert.match(said("pancakes without eggs"), /each egg becomes/);
});

test("Another allergy beside it, a week, one dish or a question about one food stays with her model", () => {
  for (const text of ["dinner ideas, my son is allergic to eggs and milk", "dinner ideas, my son is allergic to eggs and peanuts", "dinner ideas, he is allergic to eggs and wheat", "plan a week of dinners, my son is allergic to eggs",
    "egg free meatloaf recipe for dinner", "is pasta ok for dinner, my son is allergic to eggs", "dinner ideas for tonight", "im out of eggs, dinner ideas", "restaurants for dinner, my son is allergic to eggs", "vegan dinner ideas without eggs",
    "my dog is allergic to eggs, dinner ideas", "dinner ideas for a birthday party, my son is allergic to eggs", "my son is allergic to eggs", "can he eat mayonnaise, he is allergic to eggs", "how do i make scrambled eggs for dinner",
    "write a poem about dinner without eggs", "what should we order for dinner, she is allergic to eggs", "dinner ideas for my 9 month old baby, allergic to eggs"]) assert.equal(mealsWithoutEggs(text), null, text);
});

test("Meatballs, meatloaf and burgers without egg are not a cake", () => {
  // Round 7 on a real PC: "recipe for meatballs, my son is allergic to eggs" got the chocolate cake.
  const meatballs = withoutEggs("recipe for meatballs, my son is allergic to eggs");
  assert.match(meatballs, /^\*\*Meatballs hold together without egg\.\*\* The egg in the mix is only there to bind/);
  assert.match(meatballs, /\*\*1 tablespoon of ground flaxseed\*\* stirred into 3 tablespoons of water\n- \*\*2 tablespoons of pureed vegetable\*\*\n- \*\*a bought egg replacer\*\*, used the way its box says/);
  assert.match(meatballs, /Bread crumbs often have egg in them\. Read the bag\.[^]*the pasta or noodles served with them[^]*“egg substitute” are made from egg white[^]*Read every label, every time/);
  assert.doesNotMatch(meatballs, /cake|cocoa|banana|\bsafe\b/i);
  for (const [text, starts] of [["egg free meatball recipe", "Meatballs hold"], ["how do i make meatloaf without eggs", "Meatloaf holds"], ["my daughter cant have eggs, can i make meatloaf", "Meatloaf holds"], ["eggless turkey burgers", "Burgers hold"],
    ["swedish meatballs without eggs", "Meatballs hold"], ["egg free meatloaf recipe for dinner", "Meatloaf holds"]]) {
    assert.ok(withoutEggs(text)?.startsWith(`**${starts} together without egg.**`), text);
    assert.match(withoutEggs(text), /Where egg still hides in this dish/, text);
  }
  // No eggs in the house is a kitchen question: what binds, and nothing about labels.
  for (const text of ["im out of eggs can i still make meatballs", "what can i use instead of egg in burgers"]) { assert.match(withoutEggs(text), /hold together without egg/, text); assert.doesNotMatch(withoutEggs(text), /label|hides/, text); }
  // What is in a bought one, another allergy beside it, a dog, and how long: not this answer.
  for (const text of ["are meatballs egg free", "can my son eat meatballs, he is allergic to eggs", "do meatballs have eggs", "where can i buy egg free meatballs", "meatballs without eggs or milk", "recipe for meatballs, allergic to eggs and peanuts",
    "recipe for meatballs, allergic to eggs and strawberries", "meatballs for my dog without eggs", "how long do i cook meatballs without eggs", "meatballs", "recipe for meatballs", "frozen egg free burgers"]) assert.equal(withoutEggs(text), null, text);
  // A recipe is the cake only when nothing else is named with it.
  for (const text of ["egg free recipes", "recipes without eggs", "recipe for my son who is allergic to eggs", "recipe ideas, my son Max is allergic to eggs", "egg free cake recipe"]) assert.match(withoutEggs(text), /^\*\*A chocolate cake with no egg in it at all\*\*/, text);
  for (const text of ["egg free pasta recipe", "recipe for fried rice without eggs", "eggless lasagna recipe", "recipe for chicken soup, my son is allergic to eggs", "egg free stuffing recipe"]) assert.equal(withoutEggs(text), null, text);
});
