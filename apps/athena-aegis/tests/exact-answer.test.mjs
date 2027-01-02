// EXACT-CARD-1: the card shows what she said, letter for letter, and nothing she did not say.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import test from "node:test";
import { readExact, readPlace, readTip } from "../ui/exact-answer.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const at = path => new URL(`../${path}`, import.meta.url), now = new Date(2027, 0, 1, 17, 30);
/** An answer as it stands on the page: without the signs of bold, and where the bold part is. */
const shown = answer => { const marks = [...answer.matchAll(/\*\*/g)].map(({ index }) => index); return [answer.replaceAll("**", ""), marks.length ? [marks[0], marks[1] - 2] : null, marks.length]; };
const card = (ask, source = "exact") => { const [text, strong] = shown(parseQuickRequest(ask, now).answer); return readExact(text, source, strong); };
const most = read => read?.parts.find(({ kind }) => kind === "most").text;

test("the result stands large, and the parts are her sentence again", () => {
  for (const [ask, figure, thing] of [["what is 15% of 80", "12", "exact/abacus"], ["$12.99 + $4.50", "$17.49", "track/money"], ["20% off 59.99", "47.99", "track/money"], ["split 86 dollars between 4 people with 20% tip", "$25.80", "track/money"], ["convert 5 miles to kilometers", "8.047 kilometers", "exact/ruler"],
    ["60 mph in km/h", "96.56 kilometers an hour", "exact/gauge"], ["350 F in C", "176.7°C", "house/temperature"], ["180 pounds in kg", "81.65 kilograms", "track/weight"], ["how many cups in a gallon", "16 cups", "exact/jug"], ["2 tb in gb", "2,000 gigabytes", "toys/computer"], ["what percent is 15 of 60", "25%", "exact/abacus"],
    ["how many hours from 9am to 5:30pm", "8 hours and 30 minutes", "clock/timer"], ["how many days between March 1 and June 15", "106 days", "signs/calendar"], ["half an acre in square feet", "21,780 square feet", "exact/ruler"]]) {
    const read = card(ask); assert.equal(most(read), figure, ask); assert.equal(read.thing, thing, ask); assert.equal(read.parts.map(({ text }) => text).join(""), shown(parseQuickRequest(ask, now).answer)[0], ask); assert.ok(existsSync(at(`ui/assets/${thing}.webp`)), thing);
    for (const { kind, text } of read.parts) if (kind === "rest") assert.doesNotMatch(text, /^\s|^[.\s]*$/, ask);
  }
});

test("a yes, pay for a year, a week, an age and a long way have a card too", () => {
  for (const [ask, figure, thing] of [["is 97 a prime number", "Yes", "exact/abacus"], ["is 91 a prime number", "No", "exact/abacus"], ["is 2028 a leap year", "Yes", "signs/calendar"], ["how much is 45 an hour a year", "About $93,600 a year", "track/money"], ["what week of the year is it", "Week 53", "signs/calendar"], ["how old is someone born in 1984", "43", "plan/cake"], ["how long is a marathon", "26.2 miles", "toys/shoe"]]) {
    const read = card(ask); assert.ok(read, parseQuickRequest(ask, now).answer); assert.equal(most(read), figure, ask); assert.equal(read.thing, thing, ask); assert.equal(read.parts.map(({ text }) => text).join(""), shown(parseQuickRequest(ask, now).answer)[0]); assert.ok(existsSync(at(`ui/assets/${thing}.webp`)), thing);
  }
  assert.deepEqual(readExact("The clocks go forward one hour on Sunday, March 14, 2027, at 2:00 AM, 71 days from now. That is for your time zone, America/Chicago.", "exact").leaf, ["Mar", "14"]);
});

test("the clock and the leaf of the calendar show the time and the day she says", () => {
  assert.deepEqual(readExact("It is 8:30 AM on Saturday in Tokyo.", "exact").clock, [255, 180]); assert.deepEqual(readExact("It is 12:15 AM.", "exact").clock, [7.5, 90]);
  assert.deepEqual(readExact("3:00 PM here is 9:00 PM in London. London is 6 hours ahead.", "exact", [16, 23]).clock, [270, 0], "the time there and not the one here");
  assert.deepEqual(card("how many days until Easter").leaf, ["Mar", "28"]); assert.deepEqual(card("what day is July 4 2027").leaf, ["Jul", "4"]);
  assert.deepEqual(readPlace("New York: 6:30 PM on Friday").clock, [195, 180]); assert.equal(readPlace("Rent: $900"), null);
  assert.deepEqual(readTip("15% is $7.80, $59.80 in all").parts.filter(({ kind }) => kind !== "mark").map(({ text }) => text), ["15%", "$7.80", "$59.80 in all"]);
});

test("a coin lies on its side and dice show what was rolled, never what was not", () => {
  const pieces = text => readExact(text, "chance")?.pieces;
  assert.deepEqual(pieces("Heads."), ["exact/heads"]); assert.deepEqual(pieces("Tails: tacos."), ["exact/tails"]); assert.deepEqual(pieces("Kopf."), ["exact/heads"]); assert.deepEqual(pieces("Tails, tails, heads. That is 1 head and 2 tails."), ["exact/tails", "exact/tails", "exact/heads"]);
  assert.deepEqual(pieces("You rolled 5."), ["exact/die5"]); assert.deepEqual(pieces("You rolled 6, 1 and 3, plus 2. That is 12 in all."), ["exact/die6", "exact/die1", "exact/die3"], "what is added is no die");
  for (const text of ["You rolled 5 with a 20-sided die.", "You rolled 4 and 2 with 20-sided dice, plus 3. That is 9 in all.", "You rolled 20."]) assert.deepEqual(pieces(text), ["signs/wheel"], text);
  assert.deepEqual(readExact("Ten of hearts.", "chance").card, ["10", "♥", "hearts"]); assert.equal(most(readExact("Sushi. Picked at random from 3 choices.", "chance")), "Sushi"); assert.equal(pieces("I can flip up to 100 coins at once."), undefined);
  for (let i = 0; i < 40; i++) for (const ask of ["flip a coin", "flip 3 coins", "roll two dice", "roll 3d6+2", "roll a d8", "pick a card", "random number", "pick one: tacos, pizza or sushi"]) { const text = parseQuickRequest(ask, now).answer, read = readExact(text, "chance"); assert.ok(read, `${ask}: ${text}`); assert.equal(read.parts.map(({ text }) => text).join(""), text); }
});

test("what is no plain figure stays a sentence, and so does all about an emergency or a medicine", () => {
  for (const text of ["Hold it under cool running water for 20 minutes.", "February has 28 days, and 29 in a leap year. In 2027 it has 28."]) assert.equal(readExact(text, "exact"), null, text);
  for (const text of ["The most in one day is 4,000 mg.", "Call a doctor at 104°F (40°C).", "After two drinks wait 4 hours."]) { const from = text.search(/\d/); assert.equal(readExact(text, "exact", [from, text.length - 1]), null, text); }
});

test("each picture is there, small, used, and can be drawn again", () => {
  const scenes = readFileSync(at("release/abilities/exact.py"), "utf8"), used = readFileSync(at("ui/exact-answer.mjs"), "utf8") + readFileSync(at("ui/olympus.css"), "utf8"), there = readdirSync(at("ui/assets/exact")).map(file => file.replace(".webp", ""));
  assert.equal(there.length, 14); for (const name of there) { assert.ok(statSync(at(`ui/assets/exact/${name}.webp`)).size < 12_000, name); if (/^die[1-6]$/.test(name)) continue; assert.match(scenes, new RegExp(`@exact\\ndef ${name}\\(`), name); assert.ok(used.includes(`exact/${name}`) || /heads|tails/.test(name), name); }
  assert.match(readFileSync(at("ui/olympus.css"), "utf8"), /prefers-reduced-motion:reduce\)\{#messages \.figure-card\[data-throw\]::before/, "nothing turns when motion is off");
});
