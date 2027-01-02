import { kept, RegExp } from "./kept-pattern.mjs";
/**
 * EXACT-ANSWERS-1: work on the owner's own words that a language model does
 * badly, because it never sees single letters: how many r's are in a word, how
 * many words a text has, a list from A to Z, small letters into capitals. It
 * reads what was typed, never the tidied version, since every letter counts.
 * Pure words, no DOM.
 */
const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|well|now|athena)[,.! ]+)*(?:(?:can|could|would|will) you (?:please )?|please |i (?:want|need) you to |help me )?/i;
const TAIL = /(?:,? (?:please|thanks|thank you|athena|for me))+[.!?]*\s*$/i;
const MOST = 60_000;
const count = (n, one, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
const nth = n => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : { 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th"}`;
const spoken = list => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`);
const unquote = text => { const m = /^\s*(["“'‘`])([\s\S]+)(["”'’`])[.?!]*\s*$/.exec(text); return m && (m[1] === m[3] || m[1] + m[3] === "“”" || m[1] + m[3] === "‘’") ? { text: m[2], quoted: true } : { text: text.trim(), quoted: false }; };
// A whole book is taken letter by letter the quick way.
const signs = text => (text.length > 50_000 ? [...text] : [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(text)].map(part => part.segment));
/** Her answer as it is read, without the signs for bold, headings, tables and links. */
const asRead = text => text.replace(/^ *```.*$/gm, "").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/^ *\|?[ :|-]{3,}\|? *$/gm, "").replace(/^ *(?:#{1,6} |> ?|[-*+] )/gm, "").replace(/ *\| */g, " ").replace(/\*\*|__|[*`]/g, "").replace(/\n{3,}/g, "\n\n").trim();

// ---- Counting ----------------------------------------------------------------
const wordsOf = text => text.match(/[\p{L}\p{N}]+(?:['’.,-](?=[\p{L}\p{N}])[\p{L}\p{N}]+)*/gu) ?? [];
// The dot after "Dr." ends no sentence.
const sentencesOf = text => [...new Intl.Segmenter("en", { granularity: "sentence" }).segment(text.replace(/\b(Mrs?|Ms|Dr|Prof|St|Jr|Sr|vs|e\.g|i\.e)\./gi, "$1"))].filter(part => /[\p{L}\p{N}]/u.test(part.segment)).length;
const lettersOf = text => signs(text).filter(sign => /\p{L}/u.test(sign));
/** "How many letters in Spanish" and "how many ms in a minute" ask about something else. */
const NOT_A_WORD = /^(?:it|its|this|that|these|those|them|here|there|total|all|english|spanish|french|german|italian|greek|hebrew|arabic|russian|japanese|chinese|korean|hawaiian|latin|portuguese|cyrillic|scrabble|wordle|alphabet|word|name|phrase|sentence|text)$/i;
const A_UNIT = /^(?:k?gs?|kilos?|kilograms?|grams?|lbs?|pounds?|oz|ounces?|ml|cl|dl|liters?|litres?|cups?|pints?|quarts?|gallons?|tons?|tonnes?|km|cm|mm|meters?|metres?|miles?|inch(?:es)?|foot|feet|yards?|seconds?|minutes?|hours?|days?|weeks?|months?|years?|bytes?|bits?|[kmgt]b)$/i;
const TEXT = "(?:text|sentence|paragraph|passage|phrase|line|quote|essay|poem|letter|message|email|story|speech|post|tweet|caption|bio|one|list)";

function size(text, want) {
  const words = wordsOf(text).length, all = signs(text.replace(/\r\n?/g, "\n")), bare = all.filter(sign => !/^\s$/.test(sign)).length, letters = lettersOf(text).length;
  if (!words) return null;
  const about = `${count(all.length, "character")} with spaces, ${bare.toLocaleString("en-US")} without`;
  if (want === "letter") return `**${count(letters, "letter")}**.${words > 1 ? ` That is ${count(words, "word")}.` : ""}`;
  if (want === "character") return `**${count(all.length, "character")}** with spaces, ${bare.toLocaleString("en-US")} without. That is ${count(words, "word")}.`;
  if (want === "sentence") { const many = sentencesOf(text); return `**${count(many, "sentence")}**, ${count(words, "word")} in all.`; }
  if (want === "line") return `**${count(text.split(/\r?\n/).filter(line => line.trim()).length, "line")}**, ${count(words, "word")} in all.`;
  if (want === "paragraph") return `**${count(text.trim().split(/\n\s*\n/).filter(part => part.trim()).length, "paragraph")}**, ${count(words, "word")} in all.`;
  // 150 words a minute is an easy pace for reading aloud.
  const aloud = words / 150;
  return `**${count(words, "word")}**. That is ${about}${words >= 75 ? `, and about ${aloud < 1 ? "half a minute" : count(Math.round(aloud), "minute")} read aloud` : ""}.`;
}
function letterCount(letter, asked) {
  const { text, quoted } = unquote(asked), sign = letter.toLowerCase(), all = lettersOf(text);
  if (!all.length || text.length > 400 || !quoted && text.includes(" ")) return null;
  const at = all.flatMap((each, i) => (each.toLowerCase() === sign ? [i + 1] : []));
  const name = `"${text}"`; if (!at.length) return `None. There is no ${sign.toUpperCase()} in ${name}.`;
  if (text.includes(" ") || all.length > 34) return `**${at.length}** in ${name}.`;
  return `**${at.length}**: ${all.map((each, i) => (at.includes(i + 1) ? `**${each.toUpperCase()}**` : each.toLowerCase())).join(" ")}. ${at.length === 1 ? `It is the ${nth(at[0])} letter` : `They are the ${spoken(at.map(nth))} letters`} of ${name}.`;
}
const VOWELS = { vowel: true, consonant: false };
function counting(said, { last, document } = {}) {
  if (/^how many letters (?:are |is )?(?:there )?(?:are )?in (?:the )?(?:english )?alphabet[?!.\s]*$/i.test(said)) return "**26 letters**, from A to Z.";
  // "How many r's in strawberry", "how many times does the letter e appear in ...".
  let m = /^(?:how many(?: times)?|count(?: how many)?)(?: does| do| is)?(?: the| of the)?(?: letters?)? ["“'‘]?(\p{L})["”'’]?(?:['’]?s)?(?: letters?)?(?: (?:are|is|does|do|come|comes|appear|appears|occur|occurs|show up|used|there|in total))* (?:in|within) (?:the )?((?:word|name|phrase|sentence|text)s?:? )?([\s\S]+)$/iu.exec(said);
  if (m) {
    const { text, quoted } = unquote(m[3].replace(/[?!.]+\s*$/, "").replace(/ (?:have|has|contain)$/i, "")), marked = quoted || !!m[2] || /\bletter/i.test(said.slice(0, -m[3].length));
    // "How many as in ..." without an apostrophe is only a letter before a plain word.
    if (!marked && (text.includes(" ") || text.length < 3 || NOT_A_WORD.test(text) || A_UNIT.test(text) || !/^[\p{L}'’-]+$/u.test(text))) return null;
    return letterCount(m[1], marked ? `"${text}"` : text);
  }
  m = /^(?:how many|count(?: how many)?|count the)(?: the)? (vowel|consonant|letter|character|syllable)s? (?:(?:are|is|does|do)(?: there)? )?(?:in |of )?(?:the )?(?:(?:word|name) )?([\s\S]+?)(?: (?:have|has|contain)s?)?[?!.]*$/i.exec(said);
  if (m && !/syllable/i.test(m[1]) && !/[:\n]/.test(m[2])) {
    const { text, quoted } = unquote(m[2].replace(/^(?:there )?in (?:the word )?/i, "")), named = quoted || /\b(?:word|name) /i.test(said), want = m[1].toLowerCase(), all = lettersOf(text);
    if (all.length > 1 && (named || !NOT_A_WORD.test(text) && /^[\p{L}'’-]+$/u.test(text) && want !== "character")) {
      if (want === "character") return size(text, want);
      if (want === "letter") return `**${count(all.length, "letter")}**${all.length <= 34 && !text.includes(" ") ? `: ${all.join(" ")}` : ""}.`;
      // Y is left out of both, since it can be either.
      const isVowel = sign => /[aeiou]/.test(sign.normalize("NFD").toLowerCase()[0]), hits = all.filter(sign => (VOWELS[want] ? isVowel(sign) : !isVowel(sign) && !/y/i.test(sign))), ys = all.some(sign => /y/i.test(sign));
      return `**${count(hits.length, want)}**${hits.length ? `: ${hits.join(", ")}` : ""}.${ys ? " Y is not counted, as it can be either." : ""}`;
    }
  }
  const KIND = "(word|letter|character|sentence|line|paragraph)";
  // The text itself, after a colon, on the next line or in quotes.
  m = kept(`^(?:how many ${KIND}s?(?: (?:are|is|does|do))?(?: there)?(?: in)?|count(?: up)?(?: (?:all|how many))?(?: the)? ${KIND}s?(?: (?:in|of|are in))?|${KIND} count(?: (?:of|for|on|in))?)(?: (?:this|the following|the|my|these)(?: following)?(?: ${TEXT})?)?(?: (?:have|has|is|are|contain))?\\s*(?::\\s*|\\n\\s*|(?=["“]))([\\s\\S]+)$`, "i").exec(said);
  if (m) return size(unquote(m[4]).text, (m[1] ?? m[2] ?? m[3]).toLowerCase());
  // About her last answer, or the document in the chat.
  const plain = said.replace(/[?!.\s]+$/, ""), back = kept(`^(?:how many ${KIND}s (?:is|was|are|does|did|were)(?: there)?(?: in)? (it|that|this|your (?:last )?(?:answer|reply)|(?:this|the|my) (?:document|file|pdf|essay|text))(?: have| has| contain)?|(?:what(?:'s| is|s) the )?${KIND} count(?: (?:of|for|on) (it|that|this|your (?:last )?(?:answer|reply)|(?:this|the|my) (?:document|file|pdf|essay|text)))?|count the ${KIND}s in (it|that|this|your (?:last )?(?:answer|reply)|(?:this|the|my) (?:document|file|pdf|essay|text)))$`, "i").exec(plain);
  if (!back) return null;
  const want = (back[1] ?? back[3] ?? back[5]).toLowerCase(), what = (back[2] ?? back[4] ?? back[6] ?? "that").toLowerCase(), paper = /document|file|pdf|essay|text/.test(what), doc = document?.() || null;
  // "How many words is that" with a document in the chat could mean either, so it goes on to Athena.
  if (paper ? !doc?.text : doc && !/your/.test(what)) return null;
  const found = size(paper ? doc.text : asRead(last?.() ?? ""), want);
  return found && `${paper ? doc.whole ? "The document" : "The part of the document I could read" : "My last answer"} has ${found.replace(" That is ", " It is ")}`;
}

// ---- Turned around -------------------------------------------------------------
function backwards(said) {
  const bare = said.replace(/[?!.\s]+$/, "");
  if (/^(?:what(?:'s| is) |say |spell |recite |write |sing )?(?:the )?(?:alphabet|abc'?s?) (?:backwards?|in reverse)$/i.test(bare)) return "Z Y X W V U T S R Q P O N M L K J I H G F E D C B A";
  let m = /^(?:(?:spell|say|write|type|put|what(?:'s| is|s)) )(?:the )?(?:(?:word|name|phrase) )?(.{2,60}?) (?:spelled |spelt |written )?(?:backwards?|in reverse|back to front)$/iu.exec(bare) ?? /^reverse (?:the )?(?:(?:order of )?(?:the )?letters (?:in|of) (?:the word )?|word |name |phrase |text |letters:? )(.{2,60})$/iu.exec(bare);
  if (m) { const { text, quoted } = unquote(m[1]); if (NOT_A_WORD.test(text) || !quoted && (text.match(/ /g) ?? []).length > 3 || !/\p{L}|\d/u.test(text) || /^(?:the|my|your|a|an) /i.test(text)) return null; return `**${signs(text.toLowerCase()).reverse().join("")}**`; }
  m = /^(?:is|check (?:if|whether)) (?:the )?(?:(?:word|phrase|number|sentence) )?(.{2,120}?)(?: is)? (?:a |an )?palindromes?$/iu.exec(bare); if (!m) return null;
  const { text } = unquote(m[1]), all = signs(text.normalize("NFD").toLowerCase()).filter(sign => /[\p{L}\p{N}]/u.test(sign)); if (all.length < 2 || NOT_A_WORD.test(text)) return null;
  const turned = [...all].reverse().join(""); return turned === all.join("") ? `Yes. "${text}" reads the same both ways.` : `No. "${text}" backwards is "${turned}".`;
}

// ---- Capitals ------------------------------------------------------------------
const SMALL = new Set("a an and as at but by for in nor of on or per the to vs via".split(" "));
const CASES = [
  [/^(?:all )?(?:upper ?-?case|caps|capitals?|capital letters|big letters)$/, text => text.toLocaleUpperCase("en")],
  [/^(?:all )?(?:lower ?-?case|small letters|lower ?-?case letters)$/, text => text.toLocaleLowerCase("en")],
  [/^title ?-?case$/, text => text.toLocaleLowerCase("en").replace(/\S+/g, (word, at, all) => { const plain = word.replace(/[^\p{L}]/gu, ""), edge = !all.slice(0, at).trim() || !all.slice(at + word.length).trim() || /[:.!?]\s*$/.test(all.slice(0, at)); return SMALL.has(plain) && !edge ? word : word.replace(/\p{L}/u, letter => letter.toLocaleUpperCase("en")); })],
  [/^sentence ?-?case$/, text => text.toLocaleLowerCase("en").replace(/(^|[.!?]\s+|\n\s*)(["“'(]*)(\p{L})/gu, (all, a, b, c) => a + b + c.toLocaleUpperCase("en")).replace(/\bi\b(?=['’\s,.!?]|$)/g, "I")],
  [/^each$/, text => text.replace(/(^|[\s"“(\-/])(\p{L})/gu, (all, before, letter) => before + letter.toLocaleUpperCase("en"))],
];
/** The text as it is. Signs that would turn into bold or a heading are kept in a box of plain letters. */
const asIs = text => (/[*_`#<>|~\\$[\]]|^\s*(?:[-+]|\d+[.)])\s|^ {2,}/m.test(text) ? `\`\`\`text\n${text.replace(/```/g, "'''")}\n\`\`\`` : text.replace(/\n(?!\n)/g, "  \n"));
function capitals(said) {
  const NAME = "((?:all )?(?:upper ?-?case|lower ?-?case|caps|capitals|capital letters|small letters)|title ?-?case|sentence ?-?case)";
  const m = kept(`^(?:(?:make|turn|put|convert|change|write|rewrite|set|type)(?: (?:this|it|these|the following|the))?(?: (?:text|sentence|words?|title|paragraph|phrase))?(?: (?:all|in|into|to|as))*|) ?${NAME}(?: (?:this|the following|for)(?: (?:text|sentence|title))?)?\\s*(?::\\s*|\\n\\s*|(?=["“]))([\\s\\S]+)$`, "i").exec(said);
  if (m) return asIs(CASES.find(([test]) => test.test(m[1].toLowerCase().trim()))[1](unquote(m[2]).text));
  const each = /^capitali[sz]e (?:the first letter (?:of|in) )?(?:every|each) word(?: (?:in|of) (?:this|the following)(?: (?:text|sentence|title))?)?\s*(?::\s*|\n\s*|(?=["“]))([\s\S]+)$/i.exec(said);
  return each ? asIs(CASES.at(-1)[1](unquote(each[1]).text)) : null;
}

// ---- Lists in order ----------------------------------------------------------------
const FROM = "(?:from )?(?:the )?", LOW = "(?:small(?:est)?|low(?:est)?|least|littlest|fewest)", HIGH = "(?:large(?:st)?|big(?:gest)?|high(?:est)?|great(?:est)?|most)";
const ORDERS = [
  ["za", "(?:in |into |by )?reverse alphabetical(?: order)?|(?:in )?reverse alphabetically|" + FROM + "z (?:to|-) ?a|z-a"],
  ["az", "(?:in(?:to)? |by )?(?:an? )?alphabetical(?: order)?|alphabetically|(?:in |by )?abc order|" + FROM + "a (?:to|-) ?z|a-z"],
  ["down", `${FROM}${HIGH}(?: number| one)? (?:to|-) (?:the )?${LOW}|(?:in |by )?(?:descending|decreasing)(?: order)?|high-low`],
  ["up", `${FROM}${LOW}(?: number| one)? (?:to|-) (?:the )?${HIGH}|(?:in |by )?(?:ascending|increasing|numerical|numeric|number)(?: order)?|numerically|low-high`],
].map(([way, words]) => [way, new RegExp(`(?:^|[\\s,])(?:${words})(?=$|[\\s,:.])`, "i")]);
const ONCE = /(?:,? (?:and|but|then))?(?: also)? (?:remove|delete|take out|without|drop|no|get rid of)(?: any| all| the)? (?:duplicates?|doubles|repeats)(?: items| words)?/i;
const FILLER = /^(?:(?:this|these|those|the|following|my|list|lists|word|words|name|names|number|numbers|item|items|figure|figures|price|prices|score|scores|fraction|fractions|decimal|decimals|percentages|cities|countries|animals|fruits|titles|books|movies|songs|people|students|kids|of|out|up|in|for|me|by|from|them|it|so|they|are|and|here|below)\b[\s,]*)+/i;
const bulletless = item => item.replace(/^\s*(?:[-*•–]|\d{1,3}[.)])\s+/, "").trim();
function itemsOf(text) {
  const lines = text.split(/\r?\n/).map(bulletless).filter(Boolean);
  let parts = lines;
  if (lines.length < 2) {
    const line = (lines[0] ?? "").replace(/[.?!]+$/, "");
    if (/^[-+$€£%\d.,/\s]+$/.test(line) && !/, |,\s*$/.test(line) && /\d\s+[-$€£.\d]/.test(line)) parts = line.split(/\s+/);
    else parts = /;/.test(line) ? line.split(";") : /, /.test(line) ? line.split(/,\s+/) : line.split(",");
    parts = parts.flatMap((part, i) => { const bare = part.trim().replace(/^(?:and|or|&) /i, ""); return i === parts.length - 1 && part.trim() === bare && !/, (?:and|or) /i.test(line) ? bare.split(/ (?:and|&) /i).length === 2 ? bare.split(/ (?:and|&) /i) : [bare] : [bare]; });
  }
  return parts.map(part => part.trim()).filter(Boolean);
}
/** The one figure an item stands for, with what is around it: "$1,200", "3/8", "Anna 88". */
function figureOf(item) {
  const found = [...item.matchAll(/(?<![\p{L}\d.])(-(?=[\d.$€£]))?([$€£])?(?:(\d{1,3}) )?(\d{1,4})\/(\d{1,4})(?![\d/])|(?<![\p{L}\d.])(-(?=[\d.$€£]))?([$€£])?(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+)/gu)];
  if (found.length !== 1) return null;
  const [all, minus, cash, whole, top, bottom, less, money, figure] = found[0], value = top ? Number(whole ?? 0) + Number(top) / Number(bottom) : Number(figure.replaceAll(",", "")); if (!Number.isFinite(value)) return null;
  const rest = (item.slice(0, found[0].index) + "#" + item.slice(found[0].index + all.length)).trim(), after = /#\s*([\p{L}%°"']*)/u.exec(rest)[1].toLowerCase();
  return { value: minus || less ? -value : value, sign: `${cash ?? money ?? ""}${after}`, alone: rest.replace(/[%°]|#/g, "").trim() === "" , fraction: !!top };
}
function sorting(said) {
  const verb = /^(sort|order|arrange|rank|put|list|place|organi[sz]e|alphabeti[sz]e|remove|delete|take out|dedupe|de-duplicate|reverse)\b/i.exec(said); if (!verb) return null;
  const word = verb[1].toLowerCase();
  let once = /^(?:remove|delete|take out|dedupe|de-dup)/.test(word), rest = said.slice(verb[0].length);
  if (once && !/^de/.test(word)) { const what = /^(?: any| all)?(?: the)? (?:duplicates?|doubles|repeats)(?: items| words| names| lines)?(?: (?:from|in|out of))?/i.exec(rest); if (!what) return null; rest = rest.slice(what[0].length); }
  if (word === "reverse") { const what = /^(?: the order of)?(?: this| the| these)?(?: list| items| words| numbers| order)(?: of)?(?= ?:|\n)/i.exec(rest); if (!what) return null; rest = rest.slice(what[0].length); }
  // What is asked stands before the colon or the first line; without those, all in one go.
  const at = /^[^:\n]{0,120}?(:|\n)/.exec(rest), split = !!at && !/\d$/.test(rest.slice(0, at[0].length - 1));
  let ask = split ? rest.slice(0, at[0].length - 1) : rest, items = split ? rest.slice(at[0].length) : null, way = null;
  if (/\b(?:by|on) (?:date|size|price|length|color|colour|type|category|importance|priority|genre|age|year|aisle|population|height|weight|time)\b|\binto\b(?! (?:alphabetical|abc|ascending|descending|numerical))/i.test(ask)) return null;
  const surname = /\bby (?:their )?(?:last names?|surnames?|family names?)\b/i.exec(ask); if (surname) ask = ask.replace(surname[0], " ");
  const take = text => { for (const [name, test] of ORDERS) { const hit = test.exec(text); if (hit) { way = name; return `${text.slice(0, hit.index)} ${text.slice(hit.index + hit[0].length)}`; } } return text; };
  if (ONCE.test(ask)) { once = true; ask = ask.replace(ONCE, " "); }
  ask = take(ask);
  // "In order" is clear for numbers alone; breakfast, lunch and dinner have an order of their own.
  const inOrder = !way && /\bin (?:the (?:right|correct) )?order\b/i.exec(ask); if (inOrder) ask = ask.replace(inOrder[0], " ");
  if (items === null) items = ask.trim().replace(/^[,\s]+/, "").replace(FILLER, "");
  else {
    if (ask.trim().replace(FILLER, "").replace(/[\s,]+/g, "")) return null;
    // "5, 2, 9 from high to low".
    if (!way && !/\n/.test(items.trim())) { const end = take(items.replace(/[.?!\s]+$/, "")); if (way) items = end; }
  }
  const sure = split || way || word === "alphabetize" || word === "alphabetise";
  if (!way && surname || !way && /^alphabeti/.test(word)) way = "az";
  items = itemsOf(items); if (items.length < (split || way ? 2 : 3) || items.length > 1000) return null;
  if (!split && items.some(item => item.length > 60 || /\b(?:my|your|our|his|her|their|this|that|it|files?|folders?|photos?|emails?|calendar|desktop)\b|^(?:the|an?|all|top) /i.test(item))) return null;
  // "List songs, movies and books alphabetically" asks for lists to be thought up.
  if (!split && /^(?:list|organi[sz]e)$/.test(word)) return null;
  const figures = items.map(figureOf), numbers = figures.every(Boolean) && new Set(figures.map(each => each.sign)).size === 1, plain = numbers && figures.every(each => each.alone);
  if (word === "reverse") return show(items.reverse(), plain);
  if (!way && !once) { if (plain && !figures.some(each => each.fraction)) way = "up"; else if (word === "sort" && split && !numbers && !inOrder) way = "az"; else return null; }
  if (!sure && !plain) return null;
  if (/^(?:up|down)$/.test(way) && !numbers) return null;
  let all = items.map((item, i) => ({ item, value: figures[i]?.value }));
  const before = all.length, seen = new Set();
  if (once) all = all.filter(({ item }) => { const key = item.toLowerCase().replace(/\s+/g, " "); return !seen.has(key) && seen.add(key); });
  const compare = new Intl.Collator("en", { numeric: true, sensitivity: "base" }).compare, key = item => (surname && !item.includes(",") ? `${item.split(" ").at(-1)} ${item}` : item);
  if (way) all.sort((a, b) => (way === "up" || way === "down" || plain ? a.value - b.value : compare(key(a.item), key(b.item))) * (way === "down" || way === "za" ? -1 : 1));
  const gone = before - all.length;
  return `${show(all.map(each => each.item), plain)}${once ? `\n\n${gone ? `${count(gone, "repeat")} taken out, ${count(all.length, "item")} left.` : "Nothing was in there twice."}` : ""}`;
}
/** Bare numbers fit on a line; a list of words is easier to read one under the other. */
const show = (items, plain) => (plain ? items.join(", ") : items.map(item => `- ${item.replace(/([*_`#<>|\\[\]])/g, "\\$1")}`).join("\n"));

/**
 * The answer in words, or null when it is for somebody else.
 * @param {string} content what was typed, letter by letter
 * @param {{last?: () => string, document?: () => {text: string, whole: boolean} | null}} here her last answer and the document in the chat, as plain text
 */
export function parseTextWork(content, here = {}) {
  const typed = String(content ?? "").trim(); if (!typed || typed.length > MOST) return null;
  const said = typed.replace(/^[^\n]{0,80}/, first => first.replace(/[’]/g, "'").replace(/[^\S\n]+/g, " ")).replace(LEAD, "").replace(/[\s\S]{0,60}$/, end => end.replace(TAIL, ""));
  const answer = counting(said, here) ?? backwards(said) ?? capitals(said) ?? sorting(said);
  return answer ? { answer } : null;
}
