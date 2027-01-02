// KITCHEN-CARD-1: what stands large is her own sentence, letter for letter, and a tick never stands where she says to throw it away.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { babyMilk, bakedKeeps, foodKeeps, reheats } from "../ui/food-keeps.mjs";
import { cookingTimes } from "../ui/cooking-times.mjs";
import { readKitchen, readLine } from "../ui/kitchen-answer.mjs";
import { kitchenThing } from "../ui/planned-things.mjs";

const NOW = new Date(2027, 0, 2, 12);
/** Her first paragraph as the page gets it: the words without their stars, where the first bold ones stand, and all of it. */
function drawn(answer) { const [first] = answer.split(/\n/), at = first.indexOf("**"), end = first.indexOf("**", at + 2); return [first.replaceAll("**", ""), at < 0 ? null : [at, end - 2], answer.replaceAll("**", "")]; }
const said = (question, by = foodKeeps) => { const answer = by === cookingTimes ? cookingTimes(question, [], NOW) : by(question, NOW); assert.ok(answer, question); return answer; };
const text = part => part.cell ? part.cell.map(text).join("") : part.text, most = parts => parts.filter(({ kind, cell }) => cell || kind === "most").map(each => each.cell ? each.cell.find(({ kind }) => kind === "most").text : each.text);
function read(question, by) { const [first, strong, whole] = drawn(said(question, by)), found = readKitchen(first, strong, whole); if (found) assert.equal(found.parts.map(text).join(""), first, question); return found; }

test("what to do with it stands large, with the sign that fits", () => {
  for (const [question, large, verdict] of [
    ["chicken was in the fridge 5 days raw, still ok?", "Throw it away", "no"], ["leftover pizza in the fridge for 2 days, still ok?", "They should still be fine", "yes"], ["is 1 day old raw chicken still good", "It should still be fine", "yes"],
    ["left the ham out all night", "Throw it away", "no"], ["can i leave the ham out overnight", "No", "no"], ["is it ok to leave soup out for an hour", "Yes, that is fine", "yes"], ["the pizza sat out for 2 hours", "It should be fine", "yes"],
    ["how long can food sit out at a party", "No more than two hours", ""], ["food was left out overnight, still ok?", "throw it away", "no"],
    ["can i freeze leftover soup", "Yes", "yes"], ["can i freeze eggs", "Yes, but not in the shell", "yes"], ["can i freeze egg salad", "Better not", "no"],
  ]) { const found = read(question); assert.ok(found, question); assert.deepEqual(most(found.parts), [large], question); assert.equal(found.verdict, verdict, question); }
  for (const [question, large, verdict] of [["breast milk sat out for 5 hours", "Throw it away", "no"], ["breast milk sat out for 3 hours", "It should still be fine", "yes"], ["formula sat out for 3 hours", "Throw it away", "no"], ["baby formula was out for an hour", "It is fine", "yes"]]) {
    const found = read(question, babyMilk); assert.deepEqual(most(found?.parts ?? []), [large], question); assert.equal(found.verdict, verdict, question);
  }
  for (const [question, large, verdict] of [["is 150 degrees ok for chicken", "Not yet", "no"], ["is 170 degrees ok for chicken", "Yes, that is hot enough", "yes"]]) { const found = read(question, cookingTimes); assert.deepEqual(most(found.parts), [large], question); assert.equal(found.verdict, verdict, question); }
});

test("raw and cooked stand side by side, each with its own days and picture", () => {
  const both = read("how long is chicken good in the fridge"), cells = both.parts.filter(({ cell }) => cell);
  assert.deepEqual(most(both.parts), ["1 to 2 days", "3 to 4 days"]); assert.deepEqual(cells.map(({ thing }) => thing), ["food/chicken", "dishes/roast"]); assert.equal(both.parts.at(-1).kind, "note");
  const old = read("chicken in the fridge for 3 days still ok?"); assert.deepEqual(old.parts.filter(({ cell }) => cell).map(each => [text(each), each.verdict, each.thing]), [["If it is raw, throw it away", "no", "food/chicken"], ["If it is cooked, it should still be fine today", "yes", "dishes/roast"]]);
  // Raw beef keeps longer than cooked: the signs change places with the words.
  const beef = read("beef in the fridge for 5 days still ok?"); assert.deepEqual(beef.parts.filter(({ cell }) => cell).map(each => [text(each), each.verdict]), [["If it is cooked, throw it away", "no"], ["If it is raw, it should still be fine today", "yes"]]);
  for (const food of ["chicken", "turkey", "ground beef", "steak", "shrimp", "salmon"]) for (const { thing } of read(`how long is ${food} good in the fridge`).parts.filter(({ cell }) => cell)) assert.ok(existsSync(new URL(`../ui/assets/${thing}.webp`, import.meta.url)), thing);
});

test("after a power cut the fridge and both freezers stand side by side", () => {
  for (const question of ["the power went out, is my food still good", "the power was out for 3 hours is the food in the fridge still ok"]) { const found = read(question, cookingTimes); assert.deepEqual(most(found.parts), ["4 hours", "48 hours", "24 hours"], question); assert.equal(found.parts[0].kind, "head"); }
});

test("how long it keeps or cooks is the figure of its card", () => {
  for (const [question, by, large] of [["how long do eggs last in the fridge", foodKeeps, "3 to 5 weeks"], ["how long are leftovers good for", foodKeeps, "3 to 4 days"], ["does pumpkin pie need to be in the fridge", bakedKeeps, "3 to 4 days"], ["how long do cookies stay fresh", bakedKeeps, "2 to 3 weeks"], ["how long does bread last", bakedKeeps, "3 to 7 days"],
    ["how long to cook a 12 pound turkey", cookingTimes, "3 to 3¾ hours"], ["how long to cook prime rib", cookingTimes, "23 to 25 minutes a pound"], ["how long to thaw a 14 pound turkey", cookingTimes, "3 to 4 days"]]) assert.deepEqual(most(read(question, by)?.parts ?? []), [large], question);
  const eat = read("we eat at 5, when do i put the 14 pound turkey in", cookingTimes); assert.deepEqual(most(eat.parts), ["12:15 PM"]); assert.deepEqual(eat.clock, [7.5, 90]);
  const lines = said("how long do you cook a turkey", cookingTimes).split("\n").filter(line => line.startsWith("- ")).map(line => line.slice(2)); assert.ok(lines.length > 3); for (const line of lines) assert.equal(readLine(line)?.map(text).join(""), line);
  assert.equal(readLine("After 4 hours, throw out meat, fish and milk"), null);
});

test("what is no answer of the kitchen stays as it is", () => {
  for (const words of ["Yes. The Sun is 109 times as wide as Earth.", "No.", "Throw it away.", "Yes, that is fine.", "An hour has 60 minutes.", "Throw it away. The old lease has ended."]) assert.equal(readKitchen(words), null, words);
  const steps = drawn(reheats("how do i reheat mashed potatoes")); assert.equal(readKitchen(...steps), null);
});

test("the picture is the food that was asked about", () => {
  for (const [words, cooked, thing] of [["chicken was in the fridge 5 days raw", false, "food/chicken"], ["how long to cook a 12 pound turkey", true, "dishes/roast"], ["leftover pizza", true, "dishes/pizza"], ["left the ham out all night", false, "shelves/meat"], ["how long do eggs last", false, "food/eggs"], ["pumpkin pie", false, "dishes/pie"], ["breast milk sat out", false, "food/milk"]]) assert.equal(kitchenThing(words, cooked), `./assets/${thing}.webp`, words);
});
