// WORD-CARD-1: the card shows what she said about a word, letter for letter, and what fits no form stays a sentence.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import { MEANINGS } from "../ui/lesson-phrases.mjs";
import { foreignWord, parseSayInRequest } from "../ui/say-in.mjs";
import { MORE_MEANINGS } from "../ui/say-in-words.mjs";
import { blocksOf, readWords } from "../ui/word-answer.mjs";
import { parseWordRequest, wordAnswer } from "../ui/words-ask.mjs";
import { createBook } from "../ui/words-book.mjs";
import { moreAnswer } from "../ui/words-more.mjs";
import { createWordSounds } from "../ui/words-sound.mjs";

const at = path => new URL(`../ui/${path}`, import.meta.url), open = path => gunzipSync(readFileSync(at(path))).toString();
const book = createBook({ load: async name => existsSync(at(`vendor/wordnet/${name}.bin`)) ? JSON.parse(open(`vendor/wordnet/${name}.bin`)) : null }), sounds = createWordSounds({ load: async () => open("vendor/cmudict/sounds.bin") });
const answer = async ask => { const request = parseWordRequest(ask); return ["meaning", "like", "against"].includes(request.want) ? wordAnswer(request, await book.find(request.word)) : (await moreAnswer(request, book, sounds))?.reply; };
const whole = node => node.kids ? node.kids.map(whole).join("") : node.text, all = node => [node, ...(node.kids ?? []).flatMap(all)];
/** The card, after looking that all its parts together are her words again. */
const card = (reply, source) => { const blocks = blocksOf(reply), read = readWords(blocks, source); if (read) assert.equal(read.map(whole).join(""), blocks.map(({ text, items }) => text ?? items.join("")).join("").replaceAll("*", ""), reply); return read?.[0] ?? null; };
const parts = (read, of) => all(read).filter(node => node.of.split(" ").includes(of)).map(whole);

test("every kind of answer about a word has its card, and the card says what she said", async () => {
  const words = ["run", "happy", "mouse", "swim", "good", "quinoa", "ran", "light", "sheep", "chocolate"];
  for (const [ask, look, some = words] of [["define", "term-leaf"], ["synonyms for", "term-field"], ["opposite of", "figure-card", ["brave", "happy", "good", "light", "run"]], ["what rhymes with", "term-field"], ["how many syllables in", "figure-card"], ["how do you pronounce", "figure-card"], ["how do you spell", "term-spelt"], ["what part of speech is", "figure-card"], ["plural of", "figure-card", ["mouse", "sheep", "light"]], ["singular of", "figure-card", ["mice", "sheep"]], ["past tense of", "figure-card", ["run", "swim", "ran"]], ["comparative of", "figure-card", ["good", "happy", "light"]]]) for (const word of some) {
    const reply = await answer(`${ask} ${word}`); if (!reply) continue; const read = card(reply, "words"); assert.ok(read, `${ask} ${word}: ${reply}`); if (ask !== "opposite of") assert.ok(read.of.split(" ").includes(look), `${ask} ${word}: ${read.of}`);
    if (read.style) assert.ok(existsSync(at(/assets\/[\w/]+\.webp/.exec(read.style.value)[0])), read.style.value);
  }
  for (const ask of ["five letter words starting with qu", "unscramble tca", "what words can i make from garden", "use good in a sentence", "how many syllables in the word the sun is warm"]) assert.ok(card(await answer(ask), "words"), ask);
});
test("the result is what stands large", async () => {
  for (const [ask, most] of [["plural of mouse", "mice"], ["past tense of swim", "swam"], ["opposite of brave", "cowardly"], ["how do you pronounce quinoa", "KEEN-wah"], ["how many syllables in banana", "3 syllables"], ["unscramble tca", "act and cat"], ["what part of speech is quickly", "adverb"]]) assert.deepEqual(parts(card(await answer(ask), "words"), "figure-most"), [most], ask);
  const run = card(await answer("define run"), "words"); assert.deepEqual(parts(run, "term-name"), ["run", "run"]); assert.deepEqual(parts(run, "term-kind"), ["verb", "noun"]); assert.ok(parts(run, "term-example").every(line => /^“.+”$/.test(line)));
  assert.deepEqual(parts(card(await answer("how many syllables in banana"), "words"), "term-beat"), ["NAN"], "the strong part");
});
test("the letters on the tiles are those of the word, or there are none", () => {
  for (const source of ["words", "exact", "sayin", undefined]) assert.equal(parts(card("Necessary: N-E-C-E-S-S-A-R-Y.", source), "term-tile").join(""), "NECESSARY", String(source));
  assert.equal(parts(card("**Por favor** is spelled P-O-R, F-A-V-O-R.", "sayin"), "term-tile-row").length, 2);
  assert.equal(parts(card("“recieve” is not in my dictionary. The closest is **receive**: R-E-C-E-I-V-E. It could also be relieve.", "words"), "term-tile").join(""), "RECEIVE");
  for (const text of ["Necessary: N-E-C-E-S-A-R-Y.", "Note: A-B.", "The plan: A-B-C."]) assert.equal(card(text, undefined), null, text);
});
test("each phrase she keeps, in each language, and the lists of them", () => {
  let found = 0; for (const tongue of ["Spanish", "French", "German", "Italian", "Portuguese", "Japanese", "Chinese", "Korean", "Russian", "Arabic", "Hindi", "Dutch"]) {
    for (const means of [...MEANINGS.flat(), ...MORE_MEANINGS]) { const reply = parseSayInRequest(`how do you say ${means} in ${tongue}`)?.answer; if (!reply) continue; found++; const read = card(reply, "sayin"); assert.ok(read, reply); assert.equal(parts(read, "figure-most").length, 1, reply); }
    for (const [ask, rows] of [[`count to ten in ${tongue}`, 10], [`teach me some ${tongue} phrases`, 8]]) assert.equal(parts(card(parseSayInRequest(ask).answer, "sayin"), "term-row").length, rows, ask);
  }
  assert.ok(found > 1000, String(found));
  for (const word of ["gracias", "arigato", "ciao", "obrigado", "dos"]) assert.ok(card(foreignWord(`what does ${word} mean`).answer, "sayin"), word);
});
test("what is no answer about a word stays as it is", () => {
  for (const source of ["exact", "", undefined]) for (const text of ["Hold it under **cool running water** for 20 minutes.", "**Rent**: $900", "- **Milk**\n- **Bread**", "**Yes**", "In short: **no**", "**aspirin**, noun: a painkiller"]) assert.equal(card(text, source), null, text);
  for (const text of ["No word in my dictionary rhymes with **silver**, not even nearly.", "**police** is already a plural.", "I know no everyday word made from **BOW**."]) assert.equal(card(text, "words"), null, text);
  for (const text of ["It is on your screen.", "Those were all the phrases I keep ready. Ask for any other, such as “how do you say I lost my phone in French”."]) assert.equal(card(text, "sayin"), null, text);
});
test("it is read late, and in high contrast nothing stays white on paper", () => {
  const css = readFileSync(at("olympus.css"), "utf8"); assert.match(css, /data-contrast=more\] \.term-tile\{[^}]*background:#06101d/); assert.match(css, /data-contrast=more\][^{]*\.term-leaf,[^{]*\{[^}]*background:#06101d/);
  assert.doesNotMatch(readFileSync(at("app.js"), "utf8"), /^import .*word-answer/m);
});
