/**
 * LISTS-3: the things in one of her answers, for a list of the owner's.
 *
 * Her model writes recipes and dinner plans, but it cannot touch a list, and
 * asked to it only says that it can't, or that it did. So it never hears that
 * part: "plan dinners for the week and put what I need on my shopping list" is
 * asked as "plan dinners for the week", with the things to buy at the end. The
 * app takes them out of the answer and puts them on the list itself.
 */
import { RegExp } from "./kept-pattern.mjs";
import { isFood, isGrocery } from "./list-aisles.mjs";
import { flat, noAmount, splitItems, stems } from "./list-words.mjs";

const LIMIT = { lines: 60, text: 200 };
const BUY = /^(?:(?:your|the|my|full|complete|weekly|final) )*(?:shopping|grocery|groceries)(?: list)?\b|\bto buy\b|\byou(?:'ll| will)? need(?: to (?:buy|get))?:?$/i, INGREDIENTS = /\bingredients?\b/i;
// What comes after the things: how to make it, or the next dinner.
const OTHER = /^(?:instructions?|method|directions?|steps?|preparation|how to|to (?:make|cook|serve)|tips?|notes?|equipment|serving|variations?|enjoy|(?:mon|tues|wednes|thurs|fri|satur|sun)day|day \d|(?:dinner|meal|menu)(?: plan| ideas)?\b(?! list)|recipes?)\b/i;
const bareLine = line => flat(line.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/(\*\*|__|`|~~)/g, "").replace(/(^|\s)[*_](\S[^*_]*)[*_](?=\s|$|[,.:;])/g, "$1$2")).replace(/[.;,]$/, "");

/** Every line of an answer that is one of a list, under the heading it stands under. */
function read(answer) {
  const found = { bullets: [], numbers: [], ingredients: [], buy: [], named: new Map() }; let under = "", title = "", open = null;
  for (const line of String(answer ?? "").split(/\r?\n/)) {
    const bullet = /^(\s*)[-*•+]\s+(?:\[[ xX]\]\s*)?(.+)$/.exec(line), number = /^\s*\d{1,2}[.)]\s+(.+)$/.exec(line), words = bareLine(bullet?.[2] ?? number?.[1] ?? line.replace(/^#+\s*/, ""));
    if (!bullet && !number) {
      if (!words || !/^#+\s|^\*\*[^*]+\*\*:?$|:$/.test(line.trim())) continue;
      if (BUY.test(words)) under = "buy"; else if (INGREDIENTS.test(words)) under = "ingredients"; else if (OTHER.test(words)) under = "";
      title = words.replace(/:$/, ""); open = null; continue;
    }
    // "[item] [amount]" is a form she left empty.
    if (!words || words.length > LIMIT.text || /^(?:\[[^\]]*\]|<[^>]*>|_{2,}|\.+|…|(?:item|thing|amount|ingredient)(?: (?:\d|name))?|[\s,:()–-])+$/i.test(words)) continue;
    // "- Produce" with its own lines under it is a heading too.
    if (bullet && open && bullet[1].length > open.depth && (open.words.endsWith(":") || !isGrocery(noAmount(open.words)))) for (const list of open.on) if (list.at(-1) === open.words) list.pop();
    const on = [bullet ? found.bullets : found.numbers, ...(bullet && under ? [found[under]] : [])];
    if (title) { if (!found.named.has(title.toLowerCase())) found.named.set(title.toLowerCase(), []); on.push(found.named.get(title.toLowerCase())); }
    for (const list of on) list.push(words);
    open = bullet ? { depth: bullet[1].length, words, on } : null;
  }
  return found;
}
/**
 * The lines of an answer that are a list. For "the ingredients" only those
 * under that heading; the steps of a recipe are not something to buy.
 * @param {string} name the heading they were asked for under, if any
 */
export function linesOf(answer, which = "all", name = "") {
  const { bullets, numbers, ingredients, buy, named } = read(answer), own = name && named.get(name.toLowerCase());
  const needed = buy.length ? buy : ingredients.length ? ingredients : null;
  const lines = own?.length ? own : which === "all" ? (buy.length ? buy : bullets.length ? bullets : numbers) : needed ?? (which === "asked" && !bullets.length ? numbers : bullets);
  // "1 Up, 2 Coco, 3 Frozen" under bullets is counting; and a small model can write one line forty times.
  const counted = lines.length > 2 && lines.every((line, at) => line.startsWith(`${at + 1} `)) && lines.filter(line => isGrocery(noAmount(line))).length * 2 < lines.length;
  const seen = new Set(), once = (counted ? lines.map(line => line.replace(/^\d+ /, "")) : lines).filter(line => !seen.has(line.toLowerCase()) && seen.add(line.toLowerCase()));
  return once.slice(0, LIMIT.lines);
}

const UNIT = "(?:g|kg|mg|ml|cl|dl|l|oz|lbs?|pounds?|ounces?|grams?|kilos?|lit(?:er|re)s?|pints?|quarts?|gallons?|cups?|tbsps?|tsps?|(?:table|tea)spoons?|cans?|tins?|packs?|packets?|packages?|bottles?|cartons?|bags?|box(?:es)?|jars?|loa(?:f|ves)|slices?|blocks?|tubs?|cloves?|heads?|bunch(?:es)?|dozen|pinch|sticks?|pieces?|fillets?|stalks?)";
const MUCH = `(?:about |~)?(?:[\\d\\u00bc-\\u00be\\u2150-\\u215e][\\d.,/\\u00bc-\\u00be\\u2150-\\u215e]*(?: ?(?:or|to|[-\\u2013]) ?\\d+)?|an?|one|two|three|four|half an?)(?: (?:small|medium|large|big))?(?: ?${UNIT}\\b\\.?)?(?: \\([^)]*\\))?`;
const AFTER = new RegExp(`^([\\p{L}][^:,;]{1,60}?)(?::| [-\\u2013]|,) (${MUCH})$`, "iu");
// "Onion, finely diced" and "basil, for garnish": what the cook does with it, not what is bought.
const KITCHEN = /, (?:(?:very|finely|roughly|coarsely|freshly|thinly|lightly) )*(?:minced|diced|chopped|sliced|grated|shredded|peeled|crushed|cubed|melted|softened|beaten|whisked|drained|rinsed|divided|halved|quartered|trimmed|cooked|crumbled|torn|juiced|zested|toasted|pitted|cut|at room|for|to|plus more|or more)\b.*$/i;
const small = text => /^\p{Lu}\p{Ll}/u.test(text) ? text[0].toLowerCase() + text.slice(1) : text;

// "4 cups salt, 4 cups pepper, 4 cups eggs": a small model that has lost count writes its last amount
// in front of everything. "2 cans" or "1 tsp" of four things can be right, "4 cups" of eggs or "1 lb" of garlic among them can't.
const HOW_MUCH = new RegExp(`^(${MUCH}) (?=\\p{L})`, "iu"), MEASURE = new RegExp(`\\d ?${UNIT}\\b`, "i"), ONE_SPOON = /^(?:1|an?|one)\b(?! ?(?:g|kg|l|lbs?|pounds?|oz|ounces?|cups?|pints?|quarts?|gallons?|lit(?:er|re)s?|kilos?|grams?)\b)/i;
const NEVER_SO_MUCH = /\b(?:salt|pepper|garlic|eggs?|cumin|paprika|oregano|basil|thyme|rosemary|parsley|cilantro|cinnamon|nutmeg|ginger|vanilla|baking (?:powder|soda)|yeast|bread|buns?|tortillas?|lemons?|limes?|bay lea(?:f|ves)|seasoning|spices?|oil|vinegar|(?:soy|hot|fish|worcestershire) sauce|mustard|ketchup|honey)\b/i;
function withoutCopies(items) {
  const much = items.map(text => { const hit = HOW_MUCH.exec(text)?.[1].toLowerCase() ?? ""; return MEASURE.test(hit) ? hit : ""; }), copied = new Set();
  for (const each of new Set(much.filter(Boolean))) {
    let run = 0, most = 0, all = 0; for (const other of much) { run = other === each ? run + 1 : 0; most = Math.max(most, run); all += other === each; }
    if (!ONE_SPOON.test(each) && (most >= 4 || all >= 5) && items.some((text, at) => much[at] === each && NEVER_SO_MUCH.test(text))) copied.add(each);
  }
  return copied.size ? items.map((text, at) => copied.has(much[at]) ? capitalized(text.slice(much[at].length + 1)) : text) : items;
}
const capitalized = text => text.replace(/^of /i, "").replace(/^\p{Ll}/u, letter => letter.toUpperCase());

/** Lines of an answer as things to buy: "Eggs: 2 large" is "2 large eggs", and "Dairy: milk, butter" is two things. */
export function toBuy(lines) {
  return withoutCopies(lines.flatMap(line => {
    const text = flat(line.replace(/,? (?:to taste|as needed)\b/gi, "").replace(KITCHEN, "").replace(/:$/, "")), much = AFTER.exec(text); if (much) return [`${much[2]} ${small(much[1])}`];
    const kind = /^([\p{L}][\p{L} &'/-]{1,30}): (.+)$/u.exec(text), rest = kind?.[2] ?? text, parts = splitItems(rest, true);
    if (kind && parts.some(part => isGrocery(noAmount(part)))) return parts;
    return !kind && /,/.test(rest) && parts.length > 1 && parts.every(part => isGrocery(noAmount(part))) ? parts : [text];
  }).filter(text => /\p{L}/u.test(text) && !/^(?:(?:hot|cold|warm|boiling|tap|ice|pasta|salted) )*water$/i.test(noAmount(text))).slice(0, LIMIT.lines));
}

// What a till prints beside a product: its price, and the letter of its tax.
const PRICE = new RegExp(`\\s*(?:[-\u2013:,(|@=]|\\b(?:at|for|costs?)\\b)?\\s*(?:[$\u20ac\u00a3]\\s?\\d[\\d.,]*|\\d+[.,]\\d{2}(?:\\s?(?:[$\u20ac\u00a3]|(?:usd|eur|gbp|dollars?|euros?)\\b))?(?![\\d%]|\\s?${UNIT}\\b))(?:\\s?(?:each|ea|\\/\\s?\\w+|per \\w+)\\b)?(?:\\s*\\))?(?:\\s+[A-Z]{1,2}(?=\\s*$))?`, "gi");
// And around the products: the shop, the day, the sums. "Cash: $20", but not "Cashews".
const TILL = /^(?:(?:(?:sub|grand )?-? ?total|(?:sales |state |local |food )?tax(?:es)?|vat|amount(?: due| paid| tendered)?|change(?: due)?|cash|(?:credit |debit |gift )?card|visa|master ?card|amex|debit|credit|balance(?: due)?|payment(?: method)?|paid|date(?: and time)?|time|(?:store|shop|merchant|business|market)(?: name| number)?|name|address|location|(?:tele)?phone(?: number)?|cashier|register|terminal|receipt(?: number)?|order(?: number)?|transaction(?: id| number)?|discounts?|savings?|coupons?|(?:number of )?items?(?: sold| count)?|tip|gratuity|bag fee|price|qty|quantity|product|summe|gesamt(?:summe|betrag)?|zwischensumme|mwst|datum|uhrzeit|totale|somme|tva|iva|fecha|importe)\s*(?=[:#(|$\u20ac\u00a3\d-]|$)|thank you\b|thanks for\b|you saved\b|have a (?:nice|great|good)\b)/i;
const RULE = /^[\s|:=_*-]*$/, cell = line => /^\s*\|.*\|\s*$/.test(line) ? line.split("|").find(part => /\p{L}{2}/u.test(part)) ?? "" : line;
// "Large Eggs 12CT" and "Milk 1GL": the till puts the size behind.
const SIZE = new RegExp(`\\s+\\d[\\d.,]*\\s?(?:${UNIT}|gls?|gal|ct|pks?|ea|pcs?)$`, "i"), knownGood = text => isGrocery(noAmount(text.replace(PRICE, "").replace(SIZE, "")));
const ONE = new RegExp(`^1 (?!${UNIT}\\b)(?=\\p{L})`, "iu");
// "1 unit orange juice", "Butter, 1 unit", "Eggs, 2 items": her word for one of them.
const EACH = "(?:units?|items?|each|ea|pcs?|pieces?|count|ct)", counted = text => text.replace(new RegExp(`^(\\d+) ${EACH}\\.?(?: of)? (?=\\p{L})`, "iu"), "$1 ").replace(new RegExp(`^(\\p{L}.*?),? \\(?(\\d+) ${EACH}\\.?\\)?$`, "iu"), "$2 $1").replace(/^(\p{L}.*?) \((\d+)\)$/u, "$2 $1");
// "Orange Juice" is how a till writes it. Names of places and kinds keep their capital.
const NAMED = /^(?:Greek|French|Italian|Swiss|Mexican|Thai|English|German|Irish|Danish|Dijon|Caesar|Worcestershire|Brussels|Roma|Gala|Fuji|Idaho|Yukon|Granny|Smith|Honeycrisp)$/;
// "BUTTER UNSLTD", "GRND COFFEE": a till has room for twenty letters.
const SHORT = { unsltd: "unsalted", sltd: "salted", grnd: "ground", brst: "breast", brsts: "breasts", bnls: "boneless", sknls: "skinless", chkn: "chicken", chkin: "chicken", grk: "Greek", ygrt: "yogurt", yog: "yogurt", whl: "whole", org: "organic", chs: "cheese", ched: "cheddar", chdr: "cheddar", mozz: "mozzarella", parm: "parmesan", pnut: "peanut", bttr: "butter", btr: "butter", mlk: "milk", tom: "tomato", toms: "tomatoes", strwbry: "strawberry", strwbrs: "strawberries", bluebrs: "blueberries", frz: "frozen", frzn: "frozen", slcd: "sliced", shrd: "shredded", shrdd: "shredded", grn: "green", prk: "pork", bcn: "bacon", saus: "sausage", jce: "juice", jc: "juice", sce: "sauce", lrg: "large", lg: "large", sml: "small", swt: "sweet", brd: "bread", crm: "cream", veg: "vegetable", broc: "broccoli", twl: "towels", twls: "towels", ppr: "paper", deterg: "detergent" };
const inFull = text => text.replace(/(?<![\p{L}\d])\p{L}{2,8}(?![\p{L}\d])/gu, word => { const long = Object.hasOwn(SHORT, word.toLowerCase()) ? SHORT[word.toLowerCase()] : ""; return !long ? word : /^\p{Lu}{2}/u.test(word) ? long.toUpperCase() : /^\p{Ll}/u.test(word) ? long.toLowerCase().replace("greek", "Greek") : long[0].toUpperCase() + long.slice(1); });
const plainCase = text => {
  if (/\p{Lu}{4}/u.test(text) && !/\p{Ll}{2}/u.test(text.replace(/^\d\S* \p{Ll}+/u, ""))) return text.toLowerCase().replace(/greek/, "Greek");
  return isFood(noAmount(text)) && !/(?<!\d)\p{Lu}{2}/u.test(text) && (/^\d/.test(text) || /\p{Lu}\p{Ll}+ \p{Lu}\p{Ll}/u.test(text)) ? text.replace(/\p{Lu}\p{Ll}+/gu, word => NAMED.test(word) ? word : word.toLowerCase()) : text;
};
/** Lines without a bullet, and "It lists milk, brown bread and eggs." */
function unmarked(answer) {
  const lines = String(answer ?? "").split(/\r?\n/).filter(line => !RULE.test(line)), short = lines.map(cell).filter(line => line.trim() && !/[.!?:]\s*$|^\s*#/.test(line)).map(bareLine).filter(line => line.length <= 60 && line.split(" ").length <= 9 && !BUY.test(line)).filter((line, at, all) => all.indexOf(line) === at);
  if (short.length > 1 || short.length && knownGood(short[0])) return short;
  let best = [];
  for (const line of lines) for (const sentence of bareLine(line).replace(/,? (?:for |with |and )?(?:a |the )?(?:sub|grand )?total\b.*$/i, "").split(/(?<=[.!?])\s+/)) {
    const first = sentence.indexOf(","), head = sentence.slice(0, first < 0 ? sentence.length : first), lead = /^.*(?::|\b(?:are|is|was|were|lists?|shows?|says?|includes?|has|have|contains?|sees?|bought|got|need|buy|with)\b)\s+/i.exec(head)?.[0] ?? "";
    const parts = splitItems(sentence.slice(lead.length).replace(/[.!?]$/, ""), true); if (parts.length > 1 && parts.length > best.length && parts.filter(knownGood).length * 2 >= parts.length) best = parts;
  }
  return best;
}
/** She read it out first and wrote it once more under the heading she was asked for: only that counts. */
function unmarkedUnder(answer, name) {
  const lines = String(answer ?? "").split(/\r?\n/), from = name ? lines.findLastIndex(line => bareLine(line).replace(/:$/, "").toLowerCase() === name.toLowerCase()) : -1, under = from < 0 ? [] : unmarked(lines.slice(from + 1).join("\n"));
  return under.length > 1 ? under : unmarked(answer);
}
/**
 * What her answer about a receipt, a photo or a page holds: the things, without
 * prices, sums and the name of the shop. With `food`, `left` is what isn't food.
 */
export function fromPaper(answer, { shop = true, food = false, name = "" } = {}) {
  const marked = linesOf(answer, "asked", name), found = marked.length ? marked : unmarkedUnder(answer, name); if (!shop) return { items: found, left: [] };
  const goods = found.filter(line => !TILL.test(line)).map(line => flat(line.replace(/\u2014/g, "\u2013").replace(PRICE, " ")).replace(/^(\d+) ?[x\u00d7] ?(?=\p{L})|^(\d+) ?[@] ?/iu, (_, many) => many > 1 ? `${many} ` : "").replace(/^(.*\p{L}.*?),? ?\(?[x\u00d7] ?(\d+)\)?$/iu, (_, what, many) => many > 1 ? `${many} ${what}` : what).replace(/[\s,:;(|\u2013\u2014-]+$/, "").replace(/ ?[:\u2013-] ?1$/, "")).map(line => inFull(counted(line).replace(ONE, ""))).filter(line => /\p{L}{2}/u.test(line));
  const items = toBuy(goods).map(plainCase), other = food ? items.filter(text => isFood(noAmount(text)) === false) : [];
  return { items: items.filter(text => !other.includes(text)), left: other };
}
// "What can I cook with it" and "how much was it" have other things in their answers.
const ON_PAPER = /\b(?:receipt|bill|items?|products?|bought|list|read|what(?:'?s| is| are| does| do)?\b.*\b(?:on|in|say|buy|this|that|it))\b/i, NOT_THAT = /\b(?:cook|make|recipes?|meals?|dinners?|cost|totals?|how much|spen[dt]|prices?|pay|paid)\b/i;
/** The things her last answer already read from it, or [] when she should look again. */
export function readBefore({ question = "", answer = "", food = false }) {
  if (!ON_PAPER.test(question) || NOT_THAT.test(question)) return [];
  const { items } = fromPaper(answer, { food }), known = items.filter(knownGood).length;
  return items.length > 1 && (food ? items.every(text => isFood(noAmount(text))) : known * 2 >= items.length) ? items : [];
}

/**
 * How she reads a receipt for a list, with the prices and with what isn't food:
 * asked for the food alone she left the butter out and nobody knew. What
 * belongs on the list is sorted out by `fromPaper`, which can say what it left.
 */
export const PAPER_WAY = "List every product on it, with how many where it says so and with its price, one after the other from the first line to the last. Skip none.";

/** What a recipe in this answer needs, or [] when it isn't one. */
export function recipeNeeds(answer) {
  const { buy, ingredients } = read(answer), needs = toBuy(buy.length ? buy : ingredients); return needs.length > 1 && needs.filter(text => isGrocery(noAmount(text))).length * 2 >= needs.length ? needs : [];
}

// "Monday: tacos" and "Sheet pan chicken with potatoes and broccoli" are dinners, nothing to look for in a shop.
const DINNER = /^(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:breakfast|lunch|dinner|supper|snack|dessert|day|meal|night)(?: \d+)?)\b.*[:\u2013-]/i;
const dinners = lines => lines.length > 1 && (lines.filter(line => DINNER.test(line)).length * 2 >= lines.length || lines.filter(line => isGrocery(noAmount(line)) || stems(line).length < 3).length * 3 < lines.length);
export const THAT = /^(?:(?:all|both|each|any)(?: (?:of|these|those|that))*|(?:all )?(?:of )?(?:that|this|it|these|those|them)|(?:(?:these|those|the|all) )+(?:recipes?|meals?|dinners?|dish(?:es)?|ideas?|week|plan|menu))$/i;

const FOR_THAT = new RegExp(`^(?:so |and )*what(?: all| else)? (?:do|will|would|should|must) (?:i|we) (?:still |also )?(?:need|have|buy|get)(?: to)?(?: buy| get| pick up| have)?(?: for| from the store for| at the store for| to (?:make|cook|do))? ${THAT.source.slice(1)}`, "i");
/** Only a question that says so needs the internet: what a dinner takes, she knows. */
export const ONLINE = /\b(?:online|internet|web ?(?:site|page)?s?|google|search|look(?:ing)? (?:(?:it|that|them|this) )?up|https?|www|[a-z0-9-]+\.(?:com|org|net|co))\b/i;

/**
 * What to ask her model first, or "" when her last answer has it already.
 * @param {object} ask "take" from parseListRequest: `ask` is a question said in
 * the same breath, `about` what the things are for ("lasagna", "that")
 */
export function askFirst(ask, { answer = "", shopping = false, todo = false } = {}) {
  if (ask?.do !== "take") return "";
  // "What do I need for all that?" may be answered already, further up in the same answer.
  if (ask.ask) return shopping && !ONLINE.test(ask.ask) && recipeNeeds(answer).length && FOR_THAT.test(ask.ask) ? "" : ask.ask;
  const named = ask.about && !THAT.test(ask.about) ? ask.about : "", has = ask.which !== "all" && (shopping ? recipeNeeds(answer) : linesOf(answer, "asked")).length > 1;
  const need = what => `What do I need${shopping ? " to buy" : todo ? " to do" : ""}${what}?`;
  if (named) { const words = stems(answer); return has && stems(named).every(word => words.includes(word)) ? "" : need(` for ${named}`); }
  if (ask.which === "all") return shopping && dinners(linesOf(answer)) ? need(" for all of that") : "";
  return has || !answer ? "" : need(" for all of that");
}
/** That question with how to write the answer, for her model only. */
export const askForList = (question, heading, shopping = true) => `${question}\n\nDo not ask me anything first: where I left something open, choose what suits most people. End your answer with ${shopping ? "everything needed" : "the list"} under the heading "${heading}", as bullets: one thing on each line${shopping ? ", with its amount first" : ""}.`;
