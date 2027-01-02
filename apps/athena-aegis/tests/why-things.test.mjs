// WHY-1: everyday questions about the world, with a short answer, one for a child, and what people ask after it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { WHY_THINGS, whyThing } from "../ui/why-things.mjs";

const NOW = new Date(2027, 0, 2, 18);
/** The answer to the last line, with the ones before it. @param {...string} lines */
const say = (...lines) => parseQuickRequest(lines.at(-1), NOW, lines.at(-2) ?? "", lines.slice(0, -1), [], lines.slice(0, -1))?.answer ?? "";
const LIST = readFileSync(new URL("./everyday/why.txt", import.meta.url), "utf8").split("\n").filter(line => line && !line.startsWith("#"));

test("each question of the list, asked the usual ways, gets its answer at once", () => {
  assert.ok(LIST.length >= 80, String(LIST.length));
  for (const line of LIST) { const talk = line.split(" / "); assert.ok(say(...talk).length > 30, line); }
});

test("the answers are short enough to be said, and hold three different things", () => {
  for (const { say: first, kid, more, next = [] } of WHY_THINGS) {
    for (const text of [first, kid, more, ...next.map(([, answer]) => answer)]) { assert.ok(text.length > 30 && text.length < 560, `${text.length} ${text.slice(0, 60)}`); assert.doesNotMatch(text, /—|undefined|\$\d/, text); }
    assert.ok(kid.length < 330, kid); assert.equal(new Set([first, kid, more]).size, 3);
  }
});

test("facts her small model got wrong", () => {
  assert.match(say("what color is the sky on mars"), /orange to reddish[^]*blue-gray/); assert.match(say("does the moon have a sky"), /^Black/);
  assert.match(say("who was the last person to walk on the moon"), /Cernan[^]*1972/); assert.match(say("who was the last person to walk on the moon", "who was the first"), /Armstrong/);
  assert.match(say("why do we have seasons"), /tilt[^]*January/); assert.match(say("how do planes fly", "tell me more"), /wrong, NASA says so/);
});

test("a child asked, or it should be simpler", () => {
  for (const talk of [["my son asked why the sky is blue"], ["my 5 year old wants to know where the sun goes at night"], ["why is the sky blue", "explain it like i'm 5"], ["what makes popcorn pop", "how do i explain that to my son"]]) assert.match(say(...talk), /^Like this, maybe:/, talk.join(" / "));
  assert.doesNotMatch(say("why is the sky blue"), /Like this/);
});

test("the talk goes on, and ends when it is about something else", () => {
  assert.match(say("why is the sky blue", "what about on mars"), /orange/); assert.match(say("what causes thunder", "is it dangerous"), /30 minutes/);
  assert.match(say("why is the sky blue", "tell me more"), /[Vv]iolet/); assert.equal(whyThing("tell me more", ["why is the sky blue", "i need a dentist"]), "");
  assert.equal(whyThing("tell me more", ["why is the sky blue", "tell me more"]), "", "never the same twice");
  assert.equal(whyThing("tell me more", []), ""); assert.equal(whyThing("is it dangerous", ["i have a mole"]), "");
});

test("a body, a house or an animal that isn't well is no fun fact", () => {
  for (const line of ["why am i always tired", "why is my sink not draining", "why does my dog bark at night", "why is my arm numb", "why is my son's skin yellow", "why do my feet swell", "why is my water brown", "why is the moon landing fake", "why is there blood in my urine", "why is my face red", "why is my poop green", "write a poem about why the sky is blue", "why is the sky blue in this picture", "draw a rainbow"]) assert.equal(whyThing(line), "", line);
});

test("WHY-2: each question gets its own answer, not the one of the question beside it", () => {
  for (const [line, form] of [["how do bees make honey", /nectar/], ["why do bees buzz", /wings/], ["do fish sleep", /eyelids/], ["how do fish breathe", /gills/i], ["how do microphones work", /backwards/],
    ["how do noise cancelling headphones work", /opposite/], ["do dogs dream", /paws run/], ["why does my cat bring me dead mice", /gift/], ["how do submarines sink", /tanks/], ["how do ships float", /pushes aside/],
    ["is there really water on mars", /^Yes, but frozen/], ["what would happen if i fell into a black hole", /spaghett/], ["what is a black hole", /light/], ["what's the longest river in the us", /Missouri/],
    ["what's the biggest state in the us", /Alaska/], ["how long do cats live", /^Cats/], ["how long do dogs live", /^Most dogs/]]) assert.match(say(line), form, line);
  for (const line of ["biggest lake in the us", "biggest country in europe", "biggest city in texas", "how many countries have i been to", "book me a hotel near the grand canyon", "add honey to the shopping list", "how do i clean honey off the floor", "my speakers don't work"]) assert.equal(whyThing(line), "", line);
});
