/**
 * SUDOKU-1: a game of sudoku with no drawing: what stands on the board, the
 * small notes, taking back, and what is kept between visits.
 */
import { inSteps } from "./pieces.mjs";
import { LEVELS, PEERS, clashes, makePuzzle, makingPuzzle, nextStep, solve } from "./sudoku-logic.mjs";

export const SUDOKU_KEY = "athena.sudoku.v1";
const UNDO = 200;

const board = text => typeof text === "string" && /^[0-9]{81}$/.test(text) ? [...text].map(Number) : null;
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
/** What was kept, or null when it is no puzzle this app could have made. */
function cleanGame(kept) {
  const start = board(kept?.start), values = board(kept?.values), full = start && solve(start);
  if (!full || !values || start.some((number, at) => number && number !== values[at])) return null;
  const notes = Array.isArray(kept.notes) && kept.notes.length === 81 ? kept.notes.map((mask, at) => Number.isInteger(mask) && mask > 0 && mask < 512 && !values[at] ? mask : 0) : Array(81).fill(0);
  return { start, full, values, notes, hints: count(kept.hints), counted: kept.counted === true, back: [] };
}
function load(storage) {
  let raw; try { raw = JSON.parse(storage?.getItem(SUDOKU_KEY) ?? "null"); } catch { raw = null; }
  return {
    level: LEVELS.includes(raw?.level) ? raw.level : "easy",
    games: Object.fromEntries(LEVELS.map(level => [level, cleanGame(raw?.games?.[level])])),
    solved: Object.fromEntries(LEVELS.map(level => [level, count(raw?.solved?.[level])])),
  };
}

export function createSudoku({ storage, random = Math.random }) {
  const state = load(storage);
  const save = () => {
    const games = Object.fromEntries(LEVELS.filter(level => state.games[level]).map(level => { const { start, values, notes, hints, counted } = state.games[level]; return [level, { start: start.join(""), values: values.join(""), notes, hints, counted }]; }));
    try { storage?.setItem(SUDOKU_KEY, JSON.stringify({ v: 1, level: state.level, games, solved: state.solved })); } catch { /* full: the game goes on, and is not there tomorrow */ }
  };
  // AHEAD-1: a hard one takes a slow phone a second, so the next of each level is made while nobody waits for it.
  const ahead = {};
  const fresh = () => { const { start, full } = ahead[state.level] ?? makePuzzle(state.level, random); delete ahead[state.level]; state.games[state.level] = { start, full, values: [...start], notes: Array(81).fill(0), hints: 0, counted: false, back: [] }; save(); };
  const game = () => { if (!state.games[state.level]) fresh(); return state.games[state.level]; };
  const done = played => played.values.every((value, at) => value === played.full[at]);
  /** Remember how it was, change it, keep it. */
  function change(played, how) {
    played.back.push({ values: [...played.values], notes: [...played.notes] }); if (played.back.length > UNDO) played.back.shift();
    how(); if (done(played) && !played.counted) { played.counted = true; state.solved[state.level]++; } save();
  }
  function put(played, at, number) {
    played.values[at] = number; played.notes[at] = 0;
    if (number) for (const peer of PEERS[at]) played.notes[peer] &= ~(1 << number - 1);
  }
  return {
    get level() { return state.level; },
    get game() { return game(); },
    get done() { return done(game()); },
    get full() { return !game().values.includes(0); },
    /** Something of the player's own stands on it. */
    get begun() { const { start, values, notes } = game(); return values.some((value, at) => value !== start[at]) || notes.some(Boolean); },
    get clashes() { return clashes(game().values); },
    /** How many puzzles were solved, on all levels. */
    get solved() { return LEVELS.reduce((sum, level) => sum + state.solved[level], 0); },
    choose(level) { if (LEVELS.includes(level)) { state.level = level; save(); } },
    another() { fresh(); },
    /** Makes the next puzzle of every level, in pieces, for as long as `goOn` says. */
    async prepare(goOn) { for (const level of ["hard", "medium", "easy"]) if (!ahead[level]) { const made = await inSteps(makingPuzzle(level, random), goOn); if (!made) return; ahead[level] ??= made; } },
    /** A number in a square, or as a small note; the same one again takes it out. @returns whether anything changed */
    write(at, number, note = false) {
      const played = game(); if (done(played) || !(at >= 0 && at < 81) || played.start[at] || !(number >= 1 && number <= 9)) return false;
      if (note) { if (played.values[at]) return false; change(played, () => { played.notes[at] ^= 1 << number - 1; }); }
      else change(played, () => put(played, at, played.values[at] === number ? 0 : number));
      return true;
    },
    clear(at) {
      const played = game(); if (done(played) || !(at >= 0 && at < 81) || played.start[at] || !played.values[at] && !played.notes[at]) return false;
      change(played, () => { played.values[at] = 0; played.notes[at] = 0; }); return true;
    },
    undo() { const played = game(), last = done(played) ? null : played.back.pop(); if (!last) return false; Object.assign(played, last); save(); return true; },
    /**
     * What to do next: a number that does not belong, or the next certain one and why.
     * @returns {{kind: "wrong", at, number} | {kind, at, number, house?, first} | null}
     */
    hint() {
      const played = game(); if (done(played)) return null;
      const wrong = played.values.findIndex((value, at) => value && value !== played.full[at]); if (wrong >= 0) return { kind: "wrong", at: wrong, number: played.values[wrong], first: [] };
      const at = played.values.indexOf(0); return nextStep(played.values) ?? { kind: "last", at, number: played.full[at], first: [] };
    },
    /** How many numbers of the player's own are not right. */
    get wrong() { const { values, full } = game(); return values.filter((value, at) => value && value !== full[at]).length; },
    /** GAMES-REAL-1: "clear it all": the puzzle as it was given. Undo brings the numbers back. */
    restart() { const played = game(); if (done(played)) return false; change(played, () => { played.values = [...played.start]; played.notes = Array(81).fill(0); }); return true; },
    /** "Solve it for me": it is filled in, and not counted as solved by the player. @returns how many she filled in */
    reveal() { const played = game(); if (done(played)) return 0; const given = played.values.filter((value, at) => value !== played.full[at]).length; played.counted = true; change(played, () => { played.hints += given; played.values = [...played.full]; played.notes = Array(81).fill(0); }); return given; },
    /** Do what the hint said: the number goes in, or the wrong one goes out. */
    follow(hint) { const played = game(); if (done(played)) return; change(played, () => { played.hints++; put(played, hint.at, hint.kind === "wrong" ? 0 : hint.number); }); },
  };
}
