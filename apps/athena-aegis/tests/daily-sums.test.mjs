// DAILY-SUMS-1 and CROWD-1: the figuring of an ordinary week, in the words people use, and the next sentence after it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { thenSaid } from "../ui/before-due.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const NOW = new Date(2027, 0, 1, 10, 5), asked = (...words) => parseQuickRequest(words.at(-1), NOW, words.at(-2) ?? "", words.slice(0, -1), [], words.slice(0, -1))?.answer ?? "";
const each = rows => { for (const [words, answer] of rows) assert.match(asked(...[words].flat()), answer, [words].flat().join(" / ")); };

test("sleep, and when to leave, be done or get up", () => each([
  ["if i go to bed at 11 and wake up at 6:30 how long do i sleep", /^\*\*7 hours 30 minutes\*\*/],
  ["what time should i go to bed if i wake up at 6", /^Be asleep by \*\*10(?::00)? PM\*\* for 8 hours/],
  ["i have to be there at 5 and it takes 45 minutes when should i leave", /^Leave by \*\*4:15\*\*/],
  ["the movie starts at 7:15 and is 2 hours 20 minutes when does it end", /9:35/],
  ["i worked from 8:30 to 5:15 with a half hour lunch how many hours", /^\*\*8 hours 15 minutes\*\*/],
  ["8:30 to 5:15 minus a 30 minute lunch", /^\*\*8 hours 15 minutes\*\*/],
]));

test("prices, shares and debts", () => each([
  ["if 3 apples cost 2.40 how much are 7", /^\*\*\$5\.60\*\* for 7 apples/],
  ["what's 20 percent of 85 split 3 ways", /^\*\*5\.67\*\* each\. 20% of 85 is 17/],
  ["20% tip on 85 split 3 ways", /34(?:\.00)?/],
  ["3000 at 24 percent paying 150 a month", /^About 26 months/],
  ["i owe 3000 at 24 percent and pay 150 a month when am i done", /^About 26 months/],
  ["i have 3 classes a week for 12 weeks how many classes", /^\*\*36\*\* classes/],
  ["how much is 3 quarters 2 dimes and a nickel", /\$1/],
  ["the recipe serves 4 and i need it for 6, it says 2 cups of rice", /^\*\*3 cups of rice\*\*/],
  ["double a recipe that needs 2 1/2 cups flour", /\*\*5 cups\*\*/],
]));

test("CROWD-1: how much to buy for a party", () => each([
  ["how many pizzas for 15 people", /\*\*6 large pizzas\*\*/], ["how many pizzas should i order for 20 kids", /20 children about \*\*5 large pizzas\*\*/],
  ["how many pizzas for 10 adults and 6 kids", /\*\*6 large pizzas\*\*/], ["how many hot dogs for 30 people", /\*\*45 hot dogs\*\*.*5 packs and 6 packs of buns/],
  ["how much ground beef for burgers for 12 people", /\*\*4 to 5 pounds\*\* of ground beef.*160°F/], ["how much taco meat for 20 people", /\*\*5 to 7 pounds\*\*/],
  ["how much pulled pork for 25 people", /\*\*17 pounds\*\* of boneless pork shoulder/], ["how much chicken for 12 people", /\*\*6 pounds\*\* of boneless chicken.*165°F/],
  ["how much chili for 20 people", /\*\*2 gallons\*\*/], ["how much pasta for 8 people", /\*\*2 to 2½ pounds\*\* of dry pasta/],
  ["how much ice for 20 people", /\*\*20 to 40 pounds\*\*/], ["what size cake for 20 people", /\*\*one 9 by 13 inch cake\*\*/],
  // Potato salad was taken for mashed potatoes: ten pounds of them.
  ["how much potato salad for 20 people", /\*\*3 quarts\*\* of potato salad/], ["how much mashed potatoes for 20 people", /\*\*10 pounds\*\* of potatoes/],
]));

test("the next sentence changes one figure of it", () => each([
  [["how many pizzas for 15 people", "and for 25 people"], /25 people about \*\*10 large pizzas/],
  ["how many pizzas should i order for the party", /^For how many people\?/],
  [["how many pizzas should i order for the party", "15 people"], /\*\*6 large pizzas/], [["how much ice do we need for the cookout", "about 20 people", "and for 30 people"], /30 people about \*\*30 to 60 pounds/],
  [["how many pizzas should i order for the party", "there are 10 adults and 6 kids"], /\*\*6 large pizzas\*\*/],
  [["if 3 apples cost 2.40 how much are 7", "and 10"], /^\*\*\$8\.00\*\* for 10 apples/], [["if 3 apples cost 2.40 how much are 7", "what about 12 apples"], /^\*\*\$9\.60\*\*/],
  [["if i go to bed at 11 and wake up at 6:30 how long do i sleep", "what if i go to bed at 10"], /^\*\*8 hours 30 minutes/],
  [["if i go to bed at 11 and wake up at 6:30 how long do i sleep", "and if i wake up at 7"], /^\*\*8 hours\*\*/],
  [["i have to be there at 5 and it takes 45 minutes when should i leave", "what if i have to be there at 6"], /^Leave by \*\*5:15\*\*/],
  [["i owe 2400 and pay 150 a month when am i done", "at 24 percent"], /^About 20 months/],
  [["i owe 2400 and pay 150 a month when am i done", "what if i pay 200"], /^In \*\*12 months\*\*/],
  [["i owe 2400 and pay 150 a month when am i done", "at 24 percent", "thanks", "what if i pay 200"], /^About 14 months/],
  [["how many pizzas for 15 people", "and for 25 people", "what about 40"], /40 people about \*\*15 large/],
  [["i worked from 8:30 to 5:15 with a half hour lunch how many hours", "how much is that at 18 an hour"], /^\*\*\$148\.50\*\* for 8\.25 hours/],
  [["i have 3 classes a week for 12 weeks how many classes", "and for 20 weeks"], /^\*\*60\*\*/],
  [["how much gas do i need for 350 miles at 28 mpg", "and at 3.20 a gallon"], /\*\*\$40\.00\*\*/],
]));

test("\"remind me then\" takes the hour out of her answer", () => {
  assert.equal(thenSaid("remind me then", "Leave by **7:25** to be there at 8:00."), "remind me to leave at 7:25");
  assert.equal(thenSaid("ok, set an alarm for then", "Be asleep by **10 PM** for 8 hours"), "set an alarm for 10 PM");
  assert.equal(thenSaid("remind me to pack then", "Leave by **7:25** to be there"), "remind me to pack at 7:25");
  for (const [text, answer] of [["remind me then", "You have nothing planned."], ["remind me tomorrow", "Leave by **7:25** to be there"], ["remind me then", undefined]]) assert.equal(thenSaid(text, answer), "");
});

test("what only sounds like a sum goes on to her", () => {
  for (const words of ["i slept 6 hours", "i go to bed at 11", "the movie starts at 7", "how do i make a pizza for 4 people", "how much ice is in antarctica", "how many burgers does mcdonalds sell", "i have 3 classes a week", "what should i cook for 6 people", "wake me up at 7"]) assert.equal(asked(words), "", words);
  for (const next of ["and 3 eggs", "thanks", "remind me at 7", "and set a timer for 10 minutes", "add 12 eggs to my list", "i'm 25"]) for (const first of ["how many pizzas for 15 people", "if i go to bed at 11 and wake up at 6:30 how long do i sleep", "if 3 apples cost 2.40 how much are 7"]) assert.equal(asked(first, next), "", `${first} / ${next}`);
});

test("the everyday sentences kept beside it are all answered", () => {
  const list = readFileSync(new URL("./everyday/daily-sums.txt", import.meta.url), "utf8").split("\n").filter(line => line && !line.startsWith("#"));
  assert.ok(list.length >= 60); assert.deepEqual(list.filter(words => !asked(words)), []);
});
