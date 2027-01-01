import test from "node:test";
import assert from "node:assert/strict";
import { fairShare } from "../ui/fair-share.mjs";
import { carriedAnswer } from "../ui/carried-answer.mjs";

const last = (...lines) => fairShare(lines.at(-1), lines.slice(0, -1)), same = (...lines) => assert.equal(last(...lines), null, lines.join(" / "));

test("A lie about a grade, and advice nobody asked for", () => {
  assert.match(last("my son got a bad grade and lied about it", "i found the paper in his bag", "what do i do"), /I found the paper in your bag[^]*what didn't he understand/); same("my son got a bad grade", "what do i do");
  assert.match(last("my mom keeps giving me advice i didnt ask for", "she means well", "how do i tell her"), /because you love me[^]*ask her for advice once a week/); same("my mom gave me a cake", "how do i tell her");
});

test("Pay, a friend who cancels, money at home", () => {
  assert.match(last("i think im being underpaid", "the new guy makes more than me", "what do i do"), /^Ask for more money[^]*a boss can't forbid it/); same("my sister is taller than me", "what do i do");
  const friend = last("my friend keeps cancelling on me", "third time this month", "should i just give up"); assert.match(friend, /^Not yet, but stop chasing/); assert.doesNotMatch(friend, /they (?:does|needs|says)/);
  assert.match(last("my wife and i never agree on money", "she says im cheap", "what do we do"), /^"Cheap" mostly means[^]*Three pots/); assert.doesNotMatch(last("we always fight about money", "what do we do"), /Cheap/);
});

test("Years of silence, and nobody is sent back to somebody who hurt them", () => {
  assert.match(last("i havent talked to my brother in 5 years", "our mom is sick now", "should i call him"), /^Yes\. Not to settle the old story, but because your mom is sick[^]*"Hi, it's me\. Mom is sick/); assert.match(last("i havent spoken to my sister in 3 years", "i miss her", "what do i text her"), /it isn't over/);
  same("i havent talked to my dad in 5 years", "he used to hit me", "he beat me", "should i call him");
});

test("The first phone, and the wet one", () => {
  assert.match(last("my daughter wants a phone", "shes 10", "is that too young"), /^For a phone with everything on it, yes, at 10/); assert.match(last("my son wants a phone", "hes 14", "should i get him one"), /^At 14 many have one/); same("my daughter wants a phone call", "is that ok");
  const talk = ["i dropped my phone in the toilet", "i got it out fast", "what now", "can i charge it now"]; assert.match(last(...talk.slice(0, 2)), /^Good, that's half the battle/); assert.match(last(...talk.slice(0, 3)), /^Off, if it isn't yet/); assert.match(last(...talk), /^Not today/); same("my phone is old", "can i charge it");
  assert.match(carriedAnswer("is that too young", ["my daughter wants a phone", "shes 10"]), /at 10 that's early/);
});
