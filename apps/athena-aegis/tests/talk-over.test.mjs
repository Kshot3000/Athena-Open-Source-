import assert from "node:assert/strict";
import test from "node:test";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { talkOver } from "../ui/talk-over.mjs";

const talk = (...lines) => lines.map((line, at) => talkOver(line, lines.slice(Math.max(0, at - 4), at))), last = (...lines) => talk(...lines).at(-1);

test("A child who is bullied: listen, write down, the school", () => {
  const [, , now] = talk("my kid is being bullied", "he doesnt want to go to school", "what do i do"); assert.match(now, /^He's lucky[^]*Listen first[^]*Write it all down[^]*The school, tomorrow, in writing[^]*988/); assert.match(last("someone at school is bullying my daughter", "what should i do"), /^She's lucky/);
  assert.match(last("my child is being bullied", "what do i do"), /^They're lucky[^]*where they are safe/); assert.equal(last("my kid is being bullied", "whats the weather", "what do i do"), null);
});

test("A grandfather who still drives", () => {
  const stop = last("my grandpa is 90 and still drives", "he had a small accident", "how do i tell him to stop"); assert.match(stop, /^Not in the car[^]*"Grandpa, I know[^]*The accident scared me/); assert.doesNotMatch(stop, /police/);
  assert.match(last("my mom has dementia and she still drives", "what do i do"), /I worry when you're out there[^]*talk to her doctor|Talk to her doctor/i); assert.equal(last("my dad drives a truck", "what do i do"), null);
});

test("A cat that doesn't eat goes to the vet", () => {
  const bad = last("my cat hasnt eaten since yesterday", "shes hiding under the bed", "is that bad"); assert.match(bad, /^Take it seriously[^]*Call the vet today[^]*if she breathes[^]*did she pee today/); assert.match(last("my kitten wont eat", "should i wait"), /a kitten can't go without food/); assert.equal(last("my kid wont eat", "is that bad"), null);
});

test("Money: a declined card, 1000 dollars and debt, a wedding", () => {
  assert.match(last("my credit card got declined", "at the store", "it was so embarrassing"), /^I believe you[^]*number on the back/); assert.equal(last("it was so embarrassing"), null);
  const first = last("what should i do with 1000 dollars", "i have some debt", "which one first"); assert.match(first, /Keep \$300 aside[^]*other \$700[^]*\$168 in interest/); assert.match(last("i have some debt", "which one first"), /A small cushion first/); assert.equal(last("which one first"), null); assert.equal(last("i have 4000 dollars in credit card debt", "which one first"), null);
  const order = last("what should i do with 1000 dollars", "i have some debt", "which one first", "a visa with 800 at 24% and a car loan of 5,000 at 6%"); assert.match(order, /1\. \*\*Visa:\*\* \$800 at 24 percent, that's about \$192[^]*2\. \*\*Car loan:\*\* \$5,000 at 6 percent[^]*keep \$300 for emergencies and put \$700 on visa\. Then \$100 is left/); assert.equal(last("a visa with 800 at 24% and a car loan of 5,000 at 6%"), null);
  const cheap = last("im getting married in june", "we have like no money", "any ideas"); assert.match(cheap, /number of chairs/); assert.doesNotMatch(cheap, /church/); assert.equal(last("im getting married in june", "any ideas"), null);
});

test("A forgotten anniversary, a day off, bread, a lonely evening", () => {
  assert.match(last("my husband forgot our anniversary", "im so hurt", "should i tell him"), /^Yes, tell him\.[^]*"Our anniversary went by/); assert.match(last("my wife forgot my birthday", "should i say something"), /^Yes, tell her\.[^]*"My birthday went by/);
  assert.match(last("how do i ask for a day off", "my boss is strict", "what should i say"), /Friday the 15th/); assert.match(last("can you help me lose weight", "i love bread", "what should i eat"), /^Keep the bread[^]*One or two pounds a week/); assert.equal(last("im 15 and want to lose weight", "im 15", "i love bread", "what should i eat"), null);
  assert.match(last("i feel like nobody likes me", "not even my coworkers", "am i weird"), /^No\. And you said "I feel like"/); assert.equal(last("nobody likes me", "theres no point", "am i weird"), null); assert.equal(last("am i weird"), null);
});

test("Santa, and slow Wi-Fi", () => {
  const [how, nine, ruin] = talk("how do i tell my kid santa isnt real", "hes 9 and asking", "i dont want to ruin it"); assert.match(how, /old enough for a secret now/); assert.match(nine, /halfway there/); assert.match(ruin, /^You won't\./); assert.equal(last("i dont want to ruin it"), null);
  assert.match(last("my wifi is so slow", "netflix keeps stopping", "what do i do"), /Unplug the modem[^]*fast\.com/); assert.match(last("my internet is slow", "i already restarted the router"), /Restarted it already\? Good/); assert.equal(last("how do i fix it"), null);
  assert.match(parseQuickRequest("what do i do", new Date(2027, 0, 1), "", ["my kid is being bullied"], [], ["my kid is being bullied"]).answer, /lucky to have told you/);
  for (const text of [...talk("my kid is being bullied", "what do i do"), ...talk("my partner forgot our anniversary", "should i tell them"), ...talk("my cat wont eat", "what do i do")].filter(Boolean)) assert.doesNotMatch(text, /undefined|null|\bthey (?:is|does)\b|\bif (?:her|him) breathes|—/);
});
