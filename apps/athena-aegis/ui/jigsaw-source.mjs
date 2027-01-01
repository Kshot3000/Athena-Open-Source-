/**
 * JIGSAW-1: when a jigsaw is asked for, and what she says. Whole sentences
 * only, every word known here: "which blade fits my jigsaw" is about a saw, and
 * "help me with this puzzle" is about something else.
 */
import { COUNTS } from "./jigsaw-logic.mjs";

const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|and|athena)[,.! ]+)*/i;
const END = /(?:[,\s]+(?:please|thanks|thank you|athena|for me|for us|with me|together|today|tonight|now|again))*[.?!\s]*$/i;
const WISH = /^(?:(?:can|could|would|will|shall|may) (?:you|we|i) (?:please )?(?:help me )?|(?:i|we)(?:'d like| would like| want| wanna| need|'d love)(?: you)?(?: to)? |help me (?:to )?|let's |let us |let me |i feel like |please )+/i;
const DO = "(?:play|playing|do|doing|start|open|make|making|create|build|get|have|give|show|solve|put together|cut|try|begin|bring up|pull up)(?: (?:me|us))?";
const KIND = "(?:(?:new|nice|good|fun|quick|little|small|short|easy|simple|big|large|hard|difficult|challenging|tricky|online|digital|picture|photo|custom|personal|beautiful|pretty) )*";
const NUMBER = "(?:(?<count>\\d{1,5})[- ]?(?:pieces?|pcs?|pc)[- ])?", ONE = "(?:(?:a|an|the|another|one more|some|your|my) )?", NAME = "(?:jig ?-?saws?(?: puzzles?)?(?: games?)?|picture puzzles?|photo puzzles?)";
const PHOTO = "(?:(?:a|an|the|my|our|this|that|one of my|some of my|her|his|their|your) )?(?:(?:own|family|wedding|holiday|vacation|baby|favou?rite) )?(?:photos?|pictures?|pics?|images?|selfies?)(?: (?:of|with|from) (?:my|our|the|me|us|him|her) ?[\\p{L}' -]{0,30})?";
const WITH = "(?: (?:with|of|in|at) (?<count2>\\d{1,5}) (?:pieces?|pcs?))?";
const ASKS = [
  `(?:${DO} )?${ONE}${KIND}${NUMBER}${KIND}${NAME}${WITH}`,
  `(?:${DO} )?${ONE}${KIND}${NUMBER}${KIND}(?:${NAME}|puzzles?) (?<own>(?:from|of|with|out of|using) ${PHOTO})${WITH}`,
  `(?<own>(?:turn|make|cut|change|transform) ${PHOTO} (?:in)?to )${ONE}${KIND}${NUMBER}${KIND}(?:${NAME}|puzzles?)${WITH}`,
  `(?:${DO} )?${ONE}${KIND}${NAME} (?:of|with|about|showing) ${ONE}(?<of>[\\p{L}' -]{2,40}?)${WITH}`,
  `(?:${DO} )?${ONE}${KIND}(?<count>\\d{1,5})[- ]?(?:pieces?|pcs?)[- ]${KIND}puzzles?`,
].map(words => new RegExp(`^${words}$`, "iu"));
// With a photo in the chat, "this" is that photo.
const HERE = [`(?<own>(?:turn|make|cut) (?:this|it|that|him|her|them|me|us) (?:in)?to )${ONE}${KIND}${NUMBER}(?:${NAME}|puzzles?)${WITH}`, `(?:make|create|cut) ${ONE}${KIND}${NUMBER}(?:${NAME}|puzzles?)(?<own> (?:from|of|with|out of) (?:this|it|that))${WITH}`].map(words => new RegExp(`^${words}$`, "iu"));
// The five other languages of the app, in their short forms. In these "puzzle" is only ever the picture kind.
const TONGUES = [
  /^(?:vamos a |quiero |quisiera |puedes |podemos )?(?:jugar|juguemos|hacer|hagamos|haz(?:me)?|hazme|arma[r]?|armemos|abre|abrir|crea[r]?)(?: a| con)? (?:un|el|otro) (?:rompecabezas|puzz?le)(?: (?<own>(?:de|con) (?:mi|una|esta) (?:foto|imagen)))?(?: (?:de|con) (?<count>\d{1,5}) piezas)?$/iu,
  /^(?:on |je veux |je voudrais |peux-tu |tu peux )?(?:faire|fait|fais(?:-moi)?|faisons|jouer|joue|crée[r]?|ouvre)(?: à| avec)? (?:un|le|au) puzzle(?: (?<own>(?:de|avec) (?:ma|une|cette) (?:photo|image)))?(?: (?:de|avec|en) (?<count>\d{1,5}) pièces)?$/iu,
  /^(?:lass uns |ich möchte |ich will |kannst du |können wir )?(?:mach(?:e|en)?|spiel(?:e|en)?|leg(?:e|en)?|öffne|erstell(?:e|en)?)?(?: ?mir)? ?(?:ein|das|noch ein) (?:(?<count>\d{1,5})-teiliges )?(?:puzzle|puzzlespiel)(?: (?<own>(?:aus|mit|von) (?:meinem|einem|diesem) (?:foto|bild)))?(?: (?:machen|spielen|legen|erstellen))?$/iu,
  /^(?:voglio |vorrei |puoi |possiamo )?(?:fare|fa(?:i|mmi)|facciamo|giocare|giochiamo|crea(?:re)?|apri)(?: a| con)? (?:un|il|un altro) puzzle(?: (?<own>(?:della|con la|di una|con una|di questa|con questa)(?: mia)? (?:foto|immagine)))?(?: (?:da|di|con) (?<count>\d{1,5}) pezzi)?$/iu,
  /^(?:vamos |quero |queria |você pode |pode )?(?:jogar|montar|monte|fazer|faça|faz|criar?|crie|abra|abrir) (?:um|o|outro) (?:quebra-cabeças?|puzzle)(?: (?<own>(?:da|com a|de uma|com uma|desta|com esta)(?: minha)? (?:foto|imagem)))?(?: (?:de|com) (?<count>\d{1,5}) peças)?$/iu,
];
const SUBJECTS = [["sea", /\b(?:sea|ocean|sunset|beach|boat|sailboat|ship|evening sea)\b/], ["winter", /\b(?:winter|snow|christmas|cabin|xmas|winter night)\b/], ["olympus", /\b(?:olympus|temple|greece|greek|parthenon|acropolis)\b/], ["balloons", /\bballoons?\b/], ["flowers", /\b(?:flowers?|garden|roses?)\b/], ["hearts", /\b(?:hearts?|love)\b/], ["galaxy", /\b(?:galaxy|space|universe|milky way)\b/], ["fireworks", /\bfireworks?\b/], ["stars", /\b(?:stars?|moon|night sky)\b/]];
/** A tool for wood, or words that say nothing about a picture. */
const SAW = /\b(?:blades?|wood|plywood|cutting|metal|saw|bosch|dewalt|makita|pieces?|cardboard|table|frame|glue|box)\b/i;

// CUE-FIRST-1: none of these patterns does without one of these words, and building them takes time.
const CUE = /puz|jig|rompecabezas|quebra/iu;
export const cuedJigsaws = () => [...ASKS, ...TONGUES].map(form => [CUE, form]);

/** @param photo whether a photo is attached to the chat
 *  @returns {{count?: number, asked?: true, own?: true, here?: true, picture?: string, unknown?: true} | null} */
export function parseJigsawRequest(content, { photo = false } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 140 || /\n/.test(raw)) return null;
  const text = raw.replace(START, "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").replace(END, ""), plain = text.replace(WISH, "");
  // Alone "a picture puzzle" is a riddle as often as a jigsaw.
  if (/^(?:a |the )?(?:picture|photo) puzzles?$/i.test(plain)) return null;
  // Who needs a jigsaw may be building a shelf.
  if (/\b(?:need|want|get|have|buy|like)\b/i.test(text) && !/\bdo\b|puzzle|piece|game|play/i.test(text)) return null;
  if (!photo && !CUE.test(text)) return null;
  let hit = null; for (const form of [...(photo ? HERE : []), ...ASKS]) if (hit = form.exec(plain)) break; if (!hit) for (const form of TONGUES) if (hit = form.exec(text)) break; if (!hit) return null;
  const { count, count2, own, of } = hit.groups, wish = {}, many = Number(count ?? count2);
  if (of) { if (SAW.test(of)) return null; const known = SUBJECTS.find(([, words]) => words.test(of.toLowerCase())); if (known) wish.picture = known[0]; else wish.unknown = true; }
  if (many) { wish.count = many; wish.asked = true; } else if (/\b(?:easy|simple|quick|small|little|short)\b/i.test(plain)) wish.count = COUNTS[0]; else if (/\b(?:hard|difficult|challenging|tricky|big|large)\b/i.test(plain)) wish.count = COUNTS.at(-1);
  if (photo && !of) wish.here = true; else if (own) wish.own = true;
  return wish;
}
/** The nearest number of pieces she cuts, none smaller than a finger can hold. */
export const nearestCount = (wanted, most) => COUNTS.filter(count => count <= most).reduce((best, count) => Math.abs(count - wanted) < Math.abs(best - wanted) ? count : best);
/** @param most the largest puzzle this window has room for */
export function jigsawAnswer({ here, own, picture, unknown, asked, count = 0 } = {}, { most = COUNTS.at(-1), begun = false } = {}) {
  if (begun) return here || picture ? "You have a puzzle that is not finished. Go on with it, or start the new one." : own || unknown ? jigsawAnswer({ own, unknown, asked, count }, { most }) : "Here is the puzzle you began. New jigsaw starts another.";
  const first = here ? "Your photo is cut into pieces. Drag them to where they belong. It stays on this device." : own ? "Press Your photo and choose one. I cut it into pieces, and it stays on this device."
    : unknown ? "I have no picture of that to cut. Choose one of mine, or a photo of your own." : picture ? "Here is your puzzle. Drag the pieces to where they belong." : "Choose a picture, or a photo of your own, and I cut it into pieces for you.";
  return asked && count > most ? `${first} The most I cut here is ${most} pieces.` : first;
}
