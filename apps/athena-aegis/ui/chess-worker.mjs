/** CHESS-1: finds Athena's moves off the main thread, so the board stays
 * smooth. js-chess-engine (MIT) does the search. */
import { ai } from "./vendor/chess/engine.min.js";

/** Best move for the side to play. score is in hundredths of a pawn. */
export function search({ fen, level, randomness }) {
  const { move, bestScore } = ai(fen, { level, randomness, play: false }), [[from, to]] = Object.entries(move); return { from: from.toLowerCase(), to: to.toLowerCase(), promotion: "q", score: bestScore };
}
if (typeof WorkerGlobalScope !== "undefined" && globalThis instanceof WorkerGlobalScope) addEventListener("message", ({ data }) => { try { postMessage({ id: data.id, move: search(data) }); } catch (error) { postMessage({ id: data.id, error: String(error?.message ?? error) }); } });
