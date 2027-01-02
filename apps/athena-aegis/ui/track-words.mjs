/**
 * TRACK-1: what somebody says to have something kept ("I spent 12 dollars on
 * lunch") or to ask about it later ("how much did I spend this week"), read by
 * fixed rules. Pure logic: no DOM, no model, and `now` is always given.
 *
 * Whole sentences only. "I spent 40 on a game that doesn't work" is somebody
 * talking to her, and stays a conversation.
 */
import { kept, RegExp } from "./kept-pattern.mjs";
import { properName } from "./proper.mjs";
import { datesSpelled } from "./reminder-times.mjs";

const flat = text => String(text ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();

// ---- numbers ----
const ONES = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const longest = words => [...words].sort((a, b) => b.length - a.length).join("|");
const SMALL = `(?:(?:${TENS.join("|")})(?:[ -](?:${longest(ONES.slice(0, 9))}))?|${longest(ONES)})`;
const SPOKEN = `(?:(?:an?|${longest(ONES.slice(0, 9))}) hundred(?:(?: and)? ${SMALL})?|${SMALL})`;
export const NUMBER = `(?:\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?|\\.\\d{1,2}|${SPOKEN}\\b)`;
/** CUE-FIRST-1: no number, and so no sum of money, does without one of these. */
export const COUNTS = new RegExp(`\\d|${[...ONES, ...TENS].join("|")}|hundred`, "i");
export function numberOf(said) {
  const word = String(said ?? "").toLowerCase().trim(); if (/^[\d.]/.test(word)) return Number(word.replaceAll(",", ""));
  const [, hundreds, rest] = /^(?:(\w+) hundred(?: and)?)?\s*(.*)$/.exec(word), one = w => /^an?$/.test(w) ? 1 : ONES.indexOf(w) + 1;
  const small = rest.split(/[ -]/).filter(Boolean).reduce((sum, w) => sum + (TENS.includes(w) ? (TENS.indexOf(w) + 2) * 10 : one(w)), 0);
  return (hundreds ? one(hundreds) * 100 : 0) + small;
}

// ---- days that are over ----
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"], MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const monthOf = word => MONTHS.findIndex(name => name.startsWith(word.toLowerCase().slice(0, 3)));
export const dayStart = (when, add = 0) => { const d = new Date(when); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + add); return d; };
const at = (day, hour) => { const d = new Date(day); d.setHours(hour, 0, 0, 0); return d.getTime(); };
const WHEN = `(?:(?:earlier |already )?today|tonight|(?:earlier )?this (?:morning|afternoon|evening)|just now|yesterday(?: (?:morning|afternoon|evening|night))?|last night|the day before yesterday|(?:on |last |this past )(?:${WEEKDAYS.join("|")})|(?:\\d{1,3}|an?|${ONES.join("|")}) days? ago|on (?:the )?(?:${MONTH} \\d{1,2}|\\d{1,2}(?:st|nd|rd|th)? (?:of )?${MONTH})(?:st|nd|rd|th)?)`;
// A stretch of time says what it came to, not what happened on one day.
const STRETCH = `(?:(?:this|last) (?:week|weekend|month|year)|(?:in|over|during|for) the (?:last|past) [\\w ]{3,20}|(?:\\d{1,3}|an?|${ONES.join("|")}) (?:weeks?|months?|years?) ago|(?:a|per|every|each) (?:day|week|month|year)|(?:in|since) ${MONTH}|so far|in total)`;

/** The moment "yesterday" or "on December 3" stands for, never one still to come. */
export function pastDay(said, now) {
  const text = said.toLowerCase().replace(/^(?:earlier|already) /, ""), today = dayStart(now);
  if (/^(?:today|just now)$/.test(text)) return now.getTime();
  if (/^(?:tonight|this (?:morning|afternoon|evening))$/.test(text)) { const hour = { morning: 9, afternoon: 14 }[text.split(" ")[1]] ?? 19; return Math.min(now.getTime(), at(today, hour)); }
  if (text === "last night") return at(dayStart(now, -1), 21);
  if (/^yesterday/.test(text)) return at(dayStart(now, -1), { morning: 9, afternoon: 14, evening: 19, night: 21 }[text.split(" ")[1]] ?? 12);
  if (/before yesterday$/.test(text)) return at(dayStart(now, -2), 12);
  const ago = /^(\w+) days? ago$/.exec(text); if (ago) return at(dayStart(now, -(/^an?$/.test(ago[1]) ? 1 : numberOf(ago[1]))), 12);
  const weekday = WEEKDAYS.findIndex(name => text.endsWith(name));
  if (weekday >= 0) { const back = (today.getDay() - weekday + 7) % 7 || (/^on /.test(text) ? 0 : 7); return back ? at(dayStart(now, -back), 12) : now.getTime(); }
  const month = kept(MONTH).exec(text)?.[0], day = Number(/\d{1,2}/.exec(text)?.[0]); if (!month || !day) return null;
  for (const year of [now.getFullYear(), now.getFullYear() - 1]) { const d = new Date(year, monthOf(month), day, 12); if (d.getDate() !== day) return null; if (dayStart(d) <= now) return Math.min(d.getTime(), now.getTime()); }
  return null;
}
/** BY-HAND-1: "gas 40 on 12/28" and "12,99" as the rules here read them. */
export function plainFigures(text) {
  const spelled = datesSpelled(text); let said = String(text ?? "");
  if (spelled !== said) said = spelled.replace(/(?:\bon )?\b(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2})(?:, 20\d\d)?/, "on $1 $2");
  return said.replace(/(?<![\d.,])(\d{1,5}),(\d{1,2})(?![\d,]|\.\d)/g, "$1.$2");
}
/** "11pm to 6:30am", "7h 30m" and "7:30" as hours. */
export function slept(said) {
  const long = /^(?:slept |sleep )?(\d{1,2}) ?(?:h|hrs?|hours?)(?: and)? ?(\d{1,2}) ?(?:m|mins?|minutes?)?$/i.exec(said) ?? /^(?:slept |sleep )?(\d{1,2}):([0-5]\d)$/.exec(said); if (long) return Number(long[1]) + Number(long[2]) / 60;
  const night = /^(?:slept |sleep )?(?:from )?(\d{1,2})(?::([0-5]\d))? ?([ap])\.?m?\.? ?(?:to|till?|until|-|–) ?(\d{1,2})(?::([0-5]\d))? ?([ap])\.?m?\.?$/i.exec(said); if (!night) return 0;
  const at = (hour, minute, half) => Number(hour) % 12 + Number(minute ?? 0) / 60 + (/p/i.test(half) ? 12 : 0), long24 = (at(night[4], night[5], night[6]) - at(night[1], night[2], night[3]) + 24) % 24; return long24 <= 16 ? long24 : 0;
}
/** "Log my sleep from 11pm to 6:30am" and "7h 30m of sleep" with the hours counted. */
const nightHours = said => said.replace(/(?:from )?\b\d{1,2}(?::[0-5]\d)? ?[ap]\.?m\.? ?(?:to|till?|until|-|–) ?\d{1,2}(?::[0-5]\d)? ?[ap]\.?m\b|\b\d{1,2} ?h(?:rs?|ours?)?(?: and)? ?\d{1,2} ?m(?:ins?|inutes?)?\b|(?<=sleep (?:was |is |for )?)\d{1,2}:[0-5]\d(?= hours?$|$)/i, all => { const hours = slept(all); return hours ? `${Math.round(hours * 100) / 100} hours` : all; });
/** Takes the day out of a sentence, from its end or its beginning. */
export function withoutDay(text, now) {
  for (const pattern of [kept(`,? (${WHEN})$`, "i"), kept(`^(${WHEN}),? `, "i")]) {
    const hit = pattern.exec(text); if (!hit) continue;
    return { rest: text.replace(hit[0], "").trim(), at: pastDay(hit[1], now), day: hit[1].toLowerCase() };
  }
  const long = kept(`,? ${STRETCH}$`, "i").exec(text) ?? kept(`^${STRETCH},? `, "i").exec(text);
  return long ? { rest: text.replace(long[0], "").trim(), at: null, day: "", stretch: true } : { rest: text, at: now.getTime(), day: "" };
}

// ---- a stretch of time to look back on ----
const COUNT = `\\d{1,3}|couple(?: of)?|few|${ONES.join("|")}`;
const PERIOD = `(?:today|yesterday|last night|(?:this|last) (?:week|weekend|month|year)|(?:(?:in|over|during|for|from) )?(?:the |my )?(?:last|past) (?:(?:${COUNT}) )?(?:days?|weeks?|months?|years?)|(?:on |last )(?:${WEEKDAYS.join("|")})|(?:in |since )${MONTH}|on ${MONTH} \\d{1,2}(?:st|nd|rd|th)?|(?:of )?all time|ever|so far|in total|altogether|(?:up )?(?:to|until) now)`;
export { PERIOD };
export const weekStart = now => dayStart(now, -((now.getDay() + 6) % 7));
/** {from, to, words} for "this week". The week begins on Monday, and she says so. */
export function periodOf(said, now) {
  const text = said.toLowerCase().replace(/^(?:in|over|during|for|from) (?=the |my )/, "").replace(/^(?:the|my) /, ""), end = dayStart(now, 1).getTime(), day = (from, words, days = 1) => ({ from: from.getTime(), to: dayStart(from, days).getTime(), words });
  const y = now.getFullYear(), m = now.getMonth();
  switch (text) {
    case "today": return { from: dayStart(now).getTime(), to: end, words: "today" };
    case "yesterday": return day(dayStart(now, -1), "yesterday");
    case "last night": return day(dayStart(now, -1), "yesterday");
    case "this week": return { from: weekStart(now).getTime(), to: end, words: now.getDay() === 1 ? "this week, which began today" : "this week, since Monday" };
    case "last week": return day(dayStart(weekStart(now), -7), "last week, Monday to Sunday", 7);
    case "this weekend": case "last weekend": { const saturday = dayStart(weekStart(now), text === "this weekend" && [6, 0].includes(now.getDay()) ? 5 : -2); return day(saturday, text, 2); }
    case "this month": return { from: new Date(y, m, 1).getTime(), to: end, words: "this month" };
    case "last month": return { from: new Date(y, m - 1, 1).getTime(), to: new Date(y, m, 1).getTime(), words: `in ${capital(MONTHS[(m + 11) % 12])}` };
    case "this year": return { from: new Date(y, 0, 1).getTime(), to: end, words: "this year" };
    case "last year": return { from: new Date(y - 1, 0, 1).getTime(), to: new Date(y, 0, 1).getTime(), words: `in ${y - 1}` };
  }
  const span = kept(`^(?:last|past) (?:(${COUNT}) )?(day|week|month|year)s?$`).exec(text);
  if (span) {
    const many = !span[1] ? 1 : /^couple/.test(span[1]) ? 2 : span[1] === "few" ? 3 : numberOf(span[1]), from = dayStart(now);
    if (span[2] === "day") from.setDate(from.getDate() - many + 1); else if (span[2] === "week") from.setDate(from.getDate() - 7 * many + 1); else if (span[2] === "month") from.setMonth(from.getMonth() - many); else from.setFullYear(from.getFullYear() - many);
    return { from: from.getTime(), to: end, words: `in the last ${many === 1 ? "" : `${many} `}${span[2]}${many === 1 ? "" : "s"}` };
  }
  const weekday = WEEKDAYS.find(name => text.endsWith(name)); if (weekday) return day(dayStart(pastDay(text, now)), `on ${capital(weekday)}`);
  const date = kept(`^on ${MONTH} \\d`).test(text) && pastDay(text.replace(/(?:st|nd|rd|th)$/, ""), now); if (date) return day(dayStart(date), `on ${dateWords(date)}`);
  const month = kept(`^(in|since) (${MONTH})$`).exec(text);
  if (month) { const which = monthOf(month[2]), year = which > m ? y - 1 : y; return { from: new Date(year, which, 1).getTime(), to: month[1] === "since" ? end : Math.min(end, new Date(year, which + 1, 1).getTime()), words: `${month[1]} ${capital(MONTHS[which])}` }; }
  return null;
}
export const capital = text => text.charAt(0).toUpperCase() + text.slice(1);
export const dateWords = when => { const d = new Date(when); return `${capital(MONTHS[d.getMonth()])} ${d.getDate()}`; };
export function withoutPeriod(text, now) {
  const hit = kept(`,? (${PERIOD})$`, "i").exec(text) ?? kept(`^(${PERIOD}),? `, "i").exec(text);
  if (!hit) return { rest: text, period: null };
  return { rest: text.replace(hit[0], "").trim(), period: periodOf(hit[1], now), said: true };
}

// ---- what is kept ----
const PER = Object.freeze({ glass: 240, cup: 240, bottle: 500, oz: 29.5735, ml: 1, liter: 1000 });
export const toMl = item => item.value * (PER[item.unit] ?? 0);
const waterUnit = word => /^glass/i.test(word) ? "glass" : /^cup/i.test(word) ? "cup" : /^bottle/i.test(word) ? "bottle" : /^(?:oz|ounce|fl)/i.test(word) ? "oz" : /^m/i.test(word) ? "ml" : "liter";
const LEAD = /^(?:(?:hey|hi|ok|okay|athena|please|also|so|well|oh|can you|could you|would you|will you|i want you to|i(?:'d| would) like (?:you )?to|i want to|i need to|let's|just|and|then)[,:]? )+/i;
export const LOG = "(?:log|record|track|note|note down|write down|put down|jot down|enter|add|save)";
const SIGNS = { "$": "$", "€": "€", "£": "£" }, NAMED = { dollar: "$", buck: "$", usd: "$", euro: "€", eur: "€", pound: "£", quid: "£", gbp: "£" };
const COIN = "(?:dollars?|bucks?|usd|euros?|eur|pounds?|quid|gbp)";
export const PAID = `(?:[$€£] ?${NUMBER}|${NUMBER}[ -]?(?:${COIN}\\b(?:(?: and)? ${NUMBER} cents)?|[€£$])|${NUMBER})`;
/** {value, unit} of "$12.50", "12 dollars and 50 cents" or "12"; unit is "" when nobody named one. */
export function moneyOf(said) {
  const text = said.trim(), sign = /[$€£]/.exec(text)?.[0], coin = kept(COIN, "i").exec(text)?.[0].toLowerCase(), cents = kept(`(${NUMBER}) cents`, "i").exec(text)?.[1];
  const value = numberOf(kept(NUMBER, "i").exec(text)?.[0]) + (cents ? numberOf(cents) / 100 : 0);
  return value > 0 && value < 1e8 ? { value: Math.round(value * 100) / 100, unit: sign ? SIGNS[sign] : coin ? NAMED[coin.replace(/s$/, "")] ?? "$" : "" } : null;
}
// Somebody is telling a story or asking something.
const TALK = /[?;]|\b(?:tomorrow|next|if|because|cause|that|which|who|whom|but|is|isn't|was|wasn't|were|are|am|how|what|why|when|should|would|could|can|can't|it|its|it's|instead|than|too much|and (?:i|now|we|he|she|they|then|my|got|still|want))\b|n't\b/i;
export const tidyWhat = text => flat(text).replace(/^(?:my|our|some|a|an|the) /i, "").replace(/[.!,]+$/, "");
export const fits = what => what.length > 0 && what.length <= 80 && /\p{L}/u.test(what) && !TALK.test(what);

// "At walmart" is a shop with a name, and "at the store" and "at lunch" are not.
const NO_NAME = /^(?:the|my|our|a|an|some) |\b(?:stores?|shops?|market|restaurant|lunch|dinner|breakfast|brunch|work|school|home|pharmacy|mall|gym|bar|cafe|caf\u00e9|zoo|station|movies?|doctor|dentist|vet|bank|airport|hotel|hospital|church|park|pump|counter|door|once|least|most|all)\b/i;
const shopName = (what, [, , how, said]) => /^at$/i.test(how) && !NO_NAME.test(said) ? properName(what) : what;
function money(text) {
  if (!COUNTS.test(text)) return null;
  const own = "(?:(?:i|we)(?:'ve| have)? )?(?:just |also |only )*", one = (paid, what = "") => { const got = moneyOf(paid); return got && { kind: "money", ...got, text: what }; };
  let hit = kept(`^${own}(?:spent|paid) (${PAID}) (on|for|at|to) (.+)$`, "i").exec(text);
  if (hit) {
    // "12 on lunch and 5 on coffee"
    const rows = [], parts = `${hit[1]} ${hit[2]} ${hit[3]}`.split(kept(`,? (?:and|plus) (?=${PAID} (?:on|for|at|to) )`, "i"));
    for (const part of parts) {
      const each = kept(`^(${PAID}) (on|for|at|to) (.+)$`, "i").exec(part), what = each && shopName(tidyWhat(each[3]), each), row = each && fits(what) && one(each[1], what); if (!row) return null;
      // "I spent 2019 on the road", "I paid 5 to 10" and "I paid 5 at the door" are no prices for sure. "I spent 40 at Walmart" is one.
      if (!row.unit && (/^to$/i.test(each[2]) || /^at$/i.test(each[2]) && !/\.\d\d$/.test(each[1]) && !(/ spent /i.test(` ${text}`) && row.value >= 10 && !/^\d/.test(what)) || row.value >= 1900 && row.value < 2100)) return null;
      rows.push(row);
    }
    return rows;
  }
  hit = kept(`^${own}(?:spent|paid) (${PAID})$`, "i").exec(text); if (hit) { const row = one(hit[1]); return row?.unit ? [row] : null; }
  hit = kept(`^(?:i|we)(?:'ve| have)? (?:just |also )*(?:bought|got|paid(?: for)?) (.+?),? for (${PAID})$`, "i").exec(text) ?? kept(`^(?:(?:i|we)(?:'ve| have)? )?(?:just |also )*paid (?:for )?(.+?)[,:]? (${PAID})$`, "i").exec(text) ?? kept(`^(.+?) cost (?:me|us) (${PAID})$`, "i").exec(text);
  if (hit) { const what = tidyWhat(hit[1]), row = fits(what) && one(hit[2], what); return row?.unit ? [row] : null; }
  const named = "(?:(?:an? |my )?(?:expense|purchase|payment|spending)s?(?: of|:)? )";
  hit = kept(`^${LOG} (?:an? )?${named}?(?:of |that i (?:spent|paid) )?(${PAID})(?: (?:expense|purchase|payment|spent))? (?:on|for|at) (.+)$`, "i").exec(text);
  if (hit) { const what = tidyWhat(hit[2]), row = fits(what) && one(hit[1], what); return row && (row.unit || kept(`^${LOG} (?:an? )?${named}|^(?:log|record|track)`, "i").test(text)) ? [row] : null; }
  hit = kept(`^${LOG} (${named})?(.+?)(?: for|:|,)? (${PAID})$`, "i").exec(text);
  if (hit) { const what = tidyWhat(hit[2]), row = fits(what) && !/\b(?:weight|water|sleep|pressure|sugar|glucose|steps?|miles?|run|walk|list|timer|calendar)\b/i.test(what) && one(hit[3], what); return row?.unit ? [row] : null; }
  return null;
}
function water(text) {
  if (kept(`^${LOG} (?:my |some )?water$`, "i").test(text)) return [{ kind: "water", value: 1, unit: "glass", text: "" }];
  const hit = /water$/i.test(text) && kept(`^(?:${LOG}|(?:(?:i|we)(?:'ve| have)? )?(?:just |also )*(?:drank|had|drunk|finished))(?: that i (?:drank|had))? (another|(?:an?|one) and a half|half an?|an?|${NUMBER})(?: (?:more|big|small|full|large))* ?(glass(?:es)?|cups?|bottles?|ounces?|oz|fl oz|milliliters?|millilitres?|ml|liters?|litres?|l)(?: of)? water$`, "i").exec(text);
  if (!hit) return null;
  const value = /half/i.test(hit[1]) ? /and/i.test(hit[1]) ? 1.5 : .5 : /^(?:another|an?)$/i.test(hit[1]) ? 1 : numberOf(hit[1]), row = { kind: "water", value, unit: waterUnit(hit[2]), text: "" };
  return value > 0 && toMl(row) <= 10_000 ? [row] : null;
}
const IS = "(?: (?:as|at|of|is|was|to|today|now|=)|:)*", LB = "pounds?|lbs?|kilograms?|kilos?|kgs?";
export { LB };
export const isWeight = (value, unit) => unit === "kg" ? value >= 2 && value <= 650 : value >= 4 && value <= 1400;
function weight(text, day) {
  if (!COUNTS.test(text)) return null;
  const hit = kept(`^${LOG} (?:that )?(?:my |our )?(?:weight|i weigh(?:ed)?)${IS},? (${NUMBER}) ?(${LB})?$`, "i").exec(text) ?? kept(`^(?:log|record) (${NUMBER}) ?(${LB})$`, "i").exec(text)
    ?? kept(`^(?:i )?(?:just )?weighed (?:in )?(?:at )?(?:myself(?: at)?,? )?(${NUMBER}) ?(${LB})?$`, "i").exec(text) ?? (day && kept(`^(?:i weigh|my weight (?:is|was)) (${NUMBER}) ?(${LB})?$`, "i").exec(text));
  if (!hit) return null; const value = numberOf(hit[1]), unit = !hit[2] ? "" : /^k/i.test(hit[2]) ? "kg" : "lb";
  return isWeight(value, unit) ? [{ kind: "weight", value, unit, text: "" }] : null;
}
function pressure(text) {
  const hit = kept(`^${LOG} (?:my )?(?:(?:blood pressure|bp|pressure)(?: reading)?${IS} )?(\\d{2,3}) ?(?:over|/|-| ) ?(\\d{2,3})(?:,? (?:and |with )?(?:a )?(?:pulse|heart rate)(?: of| was| is)? (\\d{2,3}))?$`, "i").exec(text); if (!hit) return null;
  const [value, low, pulse] = hit.slice(1).map(n => n && Number(n)); if (!(value >= 50 && value <= 300 && low >= 25 && low < value)) return null;
  // "Log 50 30" could be anything.
  if (!/pressure|\bbp\b|over|\//i.test(text)) return null;
  return [{ kind: "pressure", value, low, ...(pulse >= 25 && pulse <= 250 && { pulse }), unit: "", text: "" }];
}
function sugar(text) {
  if (!COUNTS.test(text)) return null;
  const hit = kept(`^${LOG} (?:my )?(?:blood (?:sugar|glucose)|glucose|sugar level)(?: level| reading)?${IS} (${NUMBER}) ?(mg/?dl|mmol(?:/l)?)?$`, "i").exec(text); if (!hit) return null;
  const value = numberOf(hit[1]), unit = hit[2] ? /^mg/i.test(hit[2]) ? "mg/dL" : "mmol/L" : value < 34 ? "mmol/L" : "mg/dL"; return value >= 1 && value <= 1500 ? [{ kind: "sugar", value, unit, text: "" }] : null;
}
const MEDS = "(?:(?:morning|evening|night|daily|blood pressure|heart|allergy) )?(?:pills?|meds|medicines?|medications?|vitamins?|tablets?|antibiotics?|insulin|inhaler|iron|melatonin|supplements?|drops)";
function medicine(text) { const hit = kept(`^(?:${LOG} (?:that )?)?i(?:'ve| have)?(?: just| already| now)* (?:took|taken|had) my (${MEDS})$`, "i").exec(text); return hit ? [{ kind: "medicine", value: 1, unit: "", text: hit[1].toLowerCase() }] : null; }
function sleep(text) {
  if (!/sle(?:ep|pt)/i.test(text)) return null;
  const span = `(${NUMBER}|half an?)(?: (and a half))? ?(?:hours?|hrs?|h)(?: (?:and )?(${NUMBER}) ?(?:minutes?|mins?))?`;
  const hit = kept(`^${LOG} (?:(?:my )?sleep${IS} |that i slept (?:for )?)?${span}( of sleep| sleep)?$`, "i").exec(text); if (!hit) return null;
  const value = (/half/i.test(hit[1]) ? .5 : numberOf(hit[1])) + (hit[2] ? .5 : 0) + (hit[3] ? numberOf(hit[3]) / 60 : 0); return value > 0 && value <= 24 ? [{ kind: "sleep", value: Math.round(value * 100) / 100, unit: "h", text: "" }] : null;
}
const MOVES = { run: "run|ran|running|jog|jogged|jogging", walk: "walk|walked|walking", "bike ride": "bike(?: ride)?|biked|biking|cycled|cycling|bike riding", swim: "swim|swam|swimming", hike: "hike|hiked|hiking", yoga: "yoga", workout: "exercise|exercised|exercising|work(?:ing)? ?out|worked out|training|trained|gym|lifting|weights" };
const MOVE = Object.values(MOVES).join("|"), FAR = "minutes?|mins?|hours?|hrs?|miles?|mi|kilometers?|kilometres?|km|k";
export { FAR, MOVE as EXERCISE };
export const moveOf = word => Object.keys(MOVES).find(name => kept(`^(?:${MOVES[name]})$`, "i").test(word));
// TRACK-REPS-1: "I did 30 pushups today". What is counted and not timed.
const COUNTED = { "push-ups": "push[- ]?ups?|press[- ]?ups?", "sit-ups": "sit[- ]?ups?", "pull-ups": "pull[- ]?ups?|chin[- ]?ups?", squats: "squats?", crunches: "crunch(?:es)?", lunges: "lunges?", burpees: "burpees?", "jumping jacks": "jumping jacks?|star jumps?", "bicep curls": "(?:bicep |arm )?curls?" };
const REPS = Object.values(COUNTED).join("|");
export { REPS, COUNTED };
export const countedOf = word => Object.keys(COUNTED).find(name => kept(`^(?:${COUNTED[name]})$`, "i").test(word));
const farUnit = word => /^(?:min|hour|hr)/i.test(word) ? "min" : /^mi/i.test(word) ? "mi" : "km";
function exercise(text, day) {
  if (!kept(`^(?:i\\b|${LOG} )`, "i").test(text)) return null;
  const steps = kept(`^(?:${LOG} (?:that i (?:walked|took|did) )?|${day ? "i (?:walked|took|did) " : "(?!)"})(${NUMBER}) steps$`, "i").exec(text); if (steps) { const value = numberOf(steps[1]); return value > 0 && value <= 200_000 ? [{ kind: "exercise", value, unit: "steps", text: "steps" }] : null; }
  const reps = kept(`^(?:${LOG} (?:that i (?:did|got|finished) )?|${day ? "i(?:'ve| have)? (?:just )?(?:did|done|got|finished) " : "(?!)"})(${NUMBER}) (?:more )?(${REPS})$`, "i").exec(text); if (reps) { const value = numberOf(reps[1]); return value > 0 && value <= 10_000 && Number.isInteger(value) ? [{ kind: "exercise", value, unit: "reps", text: countedOf(reps[2]) }] : null; }
  const a = kept(`^${LOG} (?:an? |my )?(${NUMBER}|half an?|an?)[ -]?(${FAR})(?:,| of| on)?(?: the)? (${MOVE})$`, "i").exec(text), b = !a && (kept(`^${LOG} (?:that i |an? |my )?(${MOVE})(?: of| for|:|,)? (${NUMBER}|half an?|an?)[ -]?(${FAR})$`, "i").exec(text) ?? (day && kept(`^i (${MOVE})(?: for)? (${NUMBER}|half an?|an?)[ -]?(${FAR})$`, "i").exec(text)));
  const [many, unit, move] = a ? a.slice(1) : b ? [b[2], b[3], b[1]] : []; if (!move) return null;
  const count = /half/i.test(many) ? .5 : /^an?$/i.test(many) ? 1 : numberOf(many), value = /^h/i.test(unit) ? count * 60 : count; return value > 0 && value <= 1440 ? [{ kind: "exercise", value: Math.round(value * 100) / 100, unit: farUnit(unit), text: moveOf(move) }] : null;
}

const BOOK = "(?:journal|diary)";
const WRITE = [
  kept(`^(?:write|put|add|note|record|save|enter|log)(?: this| that| down)*(?: in| to| into)? my ${BOOK}(?: for today| today)?(?: that(?= )|:|,| -)?\\s+([\\s\\S]+)$`, "i"),
  kept(`^(?:dear diary|dear journal)[,.:!]?\\s+([\\s\\S]+)$`, "i"), kept(`^(?:new |today's )?(?:journal|diary)(?: entry)?(?: for today)?:\\s*([\\s\\S]+)$`, "i"),
  /^log that ((?:i|i'm|i've|we|my|our)\b[\s\S]+)$/i,
];
const WRITE_END = new RegExp(`^(?:write|put|add|note|record|save|log) (?:down )?(?!(?:it|this|that|something|an? entry|an entry)\\b)([\\s\\S]{3,}?) (?:in|to|into) my ${BOOK}[.!]?$`, "i");
const OPEN_BOOK = new RegExp(`^(?:i(?:'d| would)? (?:want|like) to )?(?:write|make|add|start|begin)(?: something| an? (?:new )?(?:entry|note))?(?: in| to| for)?(?: my| a| an?)? (?:${BOOK}|(?:journal|diary) entry)$`, "i");

// ---- what is asked ----
const KINDS = { spending: "money", expenses: "money", purchases: "money", "water intake": "water", water: "water", weight: "weight", "blood pressure": "pressure", bp: "pressure", "blood sugar": "sugar", "blood glucose": "sugar", glucose: "sugar", sleep: "sleep", exercise: "exercise", workouts: "exercise", workout: "exercise", steps: "exercise", journal: "journal", diary: "journal", medicine: "medicine", medication: "medicine", pills: "medicine" };
const KIND = longest(Object.keys(KINDS)), kindOf = word => KINDS[word.toLowerCase()];
function question(text, now) {
  const got = withoutPeriod(text, now), { rest, period } = got; if (got.said && !period && !/(?:all time|ever|so far|in total|altogether|now)$/i.test(text)) return null;
  const ask = more => ({ do: "ask", period, ...more }); let hit;
  hit = /^(?:how much(?: money)?|what)(?:'ve| have| did| do) (?:i|we) (?:spend|spent|pay|paid|spending)(?: money)?(?: (?:so far|in total|altogether))?(?: (?:on|for|at) (.+?))?$/i.exec(rest) ?? /^(?:what(?:'s| is| was| were| are)|total|sum up|add up|show(?: me)?|let me see|see|list) (?:up )?(?:all )?(?:my|our) (?:total )?(?:spending|expenses|purchases)(?: (?:on|for|at) (.+?))?$/i.exec(rest) ?? /^where did (?:my|our|all my|all our) money go()$/i.exec(rest);
  if (hit) { const what = hit[1] ? tidyWhat(hit[1]) : ""; return what && !fits(what) ? null : ask({ kind: "money", what, ...(/^(?:show|let|see|list)/i.test(rest) && { shown: true }) }); }
  if (/^how (?:much|many (?:glasses|cups|bottles|ounces|liters|litres)(?: of)?) water (?:did i (?:drink|have)|have i (?:had|drunk|drank))(?: so far)?$/i.test(rest) || /^(?:what(?:'s| is| was)) my water intake$/i.test(rest)) return ask({ kind: "water" });
  if (/^(?:how much weight (?:have|did) i (?:lost|lose|gained|gain|put on)|how (?:has|did) my weight (?:changed?|gone|going|go)|am i (?:losing|gaining) weight|(?:did|have) i (?:lose|lost|gain|gained)(?: any)? weight)$/i.test(rest)) return ask({ kind: "weight", change: true });
  if (/^how much (?:do|did) i (?:weigh|weighed)$/i.test(rest)) return ask({ kind: "weight" });
  hit = /^what(?:'s| is| was| were) my (average |usual |last |latest |lowest |highest |current )?(weight|blood pressure|bp|blood sugar|blood glucose|glucose)(?: readings?| levels?| numbers?)?$/i.exec(rest);
  if (hit) return ask({ kind: kindOf(hit[2]), ...(/average|usual/i.test(hit[1] ?? "") ? { pick: "mean" } : /lowest/i.test(hit[1] ?? "") ? { pick: "low" } : /highest/i.test(hit[1] ?? "") ? { pick: "high" } : {}) });
  if (/^how (?:much|long|many hours)(?: of)?(?: sleep)? (?:did i|have i|do i) (?:sleep|slept|get|got|gotten|usually sleep)(?: on average)?$/i.test(rest) && /sle(?:ep|pt)/i.test(rest)) return ask({ kind: "sleep", ...(/\blast night\b/i.test(text) && { period: { ...periodOf("today", now), words: "last night" } }) });
  hit = kept(`^how (?:much|far|long|many (steps|miles|minutes|kilometers|km|hours))(?: exercise)? (?:did i|have i) (${MOVE}|take|taken|do|done|get|got)$`, "i").exec(rest);
  if (hit && (hit[1] || moveOf(hit[2]) || /exercise/i.test(rest))) return ask({ kind: "exercise", what: /steps/i.test(hit[1] ?? "") ? "steps" : moveOf(hit[2]) === "workout" ? "" : moveOf(hit[2]) ?? "" });
  // "How many times did I run": the answer counts them, beside how far it was.
  hit = kept(`^how (?:often|many times) (?:did i|have i) (${MOVE}|go to the gym|been to the gym)$`, "i").exec(rest); if (hit) return ask({ kind: "exercise", what: /gym/i.test(hit[1]) || moveOf(hit[1]) === "workout" ? "" : moveOf(hit[1]) ?? "", times: true });
  hit = /^how many (workouts?|exercises|training sessions|runs|walks|swims|hikes|bike rides) (?:did i|have i) (?:do|done|get|get in|gotten|got|had|have|go on|gone on|been on)$/i.exec(rest); if (hit) return ask({ kind: "exercise", what: moveOf(hit[1].replace(/s$/i, "")) === "workout" || !moveOf(hit[1].replace(/s$/i, "")) ? "" : moveOf(hit[1].replace(/s$/i, "")), times: true });
  if (/^what (?:exercises?|workouts?|training) (?:did i do|have i done|did i get)$/i.test(rest)) return ask({ kind: "exercise", what: "" });
  hit = kept(`^how many (${REPS}) (?:did i|have i) (?:do|done|get|got)$`, "i").exec(rest); if (hit) return ask({ kind: "exercise", what: countedOf(hit[1]), shown: true });
  hit = kept(`^(?:did i(?: already| just)?|have i(?: already)?) (?:take|taken|took|have|had) my (${MEDS})(?: (?:yet|already))?$`, "i").exec(rest); if (hit) return ask({ kind: "medicine", what: hit[1].toLowerCase(), period: period ?? periodOf("today", now) });
  hit = kept(`^when did i (?:last )?(?:take|have) my (${MEDS})(?: last)?$`, "i").exec(rest); if (hit) return ask({ kind: "medicine", what: hit[1].toLowerCase(), last: true });
  hit = kept(`^(?:what did i (?:write|say|put)(?: down)? in my ${BOOK}(?: about (.+?))?|(?:read|tell)(?: me)?(?: what's in)? my ${BOOK}(?: (?:entry|entries))?(?: from| of)?(?: about (.+?))?|what(?:'s| is) in my ${BOOK}|(?:search|look in|look through) my ${BOOK} for (.+?)|find (.+?) in my ${BOOK})$`, "i").exec(rest);
  if (hit) { const what = hit.slice(1).find(Boolean); return ask({ kind: "journal", what: what ? tidyWhat(what) : "" }); }
  hit = kept(`^(?:show(?: me)?|open|see|log|record|graph|chart|plot|track|view|start tracking|keep track of|help me (?:track|keep track of))(?: a| the)?(?: (?:graph|chart|history|log) of)? (?:my|our) (${KIND})(?: (?:chart|graph|history|log|over time|diary|tracker))?$`, "i").exec(rest); if (hit) return { do: "open", kind: kindOf(hit[1]), period };
  return null;
}

/** "Undo", "no, 15" or "and 5 on coffee", which mean something only right after an answer from here. */
function follow(text, now, lately) {
  const bare = text.replace(/^(?:(?:no|nope|sorry|oops|wait|actually|hmm|wrong|correction|my (?:mistake|bad)|(?:that|this|it)(?:'s| is| was)(?: wrong| not right| incorrect| a mistake)|(?:that|it) (?:isn't|wasn't) right)[,.;:]? (?:but )?)+/i, "");
  // Once it was changed or brought back, "delete that" is the whole of it, and not the change.
  if (lately.id && lately.stands && /^(?:delete|remove|erase|get rid of|take out) (?:that|it|this)(?: one| entry)?$|^take (?:that|it) out$/i.test(bare)) return { do: "drop", kind: lately.kind, that: true };
  if (/^(?:undo(?: (?:that|it))?|(?:delete|remove|scratch|erase|take back) (?:that|it|this)(?: one| entry)?|take (?:that|it) back|cancel that|never ?mind|nvm)$/i.test(bare)) return { do: "undo" };
  if (lately.asked) { const hit = kept(`^(?:and |what about |how about |and what about )(${PERIOD})$`, "i").exec(text), period = hit && periodOf(hit[1], now); if (period) return { ...lately.asked, do: "ask", period };
    const move = lately.asked.kind === "exercise" && kept(`^(?:and |what about |how about |and what about )(?:my |the )?(${REPS}|steps|${MOVE})$`, "i").exec(text), name = move && (countedOf(move[1]) ?? (/^steps$/i.test(move[1]) ? "steps" : moveOf(move[1]))); if (name) return { ...lately.asked, do: "ask", what: name === "workout" ? "" : name }; }
  // "Log a run" was asked back how far: "3 miles", "about half an hour".
  if (lately.wants) { const hit = kept(`^(?:(?:about|around|maybe|only|just|like|for|it was|i did|i (?:${MOVE})(?: for)?) )*(${NUMBER}|half an?|an?)[ -]?(${FAR})$`, "i").exec(plain(text)), rows = hit && exercise(`log ${hit[1]} ${hit[2]} ${lately.wants}`); if (rows) return { do: "keep", rows: rows.map(row => ({ ...row, at: now.getTime() })) }; }
  if (!lately.id) return null;
  const hit = kept(`^(?:(?:make|change) (?:that|it)(?: to)?|(?:that|it) was(?: actually)?|(?:that|it) should be|i mean|i meant)? ?(${PAID}) ?(?:${LB}|glasses|hours|minutes|miles)?(?:,? (?:and )?not [^,]+)?$`, "i").exec(bare);
  if (hit && (bare !== text || !/^[\d$€£]/.test(bare)) && lately.kind !== "pressure" && lately.kind !== "journal" && lately.kind !== "medicine") { const got = moneyOf(hit[1]); if (got) return { do: "fix", value: got.value, ...(lately.kind === "money" && got.unit && { unit: got.unit }) }; }
  if (lately.kind === "money") { const more = kept(`^(?:and|plus|also|another)(?: another)? (${PAID} (?:on|for|at) .+)$`, "i").exec(text), rows = more && money(`spent ${more[1]}`); if (rows) return { do: "keep", rows: rows.map(row => ({ ...row, at: lately.at ?? now.getTime() })) }; }
  // "And 180 yesterday", right after a weight. The day has to be said, or a number alone would be the same weight put right.
  if (lately.kind === "weight" || lately.kind === "sleep") {
    const { rest, day, at } = withoutDay(text.replace(/^(?:and|but|also|then|plus) /i, ""), now), more = day && at && kept(`^(?:it was |i was |i weighed |i slept )?(${NUMBER}) ?(${LB}|hours?|hrs?)?$`, "i").exec(rest), value = more && numberOf(more[1]), hours = /^h/i.test(more?.[2] ?? "");
    if (more && lately.kind === "sleep" && value > 0 && value <= 24 && (hours || !more[2])) return { do: "keep", rows: [{ kind: "sleep", value, unit: "h", text: "", at }] };
    if (more && lately.kind === "weight" && !hours && isWeight(value, lately.unit)) return { do: "keep", rows: [{ kind: "weight", value, unit: more[2] ? /^k/i.test(more[2]) ? "kg" : "lb" : lately.unit ?? "", text: "", at }] };
  }
  if (lately.kind === "water" && /^(?:and )?(?:another(?: one)?|one more|and another(?: one)?)$/i.test(bare)) return { do: "keep", rows: [{ kind: "water", value: 1, unit: lately.unit ?? "glass", text: "", at: now.getTime() }] };
  return null;
}

// "Two and a half miles" is 2.5 of them.
const HALVES = `\\b(${NUMBER}) and a half(?=[ -]?(?:hours?|hrs?|miles?|mi|kilometers?|kilometres?|km|k|minutes?|mins?|${LB})\\b)`;
export const plain = content => flat(content).replace(LEAD, "").replace(/[.!?\s]+$/, "").replace(kept(HALVES, "gi"), (all, many) => String(numberOf(many) + .5));
/**
 * What is asked of her log, or null.
 * @param {string} said the owner's words, tidied (typing.mjs)
 * @param {{raw?:string, lately?:object}} [more] raw: the words as they were
 *   written, for the journal. lately: what her last answer here was about.
 */
export function parseTrackRequest(said, now = new Date(), { raw = said, lately = null } = {}) {
  if (typeof said !== "string" || !said.trim()) return null;
  if (/\d[,/]\d/.test(said)) said = plainFigures(said); if (/\bsle(?:ep|pt)\b.*\d|\d.*\bsleep\b/i.test(said)) said = nightHours(said);
  const whole = String(raw ?? said).trim().replace(/[’‘]/g, "'"), written = whole.replace(LEAD, "");
  if (written.length <= 6000) {
    for (const pattern of WRITE) {
      const hit = pattern.exec(written); if (!hit) continue;
      if (pattern === WRITE.at(-1)) { const row = said.length < 300 && entry(plain(said).replace(/^log that /i, "log that "), now); if (row) return row; }
      if (/^(?:entry|for me|please|now|again)[.!?]*$/i.test(hit[1].trim())) return { do: "open", kind: "journal" };
      return { do: "keep", rows: [{ kind: "journal", value: 0, unit: "", text: capital(hit[1].trim()), at: now.getTime() }] };
    }
    const end = WRITE_END.exec(written); if (end && !/^(?:.*\b(?:reminder|timer|event|list)\b)/i.test(end[1])) return { do: "keep", rows: [{ kind: "journal", value: 0, unit: "", text: capital(end[1].replace(/^(?:down )?that /i, "").trim()), at: now.getTime() }] };
  }
  if (said.length > 300 || /[\n\r]/.test(said)) return null;
  const spoken = flat(said).replace(/[.!?\s]+$/, ""), text = plain(said); if (!text) return null;
  const next = lately && follow(spoken, now, lately); if (next) return next;
  if (OPEN_BOOK.test(text)) return { do: "open", kind: "journal" };
  const gone = kept(`^(?:delete|remove|undo|erase) (?:my|the) last (expense|purchase|entry|journal entry|diary entry|glass of water|${KIND})(?: (?:entry|reading|log))?$`, "i").exec(text);
  if (gone) { const what = gone[1].toLowerCase(); return { do: "drop", kind: /expense|purchase/.test(what) ? "money" : /journal|diary/.test(what) ? "journal" : /water/.test(what) ? "water" : KINDS[what] ?? "" }; }
  const bare = kept(`^(?:log|record|track) (?:an? |another )(${MOVE})(?: (?:today|for today|session))?$`, "i").exec(text); if (bare) return { do: "far", what: moveOf(bare[1]) };
  return entry(text, now) ?? (/\?/.test(said) || /^(?:how|what|when|where|did|have|am|show|open|see|graph|chart|plot|track|log|record|view|start|keep|help|total|sum|add up|list|read|tell|search|look|find|this|last|today|yesterday|in|over|since)\b/i.test(text) ? question(text, now) : null);
}
function entry(text, now) {
  if (/\?$/.test(text)) return null;
  const { rest, at: when, day, stretch } = withoutDay(text, now), read = (words, day) => money(words) ?? water(words) ?? pressure(words) ?? sugar(words) ?? weight(words, day) ?? medicine(words) ?? sleep(words) ?? exercise(words, day);
  const rows = read(rest, day); if (!rows) return null;
  const casual = !kept(`^${LOG}\\b`, "i").test(rest);
  // "This month I spent 300 on food" is a sum, not something of today.
  if (stretch || when === null) return casual ? null : { do: "when" };
  // The night that just ended counts for the day one woke up on.
  const moment = rows[0].kind === "sleep" && day === "last night" ? now.getTime() : when;
  return { do: "keep", rows: rows.map(row => ({ ...row, at: moment })), ...(casual && { casual }) };
}
