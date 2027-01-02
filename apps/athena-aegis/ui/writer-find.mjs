/**
 * WRITER-FIND-1: words in a Word file. Where they stand, what takes their place, and how
 * it is asked for by talking. The places are those of the engine's `acceptedText`, so a
 * word that was struck out with "track changes" is not found. Marks on the pages, the
 * panel and the caret are writer-view.mjs.
 */

/** What Word writes by itself and nobody types: curly quotes, long dashes, spaces that never break. */
import { RegExp } from "./kept-pattern.mjs";
const SAME = new Map([..."‘’‚‛"].map(one => [one, "'"]).concat([..."“”„‟«»"].map(one => [one, '"']), [..."‐‑–—−"].map(one => [one, "-"]), [..."\u00a0\u202f\u2009\u2007\t\n"].map(one => [one, " "]), [["ß", "ss"], ["…", "..."]]));
const plain = (one, loose) => { const same = SAME.get(one) ?? one.toLowerCase(); return loose ? same.normalize("NFD").replace(/\p{M}/gu, "") : same; };
/** The text as it is compared, and for each of its letters the place in the real one. */
export function folded(text, loose = false) {
  if (/^[\x20-\x7e]*$/.test(text)) return { text: text.toLowerCase(), at: null };
  let out = "", from = 0; const at = []; for (const one of text) { const put = plain(one, loose); for (let n = 0; n < put.length; n++) at.push([from, from + one.length]); out += put; from += one.length; } return { text: out, at };
}
/** Chinese, Japanese and Thai put no space between words. */
const LETTER = /[\p{L}\p{N}\p{M}]/u, UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u, joined = (a = "", b = "") => LETTER.test(a) && LETTER.test(b) && !UNSPACED.test(a) && !UNSPACED.test(b);
const placesIn = (paragraphs, want, loose) => {
  const hits = []; paragraphs.forEach((paragraph, block) => { const real = paragraph.acceptedText, { text, at } = folded(real, loose); for (let from = text.indexOf(want); from >= 0; from = text.indexOf(want, from + want.length)) {
    const start = at ? at[from][0] : from, end = at ? at[from + want.length - 1][1] : from + want.length; hits.push({ paragraph, block, start, length: end - start, text: real.slice(start, end), inside: joined(real[start - 1], real[start]) || joined(real[end - 1], real[end]) });
  } }); return hits;
};
/**
 * Every place where the words stand, from the top. Large and small letters are the same, and so are the quotes and
 * dashes Word makes. Accents count ("schon" is not "schön"), unless the words are nowhere with theirs: then `loose`.
 * @param paragraphs of the engine, each with `acceptedText`  @param whole leaves out what stands inside a longer word
 * @returns {{ hits: {paragraph, block: number, start: number, length: number, text: string, inside: boolean}[], loose: boolean }}
 */
export function findWords(paragraphs, words, { whole = false } = {}) {
  const said = String(words ?? "").normalize("NFC").replace(/\s+/g, " ").trim(), only = hits => whole ? hits.filter(({ inside }) => !inside) : hits; if (!said) return { hits: [], loose: false };
  const hits = only(placesIn(paragraphs, folded(said).text, false)); if (hits.length) return { hits, loose: false }; const bare = folded(said, true).text, near = bare ? only(placesIn(paragraphs, bare, true)) : []; return { hits: near, loose: near.length > 0 };
}
/** The place in the engine's own count, where struck out letters count too: one range for each piece. */
export const rangesOf = ({ paragraph, start, length }) => paragraph.acceptedSpans.flatMap(span => { const from = Math.max(start, span.acceptedStart), to = Math.min(start + length, span.acceptedStart + span.length); return from < to ? [{ blockId: paragraph.blockId, start: span.start + from - span.acceptedStart, length: to - from }] : []; });
/** The first place at or after a spot, and the first of all when there is none. */
export const placeAfter = (hits, { block = 0, start = 0 } = {}) => hits.length ? Math.max(0, hits.findIndex(hit => hit.block > block || hit.block === block && hit.start >= start)) : -1;

/** The new words written as the old ones were: "Tenant" becomes "Renter", and "TENANT" "RENTER". Changing only large and small letters is left as typed. */
export function putAs(was, words, sought = "") {
  if (!words || was.toLowerCase() === words.toLowerCase()) return words; const letters = was.replace(/\P{L}/gu, ""), typed = sought.replace(/\P{L}/gu, "");
  if (letters.length > 1 && letters === letters.toUpperCase() && letters !== letters.toLowerCase() && typed !== typed.toUpperCase()) return words.toUpperCase(); return /^\p{Lu}/u.test(was) ? words.replace(/^./u, one => one.toUpperCase()) : words;
}
/** What is changed for one place. A word that is taken out takes the space beside it along. */
export function changeFor({ paragraph, start, length, text, inside }, put) {
  const all = paragraph.acceptedText, end = start + length; if (!put && !inside) { if (/[ \u00a0]/.test(all[start - 1] ?? "") && /^(?:$|[\s.,;:!?)])/.test(all.slice(end, end + 1))) return { blockId: paragraph.blockId, start: start - 1, length: length + 1, expectedText: all.slice(start - 1, end) }; if (!start && all[end] === " ") return { blockId: paragraph.blockId, start, length: length + 1, expectedText: all.slice(start, end + 1) }; }
  return { blockId: paragraph.blockId, start, length, expectedText: text };
}
/** The longer word a place is part of. */
export function wordAround({ paragraph, start, length }) { const all = paragraph.acceptedText; let from = start, to = start + length; while (joined(all[from - 1], all[from])) from--; while (joined(all[to - 1], all[to])) to++; return all.slice(from, to); }
/** The sentence a place stands in, short enough to be read aloud. */
export function lineAround({ paragraph, start, length }, most = 170) {
  const all = paragraph.acceptedText.replace(/[\ufffc\t\n]/g, " "), end = start + length, ends = [...all.matchAll(/[.!?…]["”’)]?\s+(?=["“„(\p{Lu}])/gu)].filter(hit => !/(?:^|\s)(?:\p{Lu}|\d{1,3}|Mr|Mrs|Ms|Dr|St|No|Nr|Art)$/u.test(all.slice(0, hit.index))).map(hit => hit.index + hit[0].length);
  let from = ends.findLast(at => at <= start) ?? 0, to = ends.find(at => at >= end) ?? all.length, cutFrom = false, cutTo = false;
  if (to - from > most) { const room = Math.max(20, Math.floor((most - length) / 2)); if (start - from > room) { from = all.indexOf(" ", start - room) + 1 || start; if (from > start) from = start; cutFrom = true; } if (to - end > room) { to = all.lastIndexOf(" ", end + room); if (to < end) to = end; cutTo = true; } }
  return `${cutFrom ? "… " : ""}${all.slice(from, to).replace(/\s+/g, " ").trim()}${cutTo ? " …" : ""}`;
}
export const atTheEdge = ({ paragraph }) => /\/(?:header|footer)\d*\.xml/i.test(paragraph.blockId);

/* ---- By talking ---- */
const COURTESY = /^(?:(?:hey|ok|okay|so|now|please|then|and|also|athena)[,.! ]+)*(?:(?:can|could|would|will) you (?:please )?|please |i(?:'d| would) like (?:you )?to |i want (?:you )?to |i need to |let's |help me )?/i;
const PAPER = "(?:(?:word )?(?:document|file|doc)|letter|page|text|contract|lease|agreement|paper|report|essay|form|resume)", THERE = `(?: (?:is )?(?:anywhere )?(?:in|on|inside|from) (?:it|here|there|this|(?:the|this|my) (?:whole )?${PAPER})| anywhere| somewhere| at all)`, IT = `(?:it|this|that|he|she|they|(?:the|this|my) ${PAPER})`;
const PART = "(?:the )?(?:parts?|bits?|sections?|paragraphs?|sentences?|lines?|places?|spots?|clauses?|rules?|words?|names?|passages?|phrases?)", ABOUT = "(?:about|on|with|where (?:it|he|she|they) (?:says?|mentions?|talks? about)|that (?:says?|mentions?|talks? about)|saying|for|called)";
const NOT_A_WORD = /^(?:it|that|this|them|me|us|you|out|help|something|anything|someone|somebody|a|an|the|my|next|home|back|sleep|bed|work|time|one|document|file|page|word|words|text)$/i, MINE = /^(?:me|my|our|your|us|his|her|their|some|any) /i;
const bare = words => words.trim().replace(/^["“'](.*)["”']$/s, "$1").trim();
/**
 * @returns {{ words: string, sure: boolean, count?: true } | { step: 1 | -1 } | { go: number | "top" | "end" } | null}
 *  `sure` when it can only be about the document, so that "not there" is an answer
 */
export function findWish(content) {
  const raw = String(content ?? "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim(); if (!raw || raw.length > 140) return null; const text = raw.replace(COURTESY, "").replace(/(?:[,\s]+(?:please|thanks|thank you|athena|for me|now))*[.?!\s]*$/i, "").trim(); let m;
  if (/^(?:(?:find|show(?: me)?|go to|what's) )?(?:the )?next(?: one| (?:match|place|hit|time))?$|^(?:find|show me) (?:another|one more)(?: one| place)?$|^(?:is there )?another one$/i.test(text)) return { step: 1 }; if (/^(?:(?:show(?: me)?|go (?:back )?to) )?(?:the )?previous(?: one| (?:match|place|hit))?$|^(?:the )?one before(?: (?:that|it|this))?$|^(?:go )?back one$/i.test(text)) return { step: -1 };
  if (m = new RegExp(`^(?:go|jump|scroll|turn|take me|show me|open)(?: to| up to| down to)? (?:page (\\d{1,4})|(?:the )?(top|beginning|start|first page)|(?:the )?(?:very )?(end|bottom|last page))(?: of ${IT})?$`, "i").exec(text)) return { go: m[1] ? Number(m[1]) : m[2] ? "top" : "end" };
  const wish = (said, sure, more) => { const words = bare(said.replace(/^(?:(?:the )?(?:word|words|name|phrase) |(?:an?|the) (?=.))/i, "")); return !words || words.length > 80 || NOT_A_WORD.test(words) || !sure && MINE.test(words) ? null : { words, sure, ...more }; };
  if (m = new RegExp(`^how (?:many times|often) (?:(?:does|do|did|has|have) (?:${IT}|i|we|you) (?:say|says|said|mention|mentioned|have|use|used|write|written|wrote|contain|see|find)|do(?:es)?|is|are|did) (.+?)( (?:appear|come up|occur|show up|there|written|mentioned|used|in there))?(${THERE})?$`, "i").exec(text)) return wish(m[1], !!(m[2] || m[3]) || /\bthe (?:word|name|phrase) /i.test(text) || new RegExp(`^how \\S+(?: times)? (?:does|do|did|has|have) (?:${IT}|i|we) `, "i").test(text), { count: true });
  if (m = new RegExp(`^(?:(?:so )?(?:where|what) (?:does|do|did) (?:${IT}|i|we) (?:say|mention|talk about|write|have|use)(?: (?:(?:something|anything) )?about)?|(?:show me|find|look for|take me to|go to|jump to|scroll to) where (?:${IT}|i) (?:says?|mentions?|talks? about|wrote)|(?:does|do|did) (?:${IT}|i|we) (?:say|mention|talk about|contain|have|use|write)(?: (?:anything|something) (?:about|on))?|(?:is|are) there (?:anything|something) (?:about|on)) (.+?)(${THERE})?$`, "i").exec(text)) { if (!/^(?:is|are|do|does|did)\b/i.test(text) || !/^(?:you|i|we)\b/i.test(m[1])) return wish(m[1], !/^(?:do|did) i\b|^(?:is|are) there\b|^(?:does|do) (?:he|she|they|it)\b/i.test(text) || !!m[2] || /^does (?:it|the \w+|this|that) (?:say|mention|talk|contain)/i.test(text)); }
  if (m = new RegExp(`^(?:where(?:'s| is| are)|find|look for|search for|show me|take me to|go to|jump to|scroll to) ${PART} ${ABOUT} (?:the word )?(.+?)(?: (?:is|are))?(${THERE})?$`, "i").exec(text)) return wish(m[1], true);
  if (m = new RegExp(`^(?:search|look through|look in|check) ${IT} for (.+)$`, "i").exec(text)) return wish(m[1], true);
  if (m = new RegExp(`^(?:find|look for|search for|search|locate|jump to|scroll to) (.+?)(${THERE})?$`, "i").exec(text)) return wish(m[1], !!m[2] || /^\w+(?: for| to)? (?:(?:the )?(?:word|words|phrase) |")/i.test(text)); if (m = new RegExp(`^(?:where(?:'s| is| are)|is|are|do you see) (.+?)(${THERE})?$`, "i").exec(text)) return !m[2] && !/^where/i.test(text) ? null : wish(m[1], !!m[2]);
  return null;
}
/** The words as they were said, and then without the ending of "pets" or "payments". */
export const waysToSay = words => { const one = words.replace(/(?<=\p{L}{3})(?:ies|(?<=ss|sh|ch|x)es|(?<!s)s)$/iu, end => /^ies$/i.test(end) ? "y" : ""); return one === words ? [words] : [words, one]; };
/** @param page null where the pages are not those of the paper */
export function foundSaid({ words, line = "", page = null, edge = false, nr = 1, many = 0, count = false }) {
  if (!many) return `I can't find “${words}” in the document.`; const times = many === 1 ? "once" : many === 2 ? "twice" : `${many.toLocaleString("en-US")} times`, where = edge ? "At the edge of the pages" : page ? `On page ${page}` : "It says";
  return `${count ? `“${words}” is in it ${times}. ` : ""}${where}: “${line}”${/[.!?…]$/.test(line) ? "" : "."}${many > 1 ? ` That is ${nr} of ${many.toLocaleString("en-US")}. Say “next” for the next one.` : ""}`;
}
