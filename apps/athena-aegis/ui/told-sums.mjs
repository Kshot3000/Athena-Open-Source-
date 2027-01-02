/**
 * TOLD-SUMS-1: figures told over several sentences.
 *
 * "Rent is 650 and I split it with 2 roommates", "plus 84 for internet", "who
 * owes what": each sentence alone is no question the sums know, and her small
 * model works such things out wrongly. Here the sentences of this chat are
 * read again one after another, what they say so far is held as a few figures,
 * and the newest sentence is answered from them. Nothing is kept anywhere.
 *
 * A sentence that only begins such a talk ("I sold 14 candles at $18 each") is
 * answered late, after every tool had its turn; one that goes on with it comes
 * early, before "what did I make" reaches the invoices.
 */
import { RegExp } from "./kept-pattern.mjs";
import { inFigures } from "./sum-words.mjs";
import { EVERY, M, N, PER, T, between, hm, money, num, plain, upper, whole } from "./told-figures.mjs";
import { MORE, moreFrom, moreOn } from "./told-sums-more.mjs";

const LEAD = /^(?:(?:ok|okay|so|well|athena|hey|now|alright|great|cool|thanks|right|hm+|um|uh|wait|oh)[, ]+)+/;
/** Small letters, figures for number words, no end mark. */
export const flat = text => inFigures(String(text ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim()).toLowerCase().replace(/[?!.]+$/, "").replace(LEAD, "").replace(/,(?= )/g, "").replace(/ (?:please|then|though|exactly|altogether now)$/, "").trim();

const inches = (feet, more) => num(feet) * 12 + num(more || 0), TALL = "(\\d)(?: ?(?:foot|feet|ft)| ?') ?(\\d{1,2})?(?: ?(?:inches|inch|in)| ?\"|'')?";
const WHO = "i|we|he|she|they|(?:my |our )?[a-z]+", DUE = "(?:last|this) (?:week|month|year|time|summer|winter|spring|fall|semester|quarter)|yesterday|today|now|before|in [a-z]+|in \\d{4}|a year ago|then";
const COUNT = { couples: 2, couple: 2, pairs: 2 };
const HOW_LONG = whole("(?:and |so )?(?:how (?:long|much|many hours) (?:is|was|did|does|has|have) (?:that|it|this|he|she|they|i|we|[a-z]+)(?: (?:sleep|slept|nap|work|last|take|been|come to|make))?|how long)");
const IN_ALL = /^(?:(?:and |so )?(?:how (?:much|many|long)(?: (?:hours?|time|sleep|money))?(?: (?:is|was|did|does) (?:that|it|he|she|they|i|we|the baby|this)(?: (?:sleep|make|work|get|come to))?)? )?(?:in (?:all|total)|altogether|all together|total|together|combined|overall)|what(?:'s| is| was) the total(?: (?:time|hours|amount))?|(?:the )?(?:grand )?total)$/;

// ---------- what each kind of talk holds, and how the next sentence changes it ----------

const share = s => s.items.reduce((sum, [, each]) => sum + each, 0) / s.people;
function saidSplit(s, fresh = false) {
  const all = s.items.reduce((sum, [, each]) => sum + each, 0), list = s.items.length > 1 ? `${s.items.map(([name, each]) => `${money(each)} for ${name}`).join(" and ")} is ${money(all)}, split` : `${money(all)} split`;
  return `**${money(share(s))} each**${fresh ? "" : " now"}. ${upper(list)} ${s.people} ways${s.you ? `, you and ${s.people - 1} ${s.you}` : ""}.`;
}
const sold = s => s.runs.reduce((sum, each) => sum + each.n * s.price, 0), count = s => s.runs.reduce((sum, each) => sum + each.n, 0);
function priced({ cost, price }, wants) {
  const gain = price - cost, markup = plain(gain / cost * 100), margin = plain(gain / price * 100);
  if (gain <= 0) return `You would ${gain ? `lose ${money(-gain)}` : "make nothing"} on each: it costs ${money(cost)} and sells for ${money(price)}.`;
  const up = `**${markup}%** markup: ${money(gain)} on top of a cost of ${money(cost)}.`, of = `**${margin}%** margin: ${money(gain)} of the ${money(price)} price is profit.`;
  return wants === "margin" ? `${of} That is before other costs.` : wants === "profit" ? `**${money(gain)}** on each. That is a ${margin}% margin, or a ${markup}% markup, before other costs.` : `${up} As a margin that is ${margin}% of the price.`;
}

/** Sentences that begin a talk: [pattern, groups => [state, answer or ""]]. An empty answer leaves the sentence to others and only remembers it. */
const BEGIN = [
  [`(?:my |our |the )?(?!what |how |who |if )([a-z][a-z ]{1,24}?) (?:is|was|costs?|came to|comes to) ${M}(?: a month| per month)? (?:and |which )?(?:i|we)(?:'m| am| are)? (?:split|splitting|share|sharing) (?:it |that |this )?with (?:my )?(?:(\\d{1,2}) (?:other )?(people|roommates|friends|flatmates|housemates|coworkers|others|siblings|brothers|sisters|neighbors|cousins)|(?:a |my )?(roommate|friend|flatmate|housemate|brother|sister|partner|wife|husband|boyfriend|girlfriend|coworker|neighbor|cousin))`,
    (m, [, name, all, n, them, one]) => { const s = { kind: "split", items: [[name, num(all)]], people: n ? +n + 1 : 2, you: n ? them : "", }; return [s, saidSplit(s, true)]; }],
  [`(?:my |our |the )?(?!what |how |who |if )([a-z][a-z ]{1,24}?) (?:is|was|costs?|came to|comes to) ${M}(?: a month| per month)? (?:and |which )?(?:(?:i|we)(?:'re| are)? (?:split|splitting) (?:it |that )?|split |divided )(?:(\\d{1,2}) ways|(?:between|among|by) (?:the )?(\\d{1,2})(?: of us| people)?)`,
    (m, [, name, all, a, b]) => { const people = +(a ?? b); if (people < 2) return null; const s = { kind: "split", items: [[name, num(all)]], people, you: "" }; return [s, saidSplit(s, true)]; }],
  [`(?:today |yesterday )?(?:${WHO}) (?:sold|made and sold|have sold|has sold) ${N} ([a-z][a-z ]{1,24}?) (?:at ${M}(?: each| apiece| a piece)?|for ${M} (?:each|apiece|a piece))(?: (today|yesterday|this week|this month|so far|this morning|last week))?`,
    (m, [, n, what, at, each, when = ""]) => { const s = { kind: "sale", what, price: num(at ?? each), runs: [{ n: num(n), when }] }; return [s, `${n} ${what} at ${money(s.price)} each is **${money(sold(s))}**${when ? ` ${when}` : ""}.`]; }],
  [`(?:i|we) (?:bought|got|paid for|made) ${N} ([a-z][a-z ]{1,24}?) for ${M}(?: in all| total| altogether)? (?:and )?(?:i |we )?(?:want to |will |can |plan to |could |am going to )?(?:sell|sold|selling) (?:them|each|each one)(?: all)? (?:at|for) ${M}(?: each| apiece| a piece)?(?: (?:what|how much)(?:'s| is| do i| would i| will i| did i) (?:my |the )?(?:profit|make))?`,
    (m, [, n, what, all, each]) => { const many = num(n), cost = num(all) / many, price = num(each), gain = (price - cost) * many; if (!many) return null; return [{ kind: "price", cost, price, lot: [many, what] }, `**${money(gain)}** ${gain < 0 ? "lost" : "profit"} if all ${n} sell: they bring ${money(price * many)} and cost ${money(num(all))}, ${money(cost)} each.`]; }],
  [`(?:what(?:'s| is| would be)? |how much (?:is )?)?(?:my |the )?(markup|mark up|margin|profit margin|profit) (?:be )?(?:if|when|on something|for something) ?(?:i |we |that )?(?:buy|bought|get|costs?|pay|make)(?: (?:it|them|something|one))?(?: me)?(?: (?:at|for))? ${M}(?: each)? and (?:i |we )?(?:sell|sold|sells)(?: (?:it|them|one))? (?:at|for) ${M}(?: each)?|(?:if )?(?:i |we )(?:buy|bought|get|pay|make)(?: (?:it|them|something|one))?(?: (?:at|for))? ${M}(?: each)? and (?:i |we )?(?:sell|sold)(?: (?:it|them|one))? (?:at|for) ${M}(?: each)?,? what(?:'s| is| would be) (?:my |the )?(markup|mark up|margin|profit margin|profit)`,
    (m, [, a, c1, p1, c2, p2, b]) => { const s = { kind: "price", cost: num(c1 ?? c2), price: num(p1 ?? p2) }; return s.cost > 0 && s.price > 0 ? [s, priced(s, /margin/.test(a ?? b) ? "margin" : /^profit$/.test(a ?? b) ? "profit" : "markup")] : null; }],
  [`(?:what|how much) (?:should|do|would|must) (?:i|we) (?:charge|sell (?:it|them) (?:for|at)|ask)(?: for (?:it|them))? (?:to (?:make|get|have)|for|with) (?:a |an )?(\\d{1,3}(?:\\.\\d+)?) ?(?:%|percent) (?:profit )?(margin|markup) (?:if|when|on something that) (?:it |they |that )?(?:costs?|i pay|i buy (?:it|them) (?:at|for))(?: me)? ${M}`,
    (m, [, rate, kind, cost]) => [{ kind: "price", cost: num(cost), price: 0 }, charge(num(cost), num(rate), kind)]],
  [`i (?:slept|was asleep)(?: last night)? (?:from )?${T} (?:to|until|till|-) ${T}(?: last night)?`, (m, [, from, to]) => { const long = between(from, to); return long > 120 ? [{ kind: "span", spans: [long], ends: to, slept: true }, `That is **${hm(long)}**.${long < 420 ? " Grown-ups are advised to get at least 7 hours a night." : ""}`] : null; }],
  [`(?:today |yesterday )?(?:i|we) (?:drove|ran|walked|biked|cycled|rode|worked|used|bought|need|picked|have) ${N} (miles|hours|gallons|pounds|square feet|yards|feet|kilometers|days|boxes|bottles|pages)(?: [a-z ]{2,40})?`,
    (m, [, n, unit]) => [{ kind: "many", n: num(n), unit }, ""]],
  [`(?:[a-z]+|my [a-z]+|(?:the|an?|one|our) [a-z]+) (?:works?|worked|is working|(?:is|was|am) there|'s working|did) (?:from )?((?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun)s? (?:to|through|thru|until|-) [a-z]+|\\d days(?: a week)?|every weekday|weekdays|each weekday)(?: from)? ${T} (?:to|until|till|-) ${T}(?: (?:with|minus|less|and)(?: an?)? (half(?: an)?|1/2(?: an)?|1|an|\\d{2}|0.5)(?: ?(hour|hr|minutes?|min))(?: unpaid)?(?: (?:for )?lunch(?: break)?| break))?(?: (?:and |so )?(?:how many hours|what|how much)(?: (?:is|does|do|did|would|are) (?:that|it|he|she|they|i|this))?(?: (?:a week|per week|work|in all|in total|make))*)?`,
    (m, [, days, from, to, off, unit]) => { const a = days.match(/[a-z]{3,}/g) ?? [], at = word => ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].indexOf(word.slice(0, 3)), n = /^\d/.test(days) ? +days[0] : /weekday/.test(days) ? 5 : (at(a.at(-1)) - at(a[0]) + 7) % 7 + 1, long = between(from, to); if (!long || n > 7 || at(a.at(-1)) < 0 && !/day/.test(days)) return null;
      const rest = !off ? 0 : /min/.test(unit) ? num(off) : /half|1\/2|0\.5/.test(off) ? 30 : 60, day = long - rest, hours = day * n / 60; return [{ kind: "hours", hours, per: "week" }, `**${plain(hours)} hours** a week: ${hm(day)} a day on ${n} days${rest ? `, ${hm(rest)} for the break taken off` : ""}.`]; }],
  [`(?:the |my |our )?([a-z]+) (slept|napped|was asleep|slept in) (?:from )?${T} (?:to|until|till|-) ${T}`,
    (m, [, who, , from, to]) => { const long = between(from, to); if (!long || /^(?:i|we|you)$/.test(who)) return null; return [{ kind: "span", spans: [long], ends: to }, `That is **${hm(long)}**.`]; }],
  [`(?:i|we|he|she|they|the [a-z]+|[a-z]+) (?:worked|studied|practiced|walked|trained|read|drove|babysat|volunteered|tutored|was there|were there) (?:from )?${T} (?:to|until|till|-) ${T}`,
    (m, [, from, to]) => { const long = between(from, to); return long ? [{ kind: "span", spans: [long], ends: to }, `That is **${hm(long)}**.`] : null; }],
  [`(?:my |the )?([a-z]+(?:'s)?(?: [a-z]+)?) (?:temp|temperature|fever)(?: is| was| reads?)?(?: at| of)? (\\d{2,3}(?:\\.\\d)?)(?: degrees| f| fahrenheit)?|(?:he|she|they|it|the baby|[a-z]+)(?:'s| is| has| had)(?: got)?(?: running)?(?: a)? (?:temp|temperature|fever) (?:is |of )?(\\d{2,3}(?:\\.\\d)?)(?: degrees)?|(?:his|her|their|my) (?:temp|temperature) (?:is|was) (\\d{2,3}(?:\\.\\d)?)`,
    (m, [, , a, b, c]) => { const t = num(a ?? b ?? c); return t >= 94 && t <= 108 ? [{ kind: "temp", t }, ""] : null; }],
  [`(?:[a-z]+ )?(?:how tall is |what(?:'s| is) )?${TALL}(?: tall)?(?: (?:in|to) (?:cm|centimeters|meters))?`, (m, [, f, i]) => [{ kind: "tall", now: inches(f, i) }, ""]],
  [`(?:[a-z]+|my [a-z]+) is ${TALL}(?: tall)?(?: now)?`, (m, [, f, i]) => [{ kind: "tall", now: inches(f, i) }, ""]],
  [`(?:i|we) (?:only )?(?:have|got) ((?:${N}|half a|a|1/2|1/4|3/4) (?:cups?|tablespoons?|teaspoons?|ounces?|oz|grams?|g|pounds?|sticks?)) of ([a-z ]{3,20}?) (?:but|and) (?:the |my |this )?(?:recipe|it) (?:needs|calls for|wants|says|asks for) ${N} ?(grams?|g|cups?|ounces?|oz|tablespoons?|ml)(?: of [a-z ]+)?`,
    (m, [, have, , what, n, unit], worked) => enough(have, what, num(n), unit, worked)],
  [`(?:(?:school |kindergarten |daycare )?[a-z]+(?: [a-z]+)?) (?:is|starts|begins|opens) at ${T} (?:and )?(?:it takes|it's|it is|that's|i need|we need)(?: me| us)?(?: about)? (?:(\\d{1,3}) minutes|(half an|1|an) hour)(?: to get there| to drive there| away| to walk there| by car| drive| there)*`,
    (m, [, at, min, hour]) => leave(at, min ? +min : /half/.test(hour) ? 30 : 60)],
  [`(?:i|we) (?:need to|have to|must|should|gotta|got to|want to|'ve got to) (?:be|get) (?:at |in |to )?(?:there|home|(?:the |my |our )?[a-z]+(?: [a-z]+)?) (?:by|at|before) ${T} (?:and|but) (?:it takes|it's|it is|that's)(?: me| us)?(?: about)? (?:(\\d{1,3}) minutes|(half an|1|an) hour)(?: to get there| to drive there| away| to walk there| by car| drive| there| by bus| by train)*`,
    (m, [, at, min, hour]) => leave(at, min ? +min : /half/.test(hour) ? 30 : 60)],
];
BEGIN.push(
  // Two figures side by side: a bill last month and this month, a child last year and now, two people.
  [`(?:my |our |the |his |her )?([a-z][a-z' ]{0,30}?) (?:was|were|weighed|cost|is|weighs?|used to be) (?:about )?${M}(?: ?(inches|inch|pounds|lbs|cm|kg|kilos|feet|miles|points|degrees))?(?: tall)? (${DUE}) (?:and|but|now) (?:now )?(?:(?:it|he|she|they|i|we|it's|he's|she's|[a-z]+)(?:'s| is| was| are| weighs?| cost)? )?(?:at )?${M}(?: ?(?:inches|inch|pounds|lbs|cm|kg|kilos|feet|miles|points|degrees))?(?: (${DUE}))?`,
    (m, [, name, a, unit = "", was, b, now = "now"]) => { const s = { kind: "two", name, a: num(a), b: num(b), unit, was, now, bill: /\$|dollars|bucks/.test(m[0]) || /bill|rent|price|cost|gas|groceries|insurance|salary|pay|premium|payment|tuition/.test(name) }; return s.a > 0 && s.b > 0 ? [s, compared(s)] : null; }],
  [`(?:${WHO})(?:'s| is| am|'m) ${TALL}(?: tall)? and (?:${WHO})(?:'s| is| am|'m) ${TALL}(?: tall)?`, (m, [, f1, i1, f2, i2]) => { const apart = Math.abs(inches(f1, i1) - inches(f2, i2)); return [{ kind: "apart", answer: apart ? `**${plain(apart)} inch${apart === 1 ? "" : "es"}**${apart >= 12 ? `, or ${Math.floor(apart / 12)} foot ${apart % 12},` : ""} apart, about ${plain(Math.round(apart * 25.4) / 10)} cm.` : "They are the same height." }, ""]; }],
  // So much a night.
  [`(?:the |my |a |our )?([a-z][a-z ]{1,24}?) (?:is|was|costs?|charges) ${M} (?:a|per|each|every) (night|day|week|month|hour|person|head|ticket)`, (m, [, name, price, per]) => /^(?:i|we)$/.test(name) ? null : [{ kind: "rate", name, price: num(price), per }, ""]],
  [`(?:i|we) (?:make|earn|bring home|take home|get|get paid) ${M} (?:a|per|every) (month|week|year) and (?:my |the |our )?([a-z ]{2,24}?) (?:is|are|costs?|takes) ${M}`, (m, [, all, per, name, part]) => num(part) < num(all) ? [{ kind: "left", all: num(all), per, off: [[name, num(part)]] }, `${upper(name)} takes **${plain(Math.round(num(part) / num(all) * 1000) / 10)}%** of it and leaves ${money(num(all) - num(part))} a ${per}.`] : null],
  [`(?:i|we) have (?:a budget of |saved )?${M}(?: dollars)?(?: to spend| for the [a-z]+| in (?:my|the) [a-z]+)? and (?:my |the |our )?([a-z ]{2,24}?) (?:is|are|costs?|will be) ${M}`, (m, [, all, name, part]) => /^\$|dollars|bucks/.test(m[0].slice(m[0].indexOf("have") + 5)) && num(part) <= num(all) ? [{ kind: "left", all: num(all), per: "", off: [[name, num(part)]] }, `That leaves **${money(num(all) - num(part))}**.`] : null],
  [`i owe (?:my )?([a-z]+) ${M} (?:and|but) (?:he|she|they|\\1) owes? me ${M}|(?:my )?([a-z]+) owes me ${M} (?:and|but) i owe (?:him|her|them|\\4) ${M}`, (m, [, a, mine, theirs, b, theirs2, mine2]) => { const who = upper(a ?? b), net = num(mine ?? mine2) - num(theirs ?? theirs2), answer = net ? net > 0 ? `You pay ${who} **${money(net)}**, and you are even.` : `${who} pays you **${money(-net)}**, and you are even.` : `You are even: both owe ${money(num(mine ?? mine2))}.`; return [{ kind: "debt", answer }, answer]; }],
  [`(?:i|we) have ${N} ([a-z]+(?: of [a-z]+)?) and (?:each|every|one|a) ([a-z]+) (?:takes|needs|uses|is|holds|gets|has) ${N}(?: [a-z]+)?`, (m, [, all, what, unit, each]) => { const n = num(all), one = num(each), made = Math.floor(n / one), rest = n % one; if (!one || one > n) return null; const answer = `**${plain(made)} ${unit}${made === 1 ? "" : /(?:s|x|ch|sh)$/.test(unit) ? "es" : "s"}**${rest ? `, with ${plain(rest)} ${what} left` : ", with none left"}.`; return [{ kind: "batch", unit, answer }, answer]; }],
  [`(?:we|i|there|they)(?: are|'re| have| is|'ll be| will be)?(?: going with)? ${N} (kids?|children|adults?|seniors?|students?|people) (?:and|plus) ${N} (kids?|children|adults?|seniors?|students?)`, (m, [, a, x, b, y]) => [{ kind: "group", who: { [one(x)]: num(a), [one(y)]: num(b) } }, ""]],
  // From one clock time to another, or for so long.
  [`(?:my |the |our |his |her )?([a-z]+(?: [a-z]+)?) (?:leaves|starts|departs|takes off|begins|opens)(?: at)? ${T} and (?:gets in|lands|arrives|ends|finishes|closes|gets there|is over)(?: at)? ${T}`, (m, [, what, from, to]) => { const long = between(from, to), away = /flight|plane/.test(what); return long ? [{ kind: "span", spans: [long], ends: to, away }, `That is **${hm(long)}**${away ? ", if both clocks are in the same time zone" : ""}.`] : null; }],
  [`(?:the |my |our )?([a-z]+(?: [a-z]+)?) (?:starts|begins|is)(?: at)? ${T} and (?:is|lasts|runs|takes|goes)(?: for)?(?: about)? (?:(\\d{1,2}(?:\\.5)?) hours?)?(?: ?(?:and )?(\\d{1,3}) minutes)?(?: long)?`, (m, [, what, at, h, min]) => { const [, hour, mins = "00", half = ""] = /^(\d{1,2})(?::(\d{2}))? ?(am|pm)?$/.exec(at) ?? []; if (!hour || !h && !min) return null; const end = (+hour % 12) * 60 + +mins + Math.round(num(h ?? 0) * 60) + Number(min ?? 0), flip = half && Math.floor(end / 720) % 2, clock = `${Math.floor(end / 60) % 12 || 12}:${String(end % 60).padStart(2, "0")}${half ? ` ${flip ? half === "am" ? "pm" : "am" : half}` : ""}`, answer = `It ends at **${clock}**.`; return [{ kind: "ends", answer }, answer]; }],
);
BEGIN.push(...MORE);
const one = word => ({ children: "kid", kids: "kid", people: "adult" })[word] ?? word.replace(/s$/, "");
const month = text => text.replace(/\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\b/g, upper);
function compared(s) {
  const gone = s.b - s.a, share = plain(Math.abs(Math.round(gone / s.a * 1000) / 10)), much = s.bill ? money(Math.abs(gone)) : `${plain(Math.abs(Math.round(gone * 100) / 100))}${s.unit ? ` ${s.unit}` : ""}`;
  return gone ? `**${much} ${gone > 0 ? "more" : "less"}** ${month(s.now)} than ${month(s.was)}, ${share}% ${gone > 0 ? "up" : "down"}.` : "No difference: it is the same.";
}
function saidLeft(s) { const off = s.off.reduce((sum, [, each]) => sum + each, 0), left = s.all - off; return `**${money(Math.abs(left))}** ${left < 0 ? "short" : "left"}${s.per ? ` a ${s.per}` : ""}: ${s.off.map(([name, each]) => `${money(each)} for ${name}`).join(", ")} out of ${money(s.all)}.`; }
function charge(cost, rate, kind) {
  if (kind === "margin" && rate >= 100) return "A margin is part of the price, so it stays below 100%. Do you mean a markup?";
  const price = kind === "margin" ? cost / (1 - rate / 100) : cost * (1 + rate / 100);
  return `**${money(price)}**. It costs you ${money(cost)}, so ${money(price - cost)} is profit, ${plain(rate)}% ${kind === "margin" ? "of the price" : "on top of the cost"}.`;
}
function enough(have, what, need, unit, worked) {
  const to = /^(?:g|gram)/.test(unit) ? "grams" : /^(?:oz|ounce)/.test(unit) ? "ounces" : /^cup/.test(unit) ? "cups" : /^table/.test(unit) ? "tablespoons" : "ml";
  const said = worked(`${have} of ${what} in ${to}`) ?? worked(`${have} in ${to}`), got = num(/(?:is|are)(?: about)? \**([\d,.]+?)\**(?= )/.exec(said ?? "")?.[1] ?? NaN); if (!Number.isFinite(got) || !got) return null;
  const verdict = got >= need * .97 ? got <= need * 1.1 ? "Yes, that is just enough" : "Yes, and some is left" : got >= need * .88 ? "Nearly: it is a little short" : `No, you need about ${plain(Math.ceil((need - got) * 10) / 10)} more ${to}`;
  const answer = `${verdict}. ${upper(have)} of ${what} is about ${plain(got)} ${to}, and the recipe needs ${plain(need)}.`; return [{ kind: "enough", answer }, answer];
}
function leave(at, minutes) {
  const [, h, m = "00", half = ""] = /^(\d{1,2})(?::(\d{2}))? ?(am|pm)?$/.exec(at) ?? []; if (!h) return null;
  const gone = ((+h % 12) * 60 + +m - minutes + 720) % 720, clock = `${Math.floor(gone / 60) || 12}:${String(gone % 60).padStart(2, "0")}`, late = half || (+h >= 7 && +h < 12 ? "am" : "pm"), answer = `Leave by **${clock} ${+h !== 12 && Math.floor(gone / 60) > +h % 12 ? late === "am" ? "pm" : "am" : late}**. It takes ${minutes === 60 ? "an hour" : minutes === 30 ? "half an hour" : `${minutes} minutes`}, and a few more do no harm.`;
  return [{ kind: "leave", answer }, answer];
}

/** What the sentence does with what was told so far: [state, answer], or null where it is about something else. */
function goOn(s, said, worked) {
  let m; const is = pattern => (m = whole(pattern).exec(said));
  if (s.kind === "split") {
    if (is(`(?:and |plus |also )*(?:another )?${M} for (?:the |my |our )?([a-z ]{2,24})`) && !/\b(?:people|minutes|hours)\b/.test(m[2])) { const next = { ...s, items: [...s.items, [m[2], num(m[1])]] }; return [next, saidSplit(next)]; }
    if (is(`(?:and |plus |also )*(?:the |my |our )?([a-z ]{2,24}?) (?:is|was|costs?) ${M}(?: too| as well)?`) && !/^(?:it|that|this|there)$/.test(m[1])) { const next = { ...s, items: [...s.items, [m[1], num(m[2])]] }; return [next, saidSplit(next)]; }
    if (/^(?:so )?(?:who owes (?:what|who what|how much)|(?:how much|what) (?:does|do|is|will|should) (?:each|everyone|everybody|they|i|we|my share|each of us|each person|that)(?: (?:person|of us|one))?(?: (?:owe|pay|have to pay|each|be|owe me|pay me|per person))*|what(?:'s| is) (?:my|each|everyone's) share|how much (?:each|per person|apiece))$/.test(said)) return [s, saidSplit(s, true)];
    if (is(`(?:and |but )*(?:he|she|they|${s.them || "my friend"}|[a-z]+|i)(?:'s| has| have|'ve)? (?:already )?(?:paid|gave me|sent me|sent|venmoed me) (?:me )?${M}(?: already| so far)?`)) { const rest = share(s) - num(m[1]), me = /\bi (?:have |already )*paid/.test(said); return [s, rest > 0 ? `${me ? "You still owe" : "Still owed"}: **${money(rest)}** of the ${money(share(s))} share.` : rest ? `That is ${money(-rest)} more than the ${money(share(s))} share.` : "That is the whole share."]; }
    if (is("(?:and |what (?:if|about) |how about )*(?:we(?:'re| are)? |with |between |split (?:it )?)*(\\d{1,2}) (?:ways|people|of us)") && +m[1] > 1) { const next = { ...s, people: +m[1], you: "" }; return [next, saidSplit(next)]; }
  }
  if (s.kind === "sale") {
    if (is(`(?:and |plus |also )*(?:i sold |another )?${N}(?: more)?(?: (?:more|of them|${s.what}))?(?: (today|yesterday|this week|on [a-z]+day|last week|this morning|the day before|more))?`)) { const next = { ...s, runs: [...s.runs, { n: num(m[1]), when: m[2] === "more" ? "" : m[2] ?? "" }] }; return [next, `${m[1]} at ${money(s.price)} is ${money(num(m[1]) * s.price)}${m[2] && m[2] !== "more" ? ` ${m[2]}` : ""}, so **${money(sold(next))}** together for ${plain(count(next))} ${s.what}.`]; }
    if (/^(?:so )?(?:what|how much) (?:did|do|have|will) (?:i|we|he|she|they|[a-z]+) (?:make|made|earn|earned|take in|get|sell)(?: (?:today|in all|in total|from that|so far|altogether|on that|with that))*$/.test(said) || IN_ALL.test(said) || /^how much (?:is|was) (?:that|it)$/.test(said)) return [s, `**${money(sold(s))}** for ${plain(count(s))} ${s.what} at ${money(s.price)} each${s.runs.length > 1 ? `: ${s.runs.map(each => `${money(each.n * s.price)}${each.when ? ` ${each.when}` : ""}`).join(" and ")}` : ""}.`];
    if (is(`(?:and |but |if )*(?:they |it |each (?:one )?|i |my cost (?:is )?)+(?:costs?|paid|pay)?(?: me)? ?${M}(?: each| apiece| a piece)?(?: to make)?(?: (?:what|how much)(?:'s| is| did i) (?:my |the )?(?:profit|make))?|(?:what(?:'s| is) )?(?:my |the )?profit if (?:they|it|each) costs?(?: me)? ${M}(?: each)?(?: to make)?`)) { const cost = num(m[1] ?? m[2]); return [{ kind: "price", cost, price: s.price }, `**${money((s.price - cost) * count(s))}** profit: ${money(s.price - cost)} on each of the ${plain(count(s))} ${s.what}, before other costs.`]; }
  }
  if (s.kind === "price") {
    if (s.lot && /^(?:so )?(?:what(?:'s| is| would be) (?:my|the) profit|what (?:do|would|will) i make|how much (?:do|would|will) i make)(?: in all)?$/.test(said)) return [s, `**${money((s.price - s.cost) * s.lot[0])}** for all ${plain(s.lot[0])} ${s.lot[1]}, ${money(s.price - s.cost)} on each, before other costs.`];
    if (s.price && is("(?:and |what about |how about )*(?:what(?:'s| is) )?(?:the |my |a |as a )?(markup|mark up|margin|profit margin|profit)(?: on (?:that|it|each))?")) return [s, priced(s, /margin/.test(m[1]) ? "margin" : m[1] === "profit" ? "profit" : "markup")];
    if (is("(?:and |so )*(?:(?:what|how much) (?:should|do|would|must) (?:i|we) (?:charge|sell (?:it|them) (?:for|at)|ask)(?: for (?:it|them))? )?(?:to (?:make|get|have)|for|with|what about|how about)? ?(?:a |an )?(\\d{1,3}(?:\\.\\d+)?) ?(?:%|percent) (?:profit )?(margin|markup)")) return [s, charge(s.cost, num(m[1]), m[2])];
    if (s.price && is(`(?:and |what |if |about |how )*(?:i )?(sell|charge|buy|pay)(?: (?:it|them))?(?: (?:at|for))? ${M}(?: instead)?`)) { const next = /sell|charge/.test(m[1]) ? { ...s, price: num(m[2]) } : { ...s, cost: num(m[2]) }; return [next, priced(next, "markup")]; }
  }
  if (s.kind === "two" && (/^(?:so |and )?(?:(?:what|how much)(?:'s| is| was) (?:the (?:difference|change)|that)|how much (?:more|less|lower|higher|cheaper|taller|heavier)(?: is (?:that|it|he|she))?|how much (?:did|has|have) (?:it|he|she|they|i) (?:go(?:ne)? (?:up|down)|gr[eo]wn?|changed?|lost?|lose|gain(?:ed)?|saved?|drop(?:ped)?)|(?:and )?(?:in|as a|what(?:'s| is) that in|what|by what) percent(?:age)?(?: is that)?|did i save)$/.test(said))) return [s, compared(s)];
  if (s.kind === "rate") {
    if (is("(?:and |so |if |we're |we |i |how much (?:is|for) |what (?:about|is) |it's |stay(?:ing)? |that )*(?:for )?(\\d{1,3}) (nights?|days?|weeks?|months?|hours?|people|persons?|heads?|tickets?|of us)(?: (?:how much is that|what does that come to))?") && (one(m[2]) === s.per || /^(?:person|head|ticket)$/.test(s.per) && /people|of us|ticket|person/.test(m[2]))) { const value = s.price * +m[1]; return [{ kind: "money", value, per: "" }, `**${money(value)}** for ${m[1]} ${m[2]} at ${money(s.price)} a ${s.per}.`]; }
  }
  if (s.kind === "left") {
    if (/^(?:so |and )?(?:what|how much)(?:'s| is)?(?: the)? percent(?:age)?(?: is (?:that|it)| goes to [a-z]+)?$/.test(said)) { const off = s.off.reduce((sum, [, each]) => sum + each, 0); return [s, `**${plain(Math.round(off / s.all * 1000) / 10)}%** of ${money(s.all)}.`]; }
    if (/^(?:so |and )?(?:what(?:'s| is)|how much (?:is|do i have|do we have)) left(?: over)?(?: (?:a|per) [a-z]+)?$/.test(said)) return [s, saidLeft(s)];
    const more = /^(?:(?:so |and |then |plus |minus |also )*(?:what(?:'s| is)|how much is) left (?:after|with)|and|then|plus|minus|also)\b (.+)$/.exec(said), parts = more && more[1].split(/ and |, ?/).map(each => new RegExp(`^(?:(?:for )?(?:the |my |our )?([a-z][a-z ]{1,20}?) (?:is |at |of )?${M}|${M} (?:for|of|on) (?:the |my |our )?([a-z ]{2,20}))$`).exec(each.replace(/^(?:and|then|plus) /, "")));
    if (parts?.length && parts.every(Boolean)) { const next = { ...s, off: [...s.off, ...parts.map(each => [each[1] ?? each[4], num(each[2] ?? each[3])])] }; return [next, saidLeft(next)]; }
  }
  if (s.kind === "debt" && /^(?:so )?(?:who (?:pays|owes) (?:who|whom|what|how much)|how much do i (?:owe|pay)(?: (?:him|her|them|[a-z]+))?|are we even|what do i owe(?: (?:him|her|them))?)$/.test(said)) return [s, s.answer];
  if (s.kind === "batch" && is(`(?:so )?how many (?:${s.unit}[a-z]*|can i make|is that)(?: (?:can i make|is that|is it|does that make|will that make|do i get))?`)) return [s, s.answer];
  if (s.kind === "apart" && /^(?:so )?(?:how much (?:taller|shorter)(?: is (?:he|she|they|[a-z]+))?(?: than (?:her|him|[a-z]+))?|what(?:'s| is) the (?:height )?difference)$/.test(said)) return [s, s.answer];
  if (s.kind === "ends" && /^(?:so )?(?:when|what time) (?:does|will|is) (?:it|that|the [a-z]+)(?: be)? (?:end|over|done|finish|get out|let out)$/.test(said)) return [s, s.answer];
  if (s.kind === "group" && is(`(?:and |the )*(?:tickets?|entry|admission|it|they|seats?|passes|meals?)?(?:'s)? ?(?:is |are |costs? )?${M} (?:for|per|a) (?:a |an |the )?(kids?|children|adults?|seniors?|students?|child) (?:and|,|plus) ${M} (?:for|per|a) (?:a |an |the )?(kids?|children|adults?|seniors?|students?|child)(?: (?:how much is that|what does that cost|in all|total))*`)) {
    const price = { [one(m[2]).replace("child", "kid")]: num(m[1]), [one(m[4]).replace("child", "kid")]: num(m[3]) }, each = Object.entries(s.who); if (!each.every(([who]) => who in price)) return null;
    const value = each.reduce((sum, [who, n]) => sum + n * price[who], 0); return [{ kind: "money", value, per: "" }, `**${money(value)}**: ${each.map(([who, n]) => `${n} ${n === 1 ? who : `${who}s`} at ${money(price[who])}`).join(" and ")}.`];
  }
  if (s.kind === "many" && is(`(?:and |so )*(?:(?:how much (?:is|would|does|do) (?:that|it|i)(?: be| cost| come to| make| get)?|what(?:'s| is) (?:that|it)|what do i get|that's)(?: in (?:money|dollars))? )?(?:at|for|times) (?:${M}|(\\d{1,3}(?:\\.\\d+)?) ?cents) (?:a|an|per|each) ?(mile|hour|gallon|pound|square foot|yard|foot|kilometer|day|box|bottle|page)?`)) {
    const unit = m[3] && { foot: "feet", "square foot": "square feet", box: "boxes" }[m[3]] || m[3] && `${m[3]}s`; if (unit && unit !== s.unit) return null;
    const rate = m[2] ? num(m[2]) / 100 : num(m[1]), value = s.n * rate; return [{ kind: "money", value, per: "" }, `**${money(value)}**: ${plain(s.n)} ${s.unit} at ${m[2] ? `${m[2]} cents` : money(rate)} each.`];
  }
  if (s.kind === "hours") {
    if (is(`(?:and |so |what |about |if )*(?:(?:how much|what) (?:is|does|do|would|will) (?:that|he|she|i|they|it)(?: (?:get|make|earn|be|come to))? )?(?:at |for |with )?${M} (?:a|an|per) hour(?: (?:what|how much) (?:does|do|is|would|will) (?:he|she|they|i|that|it)(?: (?:get|make|earn|be|come to|cost|cost me))?)?`)) { const value = s.hours * num(m[1]); return [{ kind: "money", value, per: s.per }, `**${money(value)}**${s.per ? ` a ${s.per}` : ""}: ${plain(s.hours)} hours at ${money(num(m[1]))}, before taxes.`]; }
  }
  if (s.kind === "money") {
    if (is("(?:and |now )*(?:plus|with|add|and) (?:the |a |an )?(\\d{1,2}(?:\\.\\d+)?) ?(?:%|percent)(?: (?:sales |hotel |room )?(?:tax|taxes|fees?|tip|resort fee|service|interest))?(?: on (?:that|top|it))?")) { const value = s.value * (1 + num(m[1]) / 100); if (s.bare && /(?:%|percent)(?: on (?:that|top|it))?$/.test(said)) { const neat = each => String(Number(each.toFixed(4))); return [{ ...s, value }, `**${neat(value)}**. The ${m[1]}% is ${neat(value - s.value)}.`]; } return [{ ...s, value }, `**${money(value)}**${s.per ? ` a ${s.per}` : ""}. The ${m[1]}% is ${money(value - s.value)}.`]; }
    if (s.both && /^(?:and )?(?:there and back|round trip|both ways)$/.test(said)) return [s, `**${money(s.both)}** there and back.`];
    if (is("(?:and |so |what |about |how |much |is |that |it )*(?:after|minus|less|without|with) (?:the |a )?(\\d{1,2}(?:\\.\\d+)?) ?(?:%|percent)(?: (?:in |for |off for )?(?:tax|taxes|off|fees?|commission|withholding))?(?: taken (?:off|out))?") && !/\bwith\b(?!out)/.test(said)) { const value = s.value * (1 - num(m[1]) / 100); return [{ ...s, value }, `**${money(value)}**${s.per ? ` a ${s.per}` : ""}. ${m[1]}% of ${money(s.value)} is ${money(s.value - value)}.`]; }
    if (is(`(?:that's |that is |it's |this is )?(?:my |the |our )?(?:[a-z ]{2,24} )?(?:(?:so |and )?(?:what(?:'s| is)|how much is) (?:it|that|this) )?(?:per|a|each|every) ${EVERY} (?:if|when|for) (?:it's|it is|that's|that is)(?: for)? (?:a|per|1|the) ${EVERY}`) && m[1] !== m[2]) { const value = s.value * PER[m[2]] / PER[m[1]]; return [{ kind: "money", value: s.value, per: m[2] }, `About **${money(value)}** a ${m[1]}, when ${money(s.value)} is for a ${m[2]}.`]; }
    if (s.per && is(`(?:and |so |what |about |how |much |is |'s |that |it )*(?:in |for )?(?:a|per|each|every|1) ${EVERY}`) && m[1] !== s.per) { const value = s.value * PER[s.per] / PER[m[1]]; return [s, `${Number.isInteger(PER[s.per] / PER[m[1]]) ? "" : "About "}**${money(value)}** a ${m[1]}, when it is ${money(s.value)} a ${s.per}.`]; }
  }
  if (s.kind === "span") {
    if (is(`(?:and |then |plus |also |again )*(?:(?:the |my )?[a-z]+ (?:slept|worked|napped|studied) )?(?:again )?(?:from )?${T} (?:to|until|till|-) ${T}(?: again| too)?`)) { const long = between(m[1], m[2]); if (!long) return null; const next = { ...s, spans: [...s.spans, long] }; return [next, `That is ${hm(long)}, so **${hm(next.spans.reduce((a, b) => a + b))}** together.`]; }
    const all = s.spans.reduce((a, b) => a + b);
    if (s.slept && /^(?:so )?(?:is|was) (?:that|it|this) (?:enough|good|ok|okay|too little|too much)(?: sleep)?$/.test(said)) return [s, all < 420 ? `A little short: ${hm(all)}. Grown-ups are advised to get at least **7 hours** a night, teenagers 8 to 10.` : all <= 540 ? `Yes. ${hm(all)} is in the 7 to 9 hours most grown-ups need.` : `${hm(all)} is more than the 7 to 9 hours most grown-ups need. Now and then that is fine.`];
    if (s.spans.length > 1 && (IN_ALL.test(said) || HOW_LONG.test(said))) return [s, `**${hm(all)}** together: ${s.spans.map(hm).join(" and ")}.`];
    if (IN_ALL.test(said) || HOW_LONG.test(said)) return [s, `**${hm(all)}**${all % 60 ? `, or about ${plain(all / 60)} hours` : ""}.`];
    if (is(`(?:and |so |what |about )*(?:(?:how much|what) is (?:that|it) )?at ${M} (?:a|an|per) hour(?: how much is that)?`)) { const value = all / 60 * num(m[1]); return [{ kind: "money", value, per: "" }, `**${money(value)}** for ${hm(all)} at ${money(num(m[1]))} an hour, before taxes.`]; }
  }
  if (s.kind === "temp" && /^(?:and |so )?(?:what(?:'s| is) (?:that|it)|how much is (?:that|it)|convert (?:that|it))?(?: in| to)? ?(?:celsius|centigrade|c)$/.test(said)) return [s, `${plain(s.t)}°F is **${plain(Math.round((s.t - 32) * 50 / 9) / 10)}°C**.`];
  if (s.kind === "tall") {
    if (is(`(?:and )?(?:he|she|it|they|[a-z]+) (?:was|were) ${TALL}(?: tall)? (last year|a year ago|last time|before|at (?:his|her|the) last [a-z]+|last [a-z]+|in [a-z]+|\\d+ (?:months|years|weeks) ago)`)) { const grew = s.now - inches(m[1], m[2]); if (grew <= 0 || grew > 30) return null; const next = { ...s, grew, since: m[3] }; return [next, grown(next)]; }
    if (s.grew && /^(?:so |and )?(?:how much (?:did|has|have) (?:he|she|they|it|[a-z]+) gr[eo]wn?|how much (?:is that|taller is (?:he|she)|taller)|what(?:'s| is) the difference)(?: in (?:cm|inches))?$/.test(said)) return [s, grown(s)];
  }
  if (s.kind === "enough" && /^(?:so )?(?:is (?:that|it|this) enough|do i have enough|will that do|is that ok|is it)$/.test(said)) return [s, s.answer];
  if (s.kind === "leave" && /^(?:so )?(?:when|what time) (?:should|do|must|would) (?:i|we) (?:leave|go|have to leave|need to leave|set off|head out|start)$/.test(said)) return [s, s.answer];
  if (s.kind === "area") {
    if (is("(?:and |what |how |about |much |many |flooring |tiles? |carpet |laminate |do i need |for |is that )*(?:with|plus|and) (?:an? )?(\\d{1,2}) ?(?:%|percent)(?: (?:extra|waste|more|for waste|for cuts))?") || is("(?:what about |how about |and |how much )*(?:flooring|tiles?|carpet|laminate)(?: do i need)?(?: with (?:some )?extra)?")) { const extra = m[1] ? +m[1] : 10, value = s.feet * (1 + extra / 100); return [s, `**${plain(Math.ceil(value))} square feet**: ${plain(s.feet)} for the floor and ${extra}% extra for cuts. Round up to full boxes.`]; }
  }
  if (s.kind === "each" && /^(?:and |so )?(?:how much is (?:that|it)|what(?:'s| is) (?:that|it)|(?:and )?how much)? ?(?:per person|each person|a person|per head|each|for each person|for each of us)$/.test(said)) return [s, `**${money(s.total / s.people)}** each for ${s.people} people.`];
  if (s.kind === "day") {
    if (/^(?:and |so )?how long ago (?:is|was) (?:that|it)$/.test(said)) { const gone = worked(`how long ago was ${s.day}`); return gone ? [s, `${years(s.date, s.now)}${gone}`] : null; }
    if (is("(?:(?:we|they|my parents|i) (?:got married|were married|started|opened)(?: (?:on )?(?:that|this) day| then)? (?:and |so )?)?when(?:'s| is) (?:our|my|their|the|his|her) (\\d{1,3})(?:st|nd|rd|th)(?: (?:wedding )?anniversary| birthday)?|(?:and )?(?:the|our|my|their) (\\d{1,3})(?:st|nd|rd|th)(?: anniversary| birthday)?")) { const on = new Date(s.date); on.setFullYear(on.getFullYear() + Number(m[1] ?? m[2])); return [s, `**${on.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}**.${on > s.now ? "" : " That was already."}`]; }
  }
  if (s.kind === "place" && is(`(?:and )?(?:when is it|what time is it(?: here)? (?:when|if) it(?:'s| is)|when it's) ${T} (?:there|for them|in [a-z ]+)(?: (?:what time is it|for me|here|what is it here))*|(?:and )?what(?:'s| is) ${T} there(?: (?:here|for me|in my time|our time))?`)) { const answer = worked(`when it's ${m[1] ?? m[2]} in ${s.place} what time is it here`); return answer ? [s, answer] : null; }
  if (s.kind === "grade" && is("(?:and |what |how |about |if |i |want |need |do |on |it |the |final )*(?:to (?:get|have|end with|finish with) |for |want )(?:an? )?(\\d{2,3}|a|b|c|d)(?:%| percent)?")) { const to = { a: 90, b: 80, c: 70, d: 60 }[m[1]] ?? m[1], ask = s.ask.replace(/(to (?:get|have|end with|finish with|end up with) (?:an? )?)(?:\d{2,3}|[a-d]\b)/, `$1${to}`), answer = worked(ask); return answer && ask !== s.ask ? [{ ...s, ask }, answer] : null; }
  return null;
}
const grown = s => `**${plain(s.grew)} inch${s.grew === 1 ? "" : "es"}** taller than ${s.since}, about ${plain(Math.round(s.grew * 25.4) / 10)} cm.`;
const years = (then, now) => { const gone = now.getFullYear() - then.getFullYear() - (now.getMonth() < then.getMonth() || now.getMonth() === then.getMonth() && now.getDate() < then.getDate() ? 1 : 0); return gone > 1 ? `**${gone} years ago.** ` : ""; };

/** What an answer the other sums gave leaves behind to go on from. */
function from(ask, answer, now) {
  const clean = String(answer ?? "").replace(/\*/g, ""), said = flat(ask); let m;
  if (!clean) return null;
  const more = moreFrom(clean, said); if (more) return more;
  if ((m = /^([\d,.]+) hours?(?: (\d+) minutes)?\b/.exec(clean)) && /\b(?:mon|tue|wed|thu|fri|sat|sun|lunch|work|shift)/.test(said)) return { kind: "hours", hours: num(m[1]) + Number(m[2] ?? 0) / 60, per: /\bmon[a-z]* (?:to|through|thru|-)|\b(?:5|6|4|3) days\b|\bmon\b.*\btue\b/.test(said) ? "week" : "" };
  if ((m = /is ([\d,.]+) square feet/.exec(clean))) return { kind: "area", feet: num(m[1]) };
  if ((m = /\bwhat time is it (?:now )?in ([a-z .]{3,30})$/.exec(said)) && / in /.test(clean)) return { kind: "place", place: m[1].replace(/ (?:right )?now$/, "") };
  if (/\bon the final\b/.test(said) && /^You need/.test(clean)) return { kind: "grade", ask: said };
  if ((m = /^(?:\w+day, )?((?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, \d{4})\b/.exec(clean)) && new Date(m[1]) < now) return { kind: "day", day: m[1], date: new Date(m[1]), now };
  if ((m = /\$([\d,.]+), or \$([\d,.]+) there and back/.exec(clean))) return { kind: "money", value: num(m[1]), both: num(m[2]), per: "" };
  if ((m = /\$([\d,.]+) each, \$([\d,.]+) split (\d+) ways/.exec(clean))) return { kind: "each", total: num(m[2]), people: +m[3] * (COUNT[/\b(couples?|pairs)\b/.exec(said)?.[1]] ?? 1) };
  // "$90.00 minus 10% is $81.00": it goes on from the second figure.
  if ((m = /^\$[\d,.]+ (?:plus|minus) [\d.]+% is \$([\d,]+\.\d{2})\b/.exec(clean))) return { kind: "money", value: num(m[1]), per: "" };
  if ((m = /^\$([\d,]+\.\d{2})(?: a (week|month|year|day))?\b/.exec(clean))) return { kind: "money", value: num(m[1]), per: m[2] ?? "" };
  if ((m = / is (?:about )?\$?(-?[\d,]+(?:\.\d+)?)\.?(?: |$)/.exec(clean)) && /\d.*(?:[+×÷-]|\b(?:plus|minus|times|divided|less)\b).*\d/.test(said) && num(m[1]) > 0) return { kind: "money", value: num(m[1]), per: "", bare: !/[$€£]/.test(clean) && !/[$€£]|\b(?:dollars?|bucks|euros?|pounds?|cents?|rent|bill|pay|cost|price|tip|tax)\b/.test(said) };
  return null;
}

function step(s, raw, worked, now) {
  const said = flat(raw); if (!said || said.length > 170) return [null, "", false];
  const next = s && (moreOn(s, said, worked, now) ?? goOn(s, said, worked)); if (next) return [next[0], next[1], false];
  for (const [pattern, make] of BEGIN) { const m = whole(pattern).exec(said), made = m && make(m, m, worked, now); if (made) return [made[0], made[1], true]; }
  return null;
}
/**
 * @param {[string, string][]} asks the owner's sentences before this one in this chat and what the app answered to each ("" where her model did), oldest first
 * @param {(ask: string) => string|null} worked what the other sums answer to a whole question
 * @param {{late?: boolean, now?: Date}} o late: every tool had its turn, so a sentence that begins such a talk is answered too
 * @returns {string|null} the answer, in words
 */
export function toldSum(raw, asks = [], worked = () => null, { late = false, now = new Date() } = {}) {
  const said = flat(raw); if (!said || said.length > 170 || /\n/.test(String(raw).trim())) return null;
  // "What's 15% of 2340", "and 20%", "add those two": her last two answers.
  if (/^(?:(?:and|now|ok|so|can you|please) )*(?:add|sum|total)(?: up)? (?:those|them|these|the)(?: two| 2| both| last two| last 2| numbers)?(?: (?:together|up))*$|^(?:so |and )?(?:what(?:'s| is)|how much is) (?:that|those|both|the two|the 2)(?: two| 2)? (?:together|combined|altogether|added up)$/.test(said)) {
    const two = asks.slice(-2).map(([, answer]) => /(?:is|=|\*\*) ?(?:\*\*)?(\$?)(\d[\d,]*(?:\.\d+)?)(%?)(?:\*\*)?\.?(?:\s|$)/.exec(String(answer ?? "").split("\n")[0])); if (two.length === 2 && two.every(each => each && !each[3]) && two[0][1] === two[1][1] && asks.slice(-2).every(([ask, answer]) => !/\b(?:miles|pounds|feet|cups|hours|minutes|days|degrees|am|pm|19\d\d|20\d\d)\b/i.test(`${ask} ${String(answer).split("\n")[0]}`.replace(/\b(?:of|in) \S*\d\S*/g, "")))) { const show = two[0][1] ? money : plain, [a, b] = two.map(each => num(each[2])); return `${show(a)} + ${show(b)} = **${show(a + b)}**.`; }
  }
  let s = null, idle = 0;
  for (const [ask, answer] of asks.slice(-6)) {
    const next = step(s, ask, worked, now); if (next) { s = next[0]; idle = 0; continue; }
    const held = from(ask, answer, now); if (held) { s = held; idle = 0; } else if (++idle > 1) s = null;
  }
  const got = step(s, raw, worked, now); return got && got[1] && (late || !got[2]) ? got[1] : null;
}

const LETTERS = [[4, "an A"], [3.7, "an A-"], [3.3, "a B+"], [3, "a B"], [2.7, "a B-"], [2.3, "a C+"], [2, "a C"], [1.7, "a C-"], [1.3, "a D+"], [1, "a D"]];
/** Two small facts people ask as sums. */
export function loneSum(raw) {
  const said = flat(raw); let m;
  if ((m = /^(?:about )?how many words (?:is|are|in|are in|fit on|for)(?: an?| the)? ?(\d{1,3})? ?pages?(?: paper| essay)?(?: of)?(?:,? (double|single)[- ]spaced)?(?: paper| essay| text)?(?: (?:double|single)[- ]spaced)?$/.exec(said))) { const n = Number(m[1] ?? 1), two = m[2] === "single" || /single/.test(said) ? 500 : 250; return `About **${plain(n * two)} words**, ${two} on a ${two === 500 ? "single" : "double"}-spaced page in 12 point with one-inch margins.`; }
  if ((m = /^(?:about )?how many (?:double[- ]spaced |single[- ]spaced )?pages (?:is|are|for|do) (\d[\d,]*) words(?: (double|single)[- ]spaced)?(?: make)?$/.exec(said))) { const two = /single/.test(said) ? 500 : 250, n = num(m[1]) / two; return `About **${plain(Math.round(n * 10) / 10)} pages**, ${two === 500 ? "single" : "double"}-spaced in 12 point with one-inch margins.`; }
  if ((m = /^(?:convert |what(?:'s| is) |how much is )?(?:an? |my )?([0-4](?:\.\d{1,2})?) gpa (?:to|in|as)(?: an?)? percent(?:age)?$/.exec(said)) && +m[1] > 0 && +m[1] <= 4) { const at = +m[1], up = LETTERS.findLast(([points]) => points >= at), down = LETTERS.find(([points]) => points <= at); return `A ${m[1]} is **${plain(at / 4 * 100)}%** of a 4.0. In letters that is ${!down ? "below a D" : up[1] === down[1] ? up[1] : `between ${down[1]} and ${up[1]}`}. Schools turn a GPA into percent by their own table, so look at yours.`; }
  return null;
}
