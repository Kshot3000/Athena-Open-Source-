import test from "node:test";
import assert from "node:assert/strict";
import { piecesNext, sheetNext } from "../ui/studio-talk.mjs";

const budget = () => ({ rows: [["Category", "Planned", "Actual", "Left"], ["Food", "", "", ""], ["Utilities", "", "", ""], ["Rent", "", "", ""], ["Groceries", "", "", ""], ["Insurance", "", "", ""]], formulas: [{ column: 3, left: 1, op: "-", right: 2 }] });

test("a budget is filled in, changed and asked by talking", () => {
  let sheet = budget(), title = "Family Budget";
  const before = JSON.stringify(sheet);
  for (const [ask, want] of [
    ["what's the total", /^There is nothing to add up yet/], ["make the rent 1400", /^Rent is 1,400 under Planned now\. The total is 1,400\. 4 rows have no figure yet\.$/],
    ["groceries are 600 and utilities 220", /^Groceries 600 and Utilities 220, under Planned\. The total is 2,220\./], ["we spent 550 on groceries", /^Groceries is 550 under Actual now\./],
    ["how much is left", /^550 is spent of the 2,220 planned, so 1,670 is left\.$/], ["what did we put for rent", /^Rent: Planned 1,400\.$/],
    ["add a column for what we really spent", /has a column for that already: “Actual”/], ["add a column for due dates", /^I added the column “Due dates”\.$/], ["delete the due dates column", /^I took out the column “Due dates”\.$/],
    ["add pets 50", /^I added Pets with 50\./], ["add Netflix at 15 dollars and gym 30", /^I added Netflix with 15 and Gym with 30\./], ["add 25 to pets", /^Pets is 75 now\.$/], ["remove insurance", /^I took out “Insurance”\.$/],
    ["what costs the most", /^Rent, with 1,400\.$/], ["rename food to eating out", /^“Food” is called “Eating out” now\.$/], ["call it Our 2027 budget", /^It is called “Our 2027 budget” now\.$/],
    ["make the car 300", /^There is no row for car\. Say “add car 300”/], ["biggest first", /^Sorted by Planned\.$/],
  ]) { const now = sheetNext(ask, { title, sheet }); assert.match(now?.answer ?? "", want, ask); if (now.sheet) sheet = now.sheet; if (now.title) title = now.title; }
  assert.equal(title, "Our 2027 budget");
  assert.deepEqual(sheet.rows.map(row => row.slice(0, 3).join("|")), ["Category|Planned|Actual", "Rent|1400|", "Groceries|600|550", "Utilities|220|", "Pets|75|", "Gym|30|", "Netflix|15|", "Eating out||"]);
  assert.deepEqual(sheet.formulas, [{ column: 3, left: 1, op: "-", right: 2 }], "what is left is still worked out after a column came and went");
  assert.equal(JSON.stringify(budget()), before);
});

test("the sheet she was handed is never touched, only the new one", () => {
  const sheet = budget(), was = JSON.stringify(sheet); for (const ask of ["make the rent 5", "add pets 50", "remove food", "add a column for notes", "biggest first", "rename food to eating out"]) sheetNext(ask, { title: "", sheet });
  assert.equal(JSON.stringify(sheet), was);
});

test("what needs writing goes to her model with the sheet, and other talk is left alone", () => {
  const work = { title: "Family Budget", sheet: budget() };
  assert.deepEqual(sheetNext("make the numbers whole", work), { change: "make the numbers whole" }); assert.deepEqual(sheetNext("add a percent column", work), { change: "add a percent column" });
  for (const ask of ["add milk to my shopping list", "what's the weather", "remind me to pay rent at 5", "what is a budget", "add a chart", "make a poem about it", "is this a good budget?", "rent is too high", "thanks", ""]) assert.equal(sheetNext(ask, work), null, ask);
});

test("slides and documents: one is taken out, renamed, or changed in its tone", () => {
  const work = { kind: "slides", title: "Volcanoes", pieces: ["What is a volcano", "Types of volcanoes", "Famous eruptions", "Living near one"].map(heading => ({ heading })) }, say = ask => piecesNext(ask, work);
  assert.equal(say("how many slides are there").answer, "5 slides, with the title.");
  assert.deepEqual(say("remove the last slide"), { answer: "I took out the slide “Living near one”.", drop: 3 }); assert.equal(say("delete the slide about famous eruptions").drop, 2); assert.equal(say("remove the types of volcanoes slide").drop, 1); assert.equal(say("remove slide 3").drop, 1);
  assert.match(say("remove slide 1").answer, /is the title/); assert.equal(say("change the title to Mountains of Fire").title, "Mountains of Fire");
  for (const ask of ["make it shorter", "shorter"]) { const now = say(ask); assert.equal(now.at, null); assert.match(now.change, /Use fewer words than before, and no new facts\.$/); }
  assert.equal(say("make slide 2 simpler").at, 0); assert.deepEqual(say("make it more fun for kids"), { change: "make it more fun for kids", at: null }); assert.deepEqual(say("add a date to slide 3"), { change: "Add this: a date.", at: 1 });
  for (const ask of ["make me a sandwich", "thanks", "what's the weather", "remind me to call mom at 5", "make a slide about lava"]) assert.equal(say(ask), null, ask);
  assert.equal(piecesNext("make it shorter", { kind: "slides", pieces: [] }), null);
});
