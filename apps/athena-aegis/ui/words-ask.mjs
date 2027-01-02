/**
 * DICTIONARY-1: when the meaning, the likes or the opposite of a word is asked
 * for, and what she says. The answer is put together from the dictionary; a
 * word that is not in it goes on to her model. Pure words, no DOM.
 */
import { RegExp } from "./kept-pattern.mjs";
import { KINDS } from "./words-book.mjs";
import { parseWordMore } from "./words-more.mjs";

const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|athena)[,.! ]+)*(?:(?:can|could|would|will) you (?:please )?|please |i(?:'d like| want| need) (?:to know |you to )?)?/i;
const WORD = "(?:the |a |an )?(?:(?:english )?(?:word|term|phrase|expression)s? )?(.{1,48}?)";
const ASK = "(?:(?:what(?:'s| is| are| would be)|whats|tell me|give me|find(?: me)?|show me|look up|suggest|name|do you know|i need|is there) )?(?:me )?(?:(?:the|a|an|another|some|any|a few|one|two|three|four|five|ten|\\d{1,2}|good|better) ){0,3}";
const FORMS = [
  ["meaning", `define ${WORD}`], ["meaning", `(?:look up|find|check|search(?: for)?) ${WORD} in (?:the|a|your|my) dictionary`],
  ["meaning", `(?:(?:what(?:'s| is)|whats|tell me|give me|find|look up) )?(?:(?:the|a) )?(?:dictionary )?(?:definition|meaning) (?:of|for) ${WORD}`],
  ["meaning", `what(?: does|'s| do|s) ${WORD} means?`], ["meaning", `what is meant by ${WORD}`], ["meaning", "(.{2,30}?) (?:definition|dictionary definition|meaning)"], ["meaning", "(.{2,30}?) in the dictionary"],
  ["like", `${ASK}(?:synonyms?|syn[ao]nyms?) (?:for|of|to) ${WORD}`], ["like", `${ASK}(?:(?:other|another|better|different|similar|nicer|fancier|stronger|simpler) )(?:words?|terms?) (?:for|to|than|like) ${WORD}`],
  ["like", `${ASK}words? (?:like|similar to|that means? (?:the same (?:thing )?as|about the same as)|close to) ${WORD}`], ["like", "(.{2,30}?) (?:synonyms?|thesaurus)"], ["like", `(?:look up|find|check) ${WORD} in (?:the|a|your|my) thesaurus`],
  ["against", `${ASK}(?:opposites?|antonyms?) (?:of|for|to) ${WORD}`], ["against", "(?!(?:the|an?|its|and) )(.{2,30}?) (?:antonyms?|opposites?)"],
].map(([want, form]) => [want, new RegExp(`^${form}$`, "i")]);
/** Points back into the chat, asks for more than a word, or wants another language. */
const MORE = /\b(?:it|its|that|this|these|those|they|them|their|he|she|him|his|her|hers|here|there|me|my|mine|our|ours|us|we|you|your|yours|i|if|when|why|how|who|what|which|because|versus|vs|in|on|at|from|with|between|about|spanish|french|german|italian|portuguese|latin|japanese|dreams?)\b|\s(?:name|song|movie|film|lyrics?|book|emoji|error|code|tattoo|flag|symbol|sign)$|[\d:;,/\\<>{}()[\]=+*#@&%$€£?!_~|]/i;
const NOT_THESE = /^(?:life|the universe|(?:my |a )?name|word|a word|meaning|christmas|existence)$/i;
/** Words with a newer meaning that this dictionary does not have. "Define slay" still opens it; "what does slay mean" is for her model. */
const TODAY = new Set("slay cap lit ghosting ghosted ghost tea salty goat bet fire drip flex extra shade basic based cringe mid dope sick sus stan ship snatched thirsty savage vibe vibes vibing woke karen simp boomer ate serve serving receipts clout cooked cooking rizz fam bae ick troll trolling cancel canceled cancelled catfish catfishing gaslight gaslighting gaslit burner lowkey highkey dead bussin hits era delulu glazing aura chat ratio crypto stream streaming cloud cookie cookies viral meme block feed handle tag thread story reel snap spam bot prompt token".split(" "));

/** @returns {{want: string, word: string} | null} `want` is "meaning", "like" or "against", or one of words-more.mjs */
export function parseWordRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 120 || /\n/.test(raw)) return null;
  const text = raw.replace(/[‘’]/g, "'").replace(START, "").replace(/(?:[,\s]+(?:please|thanks|thank you|athena|for me|in english|exactly|really|actually))*[.?!\s]*$/i, "").replace(/\s+/g, " ");
  const more = parseWordMore(text); if (more) return more;
  // "What does the song mean" is about one that was heard, not about the word.
  if (/^what(?:'s| does) the (?!(?:english )?(?:word|term|phrase|expression|meaning|definition|opposite|antonym|synonym)s?\b)/i.test(text)) return null;
  for (const [want, form] of FORMS) {
    const hit = form.exec(text); if (!hit) continue;
    const word = hit[1].replace(/["“”]/g, "").replace(/^'(.+)'$/, "$1").replace(/ (?:exactly|really|actually|even)$/i, "").trim();
    if (!/^[\p{L}][\p{L}' .-]*$/u.test(word) || word.split(" ").length > 4 || MORE.test(word) || NOT_THESE.test(word)) return null;
    // "Define" is asked of a dictionary. The rest may mean the word of today.
    if (want === "meaning" && !/^(?:define|look up|find|check)|definition|dictionary/i.test(text) && TODAY.has(word.toLowerCase())) return null;
    return { want, word };
  }
  return null;
}

const list = words => words.join(", ");
const cut = text => { const short = text.split(/; |\s\(/)[0]; return short.length > 12 ? short : text; };
const example = (part, sense) => (sense.e ?? []).find(each => each.toLowerCase().includes(part.w.toLowerCase().slice(0, Math.max(3, part.w.length - 1))));
const all = (parts, key) => parts.flatMap(part => part.s.map(sense => ({ part, sense, words: sense[key] ?? [] }))).filter(each => each.words.length);
/** Those of the main kind of word, or of any when that has none. */
const mainly = (parts, key) => { const own = all(parts, key).filter(each => each.part === parts[0]); return own.length ? own : all(parts, key); };

/** Whether the word in the book can be the one that was meant: "ai" is a sloth only to a scientist, and "AI" there is an army office. */
function sure(found, typed) {
  const word = String(typed).trim();
  if (/^[\p{L}.]{1,5}$/u.test(word) && found.parts.some(part => /^[A-Z.]{2,}$/.test(part.w) && part.w.length <= 6)) return false;
  return word.length > 1;
}

/**
 * What she says, or null when the book has nothing that helps.
 * @param found what createBook().find gave for the word
 */
export function wordAnswer({ want, word }, found) {
  if (!found || !sure(found, word)) return null;
  // "Polish" is no part of "polish"; the page has both.
  const { form } = found, parts = found.parts.filter(part => part.w === found.word), name = `**${found.word}**`, from = form ? `“${word}” is a form of ${name}. ` : "";
  if (want === "like") {
    const same = mainly(parts, "s"), near = mainly(parts, "n"), groups = [], seen = new Set();
    for (const { part, sense } of [...same, ...near].sort((a, b) => a.part.s.indexOf(a.sense) - b.part.s.indexOf(b.sense))) {
      const words = [...(sense.s ?? []), ...(sense.n ?? [])].filter(each => !seen.has(each.toLowerCase())).slice(0, 7);
      for (const each of words) seen.add(each.toLowerCase());
      if (words.length && !groups.some(group => group.sense === sense)) groups.push({ part, sense, words });
      if (groups.length === 4) break;
    }
    if (!groups.length) return null;
    if (groups.length === 1) return `${from}Other words for ${name}: ${list(groups[0].words)}.`;
    return `${from}Other words for ${name}, by what it means:\n\n${groups.map(({ sense, words }) => `- **${list(words)}**: ${cut(sense.d)}`).join("\n")}`;
  }
  if (want === "against") {
    const direct = mainly(parts, "o"), groups = [], seen = new Set();
    for (const { sense, words } of direct) { const fresh = words.filter(each => !seen.has(each.toLowerCase())); for (const each of fresh) seen.add(each.toLowerCase()); if (fresh.length) groups.push({ sense, words: fresh }); if (groups.length === 4) break; }
    if (groups.length === 1) return `${from}The opposite of ${name} is **${groups[0].words.join("** or **")}**.`;
    if (groups.length) return `${from}The opposite of ${name} depends on what you mean:\n\n${groups.map(({ sense, words }) => `- **${list(words)}**, when it means: ${cut(sense.d)}`).join("\n")}`;
    const far = mainly(parts, "f")[0]; if (far) return `${from}The nearest to an opposite of ${name} is **${far.words.join("** or **")}**.`;
    return null;
  }
  const lines = [], shown = parts.slice(0, 3);
  shown.forEach((part, at) => {
    const senses = part.s.slice(0, at ? 1 : 3), kind = KINDS[part.p], marks = sense => sense.l?.length ? ` (${list(sense.l)})` : "", told = sense => { const said = example(part, sense); return `${sense.d}${marks(sense)}${said ? `. For example: “${said}”` : ""}`; };
    lines.push(senses.length === 1 ? `**${part.w}**, ${kind}: ${told(senses[0])}` : `**${part.w}**, ${kind}:\n\n${senses.map((sense, no) => `${no + 1}. ${told(sense)}`).join("\n")}`);
  });
  const first = parts[0].s[0], close = [...(first.s ?? []), ...(first.n ?? [])].slice(0, 5), end = [];
  if (close.length) end.push(`Similar: ${list(close)}.`); if (first.o?.length) end.push(`Opposite: ${list(first.o)}.`);
  const left = parts.reduce((sum, part) => sum + part.s.length, 0) - shown.reduce((sum, part, at) => sum + Math.min(part.s.length, at ? 1 : 3), 0);
  if (left > 0) end.push(`The Dictionary page has ${left === 1 ? "one more meaning" : `${left} more meanings`}.`);
  return `${from.trim()}${from ? "\n\n" : ""}${lines.join("\n\n")}${end.length ? `\n\n${end.join(" ")}` : ""}`;
}
