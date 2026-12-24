/**
 * REPEAT-1: "remind me on the 1st of every month to pay the rent" was refused,
 * and "every day except sunday" rang on Sundays. This reads the ways people say
 * that something comes back: every other Thursday, every 3 months, the last
 * Friday of the month, every 2 hours from 9 to 5, Monday to Friday. Pure logic:
 * no DOM, no model, and `now` is always given.
 *
 * A rule is { unit, step, days, nth, on }: `days` for weeks (0 is Sunday), `nth`
 * with one day for "the first Friday" (-1 is the last), `on` for the days of a
 * month (31 is always the last one). A routine with a rule counts from its
 * `from` day. One without a rule repeats on its `days`, as before.
 */
import { readEvery } from "./calendar-repeats.mjs";
import { DAY_LIST, namedDays, nextDate } from "./named-days.mjs";
import { parseClock } from "./reminder-times.mjs";

const NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const ALL = [0, 1, 2, 3, 4, 5, 6], WEEKDAYS = [1, 2, 3, 4, 5], WEEKEND = [0, 6];
const flat = text => String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
const join = items => items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
const dayOf = (date, plus = 0) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + plus);
export const dayKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const dayFrom = key => { const [year, month, day] = key.split("-").map(Number); return new Date(year, month - 1, day); };
const between = (a, b) => Math.round((dayOf(b) - dayOf(a)) / 86_400_000), months = (a, b) => (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
const sizeOf = date => new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
const monday = date => dayOf(date, -((date.getDay() + 6) % 7));

// ---- which days ----
/** Does a routine come on this day? */
export function fallsOn({ days, every, from }, date) {
  if (!every) return days.includes(date.getDay());
  const start = dayFrom(from), { unit, step } = every; if (date < start) return false;
  if (unit === "day") return between(start, date) % step === 0;
  if (unit === "week") return every.days.includes(date.getDay()) && between(monday(start), monday(date)) / 7 % step === 0;
  if (unit === "year") return (date.getFullYear() - start.getFullYear()) % step === 0 && date.getMonth() === start.getMonth() && date.getDate() === Math.min(start.getDate(), sizeOf(date));
  if (months(start, date) % step) return false;
  if (every.nth) return date.getDay() === every.days[0] && (every.nth > 0 ? Math.ceil(date.getDate() / 7) === every.nth : date.getDate() > sizeOf(date) - 7);
  return every.on.some(day => date.getDate() === Math.min(day, sizeOf(date)));
}
/** How many days hold `count` turns of it for certain. */
export const reach = ({ every }, count) => every ? { day: 1, week: 7, month: 31, year: 366 }[every.unit] * every.step * (count + 1) + 7 : 7 * count + 8;

const int = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;
const list = (value, low, high, most) => Array.isArray(value) && value.length > 0 && value.length <= most && value.every((item, at) => int(item, low, high) && (!at || item > value[at - 1]));
/** A rule as it is kept, checked again, or null. */
export function tidyRule(rule) {
  const { unit, step = 1, days, nth, on } = rule ?? {};
  if (!["day", "week", "month", "year"].includes(unit) || !int(step, 1, 99)) return null;
  if (unit === "week") return list(days, 0, 6, 7) ? Object.freeze({ unit, step, days: Object.freeze([...days]) }) : null;
  if (unit !== "month") return Object.freeze({ unit, step });
  if (nth !== undefined) return [1, 2, 3, 4, -1].includes(nth) && list(days, 0, 6, 1) ? Object.freeze({ unit, step, days: Object.freeze([...days]), nth }) : null;
  return list(on, 1, 31, 4) ? Object.freeze({ unit, step, on: Object.freeze([...on]) }) : null;
}

// ---- in words ----
const th = n => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
const NTH = { 1: "first", 2: "second", 3: "third", 4: "fourth", "-1": "last" };
const clock = minutes => `${Math.floor(minutes / 60) % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${minutes < 720 ? "am" : "pm"}`;
const same = (a, b) => a.length === b.length && a.every((item, index) => item === b[index]);
function dayWords({ days, every, from }) {
  if (!every || every.unit === "week" && every.step === 1) {
    const on = every?.days ?? days;
    return same(on, ALL) ? "every day" : same(on, WEEKDAYS) ? "every weekday" : same(on, WEEKEND) ? "every Saturday and Sunday" : on.length > 4 ? `every day except ${join(ALL.filter(day => !on.includes(day)).map(day => NAMES[day]))}` : `every ${join(on.map(day => NAMES[day]))}`;
  }
  const { unit, step } = every, each = step === 1 ? `every ${unit}` : step === 2 ? `every other ${unit}` : `every ${step} ${unit}s`;
  if (unit === "day") return each;
  if (unit === "week") return step === 2 && every.days.length === 1 ? `every other ${NAMES[every.days[0]]}` : `${each} on ${join(every.days.map(day => NAMES[day]))}`;
  if (unit === "year") return `${each} on ${MONTHS[dayFrom(from).getMonth()]} ${dayFrom(from).getDate()}`;
  const which = `on the ${every.nth ? `${NTH[every.nth]} ${NAMES[every.days[0]]}` : join(every.on.map(day => day === 31 ? "last day" : th(day)))}`;
  return step === 1 ? `${which} of every month` : `${each} ${which}`;
}
/** The minutes between the times of a day, when there are many at equal steps, else 0. */
export function gapOf(times) {
  const gap = times[1] - times[0];
  return times.length > 4 && times.every((time, at) => !at || time - times[at - 1] === gap) ? gap : 0;
}
const gapWords = gap => gap === 60 ? "every hour" : gap % 60 ? `every ${gap} minutes` : `every ${gap / 60} hours`;
/** "every weekday at 7:30 am", "every 2 hours from 9:00 am to 9:00 pm" */
export function whenWords(routine) {
  const { days, every, times, until, made } = routine, gap = gapOf(times), one = until && made && until === dayKey(new Date(made)) && gap, on = dayWords({ ...routine, from: routine.from ?? null });
  const end = one ? " today" : until ? ` until ${new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(dayFrom(until))}` : "";
  if (!gap) return `${on} at ${join(times.map(clock))}${end}`;
  const span = times[0] + 1440 - times.at(-1) === gap ? `${gapWords(gap)}, day and night` : `${gapWords(gap)} from ${clock(times[0])} to ${clock(times.at(-1))}`;
  return `${!every && same(days, ALL) ? "" : `${on}, `}${span}${end}`;
}

// ---- in a sentence ----
const NUMBERS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, "twenty five": 25, thirty: 30, "forty five": 45, ninety: 90 };
const COUNT = "(\\d{1,3}|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|forty[ -]five|ninety)", many = word => NUMBERS[word.toLowerCase().replace("-", " ")] ?? Number(word);
const EACH = "(?:every|each)", FULL = "(?:sun|mon|tues|wednes|thurs|fri|satur)day", MONTH = "(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)";
const HEAD = "(?:remind me|wake me(?: up)?|(?:set|create|add|make|give me|i need|i want)(?: me)?(?: up)? (?:an? |my )?(?:new )?(?:reminder|alarm))", AT_HEAD = new RegExp(`^${HEAD}\\b`, "i"), RINGS = new RegExp(`\\b${HEAD}\\b`, "i");
const DAYS_IN = new RegExp(`\\b(?:${EACH} (?:day|week ?day|weekend|${FULL}|morning|afternoon|evening|night)|on (?:week ?days|weekends|${FULL}s)|week ?days|weekends|daily)\\b`, "i");
const ORDERS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth", "twentieth"], ORDER = `(?:${ORDERS.join("|")})`;
const digit = word => ORDERS.indexOf(word.toLowerCase()) + 1 || Number.parseInt(word, 10);
const DATE = `(?:\\d{1,2}(?:st|nd|rd|th)?|${ORDER})`, DATES = `${DATE}(?:(?:,? (?:and|&) |, )(?:on )?(?:the )?${DATE})*`;
const PART = "(?: (?:in the )?(morning|afternoon|evening|night))?";
const listed = days => `every ${join([...days].sort((a, b) => a - b).map(day => NAMES[day]))}`;
const squeeze = text => text.replace(/\s+/g, " ").replace(/ ,/g, ",").replace(/^[, ]+|[, ]+$/g, "").trim();

const RANGE = new RegExp(`\\b(?:(?:${EACH}|on|from) )?((?:sun|mon|tue|wed|thu|fri|sat)[a-z]*\\.?) ?(?:to|through|thru|till?|until|-|–) ?((?:sun|mon|tue|wed|thu|fri|sat)[a-z]*\\.?)(?=$|,| (?:at|to|in|about|for|that|remind|wake|tell|give|show|read|from|between|${EACH})\\b)`, "i");
const EXCEPT = new RegExp(`\\b(?:${EACH} ?(day|week ?day|morning|afternoon|evening|night)|daily),? (?:except|but|besides|apart from|other than|excluding|not)(?: not)?(?: for)?(?: on)? (${DAY_LIST}|(?:the )?weekends?)(?![\\w])`, "i");
const PLURALS = `${FULL}s(?:(?:, and |, | and |, or | or )${FULL}s)*`, BARE_FIRST = new RegExp(`^(${HEAD}),? (${PLURALS})(?=$|,| (?:at|to|in|about|for|that)\\b)`, "i"), BARE_LAST = new RegExp(`^(.*?[a-z0-9]) (?<!\\b(?:every|each|on|and|or|of|about|for|to|the|with|from|until|between|like|hate|love) )(${PLURALS})(?=$| at \\d)`, "i");
const SHORT = new RegExp(`\\b(?:${EACH}|on) (${DAY_LIST})(?=$|,| (?:at|to|in|about|for|that|remind|wake|tell)\\b)`, "i");
/**
 * The same sentence with its days said in full: "every weekday" for "monday to
 * friday", all the others for "every day except sunday".
 */
export function plainDays(text) {
  text = text.replace(/\b(every|each) single (?=day|night|morning|afternoon|evening|week|month|year|sun|mon|tue|wed|thu|fri|sat)/i, "$1 ");
  const rings = RINGS.test(text), fits = m => m && (rings || !m.index);
  let m = RANGE.exec(text);
  if (fits(m)) {
    const [first] = namedDays(m[1]), [last] = namedDays(m[2]);
    if (first !== undefined && last !== undefined && first !== last) { const days = []; for (let day = first; ; day = (day + 1) % 7) { days.push(day); if (day === last) break; } return text.replace(m[0], same([...days].sort(), WEEKDAYS) ? "every weekday" : listed(days)); }
  }
  m = EXCEPT.exec(text);
  if (fits(m)) {
    const out = /weekend/i.test(m[2]) ? WEEKEND : namedDays(m[2]), days = (/week/i.test(m[1] ?? "") ? WEEKDAYS : ALL).filter(day => !out.includes(day)), part = /morning|afternoon|evening|night/i.exec(m[1] ?? "")?.[0];
    if (days.length) return text.replace(m[0], `${listed(days)}${part ? ` ${part}` : ""}`);
  }
  if (!rings) return text;
  text = text.replace(new RegExp(`\\b(${FULL}s?) (?=${FULL})`, "gi"), "$1, ");
  const bare = text.replace(BARE_FIRST, "$1 on $2"); if (bare !== text) return bare;
  if (!DAYS_IN.test(text) && BARE_LAST.test(text)) return text.replace(BARE_LAST, "$1 on $2");
  m = SHORT.exec(text);
  // "Every mon and wed". A single day after "on" is one time only.
  return m && !new RegExp(`${FULL}`, "i").test(m[1]) && (/^on /i.test(m[0]) ? /s\b/i.test(m[1]) && namedDays(m[1]).length > 1 : true) ? text.replace(m[0], listed(namedDays(m[1]))) : text;
}

const ADJECTIVE = /\b(an?|my) (?:new )?(hourly|weekly|bi-?weekly|fortnightly|monthly|quarterly|yearly|annual) (reminder|alarm)\b/i, OFTEN = { hourly: "every hour", weekly: "every week", biweekly: "every 2 weeks", "bi-weekly": "every 2 weeks", fortnightly: "every 2 weeks", monthly: "every month", quarterly: "every 3 months", yearly: "every year", annual: "every year", annually: "every year" };
// "Remind me monthly to ...", never "the monthly report".
const ADVERB = /(?<!\b(?:a|an|the|my|our|your|his|her|their|this|next|last|new) )\b(weekly|bi-?weekly|fortnightly|monthly|yearly|annually)(?=$|,| (?:to|at|on|about|for|that|remind|tell|give|show|starting|until)\b)/i;
const FIXED_DAY = "(?:christmas(?: eve| day)?|xmas|new year'?s?(?: eve| day)?|halloween|valentine'?s day|(?:the )?4th of july|independence day)";
/** "Every day until friday to take the pill": the end goes last, where it is read. */
const MID_END = new RegExp(`^(${HEAD}\\b.*?),? ((?:(?:only |just )?(?:until|till?|through) (?!\\d{1,2}(?::\\d\\d)?(?: ?[ap]\\.?m\\b)? )[a-z0-9' ]{3,28}?|for (?:the )?(?:next )?(?:${COUNT}|an?) (?:day|week|month)s?)),? ((?:to|about|that) .+)$`, "i");
export const endLast = text => text.replace(MID_END, (all, before, end, m1, rest) => `${before} ${rest ?? m1} ${end}`);
/** Different words for the same thing, before the rules are read. [sentence, was it "the 1st of the month"] */
function plainWords(text) {
  let said = text.replace(ADJECTIVE, (all, a, often, what) => `${a} ${what} ${OFTEN[often.toLowerCase()]}`)
    .replace(ADVERB, often => OFTEN[often.toLowerCase()])
    .replace(new RegExp(`\\bonce (?:a|per|an|every|each|in a|in an) (?=(?:${COUNT} )?(?:day|week|month|year|hour)s?\\b)`, "i"), "every ")
    .replace(/\b(?:hourly)\b/i, "every hour").replace(/\b(?:quarterly|(?:every|each) quarter)\b/i, "every 3 months").replace(/\b(?:(?:every|each) (?:half(?: a)?|half-) ?year|twice a year)\b/i, "every 6 months")
    .replace(/\b(every|each) (?:couple of|couple) (?=days|weeks|months|years)/i, "$1 2 ")
    .replace(/\b(?:every|each) (?:2nd|second) (day|week|month|year)\b/i, "every other $1").replace(new RegExp(`\\b${EACH} (\\d{1,2}(?:rd|th)|${ORDER}) (day|week|month|year)\\b`, "i"), (all, nth, unit) => digit(nth) > 1 ? `every ${digit(nth)} ${unit}s` : all)
    .replace(new RegExp(`\\b${EACH} (${DATE}|last day)(?: day)? (?:of|in) (?:the|a|each|every) month\\b`, "i"), "on the $1 of every month");
  let unsure = false;
  const month = `(?:of|in) (the|a|each|every) month`;
  said = said.replace(new RegExp(`\\b(?:(?:on|at|by) )?the (?:(end|close|last day)|(start|beginning)|(${DATES})(?: days?)?) ${month}\\b`, "i"), (all, end, start, dates, which) => { unsure = /^the$/i.test(which); return end ? "on the last day of every month" : start ? "on the 1st of every month" : `on the ${dates} of every month`; })
    .replace(new RegExp(`\\b(?:on )?the (first|1st|second|2nd|third|3rd|fourth|4th|last) (${FULL}) ${month}\\b`, "i"), (all, nth, day, which) => { unsure = /^the$/i.test(which); return `on the ${nth} ${day} of every month`; });
  const named = new RegExp(`\\b${EACH} (${FIXED_DAY})\\b`, "i").exec(said);
  if (named) said = said.replace(named[0], `every year on ${named[1]}`);
  return [said, unsure];
}

// "Starting monday", "from tomorrow on".
const START = new RegExp(`,? ?\\b(?:starting|beginning|start|from|as of)(?: from)?(?: on)? (today|tomorrow|next (?:week|month|year|${FULL})|(?:this )?${FULL}|(?:the )?\\d{1,2}(?:st|nd|rd|th)(?! of (?:every|each|the))|${MONTH}\\.? \\d{1,2}(?:st|nd|rd|th)?|(?:the )?\\d{1,2}(?:st|nd|rd|th)? (?:of )?${MONTH}|in ${COUNT} (?:days|weeks|months))(?: on(?:wards?)?)?(?=$|,| )`, "i");
export function startDay(words, now) {
  const said = flat(words).toLowerCase().replace(/^(?:the|this) /, ""), today = dayOf(now), later = /^in (\S+(?:[ -]five)?) (day|week|month)s$/.exec(said);
  if (said === "today") return today;
  if (said === "tomorrow") return dayOf(now, 1);
  if (said === "next week") return dayOf(now, (8 - now.getDay()) % 7 || 7);
  if (said === "next month") return new Date(now.getFullYear(), now.getMonth() + 1, 1);
  if (said === "next year") return new Date(now.getFullYear() + 1, 0, 1);
  if (later) { const count = many(later[1]); return later[2] === "month" ? new Date(now.getFullYear(), now.getMonth() + count, now.getDate()) : dayOf(now, count * (later[2] === "week" ? 7 : 1)); }
  const nth = /^(\d{1,2})(?:st|nd|rd|th)$/.exec(said);
  if (nth) return [0, 1, 2].map(add => new Date(now.getFullYear(), now.getMonth() + add, Number(nth[1]))).find(each => each > today && each.getDate() === Number(nth[1])) ?? null;
  return nextDate(said.replace(/^next /, "").replace(/\./, ""), now);
}

// ---- every so many hours ----
const TIME = "(?:noon|midnight|\\d{1,2}(?:[:.]\\d{2})?(?: ?[ap]\\.?m\\b\\.?)?)(?! ?(?:minutes?|hours?|%|percent|degrees)\\b)";
const GAP = new RegExp(`,? ?\\b${EACH} (?:(?:(${COUNT.slice(1, -1)}|other|couple(?: of)?|few|half(?: an)?|quarter(?: of an)?) )?(hours?|hrs?|minutes?|mins?)( and a half)?)\\b`, "i");
const FROM_TO = new RegExp(`,? ?\\b(?:from|between) (${TIME}) ?(?:to|until|till?|through|and|-|–) ?(${TIME})`, "i"), TILL = new RegExp(`,? ?\\b(?:until|till?) (${TIME})`, "i"), FROM = new RegExp(`,? ?\\b(?:starting|beginning|from)(?: at| from)? (${TIME})(?: on(?:wards?)?)?`, "i");
const WORK = /,? ?\b(?:during|in|at|throughout) (?:the |my )?(?:work(?:ing)? ?(?:hours|day)|work|business hours|office hours|school)\b|,? ?\bwhile (?:i'm|i am) (?:at work|working)\b/i, BY_DAY = /,? ?\b(?:(?:during|throughout|in) the day(?:time)?|all day(?: long)?|while (?:i'm|i am) awake)\b/i, ROUND = /,? ?\b(?:(?:all )?day and night|(?:a)?round the clock|24\/7|all night(?: long)?|(?:even|also) at night)\b/i;
const LASTS = new RegExp(`,? ?\\bfor (?:the )?(?:next )?(?:${COUNT}|an|(couple of|few)) hours?\\b|,? ?\\bfor the next hour\\b`, "i"), TODAY = /,? ?\b(?:(?:just|only) )?(?:for )?today(?: only)?\b/i;
const BY_THE_CLOCK = /\b(?:take|pills?|tablets?|capsules?|medicines?|medications?|meds?|dos(?:e|es|age)|antibiotics?|insulin|inhaler|ibuprofen|tylenol|acetaminophen|paracetamol|advil|aspirin|amoxicillin|eye ?drops|ear ?drops|baby|newborn|bottle|breastfeed|nurse|pump)\b/i;
export const MOST_TIMES = 48;
const minutesOf = (raw, after = -1) => { const c = parseClock(raw); if (!c) return null; const at = c.hour * 60 + c.minute; return !c.explicit && at <= after && at < 720 ? at + 720 : !c.explicit && after < 0 && c.hour >= 1 && c.hour <= 5 ? at + 720 : at; };
function steps(from, to, gap) { const times = []; for (let at = from; at <= Math.min(to, 1439); at += gap) times.push(at); return times; }
/** All of a day at this step, going through `at`. */
const wholeDay = (at, gap) => Array.from({ length: 1440 / gap }, (_, i) => (at + i * gap) % 1440).sort((a, b) => a - b);
/**
 * "Every 2 hours from 9 to 5": the sentence without it, and the times of a day.
 * @returns {{ rest: string, times?: number[], gap: number, guess?: boolean, today?: boolean, tooOften?: boolean } | null}
 */
function readGap(text, now) {
  const m = GAP.exec(text); if (!m) return null;
  const amount = (m[1] ?? "").toLowerCase(), hours = /^h/i.test(m[2]), base = !amount ? 1 : amount === "other" || /^couple/.test(amount) ? 2 : amount === "few" ? 3 : /^half/.test(amount) ? .5 : /^quarter/.test(amount) ? .25 : many(amount);
  const gap = Math.round((base + (m[3] ? .5 : 0)) * (hours ? 60 : 1)); let rest = text.replace(m[0], " "), found;
  const cut = pattern => { found = pattern.exec(rest); if (found) rest = rest.replace(found[0], " "); return found; };
  // "Every 8 hours" and "every 12 hours" have had their own hours for longer.
  const span = cut(FROM_TO), till = !span && cut(TILL), from = !span && cut(FROM), work = !span && cut(WORK), day = cut(BY_DAY), round = cut(ROUND), lasts = !span && !till && cut(LASTS), long = lasts && (lasts[1] ? many(lasts[1]) : lasts[2] ? /few/i.test(lasts[2]) ? 3 : 2 : 1), today = cut(TODAY);
  if ((gap === 480 || gap === 720) && !(span || till || from || work || day || round || lasts)) return null;
  rest = squeeze(rest); const minute = now.getHours() * 60 + now.getMinutes(), even = 1440 % gap === 0;
  if (gap < 5 || gap > 1440) return { rest, gap, tooOften: gap < 5 };
  const made = (times, more = {}) => ({ rest, gap, ...(times.length > MOST_TIMES ? { tooOften: true } : { times }), ...(today ? { today: true } : {}), ...more });
  if (span) { const start = minutesOf(span[1]), end = start === null ? null : minutesOf(span[2], start); return start === null || end === null ? null : end > start ? made(steps(start, end, gap)) : even ? made(wholeDay(start, gap).filter(at => at >= start || at <= end)) : null; }
  if (long) return made(steps(minute + gap, minute + long * 60, gap), { today: true });
  const start = from ? minutesOf(from[1]) : null;
  if (till) { const end = minutesOf(till[1], start ?? (DAYS_IN.test(rest) ? 540 : minute)); return end === null ? null : start === null && !DAYS_IN.test(rest) ? made(steps(minute + gap, end, gap), { today: true }) : made(steps(start ?? 540, end, gap)); }
  if (work) return made(steps(start ?? 540, 1020, gap));
  const clocked = !day && gap >= 180 && even && BY_THE_CLOCK.test(rest);
  if (round && even || clocked) return made(wholeDay(start ?? Math.ceil((minute + gap) / 5) * 5 % 1440, gap), round ? {} : { guess: true });
  // "Check the oven every 10 minutes" is for now, "stretch every hour" for every day.
  if (gap < 30 && start === null && !day) return made(steps(minute + gap, minute + 120, gap), { today: true, guess: true });
  return made(steps(start ?? 540, 1260, gap), day || start !== null ? {} : { guess: true });
}
/** "From 8 to 6", "only until 8", "during work", said right after she took on one that comes many times a day: its times, or null. */
export function otherHours(text, times) {
  const gap = gapOf(times) || (times.length > 2 ? times[1] - times[0] : 0); if (!gap) return null;
  const said = flat(text).replace(/[.!?]+$/, "").replace(/^(?:(?:no|oh|ok|okay|actually|and|but|only|just|please|make (?:it|that)|do (?:it|that)|change (?:it|that)(?: to)?|between hours)[, ]+)*/i, "").replace(/(?:,? (?:only|please|instead|then))+$/i, "");
  if (!new RegExp(`^(?:${[FROM_TO, TILL, FROM, WORK, BY_DAY, ROUND].map(each => each.source.replace(/^,\? \?/, "")).join("|")})$`, "i").test(said)) return null;
  const read = readGap(`every ${gap} minutes ${/^(?:until|till?) /i.test(said) ? `from ${clock(times[0])} ` : ""}${said}`.replace(/from (\S+ [ap]m) (until|till?) /i, "from $1 to "), new Date(2026, 0, 1, 12));
  return read?.times?.length ? read.times : null;
}

// ---- the whole sentence ----
const TIMES_A_WEEK = new RegExp(`,? ?\\b(?:(twice|thrice)|(\\d|two|three|four|five|six) ?(?:times|x)) (?:a|per|each|every) week\\b`, "i");
const NEW_FORMS = new RegExp([`\\b(?:every|each) (?:other|second|2nd|third|3rd|fourth|4th|first|1st|last|two|2|bi)\\b`, `\\b(?:every|each) (?:${COUNT} )?(?:weeks?|months?|years?|days(?! a (?:week|month|year)\\b))\\b`, `\\b(?:every|each) ${MONTH}\\b`, `\\b(?:every|each) \\d{1,2}(?:st|nd|rd|th)\\b`].join("|"), "i");
const ON_DAYS = new RegExp(`,? ?\\b(?:on|each|every) (${DAY_LIST})${PART}(?=$|,| )`, "i"), ON_NTH = new RegExp(`,? ?\\b(?:on )?the (first|1st|second|2nd|third|3rd|fourth|4th|last) (${FULL})(?=$|,| )`, "i"), ON_LAST = /,? ?\b(?:on |at )?the (?:last(?: day)?|end)(?: of (?:it|the month))?(?=$|,| at | to )/i, ON_DATES = new RegExp(`,? ?\\b(?:on (?:the )?|the )(${DATES})(?=$|,| (?:at|to|about|for|that|in the)\\b)`, "i");
const NTHS = { first: 1, "1st": 1, second: 2, "2nd": 2, third: 3, "3rd": 3, fourth: 4, "4th": 4, last: -1 };
const YEAR_DAY = new RegExp(`,? ?\\b(?:on |for )?((?:the )?(?:${MONTH}\\.? \\d{1,2}(?:st|nd|rd|th)?|\\d{1,2}(?:st|nd|rd|th)? (?:of )?${MONTH})\\b|${FIXED_DAY}(?=$|,| (?:at|to)\\b))`, "i");
const datesIn = words => [...new Set((words.match(new RegExp(DATE, "gi")) ?? []).map(digit))].filter(day => day >= 1 && day <= 31).sort((a, b) => a - b);

/**
 * What comes back in another way than on days of the week, or null: the sentence
 * with plain days in it, which the older rules read, and what goes with it.
 * `ask` is what she has to ask for: "month", "week", "days" or "date".
 * @returns {{ sentence: string, rule?: object, from?: Date, times?: number[], ask?: string, count?: number, unsure?: boolean, guess?: boolean, today?: boolean, tooOften?: boolean, end?: object } | null}
 */
export function readRepeat(text, now) {
  let [said, unsure] = plainWords(flat(text)), from = null;
  const start = START.exec(said), first = start && startDay(start[1], now);
  const put = (rest, days, atStart) => { const plain = squeeze(rest); return AT_HEAD.test(plain) ? plain.replace(AT_HEAD, `$& ${days}`) : atStart ? `${days} ${plain}` : `${plain} ${days}`; };
  const gap = readGap(said, now);
  if (gap) {
    const { rest: left, ...found } = gap, rest = first ? squeeze(left.replace(start[0], " ")) : left; if (first > dayOf(now)) from = first;
    return { ...found, sentence: DAYS_IN.test(rest) ? rest : put(rest, "every day", !GAP.exec(said).index || !/^(?:tell|give|show|read)\b/i.test(rest)), ...(from ? { from } : {}) };
  }
  const often = TIMES_A_WEEK.exec(said);
  if (often) {
    const rest = said.replace(often[0], " "), days = ON_DAYS.exec(rest), count = often[1] ? /twice/i.test(often[1]) ? 2 : 3 : many(often[2]);
    if (days && namedDays(days[1]).length) return { sentence: put(rest.replace(days[0], " "), `${listed(namedDays(days[1]))} ${days[2] ?? ""}`, false) };
    return RINGS.test(rest) ? { sentence: put(rest, "every day", false), ask: "days", count } : null;
  }
  if (first && (NEW_FORMS.test(said) || DAYS_IN.test(said))) { said = squeeze(said.replace(start[0], " ")); from = first; }
  if (!NEW_FORMS.test(said) && !/ of every month\b/i.test(said)) return from ? { sentence: said, from } : null;
  const begins = new RegExp(`^(?:on )?(?:the )?(?:every|each|\\d|first|last)`, "i").test(said);
  const twice = new RegExp(`,? ?\\b(?:(?:on )?the (${DATE}(?:(?:,? (?:and|&) |, )(?:the )?${DATE})+) of ${EACH} month|(?:monthly|${EACH} month) on the (${DATE}(?:(?:,? (?:and|&) |, )(?:the )?${DATE})*))(?=$|,| )`, "i").exec(said), once = !twice && new RegExp(`,? ?\\b(?:on )?the (${ORDER}) of ${EACH} month\\b`, "i").exec(said);
  let rule, rest, end = {}, part = "";
  if (twice || once) { rule = { unit: "month", step: 1, on: datesIn((twice ?? once).slice(1).find(Boolean)) }; rest = said.replace((twice ?? once)[0], " "); }
  else {
    // "Every week on tuesday night": the night goes with the hour.
    const night = new RegExp(`\\b${EACH} (?:other |${COUNT} )?weeks?\\b.*\\b${FULL}( (?:in the )?(?:morning|afternoon|evening|night))\\b`, "i").exec(said)?.[2]; if (night) said = said.replace(night, "");
    const read = readEvery(said, now); part = night ?? ""; if (!read) return from ? { sentence: said, from } : null;
    rule = { ...read.rule }; rest = read.rest; if (rule.on) rule.on = [rule.on]; if (read.from && !from && read.from > now) from = read.from;
    if (read.until) end = { until: dayKey(read.until) }; else if (read.lasts) end = { lasts: read.lasts[0] * { day: 1, week: 7, month: 30, year: 365 }[read.lasts[1]] };
  }
  rest = squeeze(rest); let ask; const today = dayOf(now), pull = pattern => { const m = pattern.exec(rest); if (m) rest = squeeze(rest.replace(m[0], " ")); return m; };
  if (rule.unit === "week" && !rule.days) {
    const days = pull(ON_DAYS);
    if (days && namedDays(days[1]).length) { rule.days = namedDays(days[1]); if (days[2]) part = ` ${days[2]}`; }
    else if (from) rule.days = [from.getDay()];
    else if (rule.step > 1) { rule.days = [now.getDay()]; from = dayOf(now, 7 * rule.step); }
    else ask = "week";
  } else if (rule.unit === "month" && !rule.nth && !rule.on) {
    const nth = pull(ON_NTH), last = !nth && pull(ON_LAST), dates = !nth && !last && pull(ON_DATES);
    if (nth) { rule.nth = NTHS[nth[1].toLowerCase()]; rule.days = namedDays(nth[2]); }
    else if (last) rule.on = [31];
    else if (dates && datesIn(dates[1]).length) rule.on = datesIn(dates[1]);
    else if (from) rule.on = [from.getDate()];
    else if (rule.step > 1) { rule.on = [now.getDate()]; from = new Date(now.getFullYear(), now.getMonth() + rule.step, 1); }
    else ask = "month";
  } else if (rule.unit === "year") {
    const named = pull(YEAR_DAY), day = named?.[1].replace(/^the (?=\d)/i, "").replace(/\./, "").replace(/^the 4th of july$/i, "july 4"), date = named && (nextDate(day, now) ?? nextDate(day.replace(/\b29(?:th)?\b/, "28"), now)); // no 29 February next year
    if (date) from = date;
    else if (!from) { if (rule.step > 1) from = new Date(now.getFullYear() + rule.step, now.getMonth(), now.getDate()); else ask = "date"; }
  }
  if (rule.days) rule.days = [...rule.days].sort((a, b) => a - b);
  // Every week on some days needs no rule of its own.
  if (rule.unit === "week" && rule.step === 1 && !ask) return { sentence: put(rest, `${same(rule.days, ALL) ? "every day" : listed(rule.days)}${part}`, begins), ...(from && from > today ? { from } : {}), end };
  if (rule.unit === "day" && rule.step === 1) return { sentence: put(rest, "every day", begins), ...(from && from > today ? { from } : {}), end };
  return { sentence: put(rest, `every day${part}`, begins), ...(ask ? { ask } : { rule: tidyRule(rule) }), ...(from ? { from } : {}), ...(unsure ? { unsure } : {}), end };
}

/** The first day of a rule, not before `from` and with one of its times still ahead. */
export function firstDay(every, from, times, now) {
  const minute = now.getHours() * 60 + now.getMinutes(), start = from && from > now ? dayOf(from) : times.some(time => time > minute) ? dayOf(now) : dayOf(now, 1);
  if (every.unit === "year") { const day = from && dayKey(from) === dayKey(now) && start > dayOf(now) ? new Date(from.getFullYear() + 1, from.getMonth(), from.getDate()) : start; return dayKey(day); }
  const plain = { days: ALL, every: { ...every, step: 1 }, from: dayKey(start) };
  for (let day = start, i = 0; i < 70; day = dayOf(start, ++i)) if (fallsOn(plain, day)) return dayKey(day);
  return dayKey(start);
}

// ---- when the day is missing ----
/** Her question: { kind: "repeat", ask, what, clock, count } */
export function repeatQuestion({ ask, count, look }, thing) {
  if (look) return `On which ${ask === "month" ? "day of the month" : ask === "date" ? "date each year" : "day of the week"} should I do that?`;
  if (ask === "month") return `On which day of the month should I remind you ${thing}?`;
  if (ask === "date") return `On which date each year should I remind you ${thing}?`;
  return ask === "days" ? `Which ${["", "", "two", "three", "four", "five", "six"][count] ?? count} days should I remind you ${thing}?` : `On which day of the week should I remind you ${thing}?`;
}
export const repeatChoices = ({ ask, count }) => ask === "month" ? ["The 1st", "The 15th", "The last day"] : ask === "week" ? ["Monday", "Friday", "Sunday"] : ask !== "days" ? [] : count === 2 ? ["Monday and Thursday", "Tuesday and Friday"] : count === 3 ? ["Monday, Wednesday and Friday"] : [];
const SO = /^(?:(?:um+|uh+|ok|okay|oh|yes|yeah|no|nope|actually|sorry|wait|maybe|let's say|say|how about|just|only|(?:make|change|move|switch|set) (?:it|that)(?: to| for)?|do (?:it|that)|please|always)[, ]+)+/i, NOW = /(?:,? (?:please|thanks|thank you|instead|then|is fine|is good|works|would be (?:great|good)|of (?:the|every|each) month|every (?:month|week|year)|each (?:month|week|year)))+$/i;
const AT_END = new RegExp(`,? (?:at |@ ?)(${TIME})$`, "i");
/** The days in an answer as the words the rules read, with the hour if one was said: "the 5th at 10", "mondays and fridays". */
export function daysSaid(ask, text) {
  let said = flat(text).replace(/[.!?]+$/, "").replace(SO, "").replace(NOW, "").trim(); const at = AT_END.exec(said); if (at) said = said.slice(0, at.index).replace(NOW, "").trim();
  const clocked = at ? ` at ${at[1]}` : ""; if (!said || said.length > 70) return "";
  if (ask === "month") {
    const nth = new RegExp(`^${ON_NTH.source.replace(/^,\? \?\\b/, "").replace(/\(\?=\$\|,\| \)$/, "").replace("the ", "(?:the )?")}$`, "i").exec(said); if (nth) return `on the ${nth[1]} ${nth[2]} of every month${clocked}`;
    if (/^(?:on |at )?(?:the )?(?:last(?: day)?|end)$/i.test(said)) return `on the last day of every month${clocked}`;
    const dates = new RegExp(`^(?:on )?(?:the )?(${DATES})$`, "i").test(said) ? datesIn(said) : []; return dates.length ? `on the ${dates.map(th).join(" and the ")} of every month${clocked}` : "";
  }
  if (ask === "date") { const date = new RegExp(`^${YEAR_DAY.source.replace(/^,\? \?\\b/, "")}$`, "i").exec(said); return date ? `every year on ${date[1].replace(/^the /i, "")}${clocked}` : ""; }
  const plain = plainDays(`remind me ${/^(?:on|every|each|from) /i.test(said) ? said : `on ${said}`} to x`), whole = /^(?:on )?(?:the )?weekends?$/i.test(said) ? WEEKEND : /^(?:on )?week ?days?$/i.test(said) ? WEEKDAYS : /^(?:every day|daily)$/i.test(said) ? ALL : null;
  const words = /^remind me (?:every|on) (.*) to x$/i.exec(plain)?.[1] ?? "", days = whole ?? (words === "weekday" ? WEEKDAYS : new RegExp(`^${DAY_LIST}$`, "i").test(words) ? namedDays(words) : []);
  return days.length ? `${same(days, ALL) ? "every day" : listed(days)}${clocked}` : "";
}
