/** CHESS-1: finds Athena's moves off the main thread, so the board stays
 * smooth, and reads positions for the look back. js-chess-engine (MIT) does
 * the search. */
import { ai } from "./vendor/chess/engine.min.js";

/** Best move for the side to play. With `weigh` also its score, in hundredths
 *  of a pawn, and with `played`, a move such as { from: "e2", to: "e4" }, what
 *  that one was worth; every move is looked at then. */
export function search({ fen, level, randomness, weigh = false, played = null }) {
  const { move, bestScore, analysis = [] } = ai(fen, { level, randomness, play: false, analysis: weigh || Boolean(played) }), [[from, to]] = Object.entries(move), best = { from: from.toLowerCase(), to: to.toLowerCase(), promotion: "q" };
  if (weigh || played) best.score = bestScore; if (played) best.played = analysis.find(a => a.move[played.from.toUpperCase()] === played.to.toUpperCase())?.score ?? bestScore; return best;
}
if (typeof WorkerGlobalScope !== "undefined" && globalThis instanceof WorkerGlobalScope) addEventListener("message", ({ data }) => { try { postMessage({ id: data.id, move: search(data) }); } catch (error) { postMessage({ id: data.id, error: String(error?.message ?? error) }); } });
