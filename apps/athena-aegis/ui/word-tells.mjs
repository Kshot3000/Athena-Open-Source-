/**
 * WORD-REAL-1: answers what word-real.mjs has read, from the dictionary, the book
 * of sounds and the small tables in word-facts.mjs, and remembers what the answer
 * was about. What is known in none of them goes on to her model. Read with
 * quick-answers.mjs, after the home screen. In English.
 */
import { OTHERS } from "./word-others.mjs";
import { GOOD, LOOSE, NAMES, PAIRS, SAYINGS, SHORT, TERMS } from "./word-facts.mjs";
import { wordOf, wordReal } from "./word-real.mjs";
import { parseWordRequest } from "./words-ask.mjs";
import { DAY_WORDS, KINDS, apart, wordFor } from "./words-book.mjs";
import { pluralOf, singleOf, stepsOf, verbOf } from "./words-forms.mjs";

const bold = word => `**${word}**`, list = words => words.join(", "), either = words => words.map(bold).join(" or "), many = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`, up = text => text.replace(/^(["“*]*)(\p{L})/u, (_, mark, sign) => mark + sign.toUpperCase()), dot = text => /[.!?]$/.test(text) ? text : `${text}.`;
const NUMBER = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], number = n => NUMBER[n] ?? String(n), spelt = word => word.toUpperCase().replace(/[^\p{L}]/gu, "").split("").join("-");
const mine = found => found.parts.filter(part => part.w === found.word), senses = found => mine(found).flatMap(part => part.s.map(sense => ({ part, sense })));
const RUDE = /vulgar|offensive|insult|obscene|slur|derogatory/, LONGEST = "pneumonoultramicroscopicsilicovolcanoconiosis";

/**
 * @param wish from wordReal
 * @param has {book, sounds, now, used} `used` holds the new words that were given already
 * @returns {Promise<{text?: string, words?: string, word?: string, page?: number, offer?: string} | null>}
 */
export async function wordTells(wish, { book, sounds, now = new Date(), used = new Set(), draw = Math.random }) {
  const { want, word = "", page = 0 } = wish, name = bold(word);
  if (want === "rule") { const [, , ...rules] = wish.pair; return { text: rules.map(rule => `- ${dot(rule)}`).join("\n"), word: "" }; }
  if (want === "short") { const [long, more = ""] = SHORT.get(word), plain = /^(?:nothing|It )/.test(long); return { text: `${bold(/^[a-z]{2,6}$/.test(word) && !/^(?:etc|vs|ps|wifi|scuba|laser|radar|tldr)$/.test(word) ? word.toUpperCase() : word)} ${plain ? long === "nothing" ? "stands for nothing." : `is a name by now. ${long}` : `stands for ${/“/.test(long) ? long : `“${long}”`}.`}${more ? ` ${more}` : ""}`, word }; }
  if (want === "saying") return { text: `${bold(up(word))}: ${SAYINGS.get(word)[0]}`, word };
  if (want === "term") { const [what, such] = TERMS.get(word), an = /s$/.test(word) ? "" : /^[aeiou]|^homo.*^$/.test(word) ? "An " : "A ", bare = /^(?:irony|hyperbole|personification|alliteration|onomatopoeia|passive voice|active voice|rhyme)$/.test(word) ? "" : an, title = bare ? `${bare}${bold(word)}` : bold(up(word)); return { text: wish.only ? `${title}, for example: ${dot(such)}` : `${title} is ${what}. For example: ${dot(such)}`.replace(/^(\*\*.+?s\*\*) is (the letters)/, "$1 are $2"), word }; }
  if (want === "name") { const typed = wish.typed && /[A-Z]/.test(wish.typed) ? wish.typed : /^(?:colonel|niche|segue|epitome|cache|faux pas|coup|hors d'oeuvres?|charcuterie|bruschetta|gnocchi|pho|acai|tzatziki|croissant|quesadilla|jalape[nñ]o|paella|ceviche|bouillabaisse|macaron|chipotle|anime|gyro|pinot noir|cabernet sauvignon|sauvignon blanc)$/.test(word) ? word : word.replace(/(?:^|[ -])\p{L}/gu, sign => sign.toUpperCase()), ways = NAMES.get(word)[0]; return { text: `${bold(typed)} is said ${/^(?:close|[a-z]+ in )/.test(ways) ? ways : ways.split(/ or (?=[a-z]*[A-Z])/).map(way => way.includes(",") ? way : bold(way)).join(" or ")}.${/-/.test(ways) ? " The part in capitals is the strongest." : ""}`, word }; }
  if (want === "place") return { text: wish.typed ? `It is ${name}: ${word.split(" ").map(spelt).join(" ")}.` : `${word}: ${word.split(" ").map(spelt).join(" ")}.`, word, as: "spell" };
  if (want === "longest") return { text: `${bold(LONGEST)}, with ${LONGEST.length} letters, is the longest one in the big dictionaries. It is a lung disease from very fine dust. Outside of medicine, ${bold("antidisestablishmentarianism")} is the famous one, with 28.`, word: "" };
  if (want === "day" || want === "new") {
    let fresh = wordFor(now); if (want === "new") { const left = DAY_WORDS.filter(each => each !== fresh && !used.has(each)); if (!left.length) used.clear(); fresh = (left.length ? left : DAY_WORDS)[Math.floor(draw() * (left.length || DAY_WORDS.length))]; } used.add(fresh);
    const found = await book.find(fresh); if (!found) return null; const { part, sense } = senses(found)[0], such = (sense.e ?? [])[0];
    return { text: `${want === "day" ? "The word for today is" : "Here is one:"} ${bold(fresh)}, ${KINDS[part.p]}. It means: ${dot(sense.d)}${such ? ` For example: “${such}”` : ""}`, word: fresh };
  }
  if (want === "good") { const all = GOOD.filter(each => each.startsWith(wish.letter)), few = all.slice(page * 12, page * 12 + 12); return { text: few.length ? `${page ? "More g" : "G"}ood words about a person that start with ${bold(wish.letter.toUpperCase())}: ${list(few)}.` : all.length ? `Those were all I know with ${bold(wish.letter.toUpperCase())}.` : `I know no good word about a person that starts with ${bold(wish.letter.toUpperCase())}.`, word: "", page }; }
  if (want === "kinds") {
    const near = (await sounds.spelled(each => each.startsWith(wish.letter) && each.length > 2, 160 + page * 160)).slice(page * 160), out = []; for (const each of near) { const found = await book.find(each); if (found && !found.form && mine(found)[0]?.p === wish.kind && !mine(found)[0].s[0].l?.some(mark => RUDE.test(mark))) out.push(each); if (out.length === 15) break; }
    return { text: out.length ? `${up(wish.name)}s that start with ${bold(wish.letter)}: ${list(out)}.` : `I know no ${page ? "more" : "everyday"} ${wish.name}s that start with ${bold(wish.letter)}.`, word: "", page };
  }
  if (want === "isword") {
    const low = word.replace(/^(?:a|an|the) (?=\S+$)/, ""), loose = LOOSE.get(low); if (SAYINGS.has(low)) return { text: `Yes, ${bold(low)} is a word by now. It means: ${SAYINGS.get(low)[0]}`, word: low }; if (loose) return { text: `${bold(up(low))} ${loose[0]}. ${/^“|^either/.test(loose[1]) ? `${/casual|standard|slip|mistake|misspell|mix|joke|playful|chat|fast|South|stands only/.test(loose[0]) ? "In a letter write" : "Use"} ${loose[1]}` : up(loose[1])}.`, word: low };
    const found = await book.find(low).catch(() => null);
    if (found) {
      const { part, sense } = senses(found)[0], marks = sense.l?.length ? ` (${list(sense.l)})` : ""; if (found.form) { const verb = verbOf(found.word), plural = pluralOf(found.word), known = [found.word, verb?.s, verb?.ing, ...(verb?.past ?? []), ...(verb?.done ?? []), ...(verb?.special ? [low] : []), ...plural.words, ...stepsOf(found.word)]; if (known.includes(low) || verb?.special) return { text: `Yes. ${bold(low)} is a form of ${bold(found.word)}: ${dot(sense.d)}`, word: found.word }; const twin = await sounds.says(low); return twin ? { text: `Yes. ${bold(low)} is a form of ${bold(found.word)}.`, word: found.word } : null; }
      return { text: `Yes. ${bold(found.word)} is a word, ${/^a/.test(KINDS[part.p]) ? "an" : "a"} ${KINDS[part.p]}: ${dot(`${sense.d}${marks}`)}`, word: found.word };
    }
    if (/ /.test(low)) return null; const said = await sounds.says(low), [best] = said ? [] : await book.near(low, 3); if (said) return { text: `${bold(low)} is used, and I know how it is said. It is not in my dictionary, so look it up before you write it in a letter.`, word: low };
    return best ? { text: `${bold(low)} is not in my dictionary. Did you mean ${bold(best)}?`, word: best } : { text: `${bold(low)} is not in my dictionary. New and playful words are often missing there, so that alone does not make it wrong.`, word: low };
  }
  if (want === "which") {
    const [a, b] = wish.pair, known = async each => !LOOSE.has(each) && (!!await book.find(each).catch(() => null) || !!await sounds.says(each)), yes = [await known(a), await known(b)], loose = [a, b].find(each => LOOSE.has(each)); if (loose && loose !== word) { const other = loose === a ? b : a; if (await known(other)) return { text: `It is ${bold(other)}. ${up(`“${loose}” ${LOOSE.get(loose)[0]}`)}.`, word: other }; }
    const more = /^(more|most) (\S+)$/, long = [a, b].find(each => more.test(each)), short = long === a ? b : a; if (long && !/ /.test(short)) { const base = more.exec(long)[2], says = await sounds.says(base), beats = says?.[0].filter(sound => /\d$/.test(sound)).length, steps = stepsOf(base, beats), own = steps[long.startsWith("more") ? 0 : 1]; if (own === short || own === long || LOOSE.has(short)) return { text: LOOSE.has(short) ? `It is ${bold(long)}. “${up(short)}” ${LOOSE.get(short)[0]}.` : `It is ${bold(own)}: ${list([base, ...steps])}.`, word: base }; }
    if (yes[0] !== yes[1] && !/ /.test(a + b) && apart(a, b, 3) <= 3) { const right = yes[0] ? a : b; return { text: `It is ${bold(right)}: ${spelt(right)}.`, word: right }; }
    const first = await book.find(a).catch(() => null), second = await book.find(b).catch(() => null), base = first && second ? [first, second].map(each => each.word) : [], verb = base[0] && (base[0] === base[1] || a === base[1] || b === base[0]) ? verbOf(base[0]) ?? null : null;
    for (const one of new Set(base)) { const made = verbOf(one); if (made && !made.special && made.past.join() !== made.done.join()) { const past = [a, b].find(each => made.past.includes(each)), done = [a, b].find(each => made.done.includes(each) && !made.past.includes(each)); if (past && done) return { text: `Both are right, each in its place:\n\n- ${bold(past)} stands by itself: I ${past}, yesterday\n- ${bold(done)} goes with “have”: I have ${done}`, word: one }; } }
    for (const one of new Set([...base, singleOf(a), singleOf(b)].filter(Boolean))) { const all = pluralOf(one).words.map(each => each.toLowerCase()); if (all.includes(a) && all.includes(b)) return { text: `Both are used. ${bold(all[0])} is the usual plural of ${one}.`, word: one }; if (all.includes(a) !== all.includes(b) && (singleOf(a) ?? singleOf(b) ?? one) === one && !yes[all.includes(a) ? 1 : 0]) return { text: `It is ${bold(all.includes(a) ? a : b)}.`, word: one }; }
    void verb; return null;
  }
  if (want === "differ") { const both = await Promise.all(wish.pair.map(each => book.find(each).catch(() => null))); return both.every(Boolean) && both[0].word !== both[1].word ? { text: both.map(found => { const { sense } = senses(found)[0], such = (sense.e ?? [])[0]; return `- ${bold(found.word)}: ${sense.d}${such ? `. For example: “${such}”` : ""}`; }).join("\n"), word: both[0].word } : null; }
  if (want === "typed" && !wish.typed) return { text: `Write it the way you had it, and I compare the two.`, word, as: "spell" };
  if (want === "typed") { const low = wish.typed.toLowerCase(), right = word.toLowerCase(); return { text: low === right ? `Yes, that is right: ${spelt(word)}.` : `Not quite. You wrote “${wish.typed}”, and it is ${bold(word)}: ${spelt(word)}.`, word }; }
  if (want === "letters") return { text: `${name} has ${many(word.replace(/[^\p{L}]/gu, "").length, "letter")}.`, word };
  if (want === "sign") { const n = [...word.toLowerCase()].filter(each => each === wish.sign).length, sign = wish.sign.toUpperCase(), pair = word.toLowerCase().includes(wish.sign.repeat(2)); return { text: n ? `${up(number(n))} ${sign}${n === 1 ? "" : "'s"}${n > 1 ? pair ? ", side by side" : n === 2 ? ", not side by side" : "" : ""}: ${spelt(word)}.`.replace("Two", n === 2 && pair ? "A double" : "Two").replace(/^A double (\S+)'s/, "A double $1").replace(", side by side", "") : `There is no ${sign} in ${name}: ${spelt(word)}.`, word }; }
  if (want === "origin") return { text: `My dictionary has what ${name} means and how it is said, not where it comes from. Shall I look it up on the web?`, word, offer: `search the web for the origin of the word ${word}` };

  const own = OTHERS.get(word.toLowerCase());
  // The words people ask about most have their own list: the first ones at once, the rest with "more".
  if (want === "others" && own && !wish.starts && !wish.size && !/^(?:short|long)$/.test(wish.tone ?? "")) {
    const first = own.map(({ about, words }, at) => ({ about, words: words.slice(0, at ? 5 : 8) }));
    const seen = wish.seen ?? [], keep = few => [...seen, ...few];
    // The lists go from the plain words to the strong and the rare ones.
    if (/^(?:simple|fancy|strong)$/.test(wish.tone ?? "")) { const { words } = own[0], few = wish.tone === "simple" ? words.slice(0, 4) : words.slice(-Math.min(5, Math.ceil(words.length / 2))).reverse(); return { text: `${{ simple: "Simpler", fancy: "Finer", strong: "Stronger" }[wish.tone]} words for ${name}: ${list(few)}.`, word, page, seen: keep(few) }; }
    if (page) { const few = own.flatMap(({ words }) => words).filter(each => !seen.includes(each)).slice(0, 8); return { text: few.length ? `More words for ${name}: ${list(few)}.` : `Those were all I have for ${name}. Tell me the sentence, and I find the word that fits it.`, word, page, seen: keep(few) }; }
    return { text: `Other words for ${name}: ${list(first[0].words)}.${first.length > 1 ? `\n\n${first.slice(1).map(({ about, words }) => `- **${up(about)}:** ${list(words)}`).join("\n")}` : ""}`, word, page, seen: keep(first.flatMap(({ words }) => words)) };
  }
  const found = await book.find(word).catch(() => null) ?? (own && want === "others" ? { word, parts: [] } : null); if (!found) return want === "many" ? manyOf(word, null) : null;
  if (want === "many") return manyOf(word, found);
  if (want === "card") return { words: `add a flash card: ${found.word} = ${senses(found)[0].sense.d}` };
  if (want === "others") {
    const all = (own ?? []).flatMap(({ words }, at) => at && !wish.starts && !wish.size ? [] : words), main = mine(found)[0] ?? { s: [] }, rich = main.s.findIndex(sense => (sense.s?.length ?? 0) + (sense.n?.length ?? 0) > 2), near = rich < 0 ? main.s.length : rich + 1; if (!own || (wish.starts || wish.size)) for (const key of ["s", "n", "u"]) for (const { part, sense } of senses(found)) if (part === main && (wish.tone === "more" || main.s.indexOf(sense) < near)) for (const each of sense[key] ?? []) if (!all.includes(each) && each.toLowerCase() !== found.word.toLowerCase()) all.push(each);
    if (!all.length) return null; let some = all; const { tone } = wish;
    if (wish.starts) some = all.filter(each => each.toLowerCase().startsWith(wish.starts)); if (wish.size) some = all.filter(each => each.length === wish.size);
    if ((wish.starts || wish.size) && some.length < 3) { const fits = each => !/ /.test(each) && each !== found.word && !some.includes(each) && (wish.starts ? each.startsWith(wish.starts) : each.length === wish.size); for (const near of (main.s[0]?.s ?? []).concat(main.s[0]?.n ?? []).slice(0, 8)) { const next = await book.find(near).catch(() => null), part = next?.parts.find(one => one.w === next.word && one.p === main.p); for (const sense of part?.s.slice(0, 1) ?? []) for (const each of [...sense.s ?? [], ...sense.n ?? []]) if (fits(each)) some.push(each); } const order = new Map((await sounds.spelled(each => some.includes(each), some.length)).map((each, at) => [each, at])); const direct = new Set(all); some = [...new Set(some)].sort((a, b) => direct.has(b) - direct.has(a) || (order.get(a) ?? 1e6) - (order.get(b) ?? 1e6)); }
    if (tone === "short") some = all.filter(each => !/ /.test(each) && each.length < found.word.length + (found.word.length < 5 ? 1 : 0)).sort((a, b) => a.length - b.length); if (tone === "long") some = all.filter(each => !/ /.test(each) && each.length > found.word.length).sort((a, b) => b.length - a.length);
    // The book of sounds stands in the order in which words are used.
    if (tone === "simple" || tone === "fancy") { const order = new Map((await sounds.spelled(each => all.includes(each), all.length)).map((each, at) => [each, at])), known = all.filter(each => order.has(each)).sort((a, b) => order.get(a) - order.get(b)); some = tone === "simple" ? known.slice(0, 4) : known.slice(-5).reverse(); }
    if (tone === "more") some = all.slice(page * 8, page * 8 + 8); const few = some.slice(0, 8);
    const what = wish.starts ? ` that ${few.length === 1 ? "starts" : "start"} with ${bold(wish.starts.toUpperCase())}` : wish.size ? ` with ${number(wish.size)} letters` : "", title = { short: "Shorter words for", long: "Longer words for", simple: "Simpler words for", fancy: "Finer words for", more: "More words for" }[tone] ?? "Other words for";
    if (!few.length) return { text: tone === "more" ? `Those were all my dictionary has for ${bold(found.word)}.` : `My dictionary has no other word for ${bold(found.word)}${what || " of that kind"}. What it has: ${list(all.slice(0, 8))}.`, word: found.word, page };
    return { text: few.length === 1 && what ? `${bold(few[0])} is another word for ${found.word}${what}.` : `${title} ${bold(found.word)}${what}: ${list(few)}.`, word: found.word, page };
  }
  if (want === "rhymes") {
    const got = await sounds.rhymes(word, 120); if (!got) return null; const fits = wish.count ? got.full.filter(each => each.count === wish.count) : got.full.slice(32 + (page - 1) * 20), few = (fits.length || page > 1 || wish.count ? fits : got.close).slice(0, 20).map(each => each.word);
    return { text: few.length ? `${wish.count ? `${up(number(wish.count))}-syllable rhymes` : "More rhymes"} with ${name}: ${list(few)}.` : `I know no ${wish.count ? `${number(wish.count)}-syllable` : "more"} rhymes with ${name}.`, word, page };
  }
  if (want === "says") { const all = [...new Set(senses(found).flatMap(({ sense }) => sense.e ?? []))].filter(each => each.toLowerCase().includes(found.word.toLowerCase().slice(0, Math.max(3, found.word.length - 2)))), few = all.slice(page * 3, page * 3 + 3); return few.length ? { text: few.length === 1 ? `“${few[0]}”` : few.map(each => `- “${each}”`).join("\n"), word: found.word, page } : null; }
  if (want === "senses") {
    const all = senses(found); if (wish.first) { const { sense } = all[0]; return { text: `The usual one comes first. ${bold(found.word)}: ${dot(sense.d)}`, word: found.word }; }
    if (wish.rest) { const rest = mine(found).flatMap((part, at) => part.s.slice(at > 2 ? 0 : at ? 1 : 3).map(sense => ({ part, sense }))); return rest.length ? { text: `Other meanings of ${bold(found.word)}:\n\n${rest.slice(0, 6).map(({ part, sense }) => `- ${sense.d} (${KINDS[part.p]})`).join("\n")}${rest.length > 6 ? `\n\nThe Dictionary page has ${number(rest.length - 6)} more.` : ""}`, word: found.word } : { text: `That is all my dictionary has for ${bold(found.word)}.`, word: found.word }; }
    const by = Object.entries(Object.groupBy(all, ({ part }) => KINDS[part.p])).map(([kind, some]) => `${some.length} as ${/^a/.test(kind) ? "an" : "a"} ${kind}`); return { text: `${bold(found.word)} has ${many(all.length, "meaning")} in my dictionary${by.length > 1 ? `: ${list(by)}` : ""}.`, word: found.word };
  }
  if (want === "family") {
    if (found.parts.some(part => part.w === found.word && part.p === wish.kind)) return { text: `${bold(found.word)} is ${/^a/.test(wish.name) ? "an" : "a"} ${wish.name} itself: ${dot(mine(found).find(part => part.p === wish.kind).s[0].d)}`, word: found.word };
    const kin = [...new Set(senses(found).flatMap(({ sense }) => sense.r ?? []))], fits = []; for (const each of kin) { const other = await book.find(each).catch(() => null); if (other?.parts.some(part => part.w === other.word && part.p === wish.kind)) fits.push(other.word); } if (wish.kind === "r" && !fits.length && mine(found)[0].p === "a") { const made = found.word.replace(/le$/, "l").replace(/(?<=[^aeiou])y$/, "i") + "ly", other = await book.find(made).catch(() => null); if (other?.parts.some(part => part.p === "r")) fits.push(made); }
    return fits.length ? { text: `The ${wish.name} is ${either([...new Set(fits)].slice(0, 2))}.`, word: fits[0] } : null;
  }
  if (want === "marks") {
    const marks = [...new Set(senses(found).flatMap(({ sense }) => sense.l ?? []))], rude = marks.filter(mark => RUDE.test(mark)), plain = marks.filter(mark => /informal|slang|casual|old|archaic|dated|formal|literary/.test(mark)); if (rude.length) return { text: `Be careful with it. My dictionary marks ${bold(found.word)} as ${list(rude)}.`, word: found.word }; if (plain.length && /slang|formal|old|casual/.test(wish.asks)) return { text: `My dictionary marks ${bold(found.word)} as ${list(plain)}.`, word: found.word };
    return /insult|rude|offensive|swear|curse|cuss|dirty|slur|bad/.test(wish.asks) ? { text: `My dictionary does not mark ${bold(found.word)} as rude. It means: ${dot(senses(found)[0].sense.d)}`, word: found.word } : null;
  }
  return null;
}
function manyOf(word, found) {
  const low = word.toLowerCase(), one = singleOf(low), plural = pluralOf(low); if (/^(?:data|media)$/.test(low)) return { text: `Both are right. ${bold(low)} was the plural of ${low === "data" ? "datum" : "medium"}, and most people now use it like one thing: “the ${low} ${low === "data" ? "shows" : "says"}”. In science it is often “the ${low} ${low === "data" ? "show" : "say"}”.`, word: low };
  if (plural.many) return { text: `${bold(low)} is plural: “the ${low} are here”.`, word: low }; if (plural.none) return { text: `${bold(low)} is singular and has no plural: “the ${low} is here”.`, word: low }; if (plural.same) return { text: `${bold(low)} is both: one ${low}, two ${low}.`, word: low };
  if (one) return { text: `${bold(low)} is the plural. One of them is ${/^[aeiou]/.test(one) ? "an" : "a"} ${bold(one)}.`, word: one }; if (found?.form && found.parts.some(part => part.p === "n")) return { text: `${bold(low)} is the plural of ${bold(found.word)}.`, word: found.word }; return found && found.parts.some(part => part.p === "n") ? { text: `${bold(low)} is singular. The plural is ${bold(plural.words[0])}.`, word: low } : null;
}

/** @param app what the app lends: {$, answerLocally, awake, book, sounds, view, child} */
export function wordTalking(app) {
  const { $, answerLocally, awake, book, sounds, view } = app, lately = new WeakMap(), used = new Set(); let busy = false, shown = "";
  const NO = /^(?:no|no,? thanks?(?: you)?|nope|nah|not now|never ?mind)$/i, YES = /^(?:(?:yes|yeah|yep|yup|sure|ok(?:ay)?|please|go ahead|do it)[, ]*(?:please|do|do it|go ahead|sure)?)$/i;
  /** "It is **8:53 PM**" comes from the same place as "the plural of **goose**", and is about no word. */
  const workedOut = ({ source, content }) => { const about = wordOf(content); return source === "words" || !source || about && about.want !== "meaning" && /^[\p{L}' -]+$/u.test(about.word) ? about : null; };
  /** @returns {Promise<true|string|null>|null} true when it was answered, a sentence for the readers after this one, or null */
  function hear(content, said, t, options, draft) {
    if (busy || app.child?.()) return null; const last = t.messages.at(-1), had = lately.get(last), text = String(content).trim().replace(/[.!?]+$/, ""), on = $("words").open;
    if (had?.offer && YES.test(text)) return had.offer; if (had?.offer && NO.test(text)) { answerLocally(t, content, "All right.", "", options); return true; }
    const spelt = last?.role === "assistant" && !last.source && /^[\p{L}' -]+: (?:\p{Lu}[-,' ]*)+\.$/u.test(last.content), back = !had && last?.role === "assistant" && !spelt && /^(?:|flash)$/.test(last.source ?? "") ? t.messages.slice(-10, -1).filter(one => one.role === "assistant").reverse().map(one => lately.get(one) ?? (one.source === "words" ? wordOf(one.content) : null)).find(Boolean) : null;
    const before = had ?? (back ? { ...back, faint: true } : null) ?? (last?.role === "assistant" && (spelt || /^(?:words|exact|quick)$/.test(last.source ?? "")) ? workedOut(last) : null) ?? (on && view.stands?.word ? { word: view.stands.word, want: "look", ...(last?.role === "assistant" && { faint: true }) } : null);
    if (before?.want === "meaning" && before.word === shown) before.under = "new";
    const now = wish => { const more = wish?.words ? wordReal(wish.words) : null; return more && !more.words ? more : wish; }, how = { last: on && view.stands?.word && before && before.word !== view.stands.word ? { word: view.stands.word, want: "look", ...(before.faint && { faint: true }) } : before, ...(on && { page: view.stands?.word ?? "" }) }, read = text => { const wish = wordReal(text, how), plain = wish && !wish.words ? null : parseWordRequest(wish?.words ?? text); return plain?.want === "like" && OTHERS.has(plain.word.toLowerCase()) ? { want: "others", word: plain.word.toLowerCase() } : wish; }, wish = now(read(content) ?? (said !== content ? read(said) : null));
    if (!wish) return null; if (wish.words) { shown = /^(?:day|new)$/.test(before?.want) && wish.words === `define ${before.word}` ? before.word : ""; return wish.words; } busy = true; return does(wish, content, t, options, draft, before).finally(() => { busy = false; });
  }
  async function does(wish, content, t, options, draft, before) {
    const tell = (text, keep) => { answerLocally(t, content, text, "words", options); if (keep) { lately.set(t.messages.at(-1), keep); if (keep.word) view.hold?.(keep.word); } return true; };
    if (wish.do) {
      if (!await awake(view, t, draft)) return true; if (wish.do === "open") { view.hold(wish.word); void view.open(); return tell(`Here is ${bold(wish.word)} in the dictionary.`, { word: wish.word, want: "look" }); }
      const words = await view.does(wish); return words ? tell(words, view.stands?.word ? { word: view.stands.word, want: "look" } : null) : null;
    }
    if (wish.want === "others" && before?.word === wish.word) wish.seen = before.seen;
    if (wish.want === "look") { const found = await book.find(wish.word).catch(() => null); if (!found) { if (!wish.loose) return null; const [best] = await book.near(wish.word, 1).catch(() => []); return best ? tell(`“${wish.word}” is not in my dictionary. Did you mean ${bold(best)}?`, { word: best, want: "look", offer: `define ${best}` }) : null; } if (!await awake(view, t, draft)) return true; await view.does({ do: "look", word: wish.word }); const { part, sense } = senses(found)[0]; return tell(`${bold(found.word)}, ${KINDS[part.p]}: ${dot(sense.d)}`, { word: found.word, want: "look" }); }
    const got = await wordTells(wish, { book, sounds, used }).catch(error => { console.warn("words:", error); return null; }); if (!got) return null; if (got.words) return got.words;
    if ($("words").open && got.word && got.word !== view.stands?.word && await book.find(got.word).catch(() => null)) await view.does({ do: "look", word: got.word });
    return tell(got.text, { word: got.word, want: got.as ?? wish.want, page: got.page ?? 0, ...(got.seen && { seen: got.seen }), ...(got.offer && { offer: got.offer }), ...(/^(?:kinds|good)$/.test(wish.want) && { wish }), ...(before?.typed && { typed: before.typed }), ...(wish.want === "isword" && before && { under: before.under ?? before.want }) });
  }
  /** Whether the open page wants a sentence that would close or leave it: "go back" is the word before. */
  const holds = content => $("words").open && !app.child?.() && /^(?:back|hear|more|start)$/.test(wordReal(content, { last: null, page: view.stands?.word ?? "" })?.do ?? "");
  return { hear, holds };
}
