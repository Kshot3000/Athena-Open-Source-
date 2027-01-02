import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";
import { amountOf, barsOf, dressTables, rowThing } from "../ui/table-things.mjs";
import { comparedThing } from "../ui/planned-things.mjs";

test("TABLE-THINGS-1: amounts are read as they are written, in every country's way", () => {
  for (const [text, value] of [["$1,200.50", 1200.5], ["1.200,50 €", 1200.5], ["12 104 km", 12104], ["4,879 km", 4879], ["95 mg", 95], ["~45%", 45], ["3,5 l", 3.5], ["0.25", .25], ["1,234,567", 1234567]]) assert.equal(amountOf(text)?.value, value, text);
  for (const text of ["8:30", "two", "", "5 to 7", "-3 °C", "3 hours a day"]) assert.equal(amountOf(text), null, text);
});

test("bars stand only under amounts of one kind, and start at nothing", () => {
  assert.deepEqual(barsOf("Price", ["$5", "$10", "$0"]), [.5, 1, 0]); assert.deepEqual(barsOf("Caffeine", ["95 mg", "47.5 mg"]), [1, .5]);
  assert.equal(barsOf("Size", ["500 g", "2 kg"]), null, "grams are not kilos"); assert.equal(barsOf("Price", ["$5", "€10"]), null); assert.equal(barsOf("Built", ["1889", "1931"]), null); assert.equal(barsOf("Opened", ["1889", "1931"]), null, "years");
  assert.equal(barsOf("Rank", ["1", "4"]), null); assert.equal(barsOf("Nights", ["1", "2", "3"]), null, "counted up"); assert.equal(barsOf("Price", ["$100", "$99"]), null, "nothing to see"); assert.equal(barsOf("High", ["70 °F", "35 °F"]), null, "no heat starts at nothing"); assert.equal(barsOf("Price", ["$5", ""]), null);
});

test("a row shows what it is about, where the picture is there", () => {
  for (const [words, want] of [["Mars", "worlds/mars"], ["The Moon", "worlds/moon"], ["African elephants", "toys/elephant"], ["Black tea", "food/tea"]]) { const got = rowThing(words, comparedThing); assert.equal(got, `./assets/${want}.webp`, words); assert.ok(existsSync(new URL(`../ui/${got}`, import.meta.url)), got); }
  assert.equal(rowThing("Model A", comparedThing), "");
  const table = (names, prices) => { const cell = textContent => ({ textContent, style: { setProperty(name, value) { this[name] = value; } }, classList: { had: [], add(name) { this.had.push(name); }, contains: name => name === "md-number" } }), rows = names.map((name, at) => ({ children: [cell(name), cell(prices[at])] })), heads = [cell("What"), cell("Price")], one = { dataset: {}, querySelectorAll: look => look.startsWith("tbody") ? rows : heads }, shown = [];
    dressTables({ querySelectorAll: () => [one] }, { thing: comparedThing, show: (at, words, thing) => shown.push(thing) }); return { one, shown, parts: rows.map(row => row.children[1].style["--part"]) }; };
  const drinks = table(["Coffee", "Water", "Model A"], ["$4", "$1", "$2"]); assert.equal(drinks.one.dataset.things, "true"); assert.equal(drinks.shown.length, 2); assert.deepEqual(drinks.parts, ["1.000", "0.250", "0.500"]);
  const same = table(["Model A", "Coffee", "Model B"], ["$4", "$4", "$4"]); assert.equal(same.one.dataset.things, undefined, "one of three is not enough"); assert.deepEqual(same.parts, [undefined, undefined, undefined]);
});
