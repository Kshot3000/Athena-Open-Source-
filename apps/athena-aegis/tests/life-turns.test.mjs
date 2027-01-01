import assert from "node:assert/strict";
import test from "node:test";
import { carriedAnswer } from "../ui/carried-answer.mjs";
import { lifeTurns } from "../ui/life-turns.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const over = (reader, ...lines) => lines.map((line, at) => reader(line, lines.slice(Math.max(0, at - 4), at)));
const talk = (...lines) => over((line, earlier) => lifeTurns(line, earlier, { tag: "en-US" }), ...lines), quick = (...lines) => over((line, earlier) => parseQuickRequest(line, new Date(2027, 0, 1), earlier.at(-1) ?? "", earlier, [], earlier)?.answer ?? null, ...lines);

test("A stepson is no search for friends, and \"you're not my dad\" is no question about who the father is", () => {
  const [friends, age, dad] = talk("how do i make friends with my stepson", "hes 12", "he says im not his dad");
  assert.match(friends, /at his pace[^]*Leave the discipline to his own parent/); assert.equal(age, null); assert.match(dad, /Nobody can replace your dad, and I won't try/);
  assert.match(talk("my stepdaughter hates me")[0], /^That hurts/); assert.match(talk("my stepkids are rude", "they say im not their real mom")[1], /agree with them: [^]*replace your mom/);
  assert.equal(talk("my stepson turned 12 today", "how do i connect my airpods")[1], null); assert.equal(talk("he says im not his dad")[0], null);
});

test("Back to school at 41, and a nurse at last", () => {
  const [late, age, nurse] = talk("is it too late to go back to school", "im 41", "i always wanted to be a nurse");
  assert.match(late, /^No, it isn't/); assert.match(age, /about 25 working years[^]*You'll be 44 in three years/); assert.match(nurse, /waited long enough\. At 41[^]*about one year[^]*about two years[^]*four years[^]*one exam/);
  assert.doesNotMatch(lifeTurns("how do i become a nurse", [], { tag: "en-GB" }), /one exam|community college/); assert.match(talk("im 52 is it too late to become a nurse")[0], /^At 52/);
  assert.match(talk("is it too late to change careers", "im 63")[1], /because you want to/); assert.equal(talk("my daughter wants to go back to school", "im 41")[1], null); assert.equal(talk("im 41")[0], null);
});

test("An old dog, and how to know when it's time", () => {
  const [old, couch, time] = talk("my dog is getting old", "he cant jump on the couch anymore", "how do i know when its time");
  assert.equal(old, null); assert.match(couch, /Tell the vet[^]*poison for a dog[^]*How old is he/); assert.match(time, /bad days outnumber the good ones[^]*call the vet today/); assert.doesNotMatch(time, /rehom/);
  assert.match(talk("should i put my dog down")[0], /do they still eat/);
  for (const lines of [["my dog is old", "is it time for his walk"], ["my phone is getting old", "how do i know when its time"], ["my dog is old", "my grandpa fell and cant get up"], ["my dog is old", "i put him down"]]) assert.equal(talk(...lines)[1], null, lines[1]);
});

test("Somebody else's loss: what to bring and what to say", () => {
  const [, , bring, say] = talk("my neighbor died last night", "i didnt know her that well", "should i bring something to her husband", "what do i say to him");
  assert.match(bring, /known her well for that[^]*sorry about your wife\. I live right over there/); assert.match(say, /sorry about your [^]*let him talk if he wants to/);
  assert.match(talk("my coworkers mom died", "should i send flowers")[1], /^Yes, that's always right[^]*your mom/); assert.match(talk("my friend lost her husband", "what should i say")[1], /about your husband/);
  for (const lines of [["my friend died", "what do i do"], ["my friend passed her exam", "should i bring something"], ["my neighbors dog died", "should i bring something"], ["my neighbor died", "how do i make pancakes"], ["my neighbor died", "can i visit my mom"]]) assert.equal(talk(...lines)[1], null, lines.join(" / "));
});

test("Eating at night, and a week with room in it", () => {
  assert.match(talk("i want to lose weight", "ive tried everything", "i eat at night")[2], /didn't eat enough during the day[^]*wait 15 minutes/); assert.equal(talk("i want to lose weight", "im diabetic", "i eat at night")[2], null);
  const plan = talk("can you help me plan my week", "i work 9 to 5 monday to friday", "i want to work out 3 times and see my mom")[2];
  assert.match(plan, /\| Monday \| Workout, 6 to 7 \|/); assert.match(plan, /\| Sunday \| See your mom/); assert.equal(plan.match(/\| Workout/g).length, 3);
  assert.match(quick("can you help me plan my week", "i work 9 to 5 monday to friday", "i want to work out 3 times and see my mom")[2], /a week that should hold/);
  for (const line of ["how much is 3 times 4", "add yoga twice a week to my habits", "change my run to 4 miles"]) assert.equal(talk("plan my week", line)[1], null, line);
  const [ask, hours, , moved] = talk("can you help me plan my week", "i work 9 to 5", "i want to work out 3 times and see my mom", "i cant do mondays"); assert.match(ask, /what's already fixed/); assert.match(hours, /^Got it\. And what/);
  assert.match(moved, /^No problem\. Without Mondays[^]*\| Monday \| Nothing extra/); for (const day of ["Tuesday", "Thursday", "Saturday"]) assert.match(moved, new RegExp(`\\| ${day} \\| Workout`)); assert.match(moved, /Sunday \| See your mom/);
  assert.match(talk("plan my week", "run twice and visit my grandma", "not sunday")[2], /Saturday \| (?:Run in the morning\. )?See your grandma/); assert.equal(talk("plan my week for a trip to rome")[0], null);
  assert.equal(talk("plan my week", "i work nights 11 to 7", "gym 4 times")[2], null);
});

test("A car that clicks an hour before work, a birthday that was yesterday, a husband who doesn't snore", () => {
  assert.match(talk("my car wont start", "it just clicks", "i have to be at work in an hour")[2], /Get yourself there first[^]*nearly always the battery/); assert.equal(talk("i have to be at work in an hour")[0], null);
  const [, late, now] = talk("i forgot my moms birthday", "it was yesterday", "what do i do now"); assert.match(late, /Call her now, don't text[^]*Mom, I missed your birthday[^]*a day late/); assert.match(now, /She'll remember/);
  assert.match(talk("i forgot my wifes birthday", "it was last week")[1], /face to face[^]*Happy belated birthday/); assert.equal(talk("i forgot my keys", "it was yesterday")[1], null);
  assert.match(talk("my husband snores so loud", "i cant sleep", "he says he doesnt")[2], /Record a minute[^]*gasps for air/); assert.equal(talk("he says he doesnt")[0], null);
});

test("They are part of what the app answers by itself", () => assert.match(carriedAnswer("he says im not his dad", ["how do i make friends with my stepson"], { tag: "en-US" }), /^Ouch/));
