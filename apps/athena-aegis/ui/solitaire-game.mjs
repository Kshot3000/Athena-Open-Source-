/**
 * SOLITAIRE-1: a game of solitaire with no drawing: the cards on the table,
 * taking back, hints that lie on a way to win, and what is kept between visits.
 * A game is kept as its deal and its moves, so what is read back is always a
 * game that could have been played.
 */
import { DEALS } from "./solitaire-deals.mjs";
import { HOME, PACK, PILES, SUITS, allowed, deal, isWon, moved, playsItself, rankOf, searching, suitOf, topOf, turned } from "./solitaire-logic.mjs";

export const SOLITAIRE_KEY = "athena.solitaire.v1", TURNS = Object.freeze([1, 3]);
const LONGEST = 20000, TWISTS = 8;

/** Which suit is drawn for a suit of the deal: each colour may swap its two, and the colours each other. */
export function faceOf(card, twist) {
  let suit = suitOf(card); const red = suit % 2; if (twist & (red ? 2 : 1)) suit = (suit + 2) % SUITS; if (twist & 4) suit ^= 1;
  return { suit, rank: rankOf(card), red: suit % 2 === 1 };
}
/** "." is a turn of the pack; three signs are from, to and how many. */
const written = move => move === "turn" ? "." : `${move.from.toString(16)}${move.to.toString(16)}${(move.count ?? 1).toString(16)}`;
const same = (one, other) => written(one) === written(other);
function read(text) {
  const moves = []; if (typeof text !== "string" || text.length > LONGEST) return moves;
  for (const [sign] of text.matchAll(/\.|[0-9a-f]{3}|./gs)) { if (sign.length !== 3 && sign !== ".") break; const [from, to, count] = [...sign].map(each => parseInt(each, 16)); moves.push(sign === "." ? "turn" : { from, to, count }); }
  return moves;
}
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
const step = (table, move, turn) => move === "turn" ? table.deck.length ? turned(table, turn) : null : allowed(table, move) ? moved(table, move) : null;

function begin(number, twist, turn, moves = []) {
  const game = { deal: number, twist, tables: [deal(number)], moves: [], hints: 0, counted: false };
  for (const move of moves) { const next = step(game.tables.at(-1), move, turn); if (!next) break; game.tables.push(next); game.moves.push(move); }
  return game;
}
function cleanGame(kept, turn) {
  if (!Number.isSafeInteger(kept?.deal) || kept.deal < 1 || kept.deal > 2 ** 31) return null;
  return Object.assign(begin(kept.deal, count(kept.twist) % TWISTS, turn, read(kept.moves)), { hints: count(kept.hints), counted: kept.counted === true });
}
function load(storage) {
  let raw; try { raw = JSON.parse(storage?.getItem(SOLITAIRE_KEY) ?? "null"); } catch { raw = null; }
  return { turn: TURNS.includes(raw?.turn) ? raw.turn : 1, games: Object.fromEntries(TURNS.map(turn => [turn, cleanGame(raw?.games?.[turn], turn)])), won: Object.fromEntries(TURNS.map(turn => [turn, count(raw?.won?.[turn])])) };
}

/** @param pause lets the page draw while a hint is looked for */
export function createSolitaire({ storage, random = Math.random, pause = () => new Promise(done => setTimeout(done)) }) {
  const state = load(storage); let way = null, asked = 0;
  const save = () => {
    const games = Object.fromEntries(TURNS.filter(turn => state.games[turn]).map(turn => { const { deal, twist, moves, hints, counted } = state.games[turn]; return [turn, { deal, twist, moves: moves.map(written).join(""), hints, counted }]; }));
    try { storage?.setItem(SOLITAIRE_KEY, JSON.stringify({ v: 1, turn: state.turn, games, won: state.won })); } catch { /* full: the game goes on, and is not there tomorrow */ }
  };
  const changed = () => { asked++; };
  const fresh = () => { const last = state.games[state.turn]?.deal; let number; do number = DEALS[Math.floor(random() * DEALS.length)]; while (number === last); state.games[state.turn] = begin(number, Math.floor(random() * TWISTS), state.turn); way = null; changed(); save(); };
  const game = () => { if (!state.games[state.turn]) fresh(); return state.games[state.turn]; };
  const table = () => game().tables.at(-1);
  function play(move) {
    const played = game(), next = isWon(table()) ? null : step(table(), move, state.turn); if (!next) return false;
    // A hint goes on along its own way, so two hints never lead round in a circle.
    way = way?.length && same(way[0], move) ? way.slice(1) : null;
    played.moves.push(move); played.tables.push(next); if (isWon(next) && !played.counted) { played.counted = true; state.won[state.turn]++; } changed(); save(); return true;
  }
  /** Looks for a way from a table; undefined when something was played meanwhile. */
  async function look(from, turn, still) { const search = searching(from, turn); for (;;) { const { done, value } = search.next(); if (done) return value; await pause(); if (!still()) return undefined; } }
  return {
    get turn() { return state.turn; }, get table() { return table(); }, get twist() { return game().twist; },
    get done() { return isWon(table()); }, get moves() { return game().moves.length; }, get hints() { return game().hints; },
    get playsItself() { return playsItself(table(), state.turn); },
    /** How many games were won, turning one card or three. */
    get won() { return TURNS.reduce((sum, turn) => sum + state.won[turn], 0); },
    choose(turn) { if (TURNS.includes(turn) && turn !== state.turn) { state.turn = turn; way = null; changed(); save(); } },
    another() { fresh(); }, play,
    undo(times = 1) { const played = game(); if (isWon(table()) || !played.moves.length || times < 1) return false; const left = Math.max(0, played.moves.length - times); played.moves.length = left; played.tables.length = left + 1; way = null; changed(); save(); return true; },
    /** The next card of a game that plays itself; turns the pack when none fits yet. */
    finish() {
      if (!playsItself(table(), state.turn)) return false; const { piles, homes, deck, at } = table(), home = card => homes[suitOf(card)] === rankOf(card);
      const from = piles.findIndex(pile => pile.up.length && home(topOf(pile))); if (from >= 0) return play({ from, to: HOME + suitOf(topOf(piles[from])), count: 1 });
      if (at && home(deck[at - 1])) return play({ from: PACK, to: HOME + suitOf(deck[at - 1]), count: 1 }); return play("turn");
    },
    /**
     * The next move of a way that wins, or how far to go back to where there is one.
     * @returns {Promise<{move, opens: boolean} | {back: number} | null>} null: the game went on meanwhile
     */
    async hint() {
      const played = game(), { turn } = state, mine = ++asked, still = () => mine === asked; if (isWon(table())) return null;
      if (!way?.length) { const found = await look(table(), turn, still); if (found === undefined || !still()) return null; way = found; }
      if (way) { played.hints++; save(); const [move] = way, pile = move.from < PILES ? table().piles[move.from] : null; return { move, opens: !!pile?.down.length && move.count === pile.up.length }; }
      // Whatever can still be won here could be won before, so half of what is left is enough to look at.
      let good = 0, bad = played.moves.length;
      while (bad - good > 1) { const middle = good + bad >> 1, found = await look(played.tables[middle], turn, still); if (found === undefined || !still()) return null; if (found) good = middle; else bad = middle; }
      return { back: played.moves.length - good };
    },
  };
}
