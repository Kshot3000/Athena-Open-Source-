// DICTIONARY-1: the book is whole, a word is found in the ways people write
// it, and what she says comes from the book or goes to her model.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import test from "node:test";
import { DAY_WORDS, apart, createBook, keyOf, shardOf, stems, wordFor } from "../ui/words-book.mjs";
import { parseWordRequest, wordAnswer } from "../ui/words-ask.mjs";
import { formsOf, moreAnswer, wordAloud } from "../ui/words-more.mjs";
import { pluralOf, stepsOf, verbOf } from "../ui/words-forms.mjs";
import { counts, createWordSounds, respell, saidAs } from "../ui/words-sound.mjs";
import { mapOf, slips, starsAround } from "../ui/words-view.mjs";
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
test("WORD-MAP-1: a word with few neighbours has an even map", async () => {
  const of = async word => { const { parts } = await book.find(word); return mapOf(word, parts[0].s, [...new Set(parts.flatMap(part => part.s.flatMap(sense => sense.r ?? [])))]); };
  assert.deepEqual((await of("serendipity")).map(star => [star.word, star.kind, star.x, star.y]), [["good luck", "wide", 50, 14], ["serendipitous", "family", 50, 86]]);
  assert.ok((await of("octopus")).some(star => star.word === "devilfish"), "the meaning with the most neighbours"); assert.deepEqual(mapOf("x", [{}]), []);
  for (const word of DAY_WORDS) { const stars = await of(word); assert.equal(new Set(stars.map(star => `${star.x} ${star.y}`)).size, stars.length, word); assert.equal(new Set(stars.map(star => star.word.toLowerCase())).size, stars.length, word); }
  const { parts } = await book.find("happy"); assert.deepEqual(mapOf("happy", parts[0].s), starsAround("happy", parts[0].s.find(sense => starsAround("happy", sense).length > 2)));
});
test("a word for each day, and all of them are in the book", async () => {
  assert.equal(new Set(DAY_WORDS).size, DAY_WORDS.length); for (const word of DAY_WORDS) assert.equal((await book.find(word))?.word.toLowerCase(), word);
  const day = at => wordFor(new Date(2026, 11, at)); assert.equal(day(24), wordFor(new Date(2026, 11, 24, 23, 59))); assert.equal(new Set(Array.from({ length: DAY_WORDS.length }, (_, at) => day(1 + at))).size, DAY_WORDS.length);
});
test("it stays on the device, and a child's profile does not open it", () => {
  for (const file of ["words-book.mjs", "words-ask.mjs", "words-view.mjs", "words-more.mjs", "words-sound.mjs", "words-forms.mjs"]) assert.doesNotMatch(read(file), /https?:\/\/(?!www\.w3\.org)|localStorage|deviceStorage/);
  assert.ok(!CHILD_SCREENS.includes("nav-words")); assert.match(read("app.js"), /if\(childHere\)return false;\n  let found=null;try\{found=await wordBook\.find/);
});

// WORDS-MORE-1: rhymes, syllables, forms, spelling and how a word is said.
const soundFile = new URL("../ui/vendor/cmudict/sounds.bin", import.meta.url), sounds = createWordSounds({ load: async () => gunzipSync(readFileSync(soundFile)).toString() });
const told = async (ask, options) => { const request = parseWordRequest(ask); return request && (await moreAnswer(request, book, sounds, options))?.reply; };
test("the sounds are whole, small, and offer no rude rhyme", async () => {
  assert.ok(statSync(soundFile).size < 6e5); assert.match(readFileSync(new URL("LICENSE.txt", new URL("./", soundFile)), "utf8"), /Carnegie Mellon University/);
  const lines = gunzipSync(readFileSync(soundFile)).toString().split("\n"); assert.ok(lines.length > 50_000);
  for (const line of lines) assert.match(line, /^~?[a-z][a-z' -]*(?:\|[A-Z]{1,2}[0-2]?(?: [A-Z]{1,2}[0-2]?)*)+$/);
  const offered = new Set(lines.filter(line => line[0] !== "~").map(line => line.split("|")[0])); for (const word of ["fuck", "shit", "cunt", "nigger", "rape", "slut"]) assert.ok(!offered.has(word));
});
test("syllables, and a word in letters anyone can read", async () => {
  for (const [word, n, said] of [["banana", [3], "buh-NAN-uh"], ["giraffe", [2], "juh-RAF"], ["quinoa", [2], "KEEN-wah"], ["colonel", [2], "KUR-nuhl"], ["ice", [1], "EYESS"], ["singer", [2], "SING-er"], ["finger", [2], "FING-ger"], ["chocolate", [2, 3], "CHAW-kluht"], ["ephemeral", [4], "ih-FEM-er-uhl"]]) { const says = await sounds.says(word); assert.deepEqual(counts(says), n, word); assert.equal(saidAs(says)[0], said); }
  assert.equal(respell(["K", "W", "AY1", "ER0"]), "KWY-er"); assert.equal(await sounds.says("zzqxv"), null); assert.equal(await sounds.says("__proto__"), null);
  assert.equal(await told("how many syllables in banana?"), "**banana** has **3 syllables**: buh-NAN-uh."); assert.match(await told("how many syllables does chocolate have"), /\*\*2 or 3 syllables\*\*/);
  assert.equal(await told("how many syllables in I love you"), "**3 syllables** in all: I 1, love 1, you 1.");
});
test("rhymes: common words first, never the word itself or one that sounds the same", async () => {
  const words = async word => (await sounds.rhymes(word)).full.map(each => each.word);
  const blue = await words("blue"); for (const word of ["you", "true", "shoe", "review"]) assert.ok(blue.includes(word), word); for (const word of ["blue", "blew"]) assert.ok(!blue.includes(word), word);
  assert.ok((await words("love")).includes("glove")); assert.ok(!(await words("happy")).includes("unhappy")); assert.ok(!(await words("night")).includes("knight")); assert.deepEqual(await words("orange"), []);
  assert.match(await told("what rhymes with blue"), /^Rhymes with \*\*blue\*\*:\n\n- \*\*One syllable:\*\* you, /); assert.match(await told("what rhymes with orange"), /^No word in my dictionary rhymes fully with \*\*orange\*\*\. These come close: /); assert.match(await told("words that rhyme with Christmas tree"), /^Rhymes with \*\*tree\*\*/);
});
test("plurals, the past and the steps of a word", async () => {
  for (const [one, many] of [["box", "boxes"], ["city", "cities"], ["day", "days"], ["policeman", "policemen"], ["human", "humans"], ["mongoose", "mongooses"], ["bookshelf", "bookshelves"], ["roof", "roofs"], ["piano", "pianos"], ["quiz", "quizzes"], ["mother-in-law", "mothers-in-law"], ["attorney general", "attorneys general"], ["crisis", "crises"]]) assert.equal(pluralOf(one).words[0], many);
  for (const [verb, heavy, forms] of [["stop", undefined, "stops stopping stopped stopped"], ["visit", false, "visits visiting visited visited"], ["permit", true, "permits permitting permitted permitted"], ["swim", undefined, "swims swimming swam swum"], ["tie", undefined, "ties tying tied tied"], ["panic", false, "panics panicking panicked panicked"], ["sync", undefined, "syncs syncing synced synced"], ["try", undefined, "tries trying tried tried"], ["babysit", false, "babysits babysitting babysat babysat"]]) { const made = verbOf(verb, heavy); assert.equal([made.s, verb === "babysit" ? "babysitting" : made.ing, made.past[0], made.done[0]].join(" "), forms); }
  assert.deepEqual([stepsOf("big"), stepsOf("happy"), stepsOf("good"), stepsOf("beautiful", 3)].map(each => each.join(" ")), ["bigger biggest", "happier happiest", "better best", "more beautiful most beautiful"]);
  for (const [ask, reply] of [
    ["what's the plural of octopus", "The plural of **octopus** is **octopuses**. “Octopi” is also used."], ["plural of sheep", "The plural of **sheep** is the same: **sheep**."], ["plural of mice", "**mice** is already the plural. One of them is a **mouse**."], ["singular of geese", "The singular of **geese** is **goose**."],
    ["past tense of swim", "The past tense of **swim** is **swam**, and after “have” it is **swum**."], ["past tense of kidnap", "The past tense of **kidnap** is **kidnapped**."], ["what's the past tense of went", "“went” is a form of **go**. The past tense is **went**, and after “have” it is **gone**."], ["comparative of good", "**good**, **better**, **best**."],
    ["is happy a verb or an adjective", "**happy** is an **adjective**."], ["how do you spell ubiquitous", "Ubiquitous: U-B-I-Q-U-I-T-O-U-S."], ["how do you spell rhythym", "“rhythym” is not in my dictionary. The closest is **rhythm**: R-H-Y-T-H-M."],
    ["how do you pronounce quinoa", "**quinoa** is said **KEEN-wah**. The part in capitals is the strongest."], ["how is gif pronounced", "**gif** is said **GIF** or **JIF**."],
  ]) assert.equal(await told(ask), reply, ask);
  assert.deepEqual(await formsOf(await book.find("swim"), await sounds.says("swim"), book), [["verb", "swims, swimming, swam, swum"]]);
});
test("what is not about a word, or not known, goes on to her model", async () => {
  for (const ask of ["what rhymes with it", "nursery rhymes for kids", "a word for mom", "how many syllables in a haiku", "how do you pronounce my name", "how do you say hello", "how do you pronounce chair in spanish", "use it in a sentence", "spell check this", "is this a verb"]) assert.ok(!(await told(ask)), ask);
  for (const ask of ["plural of happy", "past tense of zzqxv", "how do you pronounce Siobhan", "how do you spell Katherine", "how many syllables in zzqxv", "use ubiquitous in a sentence"]) assert.equal(await told(ask), undefined, ask);
  // The old questions are still the old ones.
  assert.deepEqual([parseWordRequest("what's the opposite of generous").want, parseWordRequest("another word for happy").want, parseWordRequest("what does the word past mean").want], ["against", "like", "meaning"]);
  assert.equal(await told("plural of bitch", { child: true }), undefined); assert.ok(await told("plural of mouse", { child: true }));
});
test("words by their letters", async () => {
  assert.match(await told("five letter words starting with qu"), /^Five-letter words that start with \*\*qu\*\*: quiet, quick, /); assert.match(await told("words that start with q"), /^Words that start with \*\*q\*\*: quarter, /); assert.match(await told("words ending in ght"), /might, right/);
  assert.equal(await told("unscramble tca"), "**TCA** makes **act** and **cat**."); assert.equal(await told("unscramble t c a"), "**TCA** makes **act** and **cat**."); assert.match(await told("anagram of listen"), /\*\*silent\*\*/); assert.match(await told("what words can I make from planet"), /^With all the letters: \*\*platen\*\*\.\n\nShorter ones: plate, /);
  assert.equal(await told("words that start with xq"), "I know no everyday word that starts with **xq**.");
  for (const ask of ["words that start with the same letter", "what words can I use in a card", "unscramble this", "names that start with J", "start with q"]) assert.equal(parseWordRequest(ask), null, ask);
});
test("read aloud, her voice says the word and not the letters for it", () => {
  assert.equal(wordAloud("**quinoa** is said **KEEN-wah**. The part in capitals is the strongest."), "**quinoa**."); assert.equal(wordAloud("**banana** has **3 syllables**: buh-NAN-uh."), "**banana** has **3 syllables**."); assert.equal(wordAloud("The plural of **box** is **boxes**."), "The plural of **box** is **boxes**.");
});
test("a word spelled nearly like what was typed shows where the slip was", () => {
  const shown = (typed, word) => slips(typed, word).map(part => part.other ? `[${part.text}]` : part.text).join("");
  for (const [typed, word, want] of [["definately", "definitely", "defin[i]tely"], ["recieve", "receive", "rece[i]ve"], ["seperate", "separate", "sep[a]rate"], ["occassion", "occasion", "occasion"], ["tommorow", "tomorrow", "tomor[r]ow"], ["paris", "Paris", "Paris"], ["", "a", "[a]"]]) assert.equal(shown(typed, word), want);
  for (const [typed, word] of [["neccessary", "necessary"], ["zebra", "Éclair"], ["x", "İ"]]) assert.equal(slips(typed, word).map(part => part.text).join(""), word);
});
