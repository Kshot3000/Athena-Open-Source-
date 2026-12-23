/**
 * REVIEW-1: looking back over a game, with no drawing. The chess engine reads
 * each position a few moves ahead; what is said here is only what it found.
 */
import { PIECES, newGame, parseChessRequest, reasonFor } from "./chess-source.mjs";
import { parsePuzzleRequest } from "./chess-puzzles.mjs";

/** How good a position is for one side, from -1 (lost) to 1 (won). Being a
 *  queen up or two queens up is nearly the same, so it is a curve. */
export const chanceOf = score => Math.max(-1, Math.min(1, 2 / (1 + Math.exp(-0.004 * score)) - 1));
/** The game as the look back shows it: each move, who made it, the position before and after it. */
export function readGame(game) { const list = [], step = newGame(); for (const move of game.history({ verbose: true })) { const fen = step.fen(); step.move(move.san); list.push({ san: move.san, color: move.color, from: move.from, to: move.to, promotion: move.promotion, fen, next: step.fen(), ended: step.isGameOver(), kind: null, lost: 0, after: null, better: null, missed: false }); } return list; }

const SUSPECT = 0.28, SLIP = 0.35, BIG = 0.5;
/** What a move took from the side that made it. `found` is the search of the
 *  position before it, `next` that of the position after it: with one move
 *  more to look at, the second often knows better. */
const weighed = (found, next, move) => { const played = next ? Math.min(found.played, -next.score) : found.played, same = found.from === move.from && found.to === move.to; return { after: chanceOf(played), lost: same && played === found.played ? 0 : Math.max(0, chanceOf(found.score) - chanceOf(played)), missed: !same && found.score > 990000 && played < 900000, better: { from: found.from, to: found.to } }; };
/** Reads every move. Each is searched quickly; one that looks like a slip is
 *  searched again, deeper, before it is called one. On 265 real mistakes of
 *  the puzzle collection this found 221, and called 1 of 265 best moves a slip.
 *  `search` is that of chess-worker.mjs; `tell(i)` is called when move i is
 *  known; `going()` false stops it. */
export async function readMoves(list, search, { tell = () => {}, going = () => true } = {}) {
  const quick = { level: 4, randomness: 0 }, deep = { level: 5, randomness: 0 }; let found = list.length ? await search({ fen: list[0].fen, ...quick, played: list[0] }) : null;
  for (const [i, move] of list.entries()) {
    if (!going()) return false; const after = list[i + 1], next = after ? await search({ fen: after.fen, ...quick, played: after }) : move.ended ? null : await search({ fen: move.next, ...quick, weigh: true }); let seen = weighed(found, next, move);
    if (seen.lost >= SUSPECT) { const again = await search({ fen: move.fen, ...deep, played: move }), later = move.ended ? null : await search({ fen: move.next, ...deep, weigh: true }); seen = weighed(again, later, move); }
    if (!going()) return false; Object.assign(move, seen, { kind: seen.lost >= BIG ? "big" : seen.lost >= SLIP ? "slip" : "good" }); found = next; tell(i);
  } return true;
}
/** The curve of the game, seen from `side`: one number for each move that has been read. */
export const curveOf = (list, side) => list.map(m => m.kind ? m.after * (m.color === side ? 1 : -1) : null);

const NAMED = { slip: "A slip.", big: "A big slip." };
/** What she says about one move. `you` is w, b or both. */
export function moveNote(entry, you) {
  if (!entry.kind) return "I have not read this move yet."; if (entry.kind === "good") return entry.better.from === entry.from && entry.better.to === entry.to ? "The best move I can find." : "A fine move.";
  const game = newGame(), step = newGame(); game.load(entry.fen); step.load(entry.fen); const made = step.move({ ...entry.better, promotion: "q" }), mine = you !== "both" && entry.color !== you;
  return `${entry.missed ? "There was a checkmate here." : NAMED[entry.kind]} ${made.san.startsWith("O-O") ? "Castling was better." : `Better was the ${PIECES[made.piece]} from ${made.from} to ${made.to}.`} ${you === "both" ? "" : reasonFor(game, entry.better, { mine, was: true })}`.trim();
}
/** The move that changed the game most, or null when nothing did. */
export function turningPoint(list) { let at = null, most = 0; list.forEach((m, i) => { if (m.kind && m.kind !== "good" && m.lost > most) { most = m.lost; at = i; } }); return at; }
export const tally = (list, side) => ({ slips: list.filter(m => m.color === side && m.kind === "slip").length, big: list.filter(m => m.color === side && m.kind === "big").length });
export const tallyWords = (name, { slips, big }) => slips + big === 0 ? `${name}: no slips` : `${name === "You" ? "Your" : `${name}'s`} slips: ${big} big, ${slips} small`;
/** What she says once the whole game has been read. */
export function gameWords(list) { const at = turningPoint(list); return at === null ? "I have read the whole game. Neither side made a slip I can see." : `I have read the whole game. It turned at move ${Math.floor(at / 2) + 1}, with ${list[at].san}.`; }
export const parseReviewRequest = content => /^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would) (?:you|we) |please |let'?s )*(?:look back (?:at|over|on)|review|go (?:back )?over|analy[sz]e|replay) (?:(?:my |our |the |that |this )?(?:last )?(?:chess (?:game|match)|game of chess)|(?:my|our) (?:last )?game)(?: (?:with me|together|again))?(?: please)?[?!.\s]*$/i.test(String(content ?? "").trim());
/** What an ask in the chat wants of the chess board: a puzzle, a look back
 *  over the last game, or a game; null when it is about something else. */
export function parseChessAsk(content) { const puzzle = parsePuzzleRequest(content); return puzzle ? { puzzle } : parseReviewRequest(content) ? { review: true } : parseChessRequest(content); }
