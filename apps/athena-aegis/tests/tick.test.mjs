// TICK-1: ticking a box changes that box and nothing else, and the lines of an
// answer become a list the owner can cross off.
import { test } from "node:test";
import assert from "node:assert/strict";
import { boxesOf, tickTask } from "../ui/markdown.mjs";
import { listFrom, listPlan, waysFor } from "../ui/answer-keep.mjs";

const PACK = "Bring:\n\n- [ ] Jacket\n- [x] **Shoes**\n  1. [ ] laces [1]\n  2. [X] polish\n\n```\n- [ ] in code\n```\n\n* [ ] Passport\n* plain\n\n`- [ ] inline`";
test("a tick changes one mark between two brackets", () => {
  assert.deepEqual(boxesOf(PACK), [{ done: false, text: "Jacket" }, { done: true, text: "Shoes" }, { done: false, text: "laces [1]" }, { done: true, text: "polish" }, { done: false, text: "Passport" }]);
  for (let n = 0; n < 5; n++) for (const done of [true, false]) {
    const next = tickTask(PACK, n, done), was = boxesOf(PACK);
    assert.deepEqual(boxesOf(next), was.map((box, i) => i === n ? { ...box, done } : box));
    // Every other letter of the answer is as it was.
    assert.equal(next.length, PACK.length);
    assert.ok([...next].filter((letter, i) => letter !== PACK[i]).length <= 1);
  }
  assert.ok(tickTask(PACK, 4, true).includes("```\n- [ ] in code\n```\n\n* [x] Passport"));
});
test("a box that is not there cannot be ticked", () => {
  for (const [source, n] of [[PACK, 5], [PACK, -1], ["No boxes.", 0], ["", 0], [undefined, 0], ["```\n- [ ] code\n```", 0]]) assert.equal(tickTask(source, n, true), null);
});
test("what is still open goes on the list, without what stands in code", () => {
  assert.deepEqual(listFrom(PACK), ["Jacket", "laces [1]", "Passport"]);
  assert.deepEqual(listFrom("- [x] a\n- [x] b\n- [x] c"), []);
  assert.deepEqual(listFrom("Ideas:\n\n- Zoo\n- Museum\n- Park\n\n```\n- code\n```"), ["Zoo", "Museum", "Park"]);
  // Two lines, a text, and paragraphs with a dot in front are not a list to cross off.
  for (const text of ["- Zoo\n- Museum", "Just words about the zoo and the museum.", `- ${"long ".repeat(30)}\n- ${"words ".repeat(30)}\n- ${"here ".repeat(30)}`]) assert.deepEqual(listFrom(text), []);
  assert.ok(waysFor("Ideas for the weekend with the children:\n\n- Zoo\n- Museum\n- Park").some(way => way.id === "list"));
  assert.ok(!waysFor("A letter that is long enough to be kept as a document.").some(way => way.id === "list"));
});
test("food under Ingredients is for the shop, everything else is a list of its own", () => {
  const recipe = "**Ingredients**\n\n- 2 cups flour\n- 3 eggs\n- 1 cup milk\n\n**Steps**\n\n1. Mix.\n2. Fry.\n3. Eat.";
  assert.deepEqual(listPlan(recipe, "Pancake recipe"), { list: "shopping", name: "Pancake recipe", things: ["2 cups flour", "3 eggs", "1 cup milk"] });
  assert.equal(listPlan("- Zoo\n- Museum\n- Park", "Weekend ideas").list, null);
  assert.equal(listPlan("- Zoo\n- Museum\n- Park", "To-do list", name => name === "To-do list" ? "todo" : null).list, "todo");
  assert.equal(listPlan("- Zoo\n- Museum\n- Park", "Birthday party checklist").name, "Birthday party");
  // A long name ends at a word.
  assert.equal(listPlan("- Zoo\n- Museum\n- Park", "Things to do in the city with the children and grandparents").name, "Things to do in the city");
  assert.equal(listPlan("- Zoo\n- Museum\n- Park", "").name, "List");
});
