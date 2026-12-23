import { test } from "node:test";
import assert from "node:assert/strict";
import { usedEarlier } from "../ui/earlier-chats.mjs";

test("only what her answer leans on stands under it", () => {
  const s = text => ({ text }), party = s("The birthday party is on Saturday under the big umbrella"), maya = s("My sister Maya flies to Lisbon on the 14th of March"), job = s("I lost my job on Monday");
  assert.deepEqual(usedEarlier([maya], "Maya flies to Lisbon on the 14th of March.", "when does my sister fly?"), [maya]);
  assert.deepEqual(usedEarlier([party], "Yes, take an umbrella, it will rain.", "do I need an umbrella tomorrow"), []);
  assert.deepEqual(usedEarlier([job], "Pay the credit card first, because 24% costs you the most.", "should i pay off my credit card or save"), []);
  assert.deepEqual(usedEarlier([job], "Keep a little back first, since you lost your job.", "should i pay off my credit card or save"), [job]);
  assert.deepEqual(usedEarlier([], "Hello.", "hi"), []);
});
