// TRUE-CARDS-1, USUAL-SHARES-1: what is known by heart comes from lists, not from her small model, and a home budget has figures in it.
import assert from "node:assert/strict";
import test from "node:test";
import { familyKind } from "../ui/family-help.mjs";
import { factCards } from "../ui/flash-facts.mjs";
import { CAPITALS, FACTS, readyFor, readyName } from "../ui/flash-ready.mjs";
import { parseFlashRequest } from "../ui/flash-source.mjs";
import { LIMITS } from "../ui/flash-store.mjs";
import { PLANETS } from "../ui/solar-source.mjs";
import { givenSheet, parseStudioRequest, sheetCells } from "../ui/studio-source.mjs";
import { sheetNext } from "../ui/studio-talk.mjs";
import { withWriteHint } from "../ui/write-it.mjs";

const back = (id, front) => factCards(id).find(card => card.front === front)?.back;

test("every list is whole, and no card stands in it twice", () => {
  const many = { world: 197, europe: 46, asia: 48, africa: 54, north: 23, south: 12, oceania: 14, abbreviations: 51, presidents: 47, planets: 23, elements: 118, bones: 27, nato: 26, morse: 36, greek: 24, numerals: 26 };
  assert.deepEqual(Object.keys(FACTS).sort(), Object.keys(many).sort());
  for (const [id, count] of Object.entries(many)) {
    const cards = factCards(id); assert.equal(cards.length, count, id); assert.equal(new Set(cards.map(card => card.front)).size, count, id); assert.ok(readyName(id));
    for (const card of cards) for (const side of [card.front, card.back]) assert.ok(side && side.length <= LIMITS.side && !/[|]|undefined/.test(side), `${id}: ${side}`);
  }
  assert.equal(factCards("nothing"), null);
});

test("facts that are easy to get wrong", () => {
  assert.equal(back("world", "Australia"), "Canberra"); assert.equal(back("world", "Turkey"), "Ankara"); assert.match(back("africa", "Equatorial Guinea"), /^Ciudad de la Paz/); assert.match(back("south", "Bolivia"), /^Sucre\n.*La Paz/);
  assert.match(back("elements", "Gold"), /^Au\nnumber 79$/); assert.match(back("elements", "Oganesson"), /118/); assert.match(back("presidents", "Who was the 16th US president?"), /^Abraham Lincoln\n1861 to 1865/); assert.match(back("presidents", "Who was the 22nd US president?"), /Cleveland/); assert.ok(back("presidents", "Who was the 11th US president?"));
  assert.match(back("planets", "Which planet has the most moons?"), /^Saturn/); assert.equal(back("morse", "S"), "· · ·"); assert.equal(back("numerals", "XLIX"), "49");
  const [order] = factCards("planets"); assert.equal(order.back, PLANETS.filter(one => one.kind === "planet").map(one => one.name).join(", "));
  const states = factCards("abbreviations").map(card => card.front); assert.ok(CAPITALS.every(([state]) => states.includes(state)));
  const roman = said => [...said].reduce((sum, sign, at, all) => { const worth = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }, here = worth[sign]; return sum + (here < (worth[all[at + 1]] ?? 0) ? -here : here); }, 0);
  for (const card of factCards("numerals")) assert.equal(String(roman(card.front)), card.back);
});

test("a quiz on what is known by heart opens the list", () => {
  for (const [said, id] of Object.entries({ "quiz me on european capitals": "europe", "Quiz me on the capitals of Africa": "africa", "test me on the periodic table": "elements", "i need to learn the capitals of europe": "europe", "help my son learn his state capitals": "", "help me learn the state capitals": "capitals", "quiz my son on multiplication": "tables", "give me a quiz about the planets": "planets", "teach me morse code": "morse", "make flash cards about the us presidents": "presidents", "flash cards of countries and capitals": "world", "help me memorize the nato alphabet": "nato", "make flash cards of the bones in the body": "bones", "make 20 flash cards on roman numerals": "numerals" })) {
    if (id) assert.deepEqual(parseFlashRequest(said), { action: "ready", ready: id }, said);
  }
  // Something to understand is a lesson, and what is not on a list is not claimed to be.
  for (const said of ["teach me about the planets", "quiz me on dwarf planets", "quiz me on the bones", "quiz me on the civil war", "help me study for my biology test", "quiz me on the presidents of France", "i need to learn to drive", "teach me spanish", "help me learn the guitar", "what is the capital of Peru"]) assert.equal(parseFlashRequest(said)?.ready, undefined, said);
  assert.equal(readyFor("the planets", "de"), null);
});

test("a home budget with an income has the usual shares in it, and they add up", () => {
  const total = plan => plan.rows.slice(2).reduce((sum, row) => sum + Number(row[1].replace(/[^\d.]/g, "")), 0), at = (plan, name) => plan.rows.find(row => row[0] === name)[1];
  for (const [said, income] of [["make a budget spreadsheet for a family of four with 4800 a month", 4800], ["make a budget for 5k a month", 5000], ["create a budget spreadsheet with 60000 a year income", 5000], ["make a family budget on 1000 a week", 4333], ["i make 4000 a month, make me a budget", 4000]]) {
    const plan = givenSheet(said); assert.ok(plan?.usual, said); assert.equal(Number(at(plan, "Income")), income, said); assert.equal(total(plan), income, said);
    assert.equal(sheetCells(plan).total[1].value, 0, said);
  }
  const own = givenSheet("make a budget for $4800 a month, rent is 1500"); assert.equal(at(own, "Rent or mortgage"), "$1500"); assert.equal(total(own), 4800);
  // Another kind of budget, or a figure that has no place, is left to her.
  for (const said of ["make a budget for a wedding of 20000", "make a marketing budget of 5000 a month", "make a budget for 4800 a month with 300 for the dog", "make a budget for 1000 a month, rent 1500"]) assert.ok(!givenSheet(said)?.usual, said);
});

test("she talks about that budget in plain words", () => {
  const sheet = { ...givenSheet("make a budget for 4800 a month") }, say = words => sheetNext(words, { title: "Monthly budget", sheet });
  assert.match(say("what costs the most?").answer, /^Rent or mortgage, with 1,340\.$/);
  assert.match(say("make the rent 1400").answer, /That is 60 more than comes in\./);
});

test("a cover letter claims no work that nobody told her about", () => {
  const hint = said => withWriteHint([{ role: "user", content: said }], said)[0].content.slice(said.length);
  assert.match(hint("write a cover letter for a job at a bakery"), /do not make it up.*\[a job you had\]/); assert.match(hint("write me a cover letter for a nursing job, i have 5 years in a nursing home"), /Claim no job, place or skill that they did not tell you/);
  assert.doesNotMatch(hint("write a letter to my landlord about the heater"), /work they have done|Claim no job/);
});

test("what it is about may stand before the kind of file", () => {
  for (const [said, kind] of Object.entries({ "make a packing list spreadsheet for a camping trip": "sheet", "make a meal plan in excel": "sheet", "make a chore chart spreadsheet for my kids": "sheet", "make a volcano powerpoint for school": "slides", "help me budget 4800 a month": "sheet" })) assert.equal(parseStudioRequest(said)?.kind, kind, said);
  for (const said of ["make a formula in excel", "create a pivot table in excel", "write an email about the spreadsheet", "make a list of spreadsheet programs", "write a joke about powerpoint", "make a playlist for my slideshow", "i need help with a presentation", "help me budget better"]) assert.equal(parseStudioRequest(said), null, said);
  assert.equal(familyKind("make a packing list spreadsheet for a camping trip"), ""); assert.equal(familyKind("make a packing list for a camping trip"), "pack");
});
