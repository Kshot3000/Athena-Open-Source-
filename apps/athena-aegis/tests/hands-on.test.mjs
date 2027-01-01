import assert from "node:assert/strict";
import test from "node:test";
import { handsOn } from "../ui/hands-on.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { asTyped } from "../ui/typing.mjs";

const now = new Date(2027, 0, 1, 10), said = (text, earlier = "") => parseQuickRequest(asTyped(text), now, earlier, earlier ? [earlier] : [])?.answer ?? "";
const all = list => { for (const [text, words] of list) assert.match(said(text), words, text); };
const not = list => { for (const text of list) assert.equal(handsOn(text, "", "en-US"), null, text); };

test("A flat tire: safe place first, nuts before the jack, nobody under the car", () => {
  for (const text of ["how do I change a flat tire", "i have a flat tire", "my tire is flat what do i do"]) {
    const answer = said(text); assert.match(answer, /^\*\*First: is it safe there/, text); assert.ok(answer.indexOf("loosen each nut") < answer.indexOf("Jack under"), text); assert.match(answer, /Never put any part of you under the car[^]*not over 50 mph/);
  }
});

test("A check, and the amount in words", () => {
  assert.match(said("how do i write a check"), /^1\. \*\*Top right[^]*sign it[^]*VOID/);
  assert.match(said("how do i write a check for $1,250.75"), /\*\*1,250\.75\*\*, on the line \*\*One thousand two hundred fifty and 75\/100\*\*/);
  assert.match(said("how do i write a check for 85 dollars"), /\*\*Eighty-five and 00\/100\*\*/); assert.match(said("how do i fill out a check for $300"), /\*\*Three hundred and 00\/100\*\*/); assert.match(said("how do i write a check for $12,019.05"), /\*\*Twelve thousand nineteen and 05\/100\*\*/);
  not(["write a checklist for the trip", "how do i write a check in email", "what do i do if my check bounced"]);
});

test("A wasp nest is never pulled off with a pole", () => all([["how do i get rid of a wasp nest", /^\*\*Leave it alone if it isn't in the way[^]*pest service[^]*in a wall[^]*\*\*Never\*\* fire[^]*pole/], ["theres a hornets nest on my porch", /emergency help/]]));

test("Credit: what a number means, and where it stands", () => {
  const ask = text => handsOn(text, "", "en-US");
  assert.match(ask("what is a good credit score"), /^\*\*From 670 up it's good/); assert.match(ask("is 680 a good credit score"), /^680 counts as \*\*good/); assert.match(ask("my credit score is 540 is that bad"), /^540 counts as \*\*poor/);
  assert.match(ask("how do i check my credit score for free"), /The score isn't in there/); assert.equal(ask("how do i raise my credit score"), null); assert.equal(handsOn("what is a good credit score", "", "de-DE"), null);
});

test("Protein by weight, also when the weight comes afterwards", () => {
  assert.match(said("how much protein do i need"), /0\.36 grams for every pound[^]*Kidney disease/); assert.match(said("i weigh 180 pounds", "how much protein do i need"), /^At 180 pounds: \*\*at least about 65 grams/); assert.match(said("how much protein should i eat a day if i weigh 82 kg"), /about 66 grams/);
  assert.equal(handsOn("i weigh 180 pounds", "how are you"), null); not(["how much protein does my dog need", "how much protein do i need to build muscle"]);
});

test("The rest of what somebody shows you once", () => all([
  ["how do I tie a tie", /wide end\*\* hangs on your right[^]*Up\*\* from below[^]*belt buckle/], ["how do i sharpen a kitchen knife", /15 to 20 degrees/], ["how do i iron a shirt", /Collar[^]*Shoulders[^]*Sleeves/], ["how do i defrost chicken fast", /cold water every 30 minutes[^]*165°F/], ["can i thaw chicken on the counter", /Not on the counter/],
  ["how long should i nap", /^\*\*20 to 30 minutes/], ["why are my plants turning yellow", /too much water/], ["why does my knee click", /Without pain it's nearly always harmless[^]*hurts or swells/], ["how do i stop my glasses from fogging up", /dish soap/], ["how do i keep avocados from turning brown", /Don't keep it in a bowl of water/], ["how do i get my dog to stop barking", /Barking gets nothing/],
]));

test("What only sounds like it stays with her", () => not([
  "how do i tie a bow tie", "how do i tie my shoes", "how often should i change my tires", "how do i change a bike tire", "how long should my baby nap", "why are my tomato leaves yellow", "it sounds like a barking dog", "my neighbor's dog wont stop barking", "i heard a pop in my knee when i fell", "write a story about a wasp nest", "can i refreeze thawed chicken", "how do i iron a shirt without an iron",
]));
