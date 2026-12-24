// DICTIONARY-1: the book is whole, a word is found in the ways people write
// it, and what she says comes from the book or goes to her model.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import test from "node:test";
import { DAY_WORDS, apart, createBook, keyOf, shardOf, stems, wordFor } from "../ui/words-book.mjs";
import { parseWordRequest, wordAnswer } from "../ui/words-ask.mjs";
import { starsAround } from "../ui/words-view.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { routeOf } from "./everyday/route.mjs";

const folder = new URL("../ui/vendor/wordnet/", import.meta.url), read = name => readFileSync(new URL(`../ui/${name}`, import.meta.url), "utf8");
const load = async name => { const file = new URL(`${name}.bin`, folder); return existsSync(file) ? JSON.parse(gunzipSync(readFileSync(file))) : null; };
const book = createBook({ load }), answer = async ask => { const request = parseWordRequest(ask); return request && wordAnswer(request, await book.find(request.word)); };

test("the book is whole: every word is in the file it is looked for in, and every link leads somewhere", async () => {
  const about = JSON.parse(readFileSync(new URL("book.json", folder), "utf8")), all = new Map(); let bytes = 0;
  for (const name of about.files) { bytes += statSync(new URL(`${name}.bin`, folder)).size; for (const [key, parts] of Object.entries(await load(name))) { assert.equal(shardOf(key), name, key); assert.equal(keyOf(key), key); all.set(key, parts); } }
  assert.deepEqual(readdirSync(folder).filter(name => name.endsWith(".bin")).map(name => name.slice(0, -4)).sort(), [...about.files].sort());
  assert.equal(about.words, 127365); assert.equal([...all.values()].filter(parts => parts[0].w).length, about.words); assert.ok(bytes < 11e6, `${bytes} bytes`);
  for (const [key, parts] of all) for (const part of parts) {
    if (part.of) { for (const word of part.of) assert.ok(all.has(keyOf(word)), `${key}: ${word}`); if (!part.w) continue; }
    assert.ok("nvar".includes(part.p) && part.s.length, key);
    for (const sense of part.s) { assert.ok(sense.d, key); for (const list of "snofbur") for (const word of sense[list] ?? []) if (!all.has(keyOf(word))) assert.fail(`${key}: ${word}`); }
  }
  const licence = readFileSync(new URL("LICENSE.txt", folder), "utf8"); assert.match(licence, /Princeton University/); assert.match(licence, /Creative Commons Attribution 4\.0/);
});
test("a word is found in its forms, its capitals and with a hyphen or without", async () => {
  for (const [typed, word] of [["happy", "happy"], ["  HAPPY ", "happy"], ["mice", "mouse"], ["went", "go"], ["boxes", "box"], ["jogged", "jog"], ["cities", "city"], ["polish", "polish"], ["Polish", "Polish"], ["ice cream", "ice cream"], ["well known", "well-known"], ["dog's", "dog"]]) assert.equal((await book.find(typed))?.word, word, typed);
  assert.equal((await book.find("mice")).form, "mice"); assert.equal((await book.find("happy")).form, undefined);
  for (const none of ["", "   ", "zzqxv", "hasOwnProperty", "__proto__", "x".repeat(200), "…"]) assert.equal(await book.find(none), null, none);
  assert.deepEqual([shardOf("Ice cream"), shardOf("a"), shardOf("3-D"), shardOf("éclair")], ["ic", "0", "0", "ec"]); assert.ok(stems("running").includes("run")); assert.ok(!stems("glass").includes("glas"));
});
test("words that begin like it, and what a misspelled one may have been", async () => {
  assert.ok((await book.begins("ubiquito")).includes("ubiquitous")); assert.equal((await book.begins("dog"))[0], "dog"); assert.ok((await book.begins("a")).length === 0); assert.ok((await book.begins("se", 5)).length === 5);
  for (const [typed, word] of [["definately", "definitely"], ["recieve", "receive"], ["neccessary", "necessary"], ["seperate", "separate"], ["wierd", "weird"], ["ocurred", "occurred"]]) assert.ok((await book.near(typed)).includes(word), typed);
  assert.deepEqual([apart("abc", "abc"), apart("wierd", "weird"), apart("abc", "abd"), apart("abc", "abcdef")], [0, 1, 1, 3]); assert.deepEqual(await book.near("zzqxv"), []);
});
test("a file is read once, and tried again when it could not be read", async () => {
  let reads = 0; const once = createBook({ load: async name => { reads++; return load(name); } }); await Promise.all([once.find("happy"), once.find("happiness")]); assert.equal(reads, 1);
  let fails = true; const later = createBook({ load: async name => { if (fails) throw new Error("no"); return load(name); } }); await assert.rejects(later.find("happy")); fails = false; assert.equal((await later.find("happy")).word, "happy");
});
test("asked for in plain words", () => {
  for (const [ask, want, word] of [
    ["define ubiquitous", "meaning", "ubiquitous"], ["What does “ubiquitous” mean?", "meaning", "ubiquitous"], ["what's the definition of irony", "meaning", "irony"], ["hey Athena, what is the meaning of the word candor", "meaning", "candor"], ["ephemeral meaning", "meaning", "ephemeral"], ["look up quixotic in the dictionary", "meaning", "quixotic"], ["can you define love please", "meaning", "love"], ["define slay", "meaning", "slay"],
    ["another word for happy", "like", "happy"], ["what's a synonym for big?", "like", "big"], ["give me 5 synonyms for angry", "like", "angry"], ["give me a better word for good", "like", "good"], ["words like brave", "like", "brave"], ["happy synonyms", "like", "happy"], ["i need another word for important", "like", "important"],
    ["what's the opposite of generous", "against", "generous"], ["antonyms for light", "against", "light"], ["opposite of a hero", "against", "hero"],
  ]) assert.deepEqual(parseWordRequest(ask), { want, word }, ask);
  for (const ask of ["what does that mean", "what do you mean", "what does love mean to you", "what's the meaning of life", "what does my dream mean", "what does slay mean", "define recursion in python", "another word for happy in spanish", "what does the song mean", "what does E=mc2 mean", "define a function f(x)", "what's the opposite of what I said", "write a poem about the word love", "what does it mean when a cat purrs", "give me 5 ideas", "word", "", "define", "what does the error code mean"]) assert.equal(parseWordRequest(ask), null, ask);
  for (const [ask, want] of [["define ubiquitous", "word"], ["another word for happy", "word"], ["what does apr mean", "quick"], ["how do you say happy in spanish", null]]) if (want) assert.equal(routeOf(ask), want, ask);
});
test("she answers from the book, by what the word means", async () => {
  assert.match(await answer("define ubiquitous"), /^\*\*ubiquitous\*\*, adjective: being present everywhere at once\n\nSimilar: omnipresent, present\.$/);
  assert.match(await answer("another word for happy"), /^Other words for \*\*happy\*\*, by what it means:\n\n- \*\*content, glad, cheerful/); assert.equal(await answer("opposite of brave"), "The opposite of **brave** is **cowardly**.");
  assert.match(await answer("opposite of light"), /\*\*heavy\*\*[\s\S]*\*\*dark\*\*/); assert.match(await answer("what does went mean"), /^“went” is a form of \*\*go\*\*\.\n\n/); assert.match(await answer("define run"), /The Dictionary page has \d+ more meanings\.$/);
  // Not sure, or not there: her model.
  for (const ask of ["what does AI mean", "what does ai mean", "define zzqxv", "opposite of table", "what does break a leg mean"]) assert.equal(await answer(ask), null, ask);
});
test("the stars stand apart, each word once", async () => {
  for (const word of ["happy", "dog", "run", "light"]) for (const part of (await book.find(word)).parts) for (const sense of part.s) {
    const stars = starsAround(word, sense, true); assert.ok(stars.length <= 10); assert.equal(new Set(stars.map(star => star.word.toLowerCase())).size, stars.length); assert.equal(new Set(stars.map(star => `${star.x} ${star.y}`)).size, stars.length); assert.ok(stars.every(star => star.word.length <= 15 && star.word.toLowerCase() !== word));
  }
});
test("a word for each day, and all of them are in the book", async () => {
  assert.equal(new Set(DAY_WORDS).size, DAY_WORDS.length); for (const word of DAY_WORDS) assert.equal((await book.find(word))?.word.toLowerCase(), word);
  const day = at => wordFor(new Date(2026, 11, at)); assert.equal(day(24), wordFor(new Date(2026, 11, 24, 23, 59))); assert.equal(new Set(Array.from({ length: DAY_WORDS.length }, (_, at) => day(1 + at))).size, DAY_WORDS.length);
});
test("it stays on the device, and a child's profile does not open it", () => {
  for (const file of ["words-book.mjs", "words-ask.mjs", "words-view.mjs"]) assert.doesNotMatch(read(file), /https?:\/\/(?!www\.w3\.org)|localStorage|deviceStorage/);
  assert.ok(!CHILD_SCREENS.includes("nav-words")); assert.match(read("app.js"), /const wordRequest=[^\n]*!childHere/);
});
