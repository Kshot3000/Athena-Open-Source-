/**
 * READ-TEXT-1: when somebody wants the words of a photo as text, and what she
 * says. Pure words, no DOM. The text or the writing must be named together
 * with a picture or a paper: "read this letter" alone may mean anything.
 */
import { RegExp } from "./kept-pattern.mjs";
const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|athena)[,.! ]+)*/i;
const WISH = /^(?:(?:can|could|would|will) (?:you|we|i) (?:please )?|(?:i|we)(?:'d like| would like| want| need| have)(?: you)? to |help me (?:to )?|let's |let me |(?:how (?:do|can|would) i|is there a way to) |please )+/i;
const END = /(?:[,\s]+(?:please|thanks|thank you|athena|for me|for us|on my (?:phone|pc|computer)))*[.?!\s]*$/i;
const MY = "(?:(?:a|an|the|my|our|this|that|these|those|some|one of my|his|her|their) )?";
const PHOTO = `${MY}(?:\\w+ )?(?:photos?|pictures?|pics?|images?|snapshots?|screenshots?|scans?)`, PAPER = `${MY}(?:\\w+ )?(?:receipts?|signs?|labels?|posters?|menus?|business cards?|whiteboards?|handouts?|flyers?|book pages?|paper letters?)`;
const TEXT = `(?:(?:all )?(?:of )?(?:the |any |some |its |my )?(?:text|words|writing|wording|letters)|what(?:'s| is) written|what it says)`;
const TAKE = "(?:copy|get|extract|pull|grab|take|lift|pick up|read|recognize|recognise|scan|save|give me|type (?:up|out)|transcribe)", FROM = "(?:from|in|on|of|out of|off|off of|inside)";
const ASKS = [
  `${TAKE} ${TEXT}(?: out)? ${FROM} (?:${PHOTO}|${PAPER})`, `(?:turn|convert|change|make) (?:${PHOTO}|${PAPER}) (?:in)?to (?:text|words)`,
  `(?:photos?|pictures?|images?|pics?|screenshots?) to text(?: converter)?`, `(?:text|photo|image|picture) (?:reader|scanner|recognition)`, `(?:do |run |use |open |start )?(?:the |an )?ocr(?: ${FROM} ${PHOTO})?`,
  `transcribe (?:${PHOTO}|${PAPER})`,
].map(words => new RegExp(`^${words}$`, "iu"));
// With a photo in the chat, "the text" is that photo's. "Read the text" stays a question to her, for she can see it.
const HERE = [new RegExp(`^(?:copy|extract|grab|pull|get|lift|transcribe|type (?:up|out)) ${TEXT}(?: out)?(?: ${FROM} (?:it|this|that|here|there))?$`, "iu"), /^(?:turn|convert) (?:it|this|that) into text$/i];
// The five other languages of the app, in their short forms.
const TONGUES = [
  /^(?:copia|copiar|extrae|extraer|saca|sacar|lee|leer) el texto (?:de|en) (?:la|mi|una|esta) (?:foto|imagen|captura)$/i,
  /^(?:copie|copier|extrais|extraire|récupère|récupérer|lis|lire) le texte (?:de|d'|sur|dans) ?(?:la|ma|une|cette) (?:photo|image|capture)$/i,
  /^(?:kopiere?|lies|hole?|extrahiere?) den text (?:aus|von|auf|in) (?:dem|meinem|einem|diesem) (?:foto|bild)$/i, /^(?:den )?text (?:aus|von) (?:dem|meinem|einem|diesem) (?:foto|bild) (?:kopieren|lesen|auslesen|holen)$/i,
  /^(?:copia|copiare|estrai|estrarre|leggi|leggere|prendi) il testo (?:dalla|della|da una|di una|dalla mia|della mia|da questa|di questa|nella) (?:foto|immagine)$/i,
  /^(?:copie|copiar|copia|extraia|extrair|leia|ler) o texto (?:da|da minha|de uma|desta|dessa|na) (?:foto|imagem)$/i,
];

/** @param photo whether a photo is attached to the chat  @returns {{read: true} | null} */
export function parseTextRequest(content, { photo = false } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 160) return null;
  const text = raw.replace(START, "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(END, ""), plain = text.replace(WISH, "");
  return [...ASKS, ...(photo ? HERE : [])].some(form => form.test(plain)) || TONGUES.some(form => form.test(text)) ? { read: true } : null;
}
/** What she says. `here` is true when the photo in the chat is opened. */
export const textAnswer = here => here ? "Here is your photo. Its text stands beside it in a moment, ready to copy." : "Here are your photos. Choose one, and its text stands beside it, ready to copy. It all happens on this device.";
