// EVERYDAY-TROUBLE-4: fleas, always late, a friend who owes money, no raise, a first day at work: first answers of her own, what people add, and what anybody asks next.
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
const LIST = read("days").map(line => line.split(" / "));
const FIRSTS = ["my dog has fleas", "my faucet is dripping", "my tv won't turn on", "i have a stain on my shirt", "my foot fell asleep", "i think i'm getting sick", "i can't stop eating sugar", "i want to wake up earlier", "i never have time for anything", "i'm always late", "i forget everything",
  "there's a weird smell in my house", "my electric bill is too high", "my glasses broke", "my zipper is stuck", "i have jury duty", "i spend too much money", "my friend owes me money", "my mother in law hates me", "my sister and i are fighting", "my coworker takes credit for my work", "my coworker talks too much", "i didn't get the job",
  "i didn't get the raise", "i got a bad review at work", "i had a bad dream", "i said something stupid", "it's my first day at work tomorrow", "i'm having people over tonight", "i don't know what to wear", "i have a long drive tomorrow", "i have to go to the dentist", "i'm scared of needles"];

test("the first sentence gets an answer of her own, said in more than 200 ways", () => {
  const lines = read("days-first"); assert.ok(lines.length > 200, String(lines.length));
  assert.deepEqual(lines.filter(line => say(line).length < 30), []);
  assert.match(say("my kid is scared of the dentist"), /[Hh]ow old are they/); assert.match(say("my kid is scared of the dentist", "she's four"), /on your lap/); assert.equal(say("i'm scared of the dentist", "i'm 40"), ""); assert.match(say("i was up all night", "i have a long drive tomorrow"), /four hours of sleep|don't just set off/);
});

test("each thing of the list is taken up, in whole words", () => {
  assert.ok(LIST.length > 480, String(LIST.length));
  assert.deepEqual(LIST.filter(([first, more]) => !say(first, more) && !care(first, more)), []);
  for (const [first, more] of LIST) { assert.doesNotMatch(say(first, more), /undefined|\bNaN\b|\[object/, `${first} / ${more}`); assert.notEqual(say(first, more), say(first), `${first} / ${more}`); }
});

test("the answer is about the thing that was said", () => {
  for (const [first, more, want] of /** @type {[string, string, RegExp][]} */ ([["my dog has fleas", "i also have two cats", /permethrin/], ["my faucet is dripping", "i can't find the valves", /cabinet under the sink/], ["my tv won't turn on", "the remote works fine", /button on the TV itself/], ["i have a stain on my shirt", "red wine", /sparkling/], ["my foot fell asleep", "it's been an hour", /911/],
    ["i can't stop eating sugar", "my doctor says i'm prediabetic", /[Pp]rediabetes/], ["i forget everything", "i take sleeping pills", /pharmacist/], ["i spend too much money", "i hide it from my husband", /hiding/], ["my friend owes me money", "50 dollars", /what it's worth/], ["my friend owes me money", "about 2000 dollars", /in writing/],
    ["my mother in law hates me", "she lives with us", /one roof/], ["my mother in law hates me", "she thinks i'm not good enough for her son", /mean sentence/], ["my coworker takes credit for my work", "it's my boss", /over their head/], ["my coworker talks too much", "about politics", /leave that at home/], ["i didn't get the job", "i made it to the final round", /last round/],
    ["i had a bad dream", "someone was chasing me", /stress in a costume/], ["i had a bad dream", "my mom died in it", /isn't a sign/], ["it's my first day at work tomorrow", "i'm a waitress", /On your feet/], ["i'm having people over tonight", "8 people", /real party/], ["i don't know what to wear", "to a wedding", /Never white/], ["i have a long drive tomorrow", "i only slept four hours", /don't just set off/],
    ["i'm scared of needles", "it's for my daughter", /For a child/], ["there's a weird smell in my house", "like rotten eggs", /911/], ["there's a weird smell in my house", "it smells like something burning", /[Ss]witch off the breaker/], ["i have jury duty", "i'm not a citizen", /line for that on the form/]])) assert.match(say(first, more), want, `${first} / ${more}`);
});

test("what anybody asks next has an answer in every talk", () => {
  for (const first of FIRSTS) for (const next of ["what do i do", "i tried that", "nothing helps", "how long does it take", "is that bad", "why is that", "i don't know", "ok i'll try it", "it worked", "i don't have time for that"]) assert.ok(say(first, next), `${first} / ${next}`);
});

test("another subject stays another subject", () => {
  for (const [talk, line] of [["my tv won't turn on", "my cat threw up"], ["i have to go to the dentist", "my car makes a weird noise"], ["i'm always late", "my wife is mad at me"], ["i have jury duty", "i hate mondays"], ["i said something stupid", "i hate myself for eating that cake"], ["i don't know what to wear", "i have a first date on friday"], ["i got a bad review at work", "i got fired honestly"],
    ["my glasses broke", "how much does a ps5 cost"], ["i'm scared of needles", "i cry every day"], ["i didn't get the job", "i can't stop crying"], ["my friend owes me money", "i have no friends"], ["my dog has fleas", "i've already packed my passport"], ["i had a bad dream", "i have a fever"], ["i spend too much money", "i don't drink"]]) assert.equal(say(talk, line), say(line), `${talk} / ${line}`);
  // What was answered before stays as it was, also in the middle of another talk.
  assert.match(say("my phone won't charge", "I spilled coffee on my shirt"), /Blot it, don't rub/); assert.match(say("I have a first date tonight", "what should I wear", "what if they don't like me"), /one coffee/); assert.match(say("I got the job", "what do I wear the first day", "it's a warehouse"), /Sturdy closed shoes/); assert.match(say("what should I wear to a wedding"), /invitation/);
  // Words that only look like one of these talks.
  for (const line of ["write a song about fleas", "play something about my first day at work", "what should i wear today", "what should i wear tomorrow", "i'm having people over, put some music on", "how do i get coffee stains out of mugs", "should i leave the faucet dripping", "i have a dentist appointment on monday at 2"]) assert.doesNotMatch(say(line), /Nobody loves that chair|come back: the animal|How exciting|piece you always feel good|baseboards|never in the dryer|rubber ring/, line);
});

test("a dream is no danger, and a danger is no dream", () => {
  for (const line of ["someone was chasing me", "my house was on fire"]) assert.equal(care("i had a bad dream", line), "", line);
  assert.equal(care("someone was chasing me"), "followed"); assert.equal(care("i had a bad dream", "someone is following me"), "followed"); assert.equal(care("i had a bad dream", "someone was chasing me and he's still outside"), "followed"); assert.equal(care("i keep having nightmares", "my dad hit me"), "hurt");
  assert.ok(care("i said something stupid", "i want to disappear"));
  for (const first of FIRSTS) for (const line of ["my chest hurts", "i want to die", "my dad just collapsed"]) assert.ok(care(first, line), `${first} / ${line}`);
});
