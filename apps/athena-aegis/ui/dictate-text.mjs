/**
 * DICTATE-1: from what was heard to what is written. Pure logic.
 *
 * The speech model gives words, capitals and most full stops. This takes out
 * "um", hears "new line" and "comma" as what they mean, and knows "scratch
 * that". What could just as well be meant as words stays words: "a period of
 * time", "the new line of shoes".
 */
import { RegExp } from "./kept-pattern.mjs";
const flat = text => String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
// Whole words only, in any alphabet.
const word = source => new RegExp(`(?<![\\p{L}\\p{N}'-])(?:${source})(?![\\p{L}\\p{N}'-])`, "iu");

/**
 * What differs from language to language. "Um" is a sound in English, "at" in
 * German and "a" in Portuguese, so nothing here is shared by accident.
 * `um`: sounds that are left out. `twice`: small words that are written once
 * when they were said twice ("die die" and "nous nous" can be meant).
 * `own`: after one of these, "comma" is a word and not a mark.
 */
const TALK = {
  en: { um: "u+m+|u+h+(?! huh)|e+r+m+|uhm+|hm{2,}|mhm+", twice: "the|a|an|and|to|i|in|of|we|is|it|my|for|on|at|but|so|with",
    own: "a|an|the|this|that|these|those|each|every|one|another|our|your|my|his|her|its|their|no|any|which|first|second|last|word|say|says|said|called|type|typed|with a",
    marks: [["question mark", "?"], ["exclamation (?:mark|point)", "!"], ["full stop", "."], ["semi-?colon", ";"], ["comma", ","], ["dot dot dot|ellipsis", "…"]],
    wait: "no|oh|sorry|wait|actually", scratch: "(?:scratch|strike|erase) (?:that|this)", late: "(?:scratch|strike) that" },
  de: { um: "[äö]+h+m*|uhm+|ehm+|hm{2,}|mhm+", twice: "ich|und|zu|mit|für|auf|ein|eine|wir|ist|im|in", own: "ein|eine|einen|einem|der|das|den|dem|kein|keine|wort|letzte|erste|nächste",
    marks: [["fragezeichen", "?"], ["ausrufezeichen", "!"], ["doppelpunkt", ":"], ["semikolon|strichpunkt", ";"], ["komma", ","]], wait: "nein|ach|oh|moment|warte", scratch: "(?:streiche?|lösche?) das(?: wieder)?" },
  fr: { um: "e+u+h+|h+e+u+|hm{2,}|mhm+", twice: "le|la|les|de|je|et|à|un|une|il", own: "un|une|le|la|cette|ce|aucune?|mot|dernière|première",
    marks: [["point d'interrogation", "\u00a0?"], ["point d'exclamation", "\u00a0!"], ["point[- ]virgule", "\u00a0;"], ["deux[- ]points", "\u00a0:"], ["virgule", ","]], wait: "non|oh|attends|pardon", scratch: "(?:efface|effacez|raye) (?:ça|cela)" },
  // "Coma" is also "eat", so Spanish has no word for the comma here.
  es: { um: "ehm+|uhm+|hm{2,}|mhm+", twice: "el|la|de|que|y|en|un|una|yo|con|para", own: "un|una|el|la|ese|esa|este|esta|ningún|palabra",
    marks: [["signo de interrogación", "?"], ["signo de (?:exclamación|admiración)", "!"], ["punto y coma", ";"]], wait: "no|oh|espera|perdón", scratch: "(?:borra|borre|tacha) eso" },
  it: { um: "ehm+|uhm+|hm{2,}|mhm+", twice: "il|la|di|che|e|un|una|io|con|per|in", own: "un|una|il|la|questo|questa|nessuna?|parola",
    marks: [["punto interrogativo|punto di domanda", "?"], ["punto esclamativo", "!"], ["punto e virgola", ";"], ["virgola", ","]], wait: "no|oh|aspetta|scusa", scratch: "cancella (?:questo|quello)|cancellalo" },
  pt: { um: "ahm+|uhm+|ehm+|hm{2,}|mhm+", twice: "o|a|de|que|e|um|uma|eu|com|para|em", own: "um|uma|o|a|esse|essa|este|esta|nenhuma?|palavra",
    marks: [["ponto de interrogação", "?"], ["ponto de exclamação", "!"], ["ponto e vírgula", ";"], ["vírgula", ","]], wait: "não|oh|espera|desculpa", scratch: "(?:apaga|apague|risca) isso" },
};
const HERE = "(?<![\\p{L}\\p{N}'-])", OVER = "(?![\\p{L}\\p{N}'-])";
/** Not after a word that owns the next one, as in "a long period". */
const aloneOf = talk => `(?<!(?<![\\p{L}\\p{N}])(?:${talk.own})\\s)`;
const made = new Map();
/** The rules of one language, made when it is first heard. */
function rulesOf(code) {
  if (made.has(code)) return made.get(code);
  const talk = TALK[code];
  const alone = aloneOf(talk), um = `${HERE}(?:${talk.um})${OVER}`;
  const rules = { alone,
    umFirst: new RegExp(`(^|[.!?]\\s*)${um}[\\s,.…]*`, "giu"), um: new RegExp(`,?\\s*${um}(?:\\.{2,}|…)?,?(?=\\s|[.!?]|$)`, "giu"),
    twice: new RegExp(`${HERE}(${talk.twice}) \\1${OVER}`, "giu"),
    marks: talk.marks.map(([said, mark]) => [new RegExp(`[\\s,.;:]*${alone}${HERE}(?:${said})${OVER}[.,;:!?]*`, "giu"), mark]),
    scratch: new RegExp(`(?:^|(?<=[.!?,;:\\n]\\s*|${HERE}(?:${talk.wait})\\s))(?:(?:${talk.wait})[, ]+)*(?:${talk.scratch})(?=$|[.!?,;:])[.!?,;:]*\\s*${talk.late ? `|\\s+(?:${talk.late})\\s*[.!?]?$` : ""}`, "iu") };
  made.set(code, rules);
  return rules;
}

const LINE = "(?:new|next) line|nueva l[ií]nea|nouvelle ligne|[àa] la ligne|neue zeile|nuova riga|nova linha", PARAGRAPH = "new paragraph|next paragraph|nuevo p[aá]rrafo|nouveau paragraphe|neuer absatz|nuovo paragrafo|novo par[aá]grafo";
const LEAD = Object.values(TALK).map(talk => talk.own).join("|");
const BREAK = new RegExp(`[\\s,;]*(?<!(?<![\\p{L}\\p{N}])(?:${LEAD})\\s)${HERE}(?:(${PARAGRAPH})|(${LINE}))(?! (?:of|for|items?|is|was|are|will|that|and new|de|do|da|di|von|für|pour|para|per)(?![\\p{L}]))${OVER}[\\s.,;:]*`, "giu");

// "Period" and "colon" are words of their own: they are marks only where a sentence can end.
const OF_ITS_OWN = aloneOf(TALK.en);
const PERIOD = new RegExp(`[\\s,]*${OF_ITS_OWN}(?<!\\b(?:trial|time|long|short|grace|waiting|notice|free|same|brief|whole)\\s)(?<![\\p{L}\\p{N}'-])period(?=[\\s.,]*(?:$|\\n)|[.,]? \\p{Lu})[.,]*`, "gu");
const COLON = new RegExp(`[\\s,]*${OF_ITS_OWN}(?<![\\p{L}\\p{N}'-])colon(?=[\\s.,]*(?:$|\\n)|[,:.] ?|\\s(?:\\p{Lu}|\\d))[.,:]*`, "gu");
const PAIRS = [["open quotes?|open quotation marks?|begin quote", "close quotes?|close quotation marks?|end quote|unquote", "“", "”"], ["open (?:parenthes[ie]s|brackets?|paren)", "close (?:parenthes[ie]s|brackets?|paren)", "(", ")"]];

const capital = text => text.replace(/^([\s“"(¿¡«]*)(\p{Ll})/u, (_, before, letter) => before + letter.toUpperCase());

function marks(text, code) {
  for (const [said, mark] of rulesOf(code).marks) text = text.replace(said, mark);
  if (code !== "en") return text.replace(/([,;:!?…])(?=\p{L})/gu, "$1 ");
  text = text.replace(PERIOD, ".").replace(COLON, ":");
  for (const [open, close, first, last] of PAIRS) {
    if (!word(open).test(text) || !word(close).test(text)) continue;
    text = text.replace(new RegExp(`(?<![\\p{L}\\p{N}'-])(?:${open})(?![\\p{L}\\p{N}'-])[\\s.,]*`, "giu"), first).replace(new RegExp(`\\s*([.,!?]?)\\s*(?<![\\p{L}\\p{N}'-])(?:${close})(?![\\p{L}\\p{N}'-])`, "giu"), (_, mark) => mark === "," ? last : mark + last);
  }
  // A mark and the next word have a space between them; numbers and "3.5" are left alone.
  return text.replace(/([,;:!?…])(?=\p{L})/gu, "$1 ").replace(/(\p{L})\.(?=\p{Lu}\p{Ll})/gu, "$1. ");
}

/**
 * What one stretch of speech writes.
 * @param {string} heard the words from the speech model
 * @param {string} before what was written since the owner began, "" at the start
 * @param {string} code the language it was said in
 * @returns {{ text: string, back: boolean }} `back`: the last stretch goes away
 * first ("scratch that", with nothing before it in the same breath), and `text`
 * still has to be `joined` to what is left then
 */
export function written(heard, before = "", code = "en") {
  if (!Object.hasOwn(TALK, code)) code = "en";
  const rules = rulesOf(code); let text = flat(heard), back = false;
  if (!/[\p{L}\p{N}]/u.test(text)) return { text: "", back };
  // "Come Monday. Scratch that. Come Tuesday." keeps what comes after.
  for (let at; (at = rules.scratch.exec(text));) {
    const kept = text.slice(0, at.index).trimEnd().replace(/[^.!?\n]*[.!?]*$/u, "").trimEnd();
    if (!text.slice(0, at.index).trim()) back = true;
    text = [kept, text.slice(at.index + at[0].length)].filter(Boolean).join(" ").trim();
  }
  // "Um, I think" and "I, uh, think": the commas around it go too.
  text = text.replace(rules.umFirst, "$1").replace(rules.um, "").replace(rules.twice, "$1").replace(/\s+/g, " ").trim();
  text = text.replace(BREAK, (_, paragraph) => paragraph ? "\n\n" : "\n");
  // French has a space in front of the tall marks; the others have none.
  text = marks(text, code).replace(code === "fr" ? / +([,.…])/g : / +([,.;:!?…])/g, "$1").replace(/ *\n */g, "\n").replace(/([.!?])[.,](?=\s|$)/g, "$1");
  if (!text.replace(/ /g, "")) return { text: "", back };
  // Her sentences begin with a capital, after a mark that was said too.
  text = text.replace(/((?:[.!?…]["”)]?\s|\n)\s*)([“"(]?)(\p{Ll})/gu, (_, end, open, letter) => end + open + letter.toUpperCase());
  return { text: back ? text : joined(text, before), back };
}

/** `text` as it goes on behind `before`: a space and a capital where they belong. */
export function joined(text, before) {
  if (!before || /(?:[.!?…]["”)]?|\n)\s*$/.test(before)) text = capital(text);
  // Only a mark, or a new line: it goes right behind the last word.
  return !before || /[\n“(]$/.test(before) || /^(?:[\n,.;:!?…”)]|$)/.test(text) ? text : ` ${text}`;
}
