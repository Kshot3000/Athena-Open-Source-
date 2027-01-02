import test from "node:test";
import assert from "node:assert/strict";
import { readSum } from "../ui/sum-answer.mjs";

const T = { bills: ["Added to your bills: Netflix, $15.49, every month. Next on January 5.","Your bills come to $1,215.49 a month, $14,585.88 a year. They are:","Paid: Rent, $1,200.00, for January 1. Next on February 1.","Without Netflix you pay $15.49 less a month, $185.88 less a year.","Netflix costs $17.99 now. That is $30.00 more a year.","Rent, $1,200.00, is due on February 1, in 30 days.","After your bills $2,782.01 a month is left, $33,384.12 a year.","Yes, it is marked as paid: Rent. Next on February 1.","Removed from your bills: Netflix. It was $215.88 a year. Undo brings it back.","I can't cancel this for you: Netflix. Say “I cancelled it” when it is done, and it leaves your bills.","Nothing more is due this week."],
invoice: ["Here is the invoice for Bob, $120.00 in all. Check it, then save it as a PDF.","One invoice is unpaid: $120.00. It is for Bob.","Invoiced this month: $120.00. None of it is paid yet."],
track: ["Written down: $30 for Target.","$30 this month: Target, today.","Your budget for food is $400 a month. I count what you tell me you spend, such as “I spent 12 dollars on lunch”.","$400 left for food this month: $0 of $400 is spent. There are 30 days to go, with today.","Weight: 180 pounds."],
table: ["You spent $617.70, in 60 lines. Money that came in is not counted.","You spent $205.70 on kroger, in 20 lines. Counted where “Description” says KROGER #412.","July 4: BIG BOAT CO, $500.00. Before that it was June 3.","The biggest purchase is BIG BOAT CO, $500.00, on July 4.","3 times with Lee, $300.00 in all.","About 2.5 times a month with Shell: 30 times over 12 months.","The most: July, with $512.50. Then June ($12.00) and May ($12.00).","On average $12.50 on fuel, over 20 rows. In all it is $250.00.","$255.50 came in, in 2 rows.","In July $2,000.00 came in, in 1 row.","120 miles in all, in 3 rows.","There is nothing on coffee in bank.csv.","Nobody: every row is marked as paid in “Paid?”.","$45.50 is still open, in 1 row:"] };
const most = (text, source) => readSum(text, source)?.parts.find(({ kind }) => kind === "most").text ?? null;

test("SUM-CARD-1: every sentence keeps its words, letter for letter, and shows one figure", () => {
  const plain = []; for (const [source, all] of Object.entries(T)) for (const text of all) { const read = readSum(text, source); if (!read) { plain.push(text.slice(0, 20)); continue; } assert.equal(read.parts.map(({ text }) => text).join(""), text); assert.equal(read.parts.filter(({ kind }) => kind === "most").length, 1, text); }
  assert.deepEqual(plain, ["I can't cancel this ", "Nothing more is due ", "Weight: 180 pounds.", "There is nothing on ", "Nobody: every row is"]);
});
test("SUM-CARD-1: the figure is the one that was asked for", () => {
  assert.equal(most("Rent, $1,200.00, is due on February 1, in 30 days.", "bills"), "on February 1"); assert.equal(most("Yes, it is marked as paid: Rent. Next on February 1.", "bills"), "Rent");
  assert.equal(most("July 4: BIG BOAT CO, $500.00. Before that it was June 3.", "table"), "July 4"); assert.equal(most("Your bills come to €20.00 + $120.00 a month, €240.00 + $1,440.00 a year. They are:", "bills"), "€20.00 + $120.00 a month");
});
test("SUM-CARD-1: what it is for, a tick for what was done, and how much of a budget is gone", () => {
  const added = readSum(T.bills[0], "bills"); assert.equal(added.name, "Netflix"); assert.equal(added.done, true); assert.equal(readSum(T.bills[3], "bills").done, undefined);
  const left = readSum("$270 left for food this month: $130 of $400 is spent. There are 30 days to go, with today.", "track"); assert.equal(left.share, .325); assert.equal(left.name, "food"); assert.equal(left.over, false);
  const over = readSum("$50 over for food this month: $450 of $400 is spent.", "track"); assert.equal(over.share, 1); assert.equal(over.over, true); assert.equal(readSum(T.table[1], "table").name, "kroger");
});
test("SUM-CARD-1: another tool's words, a list and a long text are left alone", () => {
  assert.equal(readSum("You spent $20.00, in 2 rows.", "exact"), null); assert.equal(readSum("You spent $20.00, in 2 rows.", ""), null); assert.equal(readSum(`You spent $20.00, ${"in a row ".repeat(60)}.`, "table"), null);
});
