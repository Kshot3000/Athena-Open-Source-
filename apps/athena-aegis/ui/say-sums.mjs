/**
 * SUM-SAY-1: the same everyday sums in the other words people have for them.
 * "Half off 60", "add 7% to 200", "grams to ounces 250" are sums the app has
 * long known by another name: they are put in that name, so one answer serves
 * all. "What was the original price", the tax inside a total, a raise, what is
 * left over, which of two fractions is bigger, the price of an ounce and miles
 * per gallon are worked out here. Each pattern reads the whole message, so a
 * message that says more than the sum still goes to Athena. Pure words, no DOM.
 */
import { RegExp } from "./kept-pattern.mjs";
import { cashIn, cents, signOf } from "./money-read.mjs";
import { inFigures } from "./sum-words.mjs";

const D = "\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?|\\.\\d+", N = `[$€£]?(${D})`, PC = "(\\d{1,4}(?:\\.\\d+)?) ?%";
const M = `([$€£]?(?:${D}))`, FR = "(\\d{1,3} \\d{1,3}/\\d{1,3}|\\d{1,4}/\\d{1,4}|\\d+(?:\\.\\d+)?|\\.\\d+)", TAX = "(?:sales )?(?:tax|vat|gst)";
const whole = words => new RegExp(`^(?:${words})$`), num = text => Number(String(text).replaceAll(",", ""));
const neat = (value, places = 2) => value.toLocaleString("en-US", { maximumFractionDigits: places });
const near = (value, places = 2) => (Math.abs(Number(value.toFixed(places)) - value) < 1e-9 * Math.max(1, Math.abs(value)) ? "" : "about ");
const upper = text => text.charAt(0).toUpperCase() + text.slice(1);
const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|athena|please|quick question)[,:]? )*(?:(?:can|could|would|will) you )?(?:please )?(?:(?:tell me|figure out|work out|calculate|compute|find) )?/;
const WHAT = "(?:(?:what|how much)(?:'?s| is| are| was| would| will| do| does)?(?: be)? )?(?:the |a |an )?";

// ---- The same sum by the name the app knows ------------------------------------
const HALF = "(half|a half|a third|a quarter|a fourth)", SHARE = { half: "1/2", "a half": "1/2", "a third": "1/3", "a quarter": "1/4", "a fourth": "1/4" };
const LONG = "(inch(?:es)?|in|cm|centimeters?|mm|millimeters?|meters?|feet)", UNIT = "([a-z][a-z/ ]{0,17}?)";
const SAME = [
  // Tax and percentages
  [`${WHAT}${TAX} (?:on|for|of) ${M} (?:at|with|is|if it(?:'s| is)) ${PC}`, "$2% tax on $$$1"],
  [`${WHAT}${TAX} of ${PC} on ${M}`, "$1% tax on $$$2"],
  [`${WHAT}${M}(?: item)? (?:plus|with|and|after|including) (?:the |a )?${TAX} (?:at|of|is|if (?:tax|it) is|when tax is) ${PC}`, "$1 with $2% tax"],
  [`${WHAT}(?:add|put) ${PC}( ${TAX})? (?:to|on|on top of|onto) ${M}`, (all, rate, tax, of) => (tax ? `${of} with ${rate}% tax` : `increase ${of} by ${rate}%`)],
  [`(?:take|take away|subtract|deduct) ${PC} (?:from|out of) ${M}`, "decrease $2 by $1%"],
  [`knock ${PC} (?:off|off of) ${M}`, "$1% off $2"],
  [`${WHAT}${PC} (more|higher|bigger|less|lower|smaller) than ${M}`, (all, rate, way, of) => `${/^[mhb]/.test(way) ? "increase" : "decrease"} ${of} by ${rate}%`],
  [`(?:what|which) (?:number|amount) is ${PC} of ${M}`, "what is $1% of $2"],
  [`${PC} of (?:what|what number|which number) (?:is|equals|makes|gives) ${M}`, "$2 is $1% of what"],
  [`(?:what|which) percent(?:age)? is ${M} ?/ ?${M}|${WHAT}${M} ?/ ?${M} (?:is )?(?:what|which) percent(?:age)?`, (all, a, b, c, d) => `${a ?? c} is what percent of ${b ?? d}`],
  [`(?:what(?:'?s| is) (?:my|the) (?:grade|score|percent(?:age)?) |(?:my )?(?:grade|score) )?(?:if |when )?i (?:got|get|scored) ${M} (?:out of|/) ${M}(?: (?:right|correct|points|questions))*(?:,? what(?:'?s| is) (?:my|the|that) (?:grade|score|percent(?:age)?))?`, "$1 is what percent of $2"],
  // Off the price
  [`${WHAT}half (?:off|price)(?: of| on)? ${M}|${WHAT}${M} (?:at |for |with |is )?half (?:off|price)`, (all, a, b) => `50% off $${a ?? b}`],
  [`(?:it(?:'s| is| was) |its )?(?:marked|knocked|reduced|cut|dropped|discounted)(?: down)? from ${M} (?:down )?to ${M}(?:,? (?:what|how much)(?: percent| discount| is)*(?: off)?(?: is that)?)?`, "was $$$1 now $$$2 what percent off"],
  // Fractions
  [`${WHAT}${HALF} (?:of )?(\\d{1,3} \\d{1,3}/\\d{1,3}|\\d{1,4}/\\d{1,4})`, (all, part, of) => `${SHARE[part]} of ${of}`],
  [`(?:halve |(?:cut|divide|split) (?=.* in half$))${FR}( [a-z ]+?)?(?: in half)?`, (all, of, unit = "") => (unit || !/\//.test(of) ? `half of ${of}${unit}` : `1/2 of ${of}`)],
  [`divide ((?:\\d{1,3} )?\\d{1,3}/\\d{1,3}) (cups?|tablespoons?|teaspoons?|tbsp|tsp) (?:by|into) ([234])`, (all, of, unit, by) => `${["half", "a third", "a quarter"][by - 2]} of ${of} ${unit}`],
  [`divide ((?:\\d{1,3} )?\\d{1,3}/\\d{1,3}) by ${FR}`, "$1 divided by $2"],
  [`(?:([234]) (?:x|times)|(double|twice|triple)) ((?:\\d{1,3} )?\\d{1,3}/\\d{1,3})( (?:cups?|tablespoons?|teaspoons?|tbsp|tsp))?`, (all, by, word, of, unit) => (unit && by === "4" ? all : unit ? `${word ?? (by === "2" ? "double" : "triple")} ${of}${unit}` : `${by ?? (word === "triple" ? 3 : 2)} times ${of}`)],
  // Signs and powers
  [`(?:the )?square of ${M}|square (\\d+(?:\\.\\d+)?)`, (all, a, b) => `${a ?? b} squared`],
  [`(${D}) into (${D})`, "$2 / $1"],
  [`(?:negative|minus) (${D}) (plus|minus|times|divided by) (?:(negative) )?(${D})`, (all, a, sign, less, b) => `-${a} ${{ plus: "+", minus: "-", times: "*", "divided by": "/" }[sign]} ${less ? `(-${b})` : b}`],
  // Units the other way round
  [`(?:convert )?${UNIT} (?:to|into) ${UNIT}(?: (?:for|of))?:? (${D})`, "$3 $1 to $2"],
  [`(?:how many )?${LONG} (?:is|are|in|are in|is in) (\\d) ?(?:'|ft|foot|feet) ?(?:and )?(\\d{1,2})? ?(?:"|''|in|inch|inches)?`, (all, to, feet, inches = 0) => (/^(?:feet|in)/.test(to) ? all : inches ? `${feet * 12 + Number(inches)} inches to ${to}` : `${feet} feet to ${to}`)],
  [`${WHAT}${UNIT} in (\\d+(?:\\.\\d+)?) ${UNIT}`, "how many $1 in $2 $3"],
  [`(?:convert )?${WHAT}(\\d{1,3}(?:\\.\\d+)?) (?:degrees )?(fahrenheit|celsius)`, (all, many, scale) => `${many} ${scale} to ${scale === "celsius" ? "fahrenheit" : "celsius"}`],
  // Roads
  [`how long (?:does|do|would|will|is|are) ${M} miles(?: take| be)? (?:at|going|doing) (\\d{2,3}) ?mph(?: take)?`, "how long to drive $1 miles at $2 mph"],
  [`${M} miles (?:at|going|doing) (\\d{2,3}) ?mph,? how long(?: (?:does|will|would) (?:it|that) take| is that)?`, "how long to drive $1 miles at $2 mph"],
].map(([words, name]) => [whole(words), name]);

/** 12 for "12", [3, 8] for "3/8": the figure as a top and a bottom number. */
function fraction(words) {
  const m = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(words);
  if (m) return Number(m[3]) ? [Number(m[1] ?? 0) * Number(m[3]) + Number(m[2]), Number(m[3])] : null;
  const places = (words.split(".")[1] ?? "").length; return places > 6 ? null : [Math.round(Number(words) * 10 ** places), 10 ** places];
}

// ---- Prices, before the discount and before the tax ------------------------------
const OFF = `(?:(?:a|an|the) )?${PC} (?:off|discount|reduction|markdown|sale)(?: sale| discount)?`;
const FIRST = "(?:original(?:ly)?(?: price| cost)?|full price|regular price|normal price|old price|list price|starting price|price before|cost before|(?:it )?(?:cost|sell for)? ?(?:before|originally|to begin with))";
const PAID = `(?:(?:i|we)(?:'ve| have)? (?:paid|pay|got it for|bought it for|spent)|(?:it|that)(?:'s| is| was| costs?| cost)?(?: now)?|costs?(?: now)?|it(?:'s| is) on sale for|on sale for|(?:the )?(?:sale|final|new|discounted|reduced|current) price(?: is| was| of)?|now(?: it(?:'s| is| costs))?|i(?:t|'m) (?:came to|ended up at|paying)) ${N}(?: now)?`;
/** "I paid 40 after a 20% discount, what was the original price". */
function beforeDiscount(said) {
  const ASK = `(?:what|how much)(?:'?s| is| was| did| would)?(?: the| it| its)?(?: price)?(?: be| cost)? ?${FIRST}`, AFTER = "(?:after|with|at|and (?:it was|got|that was)|including)";
  let m = whole(`(?:${ASK}|${FIRST})(?: (?:of it|be|cost))?,? (?:if|when|and) ${OFF} (?:is|was|makes|comes to|costs) ${N}`).exec(said), rate, paid;
  if (m) [, rate, paid] = m;
  else if ((m = whole(`(?:${ASK}|${FIRST})(?: the| a| an)? ?(?:${OFF}|${PC} (?:was )?(?:taken )?off),? (?:if|when) ${PAID}`).exec(said))) [, rate, paid] = [m[0], m[1] ?? m[2], m[3]];
  else if ((m = whole(`(?:if )?${PAID},? ${AFTER} ${OFF},? (?:what|how much).{0,12}? ${FIRST}(?: be)?`).exec(said) ?? whole(`(?:${ASK}|${FIRST}),? (?:if|when) ${PAID},? ${AFTER} ${OFF}`).exec(said))) [, paid, rate] = m;
  else if ((m = whole(`(?:if )?(?:it|something|an item|that)(?:'s| is| was| were)? ${OFF},? (?:and|now|but|so)? ?${PAID},? (?:what|how much).{0,12}? ${FIRST}(?: be)?`).exec(said))) [, rate, paid] = m;
  else if ((m = whole(`${ASK},? (?:if|when) (?:it|that|something)(?:'s| is| was)? ${OFF},? (?:and|now|but|so)? ?${PAID}`).exec(said))) [, rate, paid] = m;
  if (!m || !(num(rate) > 0 && num(rate) < 100) || !num(paid)) return null;
  const cash = cashIn(signOf(said)), full = num(paid) / (1 - num(rate) / 100);
  return `${upper(near(full))}**${cash(cents(full))}** before the ${rate}% discount. You save ${cash(cents(full - num(paid)))} and pay ${cash(num(paid))}.`;
}
/** The tax that is already in a total, and the price without it. */
function insideTotal(said) {
  const ALL = `(?:(?:i|we) (?:paid|pay|spent)|(?:the |my |our )?(?:total|bill|receipt|price|it)(?: price)?(?: is| was| came to| comes to| of)?) ${N}`, RATE = `(?:(?:with|at|including|and|incl|after) (?:an? |the )?${PC}(?: ${TAX})?|(?:and |with )?(?:the )?${TAX}(?: rate)?(?: is| was| of| at)? ${PC})`;
  const HOW = `(?:how much (?:was |is |of (?:it|that) (?:was|is) )?(?:the )?${TAX}(?: did (?:i|we) pay)?|how much ${TAX} (?:did (?:i|we) pay|is (?:in|on) (?:it|that))|what(?:'s| was| is) the ${TAX})`, NET = `(?:(?:what(?:'s| was| is) |how much (?:was|is) )?(?:the )?(?:price|cost|amount|it|subtotal)? ?(?:before|without) (?:the )?${TAX})`;
  const m = whole(`(${HOW}|${NET}),? (?:if|when|on) ${ALL},? ${RATE}`).exec(said), n = m ? null : whole(`(?:if )?${ALL},? ${RATE},? (${HOW}|${NET})`).exec(said);
  if (!m && !n) return null;
  const all = num(m ? m[2] : n[1]), rate = m ? m[3] ?? m[4] : n[2] ?? n[3], net = cents(all / (1 + num(rate) / 100)), cash = cashIn(signOf(said)); if (!(all > 0)) return null;
  return /(?:before|without)/.test(m ? m[1] : n[4]) ? `**${cash(net)}** before tax. The ${rate}% tax on it is ${cash(cents(all - net))}, ${cash(all)} in all.` : `**${cash(cents(all - net))}** of the ${cash(all)} is tax. Before the ${rate}% tax it was ${cash(net)}.`;
}
/** "12.99 plus 5.49 plus 8.25% tax", "4.99 times 3 plus tax 8%". */
function pricesAndTax(said) {
  const m = whole(`${WHAT}((?:[$€£]?(?:${D}))(?:(?: ?\\+ ?| plus |, and |, | and | times | ?[x*] ?)[$€£]?(?:${D}))+) ?(?:\\+|plus|with|and|,) ?(?:${PC} ${TAX}|${TAX}(?: at| of| is)? ${PC})`).exec(said); if (!m) return null;
  const parts = m[1].split(/ ?\+ ?| plus |, and |, | and /).map(part => part.split(/ times | ?[x*] ?/).map(each => num(each.replace(/[$€£]/, ""))));
  const sum = cents(parts.reduce((total, part) => total + part.reduce((a, b) => a * b, 1), 0)), rate = m[2] ?? m[3], tax = cents(sum * num(rate) / 100), cash = cashIn(signOf(said));
  return `**${cash(sum + tax)}** with tax. Before it that is ${cash(sum)}, and the ${rate}% tax is ${cash(tax)}.`;
}
/** Buy one, get one half off or free. */
function bogo(said) {
  const m = whole(`${WHAT}(?:buy (\\d) ?,? ?(?:and )?get (?:(\\d) )?(?:for )?(free|half off|half price|${PC} off)|(bogo)(?: (free|half off|50% off))?)(?: free)?,? (?:on|at|for|of|if (?:it|they|one)(?:'s| is| are| costs?)|when (?:it|they) (?:is|are|costs?)) ${N}(?: each| apiece| item| items| shoes| shirts?)?`).exec(said); if (!m) return null;
  const buy = Number(m[1] ?? 1), get = Number(m[2] ?? 1), deal = m[3] ?? m[6] ?? "free", off = deal === "free" ? 1 : /half/.test(deal) ? .5 : num(m[4] ?? "50") / 100, price = num(m[7]), cash = cashIn(signOf(said)), all = cents(buy * price + get * price * (1 - off)), many = buy + get;
  if (!(price > 0 && buy && get && off <= 1)) return null;
  return `**${cash(all)}** for ${many}, ${near(all / many)}${cash(cents(all / many))} each. That is ${neat((1 - all / (many * price)) * 100, 1)}% off when you want ${many === 2 ? "both" : `all ${many}`}.`;
}

// ---- Pay -------------------------------------------------------------------------
const HOUR = "(?:an|per|a|/) ?(?:hour|hr)", TERM = { hour: 1, week: 40, "2 weeks": 80, month: 2080 / 12, year: 2080 }, termOf = said => (/hour|hr/.test(said) ? "hour" : /bi-?weekly|2 weeks|other week|fortnight/.test(said) ? "2 weeks" : /month/.test(said) ? "month" : /week/.test(said) ? "week" : "year");
const EVERY = "((?:an?|per|each|every|/) ?(?:hour|hr|week|month|year)|every (?:2|other) weeks?|bi-?weekly|weekly|monthly|yearly|annually|a fortnight)";
function raise(said) {
  const EACH = `(?: ${EVERY})?`; let m = whole(`${WHAT}${PC} (?:pay )?raise (?:on|from|for|of|if i (?:make|earn)|when i (?:make|earn)) ${N}${EACH}(?: salary)?`).exec(said), rate, now, term;
  if (m) [, rate, now, term] = m;
  else if ((m = whole(`(?:if )?i (?:make|earn|made|get|was making|am making) ${N}${EACH},? (?:and |if i )?(?:i )?(?:got|get|will get|am getting|was given) (?:a |an )?${PC} raise(?:,? (?:what|how much)(?:'s| do| will| would| is)?(?: i| that| my (?:new )?(?:pay|salary|wage))?(?: now)?(?: make| earn| be)?(?: now| then)?)?`).exec(said))) [, now, term, rate] = m;
  if (!m) return null;
  const pay = num(now), by = pay * num(rate) / 100, cash = cashIn(signOf(said)), show = amount => cash(cents(amount), pay >= 1000 && Number.isInteger(cents(amount))), unit = term ? termOf(term) : "", name = { hour: " an hour", week: " a week", "2 weeks": " every two weeks", month: " a month", year: " a year" }[unit] ?? "";
  const more = unit === "hour" ? ` At 40 hours a week that is about ${cash(by * 2080, true)} more a year, before tax.` : unit === "year" ? ` That is about ${cash(by / 12, true)} more a month, before tax.` : "";
  return `**${show(pay + by)}**${name}, ${show(by)} more.${more}`;
}
function pay(said) {
  const cash = cashIn(signOf(said)), HOURS = "(\\d{1,3}(?:\\.\\d+)?) ?(?:hours?|hrs?)";
  let m = whole(`${WHAT}${N} ?${HOUR},? (?:for|x|times|working|at|and)? ?${HOURS}(?: (?:a|per|this|last) (?:week|day))?`).exec(said);
  if (m) { const all = num(m[1]) * num(m[2]); return num(m[2]) > 168 ? null : `**${cash(cents(all))}** before tax: ${neat(num(m[2]))} hours at ${cash(num(m[1]))}.`; }
  m = whole(`(?:overtime|ot|pay)(?: pay)? (?:for |on )?${HOURS} (?:at|for|x) ${N}(?: ?${HOUR})?(?: (?:with|and|plus) overtime)?`).exec(said);
  if (m && /overtime|^ot /.test(said)) {
    const long = num(m[1]), each = num(m[2]), over = long - 40; if (over <= 0 || long > 168) return null;
    return `**${cash(cents((40 + over * 1.5) * each))}** before tax. 40 hours at ${cash(each)} is ${cash(cents(40 * each))}, and ${neat(over)} over 40 at time and a half, ${cash(cents(each * 1.5))}, is ${cash(cents(over * each * 1.5))}.`;
  }
  // From one pay period to another; an hour's pay has its own answer already.
  m = whole(`(?:what(?:'s| is)|how much is) ${N} ${EVERY} (?:(?:in )?(?:a |an |per |each )(hour|week|month|year)|(weekly|monthly|yearly|annually))`).exec(said) ?? whole(`(?:if )?(?:i |we )?(?:make|earn|get(?: paid)?|bring home)? ?${N} ${EVERY},? (?:(?:is |makes )?(?:how much|what)(?:'s| is| do i (?:make|earn)| does that make| would that be| is that)?|(?:to|in|as|into)) (?:(?:in )?(?:a |an |per |each )?(hour|week|month|year)|(weekly|monthly|yearly|annually))`).exec(said);
  if (!m) return null;
  const from = termOf(m[2]), to = termOf(m[3] ?? m[4]), YEARLY = { hour: 2080, week: 52, "2 weeks": 26, month: 12, year: 1 }; if (from === to || from === "hour" || from === "year") return null;
  const year = num(m[1]) * YEARLY[from], out = year / YEARLY[to], SAY = { week: "every week, 52 times a year", "2 weeks": "every two weeks, 26 times a year", month: "every month" };
  return `**${cash(cents(out))}** ${to === "hour" ? "an hour, counting 40 hours a week" : `a ${to}`}. That is ${cash(num(m[1]))} ${SAY[from]}${to === "year" ? "" : `, ${cash(cents(year))} a year`}.`;
}

// ---- One of many --------------------------------------------------------------------
const WEIGHED = "(fluid ounces?|fl oz|ounces?|oz|pounds?|lbs?|kilos?|kilograms?|kg|grams?|g|ml|liters?|gallons?|quarts?|feet|foot|yards?|sheets?|rolls?|cans?|bottles?|pieces?|pods?|eggs?|packs?|bags?)";
const ONE = { oz: "ounce", lb: "pound", lbs: "pound", kg: "kilo", kilogram: "kilo", kilograms: "kilo", g: "gram", "fl oz": "fluid ounce", feet: "foot", ml: "ml" }, one = word => ONE[word] ?? word.replace(/s$/, "");
function unitPrice(said) {
  const PER = `(?:(?:what(?:'s| is) )?(?:the )?(?:unit price|(?:price|cost|how much)(?: is it| is that)?,? (?:per|an?|for (?:one|an?|1)) ${WEIGHED}|how much (?:is|for) (?:one|an?|1|each) ${WEIGHED}|how much each))`, MANY = `(${D}) ?${WEIGHED}(?: of [a-z ]{3,20}?)?`;
  const tries = [[`${PER},? ?(?:for |of |if |on |is |when )?${MANY} (?:for|is|are|at|costs?) ${N}`, 1, 2, 3, 4, 5], [`${PER},? ?(?:for |if |when )?${N} (?:for|buys|gets)(?: me)? ${MANY}`, 1, 2, 4, 5, 3], [`${MANY} (?:for|is|are|costs?) ${N},? (?:is )?${PER}`, 4, 5, 1, 2, 3], [`${N} (?:for|buys|gets) ${MANY},? (?:is )?${PER}`, 4, 5, 2, 3, 1]];
  for (const [words, a, b, many, unit, price] of tries) {
    const m = whole(words).exec(said); if (!m) continue;
    const name = one(m[unit]), asked = m[a] ?? m[b], big = num(m[many]), cost = num(m[price]); if (!big || !cost) return null;
    const TO = { pound: ["ounce", 16], gallon: ["quart", 4], kilo: ["gram", 1000] };
    let per = name, count = big; if (asked && one(asked) !== name) { const down = TO[name], up = TO[one(asked)]; if (down?.[0] === one(asked)) count *= down[1]; else if (up?.[0] === name) count /= up[1]; else return null; per = one(asked); }
    if (per === "gram" || per === "ml") { count /= 100; per = `100 ${per === "ml" ? "ml" : "grams"}`; }
    const each = cost / count, cash = cashIn(signOf(said)), small = each < 1 && /[$€]/.test(signOf(said)) ? `${neat(each * 100, 1)} cents` : cash(each);
    return `${upper(near(each, each < 1 ? 3 : 2))}**${small}** ${/^1/.test(per) ? "per" : /^[aeiou]/.test(per) ? "an" : "a"} ${per}, at ${cash(cost)} for ${neat(big)} ${m[unit]}.`;
  }
  // "Which is cheaper, 2 for 5 or 3 for 7".
  const two = whole(`(?:which|what)(?:'s| is) (?:the )?(?:cheaper|cheapest|better|best|a better)(?: deal| buy| value| price)?,? (\\d{1,3}) (?:for|at) ${N},? or (\\d{1,3}) (?:for|at) ${N}`).exec(said);
  if (two) {
    const cash = cashIn(signOf(said)), sets = [[num(two[1]), num(two[2])], [num(two[3]), num(two[4])]].map(([many, price]) => ({ name: `${many} for ${cash(price)}`, one: price / many })), [low, high] = [...sets].sort((a, b) => a.one - b.one); if (!sets.every(set => Number.isFinite(set.one) && set.one > 0)) return null;
    const say = set => `${set.name} is ${near(set.one)}${cash(cents(set.one))} each`; return Math.abs(low.one - high.one) < 1e-9 ? `They cost the same: ${say(sets[0])}, and so is the other.` : `**${low.name}** is cheaper. ${say(low)}, and ${say(high)}.`;
  }
  const m = whole(`(?:how much|what)(?:'s| is| does| would| are)? (?:each|one|1)(?: one)?(?: cost| be)?,? (?:if|when) (\\d{1,3})(?: of them)? (?:costs?|is|are|for) ${N}`).exec(said) ?? whole(`(?:if )?(\\d{1,3})(?: of them)? (?:costs?|is|are) ${N},? (?:how much|what)(?:'s| is| does| would)? (?:each|one|1)(?: one)?(?: cost| be)?`).exec(said);
  if (!m || num(m[1]) < 2) return null;
  const each = num(m[2]) / num(m[1]), cash = cashIn(signOf(said)); return `${upper(near(each))}**${cash(cents(each))} each**, at ${m[1]} for ${cash(num(m[2]))}.`;
}

// ---- Left over, and which is bigger ----------------------------------------------------
function leftOver(said) {
  const m = whole(`${WHAT}(\\d{1,12}) (?:mod|modulo|modulus) (\\d{1,9})|${WHAT}remainder (?:of|when|if|for) (?:you |i )?(?:divide )?(\\d{1,12}) (?:is )?(?:divided by|by|/|÷) (\\d{1,9})`).exec(said) ?? whole(`(?:what(?:'s| is)|how much is) left(?: over)? (?:when|if|after) (?:you |i |we )?(?:divide|dividing) (\\d{1,12}) (?:by|into) (\\d{1,9})`).exec(said);
  const n = m ? null : whole(`how (?:many times|often) (?:does|do|will|can|would) (\\d{1,9}) (?:go|fit) (?:into|in) (\\d{1,12})`).exec(said); if (!m && !n) return null;
  const [all, by] = n ? [Number(n[2]), Number(n[1])] : m.slice(1).filter(Boolean).map(Number); if (!by) return null;
  const fits = Math.floor(all / by), rest = all % by;
  if (n) return `**${neat(fits)} time${fits === 1 ? "" : "s"}**, ${rest ? `with ${neat(rest)} left over. ${neat(all)} ÷ ${neat(by)} is ${near(all / by, 4)}${neat(all / by, 4)}` : "and nothing is left over"}.`;
  return `**${neat(rest)}**. ${neat(fits)} × ${neat(by)} is ${neat(fits * by)}, ${rest ? `and ${neat(rest)} is left over` : "so nothing is left over"}.`;
}
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const PART = { half: 2, halves: 2, third: 3, quarter: 4, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, twelfth: 12, sixteenth: 16, "thirty-second": 32, "32nd": 32, "64th": 64 };
/** "3 eighths or 5 sixteenths", and "half": the way fractions are said aloud. */
const parts = said => said.replace(/\b(\d{1,3}|an?) (halves|half|third|quarter|fourth|fifth|sixth|seventh|eighth|ninth|tenth|twelfth|sixteenth|thirty-second|32nd|64th)s?\b/g, (all, top, bottom) => `${/^a/.test(top) ? 1 : top}/${PART[bottom]}`).replace(/(?<=\b(?:or|than|is|as|to|er|,) )half\b/g, "1/2");
function bigger(typed) {
  const said = parts(typed);
  const INCH = "(?: ?(?:inch(?:es)?|in|\"|cups?))?", A = `(?:an? )?${FR}${INCH}`, MORE = "(bigger|larger|greater|more|higher|smaller|less|lower|the same(?: size)?|equal)";
  let m = whole(`(?:what|which)(?: one| number| fraction)?(?:'s| is) (?:the )?(bigger|larger|greater|more|higher|smaller|less|lower|biggest|largest|smallest),? ${A},? or ${A}`).exec(said), ask = "", a, b;
  if (m) [, ask, a, b] = m; else { m = whole(`is ${A} (?:is )?${MORE} (?:than|as|to) ${A}`).exec(said); if (!m) return null; [, a, ask, b] = m; }
  // Two whole numbers are asked about something else, such as a size or a version.
  if (!/[./]/.test(a + b)) return null;
  const x = fraction(a), y = fraction(b); if (!x || !y) return null;
  const left = x[0] * y[1], right = y[0] * x[1], both = /\//.test(a) && /\//.test(b), common = x[1] * y[1] / gcd(x[1], y[1]), as = (f, words) => { const n = f[0] * common / f[1]; return f[1] === common ? `${words} is already in ${common}ths` : `${words} is ${n}/${common}`; }, plain = f => neat(f[0] / f[1], 4);
  const same = /same|equal/.test(ask), small = /small|less|low/.test(ask), yes = /^is /.test(said), won = left === right ? "" : (left > right) !== small ? a : b;
  const word = small ? "smaller" : "bigger", why = left === right ? "" : both && common < 1000 && !/ /.test(a + b) ? ` With the same bottom number, ${x[1] === common ? `${a} stays` : `${a} is ${x[0] * common / x[1]}/${common}`} and ${y[1] === common ? `${b} stays` : `${b} is ${y[0] * common / y[1]}/${common}`}.` : ` ${[[a, x], [b, y]].filter(([words]) => /\//.test(words)).map(([words, f]) => `${words} is ${near(f[0] / f[1], 4)}${plain(f)}`).join(" and ")}`;
  const tail = /\S/.test(why) ? (why.endsWith(".") ? why : `${why}.`) : !both && left !== right ? ` The difference is ${neat(Math.abs(x[0] / x[1] - y[0] / y[1]), 6)}.` : "";
  if (left === right) return `${yes && same ? "Yes, they are" : yes ? "No, they are" : "They are"} **the same**. ${a} and ${b} are both ${near(x[0] / x[1], 4)}${plain(x)}.`;
  if (same) return `No, **${left > right ? a : b}** is bigger.${tail}`;
  return yes ? `${won === a ? "Yes" : "No"}, **${won}** is ${word}.${tail}` : `**${won}** is ${word}.${tail}`;
}

// ---- Percent as a fraction, roads, downloads ----------------------------------------------
function others(said) {
  let m = whole(`${WHAT}${PC} (?:as|to|into|in) (?:a |an )?(fraction|decimal)`).exec(said);
  if (m) { const [top, bottom] = fraction(m[1]) ?? []; if (!bottom) return null; const by = gcd(top, bottom * 100); return m[2] === "decimal" ? `${m[1]}% is **${neat(num(m[1]) / 100, 6)}**.` : `${m[1]}% is **${bottom * 100 / by === 1 ? top / by : `${top / by}/${bottom * 100 / by}`}**.`; }
  // "Inches in 6 feet", "how many inches is 5 foot 7", "6'2 in inches".
  const FEET = "(\\d{1,3}) ?(?:'|ft|foot|feet) ?(?:and )?(\\d{1,2})? ?(?:\"|''|in\\b|inch|inches)?";
  m = whole(`(?:how many )?inches (?:is|are|in|are in|is in|are there in|does|equals?|make) ${FEET}`).exec(said) ?? whole(`(?:convert |what(?:'s| is) )?${FEET} (?:in|to|into) inches`).exec(said);
  if (m && num(m[2] ?? 0) < 12) return `${m[1]} ${m[1] === "1" || m[2] ? "foot" : "feet"}${m[2] ? ` ${m[2]}` : ""} is **${neat(num(m[1]) * 12 + num(m[2] ?? 0))} inches**.`;
  m = whole(`${WHAT}${PC} of ${PC} of ${N}`).exec(said);
  if (m) { const inner = num(m[3]) * num(m[2]) / 100, money = /[$€£]/.test(said) ? cashIn(signOf(said)) : value => neat(value, 4); return `**${money(inner * num(m[1]) / 100)}**. ${m[2]}% of ${money(num(m[3]))} is ${money(inner)}, and ${m[1]}% of that is ${money(inner * num(m[1]) / 100)}.`; }
  m = whole(`(?:(?:what(?:'s| is) (?:my |the )?|how many )?(?:mpg|miles (?:per|to the|a) gallon|gas mileage) (?:do i get |did i get |is |am i getting )?(?:if |when |for |on |at )?)?(?:i |we )?(?:drove|drive|went|got|get|did)? ?${N} miles (?:on|with|using|from|and used|per) ${N} gallons?(?: of gas)?(?:,? (?:what|how much|how many)(?:'s| is| are)? (?:my |the |that )?(?:in )?(?:mpg|gas mileage|miles (?:per|to the|a) gallon))?`).exec(said);
  if (m && num(m[2])) { const mpg = num(m[1]) / num(m[2]); return `${upper(near(mpg, 1))}**${neat(mpg, 1)} miles per gallon**: ${neat(num(m[1]))} miles on ${neat(num(m[2]))} gallons.`; }
  m = whole(`how (?:far|many miles) (?:do|can|will|would|could|is|are)? ?(?:i|you|we)?(?: (?:go|get|drive|travel))? ?(?:in )?(\\d{1,2}(?:\\.\\d+)?) hours? (?:at|going|doing) (\\d{1,3}) ?(mph|km/h|kph|miles an hour)`).exec(said);
  if (m) return `**${neat(m[1] * m[2], 1)} ${/^m/.test(m[3]) ? "miles" : "km"}**: ${m[1]} hour${m[1] === "1" ? "" : "s"} at ${m[2]} ${/^m/.test(m[3]) ? "mph" : "km/h"}.`;
  m = whole(`how long (?:to|does it take to|will it take to|would it take to|for) (?:download|upload|copy|get)(?: a| an)? ${N} ?(mb|megabytes?|gb|gigs?|gigabytes?|tb|terabytes?)(?: (?:file|game|movie|update))? (?:at|on|with|over)(?: a| an)? ${N} ?(mbps|megabits?(?: per second| a second)?|gbps|gigabits?(?: per second| a second)?|mb/s)(?: (?:connection|internet|line))?`).exec(said);
  if (m) {
    const size = num(m[1]) * (/^m/.test(m[2]) ? 1e6 : /^g/.test(m[2]) ? 1e9 : 1e12) * (m[4] === "mb/s" ? 1 : 8), seconds = size / (num(m[3]) * (/^g/.test(m[4]) ? 1e9 : 1e6)); if (!Number.isFinite(seconds) || !seconds) return null;
    const minutes = Math.round(seconds / 60), hours = Math.floor(minutes / 60), say = (many, word) => `${neat(many)} ${word}${many === 1 ? "" : "s"}`;
    return `About **${seconds < 90 ? say(Math.max(1, Math.round(seconds)), "second") : hours ? `${say(hours, "hour")}${minutes % 60 ? ` ${say(minutes % 60, "minute")}` : ""}` : say(minutes, "minute")}** at full speed. Real downloads are often slower.`;
  }
  return null;
}

/**
 * What a message asks to be worked out: { answer } in words, or { ask }, the
 * same sum by the name the app knows it by. Null when it is no such sum.
 */
export function saySum(text) {
  const typed = String(text ?? "").trim(); if (!typed || typed.length > 160 || /[\n\r]/.test(typed)) return null;
  if (!/\d/.test(inFigures(typed))) return null;
  const said = inFigures(typed).replace(/(?<=\d) percent\b/g, "%").replace(/[?.!\s]+$/, "").replace(/,? (?:please|athena|for me)$/, "").replace(LEAD, "");
  const answer = beforeDiscount(said) ?? insideTotal(said) ?? pricesAndTax(said) ?? bogo(said) ?? raise(said) ?? pay(said) ?? unitPrice(said) ?? leftOver(said) ?? bigger(said) ?? others(said);
  if (answer) return { answer };
  for (const [words, name] of SAME) if (words.test(said)) { const ask = said.replace(words, name).replace(/\$(?=[$€£])/g, ""); return ask === said ? null : { ask }; }
  return null;
}
