/**
 * CROSSWORD-1: when a crossword is asked for, and what she says. As with
 * sudoku, a sentence counts when it says nothing but that somebody wants one.
 * "Help me with a crossword clue" goes to her model.
 */
import { PLAIN } from "./sudoku-source.mjs";

const NAME = /cross[- ]?words?(?: puzzles?)?|crucigramas?|mots[- ]crois[ée]s|kreuzwortr(?:ä|ae)tsel|cruciverba|parol[ea] crociat[ae]|palavras?[- ]cruzadas?/giu;
const KIND_WORDS = {
  today: "today's todays daily day's hoy diario heute heutige heutiges tägliches oggi giorno hoje jour quotidiens",
  small: "small smaller little mini tiny short quick easy simple kids children pequeño corto fácil petits petit faciles kleines kleine kurzes leichtes piccolo facile pequenas pequeno fáceis curtas",
  medium: "medium normal mediano moyens mittleres mittelgroßes medio médias médio",
  large: "large larger big bigger biggest long huge full-size hard difficult tough grande largo difícil grands difficiles großes schweres langes difficile grandes difíceis",
};
const KIND = new Map(Object.entries(KIND_WORDS).flatMap(([kind, words]) => words.split(" ").map(word => [word, kind])));
const ALSO = new Set("day solve solving fill clues printed work des les unos resolver résoudre lösen löse risolvere risolviamo umas uma as fazer facciamo faire faisons hagamos hacer giocare del di du de do dia día der von für".split(" "));

/** @returns {{kind?: "today" | "small" | "medium" | "large"} | null} */
export function parseCrosswordRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 90 || /\n/.test(raw)) return null;
  const text = raw.toLowerCase().replace(/[‘’]/g, "'"), rest = text.replace(NAME, " "); if (rest === text) return null;
  // "This" and "my" crossword is one on paper: "solve this crossword" is no wish to play.
  if (/\b(?:this|my|your)\b/.test(rest) && /\bsolv/.test(rest)) return null;
  const words = rest.split(/[^\p{L}\p{N}'-]+/u).filter(Boolean); if (!words.every(word => KIND.has(word) || word.split("-").every(part => PLAIN.has(part) || ALSO.has(part)))) return null;
  const kinds = [...new Set(words.map(word => KIND.get(word)).filter(Boolean))];
  const kind = kinds.includes("today") || /\bof the day\b|\bdel día\b|\bdu jour\b|\bdo dia\b/.test(rest) ? "today" : kinds.length > 1 ? undefined : kinds[0]; return kind ? { kind } : {};
}
export const crosswordAnswer = ({ kind } = {}) => `${{ today: "Here is today's crossword.", small: "Here is a small crossword.", medium: "Here is a medium crossword.", large: "Here is a large crossword." }[kind] ?? "Here is a crossword."} If you get stuck, I can show you a letter or a word.`;
