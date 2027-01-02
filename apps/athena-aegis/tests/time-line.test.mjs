import assert from "node:assert/strict";
import test from "node:test";
import { isWhen, leadOf } from "../ui/time-line.mjs";

test("TIME-LINE-1: years, dates, days and hours are times, other words and bare numbers are not", () => {
  for (const words of ["1969", "1990s", "1914 – 1918", "44 BC", "10,000 BC", "c. 1200 BC", "19th century", "May 1940", "July 4, 1776", "4 July 1776", "Monday", "Monday morning", "Day 1", "Day One", "Day 1 (Friday)", "Weeks 1 to 4", "8:00 am", "8:15 am to 12:00 pm", "9 – 10 am", "14:30 Uhr", "Morning", "After 2 weeks", "Montag", "Tag 3", "Día 1", "Jour 2", "3. März", "2020–present"]) assert.ok(isWhen(words), words);
  for (const words of ["", "12", "1,500", "Step 1", "Paris", "3 eggs", "95 mg", "Venus", "Sunny", "Model A", "Maya", "Marching bands", "Nightlife", "50%", "$20"]) assert.ok(!isWhen(words), words);
});

test("the time of a point ends at its colon or dash, and the clock keeps its own colon", () => {
  assert.deepEqual(leadOf("1969: Apollo 11 lands"), ["1969", 6]); assert.deepEqual(leadOf("8:00 am: Coffee"), ["8:00 am", 9]); assert.deepEqual(leadOf("1914 – 1918: War"), ["1914 – 1918", 13]); assert.deepEqual(leadOf("Day 1 – Arrive"), ["Day 1", 8]);
  for (const words of ["May 1940 was hard", "Paris: lovely", "Coffee: 95 mg", "Water the plants"]) assert.equal(leadOf(words), null, words);
});
