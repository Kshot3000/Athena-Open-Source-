/**
 * REMIND-WORDS-1: the ways people say a time, read by fixed local rules for
 * reminders, timers and alarms. Pure logic: no DOM, no model, and `now` is
 * always given. Words this can't read stay unread, so she asks instead of
 * setting the wrong day.
 */
import { RegExp } from "./kept-pattern.mjs";
import { nextDate } from "./named-days.mjs";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
// TIMER-SECONDS-1: a length of time may be as short as `short` ("set a timer for 20 seconds"
// did nothing in the chat while the kitchen took it); a time on the clock still needs a minute.
export const LEAD_MS = Object.freeze({ min: MINUTE, short: 5 * 1000, max: 366 * DAY });

const ONES = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const TEENS = ["ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["twenty", "thirty", "forty", "fifty"];
const NUMBER_WORDS = new Map([["a", 1], ["an", 1], ["a couple of", 2],
  ...ONES.map((word, i) => [word, i + 1]), ...TEENS.map((word, i) => [word, i + 10]),
  ...TENS.flatMap((ten, i) => [[ten, 20 + i * 10], ...ONES.map((one, j) => [`${ten}-${one}`, 21 + i * 10 + j])])]);
export const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
export const PART_HOURS = Object.freeze({ morning: 9, afternoon: 14, evening: 19, night: 21 });

const flatten = text => String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
const words = list => list.map(word => word.replace("-", "[\\s-]")).sort((a, b) => b.length - a.length).join("|");
const numbers = (from, to) => words([...NUMBER_WORDS].filter(([word, n]) => !word.startsWith("a") && n >= from && n <= to).map(([word]) => word));

// How long: "20 minutes", "an hour and a half", "2 hours and 15 minutes".
const COUNT = `(?:\\d{1,3}(?:\\.\\d)?|half\\s+an?|${words([...NUMBER_WORDS.keys()])})`;
const UNIT = "(?:seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?)";
const PIECE = `(?:${COUNT}\\s+and\\s+a\\s+half[\\s-]+${UNIT}|(?:${COUNT}[\\s-]+|\\d{1,3})${UNIT}(?:\\s+and\\s+a\\s+half)?)`;
export const SPAN = `(?:${PIECE}(?:(?:,?\\s+and\\s+|,?\\s+)${PIECE})?)`;
// Roughly said: "in about 20 minutes", "in an hour or so", "at about 5", "at 5ish".
const ROUGHLY = "(?:about|around|roughly|approximately|like|maybe)";
const OR_SO = "(?:\\s+or\\s+so\\b)?";
const REL = `(?:in\\s+(?:${ROUGHLY}\\s+)?${SPAN}${OR_SO}|${SPAN}\\s+from\\s+now)`;

// What the clock reads: "5", "5:30pm", "half past six", "quarter to 7", "five thirty".
export const PART = "(?:morning|afternoon|evening|night)";
const MONTHS = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const AP = "[ap]\\.?m\\b\\.?";
const HOUR_SAID = `(?:\\d{1,2}|${numbers(1, 12)})`;
const PAST = `(?:half\\s+past|(?:a\\s+)?quarter\\s+(?:past|to|after|before|till)|(?:\\d{1,2}|${numbers(1, 59)})(?:\\s+minutes?)?\\s+(?:past|to|after|before|till))\\s+${HOUR_SAID}`;
export const CLOCK_WORDS = `(?:(?:noon|midday|midnight|${PAST}|\\d{1,2}[:.]\\d{2}|\\d{1,2}\\s+[0-5]\\d(?!\\s*(?:${MONTHS}|[/.-]))|(?:${numbers(1, 12)})\\s+(?:${numbers(10, 59)})|${HOUR_SAID}(?:\\s+o'?\\s?clock)?)(?:\\s*${AP})?(?:\\s+(?:in\\s+the\\s+(?:morning|afternoon|evening)|at\\s+night))?)`;
// EVERYDAY-TIMES-1: the moments of a day people name where a clock could stand:
// "after lunch", "before bed", "at the end of the day". Each has one hour, and
// she says that hour back when she sets a reminder, so a wrong guess shows at
// once. Not after "by", "until" or "for": "stay until after lunch" and "a table
// for after work" name no time for her to speak up.
const SOON = "(?:(?:right|just|straight)\\s+)?", MEAL_TIME = "(?:\\s?time)?";
const MOMENTS = [
  [`${SOON}before\\s+breakfast`, 7, 0], [`(?:at|around|during|over|with)\\s+breakfast${MEAL_TIME}`, 8, 0], [`${SOON}after\\s+breakfast`, 9, 0],
  [`${SOON}before\\s+lunch${MEAL_TIME}`, 11, 30], [`(?:at|around|during|over)\\s+lunch${MEAL_TIME}`, 12, 0], [`${SOON}after\\s+lunch${MEAL_TIME}`, 13, 0],
  [`${SOON}before\\s+(?:dinner|supper)${MEAL_TIME}`, 17, 0], [`(?:at|around|during|over)\\s+(?:dinner|supper)${MEAL_TIME}`, 18, 0], [`${SOON}after\\s+(?:dinner|supper)${MEAL_TIME}`, 19, 30],
  [`${SOON}before\\s+work`, 7, 30], [`${SOON}after\\s+work`, 17, 30],
  [`${SOON}before\\s+school`, 7, 30], [`${SOON}after\\s+school`, 15, 30],
  [`${SOON}before\\s+(?:bed${MEAL_TIME}|i\\s+go\\s+to\\s+(?:bed|sleep))`, 21, 0], ["at\\s+bed\\s?time|when\\s+i\\s+go\\s+to\\s+bed", 22, 0],
  ["(?:at\\s+)?(?:the\\s+)?end\\s+of\\s+(?:the\\s+|my\\s+)?(?:work\\s?)?day|eod", 17, 0],
];
const NOT_AFTER = "(?<!\\b(?:by|until|till|from|since|for|than|and|or|of|the|a|an|my|our|your)\\s)";
/** "after lunch", "before bed": the words alone, for rules with a grammar of their own. */
export const MOMENT_WORDS = `(?:${MOMENTS.map(([said]) => said).join("|")})`;
const MOMENT = `${NOT_AFTER}\\b${MOMENT_WORDS}\\b`;
const ISH = "(?:[\\s-]?ish\\b)?";
const CLOCK = `(?:(?:at\\s+(?:${ROUGHLY}\\s+)?|around\\s+)${CLOCK_WORDS}${ISH}${OR_SO}|${MOMENT})`;
// Without "at": "tomorrow 3pm", "call mom 5pm", but not "catch the 5pm".
const BARE = `(?<!\\b(?:the|a|an|my|his|her|our|this|that|by|before|until|till|from|for|to|of|after|since|and|or|about)\\s)\\b\\d{1,2}(?:[:.]\\d{2})?\\s*${AP}`;

// Which day.
const NTH = "(?:st|nd|rd|th)";
const HOLIDAY = "(?:christmas(?:\\s+(?:eve|day))?|new\\s+year's?(?:\\s+(?:eve|day))?|halloween|thanksgiving|valentine's\\s+day|mother's\\s+day|father's\\s+day)";
const BEFORE_DATE = "(?<!\\b(?:the|by|before|until|till|from|for|of|since|after|and|or|about)\\s)";
const DATE = `(?:(?:on\\s+)?(?:(?:${WEEKDAYS.join("|")}),?\\s+)?(?:the\\s+)?(?:(?:${BEFORE_DATE})${MONTHS}\\.?\\s+(?:the\\s+)?\\d{1,2}${NTH}?(?![\\d:])(?!\\s*${AP})|\\b\\d{1,2}${NTH}?\\s+(?:of\\s+)?${MONTHS}\\b)(?:,?\\s+20\\d{2})?|on\\s+the\\s+\\d{1,2}(?:${NTH}|(?![\\w:/.-])(?=$|,|\\s+(?:to|about|that|at|around|in|noon|\\d{1,2}(?::\\d{2})?\\s*[ap]\\.?m)\\b))|on\\s+${HOLIDAY})`;
const WEEKEND = "(?:this|(?:on|at|over|during)\\s+the)\\s+weekend";
const NAMED_DAY = `(?:today|tonight|${WEEKEND}|(?:the\\s+)?day\\s+after\\s+tomorrow(?:\\s+${PART})?|tomorrow(?:\\s+${PART})?|this\\s+${PART}|in\\s+the\\s+${PART}|(?:on\\s+)?(?:next\\s+)?(?:${WEEKDAYS.join("|")})(?:\\s+${PART})?)`;
const WHICH = `(?:first\\s+thing\\s+)?(?:${DATE}|${NAMED_DAY})`;
export const TIME = `(?:${REL}|${WHICH}(?:,?\\s+(?:${CLOCK}|${BARE}|noon|midday|midnight))?|(?:${CLOCK}|${BARE})(?:,?\\s+${WHICH})?)`;

// BY-HAND-1: a day in figures, "dentist 1/15 at 2:30", was no day at all: the reminder came today.
const MONTH_LIST = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const FIGURES = /(?<![\w/.:$€£%+*-])(on |by |before |until |due |for |from |since )?(\d{1,2})([/-])(\d{1,2})(?:\3(20\d{2}|\d{2}))?(?![\d/%]|[-.,:]\d| ?(?:cups?|tsp|tbsp|teaspoons?|tablespoons?|lbs?|pounds?|oz|inch(?:es)?|miles?|hours?|split|price|off)\b)/gi;
const A_HALF = /^(?:1\/[2-9]|2\/3|3\/4|3\/8|5\/8|7\/8)$/, USED = /\b(?:take|add|use|eat|drink|pay|give|mix|pour|cut|need|size|drill|order|buy|another|only|about|and|cook|bake|read|the|a|my|our|this|that)\s$/i;
let dayAhead = null; const dayIsFirst = () => dayAhead ??= (() => { try { const order = new Intl.DateTimeFormat(globalThis.navigator?.language || "en-US", { day: "numeric", month: "numeric" }).formatToParts(0).map(({ type }) => type); return order.indexOf("day") < order.indexOf("month"); } catch { return false; } })();
const ENDS = /^\s*(?:$|[,.?!]|@|\d{1,2}(?::\d{2})? ?[ap]m|\d{1,2}:\d{2}|(?:at|to|and|in)\b)/i;
/**
 * "1/15" and "4/15/27" as "January 15" and "April 15, 2027"; halves, prices and page numbers stay.
 * @param led only after "on", "due", "by" and the like: for a sentence that may be about anything  @param sure the sentence asks for a day
 */
export function datesSpelled(text, { dayFirst = dayIsFirst(), led = false, sure = false } = {}) {
  return String(text ?? "").replace(FIGURES, (all, lead = "", first, mark, second, year, at, line) => {
    const before = line.slice(0, at), after = line.slice(at + all.length), half = A_HALF.test(`${first}/${second}`);
    if (!sure) {
      if (/^ (?:an?|of)\b/i.test(after)) return all;
      if (!lead && (led || USED.test(before) || /\d $/.test(before) && half)) return all;
      if (!year && mark === "-" && !(/^(?:on|due) $/i.test(lead) && ENDS.test(after)) || /\b(?:scored?|scores|rated?|rating|graded?|odds)\b/i.test(before)) return all;
      // "On 1/2" and "dentist 1/4 at 3" are days, "by 1/4" and "on 1/2 acre" are parts of something.
      if (!year && half && (lead && !/^(?:on|due) $/i.test(lead) || !ENDS.test(after) || !lead && /^\s*(?:to|and|in)\b/i.test(after))) return all;
    }
    let [month, day] = [Number(first), Number(second)]; if (dayFirst && second <= 12 || month > 12) [month, day] = [day, month];
    if (month < 1 || month > 12 || day < 1 || day > 31) return all;
    return `${lead}${MONTH_LIST[month - 1]} ${day}${year ? `, ${year.length === 2 ? `20${year}` : year}` : ""}`;
  });
}
const ASKS_A_DAY = /^(?:(?:what|which) (?:day|date|weekday)\b|(?:is|was|will) .{0,20}\d\/\d+(?:\/\d+)? (?:be |fall on )?an? (?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|weekday|weekend|holiday)\b|how (?:many (?:days|weeks|months)|long|far)\b.*\b(?:until|till?|before|between|since|from|away|to)\b|(?:days|weeks|months) (?:between|until|till?|since|from)\b|(?:what(?:'s| is) )?\d+ (?:days|weeks|months) (?:from|after|before)\b)/i;
/** A whole sentence with its days in figures written out, for every tool that reads it. */
export const datesHeard = said => /\d[/-]\d/.test(said) ? datesSpelled(said, ASKS_A_DAY.test(said) ? { sure: true } : { led: true }) : said;
const MONTHS_ON = new RegExp(`\\bin\\s+(${COUNT})\\s+(months?|years?)\\b(?:\\s+from\\s+now\\b)?`, "gi");
/** "In 3 months" and "in a year" as the day that is. */
export function monthsOn(text, now) {
  return String(text ?? "").replace(MONTHS_ON, (all, many, unit) => {
    const ahead = numberOf(many) * (/^y/i.test(unit) ? 12 : 1); if (!Number.isInteger(ahead) || ahead < 1 || ahead > 12) return all;
    // From the last day of a month to the last day a shorter one has.
    const day = new Date(now.getFullYear(), now.getMonth() + ahead, now.getDate()); if (day.getDate() !== now.getDate()) day.setDate(0);
    return `on ${MONTH_LIST[day.getMonth()]} ${day.getDate()}, ${day.getFullYear()}`;
  });
}

const whole = source => new RegExp(`^${source}$`, "i");
const MOMENT_FIND = MOMENTS.map(([said, hour, minute]) => [new RegExp(`${NOT_AFTER}\\b(?:${said})\\b`, "g"), `at ${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "am" : "pm"}`]);
const ROUGH_FIND = new RegExp(`\\b(at|in)\\s+${ROUGHLY}\\s+`, "g"), ISH_FIND = /(?<=\d|noon|midday|midnight|clock|[ap]m|[ap]\.m\.|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)[\s-]?ish\b/g;
/** The same moment in the plain words the rules below read: "after lunch" as "at 1:00 pm", "at 5ish" as "at 5". */
export const plainTime = phrase => plain(flatten(phrase).toLowerCase());
function plain(phrase) {
  let p = phrase.replace(ROUGH_FIND, "$1 ").replace(ISH_FIND, "").replace(/\s+or\s+so\b/g, "");
  for (const [find, clock] of MOMENT_FIND) p = p.replace(find, clock);
  return p;
}
const REL_ONLY = whole(REL), WHOLE = whole(TIME), CLOCK_ONLY = whole(`(?:${CLOCK}|${BARE})`), DAY_ONLY = whole(WHICH);
const FIND_CLOCK = new RegExp(`(?:\\b${CLOCK}|${BARE}|\\b(?:noon|midday|midnight)\\b)(?![\\w:])`, "i");
/** "28 December ..." or "5 minutes from now ...", after "a reminder for". */
export const STARTS_WHEN = new RegExp(`^(?:${DATE}|${NAMED_DAY}|${SPAN}\\s+from\\s+now)(?![\\w])`, "i");
export const isWhole = text => WHOLE.test(flatten(text));
/** Only a clock, "at 5", or only a day without a part of it, "on Friday". */
export const isClock = text => CLOCK_ONLY.test(flatten(text));
export const isDay = text => DAY_ONLY.test(flatten(text)) && !new RegExp(`\\b${PART}\\b|\\btonight\\b`, "i").test(text);
/** A day she can't pin down, at the end (or start) of what is asked. */
export const OPEN_DAY = new RegExp(`^(?:on\\s+)?(?:next|this|the\\s+following)\\s+(?:week|weekend|month|year)\\b|\\b(?:(?:next|this|the\\s+following)\\s+(?:week|weekend|month|year)|week\\s+after\\s+next|on\\s+\\d{1,2}[/.-]\\d{1,2}(?:[/.-]\\d{2,4})?|on\\s+the\\s+(?:first|second|third|fourth|last|\\d{1,2})(?:\\s+(?:day|${WEEKDAYS.join("|")}))?(?:\\s+of\\s+[\\w\\s]{1,30})?|on\\s+${HOLIDAY}|${DATE})$`, "i");

/** A bare day and a bare clock as one phrase, or null when either is more. */
export const addDayTo = (day, clock) => (DAY_ONLY.test(day) && !new RegExp(`\\b${PART}\\b|\\btonight\\b`, "i").test(day) && CLOCK_ONLY.test(clock) ? `${day} ${clock}` : null);

const numberOf = raw => {
  const word = raw.toLowerCase().replace(/\s+/g, " ");
  if (/^half an?$/.test(word)) return .5;
  return /^\d/.test(word) ? Number(word) : NUMBER_WORDS.get(word) ?? NUMBER_WORDS.get(word.replace(" ", "-")) ?? NaN;
};

export function atHour(base, hour, minute = 0) {
  const d = new Date(base.getTime());
  d.setHours(hour, minute, 0, 0);
  return d;
}

function addDays(base, days) {
  const d = new Date(base.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

/** Milliseconds in "2 hours and 15 minutes". */
export function spanMs(text) {
  const unitMs = unit => (unit[0] === "s" ? 1000 : unit[0] === "m" ? MINUTE : unit[0] === "h" ? HOUR : unit[0] === "d" ? DAY : 7 * DAY);
  let total = 0;
  for (const [piece] of text.matchAll(new RegExp(PIECE, "gi"))) {
    const [, count, unit] = new RegExp(`^(${COUNT})(?:\\s+and\\s+a\\s+half)?[\\s-]*(${UNIT})`, "i").exec(piece);
    total += (numberOf(count) + (/\band\s+a\s+half\b/i.test(piece) ? .5 : 0)) * unitMs(unit.toLowerCase());
  }
  return Math.round(total);
}

// A bare number word is a clock only where the time ends: not "look at five trees".
const TIME_ENDS = "(?=$|[,.;]|\\s+(?:to|and|or|every|each|on|tell|give|show|read|remind|wake|play|check|open|search|what|who|how|brief|catch)\\b)";
const SPOKEN = new RegExp(`(\\bat\\s+|\\bat\\s+\\d{1,2}(?::\\d{2})?(?: [ap]m)?(?:,|,? and)\\s+)(${PAST}(?:\\s*${AP}|\\s+in\\s+the\\s+(?:morning|afternoon|evening)|\\s+at\\s+night)?\\b|${CLOCK_WORDS}${TIME_ENDS})`, "gi");
/** "At quarter to 8" as "at 7:45", for rules that only read digits. */
export function digitClocks(text) {
  const once = said => said.replace(SPOKEN, (whole, before, words) => {
    const clock = /^\d{1,2}(?:[:.]\d{2})?(?: ?[ap]\.?m\.?)?$|^(?:noon|midday|midnight)$/i.test(words) ? null : parseClock(words);
    if (!clock) return whole;
    const { hour, minute, explicit } = clock;
    return `${before}${explicit ? hour % 12 || 12 : hour}:${String(minute).padStart(2, "0")}${explicit ? hour < 12 ? " am" : " pm" : ""}`;
  });
  return once(once(text));
}

// {hour, minute, explicit} from "at 5", "5:30pm", "17.30", "noon", "half past six".
export function parseClock(raw) {
  let s = plain(flatten(raw).toLowerCase()).replace(/^(?:at|around)\s+/, "");
  const part = /\s+(?:in the (morning|afternoon|evening)|at (night))$/.exec(s);
  if (part) s = s.slice(0, part.index);
  s = s.replace(/(\d)\.(\d{2})/, "$1:$2").replace(/\s*\b([ap])\.?m\.?$|(?<=\d)\s*([ap])\.?m\.?$/, " $1$2m").replace(/\s+o'?\s?clock\b/, "").trim();
  if (s === "noon" || s === "midday") return { hour: 12, minute: 0, explicit: true };
  if (s === "midnight") return { hour: 0, minute: 0, explicit: true };
  const ap = /\s([ap]m)$/.exec(s)?.[1];
  if (ap) s = s.slice(0, -3).trim();
  let hour, minute = 0, padded = false;
  const past = /^(?:(half)|(?:a )?(quarter)|([\w -]+?)(?: minutes?)?) (past|to|after|before|till) ([\w]+)$/.exec(s);
  const digits = /^(\d{1,2})(?:[: ](\d{2}))?$/.exec(s);
  if (digits) {
    hour = Number(digits[1]);
    minute = Number(digits[2] ?? 0);
    padded = digits[1].startsWith("0") && Boolean(digits[2]);
  } else if (past) {
    hour = numberOf(past[5]);
    minute = past[1] ? 30 : past[2] ? 15 : numberOf(past[3]);
    if (/^(?:to|before|till)$/.test(past[4])) {
      if (!minute) return null;
      minute = 60 - minute;
      // "Ten to one pm" is 12:50 in the afternoon.
      hour = hour === 1 ? 12 : hour === 0 ? 23 : hour - 1;
      if (hour === 11 && ap) return minute > 59 ? null : { hour: ap === "pm" ? 11 : 23, minute, explicit: true };
    }
  } else {
    const [first, ...rest] = s.split(" ");
    hour = numberOf(first);
    if (rest.length) minute = numberOf(rest.join(" "));
  }
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour > 23 || minute > 59) return null;
  const half = ap ?? (part ? (part[1] === "morning" || part[2] && (hour === 12 || hour < 5) ? "am" : "pm") : null);
  if (half) {
    if (hour > 12 && !ap) return { hour, minute, explicit: true };
    if (hour < 1 || hour > 12) return null;
    if (half === "pm" && hour < 12) hour += 12;
    if (half === "am" && hour === 12) hour = 0;
    return { hour, minute, explicit: true };
  }
  // A zero-padded clock such as 05:30 specifies a morning time.
  return { hour, minute, explicit: hour === 0 || hour > 12 || padded };
}

/** Days from today to "28 December", "the 1st" or "Christmas Eve", or null. */
function daysToDate(said, now) {
  const text = said.replace(/^on /, "").replace(/^the (?=\d+(?:st|nd|rd|th)?$)/, ""), today = atHour(now, 0);
  const weekday = new RegExp(`^(${WEEKDAYS.join("|")}),? (?=.)`).exec(text);
  const name = (weekday ? text.slice(weekday[0].length) : text).replace(/^the /, "").replace(/\./g, "").replace(/\bsept\b/, "sep")
    .replace(new RegExp(`(${MONTHS}) the (?=\\d)`), "$1 ").replace(/ of (?=[a-z])/, " ");
  let date;
  const nth = /^(\d{1,2})(?:st|nd|rd|th)?$/.exec(name);
  if (nth) {
    const day = Number(nth[1]);
    for (let ahead = 0; !date && ahead < 3; ahead++) {
      const tried = new Date(now.getFullYear(), now.getMonth() + ahead, day);
      if (tried.getDate() === day && tried >= today) date = tried;
    }
  } else date = nextDate(name, now);
  if (!date || weekday && date.getDay() !== WEEKDAYS.indexOf(weekday[1])) return null;
  return Math.round((atHour(date, 12) - atHour(now, 12)) / DAY);
}

/** Resolve a time phrase against `now` (local). Returns {due, reason}. */
export function resolveTime(phrase, now) {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) throw new Error("now must be a Date");
  const p = plain(flatten(phrase).toLowerCase());
  // "This weekend" is the Saturday, or the Sunday once Saturday's hour has gone by.
  const weekend = new RegExp(`\\b${WEEKEND}\\b`).exec(p);
  if (weekend) {
    const days = now.getDay() === 6 ? ["today", "tomorrow"] : now.getDay() === 0 ? ["today"] : ["saturday", "sunday"];
    for (const day of days) {
      const found = resolveTime(`${p.slice(0, weekend.index)}${day}${p.slice(weekend.index + weekend[0].length)}`, now);
      if (found.reason === "ok") return found;
    }
    return { due: null, reason: "which_day" };
  }
  if (REL_ONLY.test(p)) {
    const lead = spanMs(p);
    if (!Number.isFinite(lead) || lead <= 0) return { due: null, reason: "bad_time" };
    if (lead < LEAD_MS.short) return { due: null, reason: "too_soon" };
    return lead > LEAD_MS.max ? { due: null, reason: "too_far" } : { due: new Date(now.getTime() + lead), reason: "ok" };
  }

  const clockMatch = FIND_CLOCK.exec(p);
  const clock = clockMatch ? parseClock(clockMatch[0]) : null;
  if (clockMatch && !clock) return { due: null, reason: "bad_time" };
  const dayPart = flatten(clockMatch ? `${p.slice(0, clockMatch.index)} ${p.slice(clockMatch.index + clockMatch[0].length)}` : p)
    .replace(/^,|,$/g, "").trim().replace(/^first thing /, "");

  let day = null, part = null, weekday = false, next = false;
  if (dayPart) {
    const named = dayPart.replace(/^on /, "");
    let m;
    if (named === "today") day = 0;
    else if (named === "tonight") { day = 0; part = "night"; }
    else if ((m = named.match(/^((?:the )?day after )?tomorrow(?: (\w+))?$/))) { day = m[1] ? 2 : 1; part = m[2] ?? null; }
    else if ((m = named.match(/^this (\w+)$/))) { day = 0; part = m[1]; }
    // "In the morning" is the next one there is.
    else if ((m = named.match(/^in the (\w+)$/))) { day = 0; part = m[1]; next = true; }
    else if ((m = named.match(/^(next )?(\w+day)(?: (\w+))?$/)) && WEEKDAYS.includes(m[2])) {
      // "Monday" on a Monday is today if the time is still ahead, else a
      // week on; "next Monday" is never today.
      day = (WEEKDAYS.indexOf(m[2]) - now.getDay() + 7) % 7;
      if (m[1] && day === 0) day = 7;
      weekday = day === 0;
      part = m[3] ?? null;
    } else {
      day = daysToDate(dayPart, now);
      if (day === null) return { due: null, reason: "which_day" };
    }
  }
  const settle = (hour, minute) => {
    const result = check(atHour(addDays(now, day), hour, minute), now);
    return result.reason === "past" && (weekday || next) ? check(atHour(addDays(now, day + (next ? 1 : 7)), hour, minute), now) : result;
  };

  if (clock) {
    let { hour } = clock;
    // The night runs on past midnight: "tonight at 12", "tonight at 1".
    const small = !clock.explicit && part === "night" && (hour === 12 || hour < 5);
    if (small || day === 0 && clock.explicit && hour === 0 && !weekday) { day += 1; hour %= 12; return settle(hour, clock.minute); }
    // A bare "at 5" in the evening part or "tonight" means 5 pm.
    if (!clock.explicit && hour < 12 && (part === "evening" || part === "night" || part === "afternoon")) hour += 12;
    if (day === null) {
      // No day named: the next time the clock reads that, today or
      // tomorrow. A bare hour takes whichever of am/pm comes first.
      const options = clock.explicit || hour >= 12 ? [hour] : [hour, hour + 12];
      for (const offset of [0, 1]) {
        for (const h of options) {
          const d = atHour(addDays(now, offset), h, clock.minute);
          if (d - now >= LEAD_MS.min) return check(d, now);
        }
      }
      return { due: null, reason: "bad_time" };
    }
    if (!clock.explicit && hour < 12 && part === null) {
      // "tomorrow at 5": a waking-hours reading, 5 am is rarely meant.
      // Take pm for 1-6, am for 7-11.
      if (hour >= 1 && hour <= 6) hour += 12;
      // "today at 9" said at noon means 9 pm.
      // "Saturday at 10", on a Saturday at 11, is next Saturday morning; at 7, 8 and 9 it can be tonight.
      else if (day === 0 && !(weekday && hour >= 10) && atHour(now, hour, clock.minute) - now < LEAD_MS.min) hour += 12;
    }
    return settle(hour, clock.minute);
  }
  if (day === null) return { due: null, reason: "bad_time" };
  const hour = part ? PART_HOURS[part] : 9;
  if (hour === undefined) return { due: null, reason: "bad_time" };
  return settle(hour, 0);
}

function check(due, now) {
  const lead = due - now;
  if (lead < LEAD_MS.min) return { due: null, reason: "past" };
  if (lead > LEAD_MS.max) return { due: null, reason: "too_far" };
  return { due, reason: "ok" };
}

// ---- Days and hours in other words ----
const WEEKDAY = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"], DAY_AHEAD = "(?:a|one|two|three|four|five|six|\\d{1,2})";
const AFTER_DAY = new RegExp(`\\b(?:on |for )?(${DAY_AHEAD}) (week|month)s? (?:from|after) (?:(now|today|tomorrow)|(?:(next|this) )?(${WEEKDAY.join("|")}))\\b`, "gi");
const HOUR_WORD = "(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)", WORD_HOURS = new RegExp(`\\bfrom ${HOUR_WORD}( thirty| fifteen| forty[- ]five)? (to|until|till) ${HOUR_WORD}( thirty| fifteen| forty[- ]five)?\\b(?! (?:past|minutes|hours|days|people|dollars|percent|months|weeks|years|thirty|fifteen|forty))`, "gi");
const FROM_PAST = new RegExp(`\\b(from|to|until|till) (?=(?:half|a quarter|quarter|\\S+ past|\\S+ minutes)\\b)(${PAST})\\b`, "gi"), DAYS_AT = new RegExp(`\\b(${DAY_AHEAD}) days? from (?:now|today)\\b`, "gi"), IN_DAYS_AT = new RegExp(`\\bin (${DAY_AHEAD}) (day|week)s?(?=,? at (?:\\d|noon|midnight|half|quarter|(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\\b))`, "gi");
const DAY_TO_DAY = /\b(?:from )?the (\d{1,2})(?:st|nd|rd|th) (?:to|through|thru|until|till|-|–) (?:the )?(\d{1,2})(?:st|nd|rd|th)\b(?! (?:of )?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|floor|grade|street))/gi;
const ENDS_HOUR = "(?=$|[,.]| (?:to|on|and|tomorrow|today|tonight|sharp|every|each|this|next|until|till|with|for|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\\b)";
const SHIP_RANGE = /(?<![\d:/-])(?:from |at )?\b([01]\d|2[0-3])([0-5]\d) ?(?:to|-|–|until|till) ?([01]\d|2[0-3])([0-5]\d)\b(?![-/:]?\d)/gi, NEAR_DAY = new RegExp(`\\b(?:today|tomorrow|tonight|${WEEKDAY.join("|")})\\b`, "i");
// "For 2026" and "until 1960" are years: only "at" and an alarm's "for" take an hour that looks like one.
const SHIP_HOUR = new RegExp(`\\b(?:(at|for|from|until|till) (0\\d)([0-5]\\d)|(at|alarm for) (1\\d|2[0-3])([0-5]\\d))(?: ?(?:hours|hrs))?${ENDS_HOUR}`, "gi");
/** SAID-RIGHT-1: "two weeks from monday", "the 10th to the 14th", "at 1430" and "at quarter to 10" as the days and hours the readers know. */
export function whenSaid(text, now) {
  const given = String(text ?? ""); if (given.length > 400) return given; const named = day => `${MONTH_LIST[day.getMonth()]} ${day.getDate()}`;
  return digitClocks(given.replace(FROM_PAST, (all, word, words) => { const clock = parseClock(words); return clock ? `${word} ${clock.hour}:${String(clock.minute).padStart(2, "0")}` : all; }).replace(WORD_HOURS, (all, a, past, to, b, late) => { const on = word => (!word ? "" : /thirty/i.test(word) ? ":30" : /fifteen/i.test(word) ? ":15" : ":45"); return `from ${SMALL[a.toLowerCase()]}${on(past)} ${to} ${SMALL[b.toLowerCase()]}${on(late)}`; }).replace(/\bfrom (\d{1,2}(?::\d{2})?) (to|until|till) midnight\b/gi, "from $1 pm $2 midnight")
    // "Two days from now at noon", "in two days at noon": that day, at noon.
    .replace(DAYS_AT, "in $1 days").replace(IN_DAYS_AT, (all, many, unit) => { const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + numberOf(many) * (/^w/i.test(unit) ? 7 : 1)); return `on ${named(day)}, ${day.getFullYear()}`; }).replace(AFTER_DAY, (all, many, unit, from, which, weekday) => {
    const count = numberOf(/^a$/i.test(many) ? "one" : many), day = new Date(now.getFullYear(), now.getMonth(), now.getDate()); if (!(count > 0)) return all;
    if (/tomorrow/i.test(from ?? "")) day.setDate(day.getDate() + 1); if (weekday) day.setDate(day.getDate() + ((WEEKDAY.indexOf(weekday.toLowerCase()) - day.getDay() + 7) % 7 || 7));
    if (/^w/i.test(unit)) day.setDate(day.getDate() + 7 * count); else { const date = day.getDate(); day.setMonth(day.getMonth() + count); if (day.getDate() !== date) day.setDate(0); }
    return `on ${named(day)}, ${day.getFullYear()}`;
  }).replace(DAY_TO_DAY, (all, first, last) => {
    const from = new Date(now.getFullYear(), now.getMonth(), now.getDate()); if (+first > 31 || +last > 31 || !+first || !+last) return all;
    if (+first < from.getDate()) from.setMonth(from.getMonth() + 1, +first); else from.setDate(+first); const to = new Date(from.getFullYear(), from.getMonth() + (+last < +first ? 1 : 0), +last);
    return from.getDate() === +first && to.getDate() === +last ? `from ${named(from)} to ${named(to)}` : all;
  }).replace(SHIP_RANGE, (all, a, b, c, d) => a[0] === "0" || NEAR_DAY.test(given) ? `from ${a}:${b} to ${c}:${d}` : all).replace(SHIP_HOUR, (all, word, a, b, late, c, d) => `${word ?? late} ${a ?? c}:${b ?? d}`));
}

// ---- Number words ----
export const SMALL = Object.fromEntries("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ").map((word, n) => [word, n]));
const ROUND = Object.fromEntries("twenty thirty forty fifty sixty seventy eighty ninety".split(" ").map((word, n) => [word, (n + 2) * 10]));
const BIG = { hundred: 100, thousand: 1e3, grand: 1e3, million: 1e6, billion: 1e9 };
const isNumber = word => word in SMALL || word in ROUND || word in BIG;
export const plainNumber = value => String(Number(value.toPrecision(15)));

/** "One hundred and twenty five" as 125; two numbers that only stand side by side stay two. */
export function wordsToFigures(text) {
  const words = text.replace(/\b([a-z]+)-(?=[a-z])/g, (all, first) => (first in ROUND ? `${first} ` : all)).split(" "), out = [];
  for (let i = 0; i < words.length;) {
    const bareWord = word => /^([a-z]+)[,;:?!.]?$/.exec(word ?? "")?.[1] ?? "", start = i, digits = /^([$€£]?)(\d[\d,]*(?:\.\d+)?)$/.exec(words[i]);
    let total = 0, part = 0, last = "", tail = "", sign = "";
    if (digits && bareWord(words[i + 1]) in BIG) { sign = digits[1]; part = Number(digits[2].replaceAll(",", "")); last = "figure"; i++; }
    else if (words[i] === "a" && bareWord(words[i + 1]) in BIG) { part = 1; last = "figure"; i++; }
    else if (!isNumber(bareWord(words[i])) || bareWord(words[i]) in BIG) { out.push(words[i++]); continue; }
    for (; !tail && i < words.length; i++) {
      const word = bareWord(words[i]);
      if (word === "and" && last in BIG && (bareWord(words[i + 1]) in SMALL || bareWord(words[i + 1]) in ROUND)) continue;
      if (word in BIG && last) { if (word === "hundred") part *= 100; else { total += part * BIG[word]; part = 0; } }
      else if (word in ROUND && (!last || last in BIG)) part += ROUND[word];
      else if (word in SMALL && (!last || last in BIG || last in ROUND && SMALL[word] > 0 && SMALL[word] < 10)) part += SMALL[word];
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

const NUMBERS = new RegExp(`\\b(?:${[...Object.keys(SMALL), ...Object.keys(ROUND), ...Object.keys(BIG)].join("|")})\\b`, "gi");
/**
 * SAID-RIGHT-1: a sentence as it was said, with numbers of several words in figures: "twelve hundred" is 1200, "a hundred and
 * twenty" 120, "7 and a half" 7.5. A word alone ("two", "the blue one") stays, the tools read that themselves.
 */
export function saidFigures(text) {
  const given = String(text ?? ""); if (given.length > 500 || !/\b(?:hundred|thousand|grand|million|(?:twen|thir|for|fif|six|seven|eigh|nine)ty|and (?:a|one|three) (?:half|quarters?)|[½¼¾])\b|[½¼¾]|\d ?k\b/i.test(given)) return given;
  // Word by word, so that the letters of every other word stay as they are.
  const run = /(?<![\p{L}\d.'-])(?:(?:an?|[$€£]?\d[\d,]*(?:\.\d+)?)(?= (?:hundred|thousand|grand|million)\b)|(?:NUM))(?:(?: and | |-)(?:NUM))*(?![\p{L}'-])/giu, form = new RegExp(run.source.replaceAll("NUM", NUMBERS.source.slice(5, -3)), "giu");
  return given.replace(form, all => {
    const words = all.toLowerCase().split(/[ -]/); if (words.length < 2 || words.every(word => word in SMALL)) return all;
    // "Two and twenty" and "one or two" are no single number.
    const figure = wordsToFigures(words.join(" ")); return /^[$€£]?[\d.]+$/.test(figure) ? figure : all;
  }).replace(/(\d) ?([½¼¾])/g, (_, whole, part) => `${whole}.${{ "½": "5", "¼": "25", "¾": "75" }[part]}`)
    .replace(/(?<![\d.,:/])(\d[\d,]{0,7}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) and (?:a half|1\/2)\b(?! past)/gi, (_, whole) => `${SMALL[whole.toLowerCase()] ?? whole}.5`)
    .replace(/(?<![\d.,:/])(\d[\d,]{0,7}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) and (a|one|three) quarters?\b(?! (?:past|to|of))/gi, (_, whole, top) => `${SMALL[whole.toLowerCase()] ?? whole}.${/three/i.test(top) ? "75" : "25"}`);
}

const UP_TO_19 = "(?:ten|eleven|twelve|\\w{3,5}teen)", ROUNDS = "(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)", DIGIT = "(?:one|two|three|four|five|six|seven|eight|nine)";
const LOW = `(?:${UP_TO_19}|${ROUNDS}(?:[ -]${DIGIT})?)`, HEARD_CLOCK = `(?:${DIGIT}|ten|eleven|twelve)`, MINUTES = `(?:(?:oh|o) ${DIGIT}|ten|fifteen|(?:twenty|thirty|forty|fifty)(?:[ -]${DIGIT})?)`;
const YEAR = new RegExp(`\\b(nineteen|twenty)[ -](?:(oh|o) (${DIGIT})|(${LOW}))(?! ?(?:dollars|percent|minutes|hours|pounds|people|point|hundred|thousand|vision))\\b`, "gi");
const CLOCKED = new RegExp(`\\b(${HEARD_CLOCK}) (${MINUTES})(?= ?(?:[ap]\\.? ?m\\b|tonight\\b|in the (?:morning|afternoon|evening)\\b|to ${HEARD_CLOCK}\\b))|(?<=\\b(?:at|by|from|until|till|my|after|before) )(${HEARD_CLOCK}) (${MINUTES})(?! (?:dollars|percent|minutes|pounds|people|miles|hundred|thousand|point|${DIGIT})\\b)\\b`, "gi");
const POINTS = new RegExp(`\\b(${LOW}|zero|${DIGIT}) point ((?:(?:zero|oh|${DIGIT})\\b ?)+|${LOW})(?![a-z])`, "gi");
const MEASURED = "[ap]\\.? ?m\\b|percent|degrees|dollars?|bucks|cents|bpm|beats|pixels|pieces?|pounds?|lbs?|ounces?|oz|grams?|kilos?|kg|miles?|kilometers?|km|feet|foot|inches|inch|gallons?|liters?|mpg|mph|years?[ -]olds?|months?[ -]olds?|weeks?[ -]olds?|calories|reps|steps|people";
const COUNTED = new RegExp(`\\b(${LOW}|${DIGIT})(?=[ -](?:${MEASURED})\\b)`, "gi"), LAST = new RegExp(`(?<=\\b(?:to|at|above|below|over|under|number) )(${LOW})(?= (?:this|today|tonight|tomorrow|please)\\b|[.?!]*$)`, "gi");
const MONTHLY = new RegExp(`(?<=\\b(?:january|february|march|april|may|june|july|august|september|october|november|december) )(${LOW}|${DIGIT})(?! (?:times|people|dollars|minutes|hours|days|hundred|of|more|person)\\b)\\b`, "gi");
// "Play Twenty One Pilots" and a movie called "Nineteen Seventeen" are names.
const NAMES = /["“”]|\b(?:play|song|band|movie|film|album|called|named|titled|lyrics|watch|book|read|spell|say|word|words|translate)\b/i;
// "March third", "the twenty first of June".
const ORDINALS = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12, twentieth: 20, thirtieth: 30, ...Object.fromEntries("thir four fif six seven eigh nine".split(" ").map((word, n) => [`${word}teenth`, n + 13])) };
const MONTH_NAMES = "january|february|march|april|may|june|july|august|september|october|november|december", NTH_SAID = `(?:(?:(twenty|thirty)[ -])?(${Object.keys(ORDINALS).join("|")}))`;
const MONTH_NTH = new RegExp(`\\b(${MONTH_NAMES}) (?:the )?${NTH_SAID}\\b(?! (?:of|time|half|week|quarter|one))`, "gi"), NTH_MONTH = new RegExp(`\\b(?:the )?${NTH_SAID} of (${MONTH_NAMES})\\b`, "gi");
const dayOf = (tens, low) => (tens ? { twenty: 20, thirty: 30 }[tens.toLowerCase()] : 0) + ORDINALS[low.toLowerCase()];
// "One eighty over one ten" from a blood pressure cuff.
const ROUND_CUFF = new RegExp(`(?<=\\bhundred )over one (${LOW})\\b`, "gi");
const CUFF = new RegExp(`(?<!hundred )(?<!hundred and )\\b(?:(an?|one|two)(?: hundred(?: and)?)? )?(?:(?:oh|o) (${DIGIT})|(${LOW})) over (?:(an?|one)(?: hundred(?: and)?)? )?(?:(?:oh|o) (${DIGIT})|(${LOW}))\\b`, "gi"), cuffed = (hundred, oh, low) => String((hundred ? (SMALL[hundred.toLowerCase()] ?? 1) * 100 : 0) + Number(asFigure(oh ?? low)));
export const datesInFigures = text => String(text ?? "").replace(ROUND_CUFF, (all, low) => `over ${100 + Number(asFigure(low))}`).replace(CUFF, (all, a, b, c, d, e, f) => `${cuffed(a, b, c)} over ${cuffed(d, e, f)}`).replace(MONTH_NTH, (all, month, tens, low, at, whole) => (dayOf(tens, low) < 32 && !(month === "may" && /^ (?!at|is|was|and|for|to|in|until|nineteen|twenty|\d)[a-z]/i.test(whole.slice(at + all.length))) ? `${month} ${dayOf(tens, low)}` : all)).replace(NTH_MONTH, (all, tens, low, month) => (dayOf(tens, low) < 32 ? `${month} ${dayOf(tens, low)}` : all));
const asFigure = words => wordsToFigures(words.toLowerCase().replace(/-/g, " "));
// FIGURES-HEARD-2: numbers that are only numbers because of what stands beside them.
// "Two thirds plus one sixth" (but "two thirds of a cup" stays), "I'm five ten", "the rent is eighteen fifty", "Llama three".
const PARTS = { hal: 2, third: 3, quarter: 4, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, twelfth: 12, sixteenth: 16, twentieth: 20, twenty: 24 };
const FRACTION = `(an?|${DIGIT}|${UP_TO_19})[ -](hal(?:f|ves)|(?:third|quarter|fourth|fifth|sixth|seventh|eighth|ninth|tenth|twelfth|sixteenth|twentieth|twenty[ -]fourth)s?)`, SUM = "plus|\\+|minus|times|divided by|over";
const FRACTIONS = new RegExp(`\\b${FRACTION} (${SUM}) ${FRACTION}\\b`, "gi"), SIMPLER = new RegExp(`(?<=\\b(?:simplify|reduce) )${FRACTION}\\b`, "gi");
const parted = (top, under) => `${/^an?$/i.test(top) ? 1 : asFigure(top)}/${PARTS[/^(?:hal|twenty)/i.exec(under)?.[0].toLowerCase() ?? under.toLowerCase().replace(/s$/, "")]}`;
const TALL = new RegExp(`(?<=\\b(?:i'?m|i am|s?he'?s|s?he is|my height is|height(?: is)?) )(four|five|six) (?:foot |feet )?(${DIGIT}|ten|eleven)\\b(?= and\\b|[,.?!]|[ ,.?!]*(?:$|tall\\b|(?:i )?weigh\\b|\\d))`, "gi");
const HOUSED = new RegExp(`(?<=\\b(?:rent|mortgage)(?: is| was| of| payment| to| from| goes up to| went up to)* )(${LOW}) (?:(oh|o) (zero|${DIGIT})|(${LOW}))\\b(?! (?:percent|days|dollars))`, "gi");
const NUMBERED = new RegExp(`(?<=\\b(?:llama|qwen|gemma|phi|chapter|page|channel) )(${LOW}|${DIGIT})\\b`, "gi");
export const besides = text => text.replace(FRACTIONS, (all, a, b, sign, c, d) => `${parted(a, b)} ${sign} ${parted(c, d)}`).replace(SIMPLER, (all, a, b) => parted(a, b))
  .replace(TALL, (all, feet, inches) => `${asFigure(feet)}'${asFigure(inches)}`).replace(HOUSED, (all, top, oh, digit, low) => `${asFigure(top)}${oh ? `0${/zero/i.test(digit) ? 0 : asFigure(digit)}` : asFigure(low)}`)
  .replace(NUMBERED, asFigure);
/**
 * HEARD-FIGURES-1: a whole sentence with its numbers in figures, for the tools: "set the thermostat to seventy", "cancel my three
 * pm", "a metronome at a hundred and twenty bpm", "hulu seven point nine nine a month". A small number with no measure behind
 * it ("one of them", "two teams") stays a word.
 */
export function heardFigures(text) {
  const given = String(text ?? "").length > 300 || NAMES.test(String(text ?? "")) ? String(text ?? "") : datesInFigures(besides(String(text ?? ""))); if (given.length > 300 || !NUMBERS.test(given) || NAMES.test(given)) { NUMBERS.lastIndex = 0; return given; }
  NUMBERS.lastIndex = 0;
  return saidFigures(given
    .replace(POINTS, (all, whole, rest) => `${asFigure(whole)}.${rest.trim().split(/\s+/).every(word => /^oh$/i.test(word) || SMALL[word.toLowerCase()] < 10) ? rest.trim().split(/\s+/).map(word => SMALL[word.toLowerCase()] ?? 0).join("") : asFigure(rest.trim())}${/\s$/.test(rest) ? " " : ""}`)
    .replace(CLOCKED, (all, h, m, hour, minute) => `${asFigure(h ?? hour)}:${asFigure((m ?? minute).replace(/^(?:oh|o) /i, "")).padStart(2, "0")}`)
    .replace(YEAR, (all, century, oh, digit, low) => `${asFigure(century)}${oh ? `0${asFigure(digit)}` : asFigure(low)}`))
    .replace(MONTHLY, asFigure).replace(COUNTED, asFigure).replace(LAST, asFigure)
    .replace(/\b(\d{2,3}) over (\d{2,3}|\w+)\b/g, (all, top, low) => `${top} over ${/^\d/.test(low) ? low : asFigure(low)}`);
}
