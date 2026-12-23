// ASK-PART-1: a question about words marked in an answer.
import test from "node:test";
import assert from "node:assert/strict";
import { inQuotes, markedIn, placePart } from "../ui/ask-part.mjs";

test("the bar stands by the words and whole in the window", () => {
  const bar = { width: 250, height: 44 }, room = { width: 1396, height: 889 };
  assert.deepEqual(placePart({ left: 600, right: 700, top: 400, bottom: 424 }, bar, room), { x: 525, y: 348 });
  assert.equal(placePart({ left: 600, right: 700, top: 20, bottom: 44 }, bar, room).y, 52, "below when there is no room above"); assert.equal(placePart({ left: 600, right: 700, top: 400, bottom: 424 }, bar, room, { below: true }).y, 432, "a phone has its own bar above");
  assert.equal(placePart({ left: 0, right: 10, top: 400, bottom: 424 }, bar, room).x, 8); assert.equal(placePart({ left: 1390, right: 1396, top: 400, bottom: 424 }, bar, room).x, 1396 - 250 - 8); assert.equal(placePart({ left: 600, right: 700, top: 10, bottom: 885 }, bar, room).y, 889 - 44 - 8);
});

test("the words over the Ask bar are one line", () => {
  assert.equal(inQuotes(" two\n lines "), "“two lines”"); const long = inQuotes("many words ".repeat(40)); assert.ok(long.length <= 162); assert.match(long, /words…”$|many…”$/);
});

test("nothing marked is nothing to ask about", () => {
  assert.equal(markedIn(null, null), ""); assert.equal(markedIn({ rangeCount: 0 }, null), ""); assert.equal(markedIn({ rangeCount: 1, isCollapsed: true }, null), "");
});
