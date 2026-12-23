// LISTS-6: a list in the owner's own order, and the shelves of their own shop.
import test from "node:test";
import assert from "node:assert/strict";
import { AISLES } from "../ui/list-aisles.mjs";
import { FIRST, LAST, LISTS_KEY, SHOPPING, TODO, answerList, answerWhich, createLists, listsForModel, parseListRequest, readLists } from "../ui/lists.mjs";
import { screenInput } from "../ui/aegis-screen.mjs";

function desk({ step = 1 } = {}) {
  const kept = new Map(), storage = { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: key => kept.delete(key) }; let at = Date.UTC(2026, 11, 23), n = 0, last = null;
  const make = () => createLists({ storage: () => storage, now: () => at += step, id: () => `i${++n}` }), book = make();
  const say = (text, about = last) => { const ask = parseListRequest(text, book, about), got = ask && answerList(ask, book, { screen: screenInput }); last = got?.list ?? null; return got?.reply ?? null; };
  const order = (list = TODO) => book.walk(list).map(i => i.text), id = (text, list = TODO) => book.things(list).find(i => i.text.toLowerCase().includes(text)).id;
  return { kept, book, say, order, id, make };
}
const four = () => { const it = desk(); it.book.add(TODO, ["Stamps", "Call Sam", "Lamp", "Plants"]); return it; };

test("a thing goes where the owner puts it, and back", () => {
  const { book, order, id, make } = four();
  assert.ok(book.place([id("sam")], { end: "first" })); assert.deepEqual(order(), ["Call Sam", "Stamps", "Lamp", "Plants"]);
  assert.ok(book.place([id("plants")], { before: id("stamps") })); assert.deepEqual(order(), ["Call Sam", "Plants", "Stamps", "Lamp"]);
  assert.ok(book.place([id("sam"), id("stamps")], { after: id("lamp") })); assert.deepEqual(order(), ["Plants", "Lamp", "Call Sam", "Stamps"]);
  assert.equal(book.undo().words, "Everything is back where it was."); assert.deepEqual(order(), ["Call Sam", "Plants", "Stamps", "Lamp"]);
  // What is written next goes to the end, and a restart changes nothing.
  book.place([id("sam")], { end: "last" }); book.add(TODO, ["Dentist"]); assert.equal(order().at(-1), "Dentist"); assert.deepEqual(make().walk(TODO).map(i => i.text), order());
  assert.equal(book.place([id("dentist")], { end: "last" }), false, "it is there already"); assert.equal(book.place([id("sam")], { before: id("sam") }), false); assert.equal(book.place(["nothing"], { end: "first" }), false);
});

test("putting things between the same two again and again keeps their order", () => {
  const { book, order, id } = four();
  for (let i = 0; i < 200; i++) assert.ok(book.place([id(i % 2 ? "lamp" : "plants")], { after: id("stamps") }), String(i));
  assert.deepEqual(order(), ["Stamps", "Lamp", "Plants", "Call Sam"]); assert.equal(new Set(book.open(TODO).map(i => i.place ?? i.at)).size, 4);
});

test("only what was moved carries a place, and nonsense in it is left out", () => {
  const { kept, book, id } = four(); assert.ok(!/place/.test(kept.get(LISTS_KEY))); book.place([id("sam")], { end: "first" });
  const raw = JSON.parse(kept.get(LISTS_KEY)); assert.deepEqual(raw.items.filter(i => i.placed).map(i => i.text), ["Call Sam"]);
  const read = readLists(JSON.stringify({ v: 1, items: [{ id: "a", list: SHOPPING, text: "Milk", at: 5, placed: 9, place: "x", shelf: "roof" }], shelves: [{ id: "milk", shelf: "The roof", at: 3 }, { id: "", shelf: "Bakery", at: 3 }, { id: "tea", shelf: "Bakery", at: 3 }] }));
  assert.deepEqual(read.items[0], { id: "a", list: SHOPPING, text: "Milk", at: 5, done: 0, changed: 5, ticked: 5, place: 5, placed: 9 }); assert.deepEqual(read.shelves, [{ id: "tea", shelf: "Bakery", at: 3 }]);
});

test("the shopping list follows the shelves, until the owner says where a thing is", () => {
  const { book, say, order, id } = desk(), bakery = AISLES.findIndex(each => each.name === "Bakery"); book.add(SHOPPING, ["milk", "bananas", "bread", "dragon powder"]);
  assert.deepEqual(order(SHOPPING), ["Bananas", "Bread", "Milk", "Dragon powder"]); assert.equal(book.aisle({ text: "dragon powder" }), -1);
  assert.ok(book.place([id("dragon", SHOPPING)], { aisle: bakery })); assert.deepEqual(order(SHOPPING), ["Bananas", "Bread", "Dragon powder", "Milk"]);
  // It holds for the word, with another amount too, and undo unlearns it.
  assert.equal(book.aisle({ text: "2 cans dragon powder" }), bakery); book.undo(); assert.equal(book.aisle({ text: "dragon powder" }), -1); assert.deepEqual(order(SHOPPING), ["Bananas", "Bread", "Milk", "Dragon powder"]);
  assert.equal(say("put the dragon powder before the bread"), "Dragon powder is right before bread on your shopping list now. I keep that for next time."); assert.deepEqual(order(SHOPPING), ["Bananas", "Dragon powder", "Bread", "Milk"]);
  // First and last are for this time only, and end when it is bought.
  assert.equal(say("put milk first"), "Milk is first on your shopping list now."); assert.equal(book.aisle(book.things(SHOPPING).find(i => i.text === "Milk")), FIRST); assert.equal(order(SHOPPING)[0], "Milk");
  book.done([id("milk", SHOPPING)]); book.add(SHOPPING, ["milk"]); assert.equal(order(SHOPPING).at(-1), "Milk"); assert.equal(book.aisle({ text: "x", shelf: "last" }), LAST);
  assert.match(say("sort my shopping list alphabetically"), /follows the shelves of a shop/); assert.match(listsForModel("what can I cook with my shopping list?", book, screenInput) ?? "", /Bananas[\s\S]*Dragon powder[\s\S]*Bread/);
});

test("said in plain words", () => {
  const { book, say, order } = four();
  const said = [["move call Sam to the top", "“Call Sam” is first on your to-do list now.", "Call Sam, Stamps, Lamp, Plants"], ["put it back", "Call Sam: back where it was.", "Stamps, Call Sam, Lamp, Plants"],
    ["move the lamp to the top of my to-do list", "“Lamp” is first on your to-do list now.", "Lamp, Stamps, Call Sam, Plants"], ["make stamps last", "“Stamps” is last on your to-do list now.", "Lamp, Call Sam, Plants, Stamps"],
    ["move the plants up", "“Plants” is number 2 of 4 on your to-do list now.", "Lamp, Plants, Call Sam, Stamps"], ["move the plants up one", "“Plants” is first on your to-do list now.", "Plants, Lamp, Call Sam, Stamps"], ["move the plants up", "“Plants” is first on your to-do list already.", "Plants, Lamp, Call Sam, Stamps"],
    ["put stamps before call Sam", "“Stamps” is right before “Call Sam” on your to-do list now.", "Plants, Lamp, Stamps, Call Sam"], ["move the second one to the bottom", "“Lamp” is last on your to-do list now.", "Plants, Stamps, Call Sam, Lamp"],
    ["sort my to-do list alphabetically", "Your to-do list is in alphabetical order now.", "Call Sam, Lamp, Plants, Stamps"], ["add book the dentist to the top of my to-do list", "I put “book the dentist” on your to-do list. It is first.", "Book the dentist, Call Sam, Lamp, Plants, Stamps"],
    ["add water the lawn to my to-do list", "I put “water the lawn” on your to-do list.", "Book the dentist, Call Sam, Lamp, Plants, Stamps, Water the lawn"], ["put it at the top", "“Water the lawn” is first on your to-do list now.", "Water the lawn, Book the dentist, Call Sam, Lamp, Plants, Stamps"],
    ["move the piano to the top of my to-do list", "I can't find piano on your to-do list.", "Water the lawn, Book the dentist, Call Sam, Lamp, Plants, Stamps"]];
  for (const [text, reply, now] of said) { assert.equal(say(text), reply, text); assert.equal(order().join(", "), now, text); }
  assert.equal(book.names().length, 2, "“the top of my to-do” is not a list of its own");
  // Two that fit: she asks, and does with the answer what was asked.
  book.add(SHOPPING, ["brown rice", "white rice", "eggs"]); const ask = parseListRequest("put the rice first on my shopping list", book), got = answerList(ask, book); assert.match(got.reply, /Which one is “rice”/);
  assert.equal(answerList(answerWhich("the white one", got.asking, book), book).reply, "White rice is first on your shopping list now.");
});

test("what is not about a list stays with her", () => {
  const { say } = four();
  for (const text of ["move the meeting after lunch", "move my dentist appointment up", "put the kettle on", "move dentist to the end of the day", "scroll to the top", "put the laundry in the dryer first", "sort my downloads by name", "make the title first", "move milk before dinner", "add 5 to the end of the number", "who is first on the list of presidents", "put on some music first"]) assert.equal(say(text, null), null, text);
});
