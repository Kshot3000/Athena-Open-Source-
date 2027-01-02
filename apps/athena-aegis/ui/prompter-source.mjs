/**
 * PROMPTER-1: when the teleprompter is asked for, what goes on it, and what may be
 * said to it while it rolls. Whole sentences only: "what does a teleprompter cost"
 * and "write a speech" go on to her model.
 */
import { RegExp } from "./kept-pattern.mjs";
import { clockText, scriptFrom, secondsFor, wordsIn } from "./prompter-logic.mjs";

const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|great|perfect|thanks|please|and|then|athena)[,.! ]+)*/i, END = /(?:[,\s]+(?:please|thanks|thank you|athena|for me|now|real quick))*[.?!\s]*$/i;
const WISH = /^(?:(?:can|could|would|will) (?:you|we|i) (?:please )?|(?:i|we)(?:'d like| would like| want| wanna| need| have)(?: you)?(?: to)? |help me (?:to )?|let's |let me |please )+/i;
const ONE = "(?:tele ?-?prompters?|auto ?-?cues?|prompter|speech prompter)", THE = "(?:(?:the|a|an|my|your) )?", TOOL = `${THE}${ONE}(?: (?:app|page|tool|mode|screen|view))?`;
const IT = "(?:it|this|that|these|those|(?:that|this|the|my|your) (?:whole |last |new )?(?:answer|text|speech|toast|script|talk|presentation|sermon|eulogy|lines?|words|vows|story|poem|letter|intro|introduction|draft|version|document|file|pdf))";
const GO = "(?:open|start|use|show|show me|bring up|pull up|give me|turn on|launch|run|set up|get|go to|take me to)", PUT = "(?:put|show|load|open|roll|scroll|run|play|send|copy|get|move|use|place)";
const OUT = "(?: (?:out loud|aloud|on camera|on video|to the camera|for (?:a|my|the) video|from the screen))", SPEECH = "(?:a|my|the|this|that) (?:speech|toast|script|lines|vows|eulogy|statement)";
const whole = words => new RegExp(`^${words}$`, "i");
const PLAIN = [`(?:${GO} )?${TOOL}(?: for (?:${SPEECH}|(?:a|my|the) (?:video|talk|call|presentation|sermon|wedding)))?`, `(?:read|say|give|deliver|record) (?:${SPEECH}|something|this|it) (?:from|off|with|on|using) ${TOOL}`,
  `read ${SPEECH}${OUT}`, `(?:scroll|roll) (?:my|a) (?:speech|script|text)(?: (?:for me|up the screen|while i (?:read|talk|speak)(?: it)?))?`].map(whole);
const LAST = [`${PUT} ${IT} (?:up )?(?:on|onto|in|into|to|with|through) ${TOOL}`, `(?:use|take) ${IT} (?:as|for) (?:${THE}(?:script|text) (?:for|on|in) )?${TOOL}(?: (?:script|text))?`, `(?:turn|make) ${IT} into ${THE}${ONE}(?: (?:script|text))?`, `${ONE} (?:this|that|it)`,
  `(?:scroll|roll) ${IT}(?: (?:for me|up the screen))? (?:while|so|as) i (?:can )?(?:read|talk|speak|say)(?: (?:it|along))?`, `let me read (?:it|this|that) (?:from|off|on) ${TOOL}`].map(whole);
const TONGUES = [
  /^(?:abre|abrir|usa|quiero|necesito|pon)?(?: ?(?:el|un))? ?tele(?:prompter|pr[oó]nter|apuntador)$/iu, /^(?:ouvre|ouvrir|lance|je veux|il me faut)?(?: ?(?:le|un))? ?(?:télé?|tele)?prompteur$/iu,
  /^(?:öffne|starte|zeig(?: mir)?|ich brauche|ich will)?(?: ?(?:den|einen))? ?teleprompter$/iu, /^(?:apri|avvia|voglio|mi serve)?(?: ?(?:il|un))? ?(?:teleprompter|gobbo(?: elettronico)?)$/iu, /^(?:abra|abrir|abre|quero|preciso de)?(?: ?(?:o|um))? ?tele-?prompter$/iu,
];
/** "Teleprompter: Good evening, everybody ..." Three words are a script, fewer are a remark. */
const GIVEN = new RegExp(`^(?:(?:open|start|use|put this on|put this in|put the following on|put on|${PUT} ${IT} (?:up )?(?:on|onto|in|into|to)) )?${TOOL}(?: (?:with|for) (?:this|the following)(?: (?:text|script|speech))?)?\\s*(?::|\\n)\\s*([\\s\\S]+)$`, "i");

/** "How long is my speech?", about the words that lie on the teleprompter. */
export const asksHowLong = content => /^(?:how long (?:is|does|will|would) (?:my |the |this |that )?(?:speech|script|talk|toast|text on the teleprompter|teleprompter(?: text)?)(?: (?:take|be|last))?(?: to (?:say|read|give))?|how many words (?:are (?:on|in) (?:my |the )|(?:is|does) (?:my |the ))(?:speech|script|talk|toast|teleprompter)(?: have)?)$/i.test(String(content ?? "").trim().replace(START, "").replace(/\s+/g, " ").replace(END, ""));
export const howLong = (on, pace = 130) => { const words = wordsIn(on); return `On the teleprompter: ${words === 1 ? "1 word" : `${words} words`}, about ${clockText(secondsFor(words, pace))} to say at ${pace} words a minute.`; };

/** @returns {{ text?: string, last?: true, file?: true } | null} `last` is what she wrote last, or with `file` the document in the chat */
export function parsePrompterRequest(content) {
  const raw = String(content ?? "").trim().replace(/[‘’]/g, "'"); if (!raw) return null;
  const given = GIVEN.exec(raw.replace(START, ""))?.[1].trim(); if (given && given.split(/\s+/).length > 2) return { text: String(content).trim().slice(-given.length) };
  if (raw.length > 140 || /\n/.test(raw)) return null;
  const text = raw.replace(START, "").replace(/\s+/g, " ").replace(END, ""), bare = text.replace(WISH, "");
  if (LAST.some(form => form.test(bare))) return /\b(?:document|file|pdf)\b/i.test(bare) ? { last: true, file: true } : { last: true };
  return PLAIN.some(form => form.test(bare)) || TONGUES.some(form => form.test(text.replace(/^[¡¿]/, ""))) ? {} : null;
}
/** What "that" is: the last thing she wrote herself, or what was read from the document in the chat when it is named or there is nothing else. */
export function lastScript(messages, document = "", named = false) {
  if (named && document) return document;
  const said = [...messages ?? []].reverse().find(({ role, source, content }) => role === "assistant" && !source && content?.trim());
  return said ? scriptFrom(said.content) : document;
}
/** @param on what stands on it now  @param wanted whether something was to be put there */
export function prompterAnswer(on, wanted = false, pace = 130) {
  if (!on) return wanted ? "There is nothing to put on the teleprompter yet. Paste your words there, or ask me to write them first." : "Here is the teleprompter. Paste or type what you want to say, and press Start.";
  if (!wanted) return "Here is the teleprompter, with what you had on it. Press Start when you are ready.";
  const minutes = Math.round(secondsFor(wordsIn(on), pace) / 60); return minutes < 2 ? "It is on the teleprompter. Press Start when you are ready." : `It is on the teleprompter, and takes about ${minutes} minutes to say. Press Start when you are ready.`;
}

const SAYS = [
  [/^(?:stop|pause|halt|hold(?: on)?|wait|freeze|stop (?:it|scrolling|rolling|there))$/, { do: "stop" }], [/^(?:start|go|go on|play|continue|resume|carry on|roll|start (?:it|rolling|scrolling))$/, { do: "go" }],
  [/^(?:(?:start|go|begin) (?:over|again)|(?:go )?(?:back )?(?:to|from) the (?:start|top|beginning)|restart|once more|again)$/, { do: "top" }],
  [/^(?:(?:go |scroll |roll |a )?(?:little |bit )?faster|speed (?:it )?up|quicker|too slow)$/, { pace: 1 }], [/^(?:(?:go |scroll |roll |a )?(?:little |bit )?slower|slow (?:it )?down|too fast)$/, { pace: -1 }],
  [/^(?:(?:make (?:it|the (?:text|letters|words)) )?(?:bigger|larger)|(?:bigger|larger) (?:text|letters|words)|too small)$/, { size: 1 }], [/^(?:(?:make (?:it|the (?:text|letters|words)) )?smaller|smaller (?:text|letters|words)|too (?:big|large))$/, { size: -1 }],
  [/^(?:go )?back(?: (?:a|one) (?:bit|line|paragraph))?$/, { jump: -1 }], [/^(?:skip(?: (?:this|that|ahead))?|next(?: (?:line|paragraph))?)$/, { jump: 1 }],
];
/** Words spoken while the page is open. */
export function hearPrompter(content) {
  const text = String(content ?? "").trim().toLowerCase().replace(/^(?:athena|please|okay|ok)[, ]+/, "").replace(/[,.!?]+/g, "").replace(/ (?:please|athena)$/, "").replace(/\ba (?:little )?bit (?=faster|slower)/, "a little ").trim();
  return SAYS.find(([form]) => form.test(text))?.[1] ?? null;
}
