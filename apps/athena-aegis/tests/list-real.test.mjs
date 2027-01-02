// LIST-REAL-1: lists and to-dos as people live with them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { isGrocery } from "../ui/list-aisles.mjs";
import { listApart, listReal, listWords } from "../ui/list-real.mjs";
import { answerList, createLists, lower, parseListAsk } from "../ui/lists.mjs";
import { asTyped } from "../ui/typing.mjs";

/** A chat about lists: each sentence is read as the app reads it, and gives her answer, or "-" for her model. */
function chat(filled = {}) {
  const held = new Map(), book = createLists({ storage: () => ({ getItem: key => held.get(key) ?? null, setItem: (key, value) => held.set(key, value), removeItem: key => held.delete(key) }) });
  for (const [name, items] of Object.entries(filled)) book.start(name, items);
  let messages = [];
  const say = text => {
    let said = asTyped(text); const before = messages.at(-1), last = before?.list && book.nameOf(before.list) ? before.list : null; said = listWords(said, { book, last }) ?? said;
    const parse = words => parseListAsk(words, before, book), ask = listReal(said, { book, last, named: before?.named ?? [], asking: before?.asking ?? null, fresh: !messages.length, parse }) ?? listApart(parse(said)), got = ask && answerList(ask, book);
    messages.push({ role: "user", content: text }, got ? { role: "assistant", source: "list", content: got.reply, list: got.list, named: got.named, asking: got.asking } : { role: "assistant", content: "-" }); return got?.reply ?? "-";
  };
  return { book, say, anew: text => { messages = []; return say(text); }, on: name => book.open(book.find(name)).map(item => item.text) };
}
const runs = ({ say }, rows) => { for (const [said, want] of rows) assert.match(say(said), want, said); };

test("two things to do in one sentence are two things", () => {
  const c = chat(); runs(c, [["add call the bank and mow the lawn to my to do list", /“call the bank” and “mow the lawn”/], ["add water the plants, feed the cat and take the car to the shop to my todo list", /“water the plants”, “feed the cat” and “take the car to the shop”/], ["put laundry and dishes on my to do list", /“laundry” and “dishes”/], ["add wash and fold the laundry to my to do list", /“wash and fold the laundry”/], ["add pick up mom and take her home to my to do list", /“pick up mom and take her home”/], ["add dinner with Ann and Bob to my to do list", /“dinner with Ann and Bob”/]]);
  const d = chat(); d.say("put milk and call mom on my list"); assert.deepEqual([d.on("shopping"), d.on("to do")], [["Milk"], ["Call mom"]]);
  d.say("add gift wrap to both my shopping and christmas list"); assert.deepEqual([d.on("shopping"), d.on("christmas")], [["Milk", "Gift wrap"], ["Gift wrap"]]);
});

test("done, not done, and no longer needed", () => {
  const c = chat({ "to do": ["call the bank", "pay the water bill", "renew passport", "fix the fence", "book flights", "clean the garage"] });
  runs(c, [["i called the bank", /^Done: call the bank\. 5/], ["i paid the water bill yesterday", /^Done: pay the water bill/], ["wait no we didnt pay it", /open again/], ["the passport thing is done", /^Done: renew passport/], ["actually its not done yet", /^Renew passport: open again/], ["i dont need to fix the fence anymore", /^I took fix the fence off/], ["whats the next thing on my list", /^First on your to-do list: pay the water bill/], ["make booking flights the top priority", /“Book flights” is first/], ["add buy stamps, its urgent", /“buy stamps”.* It is first/], ["whats the most important thing on my to do list", /: buy stamps\./], ["what did i get done today", /^Crossed off today: “Call the bank”/], ["delete everything thats done from my to do list", /^I cleared 1 thing/]]);
  assert.equal(listWords("move clean the garage to saturday", { book: c.book }), "remind me saturday to clean the garage");
  // Only what stands on a list.
  for (const said of ["i finished my homework", "i called my mom", "the meeting is done", "i bought a new car yesterday", "whats the most important thing in life"]) assert.equal(c.anew(said), "-", said);
});

test("everything but, only, and the first two", () => {
  const c = chat({ shopping: ["ham", "cheese", "buns", "chips", "milk"] });
  runs(c, [["i found the ham but couldnt find the chips", /^Done: ham\..*Chips are still on/], ["got everything except the milk", /^Done: .*cheese/]]); assert.deepEqual(c.on("shopping"), ["Milk"]);
  const d = chat({ shopping: ["ham", "cheese", "buns", "chips", "milk"], "Packing for Rome": ["hat", "towel", "passport"] });
  runs(d, [["i packed everything except the hat", /^Done: towel and passport/], ["take ham and cheese off my shopping list", /I took/], ["keep only the milk", /2 things off your shopping list|off your shopping list/]]); assert.deepEqual(d.on("shopping"), ["Milk"]);
  const e = chat({ shopping: ["ham", "eggs"] }); runs(e, [["whats on my shopping list", /2 things/], ["take off the first one", /I took/], ["add a gallon of milk and take off bread", /a gallon of milk.*I can't find bread/]]);
});

test("in the shop", () => {
  const c = chat({ shopping: ["milk", "eggs", "ground beef", "dish soap"], "Hardware store": ["screws", "wood glue"] });
  runs(c, [["i'm at the store, what do i need", /^Your shopping list has 4 things/], ["were at walmart what do we need", /^Your shopping list/], ["what do i need from the hardware store", /^Your Hardware store list/], ["what do i need from the meat department", /: ground beef\./], ["is there anything else from the dairy section", /: milk and eggs\./], ["anything from the bakery section", /^Nothing on your shopping list/], ["what will my groceries cost", /^I don't know the prices/], ["do i have milk on there", /^Yes, milk/], ["when did i add milk", /^Today at .*Milk is on your shopping list/]]);
  for (const said of ["what do i need at the airport", "im going to work, what do i need", "what do i need from you"]) assert.equal(c.anew(said), "-", said);
});

test("what is only told is offered, and a yes writes it down", () => {
  for (const [said, what] of [["the kids want cookies and chips", "cookies and chips"], ["my wife says we need eggs", "eggs"], ["Sarah wants strawberries", "strawberries"], ["the milk went bad", "milk"], ["i need to get a birthday card for mom", "a birthday card for mom"], ["i need to buy new running shoes", "new running shoes"]]) { const c = chat(); assert.equal(c.say(said), `Shall I put ${what} on your shopping list?`, said); assert.deepEqual(c.on("shopping"), []); c.say("yes"); assert.ok(c.on("shopping").length, said); }
  for (const said of ["my daughter wants a puppy", "my husband wants green", "she wants dark blue walls", "my dog wants chicken", "i need to buy a house", "i need to get a job", "my son wants to bake a cake", "the water is turned off", "who wants juice?", "i need to buy a present for my wife", "the milk smells funny, can i still drink it"]) assert.equal(chat().say(said), "-", said);
});

test("put there the way it is said", () => {
  for (const [said, want] of [["add diapers size 4 and wipes", "Diapers size 4, Wipes"], ["add a case of water and two bags of ice for saturday", "A case of water, Two bags of ice"], ["add dog food, the big bag", "Dog food (the big bag)"], ["add cheese, actually make that cheddar", "Cheddar"], ["on my shopping list put lemons", "Lemons"], ["shopping list add limes", "Limes"], ["were out of milk", "Milk"], ["ran out of coffee this morning", "Coffee"], ["we need eggs and dont forget the bacon", "Eggs, Bacon"], ["add bananas x6", "6 bananas"], ["add 3 things: tape, glue and string", "Tape, Glue, String"], ["add ben and jerry's", "Ben and jerry's"]]) { const c = chat(); c.say(said); assert.equal(c.on("shopping").join(", "), want, said); }
  assert.equal(listWords("add stuff for a salad"), "What do I need to buy for salad? Put it on my shopping list"); for (const said of ["add stuff for school to my to-do list", "add what I need for lasagna to my shopping list", "i ran out of my heart medicine", "Put it on monday, no, tuesday", "we ran out of time"]) assert.equal(listWords(said), null, said);
  for (const said of ["add dentist friday at 2", "add 5 and 7", "add a chart", "add a card for mom", "add my cousin Jake", "add a title: Summer party", "add Netflix 15.49 monthly"]) assert.equal(listReal(said, { book: chat().book, fresh: true }), null, said);
  for (const thing of ["bandaids", "oreos", "m&ms", "red bull", "7up"]) assert.ok(isGrocery(thing), thing);
  const c = chat({ shopping: ["milk", "2 dozen eggs"] }); runs(c, [["i meant almond milk not milk", /^I changed milk to almond milk/]]); assert.match(c.anew("make that 3 dozen eggs"), /^I changed 2 dozen eggs to 3 dozen eggs/);
});

test("a list of one's own is filled line by line", () => {
  const c = chat(); runs(c, [["make a list called bucket list", /is ready/], ["see the northern lights", /^I put see the northern lights/], ["learn to surf", /^I put learn to surf/], ["done", /^All right\. 2 things/], ["i want a list of things to ask the doctor", /^Your Things to ask the doctor list is ready/], ["ask about my knee pain", /^I put ask about/], ["what's on my bucket list", /^Your Bucket list has 2/], ["add a task", /^What is it\?/], ["call the vet", /^I put “call the vet” on your to-do list/]]);
  for (const said of ["make a list of healthy snacks", "make a list of things to do in paris", "make me a list of chores for the kids"]) assert.equal(c.anew(said), "-", said);
});

test("gifts, guests and a movie for tonight", () => {
  const c = chat({ "Christmas": ["a bike for Leo", "a dollhouse for Mia"], "Guests for the party": ["Ann", "Bob"], "Movies to watch": ["Inception", "Dune"] });
  runs(c, [["whats Mia getting", /^For Mia: a dollhouse\./], ["i bought the bike", /^Done: a bike for Leo/], ["Bob cant come", /^I took Bob off your Guests/], ["add Ben plus one", /^I put Ben plus one/], ["how many people are coming", /^3: Ann and Ben plus one\./], ["what movies do i have", /^Your Movies to watch list/], ["pick one for us", /^How about (?:Inception|Dune)\?/], ["i watched inception", /^Done: Inception|^Done: inception/], ["is there a list for christmas", /^Your Christmas list/], ["do i have a list for camping", /^You have no list called camping/]]);
  assert.equal(c.anew("pick a number"), "-"); assert.equal(lower("Bob"), "Bob"); assert.equal(lower("Basil"), "basil"); assert.equal(lower("Call mom"), "call mom");
});

test("two lists at once", () => {
  const c = chat({ shopping: ["milk", "soap"], Costco: ["rice"] });
  runs(c, [["combine my shopping list and my grocery list", /^That is one and the same list/], ["put everything on my costco list on my shopping list", /^I put rice on your shopping list/], ["put everything from my shopping list on my target list", /^I started a list called Target/]]); assert.deepEqual(c.on("target"), c.on("shopping"));
  runs(c, [["merge my target list and my costco list", /^I moved|already/], ["undo", /./]]);
});

test("an open list takes things and chores, and leaves orders to the other tools alone", () => {
  for (const said of ["take a note the wifi code is on the fridge", "make a list called Packing for mountains with a tent", "the plumber comes on tuesday", "i spent 40 on gas", "schedule a dentist visit for friday", "my knee is sore", "play some jazz"]) { const c = chat(); c.say("start a packing list for the beach"); c.say(said); assert.deepEqual(c.on("packing for beach"), [], said); }
  for (const said of ["the blue tent", "mom's old blanket", "track pants", "play dough", "call the vet", "water the plants"]) { const c = chat(); c.say("start a packing list for the beach"); c.say(said); assert.equal(c.on("packing for beach").length, 1, said); }
});
