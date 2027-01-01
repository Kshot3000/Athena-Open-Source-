/**
 * SUDOKU-1: when a sudoku is asked for, and what she says. "Sudoku" is the same
 * word in all the languages of the app, so a sentence counts when it says
 * nothing but that somebody wants one: every other word in it has to be known
 * here. "How do I solve a sudoku" and "solve this sudoku" go to her model.
 */
const LEVEL_WORDS = {
  easy: "easy easier easiest simple beginner beginners beginner's kid kids child children fácil facil sencillo sencilla niños facile simple débutant enfants enfant einfaches leichtes leicht einfach kinder semplice bambini crianças iniciante",
  medium: "medium normal moderate middle intermediate medio media normal moyen moyenne mittleres mittel mittelschweres médio",
  hard: "hard harder difficult tough tricky challenging difícil dificil difficile schweres schwieriges schwer schwierig",
  expert: "expert hardest extreme evil impossible master experto experta extremo extrême sehr extrem experten esperto estremo especialista",
};
const LEVEL = new Map(Object.entries(LEVEL_WORDS).flatMap(([level, words]) => words.split(" ").map(word => [word, level])));
/** Words that say nothing but "I want one", in all the languages; the crossword reads them too. */
export const PLAIN = new Set(("hey hi ok okay so um uh well now please athena thanks thank you can could shall will would may we i i'd i'll like want wanna to do let's lets let me us have play playing start open up show give try begin bring pull go get make create "
  + "a an the another some one new next fresh my your this today's daily quick little nice good really very most game games puzzle puzzles board page of round for with together again today bit while time it's in mood feel "
  // Spanish and Portuguese, French, German, Italian.
  + "vamos quiero puedo puedes jugar juguemos juega jugamos abre abrir dame un una otro nuevo nueva a al el por favor conmigo para muy hazme ponme quero posso pode jogar joga jogue abra abrir dê um uma outro novo nova o ao comigo muito por "
  + "on veux voudrais peux joue jouer jouons ouvre donne moi autre nouveau plus stait s'il plaît te vous plait avec très pour je tu grille fais au aux à la le les "
  + "ich möchte will kann kannst du wir spiel spiele spielen lass uns öffne gib mir ein eine einen das neues noch bitte mit für rätsel mach zeig ganz "
  + "voglio vorrei posso puoi gioca giocare giochiamo apri dammi un altro nuovo nuova il favore per con molto").split(" "));

/** @returns {{level?: "easy" | "medium" | "hard" | "expert"} | null} */
export function parseSudokuRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 90 || /\n/.test(raw)) return null;
  const words = raw.toLowerCase().replace(/[‘’]/g, "'").replace(/\bsolve (?=(?:a|this|the|another|today's) su ?do ?ku (?:with me|together)\b)/, "play ").replace(/su ?do ?ku/g, "sudoku").split(/[^\p{L}\p{N}'-]+/u).filter(Boolean);
  if (!words.some(word => /^sudokus?$/.test(word)) || !words.every(word => /^sudokus?$/.test(word) || PLAIN.has(word) || LEVEL.has(word))) return null;
  const levels = words.map(word => LEVEL.get(word)).filter(Boolean); if (new Set(levels).size > 1 && !levels.includes("expert")) return null;
  // "A very hard one" and "sehr schweres" are the last level; "very easy" is still easy.
  const level = levels.includes("expert") && levels.some(each => each === "easy" || each === "medium") ? levels.find(each => each !== "expert")
    : levels.includes("hard") && /\b(?:very|really|most|muy|muito|très|ganz|molto)\b/iu.test(raw) ? "expert" : levels.includes("expert") ? "expert" : levels[0];
  return level ? { level } : {};
}
export const sudokuAnswer = ({ level } = {}) => `${{ easy: "Here is an easy sudoku.", medium: "Here is a medium sudoku.", hard: "Here is a hard sudoku.", expert: "Here is an expert sudoku." }[level] ?? "Here is a sudoku."} It never needs a guess, and if you get stuck, my hints tell you why.`;
