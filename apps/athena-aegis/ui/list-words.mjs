/**
 * LISTS-1: the words of things on a list. "I called the plumber" and "call the
 * plumber" are the same thing to do, "eggs" and "the egg" the same thing to
 * buy, and "milk, mac and cheese and bread" are three things.
 */
import { standApart } from "./no-commas.mjs";
const SMALL = new Set("a an the my our some any more few to for of at in on off from with and it that this just already finally i we you have has had i've we've is are was be up please".split(" "));
// Only the forms no rule finds: what was done, and what there was to do.
const PAST = new Map(`bought buy; brought bring; built build; caught catch; chose choose; cut cut; did do; done do; drew draw; drove drive; ate eat; fed feed; found find; fixed fix; gave give; went go; gone go; got get; gotten get; hung hang; held hold; kept keep; left leave; lent lend; made make; met meet; paid pay; put put; read read; ran run; said say; sold sell; sent send; set set; spoke speak; swept sweep; swam swim; took take; taken take; taught teach; told tell; thought think; threw throw; wrote write; written write; shipped ship; mopped mop; mowed mow; fried fry; tidied tidy; replied reply; applied apply; emptied empty; studied study; dried dry; tried try`
  .split(";").map(pair => pair.trim().split(" ")));
/** "Called", "paid", "took": what was done, not what is to be done. */
export const isPast = word => PAST.has(String(word).toLowerCase()) || /[a-z]{2}ed$/i.test(word) && !/^(?:need|feed|speed|bleed|breed|seed|weed|proceed|succeed|exceed|embed)$/i.test(word);
const VOWEL = /[aeiouy]/;

function stem(word) {
  if (PAST.has(word)) return PAST.get(word);
  if (word.length > 4 && /ies?$/.test(word)) return word.replace(/ies?$/, "y");
  if (word.length > 4 && /(?:ss|sh|ch|x|z|tato|mato|mango)es$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && /[^su]s$/.test(word)) word = word.slice(0, -1);
  for (const end of ["ing", "ed"]) {
    const root = word.slice(0, -end.length);
    if (!word.endsWith(end) || root.length < 3 || !VOWEL.test(root) || /ee$/.test(word.slice(0, -1))) continue;
    return /([bdgklmnprt])\1$/.test(root) && !/(?:ll|ss|zz)$/.test(root) ? root.slice(0, -1) : root;
  }
  return word;
}
// "Bake" and "baking" both end as "bak".
const bare = word => word.length > 3 && word.endsWith("e") ? word.slice(0, -1) : word;

const stemsOf = text => String(text ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’]/g, "'").split(/[^\p{L}\p{N}']+/u).map(word => word.replace(/^'+|'s$|'+$/g, "")).filter(word => word && !SMALL.has(word)).map(word => bare(stem(word)));
// The same things stand on the lists from one question to the next.
const known = new Map();
/** The words that say something, in the form that is the same for all of them. */
export function stems(text) {
  const said = String(text ?? ""); let words = known.get(said);
  if (!words) { words = stemsOf(said); if (said.length < 200) { if (known.size > 6000) known.clear(); known.set(said, words); } }
  return [...words];
}
export const sameThing = (a, b) => { const x = stems(a), y = stems(b); return x.length ? x.join(" ") === y.join(" ") : flat(a).toLowerCase() === flat(b).toLowerCase(); };
const AMOUNT = /^(?:and (?:a )?(?:half|quarter|third) (?:of )?|[\d.,/\u00bc-\u00be\u2150-\u215e\u2013-]+ ?|(?:a|an|one|two|three|four|five|six|half) |(?:g|kg|mg|ml|cl|dl|l|oz|lbs?|pounds?|ounces?|grams?|kilos?|lit(?:er|re)s?|pints?|quarts?|gallons?|cups?|tbsps?|tsps?|(?:table|tea)spoons?|cans?|tins?|packs?|packets?|bottles?|cartons?|bags?|box(?:es)?|jars?|loa(?:f|ves)|slices?|cloves?|bunch(?:es)?|dozen|couple|pinch|sticks?|large|small|medium|big)\b\.? ?|of )+(?=\p{L})/iu;
/** What it is, without how much: "100 g bacon" and "two packs of bacon" are bacon. */
export const noAmount = text => flat(text).replace(AMOUNT, "").replace(/ ?\([^)]*\)|, .*$/g, "") || flat(text);
export const flat = text => String(text ?? "").replace(/\s+/g, " ").trim();

// One thing, though it has an "and" in it.
const PAIRS = /\bben and jerry'?s\b|\b(?:mac(?:aroni)?|half|salt|fish|oil|peanut butter|bread|pork|beans|rice|ham|cookies|sweet|surf|black|head|bed|washer|bacon|cheese|biscuits|chicken|spaghetti) and (?:cheese|half|pepper|chips|vinegar|jelly|butter pickles?|beans|cream|sour|turf|decker|shoulders|breakfast|dryer|egg (?:roll|sandwich|muffin)s?|onion (?:crisps|chips)|gravy|waffles|dumplings|meatballs)\b/gi;

// "Two and a half pounds of chicken" is one thing to buy.
const HALF = / and (?:a (?:half|quarter|third)|one half|three quarters)(?= \p{L})/giu;
/**
 * "Milk, eggs and bread" as single things. `shop` also cuts at a lone "and":
 * on a to-do list "clean and vacuum the car" stays one thing.
 */
const DOING = /^(?:call|text|email|write|read|wash|dry|fold|iron|clean|vacuum|mop|sweep|dust|scrub|wipe|rinse|cook|bake|cut|trim|chop|peel|sort|pack|unpack|print|sign|scan|copy|send|mail|pick|drop|pay|check|test|fix|mend|paint|sand|prime|plant|water|feed|walk|brush|bathe|buy|order|return|book|plan|find|get|go|meet|visit|drive|park|load|unload|empty|fill|charge|shop|eat|drink|run|stretch|rest|study|review|edit|proofread|finish|start|stop|open|close|lock|turn|move|lift|carry|measure|mix|stir|wrap|tape|label|file|shred|back|save|delete|update|install|download)$/i;
export function splitItems(text, shop = false) {
  const kept = [], hold = hit => `\u0001${kept.push(hit) - 1}\u0001`;
  // A comma inside a number is no gap between things.
  const line = String(text ?? "").replace(/^\s*[-*•]\s+/, "").replace(/\r?\n+\s*(?:[-*•]\s+|\d+[.)]\s+)?/g, ", ").replace(/\d,\d{3}\b/g, hold).replace(HALF, hold).replace(PAIRS, hold);
  const several = /[,;]/.test(line.replace(/[,;]\s*$/, "")), and = /\s+(?:and(?: also)?|&|plus|as well as)\s+/i;
  return line.split(/\s*[;,]\s*(?:(?:and|&|plus|also)\s+)?/i).flatMap(part => {
    const [first, ...more] = part.split(and);
    // "Buy a gift and wash the car" is two things, "clean and vacuum the car" one.
    // "Laundry, groceries and call mom" is three, "call mom, wash and dry the towels" is two.
    return shop || several && more.length && (first.trim().includes(" ") || !DOING.test(first.trim())) ? [first, ...more] : [part];
  }).map(part => flat(part.replace(/\u0001(\d+)\u0001/g, (_, at) => kept[at])).replace(/^(?:and|also|plus|then) /i, "").replace(/[.!?]+$/, "")).filter(part => /[\p{L}\p{N}]/u.test(part)).flatMap(part => standApart(part) ?? [part]);
}

/** A pasted list, one thing to a line: its dots, boxes, ticks and numbers stay behind, and so does a heading such as "Shopping:". */
export const pastedLines = text => String(text ?? "").split(/\r?\n/).map(line => flat(line.replace(/^\s*(?:[-*•◦‣·–—]\s*)?(?:\[[ xX✓]?\]|[☐☑☒✓✔□])?\s*(?:\d{1,2}[.)]\s+)?/u, ""))).filter((line, at, all) => /[\p{L}\p{N}]/u.test(line) && !(line.endsWith(":") && all.length > 1));

/** How a thing stands on its list: "some milk" is "milk", "to call mom" is "call mom". */
export const tidyItem = (text, shop = false) => { const plain = flat(text).replace(/^["“'](.+)["”']$/, "$1").replace(shop ? /^(\d{1,3}|two|three|four|five|six|seven|eight|nine|ten) more (?=\S)/i : /(?!)/, "$1 ").replace(shop ? /^(?:some(?: more)?|any|more|the|(?:an?|another)(?! (?:dozen|couple|few|pair|half|lot|pack|\p{L}+ of)\b)) (?=\S)/iu : /^to (?=\S)/i, ""); return plain || flat(text); };
export const capital = text => text.replace(/^\p{Ll}/u, letter => letter.toUpperCase());
/** "milk, eggs and bread" */
export const inWords = names => names.length < 2 ? names[0] ?? "" : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
/** "Eggs are", "milk is", "a gallon of milk is", "two onions are": on a list of things to do every line is one thing. */
export const several = (names, task = false) => names.length > 1 || !task && names.some(name => !/^(?:1|an?(?! (?:dozen|couple|few|pair)\b)|one)(?= )/i.test(flat(name)) && (/[^su]s$/i.test(noAmount(name)) && !/(?:^| )(?:molasses|hummus|swiss)$/i.test(name) || /^(?:[2-9]|\d{2,}|two|three|four|five|six|seven|eight|nine|ten|twelve) /i.test(flat(name))));
