/**
 * WORDS-MORE-1: the other things people ask a dictionary: what rhymes, how many
 * syllables, more than one of it, the past, how it is said and spelled, what kind
 * of word it is, and a sentence with it. A small model does not hear words, so it
 * makes these up. What is not known here goes on to her. Pure words, no DOM.
 */
import { RegExp } from "./kept-pattern.mjs";
import { KINDS } from "./words-book.mjs";
import { counts, saidAs } from "./words-sound.mjs";
import { pluralOf, singleOf, stepsOf, verbOf } from "./words-forms.mjs";

const THE = "(?:the )?(?:(?:english )?(?:word|term|verb|noun|adjective|name) )?", X = `${THE}(.{1,48}?)`, IS = "(?:(?:what|which)(?:'s| is| are|s)? |tell me |give me |do you know )?(?:the )?(?:correct |right |proper )?";
const FORMS = [
  ["rhyme", `(?:what|which)(?: other)?(?: words?)?(?: that)? (?:rhymes?|would rhyme|can rhyme) with ${X}`], ["rhyme", `what (?:does|do|can|could|would) (?:you |i )?${X} rhyme with`], ["rhyme", `what (?:can|could|do|would) (?:you|i) rhyme with ${X}`],
  ["rhyme", `(?:(?:what are|what's|what is|give me|find(?: me)?|tell me|show me|list|suggest|name|think of|do you know|i need|is there|are there) )?(?:(?:a|an|some|any|all|the|more|a few|few|good|\\d{1,2}|one|two|three|four|five|ten) ){0,3}(?:words?|something|anything|rhymes?)(?: (?:that|which))?(?: (?:rhymes?|rhyming|will rhyme))? (?:with|for|to) ${X}`],
  ["count", "(?:how many|count(?: the)?|number of|what(?:'s| is) the number of) syllables?(?: (?:are|is))?(?: there)? ?(?:in|of|does|do|for|has|have) (?:the )?(?:(?:word|name|phrase|sentence|line|words) )?([^\\n]{1,120}?)(?: (?:have|has|contain|got))?"], ["count", `how many syllables (?:is|are) ${X}`], ["count", `(?:the )?syllable(?:s| count) (?:in|of|for) ${X}`],
  ["plural", `${IS}plural(?: form| version)? (?:of|for) ${X}`], ["plural", `how (?:do|would) (?:you|i) (?:say|write|spell|make) ${X} (?:(?:in|as) )?(?:the |a )?plural`], ["plural", `what (?:do you call|is|are|do you say for) more than one ${X}`], ["plural", `(.{2,30}?) plural(?: form)?`],
  ["single", `${IS}singular(?: form| version)? (?:of|for) ${X}`], ["single", `what (?:do you call|is) (?:just |only )?one of (?:the )?(.{2,30}?)`], ["single", `(.{2,30}?) singular(?: form)?`],
  ["done", `${IS}past participle(?: form)? (?:of|for) ${X}`], ["done", "(.{2,30}?) past participle"],
  ["past", `${IS}(?:simple )?past(?: tense)?(?: form| version)? (?:of|for) ${X}`], ["past", `how (?:do|would) (?:you|i) (?:say|write|put) ${X} in (?:the )?past(?: tense)?`], ["past", "(.{2,30}?) (?:in (?:the )?)?past tense"],
  ["steps", `${IS}(?:comparative|superlative)(?: and superlative)?(?: form)? (?:of|for) ${X}`],
  ["say", `how (?:do|would|should|to|can|does)(?: (?:you|i|we|people|one|they|someone))? (?:pronounce|enunciate) ${X}`], ["say", `how (?:is|are|was) ${X} (?:pronounced|said)`], ["say", `${IS}(?:way to (?:say|pronounce)|pronunciation (?:of|for)) ${X}`], ["say", `how (?:do|should|would) (?:you|i|we) say (?:the word (.{1,48}?)|${X} (?:correctly|properly|right|out loud))`], ["say", `pronounce ${X}`], ["say", "(.{2,30}?) pronunciation"],
  ["spell", `how (?:do|would|should|to|does)(?: (?:you|i|we|u|one))? spell ${X}`], ["spell", `spell(?: out)? ${X}`], ["spell", `how(?:'s| is) ${X} (?:spelled|spelt)`], ["spell", `${IS}spelling (?:of|for) ${X}`],
  ["use", `(?:(?:please )?(?:use|put)|can you use) ${X} in a (?:short |simple |full )?sentence`], ["use", `(?:(?:give me|show me|write|make|what(?:'s| is)) )?(?:an? |some )?(?:example |sample )?sentences? (?:with|using|for|that uses?) ${X}`], ["use", "(.{2,30}?) in a sentence"],
  ["kind", `what (?:part of speech|(?:kind|type|sort) of word) (?:is|are) ${X}`], ["kind", `is ${X} an? (?:noun|verb|adjective|adverb)(?:(?:,| or)+ an? (?:noun|verb|adjective|adverb))*`],
].map(([want, form]) => [want, new RegExp(`^${form}$`, "i")]);
/** These point at something in the chat, not at a word. */
const BACK = /^(?:it|this|that|these|those|them|they|one|each|my name|your name|you|me|he|she|something|anything|everything|here|there|check|checker|name|word|words|text|sentence|poem|song|rap)$/i;
const SOUND_ONLY = /^(?:you|me|he|she|here|there|one|name|word|words|song|each|poem|text|rap)$/i;
const ANOTHER = /\b(?:in|into) (?:spanish|french|german|italian|portuguese|latin|japanese|chinese|korean|greek|russian|arabic|hebrew|polish|dutch|swedish|british|american|australian)\b/i;

/** Words by their letters: "five letter words starting with qu", "unscramble tca". A small model cannot spell, so it makes words up. */
const SIZES = ["two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], SIZE = `(?:(${SIZES.join("|")}|\\d{1,2})[- ]letters? )?`, LIKE = "(?:(?:what are|what's|what is|give me|find(?: me)?|tell me|show me|list|name|think of|do you know|i need|are there) )?(?:(?:a|an|some|any|all|the|more|a few|few|good|common|\\d{1,2}|three|five|ten) ){0,3}";
const LETTERS = [
  ["starts", new RegExp(`^${LIKE}${SIZE}words? (?:that |which )?(?:starts?|starting|begins?|beginning) (?:with|in|on) (?:the )?(?:letters? )?["“']?(\\p{L}{1,6})["”']?$`, "iu")],
  ["ends", new RegExp(`^${LIKE}${SIZE}words? (?:that |which )?(?:ends?|ending) (?:with|in|on) (?:the )?(?:letters? )?["“']?(\\p{L}{1,6})["”']?$`, "iu")],
  ["mixed", /^(?:()(?:unscramble|unjumble|descramble)(?: (?:the )?(?:letters|word))?|(?:(?:what(?:'s| is| are)|give me|find|tell me) )?(?:the |an |some )?()anagrams? (?:of|for)) (?:the word )?["“']?((?:\p{L}[ ,-]+){2,}\p{L}|\p{L}{3,12})["”']?$/iu],
  ["made", /^(?:what |which )?()(?:other )?words (?:can|could) (?:i|you|we|be) (?:make|spell|form|made) (?:from|with|out of|of|using) (?:the )?(?:letters |word )?["“']?((?:\p{L}[ ,-]+){2,}\p{L}|\p{L}{3,12})["”']?$/iu],
];
function byLetters(text) {
  for (const [want, form] of LETTERS) {
    const hit = form.exec(text); if (!hit) continue; const word = hit.at(-1).replace(/[ ,-]+/g, "").toLowerCase(), size = hit[1] ? SIZES.indexOf(hit[1].toLowerCase()) + 2 || Number(hit[1]) : 0;
    // "Words that start with vowels" is another question.
    if (/^(?:it|this|that|these|them|the|a?vowels?|same|my|your)$/.test(word) && want !== "starts" || /^(?:vowels?|same|each|every)$/.test(word)) return null;
    return { want, word, ...(size > 1 ? { size } : {}) };
  }
  return null;
}

/** @param text the question without greetings, thanks and its last sign, as words-ask.mjs makes it */
export function parseWordMore(text) {
  if (ANOTHER.test(text)) return null;
  const spelled = byLetters(text); if (spelled) return spelled;
  for (const [want, form] of FORMS) {
    const hit = form.exec(text); if (!hit || want === "rhyme" && !/rhym/i.test(text)) continue;
    const marked = /["“”]/.test(text) || /\bthe (?:word|verb|noun|name)\b/i.test(text);
    let word = (hit[1] ?? hit[2]).replace(/["“”]/g, "").replace(/^'(.+)'$/, "$1").replace(/[,.!?;:]+$/, "").replace(want === "past" || want === "done" ? /^to /i : /^$/, "").replace(want === "rhyme" || want === "count" ? /^$/ : /^(?:an? )/i, "").trim();
    if (!/^\p{L}[\p{L}' ,.!?;-]*$/u.test(word)) return null;
    const many = word.split(/\s+/).length;
    if (!marked && BACK.test(word) && !((want === "rhyme" || want === "count" || want === "spell") && SOUND_ONLY.test(word))) return null;
    if (want === "count") { if (many > 24 || !marked && /^(?:a|an|this|that|my|your|each|every|the) (?!.* .* )/i.test(`${word} `)) return null; return { want, word }; }
    if (/[,.!?;]/.test(word) || !marked && /\b(?:this|that|these|those|it|my|your|his|her|their|our|and|or|with|which|who)\b/i.test(word) && many > 1) return null;
    // "What rhymes with Christmas tree" is about the tree.
    if (want === "rhyme" && many > 1) { if (many > 4) return null; word = word.split(/\s+/).at(-1); }
    if (word.split(/\s+/).length > (want === "plural" ? 3 : 2)) return null;
    return { want, word };
  }
  return null;
}

const RUDE = new Set(["vulgar", "offensive", "can be insulting"]), DONE_FIRST = "after “have”";
const either = words => words.map(each => `**${each}**`).join(" or ");
const few = (list, most) => list.slice(0, most).map(each => each.word).join(", ");
const count = n => `${n} syllable${n === 1 ? "" : "s"}`;
const letters = word => `${word[0].toUpperCase()}${word.slice(1)}: ${word.toUpperCase().replace(/[^\p{L}' -]/gu, "").split(" ").map(part => part.replace(/[-']/g, "").split("").join("-")).join(", ")}.`;
/** Whether a verb has its weight at the end, so that its last letter is doubled: "permitted", not "visited". */
export async function weightAtEnd(word, says, book) {
  if (!says) return undefined;
  const last = says.map(sounds => sounds.findLast(sound => /\d$/.test(sound))?.at(-1)); if (last.includes("1")) return true;
  return last.includes("2") && !!(await book.find(`${word}${word.at(-1)}ed`))?.form;
}
/** The other forms of a word, for its page: [["verb", "swims, swimming, swam, swum"]]. */
export async function formsOf(found, says, book) {
  const out = [];
  for (const kind of new Set(found.parts.filter(part => part.w === found.word).map(part => part.p))) {
    if (kind === "n" && !/ /.test(found.word)) { const plural = pluralOf(found.word); if (plural.words.length && !plural.many && found.word === found.word.toLowerCase()) out.push([KINDS.n, plural.words.join(", ")]); }
    if (kind === "v" && !/[ -]/.test(found.word)) { const verb = verbOf(found.word, await weightAtEnd(found.word, says, book)); if (verb) out.push([KINDS.v, [...new Set([verb.s, verb.ing, ...(verb.special ? [] : [...verb.past, ...verb.done])])].join(", ")]); }
  }
  // "Swims" is the verb and the noun; once is enough.
  return out.filter(([kind, words]) => kind !== KINDS.n || !out.some(([other, all]) => other === KINDS.v && all.startsWith(`${words},`)));
}

/**
 * What she says, or null when this is for her model.
 * @param book what createBook gives
 * @param sounds what createWordSounds gives
 * @returns {Promise<{reply: string, word?: string} | null>} `word` is where the Dictionary page opens
 */
export async function moreAnswer({ want, word, size = 0 }, book, sounds, { child = false } = {}) {
  if (want === "starts" || want === "ends") {
    const fits = want === "starts" ? each => each.startsWith(word) : each => each.endsWith(word), words = await sounds.spelled(each => each !== word && fits(each) && (size ? each.length === size : each.length > 2), size ? 20 : 15);
    const what = `${size ? `${SIZES[size - 2] ?? size}-letter ` : ""}word`; return { reply: words.length ? `${size ? `${what[0].toUpperCase()}${what.slice(1)}s` : "Words"} that ${want.slice(0, -1)} with **${word}**: ${words.join(", ")}.` : `I know no everyday ${what} that ${want} with **${word}**.`, word: "" };
  }
  if (want === "mixed" || want === "made") {
    const sorted = each => [...each].sort().join(""), key = sorted(word), whole = (await sounds.spelled(each => each.length === word.length && each !== word && sorted(each) === key, 12)).map(each => `**${each}**`);
    const inside = each => { let left = word; for (const letter of each) { if (!left.includes(letter)) return false; left = left.replace(letter, ""); } return true; };
    const small = want === "made" || !whole.length ? await sounds.spelled(each => each.length < word.length && each.length > (word.length > 4 ? 2 : 1) && inside(each), 400) : [], shorter = small.sort((a, b) => b.length - a.length).slice(0, 16);
    const all = whole.length ? `With all the letters: ${whole.join(", ")}.` : "", some = shorter.length ? `${whole.length ? "Shorter ones" : "No word I know uses all the letters. Shorter ones"}: ${shorter.join(", ")}.` : "";
    return { reply: want === "mixed" && whole.length ? `**${word.toUpperCase()}** makes ${whole.length > 1 ? `${whole.slice(0, -1).join(", ")} and ${whole.at(-1)}` : whole[0]}.` : [all, some].filter(Boolean).join("\n\n") || `I know no everyday word made from **${word.toUpperCase()}**.`, word: "" };
  }
  const found = want === "count" ? null : await book.find(word), name = `**${word}**`, page = found?.word, has = kind => !!found?.parts.some(part => part.w === found.word && part.p === kind);
  if (child && found?.parts.some(part => part.s?.some(sense => sense.l?.some(mark => RUDE.has(mark))))) return null;
  const give = reply => ({ reply, word: page });
  if (want === "rhyme") {
    const { full, close } = await sounds.rhymes(word) ?? {}; if (!full) return null;
    const groups = [["One syllable", 1, 14], ["Two syllables", 2, 10], ["Three or more", 3, 8]].map(([title, n, most]) => [title, few(full.filter(each => (n === 3 ? each.count >= 3 : each.count === n)), most)]).filter(([, words]) => words);
    const near = full.length < 6 && close.length ? few(close, 10) : "";
    if (!full.length) return near ? give(`No word in my dictionary rhymes fully with ${name}. These come close: ${near}.`) : give(`No word in my dictionary rhymes with ${name}, not even nearly.`);
    const main = groups.length === 1 || full.length < 6 ? `Rhymes with ${name}: ${few(full, 14)}.` : `Rhymes with ${name}:\n\n${groups.map(([title, words]) => `- **${title}:** ${words}`).join("\n")}`;
    return give(`${main}${near ? `\n\nClose, but not a full rhyme: ${near}.` : ""}`);
  }
  if (want === "count") {
    const words = word.replace(/[,.!?;]/g, " ").split(/\s+/).filter(Boolean), all = await Promise.all(words.map(each => sounds.says(each))); if (!all.length || all.some(each => !each)) return null;
    if (words.length === 1) {
      const can = counts(all[0]), said = saidAs(all[0]);
      if (can.length > 1) { const ways = can.map(n => saidAs(all[0].filter(sounds => counts([sounds])[0] === n))[0]); return { reply: `${name} has **${can.join(" or ")} syllables**, by how you say it: ${ways.join(" or ")}.`, word }; }
      return { reply: `${name} has **${count(can[0])}**: ${said[0]}.`, word };
    }
    const each = all.map(says => counts(says)), total = each.reduce((sum, can) => sum + can.at(-1), 0), loose = words.filter((_, at) => each[at].length > 1);
    return { reply: `**${count(total)}** in all: ${words.map((one, at) => `${one} ${each[at].at(-1)}`).join(", ")}.${loose.length ? ` ${loose.map(one => `“${one}”`).join(" and ")} can also be said shorter.` : ""}`, word: "" };
  }
  if (want === "say") {
    const says = await sounds.says(word);
    if (!says) { const each = / /.test(word) ? await Promise.all(word.split(/\s+/).map(one => sounds.says(one))) : [null]; return each.every(Boolean) ? give(`${name} is said **${each.map(one => saidAs(one)[0]).join(" ")}**. The parts in capitals are the strongest.`) : null; }
    const ways = saidAs(says); return give(ways.length > 1 ? `${name} is said **${ways[0]}** or **${ways[1]}**.` : `${name} is said **${ways[0]}**.${counts(says)[0] > 1 ? " The part in capitals is the strongest." : ""}`);
  }
  if (want === "spell") {
    if (/ /.test(word)) return found && !found.form ? give(letters(found.word)) : null;
    if (found) { const own = found.form ? word.toLowerCase() : found.word; return own.length < 2 ? null : give(letters(own)); }
    if (await sounds.says(word)) return give(letters(word.toLowerCase()));
    // A name may be right as it stands, so only a word in small letters is mended.
    const [best, ...rest] = word === word.toLowerCase() ? await book.near(word, 3) : []; if (!best || / /.test(best)) return null;
    return { reply: `“${word}” is not in my dictionary. The closest is **${best}**: ${letters(best).split(": ")[1]}${rest.length ? ` It could also be ${rest.join(" or ")}.` : ""}`, word: best };
  }
  if (want === "plural") {
    const one = singleOf(word) ?? (found?.form && !has("v") && has("n") && pluralOf(found.word).words.includes(found.form) ? found.word : null);
    const plural = pluralOf(word); if (one && !(plural.same)) return give(`${name} is already the plural. One of them is a **${one}**.`.replace(/a \*\*(?=[aeiou])/, "an **"));
    if (!has("n") && !plural.none && !plural.many || found?.form) return null;
    if (plural.none) return give(`${name} has no plural in everyday English. For more of it, say “some ${word.toLowerCase()}”.`);
    if (plural.many) return give(`${name} is already a plural.${/^(?:clothes|thanks|cattle|police|people)$/i.test(word) ? "" : ` For one, say “a pair of ${word.toLowerCase()}”.`}`);
    const [first, ...rest] = plural.words, also = rest.length ? ` ${rest.map((each, at) => `“${at ? each : each[0].toUpperCase() + each.slice(1)}”`).join(" and ")} ${rest.length > 1 ? "are" : "is"} also used.` : "";
    return give(plural.same ? `The plural of ${name} is the same: **${first}**.${also}` : `The plural of ${name} is **${first}**.${also}`);
  }
  if (want === "single") {
    const one = singleOf(word) ?? (found?.form && has("n") ? found.word : null); if (one) return give(`The singular of ${name} is **${one}**.`);
    return pluralOf(word).same ? give(`The singular of ${name} is the same: **${word.toLowerCase()}**.`) : null;
  }
  if (want === "past" || want === "done") {
    if (!has("v")) return null;
    const verb = verbOf(found.word, await weightAtEnd(found.word, await sounds.says(found.word), book)); if (!verb) return null;
    if (found.form) return verb.special ? null : give(`“${word}” is a form of **${found.word}**. The past tense is ${either(verb.past)}, and ${DONE_FIRST} it is ${either(verb.done)}.`);
    if (verb.special) return give(want === "past" ? `The past tense of ${name} is ${verb.special.past}.` : `The past participle of ${name} is ${verb.special.done}.`);
    const same = verb.past.join() === verb.done.join();
    if (want === "done") return give(`The past participle of ${name} is ${either(verb.done)}, as in “I have ${verb.done[0]}”.${same ? "" : ` The past tense is ${either(verb.past)}.`}`);
    return give(`The past tense of ${name} is ${either(verb.past)}${same ? "" : `, and ${DONE_FIRST} it is ${either(verb.done)}`}.${word.toLowerCase() === "read" ? " It is spelled the same and said “red”." : ""}`);
  }
  if (want === "steps") {
    if (!has("a") && !has("r") || found.form || / /.test(word)) return null;
    const says = await sounds.says(word), steps = stepsOf(word, says ? counts(says)[0] : undefined, says ? says[0].findLast(sound => /\d$/.test(sound)).endsWith("1") : undefined); return give(`${name}, **${steps[0]}**, **${steps[1]}**.`);
  }
  if (want === "use") {
    const parts = found?.parts.filter(part => part.w === found.word) ?? [], start = (found?.form ?? found?.word ?? "").toLowerCase(), said = parts.flatMap(part => part.s.flatMap(sense => sense.e ?? []).filter(each => new RegExp(`(?<!\\p{L})${start}(?!\\p{L})`, "iu").test(each)));
    if (!said.length) return null; const list = [...new Set(said)].slice(0, 3); return give(list.length === 1 ? `“${list[0]}”` : list.map(each => `- “${each}”`).join("\n"));
  }
  if (want === "kind") {
    if (!found) return null; const kinds = [...new Set(found.parts.filter(part => part.w === found.word).map(part => KINDS[part.p]))], a = kind => `${/^a/.test(kind) ? "an" : "a"} **${kind}**`;
    const list = kinds.map(a), all = list.length > 1 ? `${list.slice(0, -1).join(", ")} or ${list.at(-1)}` : list[0];
    return give(`${found.form ? `“${word}” is a form of **${found.word}**, which` : name} ${kinds.length > 1 ? "can be" : "is"} ${all}${kinds.length > 1 ? ", most often the first" : ""}.`);
  }
  return null;
}

/** Read aloud, plain letters such as "buh-NAN-uh" sound wrong: her voice says the word itself. */
export function wordAloud(text) {
  return String(text).replace(/^(\*\*.+?\*\*) is said \*\*[\s\S]*$/, "$1.").replace(/^(\*\*.+?\*\* has \*\*[^*]*syllables?\*\*)(?:, by how you say it)?: [\s\S]*$/, "$1.");
}
