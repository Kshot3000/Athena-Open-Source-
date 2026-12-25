/**
 * CROSSWORD-1: a crossword being solved, with no drawing: the letters on the
 * board, what was shown, and what is kept between visits. Today's is made from
 * the date, so it is the same on every device.
 */
import { CLUES } from "./crossword-words.mjs";
import { chances, makeCrossword, readCrossword } from "./crossword-logic.mjs";

export const CROSSWORD_KEY = "athena.crossword.v1";
export const KINDS = Object.freeze(["today", "small", "medium", "large"]);
/** Words of the last crosswords, which do not come again soon. */
const SEEN = 240;

const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
export const dayOf = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const begin = (board, day = "") => ({ ...board, day, letters: Array(board.full.length).fill(""), shown: new Set(), wrong: new Set(), counted: false });
/** What was kept, or null when it is no crossword of this app. */
function cleanGame(kept, kind) {
  const board = readCrossword(kept?.words), day = typeof kept?.day === "string" ? kept.day : ""; if (!board || kind === "today" && !/^\d{4}-\d\d-\d\d$/.test(day)) return null;
  const game = begin(board, kind === "today" ? day : ""), letters = typeof kept.letters === "string" && kept.letters.length === board.full.length ? kept.letters : "";
  for (const [at, letter] of [...letters].entries()) if (board.full[at] && /^[A-Z]$/.test(letter)) game.letters[at] = letter;
  // A letter she showed is right and stays.
  if (Array.isArray(kept.shown)) for (const at of kept.shown) if (Number.isInteger(at) && board.full[at]) { game.shown.add(at); game.letters[at] = board.full[at]; }
  game.counted = kept.counted === true; return game;
}
function load(storage) {
  let raw; try { raw = JSON.parse(storage?.getItem(CROSSWORD_KEY) ?? "null"); } catch { raw = null; }
  return {
    kind: KINDS.includes(raw?.kind) ? raw.kind : "today",
    games: Object.fromEntries(KINDS.map(kind => [kind, cleanGame(raw?.games?.[kind], kind)])),
    seen: Array.isArray(raw?.seen) ? raw.seen.filter(word => CLUES.has(word)).slice(-SEEN) : [], solved: count(raw?.solved),
  };
}

export function createCrossword({ storage, random = Math.random, now = () => new Date() }) {
  const state = load(storage);
  const save = () => {
    const games = Object.fromEntries(KINDS.filter(kind => state.games[kind]).map(kind => {
      const { day, words, letters, shown, counted } = state.games[kind];
      return [kind, { ...(day && { day }), words: words.map(({ word, row, col, down }) => ({ word, row, col, down })), letters: letters.map(letter => letter || ".").join(""), shown: [...shown], counted }];
    }));
    try { storage?.setItem(CROSSWORD_KEY, JSON.stringify({ v: 1, kind: state.kind, games, seen: state.seen, solved: state.solved })); } catch { /* full: the crossword goes on, and is not there tomorrow */ }
  };
  function fresh() {
    const { kind } = state;
    if (kind === "today") { const day = dayOf(now()); state.games.today = begin(makeCrossword("medium", chances(`athena ${day}`)), day); }
    else { const board = makeCrossword(kind, random, state.seen); state.seen = [...state.seen, ...board.words.map(({ word }) => word)].slice(-SEEN); state.games[kind] = begin(board); }
    save();
  }
  const game = () => { if (!state.games[state.kind]) fresh(); return state.games[state.kind]; };
  const done = played => played.letters.every((letter, at) => letter === played.full[at]);
  function put(played, at, letter) { played.letters[at] = letter; played.wrong.delete(at); }
  function after(played) { if (done(played) && !played.counted) { played.counted = true; state.solved++; } save(); }
  const mayWrite = (played, at) => !done(played) && !!played.full[at] && !played.shown.has(at);
  return {
    get kind() { return state.kind; },
    get game() { return game(); },
    get done() { return done(game()); },
    get full() { const { full, letters } = game(); return full.every((letter, at) => !letter || letters[at]); },
    get begun() { return game().letters.some(Boolean); },
    /** How many crosswords were solved, of all kinds. */
    get solved() { return state.solved; },
    /** Another kind; the one of an earlier day makes room for today's. */
    choose(kind) { if (KINDS.includes(kind)) state.kind = kind; if (state.kind === "today" && state.games.today?.day !== dayOf(now())) state.games.today = null; game(); save(); },
    another() { fresh(); },
    /** @returns whether the letter stands there now */
    write(at, letter) { const played = game(), big = String(letter).toUpperCase(); if (!mayWrite(played, at) || !/^[A-Z]$/.test(big)) return false; put(played, at, big); after(played); return true; },
    clear(at) { const played = game(); if (!mayWrite(played, at) || !played.letters[at]) return false; put(played, at, ""); save(); return true; },
    /** Shows the right letters of these squares. @returns how many were not there before */
    show(cells) {
      const played = game(); if (done(played)) return 0; let given = 0;
      for (const at of cells) if (played.full[at] && played.letters[at] !== played.full[at]) { put(played, at, played.full[at]); played.shown.add(at); given++; }
      if (given) after(played); return given;
    },
    /** Marks the letters that are not right. @returns how many */
    check() { const played = game(); played.wrong = new Set(played.letters.flatMap((letter, at) => letter && letter !== played.full[at] ? [at] : [])); return played.wrong.size; },
  };
}
