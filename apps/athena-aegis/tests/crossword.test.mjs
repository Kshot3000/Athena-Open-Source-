// CROSSWORD-1: every crossword is whole and every word in it has a clue, today's
// is the same everywhere, and an old or broken store never stops the game.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CLUES } from "../ui/crossword-words.mjs";
import { SIZES, chances, makeCrossword, readCrossword } from "../ui/crossword-logic.mjs";
import { CROSSWORD_KEY, KINDS, createCrossword } from "../ui/crossword-game.mjs";
import { clueFor, cluesPrompt, givesAway, readClues, readWordList, wordsPrompt } from "../ui/crossword-own.mjs";
import { crosswordAnswer, lettersOf, parseCrosswordRequest, readWords } from "../ui/crossword-source.mjs";
import { crosswordNext } from "../ui/press-next.mjs";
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
  const view = readFileSync(new URL("../ui/crossword-view.mjs", import.meta.url), "utf8"), own = ["She is choosing the words. This can take a minute.", "She is writing the clues.", "She is busy, or her model is still loading. Try again in a moment.", "She could not finish it. Try again.", "That did not become a crossword. Say the subject in other words, or write words of your own.", "These words hardly share a letter, so they can't cross. Add a few more.", "Write at least three words.", "What should it be about?", "No place was found for", "Her model wrote the clues, with this article to read", "Her model wrote the clues and can be wrong. You can change them.", "Mixed up", "Your crossword from before is back.", "There is no other crossword to bring back."]; for (const text of own) assert.ok(view.includes(text), text);
  const said = [...fixed, ...own, "Solution", "Printing works on the PC.", ...[{ topic: "dogs" }, { words: [] }, { own: true }, { add: [] }, { print: true }].map(crosswordAnswer), ...[undefined, ...KINDS].map(kind => crosswordAnswer({ kind })), "3 across, 5 letters", "12 down, 7 letters", "Row 3, column 4: A", "I showed you one letter. A new one comes tomorrow.", "I showed you 4 letters. You have solved 12 crosswords.", "You did it all by yourself.", "This word is right.", "One letter is not right yet.", "3 letters are not right yet.", "All of it is right so far.", "The crossword is full, but something is not right yet. Check letters shows where.", "Your letters will be lost. Press New crossword again to start another."];
  for (const code of ["es", "fr", "de", "it", "pt"]) { const translate = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default); for (const text of said) { const told = translate(text); assert.ok(told, `${code}: ${text}`); assert.deepEqual(told.match(/\d+/g), text.match(/\d+/g), `${code}: ${text}`); } }
});
test("it stays on the device, a child may play it, and Privacy names it", () => {
  for (const file of ["game", "logic", "own", "paper", "source", "view", "words"]) assert.doesNotMatch(readFileSync(new URL(`../ui/crossword-${file}.mjs`, import.meta.url), "utf8").replace("http://www.w3.org/2000/svg", ""), /https?:|localStorage|innerHTML|fetch\(/);
  assert.ok(CHILD_SCREENS.includes("nav-crossword")); const kept = KEPT.find(kind => kind.id === "crossword"), storage = store(); createCrossword({ storage }).choose("small"); assert.equal(countKept(kept, storage), 1); createCrossword({ storage }).choose("today"); assert.equal(countKept(kept, storage), 2); assert.equal(countKept(kept, store()), 0);
});

// CROSS-OWN-1: a subject, or words somebody brings. Before, "a crossword about dogs" opened one about nothing and said so.
test("a crossword about a subject is heard, whoever it is for", () => {
  for (const [said, topic] of [["make a crossword about dogs", "dogs"], ["crossword about space please", "space"], ["can you make me a crossword puzzle with christmas words", "christmas"], ["make a christmas crossword", "christmas"], ["create a dinosaur crossword puzzle for my son", "dinosaur"], ["crossword for my kids about dinosaurs", "dinosaurs"], ["make a crossword for my class about the solar system", "the solar system"], ["Hey Athena, could you make a crossword about the French Revolution for my daughter please?", "the French Revolution"], ["I want a crossword about cats and dogs", "cats and dogs"]]) { const got = parseCrosswordRequest(said); assert.deepEqual(got, { topic }, said); assert.match(crosswordAnswer(got), /can be wrong/); }
  assert.deepEqual(parseCrosswordRequest("make me a small crossword about food"), { topic: "food", size: "small" }); assert.deepEqual(parseCrosswordRequest("print a crossword about birds"), { topic: "birds", print: true }); assert.deepEqual(parseCrosswordRequest("print the crossword"), { print: true });
  for (const said of ["make a crossword about my family", "make a crossword with my kids names", "make a crossword from my spelling words", "can I make my own crossword"]) assert.deepEqual(parseCrosswordRequest(said), { own: true }, said);
  for (const said of ["what is a crossword about", "a crossword on paper", "I like crosswords about dogs", "play the new york times crossword", "write a poem about a crossword", "give me the answer to a crossword about birds", "make a crossword about it", "make a crossword about this document", "I was doing a crossword about dogs when the phone rang", "build me a crossword app", "do the crossword with my friend"]) assert.equal(parseCrosswordRequest(said), null, said);
  assert.deepEqual(parseCrosswordRequest("do a crossword with me"), {}); assert.equal(routeOf("make a christmas crossword"), "crossword"); assert.equal(routeOf("make a crossword with these words: milk, bread, eggs, butter"), "crossword");
});
test("words somebody brings are read as they were said, with their clues", () => {
  const read = said => parseCrosswordRequest(said).words.map(each => each.clue ? `${each.said}=${each.clue}` : each.said);
  for (const [said, words] of [["make a crossword with apple, river, train and mountain", ["apple", "river", "train", "mountain"]], ["create a crossword puzzle with the names Anna, Ben, Rex and Molly", ["Anna", "Ben", "Rex", "Molly"]], ["make a crossword out of my spelling words: because, friend, school", ["because", "friend", "school"]], ["make a crossword with these words:\napple\nriver\ntrain", ["apple", "river", "train"]], ["turn these words into a crossword: apple, river, train", ["apple", "river", "train"]], ["make a crossword with these words: apple river train", ["apple", "river", "train"]], ["make a crossword: Rex - our dog, Paris - where we met, in May, Pizza - our first meal", ["Rex=our dog", "Paris=where we met, in May", "Pizza=our first meal"]]]) assert.deepEqual(read(said), words, said);
  const { words, out } = readWords("1. José: my uncle\nice cream\nuncopyrightable\n- Müller\nR2D2\njose"); assert.deepEqual(words.map(each => each.word), ["JOSE", "ICECREAM", "MULLER"]); assert.deepEqual(out, ["uncopyrightable", "R2D2"]); assert.equal(readWords("Müller", { german: true }).words[0].word, "MUELLER");
});
test("every word brought finds its place when it can, and the rest are named", () => {
  const list = "because friend school people teacher pencil window garden".split(" ").map(said => ({ said, word: said.toUpperCase(), clue: `About ${said.length}` })), storage = store(), play = createCrossword({ storage, random: chances("own") });
  assert.deepEqual(play.make([...list, { said: "ice cream", word: "ICECREAM", clue: "Cold" }, { said: "Fuzz", word: "FUZZ", clue: "Fluff" }]), []); assert.equal(play.kind, "own"); assert.equal(play.game.words.length, 10); assert.equal(play.game.words.find(({ word }) => word === "ICECREAM").clue, "Cold (3, 5)");
  play.write(play.game.words[0].cells[0], play.game.words[0].word[0]); const later = createCrossword({ storage }); assert.equal(later.kind, "own"); assert.deepEqual(later.game.words, play.game.words); assert.ok(later.begun); assert.equal(later.own.pool[8].said, "ice cream");
  assert.deepEqual(play.make([{ said: "cat", word: "CAT", clue: "Pet" }, { said: "ten", word: "TEN", clue: "Number" }, { said: "bumf", word: "BUMF", clue: "Paper" }]), ["bumf"]);
  const { words } = play.game; assert.equal(play.make([{ said: "cat", word: "CAT", clue: "Pet" }, { said: "dog", word: "DOG", clue: "Pet" }]), null); assert.deepEqual(play.game.words, words, "the one before stays");
  // "Undo" brings the one before back, with its letters, and goes both ways.
  assert.equal(play.back(), true); assert.equal(play.own.pool.length, 10); assert.ok(play.begun); assert.equal(play.back(), true); assert.deepEqual(play.game.words, words); assert.equal(createCrossword({ storage: store() }).back(), false);
  play.choose("small"); assert.equal(play.game.words.every(({ word }) => CLUES.has(word)), true); play.choose("own"); assert.deepEqual(play.game.words, words);
  // What 0.1.7 wrote has none, and something broken is none.
  const old = createCrossword({ storage: store({ kind: "small", games: {} }) }); old.choose("own"); assert.equal(old.own, null); assert.equal(old.kind, "small"); for (const own of [5, {}, { pool: [{ word: "CAT" }], words: [] }, { pool: "x", words }]) assert.equal(createCrossword({ storage: store({ kind: "own", games: { own } }), now: day("2026-12-25") }).kind, "today");
});
test("a word without a clue gets a true one, and nobody's name is looked up", async () => {
  const gloss = { beacon: [{ w: "beacon", p: "n", s: [{ d: "a beacon for ships" }, { d: "an artificial source of light (as in a room)" }] }], boat: [{ w: "boat", p: "n", s: [{ d: "a small vessel for travel on water" }] }] }, looked = [], look = async word => { looked.push(word); const form = word === "boats" ? "boat" : word; return gloss[form] ? { word: form, parts: gloss[form], ...(form !== word && { form: word }) } : null; }, clue = (said, more = {}) => clueFor({ said, word: lettersOf(said) }, { look, random: chances(said), ...more });
  assert.equal(await clue("milk"), CLUES.get("MILK")); assert.equal(await clue("beacon"), "An artificial source of light"); assert.equal(await clue("boats"), "A small vessel for travel on water, more than one");
  looked.length = 0; for (const name of ["Anna", "max", "Grace"]) { const told = await clue(name); assert.equal(told.replaceAll(" ", "").split("").sort().join(""), [...lettersOf(name)].sort().join("")); assert.notEqual(told.replaceAll(" ", ""), lettersOf(name)); } assert.deepEqual(looked, []);
  assert.match(await clue("milk", { english: false, look: null, mix: letters => `Durcheinander: ${letters}` }), /^Durcheinander: [KILM ]+$/);
  assert.equal(givesAway("DOGS", "A dog's bed"), true); assert.equal(givesAway("RETRIEVER", "It retrieves things"), true); assert.equal(givesAway("CAT", "A category of pet"), false); assert.equal(givesAway("TREE", "Three of them"), false);
});
test("what her model writes is checked before it stands on the board", () => {
  // Word for word from the real 4B: it went round in circles, and named the subject.
  assert.deepEqual(readWordList("bat, ball, field, home, run, bat, ball, field, home run, Baseball, glove, gloves, sans-culottes", { topic: "baseball" }), ["BAT", "BALL", "FIELD", "HOME", "RUN", "GLOVE"]); assert.deepEqual(readWordList("puppy, bark", { topic: "dogs", have: ["BARK"] }), ["PUPPY"]);
  const clues = readClues("Here they are:\n**BARK** | A sound a dog makes.\n2. TAIL | It wags when happy\nLEASH | A leash for a dog\nPUP | A young dog\nPUPPY | A young dog\nCAT | Not asked for\nFUR |", ["BARK", "TAIL", "LEASH", "PUP", "PUPPY", "FUR"]); assert.deepEqual(clues, [{ word: "BARK", clue: "A sound a dog makes" }, { word: "TAIL", clue: "It wags when happy" }, { word: "PUP", clue: "A young dog" }]);
  assert.match(wordsPrompt({ topic: "dogs", have: ["BARK"], source: { text: "The dog." } }), /"dogs"[^]*name others: bark[^]*The dog\.$/); assert.match(cluesPrompt({ topic: "dogs", words: ["BARK"] }), /The words: BARK$/);
});
test("the next sentence to a crossword", () => {
  for (const said of ["make it about cats", "now one about cats", "how about one about cats"]) assert.deepEqual(crosswordNext(said, "today"), { topic: "cats" }, said);
  assert.deepEqual(crosswordNext("print it", "small"), { print: true }); assert.deepEqual(crosswordNext("another one", "own", "dogs"), { topic: "dogs" }); assert.deepEqual(crosswordNext("another one", "own"), { again: true }); assert.deepEqual(crosswordNext("change the clues", "own"), { own: true });
  assert.deepEqual(crosswordNext("add poodle and beagle", "own").add.map(each => each.word), ["POODLE", "BEAGLE"]); assert.deepEqual(crosswordNext("take out cat", "own").drop.map(each => each.word), ["CAT"]);
  for (const said of ["what about the weather", "what is it about", "add milk to my shopping list", "tell me about dogs", "give me a hint"]) assert.equal(crosswordNext(said, "own"), null, said); assert.deepEqual(crosswordNext("another one", "today"), { kind: "medium" }); assert.deepEqual(crosswordNext("make it harder", "small"), { kind: "medium" });
});
