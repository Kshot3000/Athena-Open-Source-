/**
 * CALENDAR-REPEATS-1: "soccer practice every tuesday at 5" went on her calendar
 * once, under the name "Soccer practice every". An event of her own can now have
 * a rule: every so many days, weeks, months or years, on these days, until then,
 * and without the single ones that were taken out. Pure, like calendar-source.
 *
 * A rule is { unit, step, days, nth, on, until }: `days` for weeks (0 is Sunday),
 * `nth` with one day for "the first Friday" (-1 is the last), `on` for a day of
 * the month (31 is always the last one), `until` the last day it may be on.
 */
import { DAY_LIST as LIST, DAY_SAID as D, namedDays as named } from "./named-days.mjs";
import { readEnd } from "./routines.mjs";

const DAY_MS = 86_400_000, NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const dayOf = (date, plus = 0) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + plus);
export const dayKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const fromKey = key => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(key ?? ""); return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null; };
const daysIn = (year, month) => new Date(year, month + 1, 0).getDate();
const between = (a, b) => Math.round((dayOf(b) - dayOf(a)) / DAY_MS);

/** A rule with only what belongs in it, or null when it makes no sense. */
export function tidyRule(rule) {
  if (!rule || !["day", "week", "month", "year"].includes(rule.unit)) return null;
  const step = Number.isInteger(rule.step) && rule.step >= 1 && rule.step <= 99 ? rule.step : 1, until = rule.until instanceof Date ? dayOf(rule.until) : fromKey(rule.until);
  const days = [...new Set(Array.isArray(rule.days) ? rule.days : [])].filter(day => Number.isInteger(day) && day >= 0 && day <= 6).sort((a, b) => (a + 6) % 7 - (b + 6) % 7), nth = [1, 2, 3, 4, -1].includes(rule.nth) ? rule.nth : null, on = Number.isInteger(rule.on) && rule.on >= 1 && rule.on <= 31 ? rule.on : null;
  if (rule.unit === "week" && !days.length || rule.unit === "month" && !(nth && days.length === 1) && !on) return null;
  return Object.freeze({ unit: rule.unit, step, ...(rule.unit === "week" || rule.unit === "month" && nth ? { days: Object.freeze(days) } : {}), ...(rule.unit === "month" ? nth ? { nth } : { on } : {}), ...(until ? { until } : {}) });
}
/** For keeping: the last day as a date, so it stays that day after travelling. */
export const packRule = rule => ({ ...rule, ...(rule.until ? { until: dayKey(rule.until) } : {}) });

/** The days a rule falls on, from its first day on and not before `from`. Never more than `most`. */
function* dates(rule, first, from) {
  const { unit, step } = rule, start = dayOf(first), late = Math.max(0, between(start, from));
  if (unit === "day") { for (let i = Math.floor(late / step); ; i++) yield dayOf(start, i * step); }
  if (unit === "week") { const monday = dayOf(start, -((start.getDay() + 6) % 7)); for (let i = Math.floor(late / 7 / step); ; i++) for (const day of rule.days) yield dayOf(monday, i * 7 * step + (day + 6) % 7); }
  const months = (from.getFullYear() - start.getFullYear()) * 12 + from.getMonth() - start.getMonth(), each = unit === "year" ? 12 * step : step;
  for (let i = Math.max(0, Math.floor(months / each) - 1); ; i++) {
    const at = new Date(start.getFullYear(), start.getMonth() + i * each, 1), year = at.getFullYear(), month = at.getMonth(), size = daysIn(year, month);
    if (rule.nth) { const lead = (rule.days[0] - at.getDay() + 7) % 7; yield new Date(year, month, rule.nth > 0 ? 1 + lead + 7 * (rule.nth - 1) : 1 + lead + 7 * Math.floor((size - 1 - lead) / 7)); } else yield new Date(year, month, Math.min(unit === "year" ? start.getDate() : rule.on, size));
  }
}
/** An event with a rule as the single ones between two moments. One without a rule is itself. */
export function spread(event, from, to, most = 800) {
  if (!event.every) return [event];
  const { every, start, end, allDay } = event, minutes = start.getHours() * 60 + start.getMinutes(), long = allDay ? between(start, end) : Math.round((end - start) / 60_000), skip = new Set(event.skip ?? []), found = [];
  let n = 0;
  for (const day of dates(every, start, dayOf(from, -Math.ceil(long / (allDay ? 1 : 1440)) - 1))) {
    if (day >= to || every.until && day > every.until || ++n > 5000 || found.length >= most) break;
    if (day < dayOf(start) || skip.has(dayKey(day))) continue;
    const at = allDay ? day : new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes), over = allDay ? dayOf(day, long) : new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes + long);
    if (over > from && at < to) found.push(Object.freeze({ ...event, start: at, end: over, one: true }));
  }
  return found;
}
/** The next single ones from `now` on. */
export const nextOnes = (event, now, many = 1) => spread(event, now, dayOf(now, 366 * 3 * (event.every?.unit === "year" ? event.every.step + 1 : 1)), 400).filter(one => one.start > now || one.allDay && one.end > now).slice(0, many);

// ── In words ────────────────────────────────────────────────────
const join = list => list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;
const NTH = { 1: "first", 2: "second", 3: "third", 4: "fourth", "-1": "last" }, th = n => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
export function everyWords({ every, start }) {
  const { unit, step, days, nth, on } = every, names = days && join(days.map(day => NAMES[day])), gap = (one, many) => step === 1 ? one : step === 2 ? `every other ${unit}` : `every ${step} ${many}`;
  return unit === "day" ? gap("every day", "days") : unit === "week" ? days.length === 7 && step === 1 ? "every day" : days.length === 5 && !days.includes(0) && !days.includes(6) && step === 1 ? "every weekday" : step === 1 ? `every ${names}` : step === 2 && days.length === 1 ? `every other ${names}` : `${gap("", "weeks")} on ${names}`
    : unit === "month" ? `on the ${nth ? `${NTH[nth]} ${names}` : on === 31 ? "last day" : th(on)} of ${gap("every month", "months")}` : `${gap("every year", "years")} on ${MONTHS[start.getMonth()]} ${start.getDate()}`;
}
export const untilWords = ({ every: { until } }, now) => until ? ` until ${MONTHS[until.getMonth()]} ${until.getDate()}${until.getFullYear() === now.getFullYear() ? "" : `, ${until.getFullYear()}`}` : "";

// ── In a sentence ───────────────────────────────────────────────
const ORDER = "(first|1st|second|2nd|third|3rd|fourth|4th|last)", ORDERS = { first: 1, "1st": 1, second: 2, "2nd": 2, third: 3, "3rd": 3, fourth: 4, "4th": 4, last: -1 };
const MONTH = "(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)";
const COUNT = "(\\d{1,2}|two|three|four|five|six|seven|eight|nine|ten|twelve)", COUNTS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 }, many = word => COUNTS[word] ?? Number(word);
const EACH = "(?:every|each)", week = (list, step = 1) => ({ unit: "week", step, days: named(list) });
const nameOf = { day: "day", days: "day", week: "week", weeks: "week", month: "month", months: "month", year: "year", years: "year" };
// [the words, the rule in them, what stays in the sentence]. The first that fits is taken.
const RULES = [
  [`(?:on )?(?:(?:the|${EACH}) )?${ORDER} (${D}) (?:of|in) (?:the|${EACH}) month`, m => ({ unit: "month", nth: ORDERS[m[1]], days: named(m[2]) })],
  [`(?:monthly|${EACH} month) on the ${ORDER} (${D})`, m => ({ unit: "month", nth: ORDERS[m[1]], days: named(m[2]) })],
  [`${EACH} (first|1st|third|3rd|fourth|4th|last) (${D})`, m => ({ unit: "month", nth: ORDERS[m[1]], days: named(m[2]) })],
  [`(?:on )?the last(?: day)? (?:of|in) ${EACH} month`, () => ({ unit: "month", on: 31 })],
  [`(?:on )?(?:the )?(\\d{1,2})(?:st|nd|rd|th)? (?:of|in) ${EACH} month`, m => ({ unit: "month", on: Number(m[1]) })],
  [`(?:monthly|${EACH} month) on the (\\d{1,2})(?:st|nd|rd|th)?`, m => ({ unit: "month", on: Number(m[1]) })], [`${EACH} (\\d{1,2})(?:st|nd|rd|th)(?: of the month)?`, m => ({ unit: "month", on: Number(m[1]) })],
  [`${EACH}(?= ${MONTH}\\.? (?:the )?\\d)`, () => ({ unit: "year" }), "on"], [`${EACH}(?= \\d{1,2}(?:st|nd|rd|th)? (?:of )?${MONTH}\\b)`, () => ({ unit: "year" }), "on"],
  [`${EACH} (?:other|second|2nd|two weeks on) (${LIST})`, m => week(m[1], 2)], [`(?:${EACH} (?:other|second|2nd|2|two) weeks?|bi-?weekly|fortnightly)(?: on (${LIST}))?`, m => m[1] ? week(m[1], 2) : { unit: "week", step: 2 }],
  [`${EACH} ${COUNT} weeks(?: on (${LIST}))?`, m => m[2] ? week(m[2], many(m[1])) : { unit: "week", step: many(m[1]) }], [`(?:weekly|${EACH} week) on (${LIST})`, m => week(m[1])], [`(?:on )?(${LIST}) (?:weekly|${EACH} week)`, m => week(m[1])],
  [`${EACH} (?:other|second|2nd) weekend`, () => ({ unit: "week", step: 2, days: [6, 0] })], [`${EACH} (?:other|second) (day|month|year)`, m => ({ unit: m[1], step: 2 })], [`${EACH} ${COUNT} (days|months|years)`, m => ({ unit: nameOf[m[2]], step: many(m[1]) })],
  [`(?:on )?${EACH} week ?day|(?:on )?week ?days`, () => ({ unit: "week", days: [1, 2, 3, 4, 5] })], [`(?:on )?${EACH} weekend|(?:on )?weekends`, () => ({ unit: "week", days: [6, 0] })],
  [`(?:on )?${EACH} (${LIST})`, m => week(m[1])], [`(?:on )?((?:sun|mon|tues|wednes|thurs|fri|satur)days(?:(?:,? (?:and|&|n) |, )(?:on )?(?:sun|mon|tues|wednes|thurs|fri|satur)days)*)`, m => week(m[1])],
  [`${EACH} (morning|afternoon|evening|night)`, () => ({ unit: "day" }), m => `in the ${m[1]}`], [`nightly`, () => ({ unit: "day" }), "in the night"],
  [`${EACH} day|daily`, () => ({ unit: "day" })], [`${EACH} week|weekly`, () => ({ unit: "week" })], [`${EACH} month|monthly`, () => ({ unit: "month" })], [`${EACH} year|yearly|annually`, () => ({ unit: "year" })],
].map(([words, rule, rest = ""]) => [new RegExp(`(?<![\\w-])(?:${words})(?![\\w-])`, "i"), rule, rest]);
const ENDS = /,? ?\b(?:(?:only |just )?(?:until|till?|through|thru) (?:the end of )?(?!\d{1,2}(?::\d\d)? ?(?:[ap]\.?m\b|$)|noon|midnight)([a-z0-9' ]{2,30}?)|for (?:the next )?(\d{1,2}|two|three|four|five|six|eight|ten|twelve|a) (weeks?|months?|days|years?))(?=$| (?:at|from|starting|beginning|@) )/i;

/** The repeating part of a sentence: { rule, rest }, the rest being the sentence without it. Null when nothing repeats. */
export function readEvery(text, now) {
  let rest = String(text ?? "").replace(/\s+/g, " ").trim(), rule = null, lasts = null, until = null, from = null;
  for (const [words, make, stays] of RULES) { const m = words.exec(rest); if (!m) continue; const low = m.map(each => each?.toLowerCase()); rule = { step: 1, ...make(low) }; rest = `${rest.slice(0, m.index)} ${typeof stays === "function" ? stays(low) : stays} ${rest.slice(m.index + m[0].length)}`.replace(/\s+/g, " ").trim(); break; }
  if (!rule) return null;
  const end = ENDS.exec(rest), stop = end?.[1] && readEnd(`until ${end[1]}`, now)?.until;
  if (stop || end?.[2]) { if (stop) until = fromKey(stop); else lasts = [end[2].toLowerCase() === "a" ? 1 : many(end[2].toLowerCase()), nameOf[end[3].toLowerCase()]]; rest = `${rest.slice(0, end.index)} ${rest.slice(end.index + end[0].length)}`.replace(/\s+/g, " ").trim(); }
  // "Every friday in march": that month only.
  const only = new RegExp(`(?:^| )(?:in|during) ${MONTH}(?=$| (?:at|from) )`, "i").exec(rest);
  if (only && rule.unit !== "year") { const month = MONTHS.findIndex(name => name.toLowerCase().startsWith(only[1].slice(0, 3).toLowerCase())), year = now.getFullYear() + (month < now.getMonth() ? 1 : 0); from = new Date(year, month, 1); until = new Date(year, month + 1, 0); rest = rest.replace(only[0], ""); }
  return { rule, lasts, until, from, rest: rest.replace(/\b(?:starting|beginning|starts|begins|as of|effective)(?: on)?(?= )/i, "on").replace(/\bon (?=(?:the|today|tomorrow|next|this)\b)/i, "").trim() };
}
/**
 * The rule with its first time after now: { every, start, end, allDay }, or null.
 * @param {{ day: Date|null, start: Date, end: Date, allDay: boolean }} when what the rest of the sentence says; `day` only when it names one
 */
export function settleRule({ rule, lasts, until, from }, when, now) {
  let first = dayOf(when.day ?? (from && from > now ? from : now)); const filled = { ...rule };
  if (rule.unit === "week" && !rule.days) filled.days = [first.getDay()];
  if (rule.unit === "month" && !rule.nth && !rule.on) filled.on = first.getDate();
  const every = tidyRule(filled); if (!every) return null;
  // "Every other monday" begins on the coming Monday, not a week after this week's, which is over.
  if (every.step > 1 && every.unit !== "year" && !when.day && !(from && from > now) && (every.days || every.on)) { const clock = when.allDay ? [0, 0] : [when.start.getHours(), when.start.getMinutes()], [next] = nextOnes({ every: tidyRule({ ...every, step: 1 }), allDay: when.allDay, start: new Date(first.getFullYear(), first.getMonth(), first.getDate(), ...clock), end: when.allDay ? dayOf(first, 1) : new Date(first.getFullYear(), first.getMonth(), first.getDate(), clock[0], clock[1] + 1) }, now); if (next) first = dayOf(next.start); }
  const event = { every, allDay: when.allDay, start: when.allDay ? first : new Date(first.getFullYear(), first.getMonth(), first.getDate(), when.start.getHours(), when.start.getMinutes()) };
  event.end = when.allDay ? dayOf(first, Math.max(1, between(when.start, when.end))) : new Date(event.start.getTime() + (when.end - when.start));
  const [one] = nextOnes({ ...event, ...(until ? { every: tidyRule({ ...every, until }) } : {}) }, now); if (!one) return null;
  let last = until;
  if (lasts) { const [many, unit] = lasts, { start } = one; last = unit === "month" || unit === "year" ? new Date(start.getFullYear(), start.getMonth() + many * (unit === "year" ? 12 : 1), start.getDate() - 1) : dayOf(start, many * (unit === "week" ? 7 : 1) - 1); }
  return { every: last ? tidyRule({ ...every, until: last }) : every, start: one.start, end: one.end, allDay: when.allDay };
}
/** The choices a form offers, for an event that starts then. */
export const simpleRule = (kind, start, until = null) => tidyRule({ ...{ day: { unit: "day" }, weekday: { unit: "week", days: [1, 2, 3, 4, 5] }, week: { unit: "week", days: [start.getDay()] }, week2: { unit: "week", step: 2, days: [start.getDay()] }, month: { unit: "month", on: start.getDate() }, year: { unit: "year" } }[kind], until });
export const ruleKind = ({ every, start }) => every ? ["day", "weekday", "week", "week2", "month", "year"].find(kind => JSON.stringify({ ...simpleRule(kind, start), until: 0 }) === JSON.stringify({ ...every, until: 0 })) ?? "same" : "none";
/** The whole row moved with one of its days: { every, start, end, allDay }. */
export function moveAll(event, one, when) {
  const shift = between(one.start, when.start), start = event.start, from = one.start.getDay(), to = when.start.getDay(), rule = { ...event.every };
  if (shift && rule.unit === "week") rule.days = rule.days.map(day => day === from ? to : day);
  if (shift && rule.unit === "month") { if (rule.nth) rule.days = [to]; else rule.on = when.start.getDate(); }
  const day = rule.unit === "week" || rule.nth ? dayOf(start, Math.min(0, shift)) : dayOf(start, shift), long = when.end - when.start, begins = when.allDay ? day : new Date(day.getFullYear(), day.getMonth(), day.getDate(), when.start.getHours(), when.start.getMinutes());
  const skip = (event.skip ?? []).map(key => dayKey(dayOf(fromKey(key), shift)));
  const made = { every: tidyRule(rule), skip, start: begins, end: when.allDay ? dayOf(begins, between(when.start, when.end)) : new Date(begins.getTime() + long), allDay: !!when.allDay };
  const [first] = spread(made, begins, dayOf(begins, 800), 1); return first && made.every ? { ...made, start: first.start, end: first.end } : null;
}
/** The rule as calendars write it (RFC 5545). */
export function ruleLine({ every, allDay }) {
  const { unit, step, days, nth, on, until } = every, code = day => NAMES[day].slice(0, 2).toUpperCase();
  const last = until && `${dayKey(until).replaceAll("-", "")}${allDay ? "" : "T235959"}`;
  // "The 31st" is the last day of a shorter month as well, which calendars write as -1.
  const which = unit === "week" ? `;BYDAY=${days.map(code).join(",")}` : nth ? `;BYDAY=${nth}${code(days[0])}` : unit === "month" ? `;BYMONTHDAY=${on === 31 ? -1 : on}` : "";
  return `FREQ=${{ day: "DAILY", week: "WEEKLY", month: "MONTHLY", year: "YEARLY" }[unit]}${step > 1 ? `;INTERVAL=${step}` : ""}${which}${last ? `;UNTIL=${last}` : ""}`;
}
