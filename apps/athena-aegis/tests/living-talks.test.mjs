// EVERYDAY-TROUBLE-5: too much coffee, a dog for the kids, smoke from next door, a shrunk sweater, "I snapped at my kids": first answers of her own, what people add, and what anybody asks next.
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
/** @param {string} name */
const read = name => readFileSync(new URL(`./everyday/${name}.txt`, import.meta.url), "utf8").split("\n").filter(line => line && !line.startsWith("#"));
const LIST = read("living").map(line => line.split(" / ")), FIRSTS = [...new Set(LIST.map(([first]) => first))];

test("the first sentence gets an answer of her own, said in many ways", () => {
  const lines = read("living-first"); assert.ok(lines.length > 145, String(lines.length)); assert.equal(FIRSTS.length, 26);
  assert.deepEqual(lines.filter(line => say(line).length < 30), []);
  assert.match(say("my daughter wants a kitten"), /\*\*you\*\* want a kitten/); assert.match(say("my bread didn't rise"), /yeast/); assert.match(say("my cake didn't rise"), /baking powder/); assert.match(say("i'm turning 50 on saturday"), /^50!/);
  assert.match(say("i snapped at my kids"), /down to their height/); assert.match(say("i lost my temper with my wife"), /You didn't deserve that/); assert.match(say("the dishes are piling up"), /hot soapy water/);
});

test("each thing of the list is taken up, in whole words", () => {
  assert.ok(LIST.length > 290, String(LIST.length));
  assert.deepEqual(LIST.filter(([first, more]) => !say(first, more) && !care(first, more)), []);
  for (const [first, more] of LIST) { assert.doesNotMatch(say(first, more), /undefined|\bNaN\b|\[object/, `${first} / ${more}`); assert.notEqual(say(first, more), say(first), `${first} / ${more}`); }
});

test("the answer is about the thing that was said", () => {
  for (const [first, more, want] of /** @type {[string, string, RegExp][]} */ ([["i drink too much coffee", "but i get a headache when i don't", /caffeine your head is missing/], ["i drink too much coffee", "i'm pregnant", /200 milligrams/], ["i can't cook", "last time the chicken was still raw", /165 degrees/], ["i can't cook", "i like mexican food", /tacos/],
    ["my son wants a dog", "i'd be the one walking it", /honest with yourself/], ["my son wants a dog", "my husband says no", /yes from every grown-up/], ["my son wants a dog", "i'm allergic to dogs", /test it before/], ["my neighbor smokes and it comes into my apartment", "my son has asthma", /letter/], ["my neighbor smokes and it comes into my apartment", "i hate confrontation", /write it/],
    ["i turn 40 next week", "my parents died in their sixties", /checkup/], ["my sweater shrank in the wash", "it's wool", /half inch/], ["we're going camping this weekend", "is it safe with a baby", /no loose blankets/], ["we're going camping this weekend", "it gets down to 35 at night", /Never a grill/], ["my daughter wants her ears pierced", "she has sensitive skin", /nickel/],
    ["my husband is always on his phone", "i think he's texting someone", /isn't proof/], ["i have no money until payday", "should i get a payday loan", /No payday loan/], ["i have no money until payday", "i have two kids to feed", /211/], ["i think my boss hates me", "everyone else got a raise", /what was said/], ["my mother in law is coming to visit", "what should i cook?", /ring the bell/],
    ["i have a flat tire on my bike", "it's the back wheel", /smallest cog/], ["my cake didn't rise", "i followed the recipe exactly", /no recipe knows/], ["i need a haircut", "how much should i tip?", /20 percent/], ["my pants don't fit anymore", "it's because of my medication", /Don't stop taking it/], ["my pants don't fit anymore", "it happened so fast", /doctor/],
    ["i'm so behind on laundry", "i left a load in the washer overnight", /vinegar/], ["i don't feel like working today", "maybe i should call in sick", /personal day/], ["there's a spider in my room", "i think it bit me", /1-800-222-1222/], ["i can't stop sneezing", "my eyes itch too", /allergy/], ["my hands are always cold", "my fingers turn white", /Raynaud/],
    ["i'm always hungry", "i'm really thirsty too", /doctor this week/], ["i bite my nails", "since i was a kid", /one finger at a time/], ["i broke my mom's vase", "she's going to kill me", /before they see it/], ["i broke my mom's vase", "she's really mad", /Let them, for today/], ["i feel guilty for resting", "i just had surgery", /treatment/], ["i snapped at my kids", "my son is only 3", /So little/]])) assert.match(say(first, more), want, `${first} / ${more}`);
});

test("what anybody asks next has an answer in every talk", () => {
  for (const first of FIRSTS) for (const next of ["what do i do", "i tried that", "nothing helps", "how long does it take", "how long until it gets better", "is that bad", "why is that", "ok i'll try it", "it worked", "i don't have time for that"]) assert.ok(say(first, next), `${first} / ${next}`);
});

test("another subject stays another subject", () => {
  for (const [talk, line] of [["i need a haircut", "what should i wear"], ["i don't feel like working today", "i want to learn guitar"], ["i'm always hungry", "i got fired"], ["i turn 40 next week", "my sister had a baby"], ["my pants don't fit anymore", "i lost my job and can't pay my rent"], ["we're going camping this weekend", "how much house can i afford"], ["i bite my nails", "i cry every day"], ["my hands are always cold", "i have no friends"],
    ["i have a flat tire on my bike", "my dog hasn't eaten in two days"], ["my pants don't fit anymore", "i'm depressed"], ["my cake didn't rise", "what's the recipe for pancakes"]]) assert.equal(say(talk, line), say(line), `${talk} / ${line}`);
  assert.doesNotMatch(say("i have a flat tire"), /bike/); assert.match(say("how much should i tip on 40 dollars"), /\$46/); assert.match(say("how was your day", "what should i cook tonight"), /Spaghetti|ideas/);
});

test("a child that was hit, or might be, goes first", () => {
  for (const line of ["i hit my son", "i slapped my daughter", "i shook my toddler", "i'm scared i'll hurt my kids", "i feel like hitting my kids sometimes"]) assert.equal(care(line), "worn", line);
  for (const line of ["i hit him", "i'm scared i'll hurt them", "sometimes i'm afraid of what i might do", "i grabbed him really hard"]) assert.equal(care("i snapped at my kids", line), "worn", line);
  assert.equal(care("i yelled at my son", "i want to hurt myself"), "self");
  for (const line of ["i hit my son's bike", "i hit my son with the car door by accident", "i'm worried the divorce will hurt my kids", "i beat my son at chess", "i kicked my son the ball"]) assert.equal(care(line), "", line);
  for (const line of ["i hurt their feelings", "i want to throw my son a party", "he hit his sister"]) assert.equal(care("i yelled at my son", line), "", line);
  for (const first of FIRSTS) for (const line of ["my chest hurts", "i want to die", "my dad just collapsed"]) assert.ok(care(first, line), `${first} / ${line}`);
});
