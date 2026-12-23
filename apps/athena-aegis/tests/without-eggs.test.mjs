import assert from "node:assert/strict";
import test from "node:test";
import { withoutEggs } from "../ui/without-eggs.mjs";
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
  const [message] = withDiet([{ role: "user", content: "dinner ideas, my son is allergic to eggs" }], "dinner ideas, my son is allergic to eggs");
  assert.match(message.content, /custard, quiche or egg noodles, and nothing sold as egg substitute, which is often made from egg white/);
  assert.deepEqual(screenInput(message.content), []);
});
