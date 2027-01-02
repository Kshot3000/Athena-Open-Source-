/**
 * WORD-REAL-1: what people ask about words beside "what does X mean": whether
 * something is a word, which of two is right, what letters stand for, a new word,
 * words of one kind, and the short sentences that follow an answer: "use it in a
 * sentence", "a shorter one", "and goose", "is it one C or two". A wish is
 * {want} for word-tells.mjs, or {words} for the older readers. In English.
 */
import { LOOSE, NAMES, PAIRS, PLACES, SAYINGS, SHORT, TERMS } from "./word-facts.mjs";
import { OTHERS } from "./word-others.mjs";
import { kept } from "./kept-pattern.mjs";
import { apart } from "./words-book.mjs";

const is = (pattern, text) => kept(`^(?:${pattern})$`, "i").test(text), hit = (pattern, text) => kept(`^(?:${pattern})$`, "i").exec(text);
const W = "[\"“']?([a-z][a-z'’-]{0,30}?)[\"”']?", X = "[\"“']?([a-z][a-z'’.,/ -]{0,60}?)[\"”']?", THE = "(?:the )?(?:(?:word|term|saying|phrase|expression|idiom|abbreviation|acronym|slang(?: word| term)?)s? )?";
const IT = "(?:it|this|that|the word|that word|this word|this one|that one)", KIND = { adjective: "a", noun: "n", verb: "v", adverb: "r", "describing word": "a", "action word": "v" };
const SIZES = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }, size = word => SIZES[word] ?? Number(word);
/** What was said, in small letters, without a greeting, thanks or its last sign. */
export const plainly = said => String(said ?? "").toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().replace(/^(what|who|how|where)s (?=\S)/, "$1's ").replace(/^(?:(?:hey|hi|ok(?:ay)?|so|um+|uh+|well(?! done)|athena|oh|wait|please)[, ]+)+(?=\S)/, "").replace(/^(?:(?:can|could|would|will) you (?:please )?|please )(?:tell me )?/, "").replace(/(?:(?<! (?:for|say|to|of|than)),? (?:please|athena|thanks|thank you|for me|then))*[.?!\s]*$/, "");
/** These are words too, and far more often something else. */
const BOTH = new Set("pin led ram rip am hr ps dm rn cc goat ooo laser scuba radar pm ty fr er ad un bs ba na ac sat sim ct us ce np gg pc eu".split(" "));
const TONE = { simpler: "simple", simple: "simple", easier: "simple", easy: "simple", "more common": "simple", plainer: "simple", "less formal": "simple", casual: "simple", "more casual": "simple", shorter: "short", short: "short", longer: "long", long: "long", fancier: "fancy", fancy: "fancy", "more formal": "fancy", formal: "fancy", smarter: "fancy", bigger: "fancy", big: "fancy", professional: "fancy", "more professional": "fancy", rarer: "fancy", stronger: "strong", better: "", nicer: "", different: "" }, TONES = Object.keys(TONE).join("|");

/** "Is it swam or swum", "lay or lie": the two, or null. */
function two(text) {
  const asks = hit(`(?:is it|it's|do (?:i|you|we) (?:say|use|write|spell it)|should (?:i|it be) ?(?:say|use|write)?|which (?:one )?(?:is|'s) (?:it|right|correct|the right (?:one|spelling))|what(?:'s| is) (?:right|correct)|what(?:'s| is) the (?:right|correct) (?:one|spelling|word)|is it spelled|how do you spell it)[,:]? ${X} or ${X}`, text); if (asks) return { pair: [asks[1], asks[2]], asks: true };
  const apart = hit(`(?:what(?:'s| is) )?(?:the )?difference between (?:the words? )?${X} (?:and|or|vs\\.?) ${X}`, text); if (apart) return { pair: [apart[1], apart[2]], asks: false };
  const plain = hit(`${X},? (?:or|vs\\.?|versus) ${X}(?:,? which (?:one )?is (?:right|correct|it))?`, text); return plain ? { pair: [plain[1], plain[2]], asks: false } : null;
}
/** "I did good or I did well" is about good and well: what is left when the words both have are gone. */
function core([a, b]) {
  const one = a.split(" "), other = b.split(" "); if (one.length < 2 || one.length !== other.length) return null; const unlike = one.flatMap((word, at) => word === other[at] ? [] : [at]); return unlike.length === 1 ? [one[unlike[0]], other[unlike[0]]] : null;
}
const bare = word => word.replace(/\.$/, "").replace(/^([a-z])\.([a-z])$/, "$1.$2."), dropped = word => word.replace(/^(?:an?|the) /, "");
/** The saying in the table, said with or without "the", "to" or "-ing". */
const sayingOf = word => [word, `the ${word}`, `a ${word}`, word.replace(/^(?:to|be|being|is|are|it's|the|an?) /, ""), word.replace(/^(\w+?)ing /, "$1 "), word.replace(/^(\w+?)ing /, "$1e "), word.replace(/^(\w+?)(\w)\2ing /, "$1$2 "), word.replace(/^(\w+?)s /, "$1 ")].find(each => SAYINGS.has(each));
const pairOf = ([a, b]) => PAIRS.find(([one, other]) => a === one && b === other || a === other && b === one);

/**
 * @param said what was typed or heard
 * @param last {word, want} what the answer before was about, or null
 * @param near whether the answer before this was about a word
 * @param page the word on the open Dictionary page, "" on its first page, or undefined
 */
export function wordReal(said, { last = null, page, near = Boolean(last) && !last.faint } = {}) {
  const raw = String(said ?? "").trim().replace(/^(what (?:does|do|is)) (?:this|that)(?: word| phrase| saying)? mean[:,-]+ *(\S.*)$/i, "$1 $2 mean").replace(/^what is (.+ mean)$/i, "what does $1"); if (!raw || raw.length > 110 || /\n|:\s*\S.* .* /.test(raw)) return null; const text = plainly(raw); if (!text) return null; let m;

  // ---- asked any time ----
  if (m = hit(`is(?: there)? (?:such a (?:word|thing) as )?${X} (?:really |actually |even )?an? (?:actual |real |proper |correct |legit |legitimate |valid |english )*words?|is ${X} (?:really |actually |even )?in the (?:dictionary|english language)|is ${X} (?:one|two) words?(?: or (?:one|two)(?: words?)?)?|is there (?:such )?a word ${X}|is there such a word as ${X}`, text)) { const word = m.slice(1).find(Boolean).replace(/^the word /, ""); if (!is(`${IT}|there|he|she|they|what|my .*|your .*`, word) && word.split(" ").length < 4) return { want: "isword", word }; if (last && is(IT, word)) return { want: "isword", word: last.word }; }
  if (m = two(text)) {
    const whole = m.pair.map(each => bare(each.replace(/^(?:the word |to )/, "").trim())), left = core(whole), pair = left && !pairOf(whole) ? left : whole, rule = pairOf(pair) ?? pairOf(pair.map(dropped)); if (rule) return { want: "rule", pair: rule };
    if (m.asks && pair.every(each => /^[a-z'-]+(?: [a-z'-]+)?$/.test(each) && !/^(?:am|pm|yes|no|not|hot|cold|on|off|now|today|tomorrow|raining|me|you|one|two|too|here|there|true|false|safe|left|right|late|early|open|closed)$/.test(each))) return { want: "which", pair };
    if (left && pair === left && /^(?:i|he|she|you|we|they|it) /.test(whole[0])) return { want: "which", pair };
    if (pair.some(each => LOOSE.has(each))) return { want: "which", pair };
    if (!/difference/.test(text) && pair.every(each => /^[a-z'-]{3,}$/.test(each)) && pair[0][0] === pair[1][0] && apart(pair[0], pair[1], 2) <= 2) return { want: "which", pair };
    if (last && pair.includes(last.word) && pair.every(each => /^[a-z'-]+$/.test(each))) return { want: "differ", pair };
    if (/difference between the words?\b/.test(text)) return { want: "differ", pair };
  }
  if (m = hit(`(?:when|how) (?:do|should|would) (?:i|you|we) use ${THE}${X}|when to use ${X}`, text)) { const word = m[1] ?? m[2], rule = PAIRS.find(([a, b]) => a === word || b === word); if (rule && !/^(?:i|me|good|well|can|may|bring|take|sit|set|number|amount|capital)$/.test(word)) return { want: "rule", pair: rule }; }
  if (/\b(?:my|his|her|your) \w+ and (?:i|me)\b/.test(text) && is("(?:is it|do i say|should i say|which is right)[,:]? .*(?: or .*|i or me .*|\\bi\\b.*\\bme\\b.*)", text)) return { want: "rule", pair: pairOf(["i", "me"]) };
  // "What does ASAP stand for."
  if (m = hit(`what (?:does|do|is|'s|are) ${THE}(?:the letters )?${X} (?:stand for|short for|an (?:acronym|abbreviation) for|stands for)|what(?:'s| is) ${X} short for|what (?:does|do) ${THE}${X} means?(?: (?:in|on) (?:a |an )?(?:text|texting|texts|text message|message|email|chat|slang))?|what(?:'s| is) (?:the )?meaning of ${THE}${X}|${X} (?:meaning|stands for what)|what(?:'s| is) ${X} mean`, text)) {
    const word = m.slice(1).find(Boolean).replace(/,$/, "").trim(), own = [word, word.replace(/\./g, "")].find(each => SHORT.has(each)), typed = raw.includes(word.toUpperCase()), stands = /stand|short for|acronym|abbreviation|\b(?:text|texting|texts|message|chat|email)$/.test(text);
    if (own && (stands || typed && own.length > 1 || !BOTH.has(own))) return { want: "short", word: own };
    const known = sayingOf(word) ?? (/^what (?:is|'s) /.test(text) ? null : sayingOf(dropped(word))); if (known) return { want: "saying", word: known }; if (stands && last && is(IT, word) && SHORT.has(last.word)) return { want: "short", word: last.word };
  }
  if ((m = hit("what(?:'s| is| are| does) (?:an? |the )?(?:(red|green) flags?|(ghosting|gaslighting|catfishing|love bombing|doomscrolling))(?: mean)?(?: in (?:dating|a relationship))?", text))) return { want: "saying", word: m[1] ? `${m[1]} flag` : m[2] };
  if (m = hit(`what (?:do|does) (?:people|they|he|she|somebody|someone|it) mean (?:when (?:they|he|she|people|somebody|someone) says?|by|if (?:they|he|she|people|somebody|someone) says?) ${X}|what does it mean (?:when (?:somebody|someone|people|they) says?|to) ${X}`, text)) { const word = sayingOf((m[1] ?? m[2]).trim()); if (word) return { want: "saying", word }; }
  // The dictionary has words and no names, and "there as in over there" is "there".
  if (m = hit(`(?:how (?:do|would|to)(?: (?:you|i|we))? spell|spell(?: out)?|what(?:'s| is) the (?:right |correct )?spelling (?:of|for)) ${THE}${X}(,? (?:as in|like in|like) .{2,40})?`, text)) { const near = PLACES.map(each => [apart(m[1], each.toLowerCase(), 3), each]).sort((a, b) => a[0] - b[0])[0]; if (near[0] <= (m[1].length > 8 ? 3 : m[1].length > 6 ? 2 : m[1].length > 5 ? 1 : 0)) return { want: "place", word: near[1], typed: near[0] ? m[1] : "" }; if (m[2] && !/ /.test(m[1])) return { words: `how do you spell ${m[1]}` }; }
  // "What's the noun", right after "mitigate".
  if (last?.word && !/^term$/.test(last.want) && (m = hit("(?:what(?:'s| is| would be) |and |is there |what about )?(?:the |an? (?=.* (?:form|version|for it|of it)))(noun|verb|adjective|adverb)(?: (?:form|version|for it|of it|of that|then))*", text))) return { want: "family", word: last.word, kind: KIND[m[1]], name: m[1] };
  if (m = hit(`(?:look up (?:the )?word|(?:look up|find|check|search(?: for)?) (?:the )?(?:meaning|definition) of(?: the word)?) ${X}`, text)) return { words: `define ${m[1]}` };
  // "What's a noun", "give me an example of a metaphor".
  if (m = hit(`(?:what(?:'s| is| are)|explain(?: what)?|tell me what) (?:an? |the )?(?:(?:word|term) )?${X}(?: (?:is|are))?(?: in (?:grammar|english|writing|a (?:sentence|poem)|poetry))?|what does ${X} mean in (?:grammar|writing)`, text)) { const word = (m[1] ?? m[2]), one = TERMS.has(word) ? word : TERMS.has(word.replace(/s$/, "")) ? word.replace(/s$/, "") : ""; if (one && (/\b(?:grammar|writing|sentence|poem|poetry|english)$/.test(text) || !/^(?:colon|article|subject|clause|period|contraction|prefix|suffix|irony|rhyme)$/.test(one) || one !== "colon" && one !== "article" && one !== "subject" && /^what(?:'s| is| are) /.test(text))) return { want: "term", word: one }; }
  if (m = hit(`(?:(?:give|show|tell) me |what(?:'s| is| are) )?(?:an? |some |another |a few |more )?examples? of (?:an? )?${X}(?: in (?:a )?(?:sentence|writing))?`, text)) { const one = [m[1], m[1].replace(/s$/, "")].find(each => TERMS.has(each)); if (one) return { want: "term", word: one, only: true }; }
  // How a name is said.
  if (m = hit(`how (?:do|would|should|does)(?: (?:you|i|we|people|one))? (?:pronounce|say) ${THE}(?:(?:name|city|brand) (?:of )?)?${X}(?: (?:correctly|right|properly|in english))?|how(?:'s| is) ${X} (?:pronounced|said)|(?:pronounce|pronunciation of) ${X}|what(?:'s| is) the (?:right |correct )?(?:way to (?:say|pronounce)|pronunciation (?:of|for)) ${X}`, text)) { const name = m.slice(1).find(Boolean); if (NAMES.has(name)) return { want: "name", word: name, typed: raw.slice(raw.toLowerCase().indexOf(name)).slice(0, name.length) }; }
  // A new word.
  if (is("(?:what(?:'s| is) )?(?:the |today's |a )?word (?:of|for) (?:the day|today)(?: today)?|what(?:'s| is) today's word|today's word", text)) return { want: "day" };
  if (is("(?:(?:give|teach|tell|show|find|learn|suggest) (?:me |us )?)?(?:another |one more |a |an |some )?(?:(?:new|random|cool|big|fancy|interesting|rare|beautiful|unusual|smart|difficult|hard|pretty|fun|impressive) )+(?:vocab(?:ulary)? |english )?words?(?: (?:of the day|for today|to learn|(?:that |which )?(?:i can (?:use|learn|say)|to use)(?: today)?(?: to (?:sound smart(?:er)?|impress .{2,20}))?))?|(?:teach|give) me a word|surprise me with a word|(?:i want to )?(?:learn|expand|improve|build|grow) (?:a (?:new )?word|my vocab(?:ulary)?)(?: today)?", text) && /\b(?:give|teach|tell|show|learn|surprise|random|expand|improve|build|grow|can use|to sound)\b/.test(text)) return { want: "new" };
  if (is("(?:what(?:'s| is) )?(?:the )?longest (?:english )?word(?: (?:in|of) (?:the )?(?:english(?: language)?|dictionary|world))?", text)) return { want: "longest" };
  // Words of one kind.
  if (m = hit(`(?:(?:what are|give me|find(?: me)?|tell me|show me|list|name|think of|i need|what(?:'s| is)) )?(?:(?:a|an|some|any|all|a few|few|good|the|\\d{1,2}|two|three|four|five|ten) ){0,3}(adjective|noun|verb|adverb|describing word|action word)s? (?:that |which )?(?:starts?|starting|begins?|beginning) (?:with|in) (?:the letter )?["“']?([a-z]{1,4})["”']?(?: (?:to describe|for|about) (?:someone|somebody|a person|people|me|my .{2,20}|him|her))?`, text)) return m[1] === "adjective" && / (?:to describe|about|for) /.test(text) && m[2].length === 1 ? { want: "good", letter: m[2] } : { want: "kinds", kind: KIND[m[1]], name: m[1], letter: m[2] };
  if (m = hit(`(?:(?:what are|give me|find(?: me)?|tell me|show me|list|name|think of|i need|what(?:'s| is)) )?(?:(?:a|an|some|any|all|a few|few|the|\\d{1,2}|two|three|four|five|ten) ){0,3}(?:positive|nice|good|kind|happy|sweet|uplifting|complimentary|cute) (?:words?|adjectives?|things)(?: to (?:describe|say about|call) .{2,24}?)? (?:that |which )?(?:starts?|starting|begins?|beginning) with (?:the letter |an? )?["“']?([a-z])["”']?(?: (?:to describe|for|about) .{2,24})?|(?:(?:give me|what are|some) )?(?:words?|adjectives?) (?:to describe|for) (?:someone|somebody|a person|me|my .{2,20}|him|her) (?:that |which )?(?:starts?|starting|begins?|beginning) with (?:the letter |an? )?["“']?([a-z])["”']?`, text)) return { want: "good", letter: m[1] ?? m[2] };
  // Other words, with one wish more.
  if (m = hit(`(?:(?:what(?:'s| is)|whats|give me|find(?: me)?|i need|tell me|is there|do you know) )?(?:(?:a|an|another|some|the|any|one) ){0,2}(?:synonyms?|other words?|another word|words?) (?:for|of|that means?) ${W} (?:that |which )?(?:starts?|starting|begins?|beginning) with (?:the letter |an? )?["“']?([a-z]{1,3})["”']?`, text)) return { want: "others", word: m[1], starts: m[2] };
  if (m = hit(`(?:(?:what(?:'s| is)|whats|give me|find(?: me)?|i need|tell me|is there|do you know) )?(?:(?:a|an|another|some|the) ){0,2}(two|three|four|five|six|seven|eight|nine|ten|\\d{1,2})[- ]letter (?:synonym|word) (?:for|that means|meaning) ${W}`, text)) return { want: "others", word: m[2], size: size(m[1]) };
  if (m = hit(`(?:(?:what(?:'s| is)|whats|give me|find(?: me)?|i need|tell me|is there|do you know) )?(?:(?:a|an|another|some|the) ){0,2}(${TONES}) (?:other )?(?:synonym|word|way to say|way of saying)s?(?: (?:for|of|to say|than))? ${W}`, text)) { if (TONE[m[1]] && !is(IT, m[2])) return { want: "others", word: m[2], tone: TONE[m[1]] }; }
  // "What can I say instead of very", "another way to say I'm sorry".
  if (m = hit(`(?:(?:what(?:'s| is| are)|whats|give me|find(?: me)?|i need|tell me|is there|do you know|got) )?(?:(?:an?|some|the|any) )?(?:another|other|different|better|good|alternative|alternate|nicer)? ?(?:words?|synonyms?|ways? (?:to say|of saying)|things? to say|phrases?|expressions?) (?:(?:for|to|than|besides|instead of|other than) )?${X}|what (?:can|could|should|do) (?:i|you|we) (?:say|use|write) instead of (?:the word )?${X}|(?:synonyms?|replacements?) (?:for|of) ${X}`, text)) { const own = m.slice(1).find(Boolean).replace(/^(?:i'm|i am|saying|the word) /, ""); if (OTHERS.has(own)) return { want: "others", word: own }; }
  if (m = hit(`is ${THE}${W} (?:singular or plural|plural or singular|(?:a )?(?:singular|plural))`, text)) return { want: "many", word: is(IT, m[1]) ? last?.word : m[1] };
  if (m = hit(`how many (?:different )?(?:meanings|definitions) (?:does|do|are there for) ${THE}${W}(?: have)?`, text)) return { want: "senses", word: is(IT, m[1]) ? last?.word : m[1] };

  // ---- over the open page ----
  if (page !== undefined) {
    if (is("(?:go )?back|(?:the )?(?:previous|last|one before)(?: (?:one|word))?|go back (?:one|a word)", text) && page) return { do: "back" };
    if (is(`(?:hear|say|pronounce)(?: me)?(?: ${IT})?(?: (?:again|aloud|out loud|once more))?|${near ? `(?:read|play) ${IT}(?: (?:again|aloud|out loud|once more))?|` : ""}let me hear it|how (?:do|would) (?:you|i) say it`, text) && page) return { do: "hear" };
    if (is(`(?:close|exit|quit|leave|i'm done|done)(?: (?:it|this|with (?:it|this)|the (?:dictionary|page)))?|(?:i'm done|done) with the dictionary|stop the dictionary|that's (?:all|it|enough)`, text) && !/\bathena\W*$/i.test(raw)) return { do: "close" };
    if (is("(?:open|show)(?: me)?(?: the)? (?:first page|start|word (?:of|for) (?:the day|today))|start over|home", text)) return { do: "start" };
    if (is("(?:show|give|tell)(?: me)? (?:all|the (?:rest|others?)|more)(?: (?:of )?(?:the )?(?:meanings|them))?|(?:the )?(?:other|more|all)(?: the)? meanings|more", text) && page) return { do: "more" };
    if (m = hit(`(?:(?:(?:look up|find|show(?: me)?|open|search(?: for)?|try|go to) the word|look up|define${near ? "|what about|how about|and" : ""}) )?${W}`, text)) { if (!/^(?:again|another|others|tomorrow|today|now|later|morning|goodnight|goodbye|bye|read|close|back|more|less|louder|quieter|faster|slower|mute|sleep|wake|start|enough|hear|say|yes|no|thanks|thank|hello|hi|hey|next|stop|help|what|why|how|who|undo|pause|play|settings?|home|menu|continue|ok|it|that|this|lol|nice|cool|good|great)$/.test(m[1]) || /^(?:look up|define)/.test(text)) return { want: "look", word: m[1], ...(text === m[1] && { loose: true }) }; }
  }

  // ---- right after an answer about a word ----
  const word = last?.word; if (!word) return null;
  if (is(`(?:where|what language|which language) (?:does|did|is|was) ${IT}(?: (?:word|saying|phrase|expression))? (?:come )?from(?: originally)?|(?:when|where) was ${IT}(?: (?:word|saying|phrase))? (?:invented|first used|made up|coined)|how old is (?:the|that|this) word|where does (?:that|this|the) (?:word|saying|phrase|expression|name) come from|(?:who|how) (?:made up|invented|came up with|did (?:they|we|people) (?:come up with|get)) ${IT}(?: (?:word|saying|phrase))?|(?:what(?:'s| is) )?(?:the |its )?(?:origin|etymology)(?: of ${IT})?|(?:what(?:'s| is) )?(?:the |its )history(?: of ${IT})?|is ${IT} (?:from )?(?:a )?(?:latin|greek|french|german|spanish|old english)(?: word)?`, text)) return { want: "origin", word };
  if (m = hit(`is ${IT} an? (noun|verb|adjective|adverb)(?:(?:,| or)+ an? (?:noun|verb|adjective|adverb))*`, text)) return { words: `is ${word} a ${m[1]}` };
  if (is(`what (?:kind|type|sort|part) of (?:word|speech) is ${IT}`, text)) return { words: `what kind of word is ${word}` };
  if (last.faint && !/\b(?:sentences?|spell|spelled|word|dictionary|synonyms?|flash ?-?cards?|opposite|rhymes?|noun|verb|adjective|adverb|syllables?|pronounce|letters|meanings?|definitions?|say it|what does (?:it|that) mean)\b/.test(text)) return null;
  if (is(`(?:(?:what(?:'s| is)|give me|is there|do you have) )?(?:an?|another|some)? ?(?:other |another )?(?:words?|synonyms?|way to say)(?: (?:for|of))? ${IT}|synonyms?`, text)) return { words: `another word for ${word}` };
  if (is(`(?:(?:and )?what(?:'s| is) )?(?:the |its )?opposite(?: of ${IT})?`, text)) return { words: `opposite of ${word}` };
  if (is(`(?:and )?what rhymes(?: with ${IT})?|rhymes(?: with ${IT})?`, text)) return { words: `what rhymes with ${word}` };
  if (is(`(?:and )?how many syllables(?: (?:in|does|has|is)(?: ${IT})?(?: have)?)?`, text)) return { words: `how many syllables in ${word}` };
  if (is(`how (?:do|would) (?:you|i) (?:pronounce|say) ${IT}(?: (?:word|correctly))?|how is ${IT} (?:pronounced|said)`, text)) return { words: `how do you pronounce ${word}` };
  if (is(`spell ${IT}(?: (?:again|slowly|slower|out|for me|out loud|once more))*|(?:and )?how (?:do|would) (?:you|i) spell ${IT}(?: again)?|how is ${IT} spelled|spell it out|(?:the )?spelling`, text)) return { words: `how do you spell ${word}` };
  if (is(`how many letters(?: (?:is|are|does|has|in)(?: (?:in|there in))? ?(?:${IT}|there)?(?: have| has| is that| in it)?)?|how long is (?:the|that|this) word`, text)) return { want: "letters", word };
  if (m = hit(`(?:(?:is (?:it|that|there) |does (?:it|that) have |with )(?:just )?(?:an?|1|2) |(?:is (?:it|that|there) |does (?:it|that) have |with )?(?:just )?(?:one|two|double|a double|a single|single) )([a-z])(?:'?s)?(?: or (?:one|two|double|1|2)(?: [a-z](?:'?s)?)?)?(?: in (?:it|that))?|how many ([a-z])(?:'?s)(?: (?:are (?:in it|there)|does it have|in it|is it))?`, text)) return { want: "sign", word, sign: m[1] ?? m[2] };
  if (is("did i (?:spell|say|write) (?:it|that) (?:right|correctly|wrong)|is that (?:how (?:you|i) spell it|the right spelling|spelled right)|was i right", text) && (last.typed || last.want === "spell")) return { want: "typed", word, typed: last.typed };
  if (last.want === "spell" && (m = hit(W, text)) && m[1].length > 3 && (m[1] === word.toLowerCase() || m[1][0] === word[0].toLowerCase() && apart(m[1], word.toLowerCase(), 3) <= (word.length > 7 ? 3 : 2) && !/^(?:thanks|okay|cool|nice|great|what|that|then|next|stop|help|home|here|hello|hold)$/.test(m[1]))) return { want: "typed", word, typed: m[1] };
  const like = /^(?:like|others|meaning|look)$/.test(last.want);
  if (like && (m = hit(`(?:(?:give me|is there|do you have|what(?:'s| is)|how about|what about|i need|i want|make it|got|anything|something) )*(?:an? |some |any |the )?(?:(?:a )?(?:little|bit|lot|slightly) )*(${TONES})(?: (?:one|ones|word|words|synonym|version|way to say (?:it|that)))?(?: (?:for|than) (?:it|that))?`, text))) { if (TONE[m[1]] || last.want !== "meaning") return { want: "others", word, tone: TONE[m[1]] || "more", page: (last.page ?? 0) + (TONE[m[1]] ? 0 : 1) }; }
  if (last.want === "term" && is("(?:give|show|tell) me (?:one|an example|some)|like what|for example|such as", text)) return { want: "term", word, only: true };
  if (!/^(?:meaning|term|short|saying)$/.test(last.want) && is(`what (?:does|do) ${IT}(?: word)? mean(?: again)?|meaning|(?:the )?definition|(?:and )?what(?:'s| is) the (?:meaning|definition)(?: of ${IT})?`, text)) return { words: `define ${word}` };
  if (like && (m = hit("(?:(?:is there|give me|what about|how about|any|what(?:'s| is)) )*(?:one|a word|a synonym|something|ones|any|another)?(?: for it)? ?(?:that |which )?(?:starts?|starting|begins?|beginning) with (?:the letter |an? )?[\"“']?([a-z]{1,3})[\"”']?", text))) return { want: "others", word, starts: m[1] };
  if (is("(?:and )?(?:(?:give me|show me|tell me|are there|is there|do you have|got|have you got|i want|can i have) )?(?:(?:some|any|a few|one|another|even|two|three|five|ten|\\d{1,2}) )*(?:more|others?|another|another one|other ones|more (?:like (?:that|it|those)|of (?:them|those|these)|words?|options|ideas|rhymes|synonyms))(?: of (?:them|those))?|what else(?: is there)?|anything else|keep going|go on|next(?: one)?", text)) {
    if (last.want === "like" || last.want === "others") return { want: "others", word, tone: "more", page: (last.page ?? 0) + 1 }; if (/^rhymes?$/.test(last.want)) return { want: "rhymes", word, page: (last.page ?? 0) + 1 };
    if (last.want === "day" || last.want === "new" || last.under === "new") return { want: "new" }; if (last.want === "kinds" || last.want === "good") return { ...last.wish, page: (last.page ?? 0) + 1 }; if (last.want === "use") return { want: "says", word, page: (last.page ?? 0) + 1 }; if (last.want === "term" && /another|one more|next/.test(text)) return null;
  }
  if (/^rhymes?$/.test(last.want) && (m = hit("(?:(?:any|only|just|give me|show me|what about|how about|the|some) )*(one|two|three|1|2|3)[- ]syllables?(?: (?:ones?|words?|rhymes?))?(?: only)?", text))) return { want: "rhymes", word, count: size(m[1]) || 1 };
  if (is("(?:give me |show me |can you give me |is there |do you have )?(?:an? |another |one more |some )?(?:more )?(?:examples?|example sentences?|sentences?)(?: (?:with|for|of) (?:it|that))?(?: please)?|(?:use|put) (?:it|that|this|that word|this word) in (?:a|another) (?:short |simple |different )?sentence|how (?:do|would|can) (?:i|you) use (?:it|that)(?: in a sentence)?", text)) return last.want === "term" ? { want: "term", word, only: true } : { want: "says", word, page: last.want === "use" || last.want === "says" ? (last.page ?? 0) + 1 : 0 };
  if (is(`(?:what(?:'s| is| are) )?(?:the |its |any |(?:are|is) there (?:any |an? )?|does it have (?:any )?)?(?:other|more|all|rest of the|second|different) (?:meanings?|definitions?)(?: (?:of it|does it have|for it))?|does it (?:mean|have) (?:anything|any other|something|more) (?:else|meanings?)(?: too)?|what else does (?:it|that) mean`, text)) return { want: "senses", word, rest: true };
  if (is("(?:what(?:'s| is) )?(?:the )?(?:most common|main|usual|first|most used) (?:one|meaning|definition)|which (?:one )?is (?:the )?(?:most common|main|usual)(?: one)?", text)) return { want: "senses", word, first: true };
  if (is(`is ${IT} (?:an? )?(?:insult|insulting|rude|offensive|slang|formal|old-fashioned|informal|casual|slur|(?:bad|mean|swear|curse|cuss|dirty|old|nice|good) word)(?: word)?|is ${IT} (?:ok|okay|fine) to (?:say|use)(?: .{2,30})?|can i say (?:it|that) (?:to|in|at) .{2,30}`, text)) return { want: "marks", word, asks: text };
  if (is(`(?:open|show)(?: me)? ${IT}(?: in (?:the )?dictionary| page| on the page)?|open (?:the|that) page|(?:see|look at) (?:it|that) in the dictionary`, text)) return { do: "open", word };
  if (is(`(?:save|keep) (?:${IT}|the word)(?: (?:for (?:me|later)))?|(?:remember|write down|note) (?:the|that|this) word(?: for (?:me|later))?|(?:add|put|save) ${IT} (?:to|in|on) (?:my |a )?(?:flash ?-?cards?|cards|set|vocab(?:ulary)?(?: list)?|word list)|make (?:me )?a (?:flash ?-?)?card (?:of|for|with|from|about) ${IT}|make ${IT} a (?:flash ?-?)?card`, text)) return { want: "card", word };
  // "And goose", after a plural: the same is asked of another word.
  if (last.want !== "meaning" && (m = hit(`(?:and(?: what about| how about)?|what about|how about) (?:the (?:word|name) )?(?:of )?${W}`, text))) { const again = AGAIN[last.want === "isword" && last.under && !LOOSE.has(m[1]) ? last.under : last.want]; if (again && !is("you|me|it|that|this|them|him|her|now|then|today|tomorrow|tonight|yesterday|here|there|not|so|what|send|for .*|another|more|others|yes|no|why|how|the .*", m[1])) return { words: again(m[1]) }; }
  return null;
}
const AGAIN = {
  like: word => `another word for ${word}`, others: word => `another word for ${word}`, against: word => `opposite of ${word}`, plural: word => `plural of ${word}`, single: word => `singular of ${word}`, past: word => `past tense of ${word}`, done: word => `past participle of ${word}`, steps: word => `comparative of ${word}`,
  say: word => `how do you pronounce ${word}`, name: word => `how do you pronounce ${word}`, spell: word => `how do you spell ${word}`, rhyme: word => `what rhymes with ${word}`, rhymes: word => `what rhymes with ${word}`, count: word => `how many syllables in ${word}`, isword: word => `is ${word} a word`, use: word => `use ${word} in a sentence`, says: word => `use ${word} in a sentence`, kind: word => `what kind of word is ${word}`,
  short: word => `what does ${word} stand for`, saying: word => `what does ${word} mean`, term: word => `what is a ${word}`, day: word => `what does ${word} mean`, new: word => `what does ${word} mean`, look: word => `define ${word}`,
};

/** What an answer of the dictionary was about, read from its own words: the older answers keep nothing. */
export function wordOf(answer) {
  const text = String(answer ?? ""), word = /\*\*([^*\n]{1,60})\*\*/.exec(text)?.[1]; if (!word) { const spelt = /^(\p{L}[\p{L}' -]*): (?:\p{Lu}[-,' ]*)+\.$/u.exec(text)?.[1]; return spelt ? { word: spelt.toLowerCase(), want: "spell" } : null; }
  if (/^Words that |letter words that /.test(text)) return null;
  const want = /^(?:“.+?” is a form of \*\*.+?\*\*\. )?Other words for/.test(text) ? "like" : /opposite (?:of|to)/i.test(text.slice(0, 60)) ? "against" : /^The plural of|already (?:the|a) plural|has no plural/.test(text) ? "plural" : /^The singular of/.test(text) ? "single" : /^The past tense of/.test(text) ? "past" : /^The past participle of/.test(text) ? "done" : /\*\* is said \*\*/.test(text) ? "say" : /^Rhymes with|rhymes (?:fully )?with/.test(text) ? "rhyme" : /\*\* has \*\*.*syllable/.test(text) ? "count" : /The closest is \*\*/.test(text) ? "spell" : /^\*\*[^*]+\*\*, \*\*[^*]+\*\*, \*\*[^*]+\*\*\.$/.test(text) ? "steps" : "meaning";
  return { word: want === "spell" ? /The closest is \*\*([^*]+)/.exec(text)[1] : word, want, ...(want === "spell" && { typed: /^“([^”]+)”/.exec(text)?.[1] }) };
}
