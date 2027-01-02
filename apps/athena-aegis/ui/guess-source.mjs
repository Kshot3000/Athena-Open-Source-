/**
 * GUESS-WORD-1: when a word game is asked for, and what she says. Whole
 * sentences only, so "a word game for the party" still goes to her model.
 */
import { RegExp } from "./kept-pattern.mjs";
const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|athena)[,.! ]+)*/i;
const END = /(?:[,\s]+(?:please|thanks|thank you|athena|with me|with you|together|now|again|for me|today|a bit|for a bit|for a while))*[.?!\s]*$/i;
const WISH = "(?:(?:can|could|shall|will|would) (?:you|we|i) (?:please )?|(?:do you want|want|wanna|would you like|(?:i|we)(?:'d like| would like| want| wanna| feel like))(?: to)? |let's |lets |let me |let us )?";
const DO = "(?:(?:play|playing|start|open|open up|show me|give me|try|do|begin|have|go to|pull up)(?: me)? )?";
const ONE = "(?:(?:a|an|the|another|some|your|my|one|today's|todays|new|quick|little|fun|daily|game of|round of|games of) )*";
const LETTERS = "(?:(four|five|six|[4-6])[- ]letters? )?";
const NAME = "(?:word[- ]?(?:guess(?:ing)? )?(?:games?|puzzles?)|word guess(?:ing)?|guess(?:ing)?[- ](?:the |a |my |your )?(?:(?:secret|hidden) )?word(?: game)?|(?:game|puzzle) (?:with|of|about) words|wordle|word of the day (?:game|puzzle))";
const ASKED = new RegExp(`^${WISH}${DO}${ONE}${LETTERS}${NAME}$`, "i");
const HANGMAN = new RegExp(`^${WISH}${DO}${ONE}hang ?man(?: game)?$`, "i");
/** "Give me a word to guess", "think of a word and I'll guess it", "let me guess a 6 letter word". */
const GUESSED = new RegExp(`^${WISH}(?:(?:give me|think of|pick|choose|hide|guess) )${ONE}${LETTERS}word(?: (?:to guess|for me to guess|(?:and |so )?(?:i'll|i will|let me|i can|i) (?:try to )?guess(?: it)?))$`, "i");
// The five other languages of the app. A "jeu de mots" is a pun and goes to her model.
const TONGUES = [
  /^(?:(?:vamos a |quiero |puedo )?(?:jugar|juguemos|juega|abre)(?: conmigo)?(?: a| al| un)? )?(?:adivinar?|adivina) la palabra$|^(?:vamos a |quiero )?jugar a un juego de palabras$/i,
  /^(?:(?:on |je veux |jouons |joue )?(?:joue(?:r|ons)?)?(?: ?avec moi)? ?(?:à|au)? ?)?devine(?:r)? le mot$/i,
  /^(?:(?:lass uns |ich möchte |ich will |spiel(?:e|en wir)? )?(?:ein |das )?)?(?:wort raten|wörterraten|errate das wort)(?: spielen)?$/i,
  /^(?:(?:giochiamo|gioca|voglio giocare|giocare)(?: con me)?(?: a| al)? )?indovina(?:re)? la parola$/i,
  /^(?:(?:vamos |quero )?(?:jogar|joga|brincar)(?: comigo)?(?: de| a| um)? )?adivinh(?:e|ar|a) a palavra$/i,
];
const COUNT = { four: "4", five: "5", six: "6" };

/** @returns {{kind?: "day" | "4" | "5" | "6", hangman?: true} | null} */
export function parseGuessRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 90 || /\n/.test(raw)) return null;
  const text = raw.replace(/[‘’]/g, "'").replace(START, "").replace(END, "").replace(/["“”]/g, "").replace(/\s+/g, " ");
  if (HANGMAN.test(text)) return { hangman: true };
  const hit = ASKED.exec(text) ?? GUESSED.exec(text); if (!hit) return TONGUES.some(tongue => tongue.test(text)) ? {} : null;
  if (hit[1]) return { kind: COUNT[hit[1].toLowerCase()] ?? hit[1] };
  return /\b(?:today'?s|daily|of the day)\b/i.test(raw) ? { kind: "day" } : {};
}
export const guessAnswer = ({ hangman } = {}) => `${hangman ? "I don't have hangman, but I have a game like it. " : ""}I have a word in mind. You have six tries, and each one shows which letters are right.`;
