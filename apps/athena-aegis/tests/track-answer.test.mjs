import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";
import { answerTrack, createTrack, parseTrackRequest } from "../ui/track.mjs";
import { readDay, readEntry, readFigure } from "../ui/track-answer.mjs";

const joined = row => row.parts.map(({ text }) => text).join(""), shape = row => row.parts.filter(({ kind }) => kind !== "mark").map(({ text }) => text);
const now = new Date(2027, 0, 1, 20), day = back => new Date(2027, 0, 1 - back, 12, 5).getTime();
const ITEMS = [[14, "weight", 186, "lb"], [0, "weight", 181.2, "lb"], [2, "sleep", 8, "h"], [1, "sleep", 6, "h"], [3, "exercise", 4, "mi", "walk"], [1, "exercise", 2.5, "mi", "run"], [1, "exercise", 25, "reps", "push-ups"], [2, "water", 16, "oz"], [1, "water", 24, "oz"], [3, "pressure", 128, "", "", { low: 82 }], [1, "pressure", 121, "", "", { low: 79 }], [1, "sugar", 98, "mg/dL"], [1, "medicine", 1, "", "vitamins"], [1, "money", 45, "$", "gas"], [1, "money", 12.5, "$", "lunch"], [1, "journal", 1, "", "Good walk at the lake with Sam."]].map(([back, kind, value, unit, text = "", more = {}], i) => ({ id: `a${i}`, kind, at: day(back), made: day(back), value, unit, text, ...more }));
const ask = said => { const book = createTrack({ now: () => now.getTime(), storage: () => ({ getItem: () => JSON.stringify({ v: 1, items: ITEMS }), setItem() {} }) }), got = answerTrack(parseTrackRequest(said, now, { raw: said, book }), book, { now }); return got.reply; };

test("BODY-CHAT-1: what she really answers is taken apart, and its parts are her sentence again", () => {
  for (const [said, thing, figure] of [
    ["how did I sleep this week", "sleep", "7 hours"], ["how did I sleep yesterday", "sleep", "6 hours"], ["how has my weight changed", "weight", "4.8 pounds less"], ["what do I weigh", "weight", "181.2 pounds"],
    ["how much water do I drink a day", "water", "About 20 ounces"], ["how much water did I drink this week", "water", "40 ounces"], ["what was my blood pressure this week", "pressure", "125 over 81"],
    ["what exercise did I do this week", "exercise", "6.5 miles and 25 push-ups"], ["how many miles did I run this week", "exercise", "2.5 miles"], ["how many times did I run this week", "exercise", "Once"],
  ]) { const text = ask(said), row = readFigure(text); assert.ok(row, `${said}: ${text}`); assert.deepEqual([row.thing, row.parts[0].text], [thing, figure], said); assert.equal(joined(row), text); assert.ok(existsSync(new URL(`../ui/assets/track/${thing}.webp`, import.meta.url))); }
});

test("BODY-CHAT-1: what is no figure stays a sentence", () => {
  for (const text of ["Written down: 7 hours of sleep.", "7 hours and 30 minutes of sleep are written down for that night already.", "There is only one weight: 180 pounds, today. With a second one I can compare.", "Changed to 7 hours.", "Nothing is written down about exercise today.", "$45 on gas this week: gas, yesterday.",
    "2 less than the 181 pounds today makes 179 pounds. Shall I write that down for today?", "Your last one, today: 185 over 121 is an emergency.", "185 over 121, today. Call 911 now if your chest hurts.", "2 entries in your journal, the first on Monday.", "You did not tell me about your pills today. I can't know more than that, so check the box before you take any."]) assert.equal(readFigure(text), null, text);
});

test("BODY-CHAT-1: a day looked back on, line by line", () => {
  const lines = ask("what did I do yesterday").split("\n").filter(line => line.startsWith("- ")).map(line => line.slice(2)), rows = lines.map(readDay);
  assert.deepEqual(rows.map(joined), lines);
  assert.deepEqual(rows.map(row => [row.thing, ...shape(row)]), [["journal", "In your journal", "“Good walk at the lake with Sam.”"], ["exercise", "You moved", "2.5 miles, run and 25 push-ups"], ["money", "You spent", "$57.50", "$45 for gas and $12.50 for lunch"], ["sleep", "You slept", "6 hours"], ["water", "You drank", "24 ounces of water"], ["medicine", "You took your vitamins", "at 12:05 pm"], ["pressure", "Blood pressure", "121 over 79"], ["sugar", "Blood sugar", "98 mg/dL"]]);
  for (const line of ["You spent $45 for gas", "You spent $45", "You spent $20 and €5: $20 for gas and €5 for lunch", "You took your vitamins at 8:00 am and your iron at 9:00 pm", "You took your look at me pills at 8:00 am"]) assert.equal(joined(readDay(line)), line); assert.deepEqual(shape(readDay("You spent $45 for gas")), ["You spent", "$45", "for gas"]); assert.deepEqual(shape(readDay("You took your vitamins at 8:00 am and your iron at 9:00 pm")), ["You took", "your vitamins at 8:00 am and your iron at 9:00 pm"]);
  assert.equal(readDay("Dentist at 3 pm"), null); assert.equal(readDay("You slept "), null);
});

test("BODY-CHAT-1: an entry of the journal has its day above it", () => {
  for (const [line, when, what] of [["Yesterday: Bad headache: all day", "Yesterday", "Bad headache: all day"], ["December 3, 2026: mood 7/10", "December 3, 2026", "mood 7/10"]]) { const row = readEntry(line); assert.deepEqual(shape(row), [when, what]); assert.equal(joined(row), line); }
  assert.equal(readEntry("Sam: bad headache"), null);
});
