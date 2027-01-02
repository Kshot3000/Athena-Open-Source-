/**
 * SUMS-2: the everyday sums that still went to the small model, which guesses
 * at figures: "20 is what percent of 80", "average of 80, 90 and 75", "$1400
 * rent split 3 ways", "38 hours at 17.50", "what do I need on my final", BMI,
 * Roman numerals. Each pattern reads the whole message from start to end, so
 * a message that says more than the sum still goes to Athena.
 */
import { kept, RegExp } from "./kept-pattern.mjs";
import { cashIn, cents, signOf } from "./money-read.mjs";
import { sharedSum } from "./shared-costs.mjs";

const F = "[$€£]? ?(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?|\\.\\d+)(?: ?(?:dollars?|bucks|euros?|pounds?|lbs?|kilos?|kg|quid|points?|people|miles))?";
const PC = "(\\d{1,4}(?:\\.\\d+)?) ?(?:%|percent|per cent)", PERCENT = "(?:percent(?:age)?|per cent|%)";
const num = text => Number(String(text).replaceAll(",", ""));
const neat = (value, places = 4) => value.toLocaleString("en-US", { maximumFractionDigits: places });
const near = (value, places) => (Math.abs(Number(value.toFixed(places)) - value) < 1e-9 * Math.max(1, Math.abs(value)) ? "" : "about ");
const bold = (value, places = 2, unit = "") => `${near(value, places)}**${neat(value, places)}${unit}**`;
const whole = (words, flags = "") => kept(`^(?:${words})$`, flags);
// "About" is empty when a price divides evenly.
const upper = text => text.charAt(0).toUpperCase() + text.slice(1);
/** Money keeps the sign it was written with; a plain number gets none. */
const like = said => (/[$€£]|\b(?:dollars?|bucks|euros?|quid)\b/.test(said) ? cashIn(signOf(said)) : value => neat(value));

const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|athena|please|quick question)[,:]? )*(?:(?:can|could|would|will) you )?(?:please )?(?:(?:tell me|help me (?:with|find|work out|figure out)|find|calculate|compute|work out|figure out|give me) )?(?:(?:what(?:'?s| is| are| was| would| will)(?: be)?|how much (?:is|are|would|will)(?: be)?) )?(?:the )?/;

// ---- Percentages -------------------------------------------------------------
const PART = [
  [whole(`${F} (?:is|are|as) (?:what|which|an?) ${PERCENT} (?:of|out of) ${F}`), 1, 2],
  [whole(`(?:what |which )?${PERCENT} (?:of|out of) ${F} (?:is|are) ${F}`), 2, 1],
  [whole(`(?:what |which )?${PERCENT} (?:is|are) ${F} (?:of|out of|from) ${F}`), 1, 2],
  [whole(`(?:i (?:got|scored|have) (?:an? )?)?${F} (?:out of|of) ${F},? (?:right,? |correct,? )?(?:(?:as|in|to|into) (?:an? )?${PERCENT}|(?:what|which) ${PERCENT}(?: (?:is|was) (?:that|it|this))?|(?:is|=) (?:what|how many) ${PERCENT}|what(?:'?s| is) (?:that|it) (?:as|in) (?:an? )?${PERCENT}|${PERCENT})`), 1, 2],
];
function percent(said) {
  for (const [test, a, b] of PART) {
    const m = test.exec(said); if (!m) continue;
    const part = num(m[a]), all = num(m[b]), show = like(said); if (!all) return null;
    return `${show(part)} is ${bold(part / all * 100, 2, "%")} of ${show(all)}.`;
  }
  let m = whole(`${F} is ${PC} of (?:what|which|how much|what number|which number|what amount)`).exec(said) ?? whole(`(?:what |which )?(?:number |amount )?(?:is )?${F} is ${PC} of`).exec(said);
  if (m) { const share = num(m[2]); return share ? `${like(said)(num(m[1]))} is ${m[2]}% of ${near(num(m[1]) / share * 100, 2)}**${like(said)(num(m[1]) / share * 100)}**.` : null; }
  m = whole(`${PERCENT} (change|increase|decrease|difference|growth|gain|loss|drop|rise)(?: (?:from|between|of|when (?:going|it goes) from))? ${F} (?:to|and|into) ${F}`).exec(said)
    ?? whole(`(?:it |i |my [a-z ]{2,20} |the [a-z ]{2,20} )?(went|goes|going|grew|dropped|fell|rose) (?:up |down )?from ${F} to ${F},? (?:what|which|how much|how many)(?: is)?(?: the| that| that in| that as an?| that as)? ${PERCENT}(?: (?:is|was) (?:that|it|this)| change| increase| decrease| drop)?`).exec(said);
  if (m) {
    const from = num(m[2]), to = num(m[3]), show = like(said); if (!from) return null;
    if (from === to) return "**0%**. Nothing changed.";
    return `${upper(bold(Math.abs(to / from - 1) * 100, 2, "%"))} ${to > from ? "more" : "less"}. From ${show(from)} to ${show(to)} is ${to > from ? "up" : "down"} ${show(Math.abs(cents((to - from) * 100) / 100))}.`;
  }
  m = whole(`(?:if you |if i )?(increase|decrease|raise|lower|reduce) ${F} by ${PC}`).exec(said) ?? whole(`${F} (increased|decreased|raised|lowered|reduced) by ${PC}`).exec(said);
  if (m) {
    const more = /^(?:inc|rai)/.test(m[1]) || /^(?:inc|rai)/.test(m[2]), of = num(/^\d|^\./.test(m[1]) ? m[1] : m[2]), by = num(m[3]), show = like(said);
    return `**${show(of * (1 + (more ? by : -by) / 100))}**. ${by}% of ${show(of)} is ${show(of * by / 100)}, ${more ? "added on" : "taken off"}.`;
  }
  return null;
}

/** Sales tax on a price, and the price inside a total. */
function taxed(said) {
  const TAX = `(?:(?:an? )?${PC} (?:sales )?(?:tax|vat|gst))`, cash = cashIn(signOf(said));
  let m = whole(`(?:the )?(?:price|cost|amount|total)?(?: of | was | )?(?:before|without) (?:sales )?(?:tax|vat|gst),? (?:if|when|on|for|of) (?:the |a )?(?:total |price )?(?:is |was |of )?${F} (?:with|including|incl|at|after|and) ${TAX}`).exec(said)
    ?? whole(`${F} (?:including|incl|with|after) ${TAX},? (?:what(?:'?s| is| was)|how much (?:is|was)) (?:it|that|the price|the cost) (?:before|without)(?: the)?(?: tax| vat)?`).exec(said);
  if (m) { const all = num(m[1]), net = cents(all / (1 + num(m[2]) / 100)); return `**${cash(net)}** before tax. The ${m[2]}% tax on it is ${cash(cents(all - net))}, ${cash(all)} in all.`; }
  // The rate is different in every town, so she asks for it and makes none up.
  m = whole(`(?:the )?(?:sales )?tax (?:on|for|of) ${F}`).exec(said); if (m) return `Sales tax depends on where you buy. Tell me the rate with it, for example “8% tax on ${cash(num(m[1]))}”.`;
  m = whole(`${F} (?:with|after|and|including|incl|at) ${TAX}(?: added| on top| included)?`).exec(said); if (!m) return null;
  const net = num(m[1]), tax = cents(net * num(m[2]) / 100);
  return `**${cash(net + tax)}** with ${m[2]}% tax. The tax is ${cash(tax)}.`;
}

// ---- Averages ----------------------------------------------------------------
/** "80, 90 and 75", "4 8 15" as numbers; null when anything else is in there. */
function listed(text) {
  const read = pattern => { const found = text.match(pattern) ?? []; return /^[\s,;&+]*(?:and[\s,]*)*$/.test(text.replace(pattern, " ").replace(/[$€£%]/g, "").replace(/\band\b/g, "")) ? found.map(num) : []; };
  const together = read(/\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g);
  // "100,200,300" is a list, not a hundred million.
  const out = together.length > 1 ? together : read(/\d+(?:\.\d+)?/g);
  return out.length > 1 && out.length <= 60 ? out : null;
}
function average(said) {
  const m = /^(average|mean|median|mode|range|sum|total)(?: score| grade| price| number| value)? (?:of|for|between|from) (?:these (?:numbers|scores|grades)[:,]? )?(.+)$/.exec(said) ?? /^(average|sum|total|add up|add)(?: up)? (?:these (?:numbers|scores|grades)[:,]? )?([$€£]?\d.+)$/.exec(said);
  const all = m && listed(m[2]); if (!all) return null;
  // Two numbers added are a plain sum, which quick-answers.mjs tells in signs.
  if (/^add/.test(said) && all.length < 3) return null;
  const show = like(said), sum = Number(all.reduce((a, b) => a + b, 0).toPrecision(14)), order = [...all].sort((a, b) => a - b), names = `${all.slice(0, -1).map(show).join(", ")} and ${show(all.at(-1))}`, what = all.length > 8 ? `those ${all.length} numbers` : names;
  const round = value => (show(1) === "1" ? bold(value) : `${near(value, 2)}**${show(value)}**`);
  if (/^(?:average|mean)$/.test(m[1])) return `The average of ${what} is ${round(sum / all.length)}. They add up to ${show(sum)}, and there are ${all.length} of them.`;
  if (m[1] === "median") { const half = all.length / 2, middle = all.length % 2 ? order[Math.floor(half)] : (order[half - 1] + order[half]) / 2; return `The median is ${round(middle)}, ${all.length % 2 ? "the one in the middle" : "halfway between the two in the middle"} of ${order.length > 12 ? "the numbers in order" : order.map(show).join(", ")}.`; }
  if (m[1] === "range") return `The range is ${round(order.at(-1) - order[0])}, from ${show(order[0])} to ${show(order.at(-1))}.`;
  if (m[1] === "mode") {
    const times = new Map(); for (const each of all) times.set(each, (times.get(each) ?? 0) + 1);
    const top = Math.max(...times.values()), most = [...times].filter(([, n]) => n === top).map(([n]) => show(n));
    return top === 1 ? "There is no mode: every number is there once." : most.length > 1 ? `The modes are **${most.join(" and ")}**, there ${top} times each.` : `The mode is **${most[0]}**, there ${top} times.`;
  }
  return `They add up to ${round(sum)}.`;
}

// ---- Money -------------------------------------------------------------------
const COUNT = "(\\d{1,2}|two|three|four|five|six|seven|eight)", THING = "(?:rent|electric(?:ity)?(?: bill)?|power bill|water bill|gas bill|internet(?: bill)?|wifi(?: bill)?|utilities|utility bill|phone bill|groceries|grocery bill|hotel|airbnb|vacation|trip|gift|present|deposit)";
const YEAR = { day: 365, week: 52, month: 12, year: 1 };
function split(said) {
  const m = whole(`(?:split|divide|share) (?:up )?(?:(?:the|a|an|our|my) )?(?:${THING} (?:of |is )?${F}|${F} (?:in |of |for )?(?:the )?${THING}),? (?:between|among|by|with|for|into)? ?${COUNT}(?: people| ways?| of us| roommates| friends| persons?)?`).exec(said) ?? whole(`(?:(?:the|our|my) )?(?:${THING} (?:of |is |for )?${F}|${F} (?:in |of |for )?(?:the )?${THING}),? (?:split|divided|shared) (?:between |among |by |with |into )?${COUNT}(?: people| ways?| of us| roommates| friends| persons?)?`).exec(said);
  return m && sharedSum(`${signOf(said)}${m[1] ?? m[2]} split ${m[3]} ways`);
}
function pay(said) {
  if (/\b(?:mph|kph|miles an hour|knots)\b/.test(said)) return null;
  const cash = cashIn(signOf(said)), HOURS = "(\\d{1,3}(?:\\.\\d{1,2})?) ?(?:hours?|hrs?)", RATE = `(?:at|for|x|times|making|earning|paid) ${F}(?: ?(?:an|per|a|\\/|each) ?(?:hour|hr))?`, ASKS = ",? ?(?:how much (?:do|will|would|did|should) i (?:make|earn|get(?: paid)?|be paid)|how much (?:is that|money is that|will that be)|what(?:'?s| is) (?:that|my pay|the pay|my paycheck)|(?:is )?how much)?";
  let m = whole(`(?:if )?(?:i )?(?:work(?:ed)?|do|did|for)? ?${HOURS}(?: (?:a|this|per|last) (?:week|day))?(?: of work)? ${RATE}( (?:with|and|plus|including) (?:overtime|ot|time and a half)(?: (?:over|after) (?:40|forty)(?: hours)?)?)?${ASKS}`).exec(said) ?? null;
  let hours, rate, extra;
  if (m) [, hours, rate, extra] = m;
  else { m = whole(`(?:how much (?:do|will|would|did) i (?:make|earn|get(?: paid)?) (?:for|if i work(?:ed)?|working)|(?:my )?pay for) ${HOURS}(?: of work)? ${RATE}( (?:with|and|plus|including) (?:overtime|ot|time and a half))?`).exec(said); if (m) [, hours, rate, extra] = m; }
  if (m) {
    const long = Number(hours), each = num(rate); if (!(long > 0 && long <= 168 && each > 0)) return null;
    // "2 hours at 3" may be a time of day.
    if (each <= 12 && Number.isInteger(each) && !/[$€£]|\b(?:dollars?|bucks|euros?|quid|make|earn\w*|paid|pay|(?:an|per|each) hour)\b/.test(said)) return null;
    if (extra) { const over = Math.max(0, long - 40), all = cents((long - over) * each + over * each * 1.5); return `**${cash(all)}** before tax. ${over ? `40 hours at ${cash(each)} is ${cash(cents(40 * each))}, and ${neat(over)} over 40 at time and a half, ${cash(cents(each * 1.5))}, is ${cash(cents(over * each * 1.5))}.` : `${neat(long)} hours are not more than 40, so there is no overtime in it.`}`; }
    return `**${cash(cents(long * each))}** before tax: ${neat(long)} hours at ${cash(each)}.${long > 40 && !/\bday\b/.test(said) ? ` With time and a half for the ${neat(long - 40)} over 40 it would be ${cash(cents(40 * each + (long - 40) * each * 1.5))}.` : ""}`;
  }
  m = whole(`(time and a half|double time|1\\.5 times|overtime(?: pay| rate)?) (?:on|for|of|at|if i make) ${F}(?: ?(?:an|per|a|\\/) ?(?:hour|hr))?`).exec(said) ?? null;
  if (m) { const twice = /^double/.test(m[1]), each = num(m[2]); return `**${cash(cents(each * (twice ? 2 : 1.5)))}** an hour, ${twice ? "twice" : "one and a half times"} ${cash(each)}.`; }
  m = whole(`${F} ?(?:an|per|a|\\/) ?(?:hour|hr) (?:(?:as|in|to|into) (?:an? )?)?(?:yearly |annual )?(?:salary|(?:a|per) year|yearly|annually)`).exec(said);
  if (m) { const year = num(m[1]) * 40 * 52; return `About ${cash(year, true)} a year, ${cash(year / 12, true)} a month or ${cash(year / 52, true)} a week. That counts 40 hours a week, all 52 weeks, before tax.`; }
  m = whole(`${F} (?:(?:a|per) year |yearly |annual )?salary (?:(?:as|in|to|into|is how much|how much is that|how much) )?(?:a|per|an) (?:hour|week|month)`).exec(said) ?? whole(`${F} (?:a|per) year (?:(?:as|in|to|into|is|is how much) )?(?:a|per|an) (?:hour|week|month)`).exec(said);
  if (!m) return null;
  const year = num(m[1]); return `About ${cash(cents(year / 2080))} an hour, ${cash(year / 12, true)} a month or ${cash(year / 52, true)} a week. That counts 40 hours a week, all 52 weeks, before tax.`;
}
/** "Save 50 a week for a year", "6 dollars a day on coffee how much a year". */
function adds(said) {
  const EACH = "(?:a|per|each|every) (day|week|month)", ASKS = ",? ?(?:how much (?:is that|will i have|would i have|do i have|is it|does that make|will that be|will i save)|what(?:'?s| is) that)?";
  const m = whole(`(?:if )?(?:i |we )?(?:sav(?:e|ing)|put(?:ting)? (?:away|aside)|spend(?:ing)?|pay(?:ing)?)? ?${F} ${EACH}(?: on [a-z ]{3,24}?)? (?:for|over) (an?|one|\\d{1,3}) (weeks?|months?|years?)${ASKS}`).exec(said)
    ?? whole(`(?:if )?(?:i |we )?(?:sav(?:e|ing)|spend(?:ing)?|pay(?:ing)?)? ?${F} ${EACH}(?: on [a-z ]{3,24}?)?,? (?:is )?how much(?: is (?:that|it)| do i (?:spend|save|pay))? (?:a|per|in a|each|for a) (week|month|year)`).exec(said);
  if (!m || !/[$€£]|\b(?:dollars?|bucks|euros?|quid|sav\w+|put\w*|spend\w*|pay\w*)\b/.test(said)) return null;
  const cash = cashIn(signOf(said)), each = num(m[1]), unit = m[2], long = m[4] ? (/^\d/.test(m[3]) ? Number(m[3]) : 1) : 1, term = (m[4] ?? m[3]).replace(/s$/, ""), many = Math.round(long * (unit === "day" && term === "week" ? 7 : YEAR[unit] / YEAR[term]));
  if (!(many >= 1) || !long) return null;
  return `**${cash(cents(each * many))}** in ${long === 1 ? `a ${term}` : `${long} ${term}s`}${many === long && unit === term ? "" : `, from ${many} ${unit}${many === 1 ? "" : "s"}`}.`;
}
/** "3 for $5 how much each", "is 3 for 10 dollars better than 3.50 each". */
function each(said) {
  const cash = cashIn(signOf(said)), SET = `(\\d{1,3})(?:[ -](?:packs?|count|ct|pieces?|cans|bottles|rolls))?(?: of [a-z ]{3,20}?)? (?:for|at|costs?) ${F}`;
  let m = whole(`(?:is |are )?${SET},? (?:a )?(?:better|cheaper|better deal|better value|or)(?: deal| value)?(?: than| or)? ${F} (?:each|apiece|a piece|per piece)`).exec(said);
  if (m) {
    const many = Number(m[1]), one = num(m[2]) / many, other = num(m[3]); if (!many) return null;
    const saved = cents(Math.abs(num(m[2]) - other * many)), first = `${many} for ${cash(num(m[2]))}`;
    if (!saved) return `They cost the same: ${first} is ${cash(one)} each.`;
    return `**${one < other ? upper(first) : `${cash(other)} each`}** is cheaper. ${first} is ${near(one, 2)}${cash(one)} each, so for ${many} you save ${cash(saved)}.`;
  }
  m = whole(`(?:(?:unit )?(?:price|cost) (?:of|for|per (?:one|unit|item|piece) (?:of|for)) (?:an? )?)?${SET},? ?(?:(?:is )?how much (?:is (?:that|it|one) )?(?:each|apiece|per (?:one|piece|item)|for one|is one)|each|what(?:'?s| is) (?:that|it) each|how much is (?:just |only )?one|unit price|price each)?`).exec(said);
  // "7 at 2.25 each" is the price of one already: seven of them are 15.75.
  if (!m || !/\b(?:each|apiece|price|cost|one|per)\b/.test(said) || Number(m[1]) < 2 || / (?:at|@|x) [$€£]?[\d.,]+ (?:each|apiece)$/.test(said)) return null;
  const one = num(m[2]) / Number(m[1]);
  return `${upper(near(one, 2))}**${cash(one)} each**, at ${m[1]} for ${cash(num(m[2]))}.`;
}

// ---- School ------------------------------------------------------------------
/** "I have an 85, the final is worth 20%, what do I need to get a 90". */
function grade(said) {
  if (!/\bfinal\b/.test(said) || !/\bneed\b/.test(said) || said.length > 200) return null;
  let rest = said; const take = pattern => { const m = pattern.exec(rest); if (m) rest = `${rest.slice(0, m.index)} ~ ${rest.slice(m.index + m[0].length)}`; return m && Number(m[1]); }, G = "(\\d{1,3}(?:\\.\\d+)?)(?: ?(?:%|percent))?(?![\\d.])";
  const weight = take(new RegExp(`\\bfinal(?: exam| test)?(?: is|'s)?(?: worth| counts(?: for)?| weighs)? ${G}`)) ?? take(new RegExp(`\\bfinal(?: exam| test)? (?:that's|that is|which is|worth|counting(?: for)?) ${G}`)) ?? take(new RegExp(`${G} (?:final|weight)`));
  const have = take(new RegExp(`\\b(?:i have|i've got|i got|i'm at|i am at|have|currently|current(?:ly)? (?:grade )?(?:is|at)|my (?:current )?grade is|grade is)(?: an?)? ${G}`)), want = take(new RegExp(`\\b(?:get|want|finish with|end (?:up )?with|keep|for|pass with|reach|have)(?: an?| to (?:get|have|keep) an?)? ${G}`));
  if (!weight || weight >= 100 || have === null || want === null || /\d/.test(rest) || have > 120 || want > 120) return null;
  return finalWords(have, weight, want);
}
/** What the final has to be, in words. `letter` explains a grade that was asked for as a letter: " (an A at most schools)". */
export function finalWords(have, weight, want, letter = "") {
  const need = (want - have * (1 - weight / 100)) / (weight / 100), lead = need <= 0 ? `Nothing more: even a 0 on the final leaves you at ${neat(have * (1 - weight / 100), 1)}%, and you want ${want}%.` : `You need ${bold(Math.ceil(Number((need * 10).toFixed(6))) / 10, 1, "%")} on the final to finish with ${want}%${letter}.`;
  return `${lead}${need > 100 ? ` That is more than 100%, so it takes extra credit. With 100% on the final you would finish with ${neat(have * (1 - weight / 100) + weight, 1)}%.` : need > 0 ? ` That is ${have}% now, with the final worth ${weight}%.` : ""}`;
}

// ---- Numbers -----------------------------------------------------------------
const ROMAN = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
const toRoman = value => ROMAN.reduce(([left, out], [n, letters]) => [left % n, out + letters.repeat(Math.floor(left / n))], [value, ""])[1];
/** The number, only for letters written the way Romans numbers are. */
function fromRoman(letters) {
  let at = 0, value = 0; const said = letters.toUpperCase();
  for (const [n, sign] of ROMAN) while (said.startsWith(sign, at)) { value += n; at += sign.length; }
  return at === said.length && value && toRoman(value) === said ? value : null;
}
function roman(said, typed) {
  let m = whole("roman numerals? (?:for|of) (\\d{1,4})").exec(said) ?? whole("(?:convert )?(\\d{1,4}) (?:in|as|to|into) (?:an? )?roman(?: numerals?)?").exec(said);
  if (m) { const value = Number(m[1]); return value > 0 && value < 4000 ? `${value} is **${toRoman(value)}** in Roman numerals.` : null; }
  m = whole("(?:roman numerals? |number is (?:the )?(?:roman numerals? )?|does (?:the )?roman numerals? )([ivxlcdm]{1,15})(?: mean| stand for| in numbers)?").exec(said) ?? whole("([ivxlcdm]{1,15}) (?:roman numerals?|(?:in|as|from) roman numerals?|as a number|in (?:normal |regular |arabic )?numbers|roman)").exec(said);
  // Alone, only capitals that are hardly anything else: not IV or MIX.
  m ??= /^what(?:'?s| is) (?!IV$|XXX$)([IVX]{2,9})$/i.exec(typed)?.[1] === typed.split(" ").at(-1).toUpperCase() ? [null, typed.split(" ").at(-1)] : null;
  // Four letters or more, written as Romans did, are a year and not a word.
  m ??= /^(?:(?:what(?:'?s| is|s)|what (?:year|number) is) )?([MDCLXVI]{4,15})$/.exec(typed);
  const value = m && fromRoman(m[1]); return value ? `${m[1].toUpperCase()} is **${value}**.` : null;
}
const FACTORS = n => { const out = []; for (let p = 2; p * p <= n; p++) while (n % p === 0) { out.push(p); n /= p; } if (n > 1) out.push(n); return out; };
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const PLACES = { "whole number": 0, tenth: 1, hundredth: 2, thousandth: 3, one: 0, ten: -1, hundred: -2, thousand: -3, cent: 2, dollar: 0 };
function numbers(said) {
  let m = whole("(?:binary (?:for|of) (\\d{1,12})|(?:convert )?(\\d{1,12}) (?:in|to|into|as) binary)").exec(said);
  if (m) { const digits = m[1] ?? m[2], value = Number(digits); return `${neat(value)} in binary is **${value.toString(2)}**.${/^1[01]+$/.test(digits) ? ` If ${digits} already is binary, it is ${parseInt(digits, 2)}.` : ""}`; }
  m = whole("(?:convert )?(?:binary ([01]{1,40})|([01]{1,40}) (?:in|from) binary|([01]{1,40}) binary)(?: (?:to|in|into|as) (?:an? )?(?:decimal|number|normal numbers|base 10))?").exec(said);
  if (m) { const digits = m[1] ?? m[2] ?? m[3]; return `${digits} in binary is **${neat(parseInt(digits, 2))}**.`; }
  m = whole("(?:hex(?:adecimal)? (?:for|of) (\\d{1,12})|(?:convert )?(\\d{1,12}) (?:in|to|into|as) hex(?:adecimal)?)").exec(said);
  if (m) return `${neat(Number(m[1] ?? m[2]))} in hex is **${Number(m[1] ?? m[2]).toString(16).toUpperCase()}**.`;
  m = whole("(?:convert )?(?:hex(?:adecimal)? |0x|#)([0-9a-f]{1,10})(?: (?:to|in|into|as) (?:an? )?(?:decimal|number|base 10))").exec(said);
  if (m) return `${m[1].toUpperCase()} in hex is **${neat(parseInt(m[1], 16))}**.`;
  m = whole("(?:(\\d{1,2}) factorial|factorial of (\\d{1,2})|(\\d{1,2})! ?=)").exec(said);
  if (m) { const n = Number(m[1] ?? m[2] ?? m[3]); if (n > 25) return null; let out = 1n; for (let i = 2n; i <= BigInt(n); i++) out *= i; return `${n} factorial is **${out.toLocaleString("en-US")}**${n > 2 && n < 9 ? `: ${Array.from({ length: n }, (_, i) => n - i).join(" × ")}` : ""}.`; }
  m = whole("is (\\d{1,12}) (?:a )?prime(?: number)?(?: or not)?").exec(said);
  if (m) { const n = Number(m[1]), parts = FACTORS(n); return n < 2 ? `No. The first prime is 2.` : parts.length === 1 ? `Yes, ${n} is prime. Only 1 and ${n} divide it.` : `No, ${n} is ${parts.join(" × ")}.`; }
  m = whole("(prime )?(?:factors|factorization|factorisation) (?:of|for) (\\d{1,9})").exec(said) ?? whole("(prime )factorize (\\d{1,9})").exec(said);
  if (m) {
    const n = Number(m[2]); if (n < 2) return null;
    if (m[1]) { const parts = FACTORS(n); return parts.length === 1 ? `${n} is prime, so it is its own only prime factor.` : `${n} is **${parts.join(" × ")}**.`; }
    const all = []; for (let i = 1; i * i <= n; i++) if (n % i === 0) all.push(i, ...(i * i === n ? [] : [n / i])); all.sort((a, b) => a - b); return `The factors of ${n} are **${all.join(", ")}**.`;
  }
  m = whole("(gcd|gcf|hcf|lcm|(?:greatest|highest) common (?:factor|divisor)|(?:least|lowest) common (?:multiple|denominator)) (?:of|for|between) ([\\d, and]{3,60})").exec(said);
  const set = m && m[2].match(/\d+/g)?.map(Number);
  if (set?.length > 1 && set.every(n => n > 0 && n < 1e6)) { const low = /^(?:lcm|least|lowest)/.test(m[1]), out = set.reduce((a, b) => (low ? a / gcd(a, b) * b : gcd(a, b))); return Number.isSafeInteger(out) ? `The ${low ? "least common multiple" : "greatest common factor"} of ${set.slice(0, -1).join(", ")} and ${set.at(-1)} is **${neat(out)}**.` : null; }
  m = whole(`(?:round )?${F} (?:rounded )?(?:off )?to (?:the )?(?:nearest )?(whole number|tenth|hundredth|thousandth|one|ten|hundred|thousand|cent|dollar|(?:\\d|one|two|three) (?:decimals?|decimal places?|places))`).exec(said);
  if (m && /\bround/.test(said)) {
    const places = PLACES[m[2]] ?? Number({ one: 1, two: 2, three: 3 }[m[2].split(" ")[0]] ?? m[2][0]), size = 10 ** places, value = num(m[1]), out = places < 0 ? Math.round(value / 10 ** -places) * 10 ** -places : Math.round(Number((value * size).toPrecision(14))) / size;
    return `${m[1]} rounds to **${out.toLocaleString("en-US", { minimumFractionDigits: Math.max(0, places), maximumFractionDigits: Math.max(0, places) })}**.`;
  }
  m = whole("(?:how many )(seconds|minutes|hours|days|weeks) (?:are |is )?(?:there )?in (?:an?|one|1|(\\d{1,3})) (years?|months?|decades?|century|centuries)").exec(said);
  if (!m || /^month/.test(m[3]) && m[1] !== "weeks") return null;
  // calendar-asks.mjs knows whether this one is a leap year.
  if (m[1] === "days" && m[3] === "year" && !m[2]) return null;
  const years = Number(m[2] ?? 1) * (/^dec/.test(m[3]) ? 10 : /^cent/.test(m[3]) ? 100 : 1), name = `${m[2] ?? "A"} ${m[3]}`;
  if (/^month/.test(m[3])) return `${name} ${m[2] > 1 ? "are" : "is"} about **${neat(Number(m[2] ?? 1) * 365.25 / 12 / 7, 1)} weeks**.`;
  // Over years the leap days count too.
  const days = years === 1 ? 365 : years * 365.25, per = { seconds: 86400, minutes: 1440, hours: 24, days: 1, weeks: 1 / 7 }[m[1]], out = days * per;
  return `${name} ${years > 1 && m[2] ? "are" : "is"} ${years === 1 && m[1] !== "weeks" ? "" : "about "}**${neat(out, m[1] === "weeks" && years === 1 ? 1 : 0)} ${m[1]}**.${years === 1 && m[1] !== "weeks" ? ` A leap year has ${neat(366 * per, 0)}.` : ""}`;
}

/** "How far can I drive on 12 gallons at 28 mpg". */
function range(said) {
  const m = whole("(?:how far (?:can|could|will|would) (?:i|we|it|my car) (?:go|drive|get) (?:on|with) )(\\d{1,3}(?:\\.\\d+)?) gallons? (?:at|with|if i get|getting) (\\d{1,3}(?:\\.\\d+)?) ?(?:mpg|miles (?:per|a) gallon)").exec(said);
  return m && `About **${neat(m[1] * m[2], 0)} miles**, ${m[1]} gallons at ${m[2]} mpg.`;
}

// ---- Height and weight ---------------------------------------------------------
// CDC, "Adult BMI Categories": under 18.5, 18.5 to under 25, 25 to under 30, 30 and over, for people of 20 and older.
const TALL = "(?:(\\d) ?(?:'|ft|foot|feet) ?(?:and )?(\\d{1,2}(?:\\.5)?)? ?(?:\"|''|in\\b|inch(?:es)?)?|(\\d{3}|\\d\\.\\d{1,2}) ?(cm|centimeters|centimetres|m|meters|metres)\\b)", HEAVY = "(\\d{2,3}(?:\\.\\d)?) ?(lbs?|pounds?|kg|kgs|kilos?|kilograms?)\\b";
// "My dad is 6'2 and weighs 210, what's his BMI": a grown-up of the family, and pounds go without saying beside feet.
const GROWN = /\bmy (dad|father|husband|brother|boyfriend|uncle|grandpa|mom|mother|wife|sister|girlfriend|aunt|grandma|friend|partner|boss|roommate)(?:s)? (?:is |s )?/;
function body(asked) {
  const who = /\b(?:bmi|body mass index)\b/.test(asked) && GROWN.exec(asked)?.[1]; if (!who) return bodyOf(asked.replace(/\bweigh (\d{2,3})(?= (?:what|and)\b|$)(?=.*|)/, (all, pounds) => /\d ?(?:'|ft|foot|feet)/.test(asked) ? `weigh ${pounds} pounds` : all));
  const words = asked.replace(GROWN, " ").replace(/\b(?:and )?(?:he|she|they)?s? ?weighs?(?: about| around)? (\d{2,3}(?:\.\d)?)(?! ?(?:lbs?|pounds?|kg|kgs|kilos?)\b)/, " $1 pounds").replace(/\b(?:he|she|they|his|her|their|hes|shes)\b/g, " ").replace(/\s+/g, " ").trim(), his = /^(?:dad|father|husband|brother|boyfriend|uncle|grandpa)$/.test(who) ? "His" : /^(?:friend|partner|boss|roommate)$/.test(who) ? "Their" : "Her";
  return bodyOf(words)?.replace(/^Your\b/, his).replace("For your height", "For that height").replace("what it means for you", `what it means for ${{ His: "him", Her: "her", Their: "them" }[his]}`) ?? null;
}
function bodyOf(said) {
  const bmi = /\b(?:bmi|body mass index)\b/.test(said), fit = !bmi && /^(?:(?:an? )?(?:healthy|ideal|normal|good|right) weight|how much should i weigh|(?:what )?should i weigh)\b/.test(said);
  if (!bmi && !fit || said.length > 140 || /\b(?:son|daughter|kid|child|baby|toddler|boy|girl|dog|cat|teen\w*|pregnant|he|she|his|her|year|years|yo|old|month|months)\b/.test(said)) return null;
  if (bmi && /^(?:my )?(?:bmi|body mass index)$|^calculate my bmi$/.test(said)) return "Tell me your height and weight, like \"BMI 5 foot 10, 180 pounds\" or \"BMI 178 cm, 80 kg\", and I work it out.";
  let rest = said; const take = words => { const m = new RegExp(words).exec(rest); if (m) rest = `${rest.slice(0, m.index)} ~ ${rest.slice(m.index + m[0].length)}`; return m; };
  const tall = take(TALL), heavy = bmi ? take(HEAVY) : null; if (!tall || Number(tall[2] ?? 0) >= 12 || /\d/.test(rest) || bmi && !heavy) return null;
  const meters = tall[1] ? (Number(tall[1]) * 12 + Number(tall[2] ?? 0)) * .0254 : Number(tall[3]) / (/^c/.test(tall[4]) ? 100 : 1); if (!(meters > 1.2 && meters < 2.4)) return null;
  const metric = heavy ? /^k/.test(heavy[2]) : !tall[1], unit = metric ? 1 : .45359237, name = metric ? "kg" : "pounds", at = index => Math.round(index * meters * meters / unit), low = Math.ceil(18.5 * meters * meters / unit), high = at(24.9);
  const range = `For your height the healthy range is about ${low} to ${high} ${name}`, note = "BMI is a rough guide for adults: it can't tell muscle from fat.";
  if (fit) return `About **${low} to ${high} ${name}**, the healthy BMI range (18.5 to 24.9) for an adult of that height. ${note}`;
  const kilos = Number(heavy[1]) * unit, index = Math.round(kilos / meters / meters * 10) / 10; if (kilos < 25 || kilos > 350) return null;
  return `Your BMI is **${index.toFixed(1)}**, ${index < 18.5 ? "under the healthy range" : index < 25 ? "in the healthy range" : index < 30 ? "in the range called overweight" : "in the range called obesity"}. ${range}. ${note}${index < 18.5 || index >= 30 ? " A doctor can tell you what it means for you." : ""}`;
}

/** The exact answer in words, or null when Athena should answer. */
export function plainSum(text) {
  const typed = String(text ?? "").replace(/[’`‘]/g, "'").replace(/[“”]/g, "\"").replace(/\s+/g, " ").trim().replace(/[?.!\s]+$/, "").replace(/,? (?:please|athena|for me)$/i, "");
  if (!typed || typed.length > 240) return null;
  const all = typed.toLowerCase(), said = all.replace(LEAD, "");
  if (!/\d/.test(all)) return roman(said, typed) ?? body(said) ?? numbers(all);
  return percent(said) ?? taxed(said) ?? average(said) ?? split(said) ?? pay(said) ?? adds(said) ?? each(said) ?? grade(all) ?? roman(said, typed) ?? numbers(said) ?? numbers(all) ?? range(all) ?? body(said) ?? pay(all);
}
