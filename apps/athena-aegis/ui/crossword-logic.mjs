/**
 * CROSSWORD-1: making a crossword. Words are laid across each other so that
 * every row of letters is a word with a clue. Many are tried and the one that
 * is best woven together is kept, all in a few hundredths of a second.
 */
import { CLUES } from "./crossword-words.mjs";

/** The most squares to a side, how many words are aimed for, and how many may never be missing. */
export const SIZES = Object.freeze({ small: { side: 7, words: 8, least: 6 }, medium: { side: 9, words: 13, least: 10 }, large: { side: 11, words: 20, least: 15 } });
const TRIES = 40, WORDS = [...CLUES.keys()];

/** The same chances every time for the same text: today's crossword is the same on the PC and the phone. */
export function chances(text) {
  let seed = 2166136261; for (const letter of text) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619);
  return () => { seed = seed + 0x6D2B79F5 | 0; let mix = Math.imul(seed ^ seed >>> 15, 1 | seed); mix = mix + Math.imul(mix ^ mix >>> 7, 61 | mix) ^ mix; return ((mix ^ mix >>> 14) >>> 0) / 2 ** 32; };
}
function shuffled(list, random) { const all = [...list]; for (let at = all.length - 1; at > 0; at--) { const other = Math.floor(random() * (at + 1)); [all[at], all[other]] = [all[other], all[at]]; } return all; }

/** One try on a sheet with room on every side; the finished words are moved to its corner. */
function weave(pool, { side, words }, random) {
  const span = side * 2 + 3, sheet = Array(span * span).fill(""), used = new Uint8Array(span * span), laid = [];
  let top = span, left = span, bottom = -1, right = -1;
  const put = (word, row, col, down) => {
    for (let at = 0; at < word.length; at++) { const cell = (row + (down ? at : 0)) * span + col + (down ? 0 : at); sheet[cell] = word[at]; used[cell] |= down ? 2 : 1; }
    laid.push({ word, row, col, down }); top = Math.min(top, row); left = Math.min(left, col); bottom = Math.max(bottom, row + (down ? word.length - 1 : 0)); right = Math.max(right, col + (down ? 0 : word.length - 1));
  };
  /** How many words it crosses there, or 0 when it does not fit. */
  const crossings = (word, row, col, down) => {
    const lastRow = row + (down ? word.length - 1 : 0), lastCol = col + (down ? 0 : word.length - 1);
    if (Math.max(bottom, lastRow) - Math.min(top, row) >= side || Math.max(right, lastCol) - Math.min(left, col) >= side) return 0;
    const step = down ? span : 1, across = down ? 1 : span, first = row * span + col; if (sheet[first - step] || sheet[first + step * word.length]) return 0;
    let met = 0;
    for (let at = 0; at < word.length; at++) {
      const cell = first + step * at;
      if (!sheet[cell]) { if (sheet[cell - across] || sheet[cell + across]) return 0; }
      else if (sheet[cell] !== word[at] || used[cell] & (down ? 2 : 1)) return 0; else met++;
    }
    return met;
  };
  const start = pool.find(word => word.length >= side - 2 && word.length <= side) ?? pool[0]; put(start, side + 1, side + 1, random() < .5);
  const open = pool.filter(word => word !== start);
  while (laid.length < words) {
    let best = null;
    for (const word of open) for (const { word: other, row, col, down } of laid) for (let at = 0; at < other.length; at++) for (let mine = word.indexOf(other[at]); mine >= 0; mine = word.indexOf(other[at], mine + 1)) {
      const newRow = down ? row + at : row - mine, newCol = down ? col - mine : col + at; if (newRow < 1 || newCol < 1) continue;
      const met = crossings(word, newRow, newCol, !down); if (!met) continue;
      const grown = Math.max(bottom, newRow + (down ? 0 : word.length - 1)) - Math.min(top, newRow) + Math.max(right, newCol + (down ? word.length - 1 : 0)) - Math.min(left, newCol) - (bottom - top) - (right - left);
      const worth = met * 6 + word.length * .5 - grown * .8 + random(); if (!best || worth > best.worth) best = { worth, word, row: newRow, col: newCol, down: !down };
    }
    if (!best) break; put(best.word, best.row, best.col, best.down); open.splice(open.indexOf(best.word), 1);
  }
  const letters = sheet.filter(Boolean).length, met = laid.reduce((sum, { word }) => sum + word.length, 0) - letters;
  return { laid: laid.map(each => ({ ...each, row: each.row - top, col: each.col - left })), worth: laid.length * 4 + met * 3 - (bottom - top + 1) * (right - left + 1) * .1 };
}
/** @param seen words of the last crosswords, left out while there are enough others */
export function makeCrossword(size, random = Math.random, seen = []) {
  const want = SIZES[size], old = new Set(seen), fits = WORDS.filter(word => word.length <= want.side), fresh = fits.filter(word => !old.has(word)), from = fresh.length > 120 ? fresh : fits;
  let best = null; for (let round = 0; round < TRIES || best.laid.length < want.least && round < TRIES * 10; round++) { const next = weave(shuffled(from, random).slice(0, 60), want, random); if (!best || next.worth > best.worth) best = next; }
  return readCrossword(best.laid);
}

/**
 * CROSS-OWN-1: a crossword of these words and no others, as many of them as
 * cross each other. The smallest sheet that holds them all is taken.
 * @param words in large letters, each once  @returns {{laid, left: string[]}} `left` found no place
 */
export function weaveOwn(words, random = Math.random, { most = words.length, sides = [7, 9, 11, 13] } = {}) {
  const longest = Math.max(...words.map(word => word.length)), want = Math.min(most, words.length); let best = null;
  for (const side of sides.filter((side, at) => side >= longest || at === sides.length - 1)) {
    for (let round = 0; round < TRIES; round++) { const next = weave(shuffled(words, random), { side, words: want }, random); if (!best || next.laid.length > best.laid.length || next.laid.length === best.laid.length && next.worth > best.worth) best = next; }
    if (best.laid.length === want) break;
  }
  const there = new Set(best.laid.map(({ word }) => word)); return { laid: best.laid, left: words.filter(word => !there.has(word)) };
}

/**
 * Puts words on a board: its squares, and every word with its number, its
 * squares and its clue, in the order a newspaper has.
 * @param clues the word's clues: the app's own, or those of a crossword somebody made  @param most squares to a side
 * @returns null when the words are not known, clash, or make words nobody has a clue for
 */
export function readCrossword(laid, clues = CLUES, most = 11) {
  if (!Array.isArray(laid) || laid.length < 2 || laid.length > 40) return null;
  const whole = value => Number.isInteger(value) && value >= 0 && value <= most;
  if (!laid.every(each => each && clues.has(each.word) && whole(each.row) && whole(each.col) && typeof each.down === "boolean") || new Set(laid.map(({ word }) => word)).size !== laid.length) return null;
  const rows = Math.max(...laid.map(({ word, row, down }) => row + (down ? word.length : 1))), cols = Math.max(...laid.map(({ word, col, down }) => col + (down ? 1 : word.length))); if (rows > most || cols > most) return null;
  const full = Array(rows * cols).fill(""), words = laid.map(({ word, row, col, down }) => ({ word, row, col, down, clue: clues.get(word), cells: [...word].map((_, at) => (row + (down ? at : 0)) * cols + col + (down ? 0 : at)) }));
  for (const { word, cells } of words) for (const [at, cell] of cells.entries()) { if (full[cell] && full[cell] !== word[at]) return null; full[cell] = word[at]; }
  // Every run of two letters or more is one of the words, and every word is a whole run.
  let runs = 0; for (const [step, inLine] of [[1, at => at % cols > 0], [cols, at => at >= cols]]) for (let at = 0; at < full.length; at++) if (full[at] && !(inLine(at) && full[at - step])) { let length = 1; while (at + step * length < full.length && (step !== 1 || (at + length) % cols) && full[at + step * length]) length++; if (length > 1) { runs++; if (!words.some(({ cells, down }) => cells[0] === at && cells.length === length && down === (step !== 1))) return null; } }
  if (runs !== words.length) return null;
  const starts = [...new Set(words.map(({ cells }) => cells[0]))].sort((one, two) => one - two); for (const word of words) word.number = starts.indexOf(word.cells[0]) + 1;
  words.sort((one, two) => one.down - two.down || one.number - two.number);
  return { rows, cols, full, words };
}
