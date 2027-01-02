/**
 * DAILY-SUMS-1: sums that fill an ordinary day and went to the model, which
 * guesses at figures: how long I sleep, when a movie ends, when to leave,
 * "3 apples cost 2.40, how much are 7", how much a bill went up, when a debt is
 * paid, which pizza is the better deal, how far 10,000 steps are, coins in a
 * jar. Each pattern reads the whole message, so one that says more goes on to
 * Athena. Pure words, no DOM.
 */
import { RegExp } from "./kept-pattern.mjs";
import { cashIn, cents, signOf, span } from "./money-read.mjs";
import { SMALL_SAME, smallNext, smallSum } from "./small-sums.mjs";
import { inFigures } from "./sum-words.mjs";
import { WAYS_SAME, waysSum } from "./sum-ways.mjs";

const D = "(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?|\\.\\d+)", N = `[$€£]?${D}`, num = text => Number(String(text).replaceAll(",", ""));
const whole = words => new RegExp(`^(?:${words})$`), neat = (value, places = 2) => value.toLocaleString("en-US", { maximumFractionDigits: places }), near = (value, places = 2) => (Math.abs(Number(value.toFixed(places)) - value) < 1e-9 * Math.max(1, Math.abs(value)) ? "" : "about ");
const upper = text => text.charAt(0).toUpperCase() + text.slice(1), plural = (many, word) => `${neat(many)} ${word}${many === 1 ? "" : "s"}`;
const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|well|now|athena|please|quick question|say)[,:]? )*(?:(?:can|could|would|will) you (?:please )?)?(?:(?:tell me|figure out|work out|calculate|help me figure out) )?/;
/** The message in small letters and figures, lengths of time in one shape: "2 hours 15 minutes". */
export function tidySum(text) {
  const said = String(text ?? "").toLowerCase().replace(/[’‘`]/g, "'").replace(/[–—]/g, "-").replace(/\s+/g, " ").trim(); if (!said || said.length > 200) return "";
  const lengths = said.replace(/\b(?:a )?half(?: an?)?[- ]hour\b/g, "30 minutes").replace(/\b(?:a )?quarter(?: of an)?[- ]hour\b/g, "15 minutes").replace(/\b(?:an|one|1) hour and a half\b/g, "1.5 hours").replace(/\b(\w+) hours and a half\b/g, "$1 and a half hours").replace(/\ban? hour\b/g, "1 hour").replace(/\b(an?|one) (pound|quart|gallon|liter|cup|dozen|mile|foot|yard) and a half\b/g, "1.5 $2s");
  return inFigures(lengths).replace(/(\d) ?%/g, "$1%").replace(/[?!. ]+$/, "").replace(/,? (?:please|thanks|thank you|athena|for me)$/, "").replace(LEAD, "");
}

// ---- The clock ----------------------------------------------------------------------
const AT = "(?:(?:at|by|around|about) )*(noon|midnight|\\d{1,2}(?::\\d{2})?(?: ?[ap]\\.?m\\b\\.?)?(?: o'?clock)?)", LONG = "(\\d+(?:\\.\\d+)?) ?(?:-| )?(hours?|hrs?|h|minutes?|mins?|min)\\b(?:(?:,? and|,)? ?(\\d{1,2})(?: ?(?:minutes?|mins?|min)\\b)?)?(?: long)?";
/** Minutes after midnight, and whether morning or evening was said. */
function clock(text) {
  if (/^noon/.test(text)) return { at: 720, half: "p" }; if (/^mid/.test(text)) return { at: 0, half: "a" };
  const m = /^(\d{1,2})(?::(\d{2}))?(?: ?([ap]))?/.exec(text), h = Number(m[1]), min = Number(m[2] ?? 0); if (h > 23 || min > 59 || m[3] && (!h || h > 12)) return null;
  return m[3] ? { at: h % 12 * 60 + min + (m[3] === "p" ? 720 : 0), half: m[3] } : h > 12 || !h ? { at: h * 60 + min, half: h ? "p" : "a" } : { at: h % 12 * 60 + min, half: "" };
}
const minutes = (many, unit, more) => (/^h/.test(unit) ? num(many) * 60 + Number(more ?? 0) : more ? NaN : num(many));
/** "9:35 PM", or "9:35" when nobody said morning or evening. */
function shown(at, half) { const day = ((Math.round(at) % 1440) + 1440) % 1440, h = Math.floor(day / 60), m = day % 60; return day === 0 && half ? "midnight" : day === 720 && half ? "noon" : `${h % 12 || 12}:${String(m).padStart(2, "0")}${half ? h < 12 ? " AM" : " PM" : ""}`; }
const lasting = all => { const h = Math.floor(all / 60), m = Math.round(all % 60); return [h && plural(h, "hour"), m && plural(m, "minute")].filter(Boolean).join(" ") || "no time"; };

const BED = "(?:(?:go|went|going|get|got) to (?:bed|sleep)|(?:fall|fell|am|be|was) asleep|sleep)", RISE = "(?:wake|woke|waking|get|got|getting|be|am|was) up|(?:am|be) awake|(?:the )?(?:alarm|my alarm)(?: clock)? (?:is(?: set)?|goes off|rings)", MUST = "(?:(?:i )?(?:have|need|want|got) to |(?:i )?(?:must|should) |i'm |i )?", WHEN_BED = `(?:when|what time|how early|how late) (?:should|do|must|can|would) i (?:(?:have|need) to )?${BED}`;
function sleeping(said) {
  let m = whole(`(?:if )?(?:i )?${BED} ${AT},? (?:and |then |but )*(?:${MUST})?(?:${RISE}) ${AT},? (?:how (?:long|much sleep|many hours(?: of sleep)?)(?: (?:do|did|will|would) i (?:sleep|get)| is that)?.{0,12})`).exec(said) ?? whole(`how (?:long|much sleep|many hours(?: of sleep)?) (?:do|did|will|would) i (?:sleep|get) (?:if|when) i ${BED} ${AT},? (?:and |then |but )*(?:${MUST})?(?:${RISE}) ${AT}`).exec(said);
  if (m) { const bed = clock(m[1]), up = clock(m[2]); if (!bed || !up) return null; const round = bed.half && up.half ? 1440 : 720, long = ((up.at - bed.at) % round + round) % round || round; return long < 30 || long > 900 ? null : `**${upper(lasting(long))}**${long % 60 ? `, or ${neat(long / 60)} hours` : ""}${long < 420 ? ". Most grown-ups need 7 or more." : "."}`; }
  const HOURS = "(?:(?:get|need|want|have|sleep) )*(\\d{1,2}(?:\\.\\d+)?) hours?(?: of sleep)?(?: of rest)?(?: a night)?";
  // When to go to bed, with or without the hours that are wanted.
  let up = "", hours = ""; const tail = `(?:,? (?:and|if|when|but|to|with)*)* ?`;
  if ((m = whole(`(?:if )?${MUST}${HOURS},? (?:and|but) ${MUST}(?:${RISE}) ${AT},? (?:then )?${WHEN_BED}`).exec(said))) [, hours, up] = m;
  else if ((m = whole(`(?:if )?${MUST}(?:${RISE}) ${AT},? (?:and|but) ${MUST}${HOURS},? (?:then )?${WHEN_BED}`).exec(said))) [, up, hours] = m;
  else if ((m = whole(`${WHEN_BED}${tail}${MUST}${HOURS}${tail}${MUST}(?:${RISE}) ${AT}`).exec(said))) [, hours, up] = m;
  else if ((m = whole(`${WHEN_BED}${tail}${MUST}(?:${RISE}) ${AT}(?:${tail}${MUST}${HOURS})?`).exec(said) ?? whole(`(?:if )?${MUST}(?:${RISE}) ${AT},? (?:then )?${WHEN_BED}()`).exec(said))) [, up, hours] = m;
  if (up) {
    const rise = clock(up), many = num(hours || 8); if (!rise || many < 3 || many > 14) return null; const at = rise.half === "p" ? rise.at : rise.at % 720, bed = at - many * 60;
    return hours ? `Be asleep by **${shown(bed, "a")}** for ${neat(many)} hours, up at ${shown(at, "a")}. Most people need 15 minutes or so to fall asleep, so lie down by ${shown(bed - 15, "a")}.` : `Be asleep by **${shown(bed, "a")}** for 8 hours, or by ${shown(bed + 60, "a")} for 7, up at ${shown(at, "a")}. Most grown-ups need 7 or more.`;
  }
  m = whole(`(?:if )?(?:i )?${BED} ${AT},? (?:and )?${MUST}${HOURS},? (?:when|what time) (?:should|do|will|would) i (?:(?:have|need) to )?(?:${RISE}|set (?:my|the|an) alarm(?: for)?)`).exec(said); if (!m) return null;
  const bed = clock(m[1]), many = num(m[2]); if (!bed || many > 14) return null; const at = bed.half ? bed.at : bed.at >= 360 && bed.at < 720 ? bed.at + 720 : bed.at; return `At **${shown(at + many * 60, "a")}**, ${neat(many)} hours after ${shown(at, "a")}.`;
}

const ENDS = "(?:when|what time)(?:'s| is| does| do| will| would| should| am| are)? (?:it|that|the (?:movie|show|game|film|concert|class|meeting|play)|i|we|dinner|the \\w+)(?: be)? ?(?:end|over|done|finish(?:ed)?|ready|out|get (?:there|home|done)|be (?:there|home|done|over|ready|finished|out)|arrive|let out|there|home)?(?: at)?";
function ending(said) {
  // Something begins at a time and lasts: when is it over?
  const BEGIN = `(?:if |when )?(?:(?:the|a|an|my|our) [a-z]+(?: [a-z]+)?|i|we|it|dinner) (?:starts?|begins?|leaves?|is at|goes in|go in|put (?:it|the [a-z]+|[a-z]+) in(?: the oven)?|set (?:off|out)|head out|start(?:ed)?|left|began|started|departs?|takes? off)(?: (?:home|work|here))?`;
  const LASTS = "(?:it |the [a-z]+(?: [a-z]+)? |that )?(?:is|lasts?|runs?|takes?|goes|needs?|cooks?|bakes?|has to (?:cook|bake)|it's|'s|will take|for)(?: for| about| around)?";
  const m = whole(`${BEGIN} ${AT},? (?:and |but )?${LASTS} ${LONG},? ${ENDS}`).exec(said);
  if (m) { const from = clock(m[1]), all = minutes(m[2], m[3], m[4]); return from && all > 0 && all < 1440 ? `At **${shown(from.at + all, from.half)}**, ${lasting(all)} after ${shown(from.at, from.half)}.` : null; }
  // Be somewhere at a time, and the way takes so long: when to leave?
  const LEAVE = "(?:when|what time) (?:should|do|must|would|will) (?:i|we) (?:(?:have|need) to )?(?:leave|go|head out|set off|start(?: driving)?)(?: home| the house| work)?", THERE = `(?:be|get|arrive)(?: there| home| in| to work| at work| at (?:the )?[a-z]+(?: [a-z]+)?)? ${AT}`, WAY = `(?:it|the (?:drive|trip|way|ride|walk|bus|train|commute)|getting there|traffic)(?:'s| is| takes| will take| lasts)(?: me| us| about| around)* ${LONG}(?: (?:away|to get there|to drive|by car|of driving))?`;
  const a = whole(`(?:if )?(?:i|we) (?:have|need|want|got) to ${THERE},? (?:and |but )?${WAY},? ${LEAVE}`).exec(said) ?? whole(`${LEAVE} (?:to |if (?:i|we) (?:have|need|want) to )${THERE},? (?:if|and|when) ${WAY}`).exec(said); if (!a) return null;
  const there = clock(a[1]), all = minutes(a[2], a[3], a[4]); return there && all > 0 && all < 1440 ? `Leave by **${shown(there.at - all, there.half)}** to be there at ${shown(there.at, there.half)}. That is ${lasting(all)} on the way, so go a little earlier if there may be traffic.` : null;
}

// ---- Prices -----------------------------------------------------------------------------
const THING = "(?: (?!at\\b|for\\b|is\\b|are\\b|cost)[a-z]+){0,2}";
function prices(said) {
  const sign = signOf(said), cash = cashIn(sign);
  // "If 3 apples cost 2.40 how much are 7": the price of one, times how many.
  let m = whole(`(?:if )?(\\d{1,4}(?:\\.\\d+)?)(${THING}) (?:costs?|is|are|for|sell for|runs?|come to) ${N},? (?:then )?(?:how much|what)(?:'s| is| are| for| do| does| would| will)*(?: the price of| be)? (\\d{1,4}(?:\\.\\d+)?)(${THING})(?: of (?:them|those|it))?(?: be| cost| costs)?`).exec(said);
  if (m) { const [have, price, want] = [num(m[1]), num(m[3]), num(m[4])], a = m[2].trim(), b = m[5].trim().replace(/ ?(?:cost|be)$/, ""); if (!have || !want || !price || want === 1 && !b || b && a && b.replace(/s$/, "") !== a.replace(/s$/, "") || /^(?:hours?|minutes?|days?|miles?|percent)$/.test(a || b)) return null; const each = price / have, name = (a || b).replace(/^of /, ""); return `**${cash(cents(each * want))}** for ${neat(want)}${name ? ` ${want === 1 ? name.replace(/s$/, "") : name}` : ""}, at ${near(each)}${cash(cents(each))} each.`; }
  m = whole(`(\\d{1,4}) ([a-z]+(?: [a-z]+)?) (?:at|for|times|x|@) ${N} (?:a|per|each) ?(?:head|person|plate|ticket|seat|piece|guest|kid|night)?(?:,? (?:how much|what)(?: is that| is it| in all| total)*)?`).exec(said);
  if (m && /^(?:people|persons|guests|kids|adults|of us|friends|children|tickets|plates|students|nights|players|members)$/.test(m[2])) return `**${cash(cents(num(m[1]) * num(m[3])))}** for ${m[1]} ${m[2]} at ${cash(num(m[3]))} each.`;
  m = whole(`(\\d{1,4}) ([a-z]+(?: [a-z]+)?) (?:at|@) [$€£]?(\\d+\\.\\d\\d)(?:,? (?:how much|what)(?: is that| is it| in all| total)*)?`).exec(said); if (m && !/\b(?:minutes?|hours?|miles?|degrees|reps|sets|am|pm|people|meetings?|appointments?|calls?|class(?:es)?|lessons?|games?|shows?|films?|flights?|trains?|bus(?:es)?|alarms?|reminders?|interviews?|reservations?|events?)\b/.test(m[2])) return `**${cash(cents(num(m[1]) * num(m[3])))}** for ${m[1]} ${m[2]} at ${cash(num(m[3]))} each.`;
  // "My electric bill was 142 last month and 168 this month, how much did it go up".
  const THEN = "(?: (?:last|the) (?:month|week|year|time|winter|summer)(?: before)?| in [a-z]+| before| yesterday| back then)?", NOW = "(?: (?:this|now this) (?:month|week|year|time|winter|summer)| in [a-z]+| now| today)?";
  m = whole(`(?:if )?(?:my|the|our|it|a|his|her)?(?: [a-z]+){0,3}? ?(?:was|were|used to be|went(?: up| down)? from|cost|costs|is|got) ${N}${THEN},? (?:and|then|but|to|now)(?: (?:it|now|it's|is|was|cost|costs|i paid|it was|it is|went to))* ${N}${NOW},? (?:how much|what|by how much)(?: percent(?:age)?)?(?: did| has| is| was| more| does| higher| lower| the| of a)*(?: (?:it|that|difference|increase|change|raise|jump|drop|my bill|the price))*(?: (?:go|gone|went|come|going|rise|increase|drop|change|cost|is|increased|dropped|risen))*(?: (?:up|down|more|less|by))*(?: (?:is that|in percent))?`).exec(said);
  if (m) { const a = num(m[1]), b = num(m[2]); if (!a || a === b || /\b(?:degrees|pounds|weigh\w*|lbs|miles|years?old|percent(?:age)?)\b/.test(said)) return null; const by = Math.abs(b - a), money = /[$€£]|\b(?:bill|rent|price|cost|paid|insurance|groceries|gas|payment|check|premium|fee)\b/.test(said), show = value => (money ? cash(cents(value)) : neat(value)); return `**${show(by)}** ${b > a ? "more" : "less"}, ${b > a ? "up" : "down"} ${neat(by / a * 100, 1)}%.`; }
  // What a debt costs, and when it is gone.
  m = whole(`(?:how much|what)(?: interest)?(?:'s| is| will| do| would| does)*(?: i| it| the| be)*(?: pay| cost| owe| interest)*(?: in interest| interest)*(?: (?:at|with|on))? (\\d{1,2}(?:\\.\\d+)?)%(?: interest| apr)*(?: on)? (?:a |my )?${N}(?: (?:of|in|on|worth of))*(?: (?:a|my|the))*(?: (?:credit )?(?:card|debt|balance|bill))+`).exec(said);
  const n = m ? null : whole(`(?:how much|what)(?: interest)?(?:'s| is| will| do| would| does)*(?: i| it| the| be)*(?: pay| cost| owe| interest)*(?: in interest| interest)* (?:on|for|with) (?:a |my )?${N}(?: (?:of|in|on))*(?: (?:a|my|the))*(?: (?:credit )?(?:card|debt|balance|bill))+ (?:at|with) (\\d{1,2}(?:\\.\\d+)?)%(?: interest| apr)*`).exec(said);
  if (m || n) { const rate = num(m ? m[1] : n[2]), debt = num(m ? m[2] : n[1]), month = debt * rate / 1200; return debt && rate ? `About **${cash(cents(month))} a month** in interest, ${cash(cents(month * 12))} in a year, as long as you owe ${cash(debt)}. Only what you pay above that makes the debt smaller. Say what you can pay a month, and I work out when it is gone.` : null; }
  m = whole(`(?:if )?i (?:still )?owe ${N}(?: on [a-z ]{2,30}?)?,? (?:and |if |but )*(?:i )?(?:pay|can pay|am paying|put) ${N} (?:a|per|each|every) (week|month)(?: on it| towards it)?,? (?:when|how long|how many (?:months|weeks))(?: am| will| is| until| till| does| would| do)*(?: i| it)*(?: (?:be|take|done|paid|finished|have|am|take me))*(?: (?:off|done|with it|it off|to pay it off|paid off))*`).exec(said)
    ?? (m = whole(`(?:if )?i pay ${N} (?:a|per|each|every) (week|month) on (?:a |an |my )?${N}(?: debt| loan| bill)?,? (?:when|how long|how many (?:months|weeks))(?: will| is| until| till| does| would)*(?: i| it)*(?: (?:be|take|done|paid))*(?: (?:off|done|to pay it off|paid off))*`).exec(said), m && [m[0], m[3], m[1], m[2]]);
  if (m) { const debt = num(m[1]), pay = num(m[2]), many = Math.ceil(debt / pay - 1e-9); if (!pay || many > 1200) return null; const last = debt - pay * (many - 1), months = m[3] === "month" ? many : Math.round(many / 4.345); return `In **${plural(many, m[3])}**${m[3] === "month" ? many > 12 ? `, that is ${span(many)}` : "" : months > 1 ? `, about ${span(months)}` : ""}${last < pay - .004 ? `. The last payment is ${cash(cents(last))}` : ""}. That counts no interest. With interest it takes longer: say the rate, and I count it in.`; }
  return null;
}

// ---- Pizzas, coins, steps, recipes and the rest -------------------------------------------
const COIN = { penny: 1, pennie: 1, cent: 1, nickel: 5, dime: 10, quarter: 25, "half dollar": 50 }, COINS = "(\\d{1,4}|an?) (penn(?:y|ies)|nickels?|dimes?|quarters?|half dollars?)";
function others(said) {
  const PIZZA = `(\\d{1,2}|an?|the)? ?(\\d{1,2})[ -]?(?:inch|in|")(?: (?:pizzas?|pies?|ones?|cakes?))?(?: (?:for|at|is|costs?) ${N})?`;
  let m = whole(`(?:(?:which|what)(?:'s| is)(?: a| the)? (?:better(?: deal| buy| value)?|cheaper|bigger|more pizza),? )?${PIZZA},? (?:or|vs|versus|and) ${PIZZA},? ?(?:(?:which|what)(?: one)?(?:'s| is| are| has| gives)?(?: me)?(?: a| the)? (?:better(?: deal| buy| value)?|cheaper|bigger|more|more pizza))?`).exec(said);
  if (m && /\b(?:pizzas?|pies?|cakes?)\b/.test(said) && /\b(?:which|what|better|bigger|cheaper|or|vs)\b/.test(said)) {
    const one = at => { const many = /\d/.test(m[at] ?? "") ? num(m[at]) : 1, wide = num(m[at + 1]); return { many, wide, area: many * Math.PI * wide * wide / 4, price: m[at + 2] ? num(m[at + 2]) : 0, name: `${many > 1 ? `${many} ` : ""}${wide} inch${many > 1 ? " ones" : " one"}` }; }, a = one(1), b = one(4), cash = cashIn(signOf(said)); if (a.area === b.area) return null;
    const [big, small] = a.area > b.area ? [a, b] : [b, a];
    if (a.price && b.price) { const [low, high] = [a, b].sort((x, y) => x.price / x.area - y.price / y.area), cost = each => `${neat(each.price / each.area * 100, 1)} cents a square inch`; return `**The ${low.name}** is the better deal: ${cost(low)}, and the ${high.name} is ${cost(high)}. The ${big.name} ${big.many > 1 ? "have" : "has"} ${neat(big.area / small.area, 1)} times as much pizza.`; }
    return `**The ${big.name}**, with ${near(big.area / small.area, 1)}${neat(big.area / small.area, 1)} times as much: ${neat(big.area, 0)} square inches against ${neat(small.area, 0)}.`;
  }
  // Coins in a jar.
  if (new RegExp(`^(?:(?:how much|what)(?:'s| is| are| do i have (?:if|with)| money is)?|i have|if i have)? ?(?:i have )?${COINS}(?:(?:,? and |, | )${COINS})+(?:,? (?:how much|what)(?: money)?(?: is that| is it| do i have| does that make| worth)*)?$`).test(said)) {
    let all = 0; for (const [, many, coin] of said.matchAll(new RegExp(COINS, "g"))) all += (/^a/.test(many) ? 1 : num(many)) * COIN[coin.replace(/ies$/, "y").replace(/s$/, "")]; return `**$${(all / 100).toFixed(2)}**.`;
  }
  // Steps: people take 2,000 to 2,500 for a mile.
  m = whole(`(?:how (?:long|far|many miles)|what distance)(?: is| are| do| does| would)? ${D} steps?(?: in miles| be| take| in km)?|${D} steps (?:is |are |in |to )*(?:how many |how far|how long)?(?: ?(?:miles|km))?(?: is that)?`).exec(said);
  if (m) { const steps = num(m[1] ?? m[2]); if (steps < 200 || steps > 200000) return null; const low = steps / 2500, high = steps / 2000; return `About **${neat(low, 1)} to ${neat(high, 1)} miles**, or ${neat(low * 1.609, 1)} to ${neat(high * 1.609, 1)} km, longer the longer your legs are. At a brisk walk of 100 steps a minute that is ${lasting(Math.round(steps / 100))}.`; }
  m = whole(`how many steps (?:is|are|in|are in|is in|are there in|does it take to walk|to walk|do i need for)? ?(?:an? |1 |${D} )?(mile|km|kilometer)s?(?: (?:walk|is that))?`).exec(said);
  if (m) { const many = num(m[1] ?? 1) * (m[2] === "mile" ? 1 : .6214), show = value => neat(Math.round(value / 100) * 100); return `About **${show(many * 2000)} to ${show(many * 2500)} steps**. Tall people take fewer.`; }
  // Walking burns about half a calorie for each pound and mile.
  m = whole(`how many calories (?:do|did|will|would|does) (?:i|you|it|we) burn (?:by |when |if i |from )?(?:walk(?:ing)?|on a) ${D}[ -]?(mile|km|kilometer)s?(?: walk)?`).exec(said)
    ?? whole(`how many calories (?:do|does|is|are|in|would|are in|is in|burned)(?: (?:a|walking|it to walk))* ${D}[ -]?(mile|km|kilometer)s?(?: (?:walk|of walking|walking))?(?: burn| use| take)?`).exec(/\bwalk/.test(said) ? said : "");
  if (m) { const miles = num(m[1]) * (m[2] === "mile" ? 1 : .6214), of = pounds => neat(Math.round(miles * pounds * .53 / 5) * 5); return miles && miles < 60 ? `About **${of(120)} to ${of(200)} calories**: ${of(120)} if you weigh 120 pounds, ${of(160)} at 160, ${of(200)} at 200. Hills and speed add to it.` : null; }
  // "3 classes a week for 12 weeks".
  m = whole(`(?:if )?(?:i |we )?(?:have|take|do|go to|get|eat|drink|need|use|make|read)? ?${D} ([a-z]+(?: (?:of )?[a-z]+)?) (?:a|per|each|every) (day|week|month|year) (?:for|over|in) (\\d{1,3}|an?) (day|week|month|year)s?,? how (?:many|much)(?: [a-z]+){0,2}(?: is that| in all| total)?`).exec(said);
  if (m) { const days = { day: 1, week: 7, month: 365 / 12, year: 365 }, long = /^a/.test(m[4]) ? 1 : num(m[4]), times = m[3] === m[5] ? long : m[3] === "month" && m[5] === "year" ? long * 12 : m[3] === "week" && m[5] === "year" ? long * 52 : long * days[m[5]] / days[m[3]], all = num(m[1]) * times; if (/^min(?:ute)?s?$/.test(m[2]) && / how (?:many|much) (?:hours|time)/.test(said)) return `${upper(near(all / 60, 1))}**${neat(all / 60, 1)} hours**, ${neat(all, 0)} minutes.`; return `${upper(near(all, 0))}**${neat(all, 0)}** ${m[2]}.`; }
  // "If gas is 3.29 and my tank is 15 gallons how much to fill up".
  m = whole(`(?:how much (?:to|does it cost to|will it cost to|is it to) (?:fill(?: up)?|fill it up)(?: my| a| the)?(?: car| truck| tank)? ?(?:if |when |with |at )?)?(?:if )?(?:gas|fuel|it) (?:is|costs?|at) ${N}(?: a gallon)?,? (?:and )?(?:i have a|my tank (?:is|holds|takes)|the tank (?:is|holds)|(?:for )?an?|i need) ${D}[ -]?gallons?(?: tank)?(?:,? how much (?:to|does it cost to|will it cost to|is it to)? ?(?:fill(?: (?:it|my tank|the tank|my car))?(?: up)?|a full tank))?`).exec(said);
  if (m && /\bfill|full tank\b/.test(said) && num(m[1]) < 20) return `**$${cents(num(m[1]) * num(m[2])).toFixed(2)}** for ${neat(num(m[2]))} gallons at $${num(m[1]).toFixed(2)}.`;
  m = whole(`(?:what(?:'s| is) |how much is )?(\\d{1,3}(?:\\.\\d+)?)% of ${N},? (?:split|divided|shared) (?:between |among |by |into )?(\\d{1,2})(?: ways| people| of us)?`).exec(said);
  if (m && !/\btip\b/.test(said)) { const part = num(m[2]) * num(m[1]) / 100, ways = num(m[3]), money = /[$€£]/.test(said) ? cashIn(signOf(said)) : value => neat(value); return ways > 1 ? `**${money(cents(part / ways))}** each. ${m[1]}% of ${money(num(m[2]))} is ${money(cents(part))}, split ${ways} ways. If you mean a tip on a bill of ${money(num(m[2]))}, say “${m[1]}% tip on ${neat(num(m[2]))} split ${ways} ways”.` : null; }
  return null;
}

/** "The recipe serves 4, I need it for 6, it says 2 cups of rice". */
function scaled(said) {
  const AMOUNT = "((?:\\d{1,3} )?\\d{1,3}/\\d{1,3}|\\d+(?:\\.\\d+)?)( [a-z ]{2,40}?)", SERVES = "(?:if )?(?:the |my |a |this )?recipe (?:serves|is for|feeds|makes(?: enough)?(?: for)?) (\\d{1,3})(?: people)?,? ", WANT = "(?:and |but )?(?:i|we)(?:'m| am| only| just| need| want| have| are)*(?: to)?(?: make| cook| cooking| making)?(?: it| enough)?(?: for)? (\\d{1,3})(?: people| servings)?", SAYS = "(?:(?:and )?(?:it|the recipe) (?:says|needs|calls for|takes|uses|has)|how (?:much|many) (?:is|are)) ";
  let m = whole(`${SERVES}${WANT},? ${SAYS}${AMOUNT}(?:,? how much.{0,30})?`).exec(said), from, to, many, what; if (m) [, from, to, many, what] = m; else if ((m = whole(`${SERVES}${SAYS}${AMOUNT},? ${WANT}(?:,? how much.{0,30})?`).exec(said))) [, from, many, what, to] = m; else return null;
  const parts = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(many), amount = parts ? num(parts[1] ?? 0) + num(parts[2]) / num(parts[3]) : num(many), out = amount * num(to) / num(from); if (!Number.isFinite(out) || !out) return null;
  const left = out % 1, nice = [[0, ""], [.25, "1/4"], [1 / 3, "1/3"], [.5, "1/2"], [2 / 3, "2/3"], [.75, "3/4"], [1, ""]].sort((a, b) => Math.abs(a[0] - left) - Math.abs(b[0] - left))[0], close = Math.abs(nice[0] - left) < .005, full = Math.floor(out) + (nice[0] === 1 ? 1 : 0);
  const factor = { .25: "a quarter", .5: "half", .75: "three quarters" }[num(to) / num(from)], spoons = out * 16, take = factor ? `take ${factor} of everything` : `take ${neat(num(to) / num(from))} times as much of everything`;
  if (!close && out < 1 && /^ cups? /.test(`${what} `) && Math.abs(spoons * 2 - Math.round(spoons * 2)) < .01) return `**${neat(spoons)} tablespoon${spoons > 1 ? "s" : ""}${what.replace(/^ cups?/, "")}**. For ${to} instead of ${from} ${take}.`;
  return `${Math.abs(nice[0] - left) < .07 && !close ? "About " : ""}**${Math.abs(nice[0] - left) < .07 ? [full || "", nice[1]].filter(Boolean).join(" ") || neat(out) : neat(out)}${what}**. For ${to} instead of ${from} ${take}.`;
}

// ---- The same sum by the name the app knows ------------------------------------------------
const CUPS = "((?:\\d{1,3} )?\\d{1,3}/\\d{1,3}|\\d+(?:\\.\\d+)?)( (?:cups?|tablespoons?|teaspoons?|tbsp|tsp|pounds?|ounces?|oz))?(?: (?:of )?[a-z ]{2,30}?)?", UNIT = "(ounces?|oz|fl oz|fluid ounces?|cups?|pints?|quarts?|gallons?|grams?|ml|milliliters?|liters?)";
const SAME = [
  [`(?:if )?i (?:still )?owe ${N}(?: on [a-z ]{2,30}?)? (?:at|with) (\\d{1,2}(?:\\.\\d+)?)%(?: interest| apr)?,? (?:and |if |but )*(?:i )?(?:pay|can pay|am paying|put) ${N} (?:a|per|each|every) month,? (?:when|how long).*|${N} at (\\d{1,2}(?:\\.\\d+)?)% (?:and )?(?:i )?pay(?:ing)? ${N} (?:a|per) month(?:,? (?:when|how long).*)?`, (all, a, b, c, d, e, f) => `how long to pay off ${a ?? d} at ${b ?? e}% paying ${c ?? f} a month`],
  [`(double|halve|triple) (?:a|the|my|this) recipe (?:that|which) (?:needs|calls for|has|takes|uses|says) ${CUPS}`, (all, way, many, unit = "") => `${way === "halve" ? "half of" : way} ${many}${unit}`],
  [`(?:the |my |a |this )?recipe (?:calls for|needs|says|has|takes|uses) ${CUPS},? (?:and|but|if) (?:i(?:'m| am| want to| need to| have to)?|we want to|i'd like to)(?: make)? (double|doubling|halve|halving|half|triple|tripling)(?: it| the recipe)?(?:,? how much.{0,30})?`, (all, many, unit = "", way) => `${/^h/.test(way) ? "half of" : /^d/.test(way) ? "double" : "triple"} ${many}${unit}`],
  [`(?:how many )?(?:eggs|cookies|donuts|doughnuts|rolls|roses|bagels)? ?(?:is|are|in) ${D} dozen(?: eggs| cookies| donuts| roses| bagels)?|${D} dozen(?: [a-z]+)? (?:is|are|makes?|equals?) how many(?: [a-z]+)?|how many(?: [a-z]+)? (?:is|are|in) ${D} dozen(?: [a-z]+)?`, (all, a, b, c) => `${a ?? b ?? c} * 12`],
  [`(?:an? |the )?${D}[ -]?(ml|milliliter|millilitre|liter|litre|l|gallon|quart|pint)s?(?: (?:bottle|jug|can|carton|container|jar|of [a-z]+))? (?:is|has|holds|in) (?:how many )?${UNIT}`, (all, many, from, to) => `how many ${/^(?:ounces?|oz)$/.test(to) ? "fluid ounces" : to} in ${many} ${/^l$/.test(from) ? "liters" : from === "ml" ? "ml" : `${from}s`}`],
  [`how many ${UNIT} (?:are |is )?(?:in|does) (?:an? |the )?${D}[ -]?(ml|milliliter|liter|litre|gallon|quart|pint) (?:bottle|jug|can|carton|container|jar)(?: hold)?`, (all, to, many, from) => `how many ${/^(?:ounces?|oz)$/.test(to) ? "fluid ounces" : to} in ${many} ${from === "ml" ? "ml" : `${from}s`}`],
  [`(?:if )?(?:it|it's|today|outside|the oven|the temperature)?(?:'s| is)? ?(-?\\d{1,3}(?:\\.\\d+)?)(?: degrees?)?( fahrenheit| celsius| f| c)?(?: outside| today| out)*,? (?:what(?:'s| is)|how much is) (?:that|it) (?:in )?(celsius|fahrenheit|centigrade|c|f)`, (all, many, from, to) => { const into = /^c/.test(to) ? "celsius" : "fahrenheit"; return `${many} ${into === "celsius" ? "fahrenheit" : "celsius"} to ${into}`; }],
  [`how many minutes (?:is|are|in|are in|are there in) ${D} hours?`, "$1 hours to minutes"], [`how many (ounces|oz) (?:is|are|in|are in|are there in) ${D} (?:pounds?|lbs?)(?: of [a-z]+)?`, "$2 pounds to ounces"],
  ...SMALL_SAME, ...WAYS_SAME,
].map(([words, name]) => [whole(words), name]);

/** @returns {{ answer: string } | { ask: string } | null} what is asked worked out, or the same sum by the name the app knows */
export function dailySum(text) {
  const raw = String(text ?? "").trim(); if (!raw || /[\n\r]/.test(raw)) return null; const said = tidySum(raw); if (!/\d|\bnoon|\bmidnight|\bmile\b|\b(?:half|third|quarter) (?:of )?an? (?:cup|t[a-z]+spoon|tsp|tbsp|pint|foot|yard)|\bcount (?:down|by|to)|\bin a dollar|^how (?:many|big)|\bpi\b|^what(?:'s| is) an acre|\bof an? (?:third|quarter|half)/.test(said)) return null;
  const answer = smallSum(said) ?? sleeping(said) ?? ending(said) ?? others(said) ?? scaled(said) ?? prices(said) ?? waysSum(said); if (answer) return { answer };
  for (const [words, name] of SAME) if (words.test(said)) { const ask = said.replace(words, name); return ask === said ? null : { ask }; }
  return null;
}

// ---- The next sentence ------------------------------------------------------------------------
const MORE = /^(?:(?:and|ok|okay|so|what|how) )*(?:(?:about|if|for|with|it's|it is|we are|there are|make it|only) )*/;
/** "How many pizzas should I order", and then "it's for 15 people". */
function withGuests(said, ask) {
  const guests = /^(?:there (?:will be|are) |we (?:are|will be|have) |about |around )*(\d{1,3} (?:people|adults|guests|grown-ups|friends|kids|children)(?:,? and \d{1,3} (?:kids|children|adults))?)$/.exec(said.replace(MORE, ""));
  return guests && !/\d/.test(ask) ? `${ask.replace(/ for (?:the|a|my|our) .*$/, "")} for ${guests[1]}` : "";
}
/** The last question with another figure in it: "and 10", "what about 25 people", "what if I pay 200", "at 24%", "and if I wake up at 7". */
function again(said, ask, led) {
  const put = (pattern, words) => { const hits = [...ask.matchAll(pattern)], hit = hits.at(-1); return hit ? `${ask.slice(0, hit.index)}${words}${ask.slice(hit.index + hit[0].length)}` : null; }, rest = said.replace(MORE, ""), lead = led || rest !== said; let m;
  const debt = whole(`(?:if )?i (?:still )?owe ${N}.*? (?:pay|can pay|put|paying) ${N} (?:a|per|each|every) month.*`).exec(ask);
  if (debt && (m = /^(\d{1,2}(?:\.\d+)?)%(?: interest| apr)?$/.exec(rest.replace(/^at (?:an? )?/, "").replace(/^(?:the )?(?:rate|interest)(?: rate)? (?:is|of) /, "")))) return `3000 at ${m[1]}% paying 1 a month`.replace("3000", debt[1]).replace("paying 1 ", `paying ${debt[2]} `);
  if ((m = whole(`(?:i )?(?:can )?pay ${N}(?: a month| a week)?(?: instead)?`).exec(rest)) && / pay|^if i pay/.test(ask)) return put(new RegExp(`(?<=pay(?:ing)? )${N}`, "g"), m[1]);
  if (!lead) return null;
  if ((m = /^(\d{1,3}) (people|persons|adults|guests|grown-ups|friends|kids|children)(?: instead)?$/.exec(rest))) return put(/\b\d{1,3} (?:people|persons|adults|guests|grown-ups|friends|kids|children)\b/g, `${m[1]} ${m[2]}`);
  if ((m = /^(\d{1,5}(?:\.\d+)?) ([a-z]{3,}?)s?(?: instead)?$/.exec(rest)) && !(/^(?:hour|minute)$/.test(m[2])) && !new RegExp(`\\d ${m[2]}s? (?:cost|is|are|for) `).test(ask)) { const same = new RegExp(`(?<![\\d.])\\d{1,5}(?:\\.\\d+)? ${m[2]}s?\\b`, "g"), put_ = put(same, `${m[1]} ${m[2]}s`); if (put_ && dailySum(put_)) return put_; }
  const tail = / (?:how (?:much|many|long)|when|what time)\b.*$/.exec(ask)?.[0]; if (tail && rest.length > 12 && dailySum(`${rest}${tail}`)) return `${rest}${tail}`;
  if ((m = whole(`(?:i )?(?:(${BED})|(?:${RISE})|leave|it starts|(?:(?:have|need|want) to )?(?:be|get|arrive)(?: there| home| in)?)? ?${AT}(?: instead)?`).exec(rest)) && /\b(?:bed|asleep|wake|get up|leave|starts?|begins?|alarm)\b/.test(ask)) { if (/^\d{1,2}$/.test(m[2]) && !/\b(?:bed|asleep|wake|up|leave|starts?|at)\b/.test(said)) return null; const times = [...ask.matchAll(/\b(?:at|by) (?:noon|midnight|\d{1,2}(?::\d{2})?(?: ?[ap]\.?m\b)?)/g)], hit = m[1] ? times.find(each => new RegExp(`(?:${BED}) $`).test(ask.slice(0, each.index))) ?? times[0] : times.at(-1); return hit ? `${ask.slice(0, hit.index)}at ${m[2]}${ask.slice(hit.index + hit[0].length)}` : null; }
  m = whole(`[$€£]?(\\d{1,4}(?:\\.\\d+)?)(?: ([a-z]+))?(?: instead)?`).exec(rest); return m && (!m[2] || ask.includes(m[2].replace(/s$/, ""))) && /\b(?:how (?:much|many)|what)\b.* \d/.test(ask) ? put(/(?<![\d.])\d+(?:\.\d+)?(?=[^\d]*$)/g, m[1]) : null;
}
/** @param asks the owner's messages before this one, oldest first. @param others another reader for a question, such as the food for a party */
export function dailyNext(text, asks = [], others = () => null) {
  const said = tidySum(text), last = tidySum(asks.at(-1) ?? ""); if (!said || said.length > 60 || !/\d|noon|midnight|dimes|nickels|quarters|pennies|third|half|after that|next one|january|february|march|april|may|june|july|august|september|october|november|december/.test(said) || !last) return null;
  // "How many pizzas should I order", and then "it's for 15 people".
  const joined = withGuests(said, last), told = joined && others(joined); if (told) return { answer: told };
  const known = ask => dailySum(ask) ?? (others(ask) ? { answer: others(ask) } : null), LED = /^\s*(?:and|what about|how about|what if|ok|okay|so)\b/i;
  const small = smallNext(said, asks.slice(-6).map(tidySum), ask => !!smallSum(ask) || /^how many [a-z]+ (?:are |is )?(?:there )?in (?:january|february|march|april|may|june|july|august|september|october|november|december)$/.test(ask), LED.test(text)); if (small) return dailySum(small) ?? { ask: small };
  // The question as it stands after the sentences before this one: "I owe 2400 and pay 150 a month", "at 24%", and now "what if I pay 200".
  let open = ""; for (const each of asks.slice(-6)) { const words = tidySum(each); if (/^(?:thanks?|thank you|ok|okay|great|wow|cool|nice|hm+|got it|perfect|good)?(?: thanks| good| so much)?$/.test(words)) continue; const next = known(words) ? words : open && (withGuests(words, open) || again(words, open, LED.test(each))); open = next && known(next) ? next : ""; }
  const ask = open && again(said, open, LED.test(text)); return ask && ask !== open ? known(ask) : null;
}
