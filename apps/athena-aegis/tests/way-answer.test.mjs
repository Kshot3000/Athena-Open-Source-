import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readWay, wholeWay } from "../ui/way-answer.mjs";

const SAID = [
  ["New York is 5 hours behind London. Right now it is 4:39 AM on Saturday in New York and 9:39 AM on Saturday in London.", "clocks", "5 hours"],
  ["Mumbai is 10 hours and 30 minutes ahead of New York. Right now it is 3:09 PM on Saturday in Mumbai and 4:39 AM on Saturday in New York.", "clocks", "10 hours and 30 minutes"],
  ["Chicago to New York is about 700 miles (1,150 km) in a straight line. By road it is roughly 750 to 950 miles, so about 12 to 14 hours of driving without breaks.", "arc", "about 700 miles (1,150 km)"],
  ["300 miles are about 4 hours 35 minutes of driving at 65 mph, 4 hours 50 minutes with one short stop. Traffic, snow and mountains add to it.", "plain", "4 hours 35 minutes"],
  ["About $386.66 a month for 5 years. Over that time you pay about $23,199, of which $3,199 is interest.", "bar", "About $386.66 a month"],
  ["With that pay a house for about $225,000 would fit: up to $1,867 a month for loan, property tax and insurance.", "plain", "about $225,000"],
  ["Teenagers need 8 to 10 hours in 24. Up at 7:00 AM? Then asleep between 9:00 PM and 11:00 PM.", "plain", "8 to 10 hours"],
  ["About 4 to 6 cups of plain water a day is enough for most healthy people. That's 1 to 1.5 liters.", "plain", "About 4 to 6 cups of plain water a day"],
];
test("WAY-CARD-1: each sentence has its card, letter for letter, with its figure", () => {
  for (const [text, kind, most] of SAID) { const read = readWay(text); assert.ok(read, text); assert.equal(wholeWay(read), text); assert.equal(read.kind, kind); assert.equal(read.parts.find(({ kind }) => kind === "most").text, most); if (read.thing) assert.ok(existsSync(new URL(`../ui/assets/${read.thing}.webp`, import.meta.url)), read.thing); }
});
test("WAY-CARD-1: the hands show the time of each place, and the bar the share that is interest", () => {
  const { cells } = readWay(SAID[0][0]); assert.deepEqual(cells.map(({ hands }) => hands), [[139.5, 234], [289.5, 234]]); assert.deepEqual(cells.map(({ parts }) => parts.at(-1).text), ["in New York", "in London"]); assert.ok(Math.abs(readWay(SAID[4][0]).share - 3199 / 23199) < 1e-9);
});
test("WAY-CARD-1: other sentences stay as they are", () => {
  for (const text of ["New York has the same time as Toronto.", "I need 8 to 10 hours.", "It is about 5 miles away.", "You need about 3 cups of flour."]) assert.equal(readWay(text), null, text);
});
