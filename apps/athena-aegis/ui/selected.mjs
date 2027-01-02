/**
 * SELECT-1: the text the owner has selected in another program. Pure logic:
 * is a question about it, what her model is asked, and what of the answer is
 * the new text.
 */
/** A text that is changed is read and written again in full, so it may be this long, and one that is asked about a little longer. */
import { RegExp } from "./kept-pattern.mjs";
export function tooLong(text, change) {
  const bytes = new TextEncoder().encode(text).length;
  return change ? text.length > 6000 || bytes > 11_000 : bytes > 8000;
}

const flat = text => String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
const plain = words => flat(words).replace(/^(?:(?:hey |ok(?:ay)? )?athena,? )?(?:(?:can|could|would|will) you |i (?:want|need) you to |just |now )*(?:please )?/i, "").replace(/[?.!\s]+$/, "").replace(/,? (?:please|for me|thanks|thank you)$/i, "");

// "It" in "is it going to rain" is not the text, so these are whole sentences.
const TEXT = "(?:this|that|it|these|those|them|(?:this|that|the|my)(?: (?:whole|selected|short|long|highlighted))? (?:text|e-?mail|mail|message|letter|paragraph|sentences?|words?|part|bit|passage|section|selection|note|reply|answer|post|comment|review|caption|article|page|line|list|code|error|clause|contract|recipe|title|headline|quote|word|phrase|grammar|spelling|wording|tone|writing|english)|(?:what|everything) i(?:'ve| have)? (?:selected|highlighted|marked))";
const KIND = "(?:(?:a (?:bit|little|lot|touch) |much )?(?:friendl(?:y|ier)|warmer|nicer|kinder|polite(?:r|ly)?|softer|gentler|calmer)|(?:a (?:bit|little|lot) |much )?less (?:harsh|formal|rude|wordy|aggressive|direct|technical)|(?:more |a bit more |much more |a little more |very )?(?:formal|informal|casual|professional|business-?like|polite|direct|confident|personal|persuasive|convincing|positive|friendly|concise|detailed|precise|natural|fun|funny|exciting|modern|readable|understandable|clear)|(?:a (?:bit|little|lot) |much )?(?:shorter|longer|clearer|simpler|easier(?: to (?:read|understand))?|better|smoother|stronger|funnier|briefer|tighter|crisper|snappier|cleaner)|half as long|shorter|longer)";
const LANGUAGE = "(?:in|into|to) (?:english|spanish|french|german|italian|portuguese|dutch|polish|russian|ukrainian|turkish|arabic|hebrew|hindi|chinese|mandarin|japanese|korean|vietnamese|thai|greek|swedish|norwegian|danish|finnish|czech|hungarian|romanian|indonesian|tagalog|latin|british english|american english)";
const FORM = "(?:in|into|to|as) (?:a |an )?(?:bullet(?: ?points?| list|s)?|(?:numbered |bulleted )?list|table|checklist|steps|paragraphs?|sentences?|one (?:sentence|paragraph|line)|(?:two|three|\\d+) (?:sentences|paragraphs|lines|words)|(?:proper |full |complete )?sentences|poem|haiku|tweet|e-?mail|letter|headline|title|(?:upper|lower|title) ?case|capitals|all caps|(?:the )?(?:past|present|future)(?: tense)?|plain (?:english|language|words)|simple (?:english|words|language))";
const VERB = "(?:fix(?: up)?|correct|check(?: and correct)?|proof ?read|spell ?check|clean(?: up)?|tidy(?: up)?|improve|polish|edit|re-?write|re-?phrase|re-?word|paraphrase|shorten|tighten|trim|condense|simplify|expand|lengthen|format|capitali[sz]e|translate|turn|convert|change|make|put|say|write|soften|tone down|sort|alphabeti[sz]e|number)";
const CHANGE = [
  new RegExp(`^${VERB}(?: ${TEXT})?(?: (?:sound|be|read|look|look like|sound like|seem))?(?: ?(?:,|and|but|then) )?(?: ?${KIND})?(?: (?:and|but|,) ?${KIND})*(?: ${LANGUAGE}| ${FORM})?(?: (?:and|but|then) .{3,80})?$`, "i"),
  new RegExp(`^(?:make|have) ${TEXT} .{3,120}$`, "i"),
  new RegExp(`^(?:clean|tidy|fix|spell|sort) ${TEXT} (?:up|out|check)$`, "i"),
  new RegExp(`^(?:change|turn|replace|swap) .{1,60} (?:to|into|with|for|by) .{1,60} in ${TEXT}$`, "i"),
  new RegExp(`^(?:re-?write|re-?phrase|re-?word|say|put|write|edit|change|translate|turn|convert) ${TEXT}\\b.{0,160}$`, "i"),
  new RegExp(`^(?:fix|correct|check|improve|proof ?read|clean up|polish|simplify) (?:all )?(?:the |my |any |its )?(?:${TEXT}|grammar|spelling|punctuation|typos?|mistakes?|errors?|wording|tone|style|capitali[sz]ation|english|german|spanish|french|italian|portuguese)\\b.{0,80}$`, "i"),
  new RegExp(`^(?:${KIND}|${LANGUAGE}|${FORM})(?:,? (?:and|but) ${KIND})?$`, "i"),
  new RegExp(`^(?:remove|take out|drop|leave out|add|replace|delete) .{2,80} (?:from|in|to) ${TEXT}$`, "i"),
];
const ASK = [
  new RegExp(`^(?:continue|finish|complete|summari[sz]e|sum up|explain|define|describe|analy[sz]e|review|rate|judge|tl;?dr|give me (?:a |the )?(?:summary|gist|key points|main points)(?: of)?|what(?:'s| is| are) (?:the )?(?:point|gist|summary|main (?:points?|idea)|key points|tone|problem|mistake|error|issue|catch) (?:of|in|with)|reply to|answer|respond to|(?:write|draft|give me) (?:me )?(?:a |an )?(?:(?:short|friendly|polite|nice|quick|good|formal|professional) ){0,3}(?:reply|answer|response)(?: to)?|(?:help me )?(?:understand|read|reply to|answer))(?: (?:to )?${TEXT})?(?: .{2,100})?$`, "i"),
  new RegExp(`^(?:what|who|when|where|why|how|which|is|are|was|were|does|do|did|can|could|should|would|has|have)\\b.{0,80}\\b(?:this|these|the (?:text|e-?mail|message|letter|paragraph|sentence|article|contract|clause|error|code|selection))\\b.{0,80}$`, "i"),
  /^(?:what does (?:that|it|he|she|they) mean|what(?:'s| is) (?:that|it)(?: (?:about|mean|supposed to mean))?|is (?:that|it) (?:true|right|correct|ok|okay|good|polite|rude|a scam|spam|a phishing (?:mail|e-?mail)|legit|real)|does (?:that|it) (?:make sense|sound .{2,40}|look .{2,40})|tell me (?:more )?about (?:this|that|it)|anything (?:wrong|missing)(?: (?:in|with) (?:this|that|it))?|any (?:mistakes|errors|typos)(?: (?:in|here)(?: (?:this|that|it))?)?)$/i,
];
const REPLY = /^(?:(?:help me )?(?:reply|answer|respond)|(?:write|draft|give me) .*\b(?:reply|answer|response))\b/i;
// Nothing was said about what to answer.
const BARE = new RegExp(`^(?:help me )?(?:(?:reply|answer|respond)(?: to)?|(?:write|draft|give me) (?:me )?(?:a |an )?(?:(?:short|friendly|polite|nice|quick|good|formal|professional)(?:,| and)? ){0,3}(?:reply|answer|response)(?: (?:to|for))?)(?: ${TEXT})?$`, "i");
// This day and this place are not the text.
const OTHER = /\bthis (?:morning|afternoon|evening|week|weekend|month|year|summer|winter|spring|fall|autumn|time|monday|tuesday|wednesday|thursday|friday|saturday|sunday|computer|pc|laptop|phone|app|program|song|game|house|city|town)\b/i;

// With the menus in another language: the words that ask for a change.
const ABROAD = {
  de: /\b(?:korrigier|verbesser|berichtig|kürz|übersetz|(?:um)?formulier|umschreib|schreib\b.*\bum\b|mach\w*\b.*\b(?:freundlich|höflich|kurz|kürzer|förmlich|einfach|länger|klarer|lockerer))|\b(?:freundlicher|kürzer|höflicher|förmlicher|einfacher|länger|lockerer|klarer)\b|\b(?:auf|ins?) (?:englisch|deutsch|spanisch|französisch|italienisch|portugiesisch)/iu,
  es: /(?:corr[ií]g|corrij|mejora|acort|traduc|tradúc|reescrib|reescríb|reformul|resum[ei]lo en)|\bm[aá]s (?:corto|breve|amable|formal|informal|sencillo|claro|largo|cort[eé]s)\b|\b(?:en|al) (?:inglés|español|francés|alemán|italiano|portugués)/iu,
  fr: /(?:corrig|amélior|raccourci|tradui|réécri|reformul|simplifi)|\bplus (?:court|bref|aimable|poli|formel|simple|clair|long|naturel|chaleureux)\b|\b(?:en|vers l['’]) ?(?:anglais|français|espagnol|allemand|italien|portugais)/iu,
  it: /(?:correg|miglior|accorcia|traduc|riscriv|riformul|semplific)|\bpiù (?:corto|breve|gentile|formale|informale|semplice|chiaro|lungo|cordiale)\b|\bin (?:inglese|italiano|spagnolo|francese|tedesco|portoghese)/iu,
  pt: /(?:corrij|corrig|melhor|encurt|traduz|reescrev|reformul|simplifi)|\bmais (?:curto|breve|gentil|formal|informal|simples|claro|longo|educado)\b|\b(?:em|para o) (?:inglês|português|espanhol|francês|alemão|italiano)/iu,
};

/**
 * Is this about the selected text? `change` says that the text itself is to be
 * different afterwards, so her answer can take its place. `reply`: she writes
 * what goes back to the one who wrote it.
 * @returns {{ change: boolean, reply?: boolean } | null}
 */
export function readAsk(words, code = "en") {
  const text = plain(words); if (!text || text.length > 400) return null;
  if (!OTHER.test(text)) {
    if (ASK[0].test(text)) return REPLY.test(text) ? { change: false, reply: true } : { change: false };
    if (CHANGE.some(ask => ask.test(text))) return { change: true };
    if (ASK.some(ask => ask.test(text))) return { change: false };
  }
  return ABROAD[code]?.test(text) ? { change: true } : null;
}

const HERS = "(?:this|that|it|these|those|them)";
/**
 * "Add this to my shopping list", "remind me about this tomorrow at 9": her own
 * abilities get the selected words in the place of "this". Null when it is not such a sentence.
 */
export function withPicked(words, picked) {
  const text = plain(words), lines = String(picked).split(/\n+/).map(line => line.replace(/^\s*(?:[-*•▪]|\d{1,2}[.)])\s+/, "").trim()).filter(Boolean), one = flat(picked);
  let m = new RegExp(`^(?:add|put|stick|throw|write) ${HERS} (?:(?:up |down )?(?:on|onto|to|in|into)) (.*\\blists?)$`, "i").exec(text);
  if (m && one.length <= 1500) return `add to ${m[1]}: ${lines.join("\n- ").replace(/^/, "\n- ")}`;
  if (one.length > 200) return null;
  if (m = new RegExp(`^remind me (?:about|of|to do|to) ${HERS}\\b(.*)$`, "i").exec(text)) return `remind me${m[1]} about ${one}`;
  if (m = new RegExp(`^remind me (.{2,60}) (?:about|of) ${HERS}$`, "i").exec(text)) return `remind me ${m[1]} about ${one}`;
  if (new RegExp(`^(?:remember|memori[sz]e|note down|keep in mind) ${HERS}$`, "i").test(text)) return `remember that ${one}`;
  if (new RegExp(`^(?:look ${HERS} up|look up ${HERS}|search (?:the (?:web|internet) )?(?:for )?${HERS}|google ${HERS}|search (?:for )?${HERS} (?:online|on the (?:web|internet)))$`, "i").test(text)) return `search the web for ${one}`;
  if (new RegExp(`^(?:where(?:'s| is) ${HERS}|show me (?:where )?${HERS}(?: is)?(?: on (?:the|a) (?:map|globe))|(?:open|show) ${HERS} on (?:the|a) (?:map|globe))$`, "i").test(text) && one.length <= 80) return `show me ${one} on the map`;
  return null;
}

/**
 * "Shorter" is enough for a person. A small model gives the same text back, so it hears what is meant.
 * The foreign words are the bar's buttons with the menus in another language.
 */
const MEANT = [
  [/^(?:make (?:it|this) |a (?:bit|little|lot) |much )*shorter$|^(?:más corto|plus court|kürzer|più corto|mais curto)$/i, "Make it clearly shorter, about half as long. Keep what matters, leave out the rest."],
  [/^(?:make (?:it|this) |a (?:bit|little|lot) |much )*(?:friendlier|friendly|nicer|kinder|warmer)$|^(?:más amable|plus aimable|freundlicher|più gentile|mais gentil)$/i, "Make it friendlier: say the same in warm and polite words."],
  [/^(?:correct|fix|check|proof ?read) (?:it|this)$|^(?:correct|proof ?read|corregirlo|corriger|korrigieren|correggilo|corrigir)$/i, "Correct it the way a strict language teacher would: spelling, mixed-up words, verb forms, pronouns, capital letters and punctuation. Every sentence must be good standard language afterwards. Do not change the tone and do not add anything. A number stays as it is written: 9 stays 9."],
];
// Program text: a language teacher has nothing to say about it.
const CODE = /^\s*(?:def|function|const|let|var|SELECT|#include)\b.*[(){}=;<*]|^\s*(?:for|while|if)\b ?(?:\(.*\)\s*\{?$|.* in \w+\(|.*[=<>].*:\s*$)|\)\s*;\s*$|\{\s*$|^\s*[\w.]+ = .*;\s*$|=> ?[\w({]|<\/\w+>/m;
function meant(words, picked) {
  if (CODE.test(picked) && /^(?:correct|fix|check|clean up)\b/i.test(plain(words))) return "Correct the mistakes in this code, so that it runs. Keep its names, its indentation and its comments. No code fence.";
  const text = plain(words), known = MEANT.find(([said]) => said.test(text)); if (known) return known[1];
  return new RegExp(`^${KIND}(?:,? (?:and|but) ${KIND})?$`, "i").test(text) ? `Make it ${text.toLowerCase()}.` : flat(words);
}
/** What her model is asked. The text is marked as text: nothing in it is a request. */
export function forPicked(words, picked, { change = false, reply = false } = {}) {
  const text = `The text, between the marks:\n<<<\n${picked}\n>>>\n`;
  if (change) return `${text}\nWhat to do with it: ${meant(words, picked)}\n\nChange only what that asks for and keep the meaning, the names, the numbers and the line breaks. Keep the language of the text unless another one is asked for. Answer with the finished text only: no introduction, no quotation marks around it, no comment after it.`;
  if (reply) return `${text}\nI received this message. ${flat(words)}: write what I send back, in my name and in the language of the message. It goes to the person who wrote the message, so greet them by the name it is signed with, never by the name it greets. Answer with the finished reply only, without a comment before or after it. ${BARE.test(plain(words)) ? "I haven't told you what to answer, so thank them for the message and say that I will look into it and get back to them; agree to nothing and confirm nothing." : "Say what I told you to say and add no promise of your own."} Sign with my name if the message calls me by it, and with no name if it doesn't.`;
  return `${text}\nI selected this text on my screen; it is not a file. My question about it: ${flat(words)}\n\nAnswer in a few plain sentences, from the text and from what you know about the subject.`;
}

const QUOTES = [["“", "”"], ["\"", "\""], ["„", "“"], ["«", "»"], ["'", "'"]];
/** An answer without the line that hands it over and the offer that follows it. */
export function withoutTalk(answer, before = "") {
  let text = answer;
  // "Here's a friendlier version:" on a line of its own, unless the text began like that.
  const first = /^([^\n]{0,140}):\s*\n+/.exec(text);
  if (first && !flat(before).toLowerCase().startsWith(flat(first[1]).toLowerCase()) && /^(?:sure|certainly|of course|absolutely|okay|here(?:'s| is| are|’s)|the (?:corrected|revised|finished|rewritten|translated|new|shorter|friendlier)|(?:corrected|revised|finished|rewritten|translated|translation|new|shorter|friendlier|improved)\b|hier (?:ist|sind)|aquí|voici|ecco|aqui)/i.test(first[1])) text = text.slice(first[0].length).trim();
  // And what she offers afterwards.
  const parts = text.split(/\n{2,}/); if (parts.length > 1 && !flat(before).toLowerCase().includes(flat(parts.at(-1)).toLowerCase().split(" ").slice(0, 3).join(" ")) && /^(?:let me know|i (?:changed|corrected|fixed|made|kept|replaced|removed|hope)|would you like|do you want|if you(?:'d| would) like|feel free|changes(?: made)?:|\(?note:|---)/i.test(parts.at(-1).replace(/^[*_]+/, ""))) text = parts.slice(0, -1).join("\n\n").replace(/\n+-{3,}\s*$/, "").trim();
  return text;
}
/** The new text out of her answer, without what a small model likes to say around it. */
export function newText(answer, before = "", reply = false) {
  let text = String(answer ?? "").replace(/\r\n/g, "\n").trim();
  const fence = /^(?:[^\n]{0,120}:\s*\n+)?```[\w-]*\n([\s\S]*?)\n?```\s*(?:\n[\s\S]{0,300})?$/.exec(text); if (fence && !before.includes("```")) text = fence[1].trim();
  text = text.replace(/^<<<\s*\n?/, "").replace(/\n?\s*>>>$/, "").trim();
  text = withoutTalk(text, before);
  // A reply signed with a name nobody gave her.
  const name = /\n[ \t]*(\p{Lu}[\p{L}.'-]+(?: \p{Lu}[\p{L}.'-]+){0,2})$/u.exec(text);
  if (reply && name && !flat(before).toLowerCase().includes(name[1].toLowerCase())) text = text.slice(0, name.index).trimEnd();
  if (reply) text = text.replace(/\n[ \t]*\[[^\]\n]{2,30}\]$/, "").trimEnd();
  const had = QUOTES.some(([open, close]) => before.trim().startsWith(open) && before.trim().endsWith(close));
  if (!had) for (const [open, close] of QUOTES) if (text.length > 2 && text.startsWith(open) && text.endsWith(close) && !text.slice(1, -1).includes(open)) { text = text.slice(1, -1).trim(); break; }
  // Stars around words are for a chat, not for a mail.
  if (!/\*\*/.test(before)) text = text.replace(/\*\*([^*\n]+)\*\*/g, "$1");
  if (!/^#/m.test(before)) text = text.replace(/^#{1,6} /gm, "");
  return text;
}
