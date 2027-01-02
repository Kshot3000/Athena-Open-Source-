/**
 * HIDE-FACES-1: when somebody wants faces, a license plate or an address hidden
 * in a photo, and what she says. Pure words, no DOM. Whole sentences only, and
 * a photo must be named, unless one is attached to the chat or the faces are
 * all of somebody's: "cover your face" is about something else.
 */
import { RegExp } from "./kept-pattern.mjs";
const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|athena)[,.! ]+)*/i;
const WISH = /^(?:(?:can|could|would|will) (?:you|we|i) (?:please )?|(?:i|we)(?:'d like| would like| want| need| have)(?: you)? to |help me (?:to )?|let's |let me |(?:how (?:do|can|would) i|is there a way to) |please )+/i;
const END = /(?:[,\s]+(?:please|thanks|thank you|athena|for me|for us|on my (?:phone|pc|computer)|before (?:i|we) (?:post|share|send|upload) (?:it|them|this)(?: online| anywhere)?|so (?:nobody|no one) (?:can )?(?:see|recogni[sz]e)s? (?:them|us|me|him|her|it)))*[.?!\s]*$/i;
const PHOTO = "(?:(?:a|an|the|my|our|this|that|these|those|some|one of my|his|her|their) )?(?:(?!and\\b|or\\b|into\\b)\\w+ )?(?:photos?|pictures?|pics?|images?|selfies?|portraits?|snapshots?|screenshots?)", IN = "(?:in|on|from|of|out of)";
const HIDE = "(blur|blur out|hide|cover|cover up|mask|censor|obscure|anonymi[sz]e|black out|blank out|block out|pixelate|pixelize|pixelise|pixellate)";
const WHOSE = "(?:(?:all|both|all of) )?(?:(?:an?|the|my|our|his|her|their|this|that|these|those|some|everyone's|everybody's|people's|other people's|the other people's|the (?:kids|children|boy|girl|baby|child|man|woman|guy|lady|stranger|people|others|person)(?:'s|s')|(?:my |our |an? )?(?:\\p{L}+ ){0,2}\\p{L}+(?:'s|s')) )?(?:other )?";
const FACES = `${WHOSE}faces?`, PEOPLE = "(?:everyone|everybody|every one|(?:all )?(?:the |other |the other )?(?:people|strangers|kids|children))(?: else)?(?: (?:except|but|apart from|besides) [\\p{L} ]{2,24}?)?";
/** Things other than faces, for which the owner draws the box. */
const OTHER = "(?:(?:the|my|our|his|her|their|a|this|that) )?(?:(?:licen[sc]e|number|registration|car) (?:plates?|numbers?)|licen[sc]e|plates?|(?:home |street )?address(?:es)?|house numbers?|phone numbers?|(?:credit |bank )?card numbers?|account numbers?|names?|name tags?|passwords?|e-?mail address(?:es)?|signatures?|street signs?|logos?)";
const COVER = "(?:put|place|stick|add|draw) (?:an? |some )?(?:smileys?|smiley faces?|emojis?|stickers?|happy faces?)", OVER = "(?:over|on|onto|on top of|across)", WITH = "(?: (?:with|using|by) (?:an? |some )?(smileys?|smiley faces?|emojis?|happy faces?|blur|squares|pixels|mosaic))?";
const SOFT = "(?:blurry|blurred|unrecogni[sz]able|pixelated|hidden|anonymous)";
const way = word => /^(?:smiley|emoji|sticker|happy)/i.test(word ?? "") ? "smiley" : /^(?:pixel|squares|mosaic)/i.test(word ?? "") ? "squares" : "blur";
const hide = ([, verb, tool]) => ({ how: way(tool ?? verb) }), box = ([, verb, tool]) => ({ how: way(tool ?? verb), draw: true });

/** `at` is how the photo is named: words that must be there, or nothing when one is in the chat. */
const forms = at => [
  [`${HIDE} ${FACES}${at}${WITH}`, hide], [`${HIDE} ${PEOPLE}(?:'s faces?)?${at}${WITH}`, hide],
  [`${COVER} ${OVER} ${FACES}${at}`, () => ({ how: "smiley" })], [`${COVER} ${OVER} ${PEOPLE}(?:'s faces?)?${at}`, () => ({ how: "smiley" })],
  [`(?:make|get) ${FACES}${at} (${SOFT})`, hide], [`make ${PEOPLE}${at} (${SOFT})`, hide],
  [`${HIDE} ${OTHER}${at}${WITH}`, box],
];
const made = at => forms(at).map(([words, wish]) => [new RegExp(`^${words}$`, "iu"), wish]);
const ASKS = [...made(` ${IN} ${PHOTO}`),
  [new RegExp(`^(?:(?:open|start|use) (?:the |your |a )?)?(?:faces? (?:blur|blurrer|blurring|hider|hiding|pixelator)|(?:blur|pixelate) (?:out )?(?:(?:the|all|people's|everyone's|kids') )?faces)(?: tool)?$`, "iu"), ([all]) => ({ how: /pixel/i.test(all) ? "squares" : "blur" })],
  [new RegExp(`^${HIDE} (?:something|things|a part|parts|part)(?: ${IN} ${PHOTO})${WITH}$`, "iu"), box], [new RegExp(`^anonymi[sz]e ${PHOTO}$`, "iu"), () => ({ how: "blur" })]];
// With a photo in the chat, "the faces" are that photo's.
const SHORT = [...made(""), [/^(?:blur|hide|cover|pixelate) (?:me|him|her|them|us)$/i, ([all]) => ({ how: way(all) })]];
/** "Hide my name" and "cover people" in a chat with a photo may still be about the chat; there only a plain covering word counts. */
const LOOSE = /^(?:hide|cover|mask) (?:(?:my|the|his|her|their) )?(?:names?|address(?:es)?|passwords?|e-?mail address(?:es)?|signatures?|logos?)$/i;

// The five other languages of the app, in their short forms.
const TONGUES = [
  /^(?:difumina|difuminar|desenfoca|desenfocar|pixela|pixelar|oculta|ocultar|tapa|tapar) (?:las? caras?|los? rostros?) (?:de|en) (?:la|mi|una|esta) (?:foto|imagen)$/i,
  /^(?:floute|flouter|masque|masquer|cache|cacher|pixellise|pixelliser|pixelise|pixeliser) (?:les? visages?) (?:de|sur|dans) (?:la|ma|une|cette) (?:photo|image)$/i,
  /^(?:mache? )?(?:die |das |alle )?gesichte?r? (?:auf|in|von) (?:dem|meinem|einem|diesem) (?:foto|bild) (?:unkenntlich|unscharf)(?: machen)?$/i, /^(?:(?:verpixele?|verstecke?) )?(?:die |das |alle )?gesichte?r? (?:auf|in|von) (?:dem|meinem|einem|diesem) (?:foto|bild)(?: (?:verpixeln|verstecken))$/i, /^(?:verpixele?|verstecke?) (?:die |das |alle )?gesichte?r? (?:auf|in|von) (?:dem|meinem|einem|diesem) (?:foto|bild)$/i,
  /^(?:sfoca|sfocare|nascondi|nascondere|copri|coprire|pixela) (?:il volto|i volti|le facce|la faccia|i visi|il viso) (?:nella|della|in una|di una|nella mia|della mia|in questa|di questa) (?:foto|immagine)$/i,
  /^(?:desfoque|desfocar|borre|borrar|esconda|esconder|cubra|cobrir|pixelize) (?:os rostos|o rosto|as caras|a cara) (?:da|na|da minha|na minha|de uma|em uma|desta|nesta|dessa|nessa) (?:foto|imagem)$/i,
];

// CUE-FIRST-1: none of these patterns does without one of these words, and building them takes time.
const CUE = /phot|pic|image|selfie|portrait|snapshot|screenshot|faces?\b|foto|imagen|bild|immagin|imagem/iu;
export const cuedFaces = () => [...ASKS.map(([form]) => form), ...TONGUES].map(form => [CUE, form]);

/** @param photo whether a photo is attached to the chat  @returns {{how: "blur"|"squares"|"smiley", draw?: true} | null} */
export function parseFaceRequest(content, { photo = false } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 160) return null;
  const text = raw.replace(START, "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(END, ""), plain = text.replace(WISH, "");
  if (!photo && !CUE.test(text)) return null;
  for (const [form, wish] of [...ASKS, ...(photo && !LOOSE.test(plain) ? SHORT : [])]) { const hit = form.exec(plain); if (hit) return wish(hit); }
  return TONGUES.some(form => form.test(text)) ? { how: /pixel/i.test(text) ? "squares" : "blur" } : null;
}
/** What she says. `here` is true when the photo in the chat is opened. */
export function faceAnswer({ draw = false } = {}, here = false) {
  if (draw) return here ? "Here is your photo. Draw a box over what you want to hide, then save the picture." : "Here are your photos. Choose one, draw a box over what you want to hide, then save the picture. It all happens on this device.";
  return here ? "Here is your photo. I hide the faces I find. Look whether I missed one, then save the picture." : "Here are your photos. Choose one, and I hide the faces I find. Look whether I missed one, then save the picture. It all happens on this device.";
}
