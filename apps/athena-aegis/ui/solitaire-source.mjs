/**
 * SOLITAIRE-1: when a game of solitaire is asked for, and what she says. A
 * sentence counts when every word in it is known here, so "how do I play
 * solitaire" and "solitaire diamond ring" go to her model.
 */
const NAME = /^(?:solitaires?|solitär|solitar|solitario|solitario's|paciência|paciencia|klondike)$/;
// "Patience" and "cards" are ordinary words too: somebody has to want to play them.
const LOOSE = /^(?:patience|patiencen?|cards?|cartas|cartes|karten|carte|kartenspiel)$/;
const PLAYING = /^(?:play|playing|deal|game|games|jugar|juguemos|juega|jugamos|jouer|joue|jouons|partie|spiel|spiele|spielen|legen|leg|gioca|giocare|giochiamo|jogar|joga|jogue|partida|partita)$/;
const PLAIN = new Set(("hey hi ok okay so um uh well now please athena thanks thank you can could shall will would may we i i'd i'll like want wanna to do let's lets let me us have play playing start open up show give try begin bring pull go get deal dealt set "
  + "a an the another some one new next fresh my your classic good quick little nice game games round hand table page of for with together again today bit while it's time in mood feel by myself alone windows old regular normal real "
  + "vamos quiero puedo puedes jugar juguemos juega jugamos abre abrir dame un una otro otra nuevo nueva a al el las por favor conmigo para partida de quero posso pode jogar joga jogue abra dê um uma outro novo nova o ao as comigo "
  + "on veux voudrais peux joue jouer jouons ouvre donne moi autre nouveau s'il plaît te vous plait avec pour je tu fais au aux la le les partie du "
  + "ich möchte will kann kannst du wir spiel spiele spielen lass uns öffne gib mir ein eine einen das noch bitte mit legen leg "
  + "voglio vorrei posso puoi gioca giocare giochiamo apri dammi un altro altra nuovo il favore per con partita").split(" "));
const DRAW = /\b(?:draw|turn(?:ing)?|deal|flip)(?:ing)? (one|1|three|3)\b(?: cards?)?(?: at (?:a time|once))?|\b(one|1|three|3)[- ](?:cards?|card draw|draw|turn)\b(?: at a time)?/;

/** @returns {{turn?: 1 | 3} | null} */
export function parseSolitaireRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 90 || /\n/.test(raw)) return null;
  const text = raw.toLowerCase().replace(/[‘’]/g, "'"), draw = DRAW.exec(text), said = draw?.[1] ?? draw?.[2];
  const words = text.replace(DRAW, " ").split(/[^\p{L}\p{N}'-]+/u).filter(Boolean), named = words.some(word => NAME.test(word));
  if (!named && !(words.some(word => LOOSE.test(word)) && words.some(word => PLAYING.test(word)))) return null;
  if (!words.every(word => NAME.test(word) || LOOSE.test(word) || PLAYING.test(word) || PLAIN.has(word))) return null;
  // "Do you like playing cards" and "thank you for the cards" want no table.
  if (!named && /^(?:do|will|would|can|could) (?:you|i|we) (?:like|have)|\bthank/.test(text)) return null;
  return said ? { turn: /^(?:three|3)$/.test(said) ? 3 : 1 } : {};
}
export const solitaireAnswer = ({ turn } = {}) => `${turn === 3 ? "Here is solitaire, turning three cards at a time." : turn === 1 ? "Here is solitaire, turning one card at a time." : "Here is a game of solitaire."} Every game I deal can be won, and if you get stuck, Hint shows you a way on.`;
