// SUDOKU-1: every puzzle has one solution and never needs a guess, every hint is
// true and has a reason in every language, and an old or broken store never stops the game.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { HOUSES, LEVELS, PEERS, clashes, makePuzzle, nextStep, openNumbers, reshaped, solve, tryPuzzle } from "../ui/sudoku-logic.mjs";
import { SEEDS } from "../ui/sudoku-seeds.mjs";
import { SUDOKU_KEY, createSudoku } from "../ui/sudoku-game.mjs";
import { parseSudokuRequest, sudokuAnswer } from "../ui/sudoku-source.mjs";
import { whereToLook, why } from "../ui/sudoku-words.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { KEPT, countKept } from "../ui/privacy.mjs";
import { routeOf } from "./everyday/route.mjs";

/** The same chances every time. */
const chance = seed => () => { seed = seed * 1664525 + 1013904223 >>> 0; return seed / 2 ** 32; };
const store = (value = null) => { const map = new Map(value === null ? [] : [[SUDOKU_KEY, typeof value === "string" ? value : JSON.stringify(value)]]); return { getItem: key => map.get(key) ?? null, setItem: (key, text) => void map.set(key, text), removeItem: key => void map.delete(key), saved: () => JSON.parse(map.get(SUDOKU_KEY)) }; };
const given = values => values.filter(Boolean).length, board = text => [...text].map(each => Number(each) || 0);
/** Counts solutions by trying, up to two: nothing of the app's own thinking is in it. */
function solutions(values, limit = 2) {
  const open = openNumbers(values); let at = -1, fewest = 10;
  for (let each = 0; each < 81; each++) if (!values[each]) { const count = open[each].toString(2).replaceAll("0", "").length; if (count < fewest) { fewest = count; at = each; } }
  if (at < 0) return 1; let found = 0;
  for (let bit = 0; bit < 9 && found < limit; bit++) if (open[at] >> bit & 1) { const next = [...values]; next[at] = bit + 1; found += solutions(next, limit - found); }
  return found;
}
/** Plays with nothing but hints. */
function byHints(start, full, see = () => {}) { const values = [...start]; while (values.includes(0)) { const step = nextStep(values); assert.ok(step); assert.equal(step.number, full[step.at]); assert.equal(values[step.at], 0); see(step, values); values[step.at] = step.number; } }

test("the board: 27 houses of nine, 20 squares that see each other", () => {
  assert.equal(HOUSES.length, 27); for (const house of HOUSES) assert.equal(new Set(house).size, 9); for (const peers of PEERS) assert.equal(peers.length, 20);
  assert.deepEqual(HOUSES[22], [30, 31, 32, 39, 40, 41, 48, 49, 50]);
});
test("a known newspaper puzzle is solved, and one without an answer is not", () => {
  const full = solve(board("530070000600195000098000060800060003400803001700020006060000280000419005000080079"));
  assert.equal(full.join(""), "534678912672195348198342567859761423426853791713924856961537284287419635345286179");
  assert.equal(solve(board("550070000600195000098000060800060003400803001700020006060000280000419005000080079")), null); assert.equal(solve(Array(81).fill(0)), null);
  assert.deepEqual([...clashes([5, 5, ...Array(79).fill(0)])], [0, 1]);
});
test("every level: one solution, the promised number of givens, and as hard as it says", () => {
  const random = chance(7), need = { easy: 1, medium: 1, hard: 2, expert: 3 };
  for (const level of LEVELS) for (let round = 0; round < 12; round++) {
    const { start, full } = makePuzzle(level, random); assert.equal(solutions(start), 1); assert.equal(clashes(full).size, 0); assert.ok(!full.includes(0)); start.forEach((number, at) => assert.ok(!number || number === full[at]));
    assert.ok(solve(start, need[level]), level); if (need[level] > 1) assert.equal(solve(start, need[level] - 1), null, level);
    if (level === "easy") assert.ok(given(start) >= 38); if (level === "medium") assert.ok(given(start) >= 28 && given(start) <= 32);
    start.forEach((number, at) => assert.equal(!number, !start[80 - at], "it looks the same turned round"));
    byHints(start, full, step => { if (need[level] === 1) assert.equal(step.first.length, 0); });
  }
});
test("the patterns of the last level are all different, all of that level, and stay so reshaped", () => {
  assert.equal(new Set(SEEDS).size, 100); const random = chance(3), seen = new Set();
  for (const seed of SEEDS) { const start = board(seed); assert.equal(seed.length, 81); assert.equal(solutions(start), 1); assert.equal(solve(start, 2), null); const other = reshaped(start, random); assert.equal(given(other), given(start)); assert.equal(solutions(other), 1); assert.equal(solve(other, 2), null); assert.ok(solve(other)); seen.add(other.join("")); }
  assert.equal(seen.size, 100); assert.ok(LEVELS.every(level => level === "expert" || tryPuzzle("easy", random)));
});
test("a hint rests only on what is true, and every step in it is needed", () => {
  const kinds = new Set();
  for (const seed of SEEDS.slice(0, 40)) { const start = board(seed), full = solve(start); byHints(start, full, step => { for (const { gone, kind, house } of step.first) { kinds.add(`${kind}${house === undefined ? "" : Math.floor(house / 9)}`); for (const [at, bit] of gone) assert.notEqual(full[at], bit + 1, "it never rules out the right number"); } }); }
  for (const kind of ["cross0", "cross1", "cross2", "set0", "set2", "pair0", "square"]) assert.ok(kinds.has(kind), `${kind} is met: ${[...kinds]}`);
});
test("every hint reads as whole sentences, in every language of the app", async () => {
  const steps = [];
  for (const seed of SEEDS) { const start = board(seed); byHints(start, solve(start), step => steps.push(step)); }
  steps.push({ kind: "wrong", at: 3, number: 4, first: [] }, ...[0, 9, 18].flatMap(house => [{ kind: "set", numbers: [1, 2, 3], house }, { kind: "set", numbers: [1, 2], house }, { kind: "pair", numbers: [4, 5], house }]).map(first => ({ kind: "last", at: 0, number: 9, first: [first] })),
    ...[[0, 9], [9, 0]].map(([one, two]) => ({ kind: "last", at: 0, number: 9, first: [{ kind: "square", number: 7, houses: [one, one + 1], others: [two + 2, two + 3] }] })));
  const said = new Set(steps.flatMap(step => [whereToLook(step), why(step)])); for (const text of said) assert.doesNotMatch(text, /undefined|NaN|null|\b0\b/);
  for (const code of ["es", "fr", "de", "it", "pt"]) {
    const translate = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default);
    for (const text of said) { const told = translate(text); assert.ok(told, `${code}: ${text}`); assert.deepEqual(told.match(/\d/g), text.match(/\d/g), `${code}: the same numbers in the same order`); }
    for (const level of [undefined, ...LEVELS]) assert.ok(translate(sudokuAnswer({ level })), code); assert.ok(translate("Row 3, column 4: 5")); assert.notEqual(translate("Row 3, column 4: empty").at(-1), "y");
  }
});
test("the game: writing, notes, taking back, and what is given stays", () => {
  const play = createSudoku({ storage: store(), random: chance(5) }), { game } = play, free = game.start.indexOf(0), fixed = game.start.findIndex(Boolean), right = game.full[free], peer = PEERS[free].find(at => !game.start[at] && game.full[at] !== right);
  assert.equal(play.write(fixed, 5), false); assert.equal(play.clear(fixed), false); assert.equal(play.write(free, 10), false); assert.equal(play.write(-1, 5), false); assert.equal(play.begun, false);
  assert.ok(play.write(peer, right, true)); assert.equal(game.notes[peer], 1 << right - 1); assert.ok(play.write(free, right)); assert.equal(game.notes[peer], 0, "a note that can no longer be goes"); assert.equal(play.write(free, 3, true), false, "no note on a number");
  assert.ok(play.undo()); assert.equal(game.values[free], 0); assert.equal(game.notes[peer], 1 << right - 1, "and comes back"); play.write(free, right); play.write(free, right); assert.equal(game.values[free], 0, "the same number again takes it out"); play.write(peer, 2, true); assert.ok(play.clear(peer)); assert.equal(play.clear(peer), false); while (play.undo()); assert.equal(play.begun, false);
});
test("a hint finds a wrong number first, and hints alone reach the end, counted once", () => {
  const storage = store(), play = createSudoku({ storage, random: chance(9) }); play.choose("hard"); const { game } = play, free = game.start.indexOf(0), wrong = game.full[free] % 9 + 1;
  play.write(free, wrong); assert.deepEqual(play.hint(), { kind: "wrong", at: free, number: wrong, first: [] }); play.follow(play.hint()); assert.equal(game.values[free], 0);
  let steps = 0; while (!play.done) { play.follow(play.hint()); assert.ok(++steps < 82); } assert.equal(play.solved, 1); assert.equal(play.hint(), null); assert.equal(play.write(free, 1), false); assert.equal(play.undo(), false); assert.equal(game.hints, steps + 1);
  const later = createSudoku({ storage }); assert.equal(later.level, "hard"); assert.ok(later.done); assert.equal(later.solved, 1); later.another(); assert.ok(!later.done); assert.equal(later.solved, 1);
});
test("each level keeps its own game between visits", () => {
  const storage = store(), play = createSudoku({ storage, random: chance(11) }), free = play.game.start.indexOf(0); play.write(free, 7, true); const { start } = play.game; play.choose("expert"); const other = play.game.start;
  const later = createSudoku({ storage }); assert.equal(later.level, "expert"); assert.deepEqual(later.game.start, other); later.choose("easy"); assert.deepEqual(later.game.start, start); assert.equal(later.game.notes[free], 64); later.choose("nonsense"); assert.equal(later.level, "easy");
});
test("a broken or odd store starts anew", () => {
  const { start, full } = makePuzzle("easy", chance(1)), text = start.join(""), odd = [...start]; odd[start.findIndex(Boolean)] = 0;
  for (const kept of ["{", "null", "[]", { level: "god", solved: { easy: -4 }, games: 5 }, { games: { easy: { start: "123", values: text } } }, { games: { easy: { start: "0".repeat(81), values: full.join("") } } }, { games: { easy: { start: text, values: odd.join("") } } }]) { const play = createSudoku({ storage: store(kept), random: chance(2) }); assert.equal(play.level, "easy"); assert.equal(play.solved, 0); assert.notDeepEqual(play.game.start, start); assert.equal(play.begun, false); }
  const play = createSudoku({ storage: store({ games: { easy: { start: text, values: text, notes: Array(81).fill(9999), hints: "x" } } }) }); assert.deepEqual(play.game.start, start); assert.equal(play.begun, false); assert.equal(play.game.hints, 0);
  for (const storage of [null, { getItem: () => null, setItem: () => { throw new Error("full"); } }]) assert.ok(createSudoku({ storage, random: chance(2) }).game);
});
test("asked for in plain words", () => {
  for (const ask of ["play sudoku", "Sudoku", "Hey Athena, let's play sudoku!", "can you give me a sudoku puzzle", "I'm not", "su doku please", "another sudoku", "vamos a jugar al sudoku", "joue au sudoku avec moi", "Lass uns Sudoku spielen", "giochiamo a sudoku", "quero jogar sudoku"]) assert.deepEqual(parseSudokuRequest(ask), ask === "I'm not" ? null : {}, ask);
  for (const [ask, level] of [["an easy sudoku", "easy"], ["sudoku for kids", "easy"], ["medium sudoku please", "medium"], ["give me a hard sudoku", "hard"], ["a very hard sudoku", "expert"], ["the hardest sudoku", "expert"], ["very easy sudoku", "easy"], ["un sudoku difícil", "hard"], ["un sudoku muy difícil", "expert"], ["un sudoku très facile", "easy"], ["ein sehr schweres Sudoku", "expert"], ["ein sehr leichtes Sudoku", "easy"], ["un sudoku difficile", "hard"], ["um sudoku fácil", "easy"]]) assert.deepEqual(parseSudokuRequest(ask), { level }, ask);
  for (const ask of ["how do I solve a sudoku", "solve this sudoku", "what is sudoku", "who invented sudoku", "don't play sudoku", "remind me to play sudoku at 5", "build me a sudoku app", "a hard puzzle", "play a game", "", "sudoku ".repeat(20)]) assert.equal(parseSudokuRequest(ask), null, ask);
  assert.equal(routeOf("play sudoku"), "sudoku"); assert.equal(routeOf("open sudoku"), "sudoku"); assert.equal(routeOf("give me an easy sudoku"), "sudoku"); assert.equal(routeOf("play a word game"), "guess");
});
test("it stays on the device, a child may play it, and Privacy names it", () => {
  for (const file of ["game", "logic", "seeds", "source", "view", "words"]) assert.doesNotMatch(readFileSync(new URL(`../ui/sudoku-${file}.mjs`, import.meta.url), "utf8"), /https?:|localStorage|innerHTML/);
  assert.ok(CHILD_SCREENS.includes("nav-sudoku")); const kept = KEPT.find(kind => kind.id === "sudoku"), storage = store(); createSudoku({ storage }).choose("easy"); assert.equal(countKept(kept, storage), 1); assert.equal(countKept(kept, store()), 0);
});
