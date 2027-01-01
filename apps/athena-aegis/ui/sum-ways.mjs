/**
 * SAID-RIGHT-1: sums with a second step said in the same breath, which went to
 * the small model: "half of 250 plus 30", "15% of 64.50 rounded up", "6 months
 * of a 14.99 subscription", "2 for 5 dollars if I buy 7". Every step is shown.
 * `said` is the message as daily-sums.mjs tidies it. Pure words, no DOM.
 */
import { kept } from "./kept-pattern.mjs";
import { cashIn, cents, signOf } from "./money-read.mjs";

const D = "(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?|\\.\\d+)", N = `[$€£]?${D}(?: dollars?| bucks)?`, num = text => Number(String(text).replaceAll(",", ""));
const whole = words => kept(`^(?:${words})$`), neat = (value, places = 2) => value.toLocaleString("en-US", { maximumFractionDigits: places });
const WHAT = "(?:(?:what(?:'s| is| are)|how much (?:is|are|for|would)|calculate|work out) )?", ROUND = "(?:,? (?:and )?round(?:ed)?(?: it)?(?: (up|down|off))?(?: to (?:the )?(?:nearest |next )?(whole number|whole|dollar|cent|ten|hundred|10|100))?)";
const PARTS = { half: [1, 2], third: [1, 3], quarter: [1, 4], fourth: [1, 4], fifth: [1, 5], tenth: [1, 10] };
const PART = "(?:(half|(?:an? |1 )?(?:third|quarter|fourth|fifth|tenth))|(\\d{1,2})[/ ](\\d{1,2}|thirds|quarters|fourths|fifths|tenths)|(\\d{1,3}(?:\\.\\d+)?) ?%) of ";
const STEP = `(?:,? (plus|minus|times|divided by|and add|and take away|\\+|-|x|\\*|/) ${N}(%)?)`, NAME = { half: "Half", third: "A third", quarter: "A quarter", fourth: "A quarter", fifth: "A fifth", tenth: "A tenth" };
const partOf = (word, top, low, percent) => { if (percent) return { times: num(percent) / 100, name: `${percent}%` }; if (word) { const key = word.replace(/^(?:an?|1) /, ""); return { times: PARTS[key][0] / PARTS[key][1], name: NAME[key] }; } const under = /\d/.test(low) ? Number(low) : PARTS[low.replace(/s$/, "")][1]; return under ? { times: top / under, name: `${top}/${under}` } : null; };
const rounded = (value, way, to) => { const size = /ten|^10$/.test(to ?? "") ? 10 : /hundred|100/.test(to ?? "") ? 100 : to === "cent" ? .01 : 1, by = value / size + (way === "up" ? -1e-9 : way === "down" ? 1e-9 : 0); return cents((way === "up" ? Math.ceil(by) : way === "down" ? Math.floor(by) : Math.round(by)) * size); };

/** "Half of 250 plus 30": 125, and 30 more is 155. One step after the part, and then the rounding. */
function partThenStep(said) {
  const m = whole(`${WHAT}${PART}${N}${STEP}?${ROUND}?`).exec(said), money = signOf(said), cash = cashIn(money), show = value => (/[$€£]/.test(said) ? cash(cents(value)) : neat(value, 4)); if (!m) return null;
  const [, word, top, low, percent, from, op, more, rate, way, to] = m, round = /\bround/.test(said); if (!op && !round) return null; const part = partOf(word, top, low, percent); if (!part) return null;
  const first = part.times * num(from), by = rate ? num(more) / 100 : num(more), lines = [`${part.name} of ${show(num(from))} is ${show(first)}`]; let value = first;
  if (op) {
    const add = /plus|add|\+/.test(op), off = /minus|away|^-$/.test(op), over = /divided|\//.test(op); if (over && !by) return null;
    value = add ? first + (rate ? first * by : by) : off ? first - (rate ? first * by : by) : over ? first / by : first * by;
    lines.push(`${add ? "plus" : off ? "minus" : over ? "divided by" : "times"} ${rate ? `${more}%` : add || off ? show(num(more)) : neat(num(more), 4)} is ${show(value)}`);
  }
  const end = round ? rounded(value, way, to) : value; if (round) lines.push(`${way === "up" ? "rounded up" : way === "down" ? "rounded down" : "rounded"} it is ${show(end)}`);
  return `**${show(end)}**. ${lines.join(", ")}.`;
}
/** "A quarter of 50 plus half of 20", "150 minus a third", "1,200 split 3 ways minus 50", "12 times a dozen". */
function twoParts(said) {
  const cash = cashIn(signOf(said)), show = value => (/[$€£]/.test(said) ? cash(cents(value)) : neat(value, 4)); let m = whole(`${WHAT}${PART}${N},? (plus|minus|and|\\+|-) ${PART}${N}`).exec(said);
  if (m) { const a = partOf(...m.slice(1, 5)), b = partOf(...m.slice(7, 11)), x = a && a.times * num(m[5]), y = b && b.times * num(m[11]), off = /minus|^-$/.test(m[6]); return a && b ? `**${show(off ? x - y : x + y)}**. ${a.name} of ${show(num(m[5]))} is ${show(x)}, and ${b.name.toLowerCase()} of ${show(num(m[11]))} is ${show(y)}.` : null; }
  m = whole(`${WHAT}${N} (plus|minus|less) (?:(half|(?:an? |1 )(?:third|quarter|fourth|fifth|tenth))|(\\d)[/ ](\\d{1,2}|thirds|quarters|fourths|fifths|tenths))(?: of (?:it|that))?`).exec(said);
  if (m) { const part = partOf(m[3], m[4], m[5]), all = num(m[1]), of = part && part.times * all; return part && part.times < 1 && all >= 10 ? `**${show(m[2] === "plus" ? all + of : all - of)}**. ${part.name} of ${show(all)} is ${show(of)}.` : null; }
  m = whole(`${WHAT}${N} (?:split|divided|shared) (?:between |among |by )?(\\d{1,2})(?: ways| people)?,? (plus|minus) ${N}`).exec(said);
  if (m && num(m[2])) { const each = num(m[1]) / num(m[2]), end = m[3] === "plus" ? each + num(m[4]) : each - num(m[4]); return `**${show(end)}**. ${show(num(m[1]))} split ${m[2]} ways is ${show(each)}, ${m[3]} ${show(num(m[4]))} is ${show(end)}.`; }
  m = whole(`${WHAT}(?:(\\d{1,4}) (?:times|x|\\*) (?:an? |1 )?dozen|(\\d{1,3}|an?|half an?)? ?dozen (times|plus|minus|divided by) (\\d{1,4}))`).exec(said);
  if (m) { if (m[1]) return `**${neat(num(m[1]) * 12)}**: ${m[1]} times 12.`; const many = 12 * (/^half/.test(m[2] ?? "") ? .5 : /\d/.test(m[2] ?? "") ? num(m[2]) : 1), b = num(m[4]), end = m[3] === "times" ? many * b : m[3] === "plus" ? many + b : m[3] === "minus" ? many - b : many / b; return Number.isFinite(end) ? `**${neat(end)}**: ${neat(many)} ${m[3]} ${m[4]}.` : null; }
  m = whole(`${WHAT}${D} k (times|divided by|plus|minus|x|/|\\*) ${N}`).exec(said);
  if (m) { const a = num(m[1]) * 1000, b = num(m[3]), end = /divided|\//.test(m[2]) ? a / b : m[2] === "plus" ? a + b : m[2] === "minus" ? a - b : a * b; return Number.isFinite(end) ? `**${neat(end)}**: ${neat(a)} ${m[2]} ${neat(b)}.` : null; }
  m = whole(`(?:${WHAT}|if i (?:drive|go|ride|travel) |(?:driving |going ))?(?:at )?(\\d{1,3}(?:\\.\\d+)?) ?(mph|miles an hour|miles per hour|km/?h|kph) for (\\d{1,3}(?:\\.\\d+)?) ?(hours?|minutes?),? ?(?:how (?:far|many (?:miles|km|kilometers))(?: (?:is|do|does|will|would) (?:that|it|i)(?: (?:be|go|get|drive))?)?)?`).exec(said);
  if (m) { const hours = num(m[3]) / (/^m/.test(m[4]) ? 60 : 1), far = num(m[1]) * hours; return `**${neat(far, 1)} ${/^k/.test(m[2]) ? "km" : "miles"}**: ${m[3]} ${m[4]} at ${m[1]} ${/^k/.test(m[2]) ? "km/h" : "mph"}.`; }
  return null;
}
/** "45 divided by 7 rounded up", "18.37 rounded to the nearest dollar". */
function stepThenRound(said) {
  const m = whole(`${WHAT}${N}${STEP}?${ROUND}`).exec(said); if (!m || !m[2] && !/\d\.\d|\bto\b/.test(said)) return null;
  const a = num(m[1]), b = m[3] ? num(m[3]) : 0, op = m[2] ?? "", cash = cashIn(signOf(said)), show = value => (/[$€£]/.test(said) ? cash(cents(value)) : neat(value, 4)); if (/divided|\//.test(op) && !b || m[4]) return null;
  const value = !op ? a : /plus|add|\+/.test(op) ? a + b : /minus|away|^-$/.test(op) ? a - b : /divided|\//.test(op) ? a / b : a * b, end = rounded(value, m[5], m[6]);
  return `**${show(end)}**. ${op ? `It is ${show(value)} before rounding.` : `That is ${show(a)}, rounded${m[5] === "up" ? " up" : m[5] === "down" ? " down" : ""}.`}`;
}
function prices(said) {
  const cash = cashIn(signOf(said));
  let m = whole(`${WHAT}(?:the (?:cost|price) of )?(?:(\\d{1,3}(?:\\.\\d+)?|half an?|an?) )?dozen(?: ([a-z]+(?: [a-z]+)?))? (?:at|for) ${N} (?:an?|per|the|each) dozen`).exec(said);
  if (m) { const many = !m[1] || /^a/.test(m[1]) ? 1 : /^half/.test(m[1]) ? .5 : num(m[1]), price = num(m[3]); return `**${cash(cents(many * price))}** for ${neat(many * 12)}${m[2] ? ` ${m[2]}` : ""}: ${neat(many)} dozen at ${cash(price)} a dozen.`; }
  // So many months of something that costs so much a month.
  m = whole(`${WHAT}(\\d{1,3}|an?|1) (month|week|year)s? (?:of|at|for) (?:an? |my |the )?${N}(?: an?| per)?(?: (?:monthly|weekly|yearly|month|week|year))? ?(subscription|membership|plan|payment|rent|fee|bill)?s?`).exec(said);
  if (m && (m[4] || /\d (?:an?|per) (?:month|week|year)/.test(said))) { const many = /^a/.test(m[1]) ? 1 : num(m[1]), each = num(m[3]), unit = /\d (?:an?|per) (month|week|year)\b/.exec(said)?.[1] ?? /(month|week|year)ly/.exec(said)?.[1] ?? (m[2] === "year" ? "month" : m[2]);
    const times = many * (unit === m[2] ? 1 : m[2] === "year" && unit === "month" ? 12 : m[2] === "year" && unit === "week" ? 52 : 0); if (!times) return null; return `**${cash(cents(times * each))}**: ${times} ${unit}${times === 1 ? "" : "s"} at ${cash(each)}.`; }
  // "2 for $5 if I buy 7": what one costs in the offer, and what a store does with the odd one.
  m = whole(`${WHAT}(?:if )?(?:(?:they(?:'re| are)|it(?:'s| is)|[a-z]+ (?:is|are)) )?(\\d{1,2}) for ${N},? (?:and |if |when |how much (?:is |are |for |if )?)*(?:i (?:buy|get|want|need|take) )?(\\d{1,3})(?: of them)?(?:,? how much(?: is (?:that|it)| do i pay)?)?`).exec(said);
  if (m && /[$€£]|\bbuy\b/.test(said)) {
    const pack = num(m[1]), price = num(m[2]), want = num(m[3]), one = price / pack; if (pack < 2 || want < 2) return null; const even = want % pack === 0;
    return `**${cash(cents(want * one))}** for ${want}, at ${cash(cents(one))} each.${even ? "" : ` Some stores charge the full price for the ${want % pack === 1 ? "one" : want % pack} beyond ${want - want % pack}.`}`;
  }
  m = whole(`(?:if )?i (?:make|earn|get|am paid|'m paid|charge) ${N} (?:an|per|1) hour,? (?:and |so )?(?:how much|what)(?: (?:is|does|do|would|will|did))*(?: (?:that|it|i|be|make|earn|get|come to))* (?:for|in|if i work|on) (\\d{1,3}(?:\\.\\d+)?) ?(hours?|days?|weeks?)`).exec(said);
  m ??= [whole(`(?:${WHAT}|(?:if )?i (?:work|worked|do|did) )?(\\d{1,3}(?:\\.\\d+)?) (hours?|minutes?) (?:of (?:work|[a-z]+) )?(?:at|for) ${N} (?:an|per|1) hour(?:,? (?:how much|what) (?:is that|do i (?:make|get|earn)|will i (?:make|get|earn)|did i (?:make|earn)|would i (?:make|get|earn)|is it))?`).exec(said)].map(got => got && [got[0], got[3], String(num(got[1]) / (/^m/.test(got[2]) ? 60 : 1)), "hours"])[0];
  if (m && /^h/.test(m[3])) return `**${cash(cents(num(m[1]) * num(m[2])))}** before tax: ${neat(num(m[2]))} hours at ${cash(num(m[1]))}.`;
  m = whole(`${WHAT}(\\d{1,4}(?:\\.\\d+)?) ?(oz|ounces?|lbs?|pounds?|grams?|g|kg|ml|liters?|feet|ft|sheets|rolls|pieces|count|ct)(?: (?:of|bag of|box of|pack of) [a-z ]+)? (?:at|for|is|costs?) ${N},? (?:how much|what)(?:'s| is| does)?(?: (?:it|that))?(?: cost)? (?:per|an?|the price per|for (?:an?|one|1)) ([a-z]+)`).exec(said);
  if (m && m[4].replace(/s$/, "").slice(0, 1) === m[2].slice(0, 1) && num(m[1]) > 0) { const each = num(m[3]) / num(m[1]); return `**${each < 1 ? `${neat(each * 100, 1)} cents` : cash(cents(each))}** per ${m[4].replace(/s$/, "")}: ${cash(num(m[3]))} for ${m[1]} ${m[2]}.`; }
  return null;
}
/** As cooks and carpenters write it: 3/8, 1 1/2. */
function fraction(value) {
  const all = Math.floor(value + 1e-9), rest = value - all; if (rest < 1e-9) return String(all);
  for (const low of [2, 3, 4, 5, 6, 8, 9, 10, 12, 16, 24, 32]) { const top = rest * low; if (Math.abs(top - Math.round(top)) < 1e-6) return `${all ? `${all} ` : ""}${Math.round(top)}/${low}`; } return neat(value, 3);
}
const FR = "(?:(\\d{1,2})[/ ](\\d{1,2}|halves|thirds|quarters|fourths|fifths|eighths)|(\\d{1,2}(?:\\.\\d{1,3})?)(?: (?:and )?(\\d)/(\\d{1,2}))?)", UNIT = "(cup|teaspoon|tablespoon|tsp|tbsp|pound|lb|ounce|oz|inch|foot|mile|yard|stick|pint|quart|gallon)(?:e?s)?", LOW = { half: 2, halves: 2, third: 3, thirds: 3, quarters: 4, fourths: 4, fifths: 5, eighths: 8 };
const read = (top, low, all, more, under) => (top ? Number(top) / (LOW[low] ?? Number(low)) : Number(all) + (more ? more / under : 0));
/** "Half of three quarters", "1/3 of 2 cups", "2 thirds cup doubled": a fraction stays a fraction. */
function pieces(said) {
  const unit = (value, name) => (!name ? "" : ` ${name}${value > 1 + 1e-9 && !/^(?:tsp|tbsp|lb|oz)$/.test(name) ? name === "inch" ? "es" : "s" : ""}`).replace("foots", "feet");
  let m = whole(`${WHAT}${PART}(?:an? )?${FR}(?: ${UNIT})?(?: (?:of )?[a-z]+(?: [a-z]+)?)?`).exec(said);
  if (m && !m[4]) {
    const part = partOf(m[1], m[2], m[3]), of = read(...m.slice(5, 10)), name = m[10], split = m[5] || m[8], spoons = part && name === "cup" && Number.isInteger(part.times * of * 16) && !Number.isInteger(part.times * of * 4) ? `, which is ${part.times * of * 16} tablespoons` : "";
    if (part && of > 0 && (name || split && /[a-z]$/.test(said))) return `**${fraction(part.times * of)}${unit(part.times * of, name)}**${spoons}. That is ${part.name.toLowerCase()} of ${fraction(of)}${unit(of, name)}.`;
  }
  m = whole(`${WHAT}${PART}(?:the |my |our )?(\\d[\\d,]*(?:\\.\\d+)?) (people|guests|kids|students|days|hours|minutes|weeks|pages|miles|calories|points|seats|tickets|chairs|items|questions|feet|acres|grams|ml|liters|kilometers|km|words|steps|men|women|employees|customers|votes)`).exec(said);
  if (m) { const part = partOf(m[1], m[2], m[3], m[4]); return part && `**${neat(part.times * num(m[5]))} ${m[6]}**. That is ${part.name.toLowerCase()} of ${neat(num(m[5]))}.`; }
  m = whole(`${WHAT}${FR}(?: of an?)? ${UNIT}(?: of [a-z]+(?: [a-z]+)?)? (doubled|tripled|halved|times (\\d{1,2}))`).exec(said); if (!m) return null;
  const from = read(...m.slice(1, 6)), by = m[8] ? Number(m[8]) : { doubled: 2, tripled: 3, halved: .5 }[m[7]]; return from > 0 && by ? `**${fraction(from * by)}${unit(from * by, m[6])}**. That is ${fraction(from)}${unit(from, m[6])}, ${m[7]}.` : null;
}
export const waysSum = said => pieces(said) ?? twoParts(said) ?? partThenStep(said) ?? stepThenRound(said) ?? prices(said);
/** The same sum by a name the app knows. */
export const WAYS_SAME = [
  [`${WHAT}${N} off ${D}%`, "$2% off $1"],
  [`${WHAT}${N} off (?:of )?${N}`, "$2 - $1"],
  [`${WHAT}(?:an? |my )?(?:loan of )?${N} at ${D}%(?: interest)? (?:for|over) ${D} years?`, (all, sum, rate, years) => `${years >= 10 ? "mortgage payment on" : "payment on a loan of"} ${sum} at ${rate}% for ${years} years`],
];
