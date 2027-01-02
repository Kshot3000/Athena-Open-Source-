/**
 * VOICE-ASKS-1: what people say to somebody who is reading to them. "Slower",
 * "wait", "go on", "turn it down". Her model cannot do any of it, and over her
 * voice the short ones were taken for a cough. Whole sentences only. What they
 * mean depends on whether she is speaking, so the app decides that. Pure words.
 */
import { RegExp } from "./kept-pattern.mjs";
const LEAD = "(?:(?:hey|ok|okay|no|oh|sorry)[, ]+)*(?:athena[,:]? +)?(?:(?:can|could|would|will) you )?(?:please |just )*";
const TAIL = "(?:,? (?:please|now|athena|thanks|thank you|for me|then))*";
const whole = words => new RegExp(`^${LEAD}(?:${words})${TAIL}$`, "iu");
const BIT = "(?:(?:just )?(?:a )?(?:tiny |little )?(?:bit|little|lot|much|way|even) )?", TOO = "(?:(?:that's|that is|this is|it's|it is|you're|you are|you (?:talk|speak|read)|you're (?:talking|speaking|reading)|you are (?:talking|speaking|reading)) )?(?:way |a bit |a little |much )?too";
const SPEAK = "(?:(?:talk|speak|read|say it|go) )?";
/** In the order they are tried. The words in the languages of her menus stand beside the English. */
const SAID = [
  ["pace", -1, `${SPEAK}${BIT}(?:slower|more slowly)|slow (?:it )?down(?: (?:a |just a )?(?:tiny )?(?:bit|little|lot))?|(?:speak|talk|read) slowly|${TOO} (?:fast|quick|quickly)|not so (?:fast|quick|quickly)|(?:más (?:despacio|lento)|plus lentement|moins vite|langsamer|più (?:lentamente|piano)|mais devagar)`],
  ["pace", 1, `${SPEAK}${BIT}(?:faster|quicker|more quickly)|speed (?:it )?up(?: a (?:bit|little))?|${TOO} (?:slow|slowly)|not so slow(?:ly)?|(?:más rápido|plus vite|schneller|più (?:veloce|velocemente)|mais rápido)`],
  ["volume", 1, `${SPEAK}${BIT}louder|(?:speak|turn (?:it|that|this|yourself)) up(?: a (?:bit|little|lot))?|turn up(?: a (?:bit|little))?|${TOO} (?:quiet|soft|low)|i can(?:'t| barely| hardly)(?: really)? hear (?:you|it|that)|(?:speak|turn it) up,? i can(?:'t| barely| hardly) hear (?:you|it|that)|(?:más alto|plus fort|lauter|più forte|mais alto)`],
  ["volume", -1, `${SPEAK}${BIT}(?:quieter|softer|more quietly|more softly|less loud)|turn (?:it|that|this|yourself) down(?: a (?:bit|little|lot))?|${TOO} loud|not so loud|lower your voice|keep (?:your voice|it) down|whisper|(?:más bajo|moins fort|leiser|più basso|mais baixo)`],
  ["wait", 0, "wait|(?:wait|hold on|hang on|just|give me) (?:a |one )?(?:moment|minute|second|sec|bit)|one (?:moment|minute|second|sec)|wait up|hold on|hang on|hold it|hold that thought|pause(?: (?:it|that|there|reading|for a (?:moment|minute|second|sec|bit)))?|stop (?:there )?for a (?:moment|minute|second|sec|bit)|(?:espera|un momento|attends|attendez|un instant|warte|moment|einen moment|aspetta|un attimo|espere|um momento|pausa|pause)"],
  ["on", 1, "(?:keep|go on|continue|carry on|resume|start) (?:reading|speaking|talking)(?: (?:it|that|again|to me|from (?:there|where you (?:were|stopped|left off))))*|read on|(?:continue|go on|carry on|resume|pick up) (?:from )?where you (?:were|stopped|left off)|finish (?:what you were saying|reading(?: (?:it|that))?)|read (?:me )?the rest(?: of (?:it|that))?|what were you saying|(?:sigue leyendo|continue de lire|lies weiter|continua a leggere|continue lendo|continue a ler)"],
  ["on", 0, "go on|continue|carry on|keep going|resume|unpause|proceed|(?:okay|ok),? go ahead|go ahead|(?:you can )?(?:go on|continue|keep going)(?: now)?|(?:sigue|continúa|continuez|weiter|mach weiter|continua|vai avanti|avanti)"],
].map(([does, to, words]) => ({ does, to, form: whole(words) }));

const tidy = said => String(said ?? "").trim().normalize("NFC").replace(/[’]/g, "'").replace(/\s+/g, " ").replace(/[?.!…\s]+$/, "").replace(/^(?:u|e)m+,? /i, "");
/**
 * { does: "pace" | "volume", to: 1 | -1 }, { does: "wait" }, { does: "on" } or
 * null. `sure` says that "go on" can only be about her voice: "keep reading",
 * where a bare "continue" may also ask for more of a story.
 */
export function parseVoiceAsk(said) {
  const text = tidy(said);
  if (text.length < 4 || text.length > 60) return null;
  const hit = SAID.find(({ form }) => form.test(text));
  return !hit ? null : hit.does === "wait" ? { does: "wait" } : hit.does === "on" ? { does: "on", sure: hit.to === 1 } : { does: hit.does, to: hit.to };
}
/** Whether these words, heard over her voice, are for her voice. "Go on" is only a nod then. */
export const steersHerVoice = said => !["on", undefined].includes(parseVoiceAsk(said)?.does);
/** The line for a phone, where an app may not press the buttons at its side. */
export const PHONE_VOLUME = "The volume buttons on the side of your phone set how loud I am.";

// SAY-ALOUD-1: "read this to me: ..." and "say good night out loud". Her model answered such a text instead of reading it.
const CALLED = "^(?:(?:hey|ok|okay|so|athena)[, ]+)*(?:(?:can|could|would|will) you )?(?:please )?", LOUD = "(?:out loud|aloud|to me|for me|to us|back to me)", THING = "(?: (?:this|that|these|the following|the))?(?: (?:text|sentences?|words?|paragraph|message|poem|lines?|letter|e-?mail|story|passage|part))?";
const GIVEN = [new RegExp(`${CALLED}read${THING}(?: ${LOUD})+(?: please)?\\s*[:\\n]\\s*([\\s\\S]+)$`, "i"), new RegExp(`${CALLED}(?:say|speak)${THING}(?: ${LOUD})*(?: please)?\\s*[:\\n]\\s*([\\s\\S]+)$`, "i"), new RegExp(`${CALLED}(?:repeat|say) after me\\s*[:,\\n]\\s*([\\s\\S]+)$`, "i"),
  new RegExp(`${CALLED}say (?!(?:it|this|that|them|something|anything|everything|your|the (?:last )?answer)\\b)([^:\\n]{2,200}?),? (?:out loud|aloud)(?: please)?[.!?]*$`, "i")];
/** The text she is to read out, or "". An address is a page to open, not words to say. */
export function parseSayAloud(content) {
  const raw = String(content ?? "").trim(); if (raw.length < 6 || raw.length > 8000) return "";
  const text = GIVEN.map(form => form.exec(raw)?.[1]).find(Boolean)?.trim().replace(/^(["“”'])([\s\S]+)["“”']$/, "$2").trim() ?? "";
  return /\p{L}{2}|\d/u.test(text) && !/^(?:https?:\/\/|www\.)\S+$/i.test(text) ? text : "";
}
