/**
 * BEFORE-DUE-1: she reads out that the form is due on January 15, and the owner
 * says "remind me 2 days before its due". The day stands in her answer, so the
 * reminder can be set. Null when the answer names no day, or several and none
 * of them is the one something is due.
 */
import { RegExp } from "./kept-pattern.mjs";
import { resolveTime } from "./reminder-times.mjs";

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const NUMBER = { a: 1, an: 1, one: 1, the: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, "a couple of": 2, "a few": 3 };
const AMOUNT = "(\\d{1,2}|an?|one|the|two|three|four|five|six|seven|a couple of|a few) (days?|weeks?|hours?)", MARK = "(?:(?:it|that|this|the (?:form|bill|paper|payment|deadline|due date|appointment|test|project|homework|assignment|letter|rent))(?:'?s| is| are)?(?: due| over| up)?|then|the date|due)";
const ASK = [new RegExp(`^(?:(?:hey|ok|okay|and|so|please|can you|could you) )*remind me (?:about (?:it|that|this) )?${AMOUNT} before(?: ${MARK})?(?: (?:to|about) (.{2,120}))?$`, "i"), new RegExp(`^(?:(?:hey|ok|okay|and|so|please|can you|could you) )*remind me (?:to |about )(.{2,120}?) ${AMOUNT} before(?: ${MARK})?$`, "i"),
  new RegExp(`^(?:(?:hey|ok|okay|and|so|please|can you|could you) )*(?:set|make|give me) (?:me )?a reminder(?: for)? ${AMOUNT} before(?: ${MARK})?$`, "i")];
const ON_DAY = new RegExp(`^(?:(?:hey|ok|okay|and|so|please|can you|could you) )*remind me (?:about (?:it|that|this) )?(?:on (?:that|the) (?:day|date)|when (?:it|that|this)(?:'?s| is) due|the day (?:it|that)(?:'?s| is) due)$`, "i");

/** Every day named in the text: [{ date, at }]. A day without a year is the next one. */
export function daysIn(text, now = new Date()) {
  const said = String(text ?? "").replace(/\*\*/g, ""), out = [], today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const add = (year, month, day, at) => {
    if (month < 0 || month > 11 || day < 1 || day > 31) return;
    const full = year && (year < 100 ? 2000 + year : year); let date = new Date(full || now.getFullYear(), month, day); if (date.getMonth() !== month) return;
    if (!full && date < today) date = new Date(now.getFullYear() + 1, month, day);
    if (!out.some(one => +one.date === +date)) out.push({ date, at });
  };
  const name = `(${MONTHS.map(m => `${m.slice(0, 3)}(?:${m.slice(3)})?`).join("|")}|sept)\\.?`, month = word => MONTHS.findIndex(m => m.startsWith(word.toLowerCase().slice(0, 3)));
  for (const m of said.matchAll(new RegExp(`\\b${name} (\\d{1,2})(?:st|nd|rd|th)?\\b(?:,? (\\d{4}))?`, "gi"))) add(Number(m[3]), month(m[1]), Number(m[2]), m.index);
  for (const m of said.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)? (?:of )?${name}\\b(?:,? (\\d{4}))?`, "gi"))) add(Number(m[3]), month(m[2]), Number(m[1]), m.index);
  for (const m of said.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) add(Number(m[1]), Number(m[2]) - 1, Number(m[3]), m.index);
  for (const m of said.matchAll(/\b(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})\b/g)) add(Number(m[3]), Number(m[1]) - 1, Number(m[2]), m.index);
  return out;
}
const long = date => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(date);

/** { action: "set", text, due } for the reminders, { reply } when that day has gone by, or null. */
export function beforeDue(text, answer, now = new Date(), asked = "") {
  const said = String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim().replace(/[.!?]+$/, ""), hit = ASK.map(pattern => pattern.exec(said)), same = ON_DAY.test(said);
  if (!answer || !same && !hit.some(Boolean)) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), plain = String(answer).replace(/\*\*/g, ""), days = daysIn(plain, now).filter(({ date }) => date >= today);
  // Of several days, the one that stands next to "due" or "by".
  const near = days.filter(({ at }) => /\b(?:due|deadline|by|before|no later than|until|expires?|return(?:ed)?|submit\w*|pay)\b[^.\n]{0,40}$/i.test(plain.slice(Math.max(0, at - 60), at))), day = days.length === 1 ? days[0] : near.length === 1 ? near[0] : null;
  if (!day) return null;
  const amount = hit[0] ? [hit[0][1], hit[0][2]] : hit[1] ? [hit[1][2], hit[1][3]] : hit[2] ? [hit[2][1], hit[2][2]] : ["0", "days"], n = NUMBER[amount[0].toLowerCase()] ?? Number(amount[0]), hours = /^h/i.test(amount[1]);
  // The answer names a day, not an hour, so "2 hours before" cannot be worked out.
  if (hours) return null;
  const due = new Date(day.date.getFullYear(), day.date.getMonth(), day.date.getDate() - n * (/^w/i.test(amount[1]) ? 7 : 1), 9), own = (hit[0]?.[3] ?? hit[1]?.[1] ?? "").trim();
  const line = plain.split(/(?<=[.!?])\s+|\n/).find(sentence => daysIn(sentence, now).some(({ date }) => +date === +day.date))?.replace(/^[-*•\s]+/, "").replace(/[.\s]+$/, "").trim() ?? "";
  // "Sunday, March 28, 2027, 87 days from now" is the day alone: what it is stands in the question.
  const named = /^(?:it falls on |(?:sun|mon|tues|wednes|thurs|fri|satur)day,|\d+ (?:days|weeks)\b)/i.test(line) ? /^(?:so |and )?(?:what (?:day|date)(?: of the week)?|when|how (?:long|many (?:days|weeks|months)))(?:'s| is| does| are| until| till| to| left| there| it| fall| the)* (?!then\b|that\b|it\b)(.{3,40}?)(?: (?:fall(?: on)?|this year|next year|in \d{4}|\d{4}|on|due))*$/i.exec(String(asked).replace(/[’]/g, "'").replace(/[?.!\s]+$/, ""))?.[1] : "";
  const what = named && !own ? `${named.replace(/^\p{Ll}/u, letter => letter.toUpperCase())} (${long(day.date)})` : own && !/^(?:it|that|this)$/i.test(own) ? `${own.replace(/^(?:to|about) /i, "")} (due ${long(day.date)})` : line && line.length <= 110 ? line : `it is due on ${long(day.date)}`;
  if (due <= now && !n) return { reply: "It is due today." };
  if (due <= now) return { reply: `It is due on ${long(day.date)}, so ${n === 1 ? "the day before" : `${n} ${amount[1]} before`} has gone by already. Tell me another time, such as “remind me tomorrow at 9”.` };
  return { action: "set", text: what, due, reason: null };
}

// "Remind me an hour before", right after the flight went on the calendar.
const BOOKED = new RegExp(`^(?:(?:hey|ok|okay|and|so|also|please|can you|could you) )*(?:remind|tell|wake|warn) me (?:about (?:it|that|this) )?(?:(\\d{1,3}|an?|one|two|three|four|five|six|seven|half an|a couple of|a few) (minutes?|mins?|hours?|hrs?|days?|weeks?) (?:before|ahead|early|earlier)|the (day|night|evening) before)(?:hand)?(?: ${MARK}| the \\w+| my \\w+)?$`, "i");
/** `event` is what her last answer put on the calendar: { title, start, allDay }. */
export function beforeBooked(text, event, now = new Date()) {
  const m = event && BOOKED.exec(String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "")); if (!m) return null;
  const n = m[1] ? /^half/i.test(m[1]) ? .5 : NUMBER[m[1].toLowerCase()] ?? Number(m[1]) : 1, unit = (m[2] ?? "day")[0].toLowerCase(), start = new Date(event.start), clock = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(start);
  if (!n || event.allDay && /[mh]/.test(unit)) return null;
  const due = /[mh]/.test(unit) ? new Date(+start - n * (unit === "h" ? 3600e3 : 60e3)) : new Date(start.getFullYear(), start.getMonth(), start.getDate() - n * (unit === "w" ? 7 : 1), /night|evening/i.test(m[3] ?? "") ? 19 : 9);
  const when = `${long(start)}${event.allDay ? "" : ` at ${clock}`}`;
  return due <= now ? { reply: `${event.title} is ${when}, so that time has gone by already. Tell me another one, such as “remind me in 10 minutes”.` } : { action: "set", text: `${event.title} (${when})`, due, reason: null };
}

// "Dentist on january 5 at 2pm, remind me the day before": the day and the reminder in one message.
const EVENT = new RegExp(`^(?:(?:hey|ok|okay|so|athena)[, ]+)*(.{3,120}?)[,.;:!]* (?:(?:and|so|but|please|pls|can you|could you|then)[, ]+)*remind me (?:about (?:it|that) )?(?:the (day|night|evening|morning) (before|of)|${AMOUNT} (?:before|ahead|early))(?:hand)?(?: (?:it|that))?$`, "i");
const DAY = new RegExp(`\\b(?:on |this |is |for )*((?:(?:${MONTHS.map(m => `${m.slice(0, 3)}(?:${m.slice(3)})?`).join("|")}|sept)\\.? \\d{1,2}(?:st|nd|rd|th)?(?:,? \\d{4})?)|\\d{1,2}\\/\\d{1,2}(?:\\/\\d{2,4})?|(?:next )?(?:mon|tues|wednes|thurs|fri|satur|sun)day|tomorrow|(?:the )?\\d{1,2}(?:st|nd|rd|th)(?= (?:at |@ ?|\\d)|$))\\b`, "i");
const HOUR = /\b(?:at |@ ?)(\d{1,2})(?::(\d{2}))? ?(am|pm|a\.m\.|p\.m\.)?(?=$|[\s,.])|\b(\d{1,2})(?::(\d{2}))? ?(am|pm|a\.m\.|p\.m\.)(?=$|[\s,.])/i;
/** { action: "set", ... } like above, { reply }, or null. */
export function beforeEvent(text, now = new Date()) {
  const m = EVENT.exec(String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "")); if (!m || /^(?:can|could|will|would|do|does|is|what|when|how|why)\b/i.test(m[1])) return null;
  const day = DAY.exec(m[1]); if (!day) return null;
  const word = day[1].toLowerCase().replace(/^(?:the )?(?=\d+(?:st|nd|rd|th)$)/, "on the "), slash = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/.exec(word), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let date = daysIn(day[1], now)[0]?.date ?? null;
  if (slash && !slash[3]) { date = new Date(now.getFullYear(), slash[1] - 1, Number(slash[2])); if (date < today) date.setFullYear(date.getFullYear() + 1); if (date.getMonth() !== slash[1] - 1) return null; }
  if (!date) { const due = resolveTime(`${word} at 11:59 pm`, now).due; if (!due) return null; date = new Date(due); date.setHours(0, 0, 0, 0); }
  const clocked = HOUR.exec(m[1]), hour = clocked && [clocked[0], clocked[1] ?? clocked[4], clocked[2] ?? clocked[5], clocked[3] ?? clocked[6]], h = hour ? Number(hour[1]) : null; if (hour && (h < 1 || h > 12 || Number(hour[2] ?? 0) > 59)) return null;
  // A bare 2 is the afternoon, a bare 9 the morning.
  const at = hour ? (h % 12 + (/^p/i.test(hour[3] ?? "") || !hour[3] && (h < 7 || h === 12) ? 12 : 0)) * 60 + Number(hour[2] ?? 0) : null;
  const n = m[4] ? NUMBER[m[4].toLowerCase()] ?? Number(m[4]) : 0, unit = m[5]?.[0].toLowerCase(), clock = new Date(date); clock.setMinutes(at ?? 0);
  if (unit === "h" && at === null) return null;
  const due = unit === "h" ? new Date(+clock - n * 3600e3) : new Date(date.getFullYear(), date.getMonth(), date.getDate() - (m[4] ? n * (unit === "w" ? 7 : 1) : m[3].toLowerCase() === "before" ? 1 : 0), /night|evening/i.test(m[2] ?? "") ? 19 : /morning/i.test(m[2] ?? "") && m[3].toLowerCase() === "of" ? 8 : 9);
  const what = m[1].replace(day[0], " ").replace(HOUR, " ").replace(/^(?:i|we)(?:'ve| have|'ve got| have got| got)? (?:an? |my )?|^(?:there's|there is|it's|its) (?:an? )?/i, "").replace(/\b(?:is|are|on|at|and)\s*$/i, "").replace(/\s+([,.])/g, "$1").replace(/\s+/g, " ").replace(/[\s,;:.]+$/, "").trim();
  if (what.length < 2) return null;
  const when = `${long(date)}${at === null ? "" : ` at ${new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(clock)}`}`;
  if (due <= now) return { reply: `${what[0].toUpperCase()}${what.slice(1)} is on ${when}, so that time has gone by already. Tell me another one, such as “remind me in an hour”.` };
  return { action: "set", text: `${what} (${when})`, due, reason: null };
}

// "Remind me a week before easter", "remind me to buy flowers 3 days before mother's day": the calendar on the wall knows the day.
const AHEAD = new RegExp(`^(?:(?:hey|ok|okay|and|so|please|can you|could you) )*remind me (?:(?:to|about) (.{2,80}?) )?(?:${AMOUNT}|(?:the )?(day|night|evening)) before (.{3,40}?)(?: (?:to|about) (.{2,80}))?$`, "i");
/** @param dayOf the day a phrase such as "easter" or "june 12" stands for, or null */
export function beforeDate(text, now, dayOf) {
  const m = AHEAD.exec(String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "")); if (!m) return null;
  const name = m[5], date = /^(?:it|that|this|then|the (?:date|day|appointment|event|meeting))$/i.test(name) ? null : dayOf(name.toLowerCase().replace(/^(?:the|my|our) (?=.*day$)/, ""), now), unit = (m[3] ?? "day")[0].toLowerCase(), n = m[2] ? NUMBER[m[2].toLowerCase()] ?? Number(m[2]) : 1; if (!date || !n || unit === "h") return null;
  const due = new Date(date.getFullYear(), date.getMonth(), date.getDate() - n * (unit === "w" ? 7 : 1), /night|evening/i.test(m[4] ?? "") ? 19 : 9), errand = (m[1] ?? m[6] ?? "").trim(), dated = !/^(?:(?:on |next |this )?\w+day|tomorrow|(?:the )?\d.*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w* \d.*)$/i.test(name) || /'?s day$/i.test(name), title = name.replace(/\b(valentine|mother|father|new year|president|veteran|parent|patrick)s(?= (?:day|eve)\b)/i, "$1's").replace(/(?<=^|\s)\p{Ll}/gu, letter => letter.toUpperCase()).replace(/ (?=Of |The )/g, " ");
  if (due <= now) return { reply: `${title} is on ${long(date)}, so that time has gone by already. Tell me another one, such as “remind me tomorrow at 9”.` };
  return { action: "set", text: errand ? dated ? `${errand} (${title} is on ${long(date)})` : errand : `${title} (${long(date)})`, due, reason: null };
}

/**
 * The dentist is moved or taken off the calendar, and "remind me an hour
 * before" was asked for: that reminder goes along. { reminders, say }, or null
 * when none of them is about it. `to` is null when the event is gone.
 */
export function remindersAlong(reminders, event, to, now = new Date()) {
  // "Dentist (Friday, ...)", and "brush my teeth (Dentist, Friday, ...)" when there is something to do before it.
  const name = event.title.toLowerCase(), inside = r => r.text.toLowerCase().lastIndexOf(` (${name}, `), about = reminders.filter(r => (r.text.toLowerCase().startsWith(`${name} (`) || inside(r) > 0) && r.text.includes(long(new Date(event.start)))); if (!about.length) return null;
  const rest = reminders.filter(r => !about.includes(r)), many = about.length > 1;
  if (!to) return { reminders: rest, say: ` I took away ${many ? "the reminders" : "the reminder"} for it too.` };
  const start = new Date(to.start), shift = start - new Date(event.start), when = `${long(start)}${to.allDay ? "" : ` at ${new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(start)}`}`;
  const moved = about.map(r => ({ ...r, text: inside(r) > 0 ? `${r.text.slice(0, inside(r))} (${to.title}, ${when})` : `${to.title} (${when})`, due: new Date(Date.parse(r.due) + shift).toISOString() })).filter(r => Date.parse(r.due) > +now + 60000);
  return { reminders: [...rest, ...moved].sort((a, b) => Date.parse(a.due) - Date.parse(b.due)), say: moved.length ? ` ${many ? "The reminders" : "The reminder"} moved along with it.` : ` The time to remind you has gone by now, so I took ${many ? "those reminders" : "that reminder"} away.` };
}

// DAILY-SUMS-1: "remind me then", "set an alarm for then", right after she said when to leave, sleep or look again.
const THEN = /^(?:(?:ok|okay|and|so|please|can you|could you|great|perfect|thanks?),? )*(?:(?:remind|tell|alert|ping|nudge) me(?: to ([^.?!]{2,60}?))? (?:then|at that time)|set (?:me )?(?:an?|the) (alarm|reminder) (?:for|at) (?:then|that(?: time)?|it)|(wake) me(?: up)? (?:then|at that time))(?: please)?[.!?]*$/i;
/** @returns the sentence with the time in it, such as "remind me to leave at 7:25", or "" */
export function thenSaid(text, answer) {
  const ask = THEN.exec(String(text ?? "").replace(/\s+/g, " ").trim()), told = ask && /^(Leave by|Be asleep by|At) \*\*([\d:]+(?: [AP]M)?|noon|midnight)\*\*/i.exec(String(answer ?? "")); if (!told) return ""; told[2] = told[2].replace(/[ap]m$/, half => half.toUpperCase());
  if (/^alarm$/i.test(ask[2] ?? "") || ask[3]) return `set an alarm for ${told[2]}`;
  return `remind me to ${ask[1] ?? { "Leave by": "leave", "Be asleep by": "go to bed", At: "look at the time" }[told[1]]} at ${told[2]}`;
}
