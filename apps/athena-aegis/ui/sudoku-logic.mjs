/**
 * SUDOKU-1: how a sudoku is solved by thinking, never by trying. The same
 * steps make the puzzles and explain the hints, so a puzzle never needs a
 * guess and every hint has a reason. A puzzle that these steps solve has
 * exactly one solution.
 *
 * Squares are 0 to 80, from the top left, line by line. Houses are 0 to 26:
 * nine rows, nine columns, nine boxes. A set of numbers is a bit mask.
 */
import { atOnce } from "./pieces.mjs";
import { SEEDS } from "./sudoku-seeds.mjs";

export const LEVELS = Object.freeze(["easy", "medium", "hard", "expert"]);
/** What a level may need (the steps below), and how many numbers it starts with at least. */
const NEEDS = Object.freeze({ easy: { steps: 1, given: 38 }, medium: { steps: 1, given: 28 }, hard: { steps: 2, given: 0 }, expert: { steps: 3, given: 0 } });

const NINE = [0, 1, 2, 3, 4, 5, 6, 7, 8], ALL = 511;
export const rowOf = at => Math.floor(at / 9), colOf = at => at % 9, boxOf = at => Math.floor(at / 27) * 3 + Math.floor(at % 9 / 3);
export const HOUSES = Object.freeze([
  ...NINE.map(row => NINE.map(col => row * 9 + col)), ...NINE.map(col => NINE.map(row => row * 9 + col)),
  ...NINE.map(box => NINE.map(at => Math.floor(box / 3) * 27 + box % 3 * 3 + Math.floor(at / 3) * 9 + at % 3)),
]);
export const PEERS = Object.freeze(Array.from({ length: 81 }, (_, at) => [...new Set([rowOf(at), 9 + colOf(at), 18 + boxOf(at)].flatMap(house => HOUSES[house]))].filter(other => other !== at)));
const BITS = Array.from({ length: 512 }, (_, mask) => NINE.filter(bit => mask >> bit & 1).length);
export const numbersIn = mask => NINE.filter(bit => mask >> bit & 1).map(bit => bit + 1);

/** The numbers each empty square could still hold by the rules alone; 0 for a filled one. */
export function openNumbers(values) {
  return Array.from({ length: 81 }, (_, at) => {
    if (values[at]) return 0;
    let mask = ALL; for (const peer of PEERS[at]) if (values[peer]) mask &= ~(1 << values[peer] - 1);
    return mask;
  });
}
/** The squares whose number stands twice in a row, column or box. */
export const clashes = values => new Set(values.flatMap((value, at) => value && PEERS[at].some(peer => values[peer] === value) ? [at] : []));

// Every step tells what it rests on: `because` is the list of [square, bit] that must be out already.
/** One number that is certain: {kind, at, number, house?, because}. Boxes first, the way people look. */
function certain(open) {
  for (const house of [...NINE.map(at => 18 + at), ...NINE.map(at => 9 + at), ...NINE]) {
    let once = 0, twice = 0; for (const at of HOUSES[house]) { twice |= once & open[at]; once |= open[at]; }
    const only = once & ~twice; if (!only) continue;
    const number = numbersIn(only)[0], bit = number - 1, at = HOUSES[house].find(each => open[each] >> bit & 1);
    return { kind: "place", at, number, house, because: HOUSES[house].filter(each => each !== at).map(each => [each, bit]) };
  }
  const at = open.findIndex(mask => BITS[mask] === 1); if (at < 0) return null;
  const number = numbersIn(open[at])[0]; return { kind: "last", at, number, because: NINE.filter(bit => bit !== number - 1).map(bit => [at, bit]) };
}
/** The parts of a list, `size` at a time. */
function* some(list, size, from = 0) {
  if (!size) { yield []; return; }
  for (let at = from; at <= list.length - size; at++) for (const rest of some(list, size - 1, at + 1)) yield [list[at], ...rest];
}
/** What goes out of `squares`: the numbers of `mask`, where they still stand. */
const out = (open, squares, mask) => squares.flatMap(at => numbersIn(open[at] & mask).map(number => [at, number - 1]));

/** A box and a line that cross: a number that one of them has only where they meet is out in the rest of the other. */
function* crossing(open) {
  for (let box = 18; box < 27; box++) for (let bit = 0; bit < 9; bit++) {
    const has = HOUSES[box].filter(at => open[at] >> bit & 1); if (has.length < 2 || has.length > 3) continue;
    for (const line of [rowOf(has[0]), 9 + colOf(has[0])]) if (has.every(at => HOUSES[line].includes(at)))
      yield { kind: "cross", number: bit + 1, house: box, other: line, gone: out(open, HOUSES[line].filter(at => !HOUSES[box].includes(at)), 1 << bit), because: HOUSES[box].filter(at => !has.includes(at)).map(at => [at, bit]) };
  }
  for (let line = 0; line < 18; line++) for (let bit = 0; bit < 9; bit++) {
    const has = HOUSES[line].filter(at => open[at] >> bit & 1); if (has.length < 2 || has.length > 3) continue; const box = 18 + boxOf(has[0]);
    if (has.every(at => HOUSES[box].includes(at))) yield { kind: "cross", number: bit + 1, house: line, other: box, gone: out(open, HOUSES[box].filter(at => !HOUSES[line].includes(at)), 1 << bit), because: HOUSES[line].filter(at => !has.includes(at)).map(at => [at, bit]) };
  }
}
/** Two squares that hold only two numbers, or three with three: the numbers are out in the rest of the house. */
function* sets(open, size) {
  for (let house = 0; house < 27; house++) for (const squares of some(HOUSES[house].filter(at => BITS[open[at]] > 1 && BITS[open[at]] <= size), size)) {
    const mask = squares.reduce((sum, at) => sum | open[at], 0); if (BITS[mask] !== size) continue;
    yield { kind: "set", numbers: numbersIn(mask), house, gone: out(open, HOUSES[house].filter(at => !squares.includes(at)), mask), because: squares.flatMap(at => numbersIn(ALL & ~mask).map(number => [at, number - 1])) };
  }
}
/** Two numbers that fit in the same two squares only: nothing else goes there. */
function* hiddenPairs(open) {
  for (let house = 0; house < 27; house++) {
    const twice = NINE.map(bit => [bit, HOUSES[house].filter(at => open[at] >> bit & 1)]).filter(([, squares]) => squares.length === 2);
    for (const [[one, squares], [two, others]] of some(twice, 2)) if (squares[0] === others[0] && squares[1] === others[1])
      yield { kind: "pair", numbers: [one + 1, two + 1], house, gone: out(open, squares, ALL & ~(1 << one | 1 << two)), because: HOUSES[house].filter(at => !squares.includes(at)).flatMap(at => [[at, one], [at, two]]) };
  }
}
/** A number that fits twice in two rows, in the same two columns: it is out in the rest of those columns. And the other way round. */
function* rectangles(open) {
  for (const first of [0, 9]) for (let bit = 0; bit < 9; bit++) {
    const twice = NINE.map(line => [line, HOUSES[first + line].map((at, place) => open[at] >> bit & 1 ? place : -1).filter(place => place >= 0)]).filter(([, places]) => places.length === 2);
    for (const [[one, places], [two, others]] of some(twice, 2)) if (places[0] === others[0] && places[1] === others[1])
      yield { kind: "square", number: bit + 1, houses: [first + one, first + two], others: places.map(place => 9 - first + place),
        gone: out(open, places.flatMap(place => HOUSES[9 - first + place].filter((_, line) => line !== one && line !== two)), 1 << bit),
        because: [one, two].flatMap(line => HOUSES[first + line].filter((_, place) => !places.includes(place)).map(at => [at, bit])) };
  }
}
const STEPS = [[open => crossing(open), open => sets(open, 2), hiddenPairs], [open => sets(open, 3), rectangles]];
/** The first step that rules something out. @param steps 2 or 3: which of them may be used */
function narrowing(open, steps) {
  for (const kinds of STEPS.slice(0, steps - 1)) for (const kind of kinds) for (const step of kind(open)) if (step.gone.length) return step;
  return null;
}

function put(values, open, at, number) { values[at] = number; open[at] = 0; for (const peer of PEERS[at]) open[peer] &= ~(1 << number - 1); }
/** @returns the filled board, or null when these steps do not fill it */
export function solve(start, steps = 3) {
  const values = [...start], open = openNumbers(values); let left = values.filter(value => !value).length;
  if (clashes(values).size) return null;
  while (left) {
    const next = certain(open);
    if (next) { put(values, open, next.at, next.number); left--; continue; }
    const step = steps > 1 ? narrowing(open, steps) : null; if (!step) return null;
    for (const [at, bit] of step.gone) open[at] &= ~(1 << bit);
  }
  return clashes(values).size ? null : values;
}

/**
 * The next number that is certain on a board without mistakes, and the steps that lead to it, only those it rests on.
 * @returns {{at, number, kind, house?, first: object[]} | null}
 */
export function nextStep(values) {
  const open = openNumbers(values), taken = [], outBy = new Map();
  for (;;) {
    const found = certain(open);
    if (found) {
      const needed = new Set(), look = because => { for (const [at, bit] of because) { const by = outBy.get(at * 9 + bit); if (by !== undefined && !needed.has(by)) { needed.add(by); look(taken[by].because); } } };
      look(found.because); return { ...found, first: [...needed].sort((a, b) => a - b).map(by => taken[by]) };
    }
    const step = narrowing(open, 3); if (!step) return null;
    for (const [at, bit] of step.gone) { open[at] &= ~(1 << bit); outBy.set(at * 9 + bit, taken.length); } taken.push(step);
  }
}

const shuffled = (list, random) => { const mixed = [...list]; for (let at = mixed.length - 1; at > 0; at--) { const other = Math.floor(random() * (at + 1)); [mixed[at], mixed[other]] = [mixed[other], mixed[at]]; } return mixed; };
/** A full board: the square with the fewest numbers left is filled next, by chance. */
function fullBoard(random) {
  const values = Array(81).fill(0);
  const fill = open => {
    let at = -1; for (let each = 0; each < 81; each++) if (!values[each] && (at < 0 || BITS[open[each]] < BITS[open[at]])) at = each;
    if (at < 0) return true;
    for (const number of shuffled(numbersIn(open[at]), random)) { const next = [...open]; put(values, next, at, number); if (fill(next)) return true; values[at] = 0; }
    return false;
  };
  fill(openNumbers(values)); return values;
}
/** One try at a puzzle: numbers are taken from a full board, two that face each other at a time, while the steps of the level still solve it. */
export const tryPuzzle = (level, random) => atOnce(trying(level, random));
function* trying(level, random = Math.random) {
  const { steps, given } = NEEDS[level], full = fullBoard(random), start = [...full]; let left = 81;
  for (const at of shuffled(Array.from({ length: 41 }, (_, each) => each), random)) {
    const pair = at === 40 ? [40] : [at, 80 - at]; if (left - pair.length < given) continue;
    for (const each of pair) start[each] = 0;
    if (solve(start, steps)) left -= pair.length; else for (const each of pair) start[each] = full[each];
    yield;
  }
  return steps > 1 && solve(start, steps - 1) ? null : { start, full };
}
/** Rows change places within their three, and the outer threes with each other, so that what faced each other still does. */
function places(random) {
  const outer = shuffled([0, 1, 2], random), middle = random() < .5 ? [3, 4, 5] : [5, 4, 3], all = [...outer, ...middle, ...[...outer].reverse().map(row => 8 - row)];
  return random() < .5 ? all : all.reverse();
}
/** The same puzzle in another dress: other numbers, rows and columns in another order, perhaps on its side. The thinking it takes stays the same. */
export function reshaped(start, random = Math.random) {
  const rows = places(random), cols = places(random), numbers = [0, ...shuffled(NINE.map(at => at + 1), random)], turned = random() < .5;
  return Array.from({ length: 81 }, (_, at) => { const row = rows[rowOf(at)], col = cols[colOf(at)]; return numbers[start[turned ? col * 9 + row : row * 9 + col]]; });
}
/**
 * A new puzzle. About one try in five is hard, which takes a moment nobody notices. Only one in two hundred is of the
 * last level, too long a wait on a phone, so those come from patterns found beforehand with tryPuzzle, each reshaped.
 */
export const makePuzzle = (level, random) => atOnce(makingPuzzle(level, random));
/** The same with a rest after every step, to have one ready before it is asked for. */
export function* makingPuzzle(level, random = Math.random) {
  if (level === "expert") { const start = reshaped([...SEEDS[Math.floor(random() * SEEDS.length)]].map(each => Number(each) || 0), random); return { start, full: solve(start) }; }
  for (;;) { const made = yield* trying(level, random); if (made) return made; }
}
