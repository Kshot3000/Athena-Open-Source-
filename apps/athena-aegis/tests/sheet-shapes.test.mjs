import { test } from "node:test";
import assert from "node:assert/strict";
import { hasShape, leaveBlank, sheetShape } from "../ui/sheet-shapes.mjs";
import { readSheet, sheetCells, sheetPrompt } from "../ui/studio-source.mjs";

test("the sheets people ask for most have known columns, and the rest are left to her", () => {
  for (const [brief, first] of [["make a spreadsheet for a camping trip for four", "Item"], ["make a spreadsheet to track my workouts", "Day"], ["make a chore chart for the kids", "Chore"], ["spreadsheet of materials for building a deck", "Item"], ["track my monthly expenses in a spreadsheet", "Date"], ["make me a budget", "Category"], ["a meal plan spreadsheet for the week", "Day"], ["wedding guest list spreadsheet", "Guest"]])
    assert.equal(sheetShape(brief)?.columns[0], first, brief);
  for (const brief of ["make a spreadsheet comparing three phone plans", "a spreadsheet of the planets", "make a packing list with columns item, owner and weight"]) assert.equal(sheetShape(brief), null, brief);
  assert.match(sheetPrompt({ brief: "make a spreadsheet for a camping trip" }), /\| Item \| What it is for \| How many \| Packed \|/);
  assert.match(sheetPrompt({ brief: "make a spreadsheet for a camping trip", change: "add water", before: "| Item |" }), /Design a spreadsheet/);
});
test("a sheet on its side is noticed, and the owner's columns stay empty", () => {
  const shape = sheetShape("camping trip"), good = readSheet("Title: Camping\n| Item | What it is for | How many | Packed |\n|---|---|---|---|\n| Tent | Sleeping | 1 | Yes |\n| Stove | Cooking | 1 | No |");
  assert.equal(hasShape(good, shape), true);
  assert.equal(hasShape(readSheet("| Tent | Stove | Water |\n|---|---|---|\n| 1 | 2 | 3 |\n| 4 | 5 | 6 |"), shape), false);
  assert.deepEqual(leaveBlank(good, shape, "camping trip").rows.slice(1).map(row => row[3]), ["", ""]);
  assert.equal(leaveBlank({ rows: [...good.rows, good.rows[1]] }, shape, "").rows.length, 3, "a row written twice counts once");
  const chores = sheetShape("chore chart"), kids = readSheet("| Chore | Who | How often | Done |\n|---|---|---|---|\n| Dishes | Mia | Daily | |\n| Trash | John | Weekly | x |");
  assert.deepEqual(leaveBlank(kids, chores, "a chore chart for Mia and Leo").rows.slice(1).map(row => [row[1], row[3]]), [["Mia", ""], ["", ""]]);
});
test("what can be worked out is a formula", () => {
  const shape = sheetShape("shopping list spreadsheet for a party"), sheet = readSheet(`| Item | Quantity | Price each | Cost |\n|---|---|---|---|\n| Cups | 40 | | |\n| Lemons | 6 | | |\nFormula: ${shape.formula}`);
  assert.equal(sheet.formulas.length, 1); assert.match(sheetCells(sheet).cells[0][3].formula, /B2\*C2/);
});
test("sets and pieces are not added up, and a bare first line is the title", () => {
  const sheet = readSheet("Workout Tracker\n| Day | Exercise | Sets | Reps | Weight | Done |\n|---|---|---|---|---|---|\n| Monday | Squat | 4 | 8 | | |\n| Tuesday | Row | 3 | 12 | | |");
  assert.equal(sheet.title, "Workout Tracker"); assert.equal(sheetCells(sheet).total, null);
  assert.equal(readSheet("Here is your table:\n| A | B |\n|---|---|\n| x | 1 |").title, "");
});
