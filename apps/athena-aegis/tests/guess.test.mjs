// GUESS-WORD-1: the words are fair, the marks are right, a day has one word,
// and what an old or broken store holds never stops the game.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import test from "node:test";
import { ANSWERS, SMALL_WORDS } from "../ui/guess-words.mjs";
import { GUESS_KEY, KINDS, LENGTHS, createGuess, dayWord, known, marks, meaningOf, shareText } from "../ui/guess-game.mjs";
import { guessAnswer, parseGuessRequest } from "../ui/guess-source.mjs";
import { createBook } from "../ui/words-book.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { KEPT, countKept } from "../ui/privacy.mjs";
import { routeOf } from "./everyday/route.mjs";

const load = async name => { const file = new URL(`../ui/vendor/wordnet/${name}.bin`, import.meta.url); return existsSync(file) ? JSON.parse(gunzipSync(readFileSync(file))) : null; };
const book = createBook({ load }), at = (day, hour = 12) => new Date(2026, 11, day, hour);
const store = (value = null) => { const map = new Map(value === null ? [] : [[GUESS_KEY, typeof value === "string" ? value : JSON.stringify(value)]]); return { getItem: key => map.get(key) ?? null, setItem: (key, text) => void map.set(key, text), removeItem: key => void map.delete(key), saved: () => JSON.parse(map.get(GUESS_KEY)) }; };
const wrong = (word, count) => ANSWERS[word.length].filter(each => each !== word).slice(0, count);

test("every hidden word is in the dictionary as it stands, has the right length and is there once", async () => {
  for (const letters of LENGTHS) {
    assert.equal(new Set(ANSWERS[letters]).size, ANSWERS[letters].length); assert.ok(ANSWERS[letters].length > 200);
    for (const word of ANSWERS[letters]) { assert.equal(word.length, letters, word); const found = await book.find(word); assert.equal(found?.word, word); assert.ok(meaningOf(found), word); }
  }
  assert.match(meaningOf(await book.find("tree")), /tall perennial woody plant/); assert.match(meaningOf(await book.find("happy")), /pleasure|joy/); assert.equal(meaningOf(null), "");
  for (const word of SMALL_WORDS) assert.match(word, /^[a-z]{4,6}$/);
});
test("a letter is marked as often as the word has it, the right places first", () => {
  const told = (word, tried) => marks(word, tried).map(mark => ({ right: "R", near: "n", no: "-" })[mark]).join("");
  for (const [word, tried, want] of [["apple", "apple", "RRRRR"], ["apple", "paper", "nnRn-"], ["speed", "erase", "n--nn"], ["crane", "nanny", "-n-R-"], ["tree", "eats", "n-n-"], ["mirror", "roofer", "nn---R"]]) assert.equal(told(word, tried), want, `${tried} for ${word}`);
  assert.deepEqual(known({ word: "robot", tries: ["otter", "robin"] }), { o: "right", t: "near", e: "no", r: "right", b: "right", i: "no", n: "no" });
});
test("a day has one word, no word comes twice before all have been", () => {
  const all = ANSWERS[5]; assert.ok(all.length >= 366);
  assert.equal(new Set(Array.from({ length: all.length }, (_, day) => dayWord(new Date(Date.UTC(2026, 11, 24 + day)).toISOString().slice(0, 10)))).size, all.length);
});
test("a try costs nothing unless it is a new word", async () => {
  const play = createGuess({ storage: store(), book, now: () => at(24) }), { word } = play.game; assert.equal(word, dayWord("2026-12-24"));
  for (const [typed, how] of [["abc", "short"], ["zzqxv", "unknown"], ["12345", "short"], ["", "short"]]) assert.equal(await play.guess(typed), how, typed);
  assert.equal(play.game.tries.length, 0); const [other] = wrong(word, 1); assert.equal(await play.guess(other.toUpperCase()), "taken"); assert.equal(await play.guess(other), "again");
  assert.equal(await play.guess("their"), "taken", "a small word counts"); assert.equal(await play.guess("mixed"), "taken", "and a form of a word");
  assert.equal(await play.guess(word), "taken"); assert.equal(await play.guess(other), "over"); assert.deepEqual(play.stats, { played: 1, found: 1, days: 1 });
  assert.equal(shareText(play.game).split("\n").length, 4); assert.equal(shareText(play.game).split("\n").at(-1), "🟡🟡🟡🟡🟡"); assert.ok(!shareText(play.game).includes(word));
  const broken = createGuess({ storage: store(), book: { find: async () => { throw new Error("no"); } }, now: () => at(24) }); await assert.rejects(broken.guess("zzqxv")); assert.equal(broken.game.tries.length, 0);
  // Pressed twice while the dictionary is read.
  const twice = createGuess({ storage: store(), book, now: () => at(24) }); assert.deepEqual((await Promise.all([twice.guess("mixed"), twice.guess("mixed")])).sort(), ["over", "taken"]); assert.equal(twice.game.tries.length, 1);
});
test("days in a row, a missed day, and a word that was not found", async () => {
  let day = 24; const storage = store(), play = () => createGuess({ storage, book, now: () => at(day) });
  for (day of [24, 25, 26]) { const today = play(); await today.guess(today.game.word); assert.equal(today.stats.days, day - 23); }
  day = 27; assert.equal(play().stats.days, 3, "still good until tomorrow"); day = 28; assert.equal(play().stats.days, 0); { const today = play(); await today.guess(today.game.word); assert.equal(today.stats.days, 1); }
  day = 29; const lost = play(); for (const word of wrong(lost.game.word, 6)) await lost.guess(word); assert.equal(await lost.guess(lost.game.word), "over"); assert.deepEqual(lost.stats, { played: 5, found: 4, days: 0 });
});
test("the hint is one letter that is not found yet, once a game", async () => {
  const play = createGuess({ storage: store(), book, now: () => at(24), random: () => 0 }); play.choose("5"); const { word } = play.game, hint = play.hint(); assert.deepEqual(hint, { at: 0, letter: word[0] });
  const [other] = ANSWERS[5].filter(each => each !== word && each[0] === word[0]); await play.guess(other); assert.deepEqual(play.hint(), hint, "the same one again");
});
test("other words: a game is kept, the next one is new, and none of late comes back", async () => {
  const storage = store(), play = createGuess({ storage, book, now: () => at(24), random: () => 0 }); play.choose("4"); const seen = new Set();
  for (let round = 0; round < 40; round++) { const { word } = play.game; assert.equal(word.length, 4); assert.ok(!seen.has(word), word); seen.add(word); await play.guess(word); play.another(); }
  const { word } = play.game; await play.guess(wrong(word, 1)[0]); play.another(); assert.equal(play.game.word, word, "an open game is not thrown away");
  const later = createGuess({ storage, book, now: () => at(25) }); assert.equal(later.kind, "4"); assert.equal(later.game.word, word); assert.equal(later.game.tries.length, 1);
  later.choose("day"); assert.equal(later.game.word, dayWord("2026-12-25")); later.another(); assert.equal(later.kind, "5");
});
test("a broken or odd store starts anew", () => {
  for (const kept of ["{", "null", "[]", { kind: "9", games: { day: { word: "ab", tries: [] }, 4: { word: "tree", tries: ["toolong"] } }, stats: { played: -3, found: 9, days: 5, last: "never" }, seen: { 4: "tree", 5: [7, "nosuch"] } }]) {
    const play = createGuess({ storage: store(kept), book, now: () => at(24) }); assert.equal(play.kind, "day"); assert.equal(play.game.word, dayWord("2026-12-24")); assert.deepEqual(play.stats, { played: 0, found: 0, days: 0 });
    for (const kind of KINDS) { play.choose(kind); assert.equal(play.game.tries.length, 0); }
  }
  const none = createGuess({ storage: null, book, now: () => at(24) }); assert.equal(none.game.tries.length, 0);
  const full = createGuess({ storage: { getItem: () => null, setItem: () => { throw new Error("full"); } }, book, now: () => at(24) }); assert.equal(full.game.tries.length, 0);
});
test("asked for in plain words", () => {
  for (const ask of ["play wordle", "Let's play a word game!", "word game", "can we play a word guessing game", "hey Athena, guess the word", "I want to play a word puzzle", "another word puzzle", "think of a word and I'll guess it", "jugar a adivinar la palabra", "devine le mot", "wort raten", "indovina la parola", "adivinhe a palavra"]) assert.deepEqual(parseGuessRequest(ask), {}, ask);
  assert.deepEqual(parseGuessRequest("today's word puzzle"), { kind: "day" }); assert.deepEqual(parseGuessRequest("give me a 6 letter word game"), { kind: "6" }); assert.deepEqual(parseGuessRequest("a four letter word to guess"), null); assert.deepEqual(parseGuessRequest("give me a four letter word to guess"), { kind: "4" });
  assert.deepEqual(parseGuessRequest("can you play hangman with me?"), { hangman: true }); assert.match(guessAnswer({ hangman: true }), /^I don't have hangman/); assert.match(guessAnswer({}), /^I have a word in mind/);
  for (const ask of ["a word game for the party", "guess what", "what is wordle", "make a word game", "another word for happy", "give me a word", "what's the word of the day", "mach ein wortspiel", "fais un jeu de mots", "play a game", "guess my age", ""]) assert.equal(parseGuessRequest(ask), null, ask);
  assert.equal(routeOf("play a word game"), "guess"); assert.equal(routeOf("let's play chess"), "chess"); assert.equal(routeOf("another word for happy"), "word");
});
test("it stays on the device, a child may play it, and Privacy names it", () => {
  for (const file of ["guess-game.mjs", "guess-view.mjs", "guess-words.mjs", "guess-source.mjs"]) assert.doesNotMatch(readFileSync(new URL(`../ui/${file}`, import.meta.url), "utf8"), /https?:|localStorage|innerHTML/);
  assert.ok(CHILD_SCREENS.includes("nav-guess")); assert.match(readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"), /look:childHere\?null/);
  const kept = KEPT.find(kind => kind.id === "guess"); const storage = store(); createGuess({ storage, book, now: () => at(24) }).choose("day"); assert.equal(countKept(kept, storage), 1); assert.equal(countKept(kept, store()), 0);
});
