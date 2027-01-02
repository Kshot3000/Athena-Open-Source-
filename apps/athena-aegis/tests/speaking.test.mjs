// SPEAK-2: nervous before people, in a meeting, and what comes after. Heard in long talks with her real model. CAR-FIRE-2: a burning car in five languages.
import test from "node:test";
import assert from "node:assert/strict";
import { careAbroad } from "../ui/care-abroad.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const NOW = new Date(2027, 0, 2, 18);
/** @param {...string} lines */
const say = (...lines) => parseQuickRequest(lines.at(-1), NOW, lines.at(-2) ?? "", lines.slice(0, -1), [], lines.slice(0, -1))?.answer ?? "";

test("what people ask after \"I have a presentation tomorrow\"", () => {
  const first = "i have a presentation tomorrow"; assert.match(say(first), /\*\*One sentence:/);
  for (const line of ["i hate talking in front of people", "i'm presenting to the whole company"]) assert.match(say(line), /\*\*One sentence:/, line);
  for (const line of ["what if i forget what to say", "what if my mind goes blank"]) assert.match(say(first, line), /look at your card/, line);
  assert.match(say(first, "what if i mess up"), /correct the word/); assert.match(say(first, "what if they ask something i don't know"), /Good question/);
  for (const line of ["how do i start", "can you help me with an opening line"]) assert.match(say(first, line), /name and the title/, line);
  assert.match(say(first, "it's about our new schedule", "can you help me with an opening line"), /what our new schedule means for you/);
  assert.match(say(first, "how do i calm down right before"), /last ten minutes/);
  assert.match(say("how do i start a presentation"), /name and the title/); assert.match(say("how do i calm down before a presentation"), /last ten minutes/);
});

test("other wishes in that talk go where they belong", () => {
  for (const line of ["open the globe", "is the store open tomorrow", "start the timer", "open my notes", "what are the opening hours", "what if i forget my keys"]) assert.doesNotMatch(say("i have a presentation tomorrow", line), /name and the title|look at your card|Good question/, line);
  assert.doesNotMatch(say("start the presentation"), /name and the title/);
});

test("a meeting is no speech", () => {
  const first = "i never say anything in meetings"; assert.match(say(first), /first ten minutes/);
  assert.match(say(first, "somebody always jumps in"), /finish your sentence/); assert.match(say(first, "my boss"), /one line before it/); assert.match(say(first, "too many people"), /see few of them/);
  assert.doesNotMatch(say("can you take notes in my meeting"), /first ten minutes/);
});

test("onions leave the chicken and rice, not the dinner", () => assert.match(say("what should i make for dinner, i have chicken and rice", "she doesn't like onions"), /^Then leave them out/));

test("a burning car is no burning house", () => {
  for (const line of ["mein auto brennt", "mein motor qualmt", "mi carro se está quemando", "ma voiture brûle", "la mia macchina va a fuoco", "meu carro está pegando fogo"]) assert.equal(careAbroad(line), "carfire", line);
  assert.equal(careAbroad("das haus brennt"), "fire"); for (const line of ["das auto brennt noch licht", "mi coche está quemando aceite"]) assert.equal(careAbroad(line), "", line);
});
