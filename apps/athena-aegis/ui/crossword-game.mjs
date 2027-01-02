/**
 * CROSSWORD-1: a crossword being solved, with no drawing: the letters on the
 * board, what was shown, and what is kept between visits. Today's is made from
 * the date, so it is the same on every device.
 */
import { CLUES } from "./crossword-words.mjs";
import { chances, makeCrossword, readCrossword, weaveOwn } from "./crossword-logic.mjs";
import { LONGEST, MOST, lettersOf } from "./crossword-source.mjs";

export const CROSSWORD_KEY = "athena.crossword.v1";
export const KINDS = Object.freeze(["today", "small", "medium", "large"]);
/** CROSS-OWN-1: the one from somebody's own words or about a subject. It is there only once it was made. */
export const OWN = "own";
/** Words of the last crosswords, which do not come again soon. */
const SEEN = 240;

const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
export const dayOf = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const begin = (board, day = "") => ({ ...board, day, letters: Array(board.full.length).fill(""), shown: new Set(), wrong: new Set(), counted: false });
/** "Ice cream" is one word on the board, and its clue says so: (3, 5). */
const hinted = ({ said, clue }) => { const parts = said.split(/[\s-]+/).map(part => lettersOf(part).length).filter(Boolean); return parts.length > 1 ? `${clue} (${parts.join(", ")})` : clue; };
const cluesOf = pool => new Map(pool.map(each => [each.word, hinted(each)]));
/** The words somebody brought, as they were written, with their clues. */
function cleanPool(kept) {
  const pool = [], text = (value, most) => typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, most) : "";
  for (const each of Array.isArray(kept) ? kept : []) { const word = each?.word, said = text(each?.said, 40), clue = text(each?.clue, 140); if (typeof word === "string" && /^[A-Z]{2,}$/.test(word) && word.length <= LONGEST && said && clue && !pool.some(other => other.word === word)) pool.push({ word, said, clue }); }
  return pool.slice(0, MOST);
}
/** What was kept, or null when it is no crossword of this app. */
function cleanGame(kept, kind) {
  const pool = kind === OWN ? cleanPool(kept?.pool) : null, board = pool ? readCrossword(kept?.words, cluesOf(pool), LONGEST) : readCrossword(kept?.words), day = typeof kept?.day === "string" ? kept.day : ""; if (!board || kind === "today" && !/^\d{4}-\d\d-\d\d$/.test(day)) return null;
  const game = begin(board, kind === "today" ? day : ""), letters = typeof kept.letters === "string" && kept.letters.length === board.full.length ? kept.letters : "";
  for (const [at, letter] of [...letters].entries()) if (board.full[at] && /^[A-Z]$/.test(letter)) game.letters[at] = letter;
  // A letter she showed is right and stays.
  if (Array.isArray(kept.shown)) for (const at of kept.shown) if (Number.isInteger(at) && board.full[at]) { game.shown.add(at); game.letters[at] = board.full[at]; }
  if (pool) Object.assign(game, { pool, about: typeof kept.about === "string" ? kept.about.slice(0, 80) : "" });
  game.counted = kept.counted === true; return game;
}
function load(storage) {
  let raw; try { raw = JSON.parse(storage?.getItem(CROSSWORD_KEY) ?? "null"); } catch { raw = null; }
  const games = Object.fromEntries([...KINDS, OWN].map(kind => [kind, cleanGame(raw?.games?.[kind], kind)]));
  return {
    kind: KINDS.includes(raw?.kind) || raw?.kind === OWN && games.own ? raw.kind : "today", games,
    seen: Array.isArray(raw?.seen) ? raw.seen.filter(word => CLUES.has(word)).slice(-SEEN) : [], solved: count(raw?.solved),
  };
}

export function createCrossword({ storage, random = Math.random, now = () => new Date() }) {
  const state = load(storage); let before = null;
  const save = () => {
    const games = Object.fromEntries([...KINDS, OWN].filter(kind => state.games[kind]).map(kind => {
      const { day, words, letters, shown, counted, pool, about } = state.games[kind];
      return [kind, { ...(day && { day }), ...(pool && { pool, about }), words: words.map(({ word, row, col, down }) => ({ word, row, col, down })), letters: letters.map(letter => letter || ".").join(""), shown: [...shown], counted }];
    }));
    try { storage?.setItem(CROSSWORD_KEY, JSON.stringify({ v: 1, kind: state.kind, games, seen: state.seen, solved: state.solved })); } catch { /* full: the crossword goes on, and is not there tomorrow */ }
  };
  /** A crossword of these words. @returns the words that found no place, or null when too few cross each other */
  function lay(list, about, most = MOST) {
    const pool = cleanPool(list); if (pool.length < 2) return null;
    // CROSS-LIVE-1: laid as it lay beside the list while it was written (crossword-trial.mjs).
    const names = pool.map(({ word }) => word), { laid, left } = weaveOwn(names, chances(names.join()), { most }), board = readCrossword(laid, cluesOf(pool), LONGEST); if (!board) return null;
    state.games.own = { ...begin(board), pool, about }; return pool.filter(({ word }) => left.includes(word)).map(({ said }) => said);
  }
  function fresh() {
    const { kind } = state;
    if (kind === "today") { const day = dayOf(now()); state.games.today = begin(makeCrossword("medium", chances(`athena ${day}`)), day); }
    else if (kind === OWN) { const { pool, about } = state.games.own; lay(pool, about); }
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
    choose(kind) { if (KINDS.includes(kind) || kind === OWN && state.games.own) state.kind = kind; if (state.kind === "today" && state.games.today?.day !== dayOf(now())) state.games.today = null; game(); save(); },
    another() { fresh(); },
    /** The one somebody made: {about, pool}, or null. */
    get own() { const { own } = state.games; return own && { about: own.about, pool: own.pool }; },
    /**
     * CROSS-OWN-1: a crossword of these words, and it is the one being solved then.
     * @param list {word, said, clue}[]  @param most how many of them at most
     * @returns the words that found no place, or null when nothing came of it; then the one before stays
     */
    make(list, { about = "", most } = {}) { const was = state.games.own, left = lay(list, about, most); if (!left) return null; before = was ?? before; state.kind = OWN; save(); return left; },
    /** UNDO-1: the one that stood there before, with its letters. @returns whether there was one */
    back() { if (!before) return false; [state.games.own, before] = [before, state.games.own]; state.kind = OWN; save(); return true; },
    /** @returns whether the letter stands there now */
    write(at, letter) { const played = game(), big = String(letter).toUpperCase(); if (!mayWrite(played, at) || !/^[A-Z]$/.test(big)) return false; put(played, at, big); after(played); return true; },
    clear(at) { const played = game(); if (!mayWrite(played, at) || !played.letters[at]) return false; put(played, at, ""); save(); return true; },
    /** Shows the right letters of these squares. @returns how many were not there before */
    show(cells) {
      const played = game(); if (done(played)) return 0; let given = 0;
      for (const at of cells) if (played.full[at] && played.letters[at] !== played.full[at]) { put(played, at, played.full[at]); played.shown.add(at); given++; }
      if (given) after(played); return given;
    },
    /** GAMES-REAL-1: "clear it": every letter that was typed goes out; the ones she showed stay. */
    empty() { const played = game(); if (done(played)) return false; played.letters = played.letters.map((letter, at) => played.shown.has(at) ? letter : ""); played.wrong.clear(); save(); return true; },
    /** "Solve it for me": all of it is shown, and it does not count as solved by the player. */
    reveal() { const played = game(); played.counted = true; return this.show(played.full.flatMap((letter, at) => letter ? [at] : [])); },
    /** Marks the letters that are not right. @returns how many */
    check() { const played = game(); played.wrong = new Set(played.letters.flatMap((letter, at) => letter && letter !== played.full[at] ? [at] : [])); return played.wrong.size; },
  };
}
