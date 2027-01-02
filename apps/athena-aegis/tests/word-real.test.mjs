// WORD-REAL-1: words asked about as people really do: what is a word, which of two is right, short forms, sayings, other words, and what follows an answer.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createBook } from "../ui/words-book.mjs";
import { createWordSounds } from "../ui/words-sound.mjs";
import { GOOD, LOOSE, NAMES, PAIRS, PLACES, SAYINGS, SHORT, TERMS } from "../ui/word-facts.mjs";
import { OTHERS } from "../ui/word-others.mjs";
import { wordOf, wordReal } from "../ui/word-real.mjs";
import { wordTells } from "../ui/word-tells.mjs";

const at = name => new URL(`../ui/vendor/${name}`, import.meta.url), open = name => gunzipSync(readFileSync(at(name))).toString();
const book = createBook({ load: async name => existsSync(at(`wordnet/${name}.bin`)) ? JSON.parse(open(`wordnet/${name}.bin`)) : null }), sounds = createWordSounds({ load: async () => open("cmudict/sounds.bin") });
const tell = async (said, last = null, more = {}) => { const wish = wordReal(said, { last }); if (!wish || wish.words || wish.do) return wish; return (await wordTells({ ...wish, ...more }, { book, sounds, now: new Date(2027, 0, 2, 12), draw: () => 0 }))?.text ?? null; };
const says = async pairs => { for (const [said, want, last] of pairs) assert.match(String(await tell(said, last)), want, said); };
const about = (word, want, more) => ({ word, want, ...more });

test("whether something is a word", () => says([
  ["is funner a word", /^\*\*Funner\*\* is said, and not yet.*“more fun”/], ["is ain't in the dictionary", /^\*\*Ain't\*\* is said everywhere/], ["is irregardless a real word", /“regardless”/], ["is alot one word", /is two words\. Use “a lot”/],
  ["is moist a word", /^Yes\. \*\*moist\*\* is a word, an adjective/], ["is mice a word", /is a form of \*\*mouse\*\*/], ["is gaslighting a word", /^Yes, \*\*gaslighting\*\* is a word by now\. It means: To make somebody doubt/], ["is skibidi a word", /does not make it wrong/],
  ["is it a word", /^Yes\. \*\*serene\*\*/, about("serene", "meaning")],
]));

test("which of two is right", () => says([
  ["is it swam or swum", /swam\*\* stands by itself.*\n- \*\*swum\*\* goes with “have”/], ["i have drank or i have drunk", /drunk\*\* goes with “have”/], ["i did good or i did well", /\*\*well\*\* tells how/], ["between you and me or between you and i", /Leave the other person out/],
  ["swam or swum", /swam\*\* stands by itself/], ["lay or lie", /yesterday I lay there/], ["is it less or fewer", /\*\*fewer\*\* is for what you can count/], ["when do i use whom", /Try “he” or “him”/], ["is it gray or grey", /^- Both are right/], ["is it canceled or cancelled", /American/], ["is it i.e. or e.g.", /“for example”/],
  ["is it seperate or separate", /^It is \*\*separate\*\*: S-E-P-A-R-A-T-E\.$/], ["is it octopi or octopuses", /^Both are used\. \*\*octopuses\*\*/], ["is it more easy or easier", /^It is \*\*easier\*\*/], ["funnest or most fun", /^It is \*\*most fun\*\*/], ["is it toward or towards", /Britain/],
]));

test("what letters stand for, and what a saying means", () => says([
  ["what does asap stand for", /^\*\*ASAP\*\* stands for “as soon as possible”\.$/], ["what does ngl mean in a text", /“not gonna lie”/], ["what does w/o mean", /“without”/], ["what does n/a mean", /not applicable/], ["what does wifi stand for", /stands for nothing/], ["what does MRI stand for", /magnetic resonance/],
  ["what does once in a blue moon mean", /^\*\*Once in a blue moon\*\*: Very rarely\.$/], ["what does the ball is in your court mean", /turn|decide|next/i], ["what does burning the midnight oil mean", /late into the night/], ["what does it mean to beat around the bush", /without getting to the point/], ["what is a red flag", /something is wrong/], ["what does this mean: caveat emptor", /buyer beware/],
]));

test("letters that are a word of their own far more often stay that word", () => {
  for (const said of ["what does pin mean", "what does led mean", "what does fr mean", "what does un mean", "what does goat mean", "what does sat mean"]) assert.notEqual(wordReal(said)?.want, "short", said);
  assert.equal(wordReal("what does GOAT mean")?.want, "short"); assert.equal(wordReal("what does pin stand for")?.want, "short");
});

test("the words of grammar, names and places", () => says([
  ["what's a noun", /^A \*\*noun\*\* is a word for/], ["give me an example of a metaphor", /^A \*\*metaphor\*\*, for example/], ["whats the difference between a simile and a metaphor", /\*\*simile\*\* says it is like/], ["give me one", /^A \*\*palindrome\*\*, for example/, about("palindrome", "term")],
  ["how do you pronounce siobhan", /^\*\*Siobhan\*\* is said \*\*shih-VAWN\*\*/], ["how do you pronounce nguyen", /“WIN”/], ["how do you pronounce colonel", /^\*\*colonel\*\* is said \*\*KUR-nuhl\*\*/], ["how do you spell Cincinnati", /^Cincinnati: C-I-N-C-I-N-N-A-T-I\.$/], ["how do you spell massachusets", /^It is \*\*Massachusetts\*\*/], ["spell new york", /^New York: N-E-W Y-O-R-K\.$/],
]));

test("other words: the good ones first, then the rest, never one twice", async () => {
  await says([["another word for boat", /^Other words for \*\*boat\*\*: ship, vessel/], ["what's another word for said", /stated, told, replied/], ["what can i say instead of very", /really, extremely/], ["another word for thank you", /many thanks/], ["what's another way to say i'm sorry", /I apologize/], ["synonyms for a lot", /many, much/], ["a fancy word for happy", /^Finer words for \*\*happy\*\*: overjoyed, elated/],
    ["simpler word for difficult", /^Simpler words for \*\*difficult\*\*: hard, tough/], ["what's a stronger word for angry", /^Stronger words for \*\*angry\*\*: livid/], ["whats a synonym for big that starts with e", /that starts? with \*\*E\*\*|start with \*\*E\*\*: enormous/], ["a 5 letter word for happy", /\bmerry\b/], ["synonym for hot", /\n- \*\*Food:\*\* spicy/]]);
  const first = await wordTells({ want: "others", word: "said" }, { book, sounds }), more = await wordTells({ want: "others", word: "said", tone: "more", page: 1, seen: first.seen }, { book, sounds }), none = await wordTells({ want: "others", word: "said", tone: "more", page: 2, seen: more.seen }, { book, sounds });
  assert.match(more.text, /^More words for \*\*said\*\*: claimed/); assert.equal(new Set(more.seen).size, more.seen.length); assert.match(none.text, /^Those were all/);
});

test("the short sentences after an answer", () => {
  for (const [said, last, want] of [
    ["what's the opposite", about("ubiquitous", "meaning"), { words: "opposite of ubiquitous" }], ["and goose", about("mouse", "plural"), { words: "plural of goose" }], ["and teach", about("brang", "isword", { under: "past" }), { words: "past tense of teach" }],
    ["another one", about("winsome", "day"), { want: "new" }], ["give me another one", about("winsome", "meaning", { under: "new" }), { want: "new" }], ["what does it mean", about("winsome", "new"), { words: "define winsome" }],
    ["is it one c or two", about("necessary", "spell"), { want: "sign", word: "necessary", sign: "c" }], ["how many n's", about("Cincinnati", "spell"), { want: "sign", word: "Cincinnati", sign: "n" }], ["definately", about("definitely", "spell"), { want: "typed", word: "definitely", typed: "definately" }],
    ["what's the noun", about("mitigate", "meaning"), { want: "family", word: "mitigate", kind: "n", name: "noun" }], ["any two syllable ones", about("time", "rhyme"), { want: "rhymes", word: "time", count: 2 }], ["open it", about("obtuse", "marks"), { do: "open", word: "obtuse" }], ["save that word", about("obtuse", "meaning"), { want: "card", word: "obtuse" }],
  ]) assert.deepEqual(wordReal(said, { last }), want, said);
  // Nothing of this without an answer about a word, and after another answer only what names the thing.
  for (const said of ["more", "another one", "and goose", "save it", "shorter", "the opposite", "spell it", "open it", "is it a noun"]) assert.equal(wordReal(said), null, said);
  for (const said of ["more", "another one", "shorter", "save it", "and goose", "what about friday"]) assert.equal(wordReal(said, { last: about("happy", "like", { faint: true }) }), null, said);
  assert.deepEqual(wordReal("use it in a sentence", { last: about("happy", "like", { faint: true }) }), { want: "says", word: "happy", page: 0 });
});

test("over the open page", () => {
  const on = (said, more = {}) => wordReal(said, { page: "happy", last: about("happy", "look"), ...more });
  assert.deepEqual(on("go back"), { do: "back" }); assert.deepEqual(on("hear it"), { do: "hear" }); assert.deepEqual(on("close it"), { do: "close" }); assert.deepEqual(on("all meanings"), { do: "more" }); assert.deepEqual(on("serene"), { want: "look", word: "serene", loose: true }); assert.deepEqual(on("what about serene"), { want: "look", word: "serene" });
  for (const said of ["open the calendar", "open youtube", "show me italy", "close athena", "well done", "goodnight", "go to bed", "stop", "play some music", "tomorrow", "set a timer"]) assert.equal(on(said), null, said);
  assert.equal(wordReal("what about friday", { page: "happy", last: about("happy", "look", { faint: true }) }), null);
});

test("what only sounds like a question about words goes on", async () => {
  for (const said of ["is it cold or hot in Chicago", "is it a boy or a girl", "pizza or tacos", "cat or car", "pasta or pizza", "tea or ten", "should i wear a jacket or a coat", "is he dead or alive", "what's the difference between a stock and a bond", "what is the meaning of life", "what does my name mean", "ways to save money", "things to say to my mom", "what's the word for snow in spanish", "how do you spell my name", "what is a flag", "find the word parking", "is there an undo in word", "what does it mean when a guy says hes busy"]) { const got = await tell(said); assert.ok(got === null, `${said} => ${JSON.stringify(got)}`); }
});

test("what an older answer was about is read from its words", () => {
  assert.deepEqual(wordOf("The plural of **mouse** is **mice**."), { word: "mouse", want: "plural" }); assert.deepEqual(wordOf("Necessary: N-E-C-E-S-S-A-R-Y."), { word: "necessary", want: "spell" }); assert.equal(wordOf("Words that start with **q**: quarter, quiet."), null); assert.equal(wordOf("Good morning."), null);
});

test("the tables hold together", async () => {
  for (const table of [LOOSE, SHORT, SAYINGS, TERMS, NAMES]) for (const [key, rest] of table) { assert.equal(key, key.toLowerCase(), key); assert.ok(rest[0], key); }
  for (const pair of PAIRS) { assert.ok(pair.length > 2, pair[0]); assert.equal(PAIRS.filter(([a, b]) => a === pair[0] && b === pair[1] || a === pair[1] && b === pair[0]).length, 1, pair[0]); }
  assert.equal(new Set(GOOD).size, GOOD.length); assert.equal(new Set(PLACES).size, PLACES.length); assert.ok([..."abcdefghijklmnopqrstuvwyz"].every(sign => GOOD.some(each => each.startsWith(sign))));
  const unknown = [], young = ["toasty", "mouthwatering", "something", "hey", "yep", "nope"]; for (const [word, groups] of OTHERS) { const all = groups.flatMap(({ words }) => words); assert.ok(all.length > 2, word); assert.equal(new Set(all).size, all.length, word); assert.ok(!all.includes(word), word); for (const each of all) if (!/[ -]/.test(each) && !young.includes(each) && !await sounds.says(each) && !await book.find(each)) unknown.push(each); }
  assert.deepEqual(unknown, [], "a word that neither the dictionary nor the book of sounds knows is spelled wrong");
});
