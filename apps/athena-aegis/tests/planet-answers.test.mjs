import { test } from "node:test";
import assert from "node:assert/strict";
import { planetAnswer, planetFacts } from "../ui/planet-answers.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const NOW = new Date("2027-01-01T18:00:00Z"), say = (text, earlier = []) => planetAnswer(text, earlier, NOW);

test("how far, how big, how hot: the figures of the Solar system page, in miles and kilometers", () => {
  assert.match(say("how far is the moon"), /^The Moon is about 24\d,000 miles \(39\d,000 km\) from us today\. On average it is 239,000 miles\.$/);
  assert.match(say("Hey Athena, how big is the moon?"), /^The Moon is 2,160 miles \(3,470 km\) across, about a quarter as wide as the Earth\.$/);
  assert.match(say("how hot is the sun"), /9,900 °F \(5,500 °C\)/);
  assert.match(say("how cold is pluto"), /−380 °F \(−230 °C\)/);
  assert.match(say("how far is pluto from the sun"), /billion miles/);
  assert.equal(say("is the moon bigger than the earth"), "No. Earth is 3.7 times as wide as the Moon.");
  assert.equal(say("does mars have moons"), "Mars has two moons, Phobos and Deimos.");
  assert.match(say("I weigh 180 pounds, how much would I weigh on mars"), /^About 68 pounds\./);
  assert.match(say("what's the biggest planet"), /^Jupiter\./);
  assert.match(say("how many planets are there"), /^Eight\./);
  assert.match(say("is pluto a planet"), /dwarf planet/);
  assert.match(say("who walked on the moon first"), /^Neil Armstrong, on July 20, 1969\./);
  assert.match(parseQuickRequest("how far is the moon", NOW, "", []).answer, /^The Moon is about/);
});

test("the next question may say it or there", () => {
  assert.match(say("how far is it", ["tell me about the moon"]), /^The Moon is about/);
  assert.match(say("how big is it", ["how far is the moon"]), /^The Moon is 2,160 miles/);
  assert.match(say("how long would it take to get there", ["tell me about mars"]), /^About seven months/);
  assert.match(say("what about jupiter", ["how big is mars"]), /^Jupiter is 86,900 miles/);
  assert.match(say("and venus?", ["why is mars red"]), /^Venus is almost/);
  assert.equal(say("what about jupiter", ["I want to name my dog after a planet"]), "");
  assert.match(say("can you see it from here", ["how big is mars", "what about jupiter"]), /^Yes, with your eyes alone/);
  assert.match(say("is there water there", ["tell me about mars"]), /^Yes, as ice/);
  assert.match(parseQuickRequest("does it have rings", NOW, "tell me about saturn", ["tell me about saturn"]).answer, /^Yes, the brightest/);
});

test("a car, a candy bar, the sky tonight and the weather are not planets", () => {
  for (const text of ["how much is a mars bar", "how hot is it", "how old is pluto the dog", "when is the next full moon", "where is mars tonight", "how big is a saturn vue", "is the sun out", "how hot is the sun today in texas", "what sign is the moon in", "how long is the sun out today", "about the sun visor", "tell me about mercury in fish", "what is mars candy", "what is mercury", "tell me about mercury"]) assert.equal(say(text), "", text);
  for (const [before, now] of [["I love mars bars", "how big is it"], ["tell me about the moon", "is it going to rain there"], ["tell me about the moon", "how far is it to Boston"]]) assert.equal(say(now, [before]), "", now);
});

test("her model gets what is true when she tells about one of them", () => {
  for (const id of ["moon", "sun", "mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"]) { const told = say(`tell me about ${["moon", "sun", "earth"].includes(id) ? "the " : "planet "}${id}`); assert.ok(told.length > 200 && told.length < 520, `${id} ${told.length}`); }
  assert.match(say("Can you tell me something about Mars?"), /red planet/);
  assert.match(say("why does it change shape", ["tell me about the moon"]), /^It doesn't really\./);
  assert.match(say("how big is it", ["tell me about the moon", "why does it change shape"]), /^The Moon is 2,160/);
  assert.match(planetFacts("tell me more about the moon", NOW), /^From Athena's own books about the Moon, not from the owner: The Moon is the only other world.*a quarter as wide as the Earth\.$/);
  assert.match(planetFacts("why is jupiter so big", NOW), /the giant/);
  for (const text of ["write a poem about the moon", "what is mercury used for", "what is mercury retrograde", "what are mars bars made of", "why does my cat look at the moon", "tell me about my sun hat", "tell me about dogs"]) assert.equal(planetFacts(text, NOW), "", text);
});
