import assert from "node:assert/strict";
import test from "node:test";
import { askedOften } from "../ui/asked-often.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { asTyped } from "../ui/typing.mjs";

const now = new Date(2027, 0, 1, 10), said = (text, earlier = "") => parseQuickRequest(asTyped(text), now, earlier, earlier ? [earlier] : [])?.answer ?? "";
const all = list => { for (const [text, words] of list) assert.match(said(text), words, text); };
const not = list => { for (const text of list) assert.equal(askedOften(text, "en-US"), null, text); };

test("What the small models got wrong, she answers herself", () => all([
  ["how much water should I drink", /^\*\*About 4 to 6 cups of plain water a day/], ["how many glasses of water should i drink a day", /11\.5 cups for women and 15\.5/], ["how much water should i drink with kidney disease", /^With that, \*\*ask your doctor for your own number/],
  ["is coffee bad for you", /^\*\*No, not in normal amounts/], ["how many cups of coffee can i have a day", /^\*\*Two to three big cups a day\*\*[^]*400 mg/], ["is it bad to drink coffee while pregnant", /200 mg/],
  ["how do I know if an egg is bad", /smell it[^]*3 to 5 weeks/], ["my egg floats is it bad", /Not surely bad, so the nose decides/], ["are these eggs still good", /smell it/],
  ["why do my tomatoes have black spots on the bottom", /blossom-end rot[^]*dry one week and soaked the next[^]*You can still eat one/], ["the bottoms of my peppers are rotting brown", /blossom-end rot/],
  ["how long does a cold last", /^\*\*Most are over in 7 to 10 days[^]*fever lasts more than 4 days/], ["when should i see a doctor for a cold", /^\*\*When it's not getting better after 10 days/],
  ["how do I fold a fitted sheet", /one hand inside each of two corners/], ["how do I clean my oven", /Not on the heating elements/], ["what should I do with an old laptop", /Reset this PC/], ["how do i get rid of an old phone", /Erase all data/],
  ["when should I change my oil", /manual[^]*At least once a year/], ["why is the sky blue", /shortest, smallest waves/], ["what's a good age to get a kid a phone", /There is no right age/],
]));

test("Water in the ear is dried, an ear that hurts is a doctor's", () => {
  all([["how do I unclog my ears after swimming", /^1\. Tilt your head[^]*lowest\*\* heat[^]*No cotton swabs/], ["water stuck in my ear", /pull the earlobe/], ["my ear hurts after swimming", /^Pain or itching[^]*swimmer's ear[^]*no drops from the shelf/]]);
  not(["my ears are ringing after the pool party", "my dog has water in his ears", "the boiling water went in my ear"]);
});

test("The engine light: blinking means stop, glowing means this week", () => all([
  ["what does it mean when my check engine light is on", /^\*\*It glows and doesn't blink\?\*\* Then you can drive on gently[^]*gas cap/], ["is it ok to drive with the check engine light on", /within the week/], ["my check engine light is flashing", /^Flashing means stop soon/],
]));

test("Tips, and only where that custom is", () => {
  assert.match(askedOften("is it rude to not tip", "en-US"), /15 to 20%/); assert.match(askedOften("how much should i tip a waiter", "en-US"), /restaurant/); assert.match(askedOften("do you tip for takeout", "en-US"), /^\*\*No, you don't have to/); assert.match(askedOften("how much do you tip a hairdresser", "en-US"), /^\*\*15 to 20%/);
  assert.equal(askedOften("is it rude to not tip", "de-DE"), null); not(["do i have to tip in japan", "how much should i tip on 45 dollars", "how do i tip over a cow", "how much do i tip a tattoo artist", "how much should i tip the mailman for christmas"]);
});

test("A stain nobody can name, and then its name", () => {
  const first = "how do I get a stain out of a white shirt";
  assert.match(said(first), /cold water first[^]*never together with vinegar or ammonia/); assert.match(said("i think its grease", first), /^It is grease/); assert.match(said("it was coffee", first), /^Blot it[^]*all fabrics/);
  assert.equal(said("coffee", "what should we drink"), ""); assert.doesNotMatch(said("how do i get a rust stain out of a shirt"), /cold water first/);
});

test("What only sounds like it stays with her", () => not([
  "how much water does a cat need a day", "how much water do i need for 2 cups of rice", "how much coffee for 10 cups of water", "how do i boil eggs", "write a story about a bad egg", "how do i change my oil", "remind me when i should change my oil", "when did i last change my oil",
  "what should i do with my old phone number", "how do i clean my toaster oven", "how long does a cold sore last", "how long will the cold weather last", "why is the sky dark at night", "what age can you get a phone plan", "how much water does my baby need a day",
]));
