/**
 * SUMS-3: sums the way people say them. "$64 times 3", "twelve times twelve",
 * "15 percent tip on 64 dollars", "3 shirts at $15 each plus 8% tax" and
 * "change from a 20 for 13.47" went to the small model, which guesses at
 * figures. Here the words become figures, and prices are added up. As with the
 * other sums, a message with a word that has no place goes on to Athena.
 */
import { cashIn, cents, signOf } from "./money-read.mjs";

const SMALL = Object.fromEntries("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ").map((word, n) => [word, n]));
const TENS = Object.fromEntries("twenty thirty forty fifty sixty seventy eighty ninety".split(" ").map((word, n) => [word, (n + 2) * 10]));
const BIG = { hundred: 100, thousand: 1e3, grand: 1e3, million: 1e6, billion: 1e9 };
const isNumber = word => word in SMALL || word in TENS || word in BIG;
const plainNumber = value => String(Number(value.toPrecision(15)));

/** "One hundred and twenty five" as 125; two numbers that only stand side by side stay two. */
function wordsToFigures(text) {
  const words = text.replace(/\b([a-z]+)-(?=[a-z])/g, (all, first) => (first in TENS ? `${first} ` : all)).split(" "), out = [];
  for (let i = 0; i < words.length;) {
    const bareWord = word => /^([a-z]+)[,;:?!.]?$/.exec(word ?? "")?.[1] ?? "", start = i, digits = /^([$€£]?)(\d[\d,]*(?:\.\d+)?)$/.exec(words[i]);
    let total = 0, part = 0, last = "", tail = "", sign = "";
    if (digits && bareWord(words[i + 1]) in BIG) { sign = digits[1]; part = Number(digits[2].replaceAll(",", "")); last = "figure"; i++; }
    else if (words[i] === "a" && bareWord(words[i + 1]) in BIG) { part = 1; last = "figure"; i++; }
    else if (!isNumber(bareWord(words[i])) || bareWord(words[i]) in BIG) { out.push(words[i++]); continue; }
    for (; !tail && i < words.length; i++) {
      const word = bareWord(words[i]);
      if (word === "and" && last in BIG && (bareWord(words[i + 1]) in SMALL || bareWord(words[i + 1]) in TENS)) continue;
      if (word in BIG && last) { if (word === "hundred") part *= 100; else { total += part * BIG[word]; part = 0; } }
      else if (word in TENS && (!last || last in BIG)) part += TENS[word];
      else if (word in SMALL && (!last || last in BIG || last in TENS && SMALL[word] > 0 && SMALL[word] < 10)) part += SMALL[word];
      else break;
      last = word; tail = /[,;:?!.]$/.exec(words[i])?.[0] ?? "";
    }
    let value = plainNumber(total + part);
    // "Two point five".
    if (!tail && words[i] === "point" && SMALL[bareWord(words[i + 1])] < 10) { value += "."; for (i++; SMALL[bareWord(words[i])] < 10; i++) value += SMALL[bareWord(words[i])]; }
    out.push(i > start ? `${sign}${value}${tail}` : words[i++]);
  }
  return out.join(" ");
}

const PARTS = { half: 2, third: 3, quarter: 4, fourth: 4, fifth: 5, sixth: 6, eighth: 8, tenth: 10 };
const D = "(\\d[\\d,]*(?:\\.\\d+)?)";
/** Small letters, figures for number words, and "$64" for "64 dollars". */
export function inFigures(text) {
  const said = String(text ?? "").toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, " ").trim()
    .replace(/\b(one|two|three|four|five|six|seven|\d) (half|third|quarter|fourth|fifth|sixth|eighth|tenth)s?\b(?= of\b)/g, (all, top, bottom) => `${SMALL[top] ?? top}/${PARTS[bottom]}`);
  return wordsToFigures(said)
    .replace(/(?<![\d.,])(\d{1,6}) and a half\b/g, "$1.5").replace(/(?<![\d.,/])(\d{1,6}) and (a|one|1|three|3) (?:quarters?|fourths?)\b(?! (?:of|to|past|after|till))/g, (all, whole, top) => `${whole}.${/^(?:three|3)$/.test(top) ? "75" : "25"}`).replace(new RegExp(`(?<![\\w.,])([$€£]?)${D}k\\b`, "g"), (all, sign, digits) => sign + plainNumber(Number(digits.replaceAll(",", "")) * 1000))
    .replace(new RegExp(`(?<![\\w.,$€£])${D} ?-?(dollars?|bucks?|euros?|quid)\\b`, "g"), (all, digits, word) => `${/^e/.test(word) ? "€" : /^q/.test(word) ? "£" : "$"}${digits}`)
    .replace(/(?<![\w.,$€£])(\d{1,3}) ?(?:cents?|¢)(?![a-z])/g, (all, many) => `$${(Number(many) / 100).toFixed(2)}`)
    .replace(/([$€£]\d+)(?: and)? \$0\.(\d\d)\b/g, "$1.$2").replace(/\b(\d{1,3}) percent\b/g, "$1%")
    .replace(/\ban? (?=[$€£]\d)/g, "");
}

// ---- Prices times how many -----------------------------------------------------
const P = "([$€£])?(\\d[\\d,]*(?:\\.\\d{1,2})?)", num = digits => Number(digits.replaceAll(",", ""));
const SAME = { lb: "pound", lbs: "pound", oz: "ounce", kg: "kilo", kilogram: "kilo", gal: "gallon", hr: "hour", ft: "foot", feet: "foot", person: "person", people: "person", ticket: "ticket" };
const one = word => SAME[word] ?? SAME[word.replace(/s$/, "")] ?? word.replace(/(?<=[sx]|ch|sh)es$|s$/, "");
const GOODS = new RegExp(`^(\\d{1,4}(?:\\.\\d{1,3})?|an?)((?: (?!at\\b|for\\b|x\\b|to\\b|of us\\b|am\\b|pm\\b)[a-z][a-z'-]*){0,4}) (at|@|x|for) ${P}(?: (each|apiece|a ?piece|(?:an?|per|the) ([a-z]+)))?$`);
const EXTRA = new RegExp(`^${P}(?: (?:for |of )?((?:the )?[a-z]+(?: [a-z]+)?))?$`), RATED = /^(\d{1,2}(?:\.\d+)?) ?% (?:sales )?(tax|tip|vat|gst)$/;
const ASKED = /^(?:how much (?:is|are|for|would|will|do|does)(?: it cost for| it be for)?|what(?:'s| is| would| do| does)?(?: the)?(?: total| cost| price)?(?: be)?(?: of| for)?|(?:the )?(?:total|cost|price)(?: of| for)|add up|calculate|work out) /;
const AFTER = /,? (?:(?:so )?(?:how much|what)(?:'s| is| does| do| will| would| are)?(?: (?:that|it|this|they|i|we|the))?(?: (?:cost|total|be|come to|pay|owe|spend|add up to))?(?: (?:in total|total|altogether|in all|all together))?|(?:in )?total|altogether|in all|cost)$/;
// "3 lbs of beef at 5.99 a pound": the price is for the pound, not for the beef.
const weighed = word => one(word).replace(/^lbs?$/, "pound").replace(/^oz$/, "ounce").replace(/^(?:kg|kilogram)$/, "kilo");
/** "3 shirts at $15 each", "2 pizzas at 14.99 and a 5 dollar tip", "2.5 lb at 3.99 a pound". */
export function goodsSum(text) {
  let said = inFigures(text).replace(/[?.!\s]+$/, ""); if (said.length > 160 || !/\b(?:at|x|each|apiece)\b|@/.test(said)) return null;
  const typed = said; said = said.replace(ASKED, "").replace(AFTER, ""); const asked = said !== typed;
  const mine = /^(?:if )?(?:i|we)(?:'m| am| are)? (?:want(?: to buy)?|need|buy|buying|get|getting|order|ordering|bought|got|ordered|have) /.exec(said);
  if (mine) { if (!asked) return null; said = said.slice(mine[0].length); }
  const cash = cashIn(signOf(said)), rows = [], rates = []; let priced = /[$€£]/.test(said), sum = 0, wares = 0;
  for (const part of said.split(/,? (?:and|plus|\+) |, /)) {
    const rate = RATED.exec(part); if (rate) { rates.push([Number(rate[1]), rate[2]]); continue; }
    const m = GOODS.exec(part);
    if (m) {
      const many = /^a/.test(m[1]) ? 1 : Number(m[1]), price = num(m[5]), noun = m[2].trim(), per = m[7];
      // "3 for $5" is the price of all three.
      if (m[3] === "for" && !m[6] || per && per !== "piece" && (!noun || one(noun.split(" ").at(-1)) !== one(per) && !(/^[a-z]+ of /.test(noun) && weighed(noun.split(" ")[0]) === weighed(per))) || !(many > 0)) return null;
      if (m[6]) priced = true; else if (asked && /\.\d\d$/.test(m[5])) priced = true;
      wares += many * price; sum += many * price; rows.push([`${m[1]}${noun ? ` ${noun}` : ""} at ${cash(price)}${per ? ` a ${per}`.replace(/ a (?=[aeiou])(?!one)/, " an ") : " each"}`, many * price]); continue;
    }
    const extra = EXTRA.exec(part); if (!extra || !extra[1] && !extra[3]) return null;
    // A second figure with a word of its own must be money: "and 2 kids" is not.
    if (!extra[1] && !/^(?:the )?(?:tip|tax|shipping|delivery|fee|postage)$/.test(extra[3])) return null;
    sum += num(extra[2]); rows.push([extra[3]?.replace(/^the /, "") ?? "", num(extra[2])]);
  }
  if (!wares || !priced) return null;
  // Tax and tip go on the goods, not on the tip or the delivery.
  const more = rates.map(([percent, word]) => [`${percent}% ${word}`, cents(wares * percent / 100)]), all = cents(sum + more.reduce((total, [, value]) => total + value, 0));
  if (rows.length === 1 && !more.length) return `**${cash(all)}** for ${rows[0][0]}.`;
  return `**${cash(all)}** in all.\n\n${[...rows, ...more].map(([name, value]) => `- ${name ? `${name[0].toUpperCase()}${name.slice(1)}: ` : ""}${cash(cents(value))}`).join("\n")}`;
}

// ---- Change ----------------------------------------------------------------------
const NOTE = "(?:my |the )?", PAID = `${NOTE}${P}(?: bill| note)?`, COST = "(?:for|if it(?:'s| is| costs?| was)|when it(?:'s| is| costs?| was)|on|and it (?:costs?|is|was)|if the (?:total|bill) is|if i (?:spend|spent)|if i buy something for|with a total of|for something that costs?) ";
const CHANGE = [
  [new RegExp(`^(?:how much |what(?:'s| is) (?:the |my )?)?(?:is the )?change (?:do i get |should i get |will i get |would i get |do i get back |should i get back |back )?(?:from|out of|for|on) ${PAID},? ${COST}${P}$`), [1, 2], [3, 4]],
  [new RegExp(`^(?:how much |what(?:'s| is) (?:the |my )?)?change (?:do i get |should i get |will i get |back )?${COST}${P} (?:and|if|when) i (?:pay|paid|give|gave)(?: them| him| her)?(?: with)? ${PAID}$`), [3, 4], [1, 2]],
  [new RegExp(`^(?:if )?(?:it|something|the (?:bill|total)) (?:costs?|is|was) ${P} (?:and|if) i (?:pay|paid|give|gave)(?: them| him| her)?(?: with)? ${PAID},? (?:how much|what(?:'s| is)?)(?: is)?(?: the| my)? change(?: do i get| should i get| will i get)?(?: back)?$`), [3, 4], [1, 2]],
  [new RegExp(`^(?:if )?i (?:have|had|got|start with) ${P} and (?:i )?(?:spend|spent|pay|paid|use|used) ${P}(?: on [a-z ]{2,20})?,? (?:how much|what)(?: money)?(?: is| do i have| will i have| would i have| did i have| have i got| i have)?(?: left)?(?: over)?$`), [1, 2], [3, 4], true],
];
const COINS = [[2000, "$20 bill"], [1000, "$10 bill"], [500, "$5 bill"], [100, "$1 bill"], [25, "quarter"], [10, "dime"], [5, "nickel"], [1, "penny", "pennies"]];
/** "Change from a 20 for 13.47", "I have 50 dollars and spend 32.50, how much is left". */
export function changeSum(text) {
  const said = inFigures(text).replace(/[?.!\s]+$/, "").replace(/\ba (?=\d)/g, ""); if (said.length > 140) return null;
  for (const [pattern, paid, cost, left] of CHANGE) {
    const m = pattern.exec(said); if (!m) continue;
    const have = num(m[paid[1]]), price = num(m[cost[1]]), cash = cashIn(signOf(said)), rest = cents(have - price);
    if (left) return rest < 0 ? `That is **${cash(-rest)}** more than you have.` : `**${cash(rest)}** left: ${cash(have)} minus ${cash(price)}.`;
    if (rest < 0) return `${cash(have)} is not enough. **${cash(-rest)}** is missing.`;
    if (!rest) return "No change: that is exactly the price.";
    let owed = Math.round(rest * 100); const pieces = [];
    for (const [size, name, many = `${name}s`] of COINS) { const n = Math.floor(owed / size); if (n) pieces.push(n === 1 ? `a ${name}` : `${n} ${many}`); owed -= n * size; }
    const list = pieces.length > 1 ? `${pieces.slice(0, -1).join(", ")} and ${pieces.at(-1)}` : pieces[0];
    return `**${cash(rest)}** change: ${cash(have)} minus ${cash(price)}.${signOf(said) === "$" && rest < 100 ? ` For example ${list}.` : ""}`;
  }
  return null;
}
