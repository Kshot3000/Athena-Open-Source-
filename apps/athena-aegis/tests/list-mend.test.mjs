// LIST-MEND-1: putting a list right by asking, and the talk that only sounds like it.
import test from "node:test";
import assert from "node:assert/strict";
import { SHOPPING, TODO, answerList, createLists, parseListAsk } from "../ui/lists.mjs";
import { screenInput } from "../ui/aegis-screen.mjs";

/** Milk and bread are bought and the plumber is called; the rest is open. */
function talk() {
  const kept = new Map(), storage = { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: key => kept.delete(key) };
  let n = 0, last = null; const book = createLists({ storage: () => storage, now: () => 1e12 + n, id: () => `i${n++}` });
  book.add(SHOPPING, ["milk", "eggs", "dish soap", "bread"]); book.add(TODO, ["call the plumber", "mow the lawn"]); book.start("Costco", ["paper towels", "batteries"]); book.start("Camping", ["tent", "lamp"]);
  for (const [list, words] of [[SHOPPING, /milk|bread/i], [TODO, /plumber/]]) book.done(book.things(list).filter(i => words.test(i.text)).map(i => i.id));
  const open = (list = SHOPPING) => book.open(book.find(list)).map(i => i.text);
  return { book, open, say: text => { const ask = parseListAsk(text, last, book), got = ask && answerList(ask, book, { screen: screenInput }); last = got ? { source: "list", ...got } : null; return got?.reply ?? null; } };
}

test("what was crossed off too early is open again", () => {
  for (const said of ["they were out of milk", "I didn't get the milk", "I couldn't find the milk", "oops, I didn't buy the milk", "I forgot to buy the milk", "the store was sold out of milk", "they had no milk", "milk was sold out", "I forgot the milk at the store", "bring back milk", "un-cross the milk", "the milk isn't crossed off"]) {
    const { say, open } = talk(); assert.equal(say(said), "Milk: open again on your shopping list.", said); assert.deepEqual(open(), ["Milk", "Eggs", "Dish soap"], said);
  }
  for (const said of ["I haven't called the plumber yet", "I didn't call the plumber", "I still need to call the plumber", "I forgot to call the plumber", "the plumber isn't done"]) { const { say, open } = talk(); assert.equal(say(said), "Call the plumber: open again on your to-do list.", said); assert.equal(open("to-do").length, 2, said); }
  const { say, open } = talk(); assert.equal(say("they were out of milk and bread"), "Milk and bread: open again on your shopping list."); say("undo"); assert.deepEqual(open(), ["Eggs", "Dish soap"]);
  assert.equal(say("uncheck everything"), "Milk and bread: open again on your shopping list."); assert.equal(say("uncheck everything on my camping list"), "Nothing on your Camping list is crossed off.");
});

test("right after crossing it off, it and that are enough", () => {
  for (const said of ["that's not done", "I didn't do that", "no I didn't", "actually that isn't done"]) { const { say, open } = talk(); say("I mowed the lawn"); assert.equal(say(said), "Mow the lawn: open again on your to-do list.", said); assert.deepEqual(open("to-do"), ["Mow the lawn"]); }
  const { say } = talk(); say("I got the eggs"); assert.equal(say("I didn't get it"), "Eggs: open again on your shopping list.");
});

test("what is still open is said, and what is on no list is offered", () => {
  const { say, open } = talk(); assert.equal(say("they were out of eggs"), "Eggs are still on your shopping list."); assert.equal(say("I haven't mowed the lawn yet"), "“Mow the lawn” is still on your to-do list.");
  assert.equal(say("I forgot to buy bananas"), "No, bananas are not on your shopping list. Shall I put them there?"); say("yes"); assert.ok(open().includes("Bananas"));
});

test("which list, what is crossed off, and whether it was done", () => {
  const { say, open } = talk();
  for (const said of ["which list is the tent on?", "what list did I put the tent on", "is the tent on any of my lists?", "which list has the tent"]) assert.equal(say(said), "Tent is on your Camping list.", said);
  assert.equal(say("which list is milk on"), "Milk is on your shopping list, and it is crossed off."); assert.equal(say("which list is broccoli on"), "Broccoli is on none of your lists. Shall I put it on your shopping list?"); say("yes"); assert.ok(open().includes("Broccoli"));
  assert.equal(say("what did I already buy?"), "Crossed off on your shopping list:\n- Milk\n- Bread"); assert.equal(say("what have I done on my to-do list"), "Crossed off on your to-do list:\n- Call the plumber");
  assert.match(talk().say("what did I cross off"), /Milk[^]*Call the plumber/); assert.equal(say("what's crossed off on my camping list"), "Nothing on your Camping list is crossed off.");
  assert.equal(say("did I call the plumber?"), "Yes, “Call the plumber” is crossed off on your to-do list."); assert.equal(say("did I mow the lawn"), "Not that I know of: “Mow the lawn” is still open on your to-do list.");
});

test("things and whole lists go to another list", () => {
  const moved = "I moved paper towels and batteries from your Costco list to your shopping list.";
  for (const said of ["move everything from costco to my shopping list", "merge my costco list into my shopping list", "combine my costco and shopping lists", "move my costco list to my shopping list"]) {
    const { say, open } = talk(); assert.equal(say(said), moved, said); assert.deepEqual(open("costco"), [], said); assert.equal(open().length, 4, said); say("undo"); assert.deepEqual(open("costco").sort(), ["Batteries", "Paper towels"], said); assert.equal(open().length, 2, said);
  }
  const { say, open } = talk(); assert.equal(say("move batteries from costco to shopping"), "I moved batteries from your Costco list to your shopping list.");
  assert.equal(say("copy my camping list to my costco list"), "I put tent and lamp on your Costco list."); assert.equal(open("camping").length, 2); assert.equal(say("copy the paper towels to my shopping list"), "I put paper towels on your shopping list."); assert.ok(open("costco").includes("Paper towels"));
  // The list that was named is the one it comes from.
  assert.equal(say("move eggs from my camping list to my costco list"), "I can't find eggs on your Camping list."); assert.ok(open().includes("Eggs"));
  assert.equal(say("add my camping list to my shopping list"), "I put tent and lamp on your shopping list."); assert.ok(!open().includes("My camping list"));
});

test("other words for a thing or a list", () => {
  const { say, open } = talk(); assert.equal(say("rename eggs to brown eggs"), "I changed eggs to brown eggs on your shopping list."); say("undo"); assert.equal(say("change eggs to brown eggs"), "I changed eggs to brown eggs on your shopping list."); assert.ok(open().includes("Brown eggs"));
  assert.equal(say("change the name of my costco list to warehouse"), "Your Costco list is called Warehouse now.");
});

test("talk that only sounds alike stays with her", () => {
  for (const said of ["I forgot my password", "I forgot the milk", "the bread isn't done", "is the milk done", "I forgot the name of that movie", "did I win", "they didn't have any idea", "I haven't slept yet", "put the kettle back on", "change lunch to noon", "change my name to Bob", "what have I done", "what's done", "which list has the most things", "which list is she on", "bring back the old design", "move the meeting from Monday to Tuesday", "they were out of time", "I didn't get the joke", "that's not done", "no I didn't", "merge these two files", "copy that to my notes", "rename this chat to milk", "did I pay the rent", "I couldn't find my keys"]) assert.equal(talk().say(said), null, said);
});
