import assert from "node:assert/strict";
import test from "node:test";
import { readMoney, readSentence, worth } from "../ui/money-answer.mjs";

const joined = row => row.parts.map(({ text }) => text).join(""), shape = row => Object.fromEntries(row.parts.filter(({ kind }) => kind !== "mark").map(({ kind, text }) => [kind, text]));

test("MONEY-CHAT-1: each kind of line is taken apart, and its parts are the line again", () => {
  for (const [source, line, want] of [
    ["bills", "Rent, $1,200.00, January 1", { name: "Rent", price: "$1,200.00", when: "January 1" }],
    ["bills", "Strom, 84,50\u00a0€, late", { name: "Strom", price: "84,50\u00a0€", when: "late" }],
    ["bills", "Car, house and dog, $12.00, every 6 months", { name: "Car, house and dog", price: "$12.00", when: "every 6 months" }],
    ["invoice", "Tom, €20.00", { name: "Tom", price: "€20.00" }], ["invoice", "Ana, R$\u00a01.200,00, late", { name: "Ana", price: "R$\u00a01.200,00", when: "late" }],
    ["track", "Home and bills: $900", { name: "Home and bills", price: "$900" }], ["track", "Yesterday: $45 for gas", { when: "Yesterday", price: "$45", name: "gas" }], ["track", "Yesterday: $45", { name: "Yesterday", price: "$45" }],
    ["track", "Food: $50 left this week, $30 of $80 spent", { name: "Food", price: "$50 left", when: "this week, $30 of $80 spent" }], ["track", "Gas: nothing left this month, $60 of $60 spent", { name: "Gas", price: "nothing left", when: "this month, $60 of $60 spent" }],
    ["table", "Food: $300.00 (30%)", { name: "Food", price: "$300.00", when: "30%" }], ["table", "January 2026: 120 miles", { name: "January 2026", price: "120 miles" }], ["table", "January 5: Shell, $45.00", { when: "January 5", name: "Shell", price: "$45.00" }],
  ]) { const row = readMoney(line, source); assert.ok(row, line); assert.deepEqual(shape(row), want); assert.equal(joined(row), line); }
  const over = readMoney("Food: $20 over this week, $100 of $80 spent", "track"); assert.deepEqual([over.over, over.amount, over.of], [true, 100, 80]);
});

test("MONEY-CHAT-1: what is not about money stays as she said it", () => {
  for (const [source, line] of [["track", "Yesterday: 3 miles, run"], ["track", "Yesterday: slept badly"], ["track", "Monday: aspirin"], ["bills", "Rent"], ["table", "January 5: Shell"], ["calendar", "Rent, $5.00"]]) assert.equal(readMoney(line, source), null, line);
  for (const text of ["Marked as paid, $139.50: Phone and Electricity. Say “undo that” if one is wrong.", "Late, $84.50: Electricity, $84.50, January 1.", "Nothing is due today.", "Written down: $45 for gas."]) assert.equal(readSentence(text, "bills"), null, text);
});

test("MONEY-CHAT-1: a sentence of bills is its head and its rows, word for word", () => {
  for (const [source, text, head, names, kind] of [
    ["bills", "Due today, $139.50: Electricity, $84.50, late; Phone, $55.00, January 1.", "Due today, $139.50:", ["Electricity", "Phone"], "owed"],
    ["bills", "Your bills come to $1,315.49 a month, $15,785.88 a year. They are: Rent, $1,200.00, every month; Car insurance, $600.00, every 6 months.", "Your bills come to $1,315.49 a month, $15,785.88 a year. They are:", ["Rent", "Car insurance"], "owed"],
    ["bills", "Your bills come to $9.00 a month, $108.00 a year. The largest, counted by the month: Rent ($5.00), Gas ($3.00), and Milk ($1.00).", "Your bills come to $9.00 a month, $108.00 a year. The largest, counted by the month:", ["Rent", "Gas", "Milk"], "sum"],
    ["bills", "Counted by the month: Rent, $5.00; Gas, $3.00.", "Counted by the month:", ["Rent", "Gas"], "sum"],
    ["invoice", "2 invoices are unpaid: €20.00 + $120.00. They are: Sarah Lee, $120.00; Tom, €20.00.", "2 invoices are unpaid: €20.00 + $120.00. They are:", ["Sarah Lee", "Tom"], "owed"],
  ]) {
    const got = readSentence(text, source); assert.equal(got.head, head); assert.deepEqual(got.rows.map(({ name }) => name), names); assert.equal(`${got.head} ${got.rows.map(row => joined(row) + row.end).join("")}`, text); assert.equal(got.rows[0].kind, kind);
  }
});

test("MONEY-CHAT-1: an amount is worth what it says, however it is written", () => {
  for (const [text, want] of [["$1,200.00", 1200], ["1.200,00 €", 1200], ["¥1,200", 1200], ["$900", 900], ["$45.5", 45.5], ["-$3.20", -3.2], ["120 miles", 120]]) assert.equal(worth(text), want, text);
});
