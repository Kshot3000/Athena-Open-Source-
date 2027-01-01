/**
 * DATE-ASKS-2: the calendar questions that still went to her model, which is
 * told the day and then counts in its head: "what's the date next Friday",
 * "what day is the 15th", "how many days in February", "the last Friday of
 * January", "how many business days until the 4th", "what time is 90 minutes
 * after 2:45pm". Pure logic; what it can't pin down returns null.
 */
import { kept, keptFor } from "./kept-pattern.mjs";
import { MONTHS, WEEKDAYS, nthWeekday } from "./named-days.mjs";
import { holidayOn } from "./holidays.mjs";
import { CLOCK_WORDS, SPAN, parseClock, spanMs } from "./reminder-times.mjs";

const DAY = 86_400_000, MINUTE = 60_000;
const dateWords = date => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(date);
const timeWords = date => new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(date).replace(/\u202f/g, " ");
const monthWords = date => new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(date);
const midnight = date => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const plus = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
/** Whole calendar days, whatever the clocks do in between. */
const daysBetween = (from, to) => Math.round((Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) - Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / DAY);
const count = (n, one) => `${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;
const NTH = ["", "first", "second", "third", "fourth", "fifth"];
const WEEKDAY = `(${WEEKDAYS.join("|")})`, MONTH = `(${MONTHS.join("|")}|${MONTHS.filter(m => m.length > 3).map(m => m.slice(0, 3)).join("|")}|sept)`;
const monthOf = word => MONTHS.findIndex(full => full === word || full.slice(0, 3) === word.slice(0, 3));
const away = (date, now) => { const n = daysBetween(now, date); return n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n > 0 ? `${count(n, "day")} from now` : `${count(-n, "day")} ago`; };

/**
 * A day named loosely: "next friday", "this saturday", "last tuesday", "the
 * 15th", "the 3rd of next month". { date, other } or null; `other` is the
 * second day "next Friday" can mean when this week's Friday is still to come.
 */
export function looseDay(phrase, now, past = false) {
  const said = phrase.trim().toLowerCase().replace(/^on /, ""), today = midnight(now);
  const week = kept(`^(this|this coming|next|last|this past|the coming|coming) ${WEEKDAY}$`).exec(said);
  if (week) {
    const want = WEEKDAYS.indexOf(week[2]), ahead = (want - today.getDay() + 7) % 7;
    if (/last|past/.test(week[1])) return { date: plus(today, -((today.getDay() - want + 7) % 7 || 7)) };
    if (week[1] !== "next") return { date: plus(today, ahead) };
    const coming = plus(today, ahead || 7);
    // Said on a Wednesday, "next Friday" is in two days for some and in nine for others.
    return { date: coming, ...(ahead && want > today.getDay() ? { other: plus(coming, 7) } : {}) };
  }
  const nth = /^the (\d{1,2})(?:st|nd|rd|th)(?: of (this|next|last) month| of the month)?$/.exec(said);
  if (!nth) return null;
  const day = Number(nth[1]), make = shift => { const date = new Date(today.getFullYear(), today.getMonth() + shift, day); return date.getDate() === day ? date : null; };
  if (day < 1 || day > 31) return null;
  if (nth[2]) return (date => date && { date })(make(nth[2] === "next" ? 1 : nth[2] === "last" ? -1 : 0));
  // Without a month it is the coming one; asked with "was", the last one.
  for (let shift = 0; shift < 3; shift++) { const date = make(past ? -shift : shift); if (date && (past ? date <= today : date >= today)) return { date }; }
  return null;
}

function looseDates(ask, now) {
  const LOOSE = `((?:on )?(?:(?:this|this coming|next|last|this past|the coming|coming) ${WEEKDAY.replace("(", "(?:")}|the \\d{1,2}(?:st|nd|rd|th)(?: of (?:this|next|last|the) month)?))`;
  const which = kept(`^(?:what|which)(?:'s| is| was| will)?(?: the)? (?:date|day|weekday|day of the week)(?: of the week)? ?(is|was|will|does|did|falls)?(?: it)?(?: be)? ?(?:on |for |of )?${LOOSE}(?: be| fall(?: on)?| land(?: on)?)?$`).exec(ask)
    ?? kept(`^(when)(?:'s| is| was) ${LOOSE}$`).exec(ask) ?? kept(`^(what)(?:'s| is| was) ${LOOSE}'s date$`).exec(ask);
  if (which) {
    const past = /^(?:was|did)$/.test(which[1] ?? "") || / was /.test(` ${ask} `), day = looseDay(which[2], now, past);
    if (!day) return null;
    return `${dateWords(day.date)}, ${away(day.date, now)}.${day.other ? ` If you mean the ${WEEKDAYS[day.other.getDay()].replace(/^./, c => c.toUpperCase())} of the week after, that is ${dateWords(day.other)}.` : ""}`;
  }
  const until = kept(`^(?:how (?:many (days|weeks|sleeps)|long)(?: is it| are there| are left| left| to go)? (?:until|till|til|to|before)|(days) (?:until|till|til)) ${LOOSE}$`).exec(ask);
  if (until) {
    const day = looseDay(until[3], now);
    if (!day) return null;
    const left = daysBetween(now, day.date), weeks = Math.floor(left / 7), rest = left % 7;
    if (left === 0) return `That is today, ${dateWords(day.date)}.`;
    const span = until[1] === "weeks" && weeks ? [count(weeks, "week"), ...(rest ? [count(rest, "day")] : [])].join(" and ") : count(left, "day");
    return `${span}. It falls on ${dateWords(day.date)}.${day.other ? ` The ${WEEKDAYS[day.other.getDay()].replace(/^./, c => c.toUpperCase())} of the week after is ${count(left + 7, "day")} away.` : ""}`;
  }
  const since = kept(`^how (?:many days|long)(?: has it been| is it| ago was)?(?: since)? ${LOOSE}$`).exec(ask);
  if (since && /since|ago/.test(ask)) { const day = looseDay(since[1], now, true); return day && day.date <= midnight(now) ? `${count(daysBetween(day.date, now), "day")}, since ${dateWords(day.date)}.` : null; }
  return null;
}

/** The month a phrase names: { year, month } with month from 0. */
function monthNamed(words, now) {
  const said = (words ?? "this month").trim();
  if (/^(?:this month|the month|the current month)$/.test(said)) return { year: now.getFullYear(), month: now.getMonth() };
  if (/^(?:next|last) month$/.test(said)) { const date = new Date(now.getFullYear(), now.getMonth() + (said[0] === "n" ? 1 : -1), 1); return { year: date.getFullYear(), month: date.getMonth() }; }
  const m = kept(`^${MONTH}(?:,? (?:of |in )?(\\d{4}|this year|next year|last year))?$`).exec(said);
  if (!m) return null;
  const month = monthOf(m[1]), year = /^\d/.test(m[2] ?? "") ? Number(m[2]) : m[2] ? now.getFullYear() + (m[2][0] === "n" ? 1 : m[2][0] === "l" ? -1 : 0) : null;
  return month < 0 || year !== null && (year < 1583 || year > 9999) ? null : { year, month, open: year === null };
}

function months(ask, now) {
  const today = midnight(now), year = now.getFullYear();
  const inMonth = kept(`^how many days (?:are |is )?(?:there )?(?:in|does|has) (this month|the month|next month|last month|${MONTH.replace("(", "(?:")}(?:,? (?:of |in )?(?:\\d{4}|this year|next year|last year))?)(?: have| got)?(?: this year)?$`).exec(ask);
  if (inMonth) {
    const named = monthNamed(inMonth[1], now);
    if (!named) return null;
    const title = MONTHS[named.month].replace(/^./, c => c.toUpperCase());
    // February without a year: say both, and which one this year is.
    if (named.open && named.month === 1) { const days = new Date(year, 2, 0).getDate(); return `February has 28 days, and 29 in a leap year. In ${year} it has ${days}.`; }
    const y = named.year ?? year, days = new Date(y, named.month + 1, 0).getDate();
    return `${title}${named.open ? "" : ` ${y}`} has ${days} days.`;
  }
  if (/^how many days (?:are |is )?(?:there )?in (?:a|the|this|one) year$|^how many days (?:does|has) (?:this|the) year(?: have| got)?$/.test(ask)) { const leap = new Date(year, 1, 29).getDate() === 29; return `A year has 365 days, and 366 in a leap year. ${year} has ${leap ? 366 : 365}.`; }
  const left = /^how many (days|weeks)(?: are| is)?(?: there)?(?: still)? (?:left|remaining|to go)(?: (?:in|of|until the end of|till the end of))? (?:the |this )?(year|month|week)$|^how many (days|weeks) until (?:the )?(?:end of (?:the |this )?(year|month|week)|(year|month) ends)$/.exec(ask);
  if (left) {
    const unit = left[1] ?? left[3], what = left[2] ?? left[4] ?? left[5];
    const end = what === "year" ? new Date(year, 11, 31) : what === "month" ? new Date(year, now.getMonth() + 1, 0) : plus(today, (7 - today.getDay()) % 7);
    const days = daysBetween(today, end), weeks = Math.floor(days / 7), rest = days % 7;
    const span = unit === "weeks" && weeks ? [count(weeks, "week"), ...(rest ? [count(rest, "day")] : [])].join(" and ") : count(days, "day");
    return days ? `${span} after today. The ${what} ends on ${dateWords(end)}${what === "week" ? ", counting weeks from Monday" : ""}.` : `None after today. Today, ${dateWords(end)}, is the last day of the ${what}.`;
  }
  if (/^(?:what|which) day of the year is (?:it|this|today)$|^what(?:'s| is) the day of the year$|^what number day of the year is (?:it|today)$/.test(ask)) {
    const n = daysBetween(new Date(year, 0, 1), today) + 1, all = new Date(year, 1, 29).getDate() === 29 ? 366 : 365;
    return `Day ${n} of ${all}. ${count(all - n, "day")} of ${year} ${all - n === 1 ? "is" : "are"} left after today.`;
  }
  if (/^(?:what|which) quarter (?:is it|is this|are we in|of the year is (?:it|this))$/.test(ask)) {
    const q = Math.floor(now.getMonth() / 3), end = new Date(year, q * 3 + 3, 0);
    return `The ${NTH[q + 1]} quarter of ${year}, counting from January. It ends on ${dateWords(end)}.`;
  }
  if (/^(?:what|which) month (?:is it|is this|are we in)(?: now| right now)?$|^what(?:'s| is) the month$/.test(ask)) return `It is ${monthWords(now)}.`;
  const edge = kept(`^(?:what|which|when)(?:'s| is| was)?(?: the)? (?:date of the )?(last|first) (?:day|date) (?:of|in) (this month|the month|next month|last month|the year|this year|next year|${MONTH.replace("(", "(?:")}(?:,? (?:of |in )?(?:\\d{4}|this year|next year|last year))?)$`).exec(ask);
  if (edge) {
    if (/year$/.test(edge[2]) && !/^[a-z]+ /.test(edge[2].replace(/^(?:the|this|next) /, ""))) { const y = year + (/^next/.test(edge[2]) ? 1 : 0); const date = edge[1] === "last" ? new Date(y, 11, 31) : new Date(y, 0, 1); return `${dateWords(date)}, ${away(date, now)}.`; }
    const named = monthNamed(edge[2], now);
    if (!named) return null;
    let y = named.year ?? year;
    const make = () => edge[1] === "last" ? new Date(y, named.month + 1, 0) : new Date(y, named.month, 1);
    // "The last day of February" in March is next year's.
    if (named.open && make() < today && !/ was /.test(` ${ask} `)) y++;
    return `${dateWords(make())}, ${away(make(), now)}.`;
  }
  return null;
}

function nthOfMonth(ask, now) {
  const m = kept(`^(?:what|which|when)(?:'s| is| was)?(?: the)?(?: date (?:of|is|for)(?: the)?)? ?(first|second|third|fourth|fifth|last|1st|2nd|3rd|4th|5th) ${WEEKDAY} (?:of|in) (this month|the month|next month|last month|${MONTH.replace("(", "(?:")}(?:,? (?:of |in )?(?:\\d{4}|this year|next year|last year))?)$`).exec(ask);
  if (!m) return null;
  const nth = m[1] === "last" ? 0 : /^\d/.test(m[1]) ? Number(m[1][0]) : NTH.indexOf(m[1]), weekday = WEEKDAYS.indexOf(m[2]), named = monthNamed(m[3], now), today = midnight(now);
  if (!named) return null;
  const Day = m[2].replace(/^./, c => c.toUpperCase()), make = year => { const date = nthWeekday(year, named.month + 1, weekday, nth); return date.getMonth() === named.month ? date : null; };
  let year = named.year ?? now.getFullYear(), date = make(year);
  // Without a year it is the coming one. A month with no fifth Monday is not searched for in later years.
  if (named.open && !/ was /.test(` ${ask} `) && (date ?? new Date(year, named.month + 1, 0)) < today) date = make(++year);
  if (!date) return `${monthWords(new Date(year, named.month, 1))} has only four ${Day}s. The last one is ${dateWords(nthWeekday(year, named.month + 1, weekday, 0))}.`;
  return `${dateWords(date)}, ${away(date, now)}.`;
}

/** The federal holiday that closes offices on this weekday, on a device set to the United States. */
const closed = (date, us) => { const holiday = us ? holidayOn(date) : null; return holiday && !holiday.friday && holiday.kept.getTime() === date.getTime() ? holiday.name : null; };
function workdays(ask, now, dayOf, tag) {
  const WORK = "(?:business|work|working|week)[ -]?days", us = /-US\b/i.test(tag), off = new Set();
  const works = date => date.getDay() % 6 !== 0 && !(closed(date, us) && off.add(closed(date, us)));
  const note = () => us ? `That leaves out weekends${off.size ? ` and ${[...off].join(" and ")}` : " and federal holidays"}.` : "That counts Monday to Friday and takes no public holidays out.";
  const until = kept(`^how many ${WORK}(?: are there| are left| is it| left)? (?:until|till|til|to|before|between (?:now|today) and) (.{3,40})$`).exec(ask), span = kept(`^how many ${WORK} (?:are |do (?:i|we) have )?(?:(?:still )?left |there |until (?:the )?end of )*(?:in |of )?(?:this|the) (month|year)(?: still)?(?: left)?$`).exec(ask);
  if (until || span) {
    const to = span ? new Date(now.getFullYear(), span[1] === "year" ? 12 : now.getMonth() + 1, 0) : looseDay(until[1], now)?.date ?? dayOf(until[1], now), today = midnight(now);
    if (span && to <= today) return `None after today, for today is the last day of the ${span[1]}.`;
    if (!to || to <= today || daysBetween(today, to) > 3700) return null;
    let n = 0; for (let date = plus(today, 1); date <= to; date = plus(date, 1)) if (works(date)) n++;
    return `${count(n, "working day")} after today, up to and including ${dateWords(to)}. ${note()}`;
  }
  const from = kept(`^(?:what(?:'s| is| will be)?(?: the)? ?(?:date|day)?(?: is| will it be)? ?(?:in )?)?(\\d{1,3}|an?|one|two|three|four|five|six|seven|eight|nine|ten) ${WORK.replace("days", "days?")}(?: (from now|from today|from|after) ?(.{3,40})?)?$`).exec(ask);
  if (!from || !/^what|from|after/.test(ask)) return null;
  const words = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], n = /^\d/.test(from[1]) ? Number(from[1]) : /^an?$/.test(from[1]) ? 1 : words.indexOf(from[1]);
  const start = from[3] ? looseDay(from[3], now)?.date ?? dayOf(from[3], now) : midnight(now);
  if (!start || n < 1 || n > 999) return null;
  let date = start; for (let left = n; left > 0;) { date = plus(date, 1); if (works(date)) left--; }
  return `${dateWords(date)}. ${note()}`;
}

const length = ms => { const all = Math.round(ms / MINUTE), hours = Math.floor(all / 60), minutes = all % 60; return [...(hours ? [count(hours, "hour")] : []), ...(minutes || !hours ? [count(minutes, "minute")] : [])].join(" and "); };
// CUE-FIRST-1: words none of these does without. With every way to say a time in them they are long.
const TOMORROW = /^how (?:long|much time|many (?:hours|minutes)).*(?:until|till?|to|before) .*(?:to(?:morrow|night)|this (?:evening|afternoon)|in the morning)/i;
const MOVED = /^wh.* (?:after|before|from|past|than) /i, PLUS = /^wh.* (?:plus|\+|minus|-|less) /i, ADD = /^(?:add|subtract|take) /i;
function clocks(ask, now) {
  const CLOCK = `(${CLOCK_WORDS})`;
  const tomorrow = keptFor(TOMORROW, `^how (?:long|much time|many (?:hours|minutes))(?: is (?:it|there|left)| are (?:there|left)| do i have| left)? (?:until|till|til|to|before) (?:(tomorrow|tonight|this evening|this afternoon|tomorrow morning|tomorrow evening|tomorrow night)(?: at)? ${CLOCK}|${CLOCK} (tomorrow(?: morning| evening| night| afternoon)?|tonight|this evening|this afternoon|in the morning))$`).exec(ask);
  if (tomorrow) {
    const when = (tomorrow[1] ?? tomorrow[4]).toLowerCase(), clock = parseClock(tomorrow[2] ?? tomorrow[3]);
    if (!clock) return null;
    // "8 tomorrow night" is 20:00; a bare "8 tomorrow" is taken as the morning.
    const late = /night|evening|tonight|afternoon/.test(when), hour = clock.explicit ? clock.hour : clock.hour % 12 + (late && !(clock.hour % 12 === 0 && /night|tonight/.test(when)) ? 12 : 0);
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (/tomorrow/.test(when) || when === "in the morning" && hour * 60 + clock.minute <= now.getHours() * 60 + now.getMinutes() ? 1 : 0), hour, clock.minute), start = new Date(now); start.setSeconds(0, 0);
    // "Midnight tonight" is the one that ends today.
    if (at <= start) at.setDate(at.getDate() + 1);
    const all = Math.round((at - start) / MINUTE);
    return `${/^how many minutes/i.test(ask) ? count(all, "minute") : length(at - start)}, until ${timeWords(at)}${daysBetween(now, at) === 1 ? " tomorrow" : ""}.`;
  }
  const moved = keptFor(MOVED, `^(?:what time|what|when)(?:'s| is| was| will it be)? (${SPAN}) (after|before|from|past|later than|earlier than) ${CLOCK}$`).exec(ask)
    ?? (found => found && [found[0], found[2], /plus|\+/.test(found[0]) ? "after" : "before", found[1]])(keptFor(PLUS, `^(?:what time|what|when)(?:'s| is| was)? ${CLOCK} (?:plus|\\+|minus|-|less) (${SPAN})$`).exec(ask))
    ?? (found => found && [found[0], found[2], /subtract|take/i.test(found[0]) ? "before" : "after", found[3]])(keptFor(ADD, `^(add|subtract|take) (${SPAN}) (?:to|from) ${CLOCK}$`).exec(ask));
  if (!moved) return null;
  const clock = parseClock(moved[3]), ms = spanMs(moved[1]);
  if (!clock || !ms || ms > 7 * DAY) return null;
  const back = /before|earlier/i.test(moved[2]), base = new Date(2001, 0, 10, clock.hour, clock.minute), at = new Date(base.getTime() + (back ? -ms : ms)), days = daysBetween(base, at);
  const bare = !clock.explicit && !/[ap]\.?m|noon|midnight|morning|evening|night|afternoon/i.test(moved[3]);
  const say = date => bare ? timeWords(date).replace(/ [AP]M$/, "") : timeWords(date);
  return `${say(at)}${days === 1 ? " the next day" : days === -1 ? " the day before" : days ? `, ${count(Math.abs(days), "day")} ${days > 0 ? "later" : "earlier"}` : ""}.`;
}

/** "What is the date on Friday", which the older readers know only as "what date is Friday". */
function dateOn(ask, now, dayOf) {
  const m = /^what(?:'s| is| was| will be) the date (?:on|of|for|this) (.{3,40})$/.exec(ask), date = m && dayOf(m[1], now, / was /.test(ask));
  return date ? `${dateWords(date)}, ${away(date, now)}.` : null;
}

/** SMALL-SUMS-1: a holiday "this year" or "last year", the Mondays in March, weekends until June, days in a life, a half birthday. */
function stillAsked(ask, now, dayOf) {
  const today = midnight(now), year = now.getFullYear(), title = text => text.replace(/^./, c => c.toUpperCase());
  let m = /^(?:what|which|when)(?: day| date| weekday)?(?: of the week)?(?:'s| is| was| did| does)(?: my)? ([a-z' ]{4,24}?|(?:my |our )?[a-z' ]{3,24} (?:[a-z]{3,9} \d{1,2}(?:st|nd|rd|th)?))(?: (?:on|fall|falls|fall on))* (this|last|next) year$/.exec(ask);
  if (m) {
    const named = m[1].replace(/^.*\b(?:birthday|anniversary)(?: on| is)? (?=[a-z]+ \d)/, ""), want = year + { this: 0, last: -1, next: 1 }[m[2]], date = dayOf(`${named} ${want}`, now, true) ?? dayOf(`${named}, ${want}`, now, true);
    if (!date || date.getFullYear() !== want) return null;
    const next = m[2] === "this" && date < today ? dayOf(`${named} ${year + 1}`, now) ?? dayOf(`${named}, ${year + 1}`, now) : null;
    return `${date < today ? "It was " : ""}${dateWords(date)}${date < today ? `, ${away(date, now)}` : `, ${away(date, now)}`}.${next ? ` The next one is ${dateWords(next)}.` : ""}`;
  }
  // "How many Mondays in March", and the days left in a month.
  m = kept(`^how many (?:(${WEEKDAYS.join("|")})s|(weekends?)) (?:are |is )?(?:there )?(?:left )?(?:in|does|has) (this month|the month|next month|last month|${MONTH.replace("(", "(?:")}(?:,? (?:of |in )?(?:\\d{4}|this year|next year|last year))?)(?: have| got)?$`).exec(ask);
  if (m) {
    const named = monthNamed(m[3], now); if (!named) return null; const y = named.year ?? (named.month < now.getMonth() ? year + 1 : year), days = new Date(y, named.month + 1, 0).getDate(), weekday = m[2] ? 6 : WEEKDAYS.indexOf(m[1]), all = [];
    for (let day = 1; day <= days; day++) if (new Date(y, named.month, day).getDay() === weekday && (!/ left /.test(ask) || new Date(y, named.month, day) >= today)) all.push(day);
    const nth = day => `${day}${day % 10 === 1 && day !== 11 ? "st" : day % 10 === 2 && day !== 12 ? "nd" : day % 10 === 3 && day !== 13 ? "rd" : "th"}`, list = all.length > 1 ? `${all.slice(0, -1).map(nth).join(", ")} and ${nth(all.at(-1))}` : nth(all[0] ?? 0); if (!all.length) return `None are left in ${monthWords(new Date(y, named.month, 1))}.`;
    return `**${all.length} ${m[2] ? "weekend" : title(m[1])}${all.length > 1 ? "s" : ""}** in ${monthWords(new Date(y, named.month, 1))}${m[2] ? `, counted by their Saturdays: the ${list}` : `: the ${list}`}.`;
  }
  m = kept(`^how many days (?:are |is )?(?:there )?(?:left|remaining|still) (?:in|of) ${MONTH}$`).exec(ask);
  if (m) {
    const month = monthOf(m[1]), y = month < now.getMonth() ? year + 1 : year, days = new Date(y, month + 1, 0).getDate(), name = title(MONTHS[month]);
    return month === now.getMonth() && y === year ? `**${count(days - now.getDate(), "day")}** after today.` : `${name} has not begun yet, so all **${days} days**. It starts in ${count(daysBetween(today, new Date(y, month, 1)), "day")}.`;
  }
  m = /^how many weekends (?:are )?(?:there )?(?:left )?(?:until|till|til|to|before) (.{3,40})$/.exec(ask);
  if (m) {
    const bare = MONTHS.includes(m[1]) ? `${m[1]} 1` : m[1], date = dayOf(bare, now); if (!date || date <= today || daysBetween(today, date) > 1500) return null; let many = 0;
    for (let day = today; day < date; day = plus(day, 1)) if (day.getDay() === 6) many += 1;
    return `**${count(many, "weekend")}** until ${dateWords(date)}${today.getDay() === 0 || today.getDay() === 6 ? ", this one counted only if Saturday is still to come or today" : ""}.`;
  }
  m = kept(`^(?:how (?:long|many (days|weeks|months)|far)(?: (?:is it|are there|are left|left|to go|away is))?)(?: (?:until|till|til|to|before))? ${MONTH}$`).exec(ask);
  if (m && /\b(?:until|till?|to|before|away)\b/.test(ask)) {
    const month = monthOf(m[2]), date = new Date(month <= now.getMonth() ? year + 1 : year, month, 1), days = daysBetween(today, date), weeks = Math.floor(days / 7), away_ = `${count(weeks, "week")}${days % 7 ? ` and ${count(days % 7, "day")}` : ""}`;
    const months = (date.getFullYear() - year) * 12 + month - now.getMonth() - 1, over = new Date(year, now.getMonth() + 1, 0).getDate() - now.getDate() + 1;
    if (m[1] === "months") return `**${months ? `${count(months, "month")} and ` : ""}${count(over, "day")}**, ${count(days, "day")} in all. ${title(MONTHS[month])} begins on ${dateWords(date)}.`;
    return `**${m[1] === "weeks" && weeks ? away_ : count(days, "day")}**${m[1] !== "weeks" && weeks ? `, that is ${away_}` : ""}. ${title(MONTHS[month])} begins on ${dateWords(date)}.${month === now.getMonth() ? ` It is ${title(MONTHS[month])} now, so that is the next one.` : ""}`;
  }
  // A life in days, a round birthday, and the day halfway to the next one.
  const BORN = "(?:born|birthday is|birthday's|my birthday is)(?: on)? ([a-z]{3,9}\\.? \\d{1,2}(?:st|nd|rd|th)?)(?:,? (?:of )?(\\d{4}))?", when = (text, y) => dayOf(`${text} ${y}`, now, true) ?? dayOf(`${text}, ${y}`, now, true);
  const born = kept(`^(?:how many (days|weeks|months) old (?:am i|is (?:he|she|someone|somebody))|(?:when|what year) (?:will|do|would) i (?:be|turn) (\\d{1,3})|(?:when is|when's|what is|what's) my (half birthday))(?:,? (?:if|when))?(?: i'm| i was| i am| my| he was| she was)* ${BORN}$`).exec(ask) ?? null;
  const first = born ? null : kept(`^(?:i was |i'm |my )?${BORN},? (?:and |so )?(?:how many (days|weeks|months) old am i|(?:when|what year) (?:will|do) i (?:be|turn) (\\d{1,3})|when(?:'s| is) my (half birthday))$`).exec(ask);
  if (!born && !first) return null;
  const [unit, age, half, day, y] = born ? born.slice(1) : [first[3], first[4], first[5], first[1], first[2]];
  if (half) { const base = when(day, Number(y ?? year)); if (!base) return null; let date = new Date(year, base.getMonth() + 6, base.getDate()); if (date.getDate() !== base.getDate()) date = new Date(year, base.getMonth() + 7, 0); while (date < today) date = new Date(date.getFullYear() + 1, date.getMonth(), date.getDate()); while (daysBetween(today, date) > 366) date = new Date(date.getFullYear() - 1, date.getMonth(), date.getDate()); return `**${dateWords(date)}**, six months from the day itself. That is ${away(date, now)}.`; }
  if (!y) return null; const base = when(day, Number(y)); if (!base || base > today) return null;
  if (age) { const date = new Date(base.getFullYear() + Number(age), base.getMonth(), base.getDate()); return Number(age) > 130 ? null : `${date < today ? "You turned" : "You turn"} ${age} on **${dateWords(date)}**, ${away(date, now)}.`; }
  const days = daysBetween(base, today); if (unit === "days") return `**${count(days, "day")}** today. That is ${count(Math.floor(days / 7), "week")}${days % 7 ? ` and ${count(days % 7, "day")}` : ""}.`;
  if (unit === "weeks") return `**${count(Math.floor(days / 7), "week")}**${days % 7 ? ` and ${count(days % 7, "day")}` : ""}.`;
  const months = (now.getFullYear() - base.getFullYear()) * 12 + now.getMonth() - base.getMonth() - (now.getDate() < base.getDate() ? 1 : 0); return `**${count(months, "month")}**.`;
}

/** The answer in words, or null. `dayOf` is the reader of plain dates in date-sums.mjs; `tag` is the device's language, as "en-US". */
export function calendarAsk(ask, now, dayOf, tag = globalThis.navigator?.language ?? "") {
  const said = String(ask ?? "").toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
  return !said || said.length > 110 ? null : stillAsked(said, now, dayOf) ?? looseDates(said, now) ?? months(said, now) ?? nthOfMonth(said, now) ?? workdays(said, now, dayOf, tag) ?? clocks(said, now) ?? dateOn(said, now, dayOf);
}
