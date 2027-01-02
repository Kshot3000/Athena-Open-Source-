// CHANCE-1: sums with days and clocks: "90 days from now", "what day of the
// week was July 4 1976", "how many hours between 9am and 5:30pm", ages. Pure
// logic; anything it can't pin down returns null and goes to Athena.
import { kept, keptFor } from "./kept-pattern.mjs";
import { nextDate } from "./named-days.mjs";
import { looseDay } from "./calendar-asks.mjs";
import { CLOCK_WORDS, SPAN, parseClock, spanMs } from "./reminder-times.mjs";

const MINUTE = 60_000, DAY = 86_400_000;
const dateWords = date => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(date);
const timeWords = date => new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(date).replace(/\u202f/g, " ");
const midnight = date => new Date(date.getFullYear(), date.getMonth(), date.getDate());
/** Whole calendar days, whatever the clocks do in between. */
const daysBetween = (from, to) => Math.round((Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) - Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / DAY);
const count = (n, one) => `${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;
const spoken = parts => parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0];

const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const MANY = `(?:\\d{1,5}|an?|a couple of|${NUMBERS.slice(1).join("|")})`, STEP = `(${MANY}) (day|week|fortnight|month|year)s?`;
const many = word => /^\d/.test(word) ? Number(word) : /^an?$/i.test(word) ? 1 : /^a couple/i.test(word) ? 2 : NUMBERS.indexOf(word.toLowerCase());

/** A date moved by days, weeks, months or years. January 31 and a month is the last of February. */
export function moved(date, amount, unit) {
  const days = { day: 1, week: 7, fortnight: 14 }[unit];
  if (days) return new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount * days);
  const month = date.getMonth() + amount * (unit === "year" ? 12 : 1), last = new Date(date.getFullYear(), month + 1, 0).getDate();
  return new Date(date.getFullYear(), month, Math.min(date.getDate(), last));
}

const WEEKDAY = /^(?:sun|mon|tues|wednes|thurs|fri|satur)day$/;
/** The day a phrase names. Without a year it is the coming one, or with `past` the last one. */
export function dayOf(phrase, now, past = false) {
  const said = phrase.trim().toLowerCase().replace(/^on /, "").replace(/\bsept\b/, "sep"), today = midnight(now);
  if (/^(?:now|today)$/.test(said)) return today;
  if (/^(?:the )?day (?:after tomorrow|before yesterday)$/.test(said)) return moved(today, /tomorrow/.test(said) ? 2 : -2, "day");
  if (said === "tomorrow" || said === "yesterday") return moved(today, said === "tomorrow" ? 1 : -1, "day");
  // "Next Friday", "the 15th".
  const loose = looseDay(said, now, past);
  if (loose) return loose.date;
  const inYear = /^(.+?),? (?:in |of )?(\d{4})$/.exec(said);
  if (inYear) {
    const year = Number(inYear[2]), date = year < 1583 || WEEKDAY.test(inYear[1]) ? null : nextDate(inYear[1], new Date(year, 0, 1));
    return date?.getFullYear() === year ? date : null;
  }
  const coming = nextDate(said, now);
  if (!coming || !past || coming <= today) return coming;
  if (WEEKDAY.test(said)) return moved(coming, -7, "day");
  const before = nextDate(said, new Date(now.getFullYear() - 1, 0, 1)), thisYear = nextDate(said, new Date(now.getFullYear(), 0, 1));
  return thisYear <= today ? thisYear : before;
}

function steps(ask, now) {
  const lead = "(?:what(?:'s| is| was| will)?(?: the)? (?:date|day)(?: (?:is|was|will)(?: it)?(?: be)?)?(?: (?:it|be))?|what(?:'s| is| was)|when(?:'s| is| was)|the date)";
  const away = kept(`^(?:${lead} )?(?:in )?${STEP} ?(from now|from today|ago|from|after|before|since)?(?: (.{3,30}))?$`, "i").exec(ask);
  const add = kept(`^(add|subtract|take) ${STEP} (?:to|from) (.{3,30})$`, "i").exec(ask);
  if (add) {
    const from = dayOf(add[4], now), n = many(add[2]);
    return from ? `${dateWords(moved(from, /^add/i.test(add[1]) ? n : -n, add[3].toLowerCase()))}.` : null;
  }
  if (!away) return null;
  const [, word, unit, way = "", from] = away, how = way.toLowerCase();
  // "3 weeks" or "in 3 days" alone is not a question about a date.
  if (!kept(`^${lead} `, "i").test(ask) && !(from && /^(?:from|after|before)$/.test(how)) && !/^from (?:now|today)$/.test(how)) return null;
  const base = /^(?:from|after|before)$/.test(how) ? from && dayOf(from, now) : from ? null : /^(?:from now|from today|ago)$/.test(how) || !how && /\b(?:date|day)\b.* in /i.test(ask) ? midnight(now) : null;
  if (!base) return null;
  const date = moved(base, /^(?:ago|before)$/.test(how) ? -many(word) : many(word), unit.toLowerCase());
  return Number.isNaN(date.getTime()) || date.getFullYear() < 1583 || date.getFullYear() > 9999 ? null : `${dateWords(date)}.`;
}

function weekday(ask, now) {
  const said = /^(?:what|which) (?:day|weekday)(?: of the week)? (is|was|will|does|did) (?:it (?:be )?(?:on )?)?(.{3,40}?)(?: (?:be|fall|land)(?: on)?)?(?: on)?$/i.exec(ask) ?? /^(what)(?:'s| is| was) (?:the date )?(tomorrow|yesterday|the day after tomorrow|the day before yesterday)$/i.exec(ask) ?? /^(what)(?:'s| is| was) (tomorrow|yesterday)'s date$/i.exec(ask);
  const date = said && dayOf(said[2].replace(/ be(?= in \d{4}$)/, ""), now, /^(?:was|did)$/i.test(said[1]));
  return date ? `${dateWords(date)}.` : null;
}

/** "8 hours and 30 minutes", or all of it in minutes. */
const length = (ms, ask) => { const all = Math.round(ms / MINUTE); if (/^how many minutes/i.test(ask)) return count(all, "minute"); const hours = Math.floor(all / 60), minutes = all % 60; return spoken([...(hours ? [count(hours, "hour")] : []), ...(minutes || !hours ? [count(minutes, "minute")] : [])]); };
const CLOCK = `(?:${CLOCK_WORDS})`;
const minuteOf = clock => clock.hour * 60 + clock.minute;

// CUE-FIRST-1: words none of these does without. With every way to say a time in them they are long.
const LATER = /^what.*time.*(?:in |after |now$|ago$)/i, UNTIL = /^how (?:long|much time|many (?:hours|minutes)).*(?:until|till?|to|before) /i, BETWEEN = /^how (?:long|much time|many (?:hours|minutes)).* (?:and|to|until|till) /i;
function clocks(ask, now) {
  const later = keptFor(LATER, `^what(?:'s| is| was| will)?(?: the)? time (?:(?:is|was|will) it(?: be)?|be|it is)? ?(?:(in|after) (${SPAN})|(${SPAN}) (from now|ago))$`).exec(ask);
  if (later) {
    const ms = spanMs(later[2] ?? later[3]) * (/^ago$/i.test(later[4] ?? "") ? -1 : 1), at = new Date(now.getTime() + ms), days = daysBetween(now, at);
    return `${timeWords(at)}${days === 0 ? "" : days === 1 ? " tomorrow" : days === -1 ? " yesterday" : ` on ${dateWords(at)}`}.`;
  }
  const until = keptFor(UNTIL, `^how (?:long|much time|many (?:hours|minutes))(?: is (?:it|there|left)| are (?:there|left)| do i have| left)?(?: left)? (?:until|till|til|to|before) (${CLOCK})$`).exec(ask);
  if (until) {
    const clock = parseClock(until[1]);
    if (!clock) return null;
    // "Until 5" is whichever 5 comes first.
    const times = (clock.explicit ? [minuteOf(clock)] : [minuteOf(clock) % 720, minuteOf(clock) % 720 + 720]).flatMap(at => [0, 1].map(day => new Date(now.getFullYear(), now.getMonth(), now.getDate() + day, 0, at)));
    const next = times.filter(at => at > now).sort((a, b) => a - b)[0], start = new Date(now); start.setSeconds(0, 0);
    return next ? `${length(next - start, ask)}, until ${timeWords(next)}.` : null;
  }
  const between = keptFor(BETWEEN, `^how (?:long|much time|many (?:hours|minutes))(?: is it| is there| is| are there| are)?(?: (?:between|from))? (${CLOCK}) (?:and|to|until|till) (${CLOCK})$`).exec(ask);
  if (!between) return null;
  const [from, to] = [parseClock(between[1]), parseClock(between[2])];
  if (!from || !to) return null;
  let start = minuteOf(from), end = minuteOf(to);
  // "9 to 5" and "9 to 5pm": the end is the first such clock after the start.
  if (!from.explicit && to.explicit && start < 720 && start + 720 < end) return null;
  while (end <= start) end += to.explicit ? 1440 : 720;
  return `${length((end - start) * MINUTE, ask)}.`;
}

/** "25 years, 3 months and 22 days". */
function years(from, to) {
  let months = (to.getFullYear() - from.getFullYear()) * 12 + to.getMonth() - from.getMonth(); if (to.getDate() < from.getDate()) months--;
  const last = new Date(from.getFullYear(), from.getMonth() + months + 1, 0).getDate(), mark = new Date(from.getFullYear(), from.getMonth() + months, Math.min(from.getDate(), last)), rest = daysBetween(mark, to);
  return spoken([...(months >= 12 ? [count(Math.floor(months / 12), "year")] : []), ...(months % 12 ? [count(months % 12, "month")] : []), ...(rest ? [count(rest, "day")] : [])]);
}
function spans(ask, now) {
  const between = /^(?:how (?:many (days|weeks)|long)(?: is it| is there| are there| are| is)?|(days|weeks)) (?:between|from) (.{3,30}?) (?:and|to|until|till) (.{3,30})$/i.exec(ask);
  const since = /^(?:how (?:many (days|weeks)|long)(?: has it been| is it| ago (?:is|was))?(?: since)?|(days|weeks) since) (.{3,30})$/i.exec(ask);
  const until = /^(?:how many (weeks)(?: is it| are there| are left| left)?|(weeks)) (?:until|till|til|to|before) (.{3,30})$/i.exec(ask);
  let from, to, unit;
  if (between) { unit = between[1] ?? between[2]; from = dayOf(between[3], now); to = from && dayOf(between[4], /\d{4}$/.test(between[4]) || from < now ? now : from); if (from && to && to < from && !/\d{4}$/.test(between[4])) to = dayOf(between[4], from); }
  else if (since && /since|ago/i.test(ask)) { unit = since[1] ?? since[2]; from = dayOf(since[3], now, true); to = midnight(now); if (from > to) return null; }
  else if (until) { unit = "weeks"; from = midnight(now); to = dayOf(until[3], now); }
  if (!from || !to) return null;
  const days = Math.abs(daysBetween(from, to)), weeks = Math.floor(days / 7), rest = days % 7;
  const inWeeks = weeks ? spoken([count(weeks, "week"), ...(rest ? [count(rest, "day")] : [])]) : count(days, "day");
  // "How long ago was September 11, 2001" is a question for years.
  if (since && !unit && days > 365) return `${years(from, to)}, or ${count(days, "day")}.`;
  return /^weeks$/i.test(unit ?? "") ? `${inWeeks}.` : `${count(days, "day")}${weeks > 1 ? `, which is ${inWeeks}` : ""}.`;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
function ages(ask, now) {
  // "What year was I born if I'm 42": this year's birthday may still be to come.
  const year = /^(?:what|which) year (?:was|were) (?:i|he|she|they|someone|somebody|my \p{L}+) born if (?:i'm|i am|he's|he is|she's|she is|they're|they are) (\d{1,3})$/iu.exec(ask) ?? /^(?:i'm|i am|he's|she's) (\d{1,3}),? (?:so )?(?:what|which) year was (?:i|he|she) born$/i.exec(ask);
  if (year && Number(year[1]) <= 120) return `${now.getFullYear() - year[1]}, or ${now.getFullYear() - year[1] - 1} if this year's birthday is still to come.`;
  const said = /^how old (?:am i|is (?:he|she|someone|somebody|a person|my \p{L}+(?: (?!(?:if|who|when|born)\b)\p{L}+)?)|are they|would (?:i|he|she|someone|somebody|they) be|do i turn) (?:if (?:i was|he was|she was|they were|i'm|i am|he's|she's) |if )?(?:(?:who |if (?:he|she|they) )?(?:was|is|were) )?(?:born )?(?:in|on)? ?(.{4,30})$/iu.exec(ask) ?? /^(?:i was|he was|she was|they were) born (?:in|on)? ?(.{4,30}?)[,.]? (?:so )?how old (?:am i|is he|is she|are they)$/i.exec(ask) ?? /^born (?:in|on) (.{4,30}?),? how old$/i.exec(ask);
  if (!said || !/born/i.test(ask)) return null;
  if (/^\d{4}$/.test(said[1])) {
    const age = now.getFullYear() - Number(said[1]);
    return age < 1 || age > 130 ? null : `${age}, or ${age - 1} if this year's birthday is still to come.`;
  }
  const month = /^(\p{L}{3})\p{L}*,? (?:of )?(\d{4})$/iu.exec(said[1]), at = month ? MONTHS.indexOf(month[1].toLowerCase()) : -1;
  if (at >= 0) { const age = now.getFullYear() - Number(month[2]), turned = now.getMonth() - at; return age < 1 || age > 130 ? null : turned ? `${turned > 0 ? age : age - 1}.` : `${age}, or ${age - 1} if the birthday this month is still to come.`; }
  const date = /\d{4}$/.test(said[1]) ? dayOf(said[1], now) : null, today = midnight(now);
  if (!date || date > today) return null;
  const had = now.getMonth() > date.getMonth() || now.getMonth() === date.getMonth() && now.getDate() >= date.getDate(), age = now.getFullYear() - date.getFullYear() - (had ? 0 : 1);
  return age > 130 ? null : `${age}.`;
}

function calendar(ask, now) {
  const leap = /^(?:is|was|will) (\d{4}|this year|next year|it)(?: be)? a leap year(?: this year)?$/i.exec(ask);
  if (leap) {
    const year = /^\d/.test(leap[1]) ? Number(leap[1]) : now.getFullYear() + (/^next/i.test(leap[1]) ? 1 : 0), yes = new Date(year, 1, 29).getDate() === 29;
    return year < 1583 ? null : `${yes ? "Yes" : "No"}, February ${year} has ${yes ? 29 : 28} days.`;
  }
  if (/^(?:when is|when's|what is|what's) the next leap year$/i.test(ask)) { let year = now.getFullYear() + 1; while (new Date(year, 1, 29).getDate() !== 29) year++; return `${year}.`; }
  if (/^(?:what|which) week(?: number)? (?:is it|is this|are we in|of the year is (?:it|this))$|^(?:what is|what's) the week number$/i.test(ask)) {
    // The week with the year's first Thursday is week 1 (ISO 8601).
    const thursday = moved(now, 3 - (now.getDay() + 6) % 7, "day");
    return `Week ${1 + Math.floor(daysBetween(new Date(thursday.getFullYear(), 0, 1), thursday) / 7)} of ${thursday.getFullYear()}, counting weeks from Monday.`;
  }
  return null;
}

/** The answer in words, or null. */
export const dateSum = (ask, now) => steps(ask, now) ?? weekday(ask, now) ?? clocks(ask, now) ?? spans(ask, now) ?? ages(ask, now) ?? calendar(ask, now);
