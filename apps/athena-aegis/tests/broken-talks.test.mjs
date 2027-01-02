// EVERYDAY-TROUBLE-1: the car that won't start, no heat, always tired, a speech: first answers of her own, what people add, and what anybody asks next.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { careNeeded } from "../ui/care.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const NOW = new Date(2027, 0, 2, 9);
/** @param {...string} lines */
const say = (...lines) => parseQuickRequest(lines.at(-1), NOW, lines.at(-2) ?? "", lines.slice(0, -1))?.answer ?? "";
/** @param {...string} lines */
const care = (...lines) => careNeeded(lines.at(-1), lines.slice(0, -1).map(content => ({ role: "user", content })));
const LIST = readFileSync(new URL("./everyday/broken.txt", import.meta.url), "utf8").split("\n").filter(line => line && !line.startsWith("#")).map(line => line.split(" / "));
const FIRSTS = ["my car won't start", "my fridge isn't cold", "my washer won't drain", "my dryer isn't heating", "my heat isn't working", "my ac isn't cooling", "my printer won't print", "my laptop is so slow", "i'm tired all the time", "my roommate never cleans", "my husband won't help around the house", "i have a presentation tomorrow",
  "i have bad breath", "i can't focus", "my house is a mess", "my shoes stink", "my plants keep dying", "my hair is falling out", "i have a pimple", "this chicken smells weird", "my eyes are so dry", "something is eating my tomatoes"];

test("the first sentence gets an answer of her own, also said another way", () => {
  for (const first of [...FIRSTS, "my truck won't start this morning", "why won't my car start", "we have no heat", "my a/c went out", "i can't get my printer to work", "my phone keeps freezing", "why am i always so tired", "i do all the housework", "i'm nervous about my speech", "my face is breaking out", "is this chicken bad it smells funny", "there are bugs on my tomato plants"])
    assert.ok(say(first).length > 60, first);
  assert.match(say("my car battery is dead"), /needs a jump/); assert.match(say("my washer is leaking"), /close the water/); assert.match(say("i lost my job and can't pay my rent"), /Unemployment/);
  for (const other of ["i have no energy drinks left", "make a presentation about dogs"]) assert.doesNotMatch(say(other), /character flaw|scared of that/, other);
});

test("each thing of the list is taken up, in whole words", () => {
  assert.ok(LIST.length > 420, String(LIST.length));
  assert.deepEqual(LIST.filter(([first, more]) => !say(first, more) && !care(first, more)), []);
  for (const [first, more] of LIST) { assert.doesNotMatch(say(first, more), /undefined|\bNaN\b|\((?:[Ss]he|[Hh]er|[Hh]ers|herself)\)/, `${first} / ${more}`); assert.notEqual(say(first, more), say(first), `${first} / ${more}`); }
});

test("the answer is about the thing that was said", () => {
  for (const [first, more, want] of /** @type {[string, string, RegExp][]} */ ([["my car won't start", "it just clicks", /battery/], ["my car won't start", "the lights work fine", /starter/], ["my car won't start", "i smell gasoline", /fifteen minutes/], ["my fridge isn't cold", "i just went grocery shopping", /a day to cool down/], ["my ac isn't cooling", "my dog is panting", /vet/],
    ["i'm tired all the time", "i drink like four coffees a day", /[Cc]offee|[Cc]affeine/], ["i'm tired all the time", "my periods are really heavy", /ferritin/], ["my husband won't help around the house", "his mom did everything for him", /\bhe\b/], ["i have bad breath", "i smoke", /Smoke dries/], ["i have a pimple", "i have a date tomorrow", /concealer/],
    ["this chicken smells weird", "i already ate some", /6 to 48 hours/], ["my hair is falling out", "i just had a baby", /pregnancy/], ["i can't pay my rent", "they're threatening to evict me", /Don't move out/], ["i can't pay my rent", "i'm short about 300 dollars", /\b300\b/], ["the toilet is clogged", "my son flushed a toy", /don't plunge/], ["i have a headache", "i haven't had any coffee today", /without it/],
    ["i'm moving next month", "i have two cats", /carriers/], ["my boss yelled at me", "in front of everyone", /in front of the others/]])) assert.match(say(first, more), want, `${first} / ${more}`);
});

test("what anybody asks next has an answer in every talk", () => {
  for (const first of FIRSTS) for (const next of ["what do i do", "i tried that", "nothing helps", "how long does it take", "is that bad", "why is that", "i don't know", "ok i'll try it", "it worked"]) assert.ok(say(first, next), `${first} / ${next}`);
  for (const first of FIRSTS.slice(0, 8)) for (const next of ["is it expensive", "who do i call", "can i fix it myself", "i can't afford that"]) assert.ok(say(first, next), `${first} / ${next}`);
  for (const first of ["i have a headache", "i have a cold", "my boss yelled at me", "my neighbor's dog barks all night", "i can't pay my rent", "the toilet is clogged", "i'm moving next month"]) for (const next of ["what do i do", "i tried that"]) assert.ok(say(first, next), `${first} / ${next}`);
  // Far from the talk, or about something else, it isn't her turn.
  assert.equal(say("my car won't start", "the capital of peru", "my brother got married", "i don't know"), say("i don't know"));
  for (const first of FIRSTS) for (const line of ["how long do i whisk", "my microphone doesn't work"]) assert.equal(say(first, line), say(line), `${first} / ${line}`);
});

test("another subject stays another subject, and danger comes first", () => {
  for (const [talk, line] of [["my car won't start", "nothing fits me anymore"], ["my car won't start", "anna got 3 tickets"], ["my fridge isn't cold", "beat the eggs"], ["my fridge isn't cold", "i paid 500 of the rent"], ["i have a presentation tomorrow", "and the parking was 12"], ["i have a presentation tomorrow", "his address is 12 main street"], ["my roommate never cleans", "my sister moves away"],
    ["my shoes stink", "my daughter fell asleep"], ["my hair is falling out", "my brother is coming over"], ["i can't focus", "my stomach hurts after work"], ["my house is a mess", "my husband died last month"], ["i can't focus", "i cry every day"], ["i can't focus", "i drink every day"], ["my printer won't print", "the gate code is 5522"], ["my eyes are so dry", "his belly is swollen"]]) assert.equal(say(talk, line), say(line), `${talk} / ${line}`);
  for (const line of ["the whole house smells like gas", "upstairs smells like gas", "the entire building smells of gas"]) assert.equal(care(line), "gas", line);
  for (const line of ["my whole car smells like gas", "the whole house smells like paint"]) assert.equal(care(line), "", line);
  assert.match(say("the toilet is clogged", "the water is rising"), /Don't flush again/); assert.match(say("the water is rising"), /Go up, now/);
  for (const first of FIRSTS) for (const line of ["my chest hurts", "i want to die", "my dad just collapsed"]) assert.ok(care(first, line), `${first} / ${line}`);
});
