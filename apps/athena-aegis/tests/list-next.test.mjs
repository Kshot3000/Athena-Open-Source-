// LIST-NEXT-1: the short sentence after a list was named, held as whole talks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { answerList, createLists, parseListAsk } from "../ui/lists.mjs";
import { packingList } from "../ui/family-help.mjs";

const now = new Date(2026, 11, 31, 10);
/** Null is what goes on to other tools; her model's answer then ends the talk about the list. */
function talk(rows, taken = () => false) {
  const kept = new Map(); let n = 0, said = null; const book = createLists({ storage: () => ({ getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: key => kept.delete(key) }), now: () => now.getTime() + n, id: () => `i${n++}` });
  for (const [words, want] of rows) {
    const ask = parseListAsk(words, said, book, { now, taken }); if (want === null) { assert.equal(ask, null, words); said = null; continue; }
    assert.ok(ask, `${words}: not read`); const got = answerList(ask, book, {}); assert.match(got.reply, want, words); said = { source: "list", list: got.list, named: got.named ?? [], asking: got.asking };
  }
  return book;
}

test("a to-do list goes on with \"and\"", () => {
  talk([["add call the plumber to my to do list", /call the plumber/], ["and mow the lawn", /^I put “mow the lawn” on your to-do list/], ["then pay the rent", /pay the rent/], ["plus buy stamps", /“buy stamps” on your to-do list/], ["how many things is that", /^4 things are on your to-do list\.$/], ["I did the first one", /^Done: call the plumber/], ["how many are left", /^3 things are on your to-do list, and 1 thing crossed off\.$/], ["and what's the weather", null]]);
  for (const other of ["and turn off the lights", "and tomorrow", "and text me", "also how are you", "then what"]) talk([["add call the plumber to my to do list", /plumber/], [other, null]]);
  talk([["add call the plumber to my to do list", /plumber/], ["and call Sam", null]], words => /call Sam/.test(words));
});

test("a list of one's own", () => {
  const book = talk([["start a packing list for our trip to Florida", /^Your Packing for Florida list is ready/], ["sunscreen, towels", /sunscreen and towels/], ["add chargers too", /chargers/], ["and flip flops", /^I put flip flops on your Packing for Florida list/], ["what's on the packing list", /4 things/], ["copy it to my shopping list", /on your shopping list\.$/], ["rename it to beach", /^Your shopping list keeps its name/],
    ["what's on the packing list", /4 things/], ["rename it to beach trip", /called Beach trip now/], ["clear it", /empty now/], ["undo that", /back on your Beach trip list/], ["and tomorrow", null], ["what's on the beach trip list", /4 things/], ["delete the list", /^Your Beach trip list is gone/]]);
  assert.equal(book.names().length, 2);
});

test("starting a list is one's own, asking for one is hers to write", () => {
  assert.equal(packingList("start a packing list for a weekend at the beach"), null); assert.ok(packingList("what should I pack for a weekend at the beach"));
  talk([["make a packing list for our trip to Florida", null], ["start a list for you", null]]);
});
