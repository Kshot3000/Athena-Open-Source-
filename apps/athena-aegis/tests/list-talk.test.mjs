// LIST-TALK-1: a list the way people talk about it, and the talk that is not about one.
import test from "node:test";
import assert from "node:assert/strict";
import { SHOPPING, TODO, answerList, parseListAsk, createLists, listSteps, parseListRequest } from "../ui/lists.mjs";
import { withAmount } from "../ui/list-talk.mjs";
import { several } from "../ui/list-words.mjs";
import { screenInput } from "../ui/aegis-screen.mjs";

const now = new Date(2026, 11, 23, 10, 0);
/** A talk with her: each sentence hears the answer before it, as in the app. */
function talk() {
  const kept = new Map(), storage = { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: key => kept.delete(key) };
  let n = 0, last = null; const book = createLists({ storage: () => storage, now: () => now.getTime() + n, id: () => `i${n++}` });
  const carry = ask => { const got = ask && answerList(ask, book, { screen: screenInput }); last = got ? { source: "list", ...got } : null; return got?.reply ?? null; };
  return { book, say: (text, more) => carry(parseListAsk(text, last, book, { now, ...more })), press: name => { const step = listSteps(last, book).find(each => (each.label ?? each.thing) === name); return carry(step?.ask); },
    steps: () => listSteps(last, book).map(each => each.label ?? each.thing), open: (list = SHOPPING) => book.open(list).map(i => i.text), forget: () => { last = null; } };
}

test("what is running out goes on the shopping list", () => {
  for (const [said, item] of [["running low on dish soap", "Dish soap"], ["almost out of milk", "Milk"], ["we ran out of eggs", "Eggs"], ["there's no more bread", "Bread"], ["the milk ran out", "Milk"], ["the butter is gone", "Butter"], ["there's no rice left", "Rice"],
    ["get more paper towels", "Paper towels"], ["get me some cheese", "Cheese"], ["need milk", "Milk"], ["we could use some more eggs", "Eggs"], ["don't forget the butter", "Butter"], ["don't let me forget to buy cheese", "Cheese"]]) { const { say, open } = talk(); say(said); assert.deepEqual(open(), [item], said); }
  const { say, open } = talk(); say("I need bread, cheese and ham"); assert.deepEqual(open(), ["Bread", "Cheese", "Ham"]);
});

test("right after the shopping list the thing alone is enough", () => {
  const { say, open } = talk(); say("add milk to my shopping list");
  assert.equal(say("cheese"), "I put cheese on your shopping list."); assert.equal(say("eggs, bread and ham"), "I put eggs, bread and ham on your shopping list.");
  assert.equal(say("apples too"), "I put apples on your shopping list."); assert.equal(say("chicken or beef"), null); assert.equal(open().length, 6);
});

test("“it” is what she just named", () => {
  const { say, open } = talk(); say("add milk, eggs and bread to my shopping list");
  // Not what was put there last: the eggs, because she named them.
  assert.equal(say("eggs"), "Eggs were already on your shopping list."); assert.equal(say("make that 3"), "I changed eggs to 3 eggs on your shopping list.");
  assert.equal(say("is the milk on there"), "Yes, milk is on your shopping list."); assert.equal(say("take it off"), "I took milk off your shopping list."); assert.deepEqual(open(), ["3 eggs", "Bread"]);
  assert.equal(say("undo"), "Milk: back on your shopping list."); say("is bread on my list"); assert.match(say("cross it off"), /^Done: bread\./); assert.match(say("uncross it"), /^Bread: open again/);
  assert.equal(say("move it to my to-do list"), "I moved bread from your shopping list to your to-do list.");
  say("add milk to my shopping list"); assert.equal(say("I meant oat milk"), "I changed milk to oat milk on your shopping list."); assert.equal(say("change it to almond milk"), "I changed oat milk to almond milk on your shopping list.");
});

test("with nothing named, or too much, she asks which one", () => {
  const { say, open } = talk(); say("add milk and eggs to my shopping list");
  assert.equal(say("make that 3"), "Which one do you mean? Say it like “make the milk 3”."); assert.equal(say("take them off"), "I took milk and eggs off your shopping list."); say("undo");
  say("what's on my shopping list"); assert.equal(say("delete it"), "Which one do you mean? Say it like “take the milk off”."); assert.equal(say("change it to oat milk"), "Which one do you mean? Say it like “change the milk to oat milk”."); assert.equal(open().length, 2);
  assert.equal(say("make the eggs 12"), "I changed eggs to 12 eggs on your shopping list."); assert.equal(say("undo"), "It says “Eggs” again."); assert.equal(say("undo"), "There is nothing to take back.");
});

test("“shall I put it there?” takes a yes, a no and a press", () => {
  const { say, press, steps, open } = talk();
  assert.equal(say("is milk on my shopping list?"), "No, milk is not on your shopping list. Shall I put it there?"); assert.deepEqual(steps(), ["Put it there"]); assert.equal(say("yes please"), "I put milk on your shopping list."); assert.deepEqual(steps(), []);
  assert.equal(say("do we need eggs?"), "No, eggs are not on your shopping list. Shall I put them there?"); assert.equal(press("Put them there"), "I put eggs on your shopping list.");
  say("is rice on my list?"); assert.equal(say("no thanks"), "All right, I left it as it was."); say("is rice on my list?"); assert.equal(say("add it"), "I put rice on your shopping list.");
  say("is ham on my list?"); assert.equal(say("tell me a joke"), null); assert.deepEqual(open(), ["Milk", "Eggs", "Rice"]);
});

test("a new list gets its name, and then one thing after another", () => {
  const { say, open, book } = talk(); assert.equal(say("make a list"), "What shall I call it?"); assert.equal(say("Packing"), "Your Packing list is ready. Tell me what to add.");
  assert.equal(say("socks"), "I put socks on your Packing list."); assert.equal(say("shirts and a lamp"), "I put shirts and a lamp on your Packing list."); assert.equal(say("fold the laundry"), "I put fold the laundry on your Packing list.");
  assert.equal(say("that's all"), "All right. 4 things are on your Packing list."); assert.deepEqual(open(book.find("Packing")), ["Socks", "Shirts", "A lamp", "Fold the laundry"]);
  assert.equal(say("rename it to Lake trip"), "Your Packing list is called Lake trip now."); assert.equal(say("socks"), null, "once it is full, a lone word is talk again");
  say("make a list"); assert.equal(say("never mind"), "All right, I left it as it was."); say("start a list"); assert.equal(say("what's the weather like?"), null); say("make me a list"); assert.equal(say("things for the cabin with rope and a map"), "I started a list called Things for the cabin and put rope and a map on it.");
  // What another part of the app understands is no thing for the list.
  say("start a list called Chores"); assert.equal(say("cancel my dentist appointment", { taken: () => true }), null); say("start a list called Tools"); for (const said of ["thanks", "play some music", "what is a hammer?", "tell me about nails", "make it shorter"]) { assert.equal(say(said), null, said); say("start a list called Tools"); }
});

test("got, finished and no longer needed", () => {
  const { say, open, forget } = talk(); say("add oat milk, eggs, bread, ham and butter to my shopping list"); say("add mow the lawn, call mom and pay the electric bill to my to-do list");
  forget(); assert.match(say("got milk, eggs and bread"), /^Done: oat milk, eggs and bread\. 2 things left/); forget(); assert.equal(say("never mind the ham"), "I took ham off your shopping list."); forget(); assert.match(say("we have butter already"), /^Done: butter\./);
  forget(); assert.match(say("called mom"), /^Done: call mom\./); assert.match(say("the electric bill is paid"), /^Done: pay the electric bill\./); assert.equal(say("what should I do first"), "First on your to-do list: mow the lawn."); assert.match(say("done with the lawn"), /^Done: mow the lawn\./); assert.equal(say("anything left to do"), "Everything on your to-do list is done.");
  say("add rice, tea and salt to my shopping list"); assert.match(say("I got everything"), /^Done: rice, tea and salt\./); assert.match(say("clear the ones I got"), /^I cleared 7 things/); assert.deepEqual(open(), []);
});

test("a list emptied by mistake comes back with one press", () => {
  const { say, steps, press, open } = talk(); say("add milk and eggs to my shopping list"); say("clear it out"); assert.deepEqual(open(), []); assert.deepEqual(steps(), ["Put it back"]); assert.equal(press("Put it back"), "2 things: back on your shopping list."); assert.deepEqual(steps(), []); assert.equal(open().length, 2);
});

test("which of two is one press", () => {
  const { say, steps, press, open } = talk(); say("add oat milk and almond milk to my shopping list"); assert.match(say("remove milk from my shopping list"), /^Which one is “milk”/); assert.deepEqual(steps(), ["Oat milk", "Almond milk"]); assert.equal(press("Almond milk"), "I took almond milk off your shopping list."); assert.deepEqual(open(), ["Oat milk"]);
});

test("food said after the to-do list still goes shopping", () => {
  const { say, open } = talk(); say("add call mom to my to-do list"); say("add a dozen eggs"); assert.deepEqual(open(), ["A dozen eggs"]); say("what's on my to-do list"); say("add wash the car"); assert.deepEqual(open(TODO), ["Call mom", "Wash the car"]);
});

test("an amount never takes the place of the thing", () => {
  for (const [amount, thing, want] of [["3", "Eggs", "3 eggs"], ["2", "Milk", "2 milk"], ["two bags", "milk", "two bags of milk"], ["3", "an onion", "3 onions"], ["2", "a rope", "2 ropes"], ["a dozen", "2 eggs", "a dozen eggs"], ["1", "3 cans of beans", "1 can of beans"], ["oat milk", "milk", ""]]) assert.equal(withAmount(amount, thing), want, `${amount} ${thing}`);
  const { say, open } = talk(); say("add eggs to my shopping list"); say("change the eggs to 3"); assert.deepEqual(open(), ["3 eggs"]);
  say("add a gallon of milk"); assert.deepEqual(open(), ["3 eggs", "A gallon of milk"]);
  assert.equal(say("how many eggs do we need"), "Your shopping list says 3 eggs."); say("add rice"); assert.equal(say("how much rice do we need"), "Your shopping list only says rice, not how much.");
});

test("one is, several are", () => {
  for (const name of ["eggs", "2 onions", "paper towels", "a dozen eggs", "three chicken"]) assert.ok(several([name]), name);
  for (const name of ["milk", "a gallon of milk", "a bag of chips", "asparagus", "hummus", "an onion"]) assert.ok(!several([name]), name);
  assert.ok(several(["milk", "bread"])); assert.ok(!several(["call the plumbers"], true));
});

test("what is not on the list is said, and not left to her model", () => {
  const { say, open } = talk(); say("add milk and rice to my shopping list"); assert.equal(say("got the milk and eggs"), "Done: milk. 1 thing left on your shopping list. I can't find eggs on your shopping list.");
  assert.equal(say("how many eggs do I need"), "No, eggs are not on your shopping list. Shall I put them there?"); assert.equal(say("yes"), "I put eggs on your shopping list.");
  assert.equal(say("change the ham to oat milk"), "I can't find ham on your shopping list."); assert.equal(say("make the ham 3"), "I can't find ham on your shopping list."); assert.equal(say("make it 2 milks"), "I put 2 milks on your shopping list."); assert.deepEqual(open().sort(), ["2 milks", "Eggs", "Rice"]);
});

test("talk that only sounds like a list stays with her", () => {
  const { book } = talk(); book.add(SHOPPING, ["milk", "eggs", "ham"]); book.add(TODO, ["call the plumber", "pay the electric bill"]);
  for (const said of ["I need coffee", "I need help", "need help", "I need a vacation", "I could use some help with my math", "we could use some rain", "running low on energy", "I'm running low on battery", "we ran out of gas on the highway", "call it a day", "make it pretty", "make that shorter", "make it 3 paragraphs",
    "we're done with the movie", "I'm done with work", "forget the past", "forget it", "never mind", "never mind that", "don't forget to smile", "don't forget my birthday", "get rid of the smell", "get some sleep", "get me the weather", "get me a coffee", "we have eggs, what can I bake", "there's no time left", "there's a leak in the basement",
    "I found a dog", "the power is gone", "my headache is gone", "I meant yesterday", "a poem instead", "make that a poem", "I got it", "got it", "I did it", "done", "that's it", "that's all", "yes", "no", "show me a cat", "how many eggs are in a cake", "what should I do first", "what's next", "did we get any mail", "milk", "chicken or beef",
    "bread recipe", "take that back", "sort my photos", "rename my file", "make a list of the planets", "I called it", "walked the dog", "the war is finished", "dinner is done", "we're good on time", "skip this song", "cancel my appointment", "leave out the eggs", "leave out the details", "I don't want any milk in my coffee", "we still have time", "no need to worry"])
    assert.equal(parseListRequest(said, book, null, now), null, said);
});

test("a long message is read in a moment", () => {
  const { book } = talk(); book.add(SHOPPING, ["milk"]);
  for (const text of ["get ".repeat(480), "need more ".repeat(190), `don't forget ${"the milk and ".repeat(140)}`, "we have ".repeat(240), "a ".repeat(990), `got ${"milk, ".repeat(320)}`, "make it two of ".repeat(130)]) for (const asking of [undefined, { offer: "fill", list: SHOPPING }, { offer: "start" }, { offer: "add", list: SHOPPING, items: ["milk"] }]) {
    const at = performance.now(); parseListAsk(text.slice(0, 2000), { source: "list", list: SHOPPING, named: [], asking }, book, { now }); assert.ok(performance.now() - at < 250, `${text.slice(0, 20)} took ${performance.now() - at} ms`);
  }
});
