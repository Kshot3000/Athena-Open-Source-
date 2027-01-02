/**
 * CAL-TALK-1: the everyday questions about the owner's days: "when is the
 * dentist", "what's on friday", "am I free after 3", "when am I free this
 * week", "where is my next meeting". Her model has no calendar, so whatever is
 * not read here it could only make up.
 *
 * What is surely about the calendar is always answered. "What's on friday" and
 * "when is the dentist" may be about something else, so they count only when
 * the calendar holds something for them. Pure: no page and no model, and every
 * function takes `now`.
 */
import { clockWords, dayName, dayStart, eventWords, findEvents, hasDay, leftover, plainTitle, readSpan, readWhen, sameDay, timeWords, within } from "./calendar-source.mjs";
import { kept, RegExp } from "./kept-pattern.mjs";
import { CLOCK_WORDS, parseClock } from "./reminder-times.mjs";

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const flat = text => String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
const cap = text => text && text[0].toUpperCase() + text.slice(1);
const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|also)[, ]+)*(?:athena[,:]?\s+)?(?:(?:can|could|would|will) you\s+)?(?:please\s+)?(?:(?:tell me|check|let me know|do you know|remind me) (?=(?:what|when|where|how|who|if|whether)\b)(?:if |whether )?)?/i;
const TAIL = /(?:,? (?:please|thanks|thank you|again|exactly|by the way|btw))+$/i;
const CAL = "(?:my |the |our )?(?:calendar|schedule|agenda|diary)", THING = "(?:appointment|meeting|event|booking)", THINGS = "(?:appointments?|meetings?|events?|bookings?|calls?|things?)";

// ── The stretch of time a question is about ─────────────────────
// "After lunch" and "before dinner" are parts of a day here, not a clock to ring at.
const FROM = { breakfast: 9, lunch: 13, school: 15.5, work: 17.5, dinner: 19.5, supper: 19.5 }, UNTIL = { breakfast: 8, lunch: 12, school: 8, work: 9, dinner: 18, supper: 18 };
const OPEN = new RegExp(`\\b(after|past|from|before|until|till) (${CLOCK_WORDS}|breakfast|lunch|school|work|dinner|supper)(?: (?:onwards?|or later|on))?(?=$|[ ,])`, "i");
const ONE_CLOCK = "(\\d{1,2}(?::[0-5]\\d)?(?: ?[ap]\\.?m\\b\\.?)?|noon|midnight)", TWO_CLOCKS = new RegExp(`\\b(?:from|between) ${ONE_CLOCK} ?(?:to|and|until|till|-) ?${ONE_CLOCK}(?=$|[ ,])`, "i");
/** TIMES-REAL-1: "friday from 12 to 2". "12 to 2" alone was read as twelve minutes to two. */
function clockSpan(words, m, now) {
  const rest = flat(`${words.slice(0, m.index)} ${words.slice(m.index + m[0].length)}`).replace(/^(?:on|for)$/i, ""), day = rest ? readSpan(rest, now) : { from: dayStart(now), to: dayStart(now, 1) };
  if (!day || rest && leftover(rest, now) || day.point || day.to - dayStart(day.from) > DAY + 2 * HOUR) return null;
  const [a, b] = [m[1], m[2]].map(said => parseClock(said)); if (!a || !b) return null;
  const late = day.from.getHours() >= 12, hour = clock => clock.hour + clock.minute / 60, bare = clock => !clock.explicit && clock.hour >= 1 && clock.hour <= 11;
  let from = hour(a), to = hour(b); if (bare(a) && (late || from < 8 || !bare(b) && to > 12 && from < 7)) from += 12; if (bare(b)) while (to <= from) to += 12; if (to <= from) to += 24; if (to > 24 || from >= 24) return null;
  const start = dayStart(day.from), at = clock => new Date(start.getFullYear(), start.getMonth(), start.getDate(), 0, Math.round(clock * 60));
  return { from: at(from), to: at(to), label: `${dayName(start, now)} from ${clockWords(at(from))} to ${clockWords(at(to))}` };
}
/** "After 3", "tomorrow before lunch": { from, to, label }, or null when other words are left. */
export function openSpan(text, now) {
  const words = flat(text), both = TWO_CLOCKS.exec(words); if (both) return clockSpan(words, both, now);
  const m = OPEN.exec(words); if (!m) return null;
  const rest = flat(`${words.slice(0, m.index)} ${words.slice(m.index + m[0].length)}`).replace(/^(?:on|for)$/i, ""), day = rest ? readSpan(rest, now) : { from: dayStart(now), to: dayStart(now, 1) };
  if (!day || rest && leftover(rest, now) || day.point || day.to - dayStart(day.from) > DAY + 2 * HOUR) return null;
  const late = /^(?:after|past|from)$/i.test(m[1]), named = (late ? FROM : UNTIL)[m[2].toLowerCase()], clock = named === undefined ? parseClock(m[2]) : null;
  if (named === undefined && !clock) return null;
  const start = dayStart(day.from), at = hour => new Date(start.getTime() + hour * HOUR), said = clock ? clock.hour + clock.minute / 60 : named;
  // A bare "after 3" is the afternoon, and "after 8" the evening once the morning has gone by.
  const bare = clock && !clock.explicit && clock.hour >= 1 && clock.hour <= 11, edge = at(bare && (clock.hour < 7 || sameDay(start, now) && at(said) < now) ? said + 12 : said);
  return { from: late ? edge : day.from, to: late ? dayStart(start, 1) : edge, label: `${dayName(start, now)} ${late ? "after" : "before"} ${clockWords(edge)}` };
}
/** Any stretch, with nothing left over: "tomorrow", "this week", "friday after 2". */
export function spanIn(text, now) {
  const words = flat(text).replace(/^(?:for|on|over|during) (?=\S)/i, "").replace(/^the (?=(?:mon|tues|wednes|thurs|fri|satur|sun)day\b)/i, ""); if (!words) return null;
  const open = openSpan(words, now); if (open) return open;
  const ahead = /^(?:in |within )?(?:the )?next (few|couple(?: of)?|\d{1,2}|two|three|four|five|six|ten) (day|week)s$/i.exec(words); if (ahead) { const n = (Number(ahead[1]) || { two: 2, three: 3, four: 4, five: 5, six: 6, ten: 10 }[ahead[1].toLowerCase()] || 3) * (/w/i.test(ahead[2]) ? 7 : 1); return { from: dayStart(now), to: dayStart(now, n + 1), label: `in the next ${n} days` }; }
  const until = /^(?:between (?:now|today) and|from (?:now|today) (?:to|until|till)) (.+)$/i.exec(words), end = until && spanIn(until[1], now); if (end?.to > now) return { from: dayStart(now), to: end.to, label: `from now until ${end.label.replace(/^on /, "")}` };
  const span = readSpan(words, now); return span && !leftover(words, now) ? span : null;
}
const weekAhead = now => ({ from: dayStart(now), to: dayStart(now, 7), label: "in the next seven days" }), today = now => readSpan("today", now);

// ── What is surely about the owner's days ───────────────────────
const DAYS_LOOK = /^(?:what(?:'s| is| does| will|s)|how(?:'s| is| does| will|s)) (.{3,30}?) (?:look(?:ing)?(?: like)?|shaping up)(?: for me)?$/i;
const MINE_LIKE = /^(?:what|how)(?:'s| is| will) my (day|week|weekend|month|morning|afternoon|evening|(?:mon|tues|wednes|thurs|fri|satur|sun)day)(?: (?:be|going to be))?(?: like)?$/i;
const SCHEDULE = /^(?:(?:what(?:'s| is)|show me|read me|give me|check|see|open) )?(?:(?:my|our|the) )?(?:(.{3,25}?)(?:'s)? )?(?:schedule|agenda|itinerary)(?: (?:for|on))?(?: (.{3,40}))?$/i;
const THROUGH = /^(?:walk|run|take|talk) me through (?:my |the rest of my )?(.{3,30})$/i;
const DOING = [
  /^what (?:are we|am i|are my|do we|have we) (?:doing|up to|having|got|have)(?: (?:planned|scheduled|going on|on))*\b(.*)$/i,
  /^what (?:else |all )?(?:do i|do we|have i|have we) (?:have|got)(?: (?:left|planned|scheduled|going on|coming up|on))*\b(.*)$/i,
  /^(?:what(?:'s| is)|is there anything|do i have anything|do we have anything|anything) (?:planned|scheduled|coming up)(?: for me| for us)?\b(.*)$/i,
  /^(?:do i|do we) have (?:anything|something|plans|any plans|stuff)(?: (?:planned|scheduled|going on|coming up|on))*\b(.*)$/i,
  new RegExp(`^(?:what(?:'s| is)|is there anything|do i have anything|anything) (?:on|in) ${CAL}\\b(.*)$`, "i"),
  new RegExp(`^(?:how many|which|what|any) (?:more )?${THINGS} (?:do i have|do we have|have i got|are there|are left)(?: (?:left|planned|scheduled))?\\b(.*)$`, "i"),
  /^how busy (?:am i|are we|is)\b(.*)$/i,
  /^(?:am i|are we|have i|have we|do i have) (?:doing |got )?anything (?:on |planned |going on )?(.*)$/i,
  /^got anything (?:on |planned |going on )?(.*)$/i,
  /^what(?:'s| is) on (?:my|our) plate\b(.*)$/i,
  /^who (?:am i|are we) (?:meeting|seeing|meeting with)\b(.*)$/i,
];
const FREE = /^(?:am i|are we|will i be|will we be) (free|busy|available|booked)\b(.*)$/i, ROOM = /^do (?:i|we) have (?:any |some )?(?:time|room|free time)(?: (?:for|to) .{2,40}?)?( (?:today|tonight|tomorrow|this|next|on|after|before|at)\b.*)$/i;
const DAY_FREE = /^is (?:my )?(.{3,30}?) (free|open|clear|busy|booked)$/i, CAN = /^(?:can|could) (?:i|we) (?:do|make|manage) ((?:on |this |next )?\w+day\b.*|tomorrow\b.*|today\b.*)$/i;
const SLOTS = [
  /^when (?:am i|are we|will i be) (?:free|available|not busy|open)\b(.*)$/i,
  /^(?:what|which) (?:times?|slots?|days?|hours?) (?:am i|are we) (?:free|available|open)\b(.*)$/i,
  /^when do (?:i|we) have (?:some |any )?(?:time|free time|room|a gap)\b(.*)$/i,
  /^(?:find|show)(?: me)? (?:a |some |my )?(?:free (?:times?|hours?|slots?)|gaps?)\b(.*)$/i,
];
const FIRST_DUE = /^what(?:'s| is) the (first|last) thing (?:(?:that )?(?:i|we) (?:have|need|'ve got) to do|(?:i|we) have(?: on)?|for me|on my (?:plate|agenda))\b ?(.+)$/i, EDGE = [
  new RegExp(`^(?:what(?:'s| is)|when(?:'s| is)|what time(?:'s| is)) (?:my|our|the) (first|last|earliest|latest) (?:${THING}|call|thing|one)(?: (?:i have|on ${CAL}))?\\b(.*)$`, "i"),
  /^(?:what time|when) (?:do i|does my day|do we|am i|are we) (start|begin|end|finish|done|finished)\b(?: (?:my day|work))?(.*)$/i,
];
const NEXT = new RegExp(`^(?:what(?:'s| is) next (?:on ${CAL}|for me(?: today)?|today)|what (?:do i|do we) have next(?: on ${CAL})?|(?:what|when)(?:'s| is) (?:my|the) next (?:${THING}|call|thing)(?: (?:on ${CAL}|i have))?|when(?:'s| is| do i have) (?:my|the|a) next (?:${THING}|call)|who(?:'s| is) my next (?:${THING}|call) with)$`, "i");
/** "What do I have to do next": the soonest of everything, not only of the calendar. */
const NEXT_ANY = /^(?:what(?:'s| is) (?:the |my )?next(?: thing)?(?: (?:(?:that )?i (?:have|need|ought|'ve got|got) to do|to do|i should do|on my (?:list|plate|agenda)))|what do (?:i|we) (?:have|need) to do next|what(?:'s| is) (?:coming up next(?: for me)?|up next for me)|what(?:'s| is) next (?:for me(?: today)?|today))$/i;
/** "When did I last see the dentist": a day gone by, when the calendar holds one. */
const LAST_TIME = [/^when (?:did (?:i|we) last|was the last time (?:i|we)) (?:go to|went to|see|saw|visit|visited|have|had|meet|met)(?: with)?(?: (?:a|an|the|my|our))? (?<what>.{2,50})$/i, kept(`^when (?:was|were) (?:my|our|the) last (?<what>.{2,50}?)$`, "i"), /^how long (?:ago|has it been|is it) (?:was|since) (?:my last|i (?:last )?(?:went to|saw|visited)(?: (?:a|an|the|my))?|the last) (?<what>.{2,50})$/i];
/** The newest one that is over, by the words that were said: { do, event }, or null. @param events(from, to) */
export function parseLastTime(content, events, now = new Date()) {
  const ask = flat(content).replace(/[?.!\s]+$/, "").replace(TAIL, "").replace(LEAD, ""); for (const form of LAST_TIME) { const what = form.exec(ask)?.groups.what; if (what && !/^(?:it|that|this|one|time|them|him|her|you)$/i.test(what)) { const event = lastOf(events(dayStart(now, -800), now), what, now); return event && { do: "lasttime", event }; } }
  return null;
}
export function lastOf(events, what, now) { const at = about(events.filter(e => e.end <= now), what, new Date(0)); return at.sort((a, b) => b.start - a.start)[0] ?? null; }
export function lastTimeReply(event, now) { const days = Math.round((dayStart(now) - dayStart(event.start)) / DAY); return `The last one on your calendar was ${plainTitle(event.title)}, ${dayName(event.start, now)}${event.allDay ? "" : ` from ${timeWords(event)}`}${days > 1 ? `, ${days} days ago` : ""}.`; }
/** @param rows reminders as { due, text }  @param bills what is to be paid as { at, name, cost, late } */
export function nextOfAll(events, rows, bills, now) {
  const next = events.filter(e => e.start > now && !e.allDay).sort((a, b) => a.start - b.start)[0], row = [...rows].filter(r => r.due > now).sort((a, b) => a.due - b.due)[0], late = bills.filter(bill => bill.late || bill.at <= now).map(({ name, cost }) => `${plainTitle(name)}, ${cost}`);
  const first = row && (!next || row.due < next.start), name = row && `${plainTitle(row.text)}, ${dayName(row.due, now)} at ${clockWords(row.due)}`, said = next && plainTitle(eventWords(next, now)).replace(/^./, letter => letter), all = first ? [name, said] : [said, name], [one, two] = all.filter(Boolean);
  return `${one ? `Next: ${one}.` : "Nothing is coming up this week."}${two ? ` After that: ${two}.` : ""}${late.length ? ` To pay today: ${late.slice(0, 3).join("; ")}.` : ""}`;
}
const NEXT_WHERE = new RegExp(`^where(?:'s| is| do i (?:have to |need to )?(?:go|be) for| am i going for) my next (?:${THING}|call|thing)$`, "i"), NEXT_UNTIL = new RegExp(`^how (?:long|much time|many (?:minutes|hours))(?: is it| do i have| is there| left)?(?: left)? (?:until|till|til|to|before) my next (?:${THING}|call|thing)(?: starts)?$`, "i"), NEXT_LONG = new RegExp(`^how long is my next (?:${THING}|call|thing)$`, "i");

function sureAsk(ask, now) {
  let m;
  if (NEXT_ANY.test(ask)) return { do: "next", any: true };
  if (NEXT.test(ask)) return { do: "next" };
  if (NEXT_WHERE.test(ask)) return { do: "next", tell: "where" };
  if (NEXT_UNTIL.test(ask)) return { do: "next", tell: "until" };
  if (NEXT_LONG.test(ask)) return { do: "next", tell: "long" };
  if ((m = FREE.exec(ask))) { const span = spanIn(m[2], now); if (span) return { do: "free", span, ...(/busy|booked/i.test(m[1]) ? { busy: true } : {}) }; }
  if ((m = DAY_FREE.exec(ask))) { const span = spanIn(m[1], now); if (span) return { do: "free", span, ...(/busy|booked/i.test(m[2]) ? { busy: true } : {}) }; }
  if ((m = CAN.exec(ask))) { const span = spanIn(m[1], now); if (span) return { do: "free", span }; }
  if ((m = ROOM.exec(ask))) { const span = spanIn(m[1], now); if (span) return { do: "free", span }; }
  for (const each of SLOTS) if ((m = each.exec(ask))) { const span = m[1].trim() ? spanIn(m[1], now) : weekAhead(now); if (span && !span.point) return { do: "slots", span }; }
  if ((m = FIRST_DUE.exec(ask))) { const span = spanIn(` ${m[2]}`, now); if (span && !span.point) return { do: "edge", last: /last/i.test(m[1]), span, all: true }; }
  for (const each of EDGE) if ((m = each.exec(ask))) { const span = m[2].trim() ? spanIn(m[2], now) : today(now); // "When do I start", after a talk about a garden, is about the garden (`any`: app.js, outOfTheBlue).
    if (span && !span.point) return { do: "edge", last: /last|latest|end|finish|done/i.test(m[1]), span, ...(/^when (?:do|should|can) i (?:start|begin|finish)$/i.test(ask) ? { any: true } : {}) }; }
  if ((m = DAYS_LOOK.exec(ask))) { const span = spanIn(m[1].replace(/^(?:my|the) /i, "").replace(/^day$/i, "today").replace(/^(week|weekend|month|morning|afternoon|evening)$/i, "this $1"), now); if (span) return { do: "look", span }; }
  if ((m = MINE_LIKE.exec(ask))) { const span = spanIn(/day$/i.test(m[1]) && m[1].length > 3 ? m[1] : /^day$/i.test(m[1]) ? "today" : `this ${m[1]}`, now); if (span) return { do: "look", span }; }
  if ((m = SCHEDULE.exec(ask)) && !(m[1] && m[2])) { const said = m[1] ?? m[2], span = said ? spanIn(said, now) : weekAhead(now); if (span) return { do: "look", span }; }
  if ((m = THROUGH.exec(ask))) { const span = spanIn(m[1].replace(/^day$/i, "today").replace(/^(week|weekend|month|morning|afternoon|evening)$/i, "this $1"), now); if (span) return { do: "look", span }; }
  for (const each of DOING) if ((m = each.exec(ask))) { const span = m[1].trim() ? spanIn(m[1], now) : /on (?:my|our) plate/i.test(ask) ? today(now) : /coming up|how many|who /i.test(ask) ? weekAhead(now) : null; if (span) return { do: "look", span }; }
  return null;
}

// ── What counts only when her calendar holds something for it ───
const LOOSE = /^(?:what(?:'s| is) (?:on|happening|going on|up)|what(?:'s| is) the plan|what are the plans|(?:is there )?anything(?: (?:on|going on|happening|up)|(?= (?:after|before|today|tomorrow)\b))|plans?)(?: for)?\b(.*)$/i;
const HOLIDAYS = /^(?:christmas|xmas|new year|easter|thanksgiving|halloween|hanukkah|ramadan|eid|diwali|valentine|(?:mother|father|labor|memorial|independence|veterans|president)s?'?s? ?day|sunset|sunrise|spring|summer|fall|autumn|winter)\b/i;
const NAME = "(?:my |the |our |that )?(.{2,60}?)";
const TELL = [
  ["what", /^(?:what|who)(?:'s| is) (?:my|our|the) (.{2,60}?)(?: (?:with|about|for))?$/i],
  ["yes", new RegExp(`^(?:is|are) ${NAME} still (?:on|happening|going ahead|scheduled|planned|a go)$`, "i")],
  ["yes", new RegExp(`^(?:did|have) (?:i|we|you)(?: already)? (?:put|add(?:ed)?|saved?|enter(?:ed)?|book(?:ed)?) ${NAME} (?:on|to|in) ${CAL}$`, "i"), true],
  ["yes", new RegExp(`^(?:is|are) ${NAME} (?:already |still )?(?:on|in) ${CAL}$`, "i"), true],
  ["yes", new RegExp(`^(?:do i|do we|have i got|have we got|did i have)(?: still)?(?: have)?(?: got)? (?:an? |any )?${NAME}(?: (?:scheduled|planned|coming up|booked))?$`, "i")],
  ["until", new RegExp(`^how (?:long|much time|many (?:hours|minutes|days))(?: is it| do i have| is there| have i got| left)?(?: left)? (?:until|till|til|to|before) ${NAME}(?: (?:starts?|begins?))?$`, "i")],
  ["long", new RegExp(`^how long (?:is|are|does|will|do) ${NAME}(?: (?:take|last|go|run|be|supposed to be))?$`, "i")],
  ["end", new RegExp(`^(?:when|what time) (?:does|will|do|is) ${NAME} (?:end|finish|get out|over|done|finished|be over|be done)$`, "i")],
  ["where", new RegExp(`^where(?:'s| is| are| am i (?:meeting|seeing|having)| do i (?:have to |need to )?(?:go|be) for) ${NAME}$`, "i")],
  ["when", new RegExp(`^(?:when|what time|what day|which day|what date)(?:'s| is| are| does| do) ${NAME}(?: (?:start|begin|at|on|scheduled(?: for)?|set for|supposed to be))?$`, "i")],
  ["when", new RegExp(`^(?:when|what time|what day|which day) (?:do i|do we|am i|are we) (?:have |see |seeing |meet |meeting |having |go to |going to |visit |visiting |get |getting )?(?:to (?:see|meet|go to|be at) )?(?:an? )?${NAME}$`, "i")],
];
// CAL-HOUR-1: "my 3pm", "the 3 o'clock meeting", "lunch at noon": the hour is part of what it is called.
const HOUR_SAID = new RegExp(`(?:(?<=^|\\s)at )?(?<![\\w:.$])${CLOCK_WORDS}(?![\\w:%])`, "gi"), HOUR_SIGN = /^at |\d ?[ap]\.?m\b|\d[:.]\d|clock|noon|midday|midnight|past|quarter|half/i;
/** The hour in a name, and the name without it: { at: { minutes, sure }, rest }, or null. "My 3 day trip" has none. */
export function hourIn(text) {
  for (const m of flat(text).matchAll(HOUR_SAID)) {
    const clock = HOUR_SIGN.test(m[0]) ? parseClock(m[0]) : null; if (!clock) continue;
    return { at: { minutes: clock.hour * 60 + clock.minute, sure: clock.explicit || clock.hour > 12 }, rest: flat(`${m.input.slice(0, m.index)} ${m.input.slice(m.index + m[0].length)}`) };
  }
  return null;
}
/** Whether something starts at that hour. A bare 3 is either one. */
export const startsAt = (e, at) => { const minutes = e.start.getHours() * 60 + e.start.getMinutes(); return !e.allDay && (minutes === at.minutes || !at.sure && minutes % 720 === at.minutes % 720); };
/** "My 3pm", "the 3pm meeting", "the one at 3": nothing but the hour tells which one. */
export const onlyHour = what => /^(?:(?:my|the|our) )?(?:appointment|meeting|event|booking|thing|one)?$/i.test(flat(what));
const hourWords = at => (at.sure ? clockWords(new Date(2000, 0, 1, 0, at.minutes)) : clockWords(new Date(2000, 0, 1, 0, at.minutes)).replace(/ [ap]m$/, ""));

/** The words of a name and the day and hour said with it: "lunch with Mara tomorrow", "my 3pm". */
export function named(text, now) {
  const hour = hourIn(text);
  if (hour) { const day = hasDay(hour.rest, now); return { what: flat(day ? readWhen(hour.rest, now).rest : hour.rest).replace(/^(?:an?|my|the|our)(?: |$)/i, ""), day, span: null, at: hour.at }; }
  const when = readWhen(text, now), day = when && (when.allDay || when.guessed || when.day) ? when.day ?? dayStart(when.start) : null, week = !day && /\b(?:this|next) (?:week|month)$|\bthis weekend$/i.exec(text), span = week ? readSpan(week[0], now) : null;
  return { what: flat(day ? when.rest : week ? text.slice(0, week.index) : text).replace(/^(?:an?|my|the) /i, ""), day, span };
}

/**
 * A question about the owner's calendar, or null for everything else.
 * @param {object[]} events what the calendar holds
 */
// CALENDAR-PAST-1: "what was on my calendar yesterday". Only days to come were understood, and her model made a day up.
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"], GONE = "(yesterday(?: (?:morning|afternoon|evening))?|last night|the day before yesterday|last (?:week|weekend|month)|(?:on |last |on last )?(?:" + WEEKDAYS.join("|") + ")|(?:\\d{1,2}|two|three|a couple of) days ago)";
const PAST = new RegExp(`^(?:what (?:was|did (?:i|we) have|did (?:i|we) do|(appointments|meetings|events|plans)(?: did (?:i|we) have| were there| were))|did (?:i|we) have (?:anything|something|plans|(?:any |an? )?(appointments?|meetings?|events?))|was there anything)(?: (?:going on|planned|scheduled))?(?: (?:on|in) (?:(my|our|the) (?:calendar|schedule|agenda)))?(?: for)? ${GONE}(?: (on|in) (?:my|our|the) (?:calendar|schedule|agenda))?$`, "i");
/** The days of "yesterday" and "last week", and whether the calendar was named. */
function pastLook(ask, now) {
  const m = PAST.exec(ask); if (!m) return null; const said = m[4].toLowerCase(), day = (back, label, from = 0, to = 24) => { const start = dayStart(now, -back); return { from: new Date(+start + from * HOUR), to: to === 24 ? dayStart(start, 1) : new Date(+start + to * HOUR), label }; };
  const week = back => dayStart(now, -((now.getDay() + 6) % 7) - 7 * back), name = WEEKDAYS.find(each => said.endsWith(each)), ago = /^(\d+|two|three|a couple of) days ago$/.exec(said);
  const span = said.startsWith("yesterday ") ? day(1, said, ...{ morning: [0, 12], afternoon: [12, 18], evening: [17, 24] }[said.split(" ")[1]]) : said === "yesterday" ? day(1, said) : said === "last night" ? day(1, said, 17) : said === "the day before yesterday" ? day(2, said)
    : said === "last week" ? { from: week(1), to: week(0), label: said } : said === "last weekend" ? { from: dayStart(week(now.getDay() === 0 ? 0 : 1), now.getDay() === 0 ? -2 : 5), to: dayStart(week(now.getDay() === 0 ? 0 : 1), now.getDay() === 0 ? 0 : 7), label: said } : said === "last month" ? { from: new Date(now.getFullYear(), now.getMonth() - 1, 1), to: new Date(now.getFullYear(), now.getMonth(), 1), label: said }
    : ago ? day(Number(ago[1]) || (ago[1] === "three" ? 3 : 2), said) : day((now.getDay() - WEEKDAYS.indexOf(name) + 7) % 7 || 7, `last ${name.replace(/^./, letter => letter.toUpperCase())}`);
  return { span, sure: !!(m[1] || m[2] || m[3] || m[5]) };
}

export function parseCalendarAsk(content, now = new Date(), events = []) {
  const ask = flat(content).replace(/[?.!\s]+$/, "").replace(TAIL, "").replace(LEAD, ""); if (!ask || ask.length > 120 || /[?!;:]/.test(ask)) return null;
  const gone = pastLook(ask, now); if (gone) return gone.sure || within(events, gone.span.from, gone.span.to).length ? { do: "look", span: gone.span } : null;
  const sure = sureAsk(ask, now); if (sure) return sure;
  // "Tell me when the dentist is", and "how long does a visit take" asks about the world.
  const turned = ask.replace(/^(when|what time|what day|where) (.{2,60}?) (is|are)$/i, "$1 $3 $2").replace(/^(when|what time) (.{2,60}?) (start|begin|end|finish)e?s$/i, "$1 does $2 $3"), general = /^(?:how long|when|what time|where) (?:is|are|does|do|will) an? /i.test(turned); if (general) return null;
  const loose = LOOSE.exec(ask);
  // "What's happening today" may be the news, and "what's on tonight" the television.
  if (loose) { const span = loose[1].trim() ? spanIn(loose[1], now) : null; return span && (!/happening|going on|up/i.test(ask) || span.from >= dayStart(now, 1) || span.to - span.from > 2 * DAY) && within(events, span.from, span.to).length ? { do: "look", span } : null; }
  // "What's at 3" and "what's tomorrow at 3", when something is there.
  const then = /^what(?:'s| is)(?: there)? ((?:at \S|.{3,20} at \S).*)$/i.exec(ask), when = then && spanIn(then[1], now); if (when?.point && within(events, when.from, when.to).length) return { do: "look", span: when };
  for (const [tell, pattern, surely] of TELL) {
    const m = pattern.exec(turned); if (!m) continue;
    const { what, day, span, at } = named(m[1], now); if (at) { const asked = hourAsk(ask, tell, { what, day, at }, events, now, surely); if (asked) return asked; continue; } if (tell === "what" || !what && !day || HOLIDAYS.test(what) || /^(?:it|that|this|them|there|here|he|she|they|one)$/i.test(what)) continue;
    const found = about(events, what, now, day, span), calls = new RegExp(`\\b${THING}$`, "i").test(what);
    // "How long is the flight" and "where is the dentist" may ask about the world: then only with "my", or with a place noted.
    const mine = surely || calls || /\b(?:my|our)\b/i.test(ask) || tell === "where" && / (?:am i|do i) /i.test(ask);
    if (tell === "long" && !mine || tell === "where" && !mine && !found[0]?.place) continue;
    // "The meeting" is one of hers, whatever its name.
    if (found.length || surely || calls && tell !== "yes" || calls && tell === "yes" && (day || span)) return { do: "about", tell, what, day, ...(span ? { span } : {}), ...(tell === "until" && /^how many days\b/i.test(ask) ? { days: true } : {}) };
  }
  return null;
}
/** A question about "my 3pm". When only the hour tells which one, it has to be the owner's, or be there. */
function hourAsk(ask, tell, { what, day, at }, events, now, surely = false) {
  if (!/\b(?:my|our|the)\b/i.test(ask)) return null;
  return about(events, what, now, day, null, at).length || surely || onlyHour(what) && /\b(?:my|our)\b/i.test(ask) ? { do: "about", tell: tell === "what" ? "when" : tell, what, day, at } : null;
}
/** Those a name means. "The meeting" alone is every one that is called so, or else what comes next with an hour. */
export function about(events, what, now, day = null, span = null, at = null) {
  if (at) {
    // "My 3pm" is today's, or else tomorrow's. One that is further off is not taken for it: see hourReply.
    const bare = onlyHour(what), hits = (bare ? events.filter(e => e.end > now && (day ? sameDay(e.start, day) : e.start < dayStart(now, 2))) : about(events, what, now, day, span)).filter(e => startsAt(e, at)).sort((a, b) => a.start - b.start);
    const kind = flat(what).toLowerCase(), called = bare && /^(?:appointment|meeting|event|booking)$/.test(kind) ? hits.filter(e => e.title.toLowerCase().includes(kind)) : [], first = called[0] && sameDay(called[0].start, hits[0].start) ? called : hits;
    return first.filter(e => sameDay(e.start, first[0].start));
  }
  const inside = e => !span || e.start < span.to && e.end > span.from, plain = new RegExp(`^(?:next )?${THING}s?$`, "i").test(flat(what));
  if (plain) { const kind = flat(what).toLowerCase().replace(/^next /, "").replace(/s$/, ""), ahead = events.filter(e => e.end > now && inside(e) && (!day || sameDay(e.start, day))).sort((a, b) => a.start - b.start), called = ahead.filter(e => e.title.toLowerCase().includes(kind)); return called.length ? called : kind === "event" || kind === "appointment" ? ahead.filter(e => !e.allDay) : []; }
  // Whole words: "it" is not in "Visit".
  const words = flat(what).toLowerCase().split(/[^\p{L}\p{N}']+/u).filter(word => word && word.length < 4);
  return findEvents(events, what, now, day).filter(e => inside(e) && words.every(word => SMALL.has(word) || e.title.toLowerCase().split(/[^\p{L}\p{N}']+/u).includes(word)));
}
const SMALL = new Set(["the", "my", "our", "a", "an", "at", "for", "and", "to", "of", "in", "on"]);

// ── Answers ─────────────────────────────────────────────────────
const count = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;
/** "2 hours and 30 minutes", "3 days". */
export function spanWords(ms) {
  // Three days and more are said in whole days, the nearest: 9 days and 23 hours are 10.
  if (ms >= 2.95 * DAY) return count(Math.round(ms / DAY), "day");
  const all = Math.max(1, Math.round(ms / MIN)), days = Math.floor(all / 1440), hours = Math.floor(all / 60) % 24, minutes = all % 60;
  const parts = days ? [count(days, "day"), hours && days < 3 ? count(hours, "hour") : ""] : [hours ? count(hours, "hour") : "", minutes ? count(minutes, "minute") : ""];
  return parts.filter(Boolean).join(" and ");
}
const NO = { yes: "No, I can't find", when: "I can't find", where: "I can't find", until: "I can't find", long: "I can't find", end: "I can't find" };
/** One answer about one thing. `found` is what the name means, the soonest first. */
export function aboutReply(found, request, now) {
  const { tell, day, span } = request, coming = /^(?:next|upcoming|coming) (?=\S)/i, soonest = coming.test(request.what ?? ""), what = request.what?.replace(coming, ""), name = what || (day ? dayName(day, now) : "");
  if (!found.length && new RegExp(`^${THING}s?$`, "i").test(what)) return `${tell === "yes" ? "No, there" : "There"} is no ${what.toLowerCase().replace(/s$/, "")} on your calendar${day ? ` ${dayName(day, now)}` : span ? ` ${span.label}` : ""}.`;
  if (!found.length) return `${NO[tell]} “${name}” on your calendar${day && what ? ` ${dayName(day, now)}` : span ? ` ${span.label}` : ""}.`;
  // One that repeats is one thing: its next day stands for it.
  const each = found.filter((e, i) => found.findIndex(o => o.source === "own" ? o.id === e.id : o.title === e.title && o.calendar === e.calendar) === i), e = each[0], words = plainTitle(eventWords({ ...e, one: true }, now)), title = plainTitle(e.title);
  if (tell === "where") return e.place ? `At ${plainTitle(e.place)}: ${title}, ${dayName(e.start, now)}${e.allDay ? "" : ` from ${timeWords(e)}`}.` : `No place is noted for ${words}.`;
  if (tell === "until" && e.end <= now) return `That is over: ${words}.`;
  if (tell === "until") return e.start <= now ? `${title} has started. It goes until ${clockWords(e.end)}.` : `${e.allDay ? count(Math.round((dayStart(e.start) - dayStart(now)) / DAY), "day") : cap(request.days && e.start - now > DAY ? count(Math.round((dayStart(e.start) - dayStart(now)) / DAY), "day") : spanWords(e.start - now))} until ${words}.`;
  if (tell === "long") return e.allDay ? `${title} is all day${e.end - e.start > DAY + 2 * HOUR ? `, ${count(Math.round((e.end - e.start) / DAY), "day")}` : ""}, from ${dayName(e.start, now).replace(/^on /, "")} on.` : `On your calendar it takes ${spanWords(e.end - e.start)}: ${words}.`;
  if (tell === "end") return e.allDay ? `${words}.` : `At ${clockWords(e.end)}: ${words}.`;
  const yes = tell === "yes" ? "Yes. " : "";
  if (each.length === 1) return e.every ? `${yes}${plainTitle(eventWords({ ...e, one: false }, now))}. The next one is ${dayName(e.start, now)}.` : `${yes}${words}.`;
  // "My next dentist appointment" is one thing, however many follow.
  if (soonest) return `${yes}${words}. ${each.length === 2 ? "There is one more" : `There are ${each.length - 1} more`} after it.`;
  return `${yes}There are ${each.length}:\n${each.slice(0, 6).map(one => `- ${plainTitle(eventWords({ ...one, one: true }, now))}`).join("\n")}${each.length > 6 ? `\n\nAnd ${each.length - 6} more. Open the calendar to see them all.` : ""}`;
}
/** Nothing starts at the hour that was said: { say, event }, with what comes next at that hour. */
export function hourReply(events, { what, day, at }, now) {
  const name = flat(what).toLowerCase().replace(/^(?:thing|one)$/, ""), none = `There is ${name ? `no ${name}` : "nothing"} at ${hourWords(at)} on your calendar${day ? ` ${dayName(day, now)}` : !name || onlyHour(name) || /^calls?$/.test(name) ? " today or tomorrow" : ""}.`;
  const next = events.filter(e => e.start > now && startsAt(e, at)).sort((a, b) => a.start - b.start)[0]; if (!next) return { say: none, event: null };
  return { say: `${none} The next thing at that hour is ${plainTitle(eventWords({ ...next, one: true }, now))}.`, event: next };
}
/** The next thing, and where it is or how long until then. */
export function nextAbout(events, now, tell) {
  const next = events.filter(e => e.start > now && !e.allDay).sort((a, b) => a.start - b.start)[0];
  return next ? aboutReply([next], { tell, what: next.title }, now) : "Nothing is coming up in the next months.";
}
/** "Your first thing tomorrow is Lunch with Mara, from 12 pm to 1 pm." */
export function edgeReply(events, span, last, now, rows = null) {
  // "What's the first thing I have to do tomorrow": a reminder counts as well.
  if (rows) { const both = [...within(events, span.from, span.to).filter(e => !e.allDay).map(e => ({ at: e.start, words: `${plainTitle(e.title)}, ${span.to - span.from > DAY + 2 * HOUR ? `${dayName(e.start, now)} ` : ""}from ${timeWords(e)}` })), ...rows.map(r => ({ at: r.due, words: `${plainTitle(r.text)}, ${span.to - span.from > DAY + 2 * HOUR ? `${dayName(r.due, now)} ` : ""}at ${clockWords(r.due)}` }))].sort((a, b) => a.at - b.at); if (last) both.reverse(); const [one, two] = both; if (one) return `The ${last ? "last" : "first"} thing ${span.label}: ${one.words}.${two ? ` ${last ? "Before" : "After"} that: ${two.words}.` : ""}`; }
  const all = within(events, span.from, span.to), timed = all.filter(e => !e.allDay), e = last ? [...timed].sort((a, b) => b.end - a.end)[0] : timed[0], notes = all.filter(e => e.allDay), note = notes.length ? ` All day: ${notes.slice(0, 5).map(one => plainTitle(one.title)).join(", ")}.` : "";
  if (!e) return notes.length ? `Nothing with an hour is on your calendar ${span.label}.${note}` : `Nothing is on your calendar ${span.label}.`;
  const many = span.to - span.from > DAY + 2 * HOUR;
  return `Your ${last ? "last" : "first"} thing ${span.label} is ${plainTitle(e.title)}, ${many ? `${dayName(e.start, now)} ` : ""}from ${timeWords(e)}${e.place ? `, at ${plainTitle(e.place)}` : ""}.${note}`;
}
/** The hours of one stretch that nothing takes, as words: "until 12 pm and after 1 pm". "" when none is left. */
function gaps(events, from, to, whole) {
  const busy = within(events, from, to).filter(e => !e.allDay && !e.free && e.end > from).sort((a, b) => a.start - b.start), free = [];
  let at = from; for (const e of busy) { if (e.start - at >= 15 * MIN) free.push([at, e.start]); if (e.end > at) at = e.end; }
  if (to - at >= 15 * MIN) free.push([at, to]);
  if (!busy.length) return whole;
  const words = free.map(([a, b]) => +a === +from ? `until ${clockWords(b)}` : +b === +to ? `after ${clockWords(a)}` : `from ${clockWords(a)} to ${clockWords(b)}`);
  return words.length < 2 ? words[0] ?? "" : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}
/** When the owner is free, from what the calendar holds. */
export function slotsReply(events, span, now) {
  const from = new Date(Math.max(span.from, now)), oneDay = span.to - dayStart(span.from) <= DAY + 2 * HOUR;
  if (oneDay) { const words = gaps(events, from, span.to, "all"), label = span.label.replace(/^on /, ""); return words === "all" ? `You are free ${span.label}. Nothing is on your calendar then.` : words ? `${cap(label)} you are free ${words}.` : `You have no gap ${span.label}.`; }
  const lines = [];
  for (let day = dayStart(from); day < span.to && lines.length < 14; day = dayStart(day, 1)) { const words = gaps(events, new Date(Math.max(day, from)), new Date(Math.min(dayStart(day, 1), span.to)), sameDay(day, now) ? "from now on" : "all day"); lines.push(`- ${cap(dayName(day, now).replace(/^on /, ""))}: ${words || "no gap"}`); }
  return `You are free ${span.label}:\n${lines.join("\n")}`;
}
