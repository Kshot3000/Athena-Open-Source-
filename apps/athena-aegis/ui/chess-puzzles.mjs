/**
 * PUZZLE-1: chess puzzles from real games, with no drawing. They come from
 * the Lichess puzzle database, which is in the public domain (CC0), and stay
 * in ui/vendor/chess/puzzles.txt (scripts/build-chess-puzzles.py).
 */
import { PIECES, newGame } from "./chess-source.mjs";

export const PUZZLE_KEY = "athena.chess.puzzles.v1";
/** What a puzzle can teach. `look` is the first hint, `words` what she says
 *  once it is solved. */
export const IDEAS = Object.freeze({
  mateIn1: { name: "Checkmate in one", look: "Look at every check you can give.", words: "That is how a checkmate ends it: the king is attacked and has nowhere to go." },
  mateIn2: { name: "Checkmate in two", look: "Start with a move that leaves the king few squares.", words: "The first move took the king's squares away, the second one finished it." },
  mateIn3: { name: "Checkmate in three", look: "Give check, and count which squares the king has left.", words: "Every move left the king fewer squares." },
  backRankMate: { name: "Back row", look: "The king is shut in behind its own pawns.", words: "The king was shut in behind its own pawns, so one check on the last row was enough." },
  smotheredMate: { name: "Smothered king", look: "The king's own pieces take away its squares.", words: "The king was blocked by its own pieces, and a knight can jump in where nothing else can." },
  fork: { name: "Fork", look: "Find a move that attacks two things at once.", words: "That was a fork: one piece attacked two at once, and only one of them could get away." },
  pin: { name: "Pin", look: "One piece can't move without giving up the one behind it.", words: "That was a pin: a piece could not move, because something worth more stood behind it." },
  skewer: { name: "Skewer", look: "Attack something big that has to step aside.", words: "That was a skewer: the big piece had to step aside, and the one behind it was lost." },
  discoveredAttack: { name: "Uncovered attack", look: "Move one piece out of the way of another.", words: "One piece moved away and uncovered an attack by the piece behind it." },
  trappedPiece: { name: "Trapped piece", look: "One piece has no safe square left.", words: "The piece had no safe square left, so it could simply be won." },
  promotion: { name: "New queen", look: "A pawn is close to the last row.", words: "The pawn reached the last row and became a new piece." },
  deflection: { name: "Lure away", look: "One piece is guarding something important. Give it something else to do.", words: "A defender was lured away, and what it guarded was free to take." },
  hangingPiece: { name: "Free piece", look: "Something stands there with too few guards.", words: "It was not guarded well enough, so it was free to take." },
  sacrifice: { name: "Sacrifice", look: "Give something up to get more back.", words: "That was a sacrifice: something was given up, and more came back." },
});

/** One line is position|moves|rating|idea|checkmate in|number. The first move
 *  is the other side's; what is solved starts after it. */
export function readPuzzles(text) {
  return String(text ?? "").split("\n").flatMap(line => {
    const [fen, run, rating, idea, mate, id] = line.trim().split("|"); if (!id || !Object.hasOwn(IDEAS, idea)) return [];
    // e7e8qa1a8: a letter after a move is a promotion only if a whole move follows it.
    const moves = []; for (let i = 0; i < run.length;) { const long = /^[qrbn](?:$|[a-h][1-8][a-h][1-8])/.test(run.slice(i + 4)) ? 5 : 4; moves.push(run.slice(i, i + long)); i += long; }
    return [{ id, fen, moves, rating: Number(rating), idea, mate: Number(mate) }];
  });
}

const fresh = () => ({ at: 900, tried: 0, solved: 0, run: 0, done: [] });
/** How the owner has done so far; a fresh start when that can't be read. */
export function readProgress(text) {
  try { const p = JSON.parse(text), whole = n => Number.isInteger(n) && n >= 0; if (![p.at, p.tried, p.solved, p.run].every(whole) || p.at > 3200 || p.solved > p.tried || !Array.isArray(p.done)) return fresh(); return { at: p.at, tried: p.tried, solved: p.solved, run: p.run, done: p.done.filter(id => /^\w{3,8}$/.test(id)).slice(-1200) }; } catch { return fresh(); }
}
/** The usual rating sum: the owner against the puzzle. The first twenty
 *  count for more, so the level is found quickly. */
export function scored(progress, puzzle, solved) {
  const hoped = 1 / (1 + 10 ** ((puzzle.rating - progress.at) / 400)), step = progress.tried < 20 ? 64 : 28;
  return { at: Math.round(Math.max(400, Math.min(2800, progress.at + step * ((solved ? 1 : 0) - hoped)))), tried: progress.tried + 1, solved: progress.solved + (solved ? 1 : 0), run: solved ? progress.run + 1 : 0, done: [...progress.done.filter(id => id !== puzzle.id), puzzle.id].slice(-1200) };
}
/** The next one: near the owner's level, not seen lately. `by` makes it
 *  harder or easier, in rating points. */
export function pickPuzzle(book, progress, { idea = null, mate = 0, by = 0, chance = Math.random } = {}) {
  const fits = book.filter(p => (!idea || p.idea === idea) && (!mate || p.mate === mate)); if (!fits.length) return null; const unseen = fits.filter(p => !progress.done.includes(p.id)), from = unseen.length ? unseen : fits, want = progress.at + by;
  return [...from].sort((a, b) => Math.abs(a.rating - want) - Math.abs(b.rating - want) || (a.id < b.id ? -1 : 1))[Math.floor(chance() * Math.min(8, from.length))];
}

const NUMBERS = ["", "one", "two", "three", "four", "five"];
export const colourName = side => side === "w" ? "white" : "black";
/** What there is to find. It does not give the idea away. */
export const task = puzzle => puzzle.mate ? `Find checkmate in ${NUMBERS[puzzle.mate]}.` : "Find the best move.";

/** A puzzle on the board. `game` is a chess.js game after the first move. */
export function setPuzzle(puzzle) { const game = newGame(); game.load(puzzle.fen); return { puzzle, game, you: game.turn() === "w" ? "b" : "w", next: 0, slips: 0, helped: 0, over: false }; }
const split = uci => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
/** The next move of the solution, or null at the end. */
export const expected = state => state.next < state.puzzle.moves.length ? split(state.puzzle.moves[state.next]) : null;
/** Whether this is the move: the one of the solution, or any checkmate. */
export function isRight(state, move) {
  const want = expected(state); if (!want) return false; if (move.from === want.from && move.to === want.to && (move.promotion ?? "") === (want.promotion ?? "")) return true;
  const trial = newGame(); trial.load(state.game.fen()); trial.move({ from: move.from, to: move.to, promotion: move.promotion }); return trial.isCheckmate();
}
/** Hints in three steps: the idea, the piece, the move. */
export function puzzleHint(state) { const want = expected(state), type = state.game.get(want.from)?.type; return state.helped === 0 ? { text: IDEAS[state.puzzle.idea].look } : state.helped === 1 ? { text: `Look at your ${PIECES[type]} on ${want.from}.`, from: want.from } : { text: `Your ${PIECES[type]} goes from ${want.from} to ${want.to}.`, from: want.from, to: want.to }; }
export const solvedWords = state => `${state.helped || state.slips ? "" : "Well found. "}${IDEAS[state.puzzle.idea].words}`;

/** { idea, mate, by } for "give me a chess puzzle", else null. `here` is
 *  true on the chess screen, where the word chess is not needed. */
export function parsePuzzleRequest(content, here = false) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 120) return null; const text = raw.toLowerCase().replace(/[’]/g, "'").replace(/[?!.\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?/, "").replace(/^(?:(?:can|could|would|will) you |please |i want (?:to do |to try |to solve )?|i'd like (?:to do |to try |to solve )?|let'?s (?:do|try|solve) )*/, "").replace(/ please$/, "");
  const said = /^(?:(?:give|show|bring|set|get) (?:me |us |up )?|(?:do|try|solve|open|start) |quiz me with )?(?:a |an |some |another |the |one more |the next |next |my )?(?:new |few |daily )?((?:easy|easier|simple|beginner|harder|hard|tricky|difficult) )?((?:chess )?)((?:puzzles?|tactics|problems?|challenges?)|(?:mate|checkmate) in (?:one|two|three|1|2|3)(?: puzzles?| problems?)?)((?: (?:with|about|on|of) (?:a |an |the )?[a-z ]{3,24})?)((?: (?:in|for|from) chess)?)$/.exec(text); if (!said) return null;
  const [, level = "", chess, what, about, late] = said, mate = /in (one|two|three|1|2|3)/.exec(what)?.[1]; if (!here && !chess && !late && !mate) return null; if (/problem|challenge/.test(what) && !chess && !here) return null;
  const topic = about.trim().replace(/^(?:with|about|on|of) (?:a |an |the )?/, ""), idea = topic ? Object.entries(NAMES).find(([, words]) => words.test(topic))?.[0] ?? null : null; if (topic && !idea) return null;
  return { idea, mate: mate ? { one: 1, two: 2, three: 3 }[mate] ?? Number(mate) : 0, by: /eas|simple|beginner/.test(level) ? -300 : /hard|tricky|difficult/.test(level) ? 300 : 0 };
}
const NAMES = { fork: /^forks?$/, pin: /^pins?$/, skewer: /^skewers?$/, discoveredAttack: /^(?:discovered|uncovered) (?:attacks?|checks?)$/, trappedPiece: /^trapped pieces?$/, promotion: /^(?:pawn )?promotions?$|^new queens?$/, deflection: /^deflections?$/, hangingPiece: /^(?:hanging|free) pieces?$/, sacrifice: /^(?:queen )?sacrifices?$/, backRankMate: /^back r(?:ank|ow)(?: (?:mates?|checkmates?))?$/, smotheredMate: /^smothered (?:mates?|checkmates?|kings?)$/ };
