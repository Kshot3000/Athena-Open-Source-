// BOXES-1: lists that came as one lump, and tick boxes that were asked for.
import test from "node:test";
import assert from "node:assert/strict";
import { openLists, wantsBoxes, withBoxHint } from "../ui/list-repair.mjs";
import { boxesOf } from "../ui/markdown.mjs";

test("a list in one lump is opened up, word for word", () => {
  // Her small model on the owner's PC, 23 December 2026.
  const lump = "-Medicine and chargers: insulin, phone charger. -Clothing: light layers, shoes. -Papers: passport, tickets.";
  assert.equal(openLists(lump), "- Medicine and chargers: insulin, phone charger.\n- Clothing: light layers, shoes.\n- Papers: passport, tickets.");
  assert.equal(boxesOf(openLists(lump, { boxes: true })).length, 3);
  assert.equal(openLists("Here is your list for Rome: - Passport - Tickets - Sun hat"), "Here is your list for Rome:\n\n- Passport\n- Tickets\n- Sun hat");
  assert.equal(openLists("-Milk\n-Eggs"), "- Milk\n- Eggs"); assert.equal(openLists("- [ ] Milk - [ ] Eggs - [x] Bread"), "- [ ] Milk\n- [ ] Eggs\n- [x] Bread");
});

test("what is no list stays as it is", () => {
  for (const text of ["Rome - Paris - Nice is the way - as the crow flies.", "It is well-known - and I mean it - that this works.", "```\nls -La -Rf -Tq -X\n```", "Monday: rain - 5 degrees - windy", "-5 degrees", "- One\n- Two", "2 - 1 = 1", "A **bold - word** here", "", "Use -V to see it."]) assert.equal(openLists(text), text, text);
  assert.equal(openLists(openLists("-Milk -Eggs -Bread")), "- Milk\n- Eggs\n- Bread", "twice is the same");
});

test("boxes stand before each thing when they were asked for", () => {
  assert.equal(openLists("**Clothes**\n- Shirts\n- [x] Socks\n  - long ones\n\nHave fun!", { boxes: true }), "**Clothes**\n- [ ] Shirts\n- [x] Socks\n  - [ ] long ones\n\nHave fun!");
  assert.equal(openLists("- **Clothes**\n  - Shirts", { boxes: true }), "- **Clothes**\n  - [ ] Shirts", "a heading is nothing to tick");
  assert.equal(openLists("- Shirts"), "- Shirts");
  for (const text of ["packing list for rome with tick boxes", "make me a checklist for moving house", "a cleaning list I can tick off", "with check boxes please", "todo list as boxes"]) assert.ok(wantsBoxes(text), text);
  for (const text of ["packing list for rome", "what is a checkbox", "how do I add tick boxes in Word", "check off milk", "box office hits", "why is my checkbox not checked in react"]) assert.ok(!wantsBoxes(text), text);
  const sent = withBoxHint([{ role: "user", content: "a checklist for the move" }], "a checklist for the move"); assert.match(sent[0].content, /^a checklist for the move\n\n\(Write it as a list to tick off/);
  const plain = [{ role: "user", content: "hi" }]; assert.equal(withBoxHint(plain, "hi"), plain);
});
