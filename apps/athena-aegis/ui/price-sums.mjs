/**
 * MONEY-2: prices in a shop. "30% off 80 dollars", "20% off and another 10% off
 * 120", "was 100 now 70, what percent off", "16 oz for 4.99 or 24 oz for 6.99".
 * As with the other money sums, every figure must have found its place.
 */
import { RegExp } from "./kept-pattern.mjs";
import { N, cashIn, cents, plainMoney, reader, signOf, value } from "./money-read.mjs";
import { NOT_A_SUM } from "./loan-sums.mjs";

const PERCENT = "(\\d{1,2}(?:\\.\\d+)?) ?(?:%|percent)", trim = n => Number(n.toFixed(1));
const money = said => { const cash = cashIn(signOf(said)); return amount => cash(cents(amount)); };

/** One or two discounts one after the other, and the tax on what is left. */
function discount(said) {
  if (!/\b(?:off|discount(?:ed)?|marked down|reduced)\b/.test(said) || /\b(?:good deal|should|weight|battery|calories|time|graph|chart|each|apiece|per|split|tip)\b/.test(said)) return null;
  // "What was it before the 20% off" asks for the price that came first, which this would take the discount off once more.
  if (/\b(?:what|how much)\b.*\b(?:originally|to begin with|before (?:the |a |an |any )?(?:discount|sale|\d))|^(?:the )?price before\b/.test(said) || /(?<!\d (?:is|was) (?:the |its |my )?)\b(?:original|full|regular|normal|old|list) price\b(?!(?: (?:is|was|of|for))* ?[$€£]?\d)/.test(said)) return null;
  const read = reader(said), cuts = [];
  for (let cut; cuts.length < 3 && (cut = read.take(new RegExp(`(?:(?:an? )?(?:extra|additional|another|further) )?${PERCENT} (?:off|discount(?:ed)?|reduction)\\b(?: of(?= [$€£\\d]))?`), new RegExp(`\\b(?:discount(?:ed)?|marked down|reduced)(?: (?:of|by|is))? ${PERCENT}`)));) cuts.push(Number(cut[1]));
  const tax = read.take(new RegExp(`${PERCENT} (?:sales )?(?:tax|vat|gst)\\b`), new RegExp(`\\b(?:tax|vat|gst)(?: (?:of|is|at))? ${PERCENT}`)), price = read.take(new RegExp(N));
  if (!cuts.length || cuts.length > 2 || !price || !read.clean() || tax && !/\b(?:plus|and|with|then|after|add)\b/.test(said)) return null;
  const full = value(price[1], price[2]), cash = money(said); if (!(full > 0)) return null;
  // One discount is told as a plain sum is, without a sign when none was named.
  if (cuts.length === 1 && !tax) { const plain = /[$€£]|\b(?:dollars?|bucks|euros?|quid)\b/.test(said) ? cash : amount => cash(amount).slice(1); return `${cuts[0]}% off ${plain(full)} is ${plain(full * (1 - cuts[0] / 100))}. You save ${plain(cents(full - cents(full * (1 - cuts[0] / 100))))}.`; }
  const steps = []; let now = full; for (const cut of cuts) steps.push(now = cents(now * (1 - cut / 100)));
  const saved = `You save ${cash(full - now)}${cuts.length > 1 ? `, which is ${trim((1 - now / full) * 100)}% in all, not ${trim(cuts[0] + cuts[1])}%` : ""}.`, taxed = tax && now * (1 + Number(tax[1]) / 100);
  return `**${cash(taxed || now)}**${tax ? ` with ${tax[1]}% tax. Before tax it is ${cash(now)}` : ""}.${cuts.length > 1 ? ` The first ${cuts[0]}% off makes ${cash(steps[0])}, and ${cuts[1]}% off that makes ${cash(steps[1])}.` : ""} ${saved}`;
}

// "On sale for 20% off" names no price.
const NOT_RATE = "(?![\\d.,]* ?(?:%|percent))";
/** "Was 100 now 70, what percent off is that". */
function percentOff(said) {
  if (!/%|\b(?:percent\w*|discount|how much (?:off|did i save|do i save|am i saving))\b/.test(said) || /\b(?:weigh\w*|weight|pounds|lbs?|kg|calories|graph|stock|shares?|tax|vat|gst|tip)\b/.test(said)) return null;
  const read = reader(said), was = read.take(new RegExp(`\\b(?:was|from|originally|regular(?:ly)?|normally|usually|instead of|down from|full price)(?: (?:price|is|was|cost|costs|of))* ${N}${NOT_RATE}`)), now = was && read.take(new RegExp(`\\b(?:now|to|down to|for|on sale(?: for)?|is|at|paid|pay|sale price)(?: (?:only|just|costs|is|of))* ${N}${NOT_RATE}`));
  if (!was || !now || !read.clean()) return null;
  const full = value(was[1], was[2]), sale = value(now[1], now[2]), cash = money(said); if (!(full > sale && sale > 0)) return null;
  return `**${trim((1 - sale / full) * 100)}% off**. You save ${cash(full - sale)} on ${cash(full)}.`;
}

// [what it is measured in, how much of it, its name in the answer]
const UNITS = [
  [/^(?:fl\.? ?oz|fluid ounces?)$/, "volume", 29.5735, "fl oz"], [/^(?:oz|ounces?)$/, "weight", 28.3495, "oz"], [/^(?:lbs?|pounds?)$/, "weight", 453.592, "lb"], [/^(?:kg|kilos?|kilograms?)$/, "weight", 1000, "kg"], [/^(?:g|grams?)$/, "weight", 1, "g"],
  [/^(?:ml|milliliters?|millilitres?)$/, "volume", 1, "ml"], [/^(?:l|liters?|litres?)$/, "volume", 1000, "l"], [/^gallons?$/, "volume", 3785.41, "gallon"], [/^quarts?$/, "volume", 946.353, "quart"],
  [/^(?:packs?|count|ct|pieces?|rolls?|eggs?|cans?|bottles?|diapers|nappies|pods?|sheets?|wipes|bags?|tablets?|bars?|batteries)$/, "count", 1, "one"],
];
const UNIT = "(fl\\.? ?oz|fluid ounces?|oz|ounces?|lbs?|pounds?|kg|kilos?|kilograms?|grams?|g|ml|milliliters?|millilitres?|liters?|litres?|l|gallons?|quarts?|packs?|count|ct|pieces?|rolls?|eggs?|cans?|bottles?|diapers|nappies|pods?|sheets?|wipes|bags?|tablets?|bars?|batteries)";
const PRICE = "[$€£]? ?(\\d+(?:\\.\\d{1,2})?)(?: ?(?:dollars?|bucks|euros?|quid))?(?![\\d.]| ?(?:people|persons|days?|weeks?|minutes?|hours?|%|percent))", SIZE = "(\\d+(?:\\.\\d+)?)[ -]?";
/** Two or three sizes of the same thing: which one costs least for what is in it. */
function cheaper(said) {
  if (!/\b(?:or|vs|versus|cheaper|cheapest|better|best|which|per)\b/.test(said) || !/[$€£]|\d\.\d\d\b|\b(?:cheap\w*|deal|buy|value|price|costs?|dollars?|bucks|euros?)\b/.test(said) || /%|percent|\b(?:recipe|cook|bake|calories|protein)\b/.test(said)) return null;
  const read = reader(said), sizes = [];
  for (let found; sizes.length < 4 && (found = read.take(new RegExp(`${SIZE}${UNIT}\\b(?: (?:box|bag|pack|can|bottle|jar|one|size|of [a-z]+))?(?: (?:for|at|is|costs?|are|=))* ${PRICE}`)));) sizes.push([found[1], found[2], found[3]]);
  if (!sizes.length) for (let found; sizes.length < 4 && (found = read.take(new RegExp(`${PRICE} (?:for|buys|gets)(?: an?| the)? ${SIZE}${UNIT}\\b`)));) sizes.push([found[2], found[3], found[1]]);
  if (sizes.length < 2 || sizes.length > 3 || !read.clean()) return null;
  const sign = signOf(said), of = sizes.map(([many, word, price]) => { const unit = UNITS.find(([name]) => name.test(word)); return { many: Number(many), word, price: Number(price), unit, cost: Number(price) / (Number(many) * unit[2]) }; });
  if (of.some(each => !(each.many > 0 && each.price > 0) || each.unit[1] !== of[0].unit[1])) return null;
  // Small units would cost a tenth of a cent: count by a hundred of them.
  const [, , size, name] = of[0].unit, step = name === "g" || name === "ml" ? 100 : 1, per = step > 1 ? `100 ${name}` : name === "one" ? "each" : name;
  const cost = each => { const amount = each.cost * size * step; return `${amount >= 1 ? cashIn(sign)(amount) : sign === "$" || sign === "€" ? `${trim(amount * 100)} cents` : sign === "£" ? `${trim(amount * 100)}p` : cashIn(sign)(amount)} ${per === "each" ? "each" : `per ${per}`}`; }, label = each => `${each.many} ${each.word}`;
  const order = [...of].sort((a, b) => a.cost - b.cost), [low, next] = order, gap = Math.round((1 - low.cost / next.cost) * 100);
  const rows = of.map(each => `- ${label(each)} for ${cashIn(sign)(each.price)}: ${cost(each)}`).join("\n");
  return `${gap < 1 ? "They cost the same for what is in them." : `**The ${label(low)} for ${cashIn(sign)(low.price)}** is cheaper, by about ${gap}% for the same amount.`}\n\n${rows}`;
}

export function priceSum(text) {
  const said = plainMoney(text); if (said.length > 200 || !/\d/.test(said) || NOT_A_SUM.test(said)) return null;
  return cheaper(said) ?? percentOff(said) ?? discount(said);
}
