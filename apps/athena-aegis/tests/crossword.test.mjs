// CROSSWORD-1: every crossword is whole and every word in it has a clue, today's
// is the same everywhere, and an old or broken store never stops the game.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CLUES } from "../ui/crossword-words.mjs";
import { SIZES, chances, makeCrossword, readCrossword } from "../ui/crossword-logic.mjs";
import { CROSSWORD_KEY, KINDS, createCrossword } from "../ui/crossword-game.mjs";
import { crosswordAnswer, parseCrosswordRequest } from "../ui/crossword-source.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { KEPT, countKept } from "../ui/privacy.mjs";
import { routeOf } from "./everyday/route.mjs";

const store = (value = null) => { const map = new Map(value === null ? [] : [[CROSSWORD_KEY, typeof value === "string" ? value : JSON.stringify(value)]]); return { getItem: key => map.get(key) ?? null, setItem: (key, text) => void map.set(key, text), removeItem: key => void map.delete(key), saved: () => JSON.parse(map.get(CROSSWORD_KEY)) }; };
const day = text => () => new Date(`${text}T12:00:00`), squares = game => game.full.flatMap((letter, at) => letter ? [at] : []);

test("the words: large letters only, each once, and no clue that gives its word away", () => {
  const lines = readFileSync(new URL("../ui/crossword-words.mjs", import.meta.url), "utf8").split("\n").filter(line => /^[A-Z]+\|/.test(line)); assert.equal(lines.length, CLUES.size); assert.ok(CLUES.size > 500);
  for (const [word, clue] of CLUES) { assert.match(word, /^[A-Z]{3,9}$/); assert.match(clue, /^[A-Z].{3,59}[^.\s]$/, word); assert.doesNotMatch(clue, new RegExp(`\\b${word.length > 4 ? word.slice(0, -1) : word}`, "i"), `${word}: ${clue}`); }
  assert.equal(new Set(CLUES.values()).size, CLUES.size, "no clue twice");
});
test("every size: whole, in its bounds, and every run of letters is a word with a clue", () => {
  for (const [size, { side, least }] of Object.entries(SIZES)) for (let round = 0; round < 25; round++) {
    const { rows, cols, full, words } = makeCrossword(size, chances(`${size} ${round}`)); assert.ok(rows <= side && cols <= side); assert.ok(words.length >= least, `${size}: ${words.length} words`);
    // Read again from the letters alone, with nothing of the app's own.
    const lines = [...Array.from({ length: rows }, (_, row) => full.slice(row * cols, row * cols + cols)), ...Array.from({ length: cols }, (_, col) => full.filter((_, at) => at % cols === col))];
    const runs = lines.flatMap(line => line.map(letter => letter || " ").join("").split(" ")).filter(run => run.length > 1); assert.deepEqual(runs.sort(), words.map(({ word }) => word).sort()); for (const run of runs) assert.ok(CLUES.has(run), run);
    const reached = new Set([words[0]]); for (const each of reached) for (const other of words) if (other.cells.some(at => each.cells.includes(at))) reached.add(other); assert.equal(reached.size, words.length, "all of it hangs together");
    for (const each of words) { assert.equal(each.clue, CLUES.get(each.word)); assert.equal(each.cells.map(at => full[at]).join(""), each.word); }
    const firsts = [...new Set(words.map(({ cells }) => cells[0]))].sort((one, two) => one - two); for (const { cells, number } of words) assert.equal(number, firsts.indexOf(cells[0]) + 1);
  }
});
test("a board that is not one is refused", () => {
  const cat = { word: "CAT", row: 0, col: 0, down: false }, ten = { word: "TEN", row: 0, col: 2, down: true }; assert.ok(readCrossword([cat, ten]));
  for (const laid of [null, [], [cat], [cat, cat], [cat, { ...ten, col: 1 }], [cat, { ...ten, row: 1 }], [cat, { ...ten, word: "TNT" }], [cat, { ...ten, row: -1 }], [cat, { ...ten, down: 1 }], [cat, { ...ten, row: 40 }], [cat, null], [cat, { word: "TEN", row: 1, col: 0, down: false }]]) assert.equal(readCrossword(laid), null, JSON.stringify(laid));
});
test("today's is the same for everybody, another one tomorrow, and an old one makes room", () => {
  const one = createCrossword({ storage: store(), now: day("2026-12-25") }), other = createCrossword({ storage: store(), now: day("2026-12-25"), random: chances("x") }); assert.equal(one.kind, "today"); assert.deepEqual(one.game.words, other.game.words);
  const storage = store(), play = createCrossword({ storage, now: day("2026-12-25") }), [at] = squares(play.game); play.write(at, "q"); assert.equal(createCrossword({ storage, now: day("2026-12-25") }).game.letters[at], "Q");
  const later = createCrossword({ storage, now: day("2026-12-26") }); later.choose(); assert.notDeepEqual(later.game.words, play.game.words); assert.equal(later.begun, false); assert.equal(later.game.day, "2026-12-26");
});
test("the words of the last crosswords do not come again soon", () => {
  const play = createCrossword({ storage: store(), random: chances("again") }); play.choose("large"); const before = new Set(); for (let round = 0; round < 10; round++) { for (const { word } of play.game.words) { assert.ok(!before.has(word), word); before.add(word); } play.another(); }
  for (let round = 0; round < 30; round++) play.another(); assert.ok(play.game.words.length >= SIZES.large.least);
});
test("writing, checking and showing", () => {
  const play = createCrossword({ storage: store(), random: chances("play") }); play.choose("small"); const { game } = play, [first, second] = game.words[0].cells, gap = game.full.indexOf(""), wrong = game.full[first] === "Z" ? "Y" : "Z";
  for (const [at, letter] of [[gap, "A"], [-1, "A"], [first, "1"], [first, "AB"], [first, ""], [999, "A"]]) assert.equal(play.write(at, letter), false); assert.equal(play.begun, false);
  assert.ok(play.write(first, wrong.toLowerCase())); assert.ok(play.write(second, game.full[second])); assert.equal(play.check(), 1); assert.deepEqual([...game.wrong], [first]); play.write(first, game.full[first]); assert.equal(game.wrong.size, 0); assert.equal(play.check(), 0);
  assert.ok(play.clear(first)); assert.equal(play.clear(first), false); assert.equal(play.show([first, second]), 1, "a letter that is right is not one she showed"); assert.equal(play.write(first, wrong), false, "what she showed stays"); assert.equal(play.clear(first), false);
  const left = squares(game).filter(at => !game.letters[at]), last = left.pop(); for (const at of left) play.write(at, game.full[at]); play.write(last, wrong === game.full[last] ? "X" : wrong); assert.ok(play.full && !play.done); assert.equal(play.solved, 0); play.write(last, game.full[last]); assert.ok(play.done); assert.equal(play.solved, 1);
  assert.equal(play.write(last, "A"), false); assert.equal(play.show(squares(game)), 0); assert.equal(play.solved, 1);
});
test("each kind keeps its own crossword between visits", () => {
  const storage = store(), play = createCrossword({ storage, random: chances("keep") }); play.choose("large"); const { game } = play, [cells] = game.words.map(each => each.cells); play.show([cells[0]]); play.write(cells[1], "K"); play.choose("small"); const { words } = play.game;
  const later = createCrossword({ storage }); assert.equal(later.kind, "small"); assert.deepEqual(later.game.words, words); later.choose("large"); assert.deepEqual(later.game.words, game.words); assert.ok(later.game.shown.has(cells[0])); assert.equal(later.game.letters[cells[1]], "K"); later.choose("nonsense"); assert.equal(later.kind, "large");
});
test("a broken or odd store starts anew, and a full one never stops the game", () => {
  const cat = [{ word: "CAT", row: 0, col: 0, down: false }, { word: "TEN", row: 0, col: 2, down: true }];
  for (const kept of ["{", "null", "[]", { kind: "god", games: 5, solved: -3, seen: "x" }, { games: { today: { words: cat } } }, { games: { today: { day: "2026-12-25", words: [{ word: "NOTAWORD", row: 0, col: 0, down: true }] } } }]) { const play = createCrossword({ storage: store(kept), now: day("2026-12-25") }); assert.equal(play.kind, "today"); assert.equal(play.solved, 0); assert.ok(play.game.words.length > 5); }
  const odd = createCrossword({ storage: store({ kind: "small", games: { small: { words: cat, letters: "C1..Q....", shown: [0, 1, 99, "x"], counted: "yes" } } }) }); assert.deepEqual(odd.game.letters, ["C", "A", "", "", "", "", "", "", ""]); assert.deepEqual([...odd.game.shown], [0, 1]); assert.equal(odd.game.counted, false);
  for (const storage of [null, { getItem: () => null, setItem: () => { throw new Error("full"); } }]) assert.ok(createCrossword({ storage }).game);
});
test("asked for in plain words", () => {
  for (const ask of ["give me a crossword", "Crossword", "Hey Athena, let's do a crossword puzzle!", "can we play a cross word", "another crossword please", "I want to solve a crossword", "hazme un crucigrama", "donne-moi des mots croisés", "Gib mir ein Kreuzworträtsel", "dammi un cruciverba", "quero palavras cruzadas"]) assert.deepEqual(parseCrosswordRequest(ask), {}, ask);
  for (const [ask, kind] of [["today's crossword", "today"], ["the daily crossword", "today"], ["crossword of the day", "today"], ["a mini crossword", "small"], ["an easy crossword for kids", "small"], ["medium crossword", "medium"], ["a big crossword puzzle", "large"], ["give me a hard crossword", "large"], ["el crucigrama de hoy", "today"], ["les mots croisés du jour", "today"], ["ein großes Kreuzworträtsel", "large"], ["un cruciverba piccolo", "small"], ["palavras cruzadas de hoje", "today"]]) assert.deepEqual(parseCrosswordRequest(ask), { kind }, ask);
  for (const ask of ["help me with a crossword clue", "solve this crossword", "who invented the crossword", "a 5 letter word for happy", "build me a crossword app", "remind me to do the crossword at 5", "don't open the crossword", "play a word game", "", "crossword ".repeat(12)]) assert.equal(parseCrosswordRequest(ask), null, ask);
  assert.equal(routeOf("give me a crossword"), "crossword"); assert.equal(routeOf("open the crossword"), "crossword"); assert.equal(routeOf("today's crossword"), "crossword"); assert.equal(routeOf("play sudoku"), "sudoku"); assert.equal(routeOf("play a word game"), "guess");
});
test("what she and the page say is known in every language", async () => {
  const page = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8"), dialog = page.slice(page.indexOf('<dialog id="crossword"'), page.indexOf('<dialog id="sudoku"'));
  const fixed = [...dialog.matchAll(/>([^<>\s×][^<>]*)</g), ...dialog.matchAll(/aria-label="([^"]+)"/g)].map(hit => hit[1]).filter(text => !["Small", "Medium", "Large"].includes(text));
  const said = [...fixed, ...[undefined, ...KINDS].map(kind => crosswordAnswer({ kind })), "3 across, 5 letters", "12 down, 7 letters", "Row 3, column 4: A", "I showed you one letter. A new one comes tomorrow.", "I showed you 4 letters. You have solved 12 crosswords.", "You did it all by yourself.", "This word is right.", "One letter is not right yet.", "3 letters are not right yet.", "All of it is right so far.", "The crossword is full, but something is not right yet. Check letters shows where.", "Your letters will be lost. Press New crossword again to start another."];
  for (const code of ["es", "fr", "de", "it", "pt"]) { const translate = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default); for (const text of said) { const told = translate(text); assert.ok(told, `${code}: ${text}`); assert.deepEqual(told.match(/\d+/g), text.match(/\d+/g), `${code}: ${text}`); } }
});
test("it stays on the device, a child may play it, and Privacy names it", () => {
  for (const file of ["game", "logic", "source", "view", "words"]) assert.doesNotMatch(readFileSync(new URL(`../ui/crossword-${file}.mjs`, import.meta.url), "utf8"), /https?:|localStorage|innerHTML|fetch\(/);
  assert.ok(CHILD_SCREENS.includes("nav-crossword")); const kept = KEPT.find(kind => kind.id === "crossword"), storage = store(); createCrossword({ storage }).choose("small"); assert.equal(countKept(kept, storage), 1); createCrossword({ storage }).choose("today"); assert.equal(countKept(kept, storage), 2); assert.equal(countKept(kept, store()), 0);
});

test("a crossword about something: hers have no subject, and she says so", () => {
  for (const said of ["make a crossword about dogs", "crossword about space please", "can you make me a crossword puzzle with christmas words"]) { const got = parseCrosswordRequest(said); assert.deepEqual(got, { topic: true }, said); assert.match(crosswordAnswer(got), /can't choose the subject.*Here is a crossword/); }
  assert.deepEqual(parseCrosswordRequest("make me a small crossword about food"), { kind: "small", topic: true });
  for (const said of ["do a crossword with me", "what is a crossword about", "a crossword on paper", "I like crosswords about dogs"]) assert.notEqual(parseCrosswordRequest(said)?.topic, true, said);
});
