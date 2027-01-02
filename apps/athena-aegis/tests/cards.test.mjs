// CARDS-1: a card is made when a card is asked for, there are words for every
// occasion, and the page is named wherever a page has to be.
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import test from "node:test";
import { DESIGNS, PAPERS, artOf, fitText, heightOf, linesOf } from "../ui/cards-art.mjs";
import { cardAnswer, parseCardRequest } from "../ui/cards-source.mjs";
import { KINDS, TONES, frontOf, kindOfDay, tonesOf, wordsFor } from "../ui/cards-words.mjs";
import { fileName, paperFor } from "../ui/cards-view.mjs";
import { routeOf } from "./everyday/route.mjs";

const MAY = new Date(2027, 4, 3), asked = text => { const got = parseCardRequest(text, MAY); return got && [got.kind, got.name, got.age, got.tone]; };

test("a card is asked for in many ways", () => {
  for (const [text, ...want] of [
    ["make a birthday card for my dad", "birthday", "Dad", 0, "warm"], ["Can you make a card for Sarah's birthday?", "birthday", "Sarah", 0, "warm"], ["make my dad a birthday card", "birthday", "Dad", 0, "warm"],
    ["make a card for my mom's 70th birthday", "birthday", "Mom", 70, "warm"], ["I need a get well card for my friend Tom", "getwell", "Tom", 0, "warm"], ["create a thank you card for my neighbor", "thanks", "", 0, "warm"],
    ["design a funny birthday card for uncle bob who is turning 50", "birthday", "Uncle Bob", 50, "funny"], ["make a card for Anna and Ben", "birthday", "Anna and Ben", 0, "warm"], ["make a valentine's day card for my girlfriend", "love", "my love", 0, "warm"],
    ["make a card for my sister's wedding", "wedding", "", 0, "warm"], ["make a mother’s day card", "mother", "", 0, "warm"], ["make a card for christmas", "christmas", "", 0, "warm"], ["make a card I can print", "birthday", "", 0, "warm"],
    ["haz una tarjeta de cumpleaños para mi madre", "birthday", "Mamá", 0, "warm"], ["fais une carte d'anniversaire pour ma mère", "birthday", "Maman", 0, "warm"], ["mach eine Geburtstagskarte für meine Mutter", "birthday", "Mama", 0, "warm"], ["fai un biglietto di compleanno per mia madre", "birthday", "Mamma", 0, "warm"], ["faça um cartão de aniversário para minha mãe", "birthday", "Mãe", 0, "warm"],
  ]) assert.deepEqual(asked(text), want, text);
  assert.equal(parseCardRequest("make a 60th birthday card for grandpa from Kim", MAY).from, "Kim"); assert.equal(parseCardRequest("make a christmas card with a photo").photo, true);
  assert.deepEqual(parseCardRequest("open greeting cards"), {}); assert.equal(parseCardRequest("make me a card", new Date(2026, 11, 20)).kind, "christmas");
  for (const text of ["make a birthday card for my dad", "make me a christmas card", "open greeting cards", "go to greeting cards"]) assert.equal(routeOf(text), "card", text);
});

test("other cards, and words alone, stay where they were", () => {
  for (const text of ["write a card for my mom", "what do i write in a card for my boss", "make a business card", "make a card game", "make flash cards about biology", "card for my grandpa, hes 80 and loves fishing", "i need a gift card", "i want a credit card", "i need a new card for my wallet", "draw a card for my mom",
    "make a card for my website", "paint a greeting card with a fox", "i want to play a card game", "make a report card", "how do i make a card", "make a birthday invitation", "i need a sim card", "make a birthday card for my dad and one for my mom", "pick a card", "add a birthday card to my shopping list", "quiero una tarjeta de crédito", "je veux une carte de Paris", "ich brauche eine Karte", "ich brauche eine Speicherkarte"]) assert.equal(parseCardRequest(text, MAY), null, text);
  assert.equal(routeOf("write a birthday card for my mom"), "quick");
});

test("every occasion has a front, a picture and words, in every language", () => {
  for (const [kind, [, , design]] of Object.entries(KINDS)) {
    assert.ok(DESIGNS[design], kind); assert.ok(tonesOf(kind).includes("warm"), kind);
    for (const tone of TONES) for (const name of ["", "Mom", "Sarah", "my love"]) for (const age of [0, 21, 70]) for (const polite of [true, false]) for (const text of wordsFor({ kind, tone, name, age, polite })) { assert.doesNotMatch(text, /[{}]|undefined|NaN|\bfunction\b/, `${kind} ${tone}`); assert.match(text, /^(?:\p{Lu}|70)/u, `${kind} ${tone}: ${text}`); assert.ok(text.length <= 900); }
    for (const language of ["es", "fr", "de", "it", "pt"]) { const words = wordsFor({ kind }, language); assert.equal(words.length, 2, `${language} ${kind}`); assert.ok(words.every(text => text.length > 8) && frontOf({ kind }, language).length <= 60); if (!["es", "it", "pt"].includes(language)) assert.notEqual(frontOf({ kind }, language), frontOf({ kind })); }
  }
  assert.equal(frontOf({ kind: "birthday", age: 70 }), "Happy 70th birthday"); assert.equal(frontOf({ kind: "birthday", age: 21 }), "Happy 21st birthday"); assert.equal(frontOf({ kind: "birthday", age: 12 }), "Happy 12th birthday");
  assert.match(wordsFor({ kind: "birthday", name: "Mom", age: 70 })[0], /70 years/); assert.doesNotMatch(wordsFor({ kind: "sympathy", name: "Tom" }).join(), /Tom/); assert.match(wordsFor({ kind: "anniversary", name: "Ann and Bo" })[0], /you both/);
  assert.deepEqual([new Date(2026, 11, 24), new Date(2026, 11, 30), new Date(2027, 1, 10), MAY].map(kindOfDay), ["christmas", "newyear", "love", "birthday"]);
  assert.equal(new Set([{}, { kind: "birthday" }, { kind: "birthday", photo: true }].map(cardAnswer)).size, 3);
});

test("words are broken into lines that fit, and made smaller until they do", () => {
  const c = { font: "", measureText: text => ({ width: text.length * Number(/ (\d+)px/.exec(c.font)[1]) / 2 }) }; c.font = "600 20px x";
  assert.deepEqual(linesOf(c, "one two three\n\nfour", 80), ["one two", "three", "", "four"]); assert.ok(linesOf(c, "a".repeat(40), 80).every(line => line.length <= 8)); assert.equal(linesOf(c, "a".repeat(40), 80).join(""), "a".repeat(40));
  const box = { font: "x", weight: 600, from: 80, to: 20, wide: 400, high: 300, line: 1 }, long = fitText(c, "word ".repeat(40), box); assert.equal(fitText(c, "Hi", box).size, 80); assert.ok(long.size < 80 && long.size * long.lines.length <= 300);
});

test("paper and file names", () => {
  assert.deepEqual(["en-US", "en", "es-MX", "de-DE", "en-GB", "fr", undefined].map(paperFor), ["letter", "letter", "letter", "a4", "a4", "a4", "a4"]);
  for (const paper of Object.keys(PAPERS)) assert.ok(heightOf(paper) > 1200 && heightOf(paper) < 1500);
  assert.equal(fileName("Mom"), "Card for Mom"); assert.equal(fileName(" "), "Greeting card"); assert.equal(fileName('A/B: "C"?'), "Card for A B C"); assert.equal(fileName("..."), "Greeting card"); assert.ok(fileName("x".repeat(90)).length < 60);
  // CARDS-3D-1: every front has its picture, and together they stay small.
  const sizes = Object.keys(DESIGNS).map(design => statSync(new URL(artOf(design), new URL("../ui/", import.meta.url))).size); assert.equal(sizes.length, 8); assert.ok(sizes.every(size => size > 20_000 && size < 260_000), String(sizes)); assert.ok(sizes.reduce((a, b) => a + b) < 1_500_000, String(sizes));
  // Nothing of a card is stored or sent.
  for (const file of ["cards-view.mjs", "cards-art.mjs", "cards-words.mjs", "cards-source.mjs"]) assert.doesNotMatch(readFileSync(new URL(`../ui/${file}`, import.meta.url), "utf8"), /localStorage|setItem|fetch\(|https?:/, file);
});

test("good luck, and goodbye: for whom, and what the luck is for", () => {
  const made = words => { const { kind, name = "", aim = "" } = parseCardRequest(words) ?? {}; return [kind, name, aim]; };
  assert.deepEqual(made("make a good luck card for anna's driving test"), ["luck", "Anna", "driving test"]);
  assert.deepEqual(made("make a good luck card for anna on her driving test"), ["luck", "Anna", "driving test"]);
  assert.deepEqual(made("make a good luck card for my daughter's first day of school"), ["luck", "my dear daughter", "first day of school"]);
  assert.deepEqual(made("make a card for my son because he has a big exam tomorrow"), ["luck", "my dear son", ""]);
  for (const words of ["make a goodbye card for my coworker lisa", "make a farewell card for lisa", "make a going away card for lisa", "make a card for lisa who is leaving", "make a we'll miss you card for lisa"]) assert.deepEqual(made(words), ["goodbye", "Lisa", ""], words);
  // A new job is good news, and a birthday stays one.
  assert.equal(made("make a card for anna's new job")[0], "congrats"); assert.equal(made("make a card for my sister because she got a new job")[0], "congrats"); assert.equal(made("make a card for my husband's birthday")[0], "birthday");
  assert.match(wordsFor(parseCardRequest("make a good luck card for anna's driving test"))[0], /^Good luck, Anna![^]*fingers crossed for your driving test\.$/);
});
