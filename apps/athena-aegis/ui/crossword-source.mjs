/**
 * CROSSWORD-1: when a crossword is asked for, and what she says. As with
 * sudoku, a sentence counts when it says nothing but that somebody wants one.
 * "Help me with a crossword clue" goes to her model.
 */
import { kept, RegExp } from "./kept-pattern.mjs";
import { PLAIN } from "./sudoku-source.mjs";

/** CROSS-OWN-1: the longest word a crossword of one's own can hold, and the most words that are read. */
export const LONGEST = 13, MOST = 30;
const FOLD = { ß: "ss", æ: "ae", œ: "oe", ø: "o", ł: "l", đ: "d", ð: "d", þ: "th" };
/** A word as it stands in the squares: "José" is JOSE, "ice cream" ICECREAM, and German keeps its "ue". */
export const lettersOf = (word, german = false) => { let text = String(word ?? "").toLowerCase(); if (german) text = text.replace(/[äöü]/g, hit => ({ ä: "ae", ö: "oe", ü: "ue" })[hit]); return text.replace(/[ßæœøłđðþ]/g, hit => FOLD[hit]).normalize("NFKD").replace(/[^a-z]/g, "").toUpperCase(); };

const NAME = /cross[- ]?words?(?: puzzles?)?|crucigramas?|mots[- ]crois[ée]s|kreuzwortr(?:ä|ae)tsel|cruciverba|parol[ea] crociat[ae]|palavras?[- ]cruzadas?/giu;
const KIND_WORDS = {
  today: "today's todays daily day's hoy diario heute heutige heutiges tägliches oggi giorno hoje jour quotidiens",
  small: "small smaller little mini tiny short quick easy simple kids children pequeño corto fácil petits petit faciles kleines kleine kurzes leichtes piccolo facile pequenas pequeno fáceis curtas",
  medium: "medium normal mediano moyens mittleres mittelgroßes medio médias médio",
  large: "large larger big bigger biggest long huge full-size hard difficult tough grande largo difícil grands difficiles großes schweres langes difficile grandes difíceis",
};
const KIND = new Map(Object.entries(KIND_WORDS).flatMap(([kind, words]) => words.split(" ").map(word => [word, kind])));
const ALSO = new Set("day solve solving fill clues printed work des les unos resolver résoudre lösen löse risolvere risolviamo umas uma as fazer facciamo faire faisons hagamos hacer giocare del di du de do dia día der von für".split(" "));

// ---- CROSS-OWN-1: about a subject, or from somebody's own words ----
const START = /^(?:(?:hey|hi|ok|okay|so|now|please|athena)[,.! ]+)*(?:(?:can|could|would|will) (?:you|we|i) (?:please )?|(?:i|we)(?:'d like| would like| want| need)(?: you)? to |help me (?:to )?|let's |please )?/i, END = /(?:[,\s]+(?:please|thanks|thank you|athena|for (?:me|us)))*[.?!\s]*$/i;
const CROSS = "cross[- ]?words?(?: puzzles?)?", MADE = "(?:make|create|build|generate|write|design|prepare|put together|print|give|get|find|show|do|play|solve|start|i want|i need|i'd like|we want|we need)(?: me| us)?(?: out)?", LOOK = "small|little|mini|short|quick|easy|simple|big|large|long|huge|hard|difficult|new|fun|nice|good|custom|printable|personal";
const WHOM = "for (?:(?:me|us|kids|children|school|(?:my|our|a|the|his|her) (?:[\\w'-]+ ){0,3}?(?:sons?|daughters?|kids?|child(?:ren)?|boys?|girls?|class(?:room)?|students?|pupils|(?:grand)?(?:mother|father|ma|pa|son|daughter|kids|children|parents)|mom|mum|dad|wife|husband|friends?|sister|brother|niece|nephew|party|birthday|wedding|lesson|school))(?:'s (?:birthday|class|party))?)";
const WHOLE = new RegExp(`^(?:(?<verb>${MADE}) )?(?:an?other |an? |the |some |my own |my |our )?(?<look>(?:(?:${LOOK}),? )*)(?:(?<theme>(?!(?:and|or|of|in)\\b)[\\p{L}' -]{3,40}?) )??${CROSS}(?: ${WHOM})?(?:(?<joint> (?:that is |that's |all |themed )?(?:about|on|around|with|using|from|out of|made (?:up )?(?:of|from|with)|of|containing)|[:,]| -)(?: |\\n|$)(?<rest>[^]*))?$`, "iu");
const TURN = new RegExp(`^(?:turn|make|change|convert|put) (?<rest>[^]+?) (?:in)?to (?:an? )?${CROSS}(?: ${WHOM})?(?:\\s*[:,-]\\s*(?<after>[^]+))?$`, "iu");
const HEAD = /^(?:(?:these|this|those|the|following|my|our|her|his|their|all|some|own|new|first|[\p{L}-]+'s?|\d+) )*(?:[\p{L}-]+ ){0,2}?(?:words?|names?|lists?|vocabulary|vocab|terms?)\b(?: (?:list|and (?:their |the )?clues?|in it|of words))?\s*(?:[:,-]\s*|\n\s*)?/iu;
const SUBJECT = /^(?:(?:the )?(?:subject|topic|theme) (?:of )?|(?:words|things) (?:about|from|on|for) )/i, POINTING = /^(?:it|this|that|me|you|us|them|him|her|these|those|something|anything|paper|the (?:phone|pc|computer|screen|tablet|paper)|(?:this|that) .+)$/i;
/** Whose crosswords nobody can make here, and words that say nothing about a subject. */
const NO_THEME = /\b(?:new york|nyt|times|guardian|usa today|newspaper|paper|cryptic|online|free|app|last|next|same|first|this|that|your|weekly|sunday|monday|tuesday|wednesday|thursday|friday|saturday|website|program|game|clue|don't|not|never|open|close|stop|about|with|for)\b/i;
const squeeze = text => String(text ?? "").replace(/\s+/g, " ").trim();
const MARK = /\s+[-–—]+\s+|\s*[=|]\s*|:\s+|\t+/;
/**
 * Words somebody wrote or said, with a clue after a dash where there is one:
 * one on each line, or with commas. @returns {{words: {said, word, clue}[], out: string[]}} `out` can't stand in a crossword
 */
export function readWords(text, { german = false, spaces = false } = {}) {
  const lines = String(text ?? "").slice(0, 4000).split(/\r?\n|;/).map(line => line.trim()).filter(Boolean), list = lines.length > 1 ? lines : lines.flatMap(line => MARK.test(line) ? line.split(/,\s*(?=[^,]{1,40}?(?:\s[-–—]+\s|\s*[=|]|:\s))/) : [line]);
  const items = list.flatMap(line => { if (MARK.test(line)) return [line]; const parts = line.split(/\s*[,/|]\s*/).filter(Boolean), tail = parts.pop() ?? ""; return parts.length || lines.length < 2 ? [...parts, ...tail.split(/^and |\s+(?:and|&)\s+/i)].flatMap(part => part.split(/\s+(?:and|&)\s+/i)) : [tail]; }).map(squeeze).filter(Boolean);
  const all = spaces && items.length === 1 && !MARK.test(items[0]) ? items[0].split(" ") : items, words = [], out = [];
  for (const item of all) {
    const bare = item.replace(/^(?:[-*•]\s+|\d{1,2}[.)]\s+)/, ""), at = MARK.exec(bare), said = squeeze(at ? bare.slice(0, at.index) : bare).replace(/^["“'‘]|["”'’.!?]+$/g, ""), clue = at ? squeeze(bare.slice(at.index + at[0].length)).slice(0, 120) : "", word = lettersOf(said, german);
    if (!said) continue; if (word.length < 2 || word.length > LONGEST || said.length > 40 || /\d/.test(said)) { out.push(said.slice(0, 40)); continue; } if (!words.some(other => other.word === word)) words.push({ said, word, clue });
  }
  return { words: words.slice(0, MOST), out: [...out, ...words.slice(MOST).map(({ said }) => said)] };
}
const themeOf = text => squeeze(text).replace(SUBJECT, "").replace(new RegExp(`,? ${WHOM}$`, "i"), "").replace(/^["“']|["”']$/g, "").replace(/^(.+?)(?:-themed| themed|-related| related)?(?: (?:words|things|stuff|terms))?$/i, "$1").trim();
/** {topic, size?} | {words, out?} | {own: true}: somebody wants to bring the words, and has not said them | null */
function ownWish(raw) {
  const said = raw.replace(/[‘’]/g, "'").replace(START, "").replace(END, ""), print = /^print\b/i.test(said) || /\bprintable\b/i.test(said) ? { print: true } : {};
  if (/^(?:how (?:do|can) i )?(?:make|create|write|build|do|have) (?:my|our) own (?:cross[- ]?words?|crossword puzzles?)$/i.test(said)) return { own: true };
  const turned = TURN.exec(said); if (turned) { const list = readWords((turned.groups.after ?? turned.groups.rest).replace(HEAD, ""), { spaces: !!turned.groups.after }); return list.words.length > 2 ? { words: list.words, out: list.out, ...print } : HEAD.test(turned.groups.rest) ? { own: true } : null; }
  const whole = WHOLE.exec(said); if (!whole) return null; const { verb, look, theme, joint = "", rest = "" } = whole.groups;
  const size = ["small", "large"].find(each => look.toLowerCase().split(/[ ,]+/).some(word => word && KIND_WORDS[each].split(" ").includes(word))), more = { ...(size && { size }), ...print };
  const about = text => { const topic = themeOf(text); if (!/\p{L}{2}/u.test(topic) || topic.length > 60 || /\n/.test(text) || POINTING.test(topic)) return null; return /^(?:my|our)\b/i.test(topic) ? { own: true } : { topic, ...more }; };
  if (theme) return verb && !rest && !NO_THEME.test(theme) && theme.split(/[ -]/).length < 4 && !theme.toLowerCase().split(/[ -]/).every(word => PLAIN.has(word) || KIND.has(word) || ALSO.has(word)) ? /^(?:my|our|own)\b/i.test(theme) ? { own: true } : about(theme) : null;
  if (!joint) return print.print ? { ...print, ...(size && { kind: size }) } : null; if (/\b(?:about|on|around)$/i.test(joint)) return about(rest);
  // A list of three or more are the words themselves; "with Christmas words" is a subject.
  const head = HEAD.exec(rest)?.[0] ?? "", list = readWords(rest.slice(head.length), { spaces: !!head && /[:\n]\s*$/.test(head) });
  if (list.words.length > 2 || list.words.length === 2 && list.words.every(({ clue }) => clue)) return { words: list.words, out: list.out, ...print };
  if (/^(?:words|things) (?:about|from|on|for) /i.test(rest)) return about(rest); if (/^(?:my|our|these|those|the|some|her|his)\b.*\b(?:words?|names?|list|vocabulary|vocab)\b/i.test(rest)) return { own: true };
  return /^ with$/i.test(joint) && /^[\p{L}' -]+ (?:words|things|terms)$/iu.test(rest) ? about(rest) : null;
}
/** @returns {{kind?: "today" | "small" | "medium" | "large", print?: true} | {topic, size?, print?} | {words, out, print?} | {own: true} | null} */
export function parseCrosswordRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 2000 || !kept(NAME.source, "iu").test(raw)) return null;
  const own = ownWish(raw); if (own) return own; if (raw.length > 90 || /\n/.test(raw)) return null;
  const text = raw.toLowerCase().replace(/[‘’]/g, "'"), rest = text.replace(NAME, " "); if (rest === text) return null;
  // "This" and "my" crossword is one on paper: "solve this crossword" is no wish to play.
  if (/\b(?:this|my|your)\b/.test(rest) && /\bsolv/.test(rest)) return null;
  const words = rest.split(/[^\p{L}\p{N}'-]+/u).filter(Boolean); if (!words.every(word => KIND.has(word) || word.split("-").every(part => PLAIN.has(part) || ALSO.has(part)))) return null;
  const kinds = [...new Set(words.map(word => KIND.get(word)).filter(Boolean))];
  const kind = kinds.includes("today") || /\bof the day\b|\bdel día\b|\bdu jour\b|\bdo dia\b/.test(rest) ? "today" : kinds.length > 1 ? undefined : kinds[0]; return kind ? { kind } : {};
}
const STUCK = "If you get stuck, I can show you a letter or a word.";
export const crosswordAnswer = ({ kind, topic, words, own, add, drop, print } = {}) => print && !topic && !words && !kind ? "Here is the crossword for paper. The solution is on a page of its own." : add || drop ? "I made the crossword anew with that." : topic ? "I am writing the crossword now. That takes a moment, and my clues can be wrong."
  : words ? `Here is a crossword from your words. ${STUCK}` : own ? "Write your words on the page, one on each line, and I make a crossword from them."
  : `${{ today: "Here is today's crossword.", small: "Here is a small crossword.", medium: "Here is a medium crossword.", large: "Here is a large crossword." }[kind] ?? "Here is a crossword."} ${STUCK}`;
