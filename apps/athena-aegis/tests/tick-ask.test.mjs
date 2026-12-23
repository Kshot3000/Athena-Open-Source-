// TICK-2: what is left of a checklist is read off it, and what the owner says is done gets its tick.
import test from "node:test";
import assert from "node:assert/strict";
import { answerTicks, fits, parseTickAsk } from "../ui/tick-ask.mjs";
import { decodeConversations, encodeConversations } from "../ui/conversation-store.mjs";
import { sourceNames } from "../ui/source-names.mjs";

const PACK = "Here is what to bring:\n\n**Clothes**\n\n- [ ] Rain jacket\n- [x] Walking shoes\n- [ ] Warm socks (3 pairs)\n\n**Papers**\n\n- [ ] Passport – check that it is valid\n- [x] Tickets\n- [ ] Phone charger";
const chat = (content = PACK, title = "Lisbon in spring", asked = "packing list for lisbon with tick boxes") => ({ title, messages: [{ role: "user", content: asked }, { role: "assistant", content }] });
const said = (text, where = chat(), others) => { const got = answerTicks(text, where, others); return got && [got.head.join(" "), got.reply, got.ticks]; };
const LEFT = "- Rain jacket\n- Warm socks (3 pairs)\n- Passport – check that it is valid\n- Phone charger";

test("what is left is read off the list, however it is asked", () => {
  for (const ask of ["what do i still have to pack", "What's left?", "what is left to pack?", "what do I still need", "how many are left", "which ones are left", "so what else do i have to pack",
    "what's still open on the list", "did i pack everything", "am i done packing", "are we done?", "what's left on my packing list", "what haven't i packed yet", "Athena, what do we still have to pack?"])
    assert.deepEqual(said(ask), ["4 of 6 are left:", LEFT, []], ask);
  assert.deepEqual(said("what have i packed so far"), ["2 of 6 are ticked:", "- Walking shoes\n- Tickets", []]);
  assert.deepEqual(said("what's left", chat(PACK.replaceAll("[ ]", "[x]"))), ["Everything on the list is ticked, all 6.", "", []]);
  assert.deepEqual(said("what's left", chat("- [x] Milk\n- [ ] **Eggs** (a dozen)")), ["One thing is left: **Eggs**.", "", []]);
  assert.deepEqual(said("what's left", chat("- [ ] Milk\n- [ ] Eggs")), ["Nothing is ticked yet, so all 2 are left:", "- Milk\n- Eggs", []]);
});

test("one thing: whether it is done, and its tick when the owner says so", () => {
  assert.equal(said("have i packed the passport?")[0], "Not yet. **Passport** is still open."); assert.equal(said("did i pack my shoes yet")[0], "Yes, **Walking shoes** is ticked.");
  for (const ask of ["i packed the passport", "I've already packed my passport", "tick off the passport", "mark passport as done", "check off passport", "the passport is packed"])
    assert.deepEqual(said(ask), ["Ticked: **Passport**. 3 of 6 are left.", "", [[3, true]]], ask);
  assert.deepEqual(said("I've packed the socks and the charger"), ["Ticked: **Warm socks**, **Phone charger**. 2 of 6 are left.", "", [[2, true], [5, true]]]);
  assert.deepEqual(said("untick the tickets"), ["Open again: **Tickets**.", "", [[4, false]]]); assert.deepEqual(said("I haven't packed the tickets after all")[2], [[4, false]]);
  assert.deepEqual(said("tick off the tickets"), ["Already ticked: **Tickets**.", "", []]);
  assert.deepEqual(said("i got the eggs", chat("- [x] Milk\n- [ ] Eggs")), ["Ticked: **Eggs**. That was the last one.", "", [[1, true]]]);
  // Two fit, so nothing is guessed. The whole name decides.
  const two = chat("- [ ] Rain jacket\n- [ ] Down jacket\n- [ ] Jacket"); assert.deepEqual(said("i packed the jacket", two)[2], [[2, true]]);
  assert.deepEqual(said("tick the jacket", chat("- [ ] Rain jacket\n- [ ] Down jacket")), ["More than one thing fits: **Rain jacket**, **Down jacket**. Say the whole name, or press the box.", "", []]);
});

test("everything else goes on to her or to another part of the app", () => {
  for (const other of ["what do i have to do today", "what's left of 100 minus 30", "what do i have to do to get a passport", "i got a new phone", "i took a shower", "check the weather", "check my email", "what is left on my shopping list",
    "is the store open", "did i take my pills", "what do i still need to buy", "what have i done", "how many are left in the world", "check if passport is needed for lisbon", "is a passport required", "mark twain", ""])
    assert.equal(said(other), null, other);
  assert.equal(said("what's left", { title: "", messages: [{ role: "user", content: "hi" }, { role: "assistant", content: "Hello." }] }), null);
  // A list from long ago is not what "what's left" means now, but "what do I still have to pack" is.
  const later = chat(); for (let i = 0; i < 5; i += 1) later.messages.push({ role: "user", content: "and the weather" }, { role: "assistant", content: "Mild." });
  assert.equal(said("what's left", later), null); assert.equal(said("what do i still have to pack", later)[0], "4 of 6 are left:");
  assert.deepEqual([fits("pack", "Packing for Rome"), fits("buy", "Packing for Rome"), fits("do", "Packing for Rome")], [true, false, null]);
});

test("the next morning in a new chat she finds the list of that kind, and says which chat", () => {
  const fresh = { title: "New conversation", messages: [] }, old = chat(), soup = chat("- [ ] Leeks\n- [ ] Cream", "Soup for ten", "shopping list for soup with boxes");
  const got = answerTicks("what do i still have to pack", fresh, [soup, old]); assert.equal(got.chat, old); assert.equal(got.list.message, old.messages[1]);
  assert.equal(answerTicks("what do i still need to buy", fresh, [old, soup]).chat, soup);
  assert.equal(answerTicks("what's left", fresh, [old]), null, "nothing says which list"); assert.equal(answerTicks("i packed the passport", fresh, [old]), null);
});

test("the answer says where it comes from, also after a restart", () => {
  assert.deepEqual(sourceNames({ source: "ticks" }), [{ words: "Your checklist · on this device", target: "" }]);
  const kept = decodeConversations(encodeConversations([{ id: "a", title: "t", messages: [{ role: "user", content: "what's left", mode: "athena", ts: new Date() }, { role: "assistant", content: "One thing is left: **Eggs**.", mode: "athena", ts: new Date(), source: "ticks" }] }]).json);
  assert.ok(JSON.stringify(kept).includes('"ticks"')); assert.deepEqual(parseTickAsk("untick the milk"), { do: "open", what: "the milk" });
});
