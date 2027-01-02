/**
 * ROUTINE-1: things Athena does by herself at a set time. Pure logic: no DOM,
 * no network, no model, and every function takes `now`.
 *
 * "Every weekday at 7:30 tell me the weather, my calendar and the news."
 * "Remind me every day at 8 to take my pills."
 *
 * - Only the owner's own words make a routine. The time is read by the fixed
 *   rules here, never by the model, and her reply says what she understood.
 * - A routine holds asks, not actions. Each one goes in through the same door
 *   as if the owner had typed it, so Aegis, the permissions and every approval
 *   card apply on every run (ui/routine-runner.mjs).
 * - It can look things up and show them. Sending, buying, deleting and
 *   changing what she remembers are refused here, before anything is kept.
 * - The store is a versioned envelope on this device, checked again on load.
 */
import { kept, RegExp } from "./kept-pattern.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { looksSecret, parseMemoryCommand } from "./athena-memory.mjs";
import { parseClock, parseReminderCommand } from "./athena-reminders.mjs";
import { everyBefore } from "./before-thing.mjs";
import { isEvent } from "./calendar-nouns.mjs";
import { deviceStorage } from "./device-storage.mjs";
import { DAY_LIST as ANY_DAYS, namedDays, nextDate } from "./named-days.mjs";
import { toYou } from "./remind-ask.mjs";
import { MOMENT_WORDS, digitClocks, plainTime } from "./reminder-times.mjs";
import { MOST_TIMES, dayFrom, dayKey, daysSaid, endLast, fallsOn, firstDay, gapOf, otherHours, plainDays, reach as daysFor, readRepeat, repeatQuestion, startDay, tidyRule, whenWords } from "./routine-rules.mjs";
export { whenWords };

export const ROUTINE_LIMITS = Object.freeze({ routines: 40, steps: 5, times: 4, text: 160, noticesEach: 7 });
export const ROUTINE_STORAGE_KEY = "athena.routines.v1";
export const ROUTINE_VERSION = 1;
/** Later than this after its time, she says when it was due. */
const LATE_MS = 5 * 60_000;

const flat = text => String(text ?? "").replace(/\s+/g, " ").trim();
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const ALL = [0, 1, 2, 3, 4, 5, 6], WEEKDAYS = [1, 2, 3, 4, 5], WEEKEND = [0, 6];
const PART_HOURS = Object.freeze({ morning: 8, afternoon: 14, evening: 19, night: 21 });
const DAY = "(?:sun|mon|tues|wednes|thurs|fri|satur)day", PART = "(?:morning|afternoon|evening|night)";
const DAY_LIST = `${DAY}s?(?:(?:, and |, | and |, or )(?:every |on )?${DAY}s?)*`;
const TIME = "(?:noon|midday|midnight|\\d{1,2}(?:[:.]\\d{2})?(?: ?[ap]\\.?m\\b\\.?)?)(?! ?(?:minutes?|hours?|%|percent|degrees)\\b)";
const CLOCK = `(?:at |@ ?)${TIME}(?:(?:, | and |, and )(?:at )?${TIME})*`;
const EVERY = `(?:(?:every|each) (?:${DAY_LIST}|weekday|weekend|day|${PART})|on (?:weekdays|weekends|(?:${DAY}s)(?:(?:, and |, | and )${DAY}s)*)|weekdays|weekends|daily)(?: (?:in the )?${PART})?`;
const WHEN = `(?:${EVERY}(?:,? ${CLOCK})?|${CLOCK},? ${EVERY})`;
// EVERYDAY-TIMES-1: "every day after lunch" as "every day at 1:00 pm". Only beside
// the days, and only when no clock is said: "every day at 5 ... before dinner" keeps its words.
const NEAR_MOMENT = new RegExp(`\\b(${EVERY})[, ]+(${MOMENT_WORDS})\\b|\\b(${MOMENT_WORDS})[, ]+(${EVERY})(?![\\w])`, "i");
const momentClocks = text => (kept(`(?:^|\\s)${CLOCK}`, "i").test(text) ? text : text.replace(NEAR_MOMENT, (all, every, after, before, days) => (every ? `${every} ${plainTime(after)}` : `${plainTime(before)} ${days}`)));
// "Remind me tomorrow about the monthly report" is one time only.
const OF_A_THING = /^(?!.*\b(?:every|each)\b).*\b(?:an?|the|my|our|your|his|her|their|this) (?:\w+ )?(?:hourly|weekly|bi-?weekly|fortnightly|monthly|yearly|annual)\b/i;
const NOT_YET = /\b(?:every|each) (?:other |second |single )?(?:\d+ |few |couple of )?(?:minutes?|hours?|weeks?|months?|years?|quarters?)\b|\bevery (?:other|second|\d+)\b|\b(?:hourly|monthly|yearly|fortnightly)\b/i;
const LEAD = /^(?:(?:hey|hi|ok|okay|and|also)[, ]+)*(?:athena[,:]?\s+)?(?:(?:can|could|would|will) you )?(?:please )?/i;

/** "Take meds 8pm daily", "every day 8am and 8pm": without its "at" the clock was lost, and she came at nine in the morning. */
const AMPM = "\\d{1,2}(?:[:.]\\d{2})? ?[ap]\\.?m\\b\\.?", AGAIN = /\b(?:every|each|daily|weekly|monthly|(?:week|(?:mon|tues|wednes|thurs|fri|satur|sun))(?:days|ends|nights))\b/i;
const bareClocks = text => AGAIN.test(text) ? text.replace(kept(`(?<!\\b(?:at|by|until|till?|from|to|the|my|an?|before|after|around|about|and|or|our|for|than|between|this|that|his|her|their|our) )(?<![\\d:/-])(${AMPM}(?:(?:, and |, | and | & )${AMPM})*)`, "i"), "at $1") : text;

/** "Every Monday and Friday evening at 7" as days and minutes of the day. */
function readWhen(phrase, looseClock = "") {
  const text = phrase.toLowerCase();
  const named = DAYS.flatMap((day, index) => kept(`\\b${day}s?\\b`, "i").test(text) ? [index] : []);
  const days = named.length ? named : /weekday/.test(text) ? WEEKDAYS : /weekend/.test(text) ? WEEKEND : ALL;
  const part = kept(`\\b${PART}\\b`).exec(text)?.[0];
  const said = kept(CLOCK, "i").exec(looseClock || text)?.[0];
  if (!said) return { days, times: [PART_HOURS[part] * 60 || 540], assumed: true };
  const times = [];
  for (const raw of said.match(kept(TIME, "gi"))) {
    const clock = parseClock(raw);
    if (!clock) return null;
    let { hour } = clock;
    if (!clock.explicit) {
      if (part === "night" && hour === 12) hour = 0;
      else if (part === "morning") hour = hour === 12 ? 0 : hour;
      else if (part) hour = hour < 12 ? hour + 12 : hour;
      // "Every day at 5" is the afternoon; 5 in the morning is rarely meant.
      else if (hour >= 1 && hour <= 6) hour += 12;
    }
    times.push(hour * 60 + clock.minute);
  }
  return { days, times: [...new Set(times)].sort((a, b) => a - b) };
}

// ---- until when ----
const COUNTS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fourteen: 14 }, COUNT = `(?:\\d{1,3}|${Object.keys(COUNTS).join("|")})`;
const TILL = "(?:until|till?|'til|through|thru|up until|up to)";
/** "until sunday" and "for 10 days" as {until} or {lasts}, or null. */
export function readEnd(words, now) {
  const said = flat(words).toLowerCase(), long = kept(`^(?:for |after )?(?:the )?(?:next )?(${COUNT}) (day|week|month)s?$`).exec(said);
  if (long) { const many = COUNTS[long[1]] ?? Number(long[1]), days = long[2] === "day" ? many : long[2] === "week" ? many * 7 : many * 30; return days >= 1 && days <= 400 ? { lasts: days } : null; }
  const m = kept(`^${TILL} (.{3,40})$`).exec(said); if (!m) return null;
  const name = m[1].replace(/^(?:(?:and including|including|next|this|the end of|the) )+/, ""), nth = /^(\d{1,2})(?:st|nd|rd|th)$/.exec(name);
  const month = /^(january|february|march|april|may|june|july|august|september|october|november|december)$/.exec(name) && nextDate(`${name} 1`, now);
  if (month) return { until: dayKey(new Date(month.getFullYear(), month.getMonth(), 0)) };
  if (/^(?:today|tonight)$/.test(name)) return { until: dayKey(now) };
  if (/^week$/.test(name)) return { until: dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + (7 - now.getDay()) % 7)) };
  if (/^(?:tomorrow|tmrw)$/.test(name)) return { until: dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)) };
  if (/^month$/.test(name)) return { until: dayKey(new Date(now.getFullYear(), now.getMonth() + 1, 0)) };
  if (/^year$/.test(name)) return { until: dayKey(new Date(now.getFullYear(), 11, 31)) };
  const date = nth ? [0, 1].map(add => new Date(now.getFullYear(), now.getMonth() + add, Number(nth[1]))).find(each => each > now && each.getDate() === Number(nth[1])) : nextDate(name, now);
  return date ? { until: dayKey(date) } : null;
}
/** Take the end off a sentence: [the rest, {until} or {lasts}, the words]. */
function splitEnd(text, now) {
  const m = kept(`^(.+?)[,;]? (?:but )?(?:only |just )?((?:${TILL} .{3,40}|for (?:the )?(?:next )?${COUNT} (?:day|week|month)s?))$`, "i").exec(text), end = m && readEnd(m[2], now);
  return end ? [m[1], end, ` ${m[2]}`] : [text, {}, ""];
}
// "Take my antibiotic twice a day": the hours most people take it at. She says
// which ones, so another hour is one sentence away.
const OFTEN = [[/\b(?:twice|two times|2 times|2x) (?:a|per|each|every) ?day\b|\bevery (?:12|twelve) hours\b/i, "8am and 8pm"], [/\b(?:three times|3 times|3x|thrice) (?:a|per|each|every) ?day\b/i, "8am, 2pm and 8pm"],
  [/\bevery (?:8|eight) hours\b/i, "6am, 2pm and 10pm"], [/\b(?:four times|4 times|4x) (?:a|per|each|every) ?day\b/i, "8am, 12pm, 4pm and 8pm"]];
function oftenADay(text) {
  if (!/\bremind me\b|\breminder\b|\balarm\b/i.test(text)) return text;
  for (const [words, times] of OFTEN) if (words.test(text)) return text.replace(words, kept(`\\b${CLOCK}`, "i").test(text.replace(words, "")) ? "every day" : `every day at ${times}`);
  return text;
}
// "Only till sunday" and "cancel that", right after she took on a routine.
const ENDS_IT = new RegExp(`^(?:(?:and|but|no|oh|ok|okay|actually|wait|sorry)[, ]+)*(?:(?:only|just|please|do (?:it|that|this)|make (?:it|that)|stop (?:it|that)|end (?:it|that)|stop|end|it (?:should )?(?:stops?|ends?)|i (?:only |just )?need (?:it|that)|keep (?:it|that)(?: going)?)[, ]+)*((?:${TILL} .{3,40}|(?:for|after) (?:the )?(?:next )?${COUNT} (?:day|week|month)s?))(?: (?:only|please|then stop|and then stop))*$`, "i");
const THROW_IT = /^(?:(?:no|oh|ok|okay|actually|wait|sorry)[, ]+)*(?:undo|(?:cancel|delete|remove|stop|undo|forget|end|scrap) (?:it|that|this|that one|the reminder|that reminder)|never ?mind|nvm|cancel)(?: (?:please|then|again))*$/i;
const ALWAYS = /^(?:and )?(?:from now on|in (?:the )?future|always),? |,? (?:from now on|in (?:the )?future|from here on)$/i, STOP_ALL = /^(?:(?:no|oh|ok|okay|please)[, ]+)*(?:cancel|delete|remove|stop|end|scrap) (?:it|that|this|that one|the reminder|that reminder)\b/i;
const TAKE_BACK = /^(?:(?:no|oh|ok|okay|actually|wait|sorry)[, ]+)*(?:undo(?: (?:it|that|this))?|take (?:it|that) back|(?:put|change|set|move) (?:it|that) back(?: (?:again|to (?:how|what|where) it was))?|(?:leave|keep) it (?:as|like|the way) it was)(?: please)?$/i;
const JUST_ONCE = /^(?:(?:no|oh|ok|okay|actually|wait|sorry)[, ]+)*(?:(?:i (?:only |just )?(?:meant|need|want)(?: it| that)? |make (?:it|that) |do (?:it|that) )?(?:just|only)(?: (?:the|this))? (?:once|one time)|(?:just|only) (?:this|the) (?:one|next)(?: time| one)?|once(?: is enough| only)|one time only|(?:don't|do not) repeat (?:it|that|this)|not every (?:day|week|month|year|time))(?: please)?$/i;
const TO_CHANGE = /^(?:(?:no|oh|ok|okay|actually|wait|sorry|and|but)[, ]+)*(?:only|just|make (?:it|that)|(?:change|move|switch|set) (?:it|that)(?: to| for)?|on|at)\b|^(?:no|actually|sorry)[, ]|\binstead$/i, LEAVE_OUT = kept(`^(?:(?:no|oh|ok|okay|actually|and|but|just)[, ]+)*(?:not(?: on)?|except(?: for)?(?: on)?|skip|leave out|never on|(?:(?:please )?(?:stop|don't|do not|no)) (?:remind(?:ing)? me|doing it|do it|ring(?:ing)?) on) (?:the )?(${ANY_DAYS}|weekends?)$`, "i"), BEGINS = /^(?:(?:no|oh|ok|okay|actually|and|but|only|just)[, ]+)*(?:start(?:ing)?|begin(?:ning)?|from)(?: (?:it|that|this))?(?: from)?(?: on)? (.{3,30})$/i;
/** What "make it the 5th", "only from 9 to 5", "not on sundays" or "starting monday" changes in a routine, or null. */
function changeSaid(text, routine, now) {
  const hours = otherHours(text, routine.times); if (hours) return { times: hours };
  const begins = BEGINS.exec(text), start = begins && startDay(begins[1], now), rule = routine.every ?? { unit: "week", step: 1, days: routine.days };
  if (start && rule.unit !== "year") { const every = tidyRule(rule); return start > now ? { every, from: firstDay(every, start, routine.times, now) } : null; }
  const out = rule.unit === "week" && LEAVE_OUT.exec(text);
  if (out) { const gone = /weekend/i.test(out[1]) ? WEEKEND : namedDays(out[1]), days = rule.days.filter(day => !gone.includes(day)); return days.length && days.length < rule.days.length ? { days, ...(routine.every ? { every: tidyRule({ ...rule, days }) } : {}) } : null; }
  const step = otherStep(text, routine, rule, now); if (step) return step;
  if (!TO_CHANGE.test(text)) return null;
  const once = routine.until && routine.until === dayKey(new Date(routine.made)) && gapOf(routine.times) ? { until: undefined } : {}, said = daysSaid({ month: "month", year: "date" }[rule.unit] ?? "week", text), clocked = said ? "" : kept(`^(?:(?:no|oh|ok|okay|actually|wait|sorry|and|but|only|just|make (?:it|that)|(?:change|move|switch|set) (?:it|that)(?: to| for)?)[, ]+)*(?:at )?(${TIME}(?:(?:, | and |, and )(?:at )?${TIME})*)(?: (?:instead|then|please))*$`, "i").exec(text)?.[1];
  if (!said && !clocked) return null;
  const made = parseRoutineCommand(`remind me ${said || `every day at ${clocked}`} to do this`, now); if (made?.action !== "add" || made.reason || made.text !== "do this") return null;
  // "Make it at 7" for one that comes at 6 in the evening is 7 in the evening.
  const bare = clocked && made.times.length === 1 && routine.times.length === 1 && !parseClock(clocked)?.explicit, near = bare && [made.times[0] % 720, made.times[0] % 720 + 720].sort((a, b) => Math.abs(a - routine.times[0]) - Math.abs(b - routine.times[0]))[0];
  const times = made.assumed ? {} : { times: bare ? [near] : made.times }; if (!said) return times;
  if (!made.every && rule.step === 1) return { days: made.days, every: undefined, from: undefined, ...times, ...once };
  const every = tidyRule({ ...(made.every ?? { unit: "week", days: made.days }), step: rule.step });
  return { days: every.unit === "week" ? [...every.days] : made.days, every, from: firstDay(every, every.unit === "year" ? dayFrom(made.from) : null, times.times ?? routine.times, now), ...times };
}
const JUST_STEP = /^(?:(?:every|each) (?:\S+ )?(day|week|month|year)s?|(week|month|year)ly)$/i;
/** "Make it every other week", "every 3 hours instead": the days and the hours stay, where they still fit. */
function otherStep(text, routine, rule, now) {
  const lead = REPEAT_LEAD.exec(text), how = lead && text.slice(lead[0].length).replace(/(?: (?:instead|then|please))+$/i, ""); if (!how || !/^(?:every|each|weekly|monthly|yearly|hourly|daily|once an?|twice a|three times a|(?:on )?the)\b/i.test(how) || how.length > 60) return null;
  const next = nextTimes(routine, now, 1)[0] ?? now, just = new Date(next.getTime() - 60_000), read = words => parseRoutineCommand(`remind me ${words}${/^(?:twice|three times) a day/i.test(words) ? "" : ` starting ${dateWords(next)}`} to do this`, just), old = gapOf(routine.times);
  let made = read(how); if (made?.gap && made.guess && old) made = read(`${how} from ${clock(routine.times[0])} to ${clock(routine.times.at(-1))}`) ?? made;
  if (made?.action !== "add" || made.reason || made.text !== "do this" || made.until) return null;
  const times = made.assumed || !made.times.length ? {} : { times: made.times }; if (made.gap) return times;
  // Only the step is new: the same day of the week or the month.
  const step = JUST_STEP.exec(how), every = step && (step[1] ?? step[2]).toLowerCase() === rule.unit && (rule.unit !== "week" || rule.days.length < 5) ? tidyRule({ ...rule, step: made.every?.step ?? 1 }) : made.every ?? null;
  if (!every || every.unit === "week" && every.step === 1) return { days: every ? [...every.days] : made.days, every: undefined, from: undefined, ...times };
  return { days: every.unit === "week" ? [...every.days] : made.days, every, from: firstDay(every, next, times.times ?? routine.times, just), ...times };
}
/** The routine with that change in it. */
export function changeRoutine(routines, routine, { action, id, ...change }, now) {
  const { every, from, ...kept } = { ...routine, ...change, last: now.toISOString() }, next = freeze(every ? { ...kept, every, from } : kept), at = nextTimes(next, now, 1)[0];
  if (!at) return { ok: false, routines, routine, reply: `That would leave no time for it. It stays ${whenWords(routine)}.` };
  return { ok: true, routine: next, routines: routines.map(each => each.id === routine.id ? next : each), reply: `All right, ${whenWords(next)}: ${whatWords(next)}. The next time is ${dayWords(at, now)}.` };
}
/** What a message right after a routine does to it: an action "end", "drop", "once" or "change", or null. With `was`, what the last change replaced, "undo" is "back".
 * Right after it rang (`told`), only what is surely about all its times counts: "never mind" and "make it 5" are about this one. */
export function afterRoutine(content, routine, now = new Date(), { was = null, told = false } = {}) {
  if (!routine) return null;
  const whole = flat(content).replace(/[’]/g, "'").replace(/[?.!\s]+$/, ""), text = whole.replace(ALWAYS, "").trim(); if (!text || text.length > 90) return null;
  if (told && !(ALWAYS.test(whole) || STOP_ALL.test(text) || /\b(?:every|each|only|just|not on|except|skip|leave out|until|till|from|between|during)\b/i.test(text))) return null;
  if (was && TAKE_BACK.test(text)) return { action: "back", id: routine.id };
  if (THROW_IT.test(text)) return { action: "drop", id: routine.id };
  if (routine.kind === "say" && JUST_ONCE.test(text)) return { action: "once", id: routine.id };
  if (/^(?:(?:no|actually)[, ]+)?(?:(?:only|just)(?: for)? today|(?:for )?today only)$/i.test(text)) return { action: "end", id: routine.id, until: dayKey(now) };
  const m = ENDS_IT.exec(text), end = m && readEnd(m[1], now); if (end) return { action: "end", id: routine.id, ...end };
  const change = changeSaid(text, routine, now); return change ? { action: "change", id: routine.id, ...change } : null;
}
/** The last day in "only till june" and "for 8 weeks", counted from `first`, or null. */
export function endsIt(content, first, now = new Date()) {
  const m = ENDS_IT.exec(flat(content).replace(/[’]/g, "'").replace(/[?.!\s]+$/, "")), end = m && readEnd(m[1], now); if (!end) return null;
  return end.until ? dayFrom(end.until) : new Date(first.getFullYear(), first.getMonth(), first.getDate() + end.lasts - 1);
}
/** The same routine with a last day. */
export function endRoutine(routines, routine, { until, lasts }, now) {
  const last = until ?? lastDay(routine, lasts, now), next = freeze({ ...routine, until: last });
  if (!nextTimes(next, now, 1).length) return { ok: false, routines, routine, reply: `That is before the next time, ${dayWords(nextTimes(routine, now, 1)[0], now)}. Say “cancel that” if you don't need it.` };
  return { ok: true, routine: next, routines: routines.map(each => each.id === routine.id ? next : each), reply: `All right, ${whenWords(next)}: ${whatWords(next)}. After that it ends by itself.` };
}
/** "For 10 days" counts from the first time it comes. When a time of that day has gone by, a day more, so that no dose is missing at the end. */
function lastDay(routine, lasts, now) {
  const first = nextTimes({ ...routine, until: undefined }, now, 1)[0], late = first.getHours() * 60 + first.getMinutes() > routine.times[0];
  return dayKey(new Date(first.getFullYear(), first.getMonth(), first.getDate() + lasts - (late ? 0 : 1)));
}

// ---- what to do ----
const FILL = "(?:the |my |today's |tonight's |this morning's |some |a |an |any )*", TODAY = "(?: (?:for )?(?:today|the day|tonight|this morning|right now))?";
const part = (words, label, ask) => ({ test: kept(`^${FILL}(?:${words})${TODAY}$`, "i"), label, ask });
/** The things people list in one breath, each with the ask that gets it. */
const PARTS = [
  part("weather(?: forecast| report)?|forecast", "the weather", "What's the weather today?"),
  part("calendar|schedule|agenda|appointments?|meetings", "your calendar", "What's on my calendar today?"),
  part("(?:new |unread )?e-?mails?|inbox", "your new email", "Do I have any new email?"),
  part("reminders", "your reminders", "What are my reminders?"),
  part("to-? ?do list|to-? ?dos|tasks", "your to-do list", "What's on my to-do list?"),
  part("shopping list|grocery list", "your shopping list", "What's on my shopping list?"),
  part("(?:top |latest |morning |evening )?(?:news|headlines|top stories)", "the news", "What's in the news?"),
  part("world news|world events", "world events", "What's going on in the world today?"),
  part("(?:sports? )?scores|sports", "the scores", "Show me today's sports scores"),
  part("(?:stock )?markets?|stocks|stock prices", "the markets", "How is the stock market doing?"),
  part("night sky|sky", "the sky tonight", "What's in the sky tonight?"),
  part("bills|bills due", "your bills", "What bills are due this week?"),
  part("habits", "your habits", "How are my habits?"),
  part("bitcoin(?: price)?|price of bitcoin", "the bitcoin price", "What's bitcoin at?"),
  part("joke", "a joke", "Tell me a joke"),
  part("fun fact", "a fun fact", "Give me a fun fact"),
];
export function knownPart(text) {
  const words = flat(text).replace(/^(?:tell|give|show|read)(?: me)? /i, "");
  const place = kept(`^${FILL}(?:weather|forecast) (?:in|for) ([\\p{L} .'-]{2,40})$`, "iu").exec(words)?.[1];
  if (place && !/^(?:today|tonight|tomorrow|the day|me)$/i.test(place)) return { label: `the weather in ${place}`, ask: `What's the weather in ${place}?` };
  const known = PARTS.find(({ test }) => test.test(words));
  return known && { label: known.label, ask: known.ask };
}
const BRIEF = /^(?:catch me up|brief me|(?:(?:give|show|read|tell) me )?(?:my|the|a) (?:daily |morning |evening )?(?:briefing|brief|update|rundown))(?: on (?:the day|my day|today|everything))?$/i;
const BRIEFING = ["weather", "calendar", "news"].map(knownPart);
// "Show me how to stretch" is a question, not something to look up each day.
const ASK = /^(?:(?:tell|give|show|read|find|get) me (?!how\b|why\b)|(?:read|check|look up|look for|search|research|play|put on|open|bring up|pull up|run|do|start|quiz me|teach me|wish me|say|plot|go over|sum up|summari[sz]e)\b|(?:what|how|who|when|where|which)(?:'s|\b)|(?:is|are|will|do) (?:it|there|i|my|the)\b)/i;
const QUESTION = /^(?:what|how|who|when|where|which|is|are|will|do)\b/i;
const NEVER = /^(?:buy|order|send|e-?mail|text|message|call|phone|pay|transfer|book|reserve|post|publish|tweet|delete|remove|erase|clear|forget|remember|cancel|move|rename|install|uninstall|download|turn|switch|lock|unlock|set|add|make|write|create)\b/i;

/** The asks in one instruction, or null when it is not something to ask her. */
function readAsks(text) {
  const said = flat(text).replace(/[.!\s]+$/, "").replace(/^(?:,|and|please|you should|i want you to|i'd like you to)\s+/i, "");
  if (BRIEF.test(said)) return { steps: BRIEFING, brief: true };
  const steps = [];
  for (const chunk of said.split(/\s*;\s*|,? (?:and )?then /i).map(flat).filter(Boolean)) {
    if (BRIEF.test(chunk)) { steps.push(...BRIEFING); continue; }
    if (NEVER.test(chunk)) return { never: chunk };
    const pieces = chunk.replace(/^(?:tell|give|show|read)(?: me)? /i, "").split(/, and |, | and | & | plus /i).map(knownPart);
    if (pieces.every(Boolean)) { steps.push(...pieces); continue; }
    if (!ASK.test(chunk)) return null;
    steps.push({ label: chunk, ask: chunk });
  }
  const seen = new Set();
  return steps.length ? { steps: steps.filter(step => !seen.has(step.ask) && seen.add(step.ask)) } : null;
}

/** BRIEFING-TALK-1: the asks that "the weather and my calendar" stands for, for a briefing. With `any`, a thing she has no name for is asked for as it was said. */
export function asksIn(text, any = false) {
  const said = flat(text), known = readAsks(said); if (known || !any) return known;
  const steps = said.split(/, and |, | and | & | plus /i).map(flat).filter(Boolean).map(piece => knownPart(piece) ?? (NEVER.test(piece) ? null : { label: piece.replace(/\bmy\b/gi, "your"), ask: `Tell me ${/^(?:the|an?|my|our|some|any|how|what|when|who|where|if|about|today's|tonight's|tomorrow's)\b/i.test(piece) ? "" : "the "}${piece}` }));
  return !steps.length ? null : steps.includes(null) ? { never: said } : { steps: steps.map(({ label, ask }) => ({ label, ask })) };
}

const LIST = /^(?:what (?:are|routines are) my routines|what routines do i have|(?:show|list|open)(?: me)? (?:all )?(?:my|your|the) routines|do i have any routines|what (?:do i (?:have|need) to do|comes up|happens|repeats) (?:every|each) (?:day|week|month)|what do you do (?:by yourself|on your own|every day))$/i;
const CANCEL_ALL = /^(?:cancel|stop|delete|remove|clear|end) (?:all )?(?:of )?(?:my |the )?routines$/i;
const CANCEL = /^(?:cancel|stop|delete|remove|end|forget) (?:the |my )?(.*?)\s?routine(?: (?:about|for|with|to|at) (.+))?$/i;
const RUN = /^(?:run|do|start) (?:the |my )(.*?)\s?routine(?: (?:about|for|with|at) (.+?))?(?: (?:now|again|please))*$/i;
const NO_MORE = /^(?:stop|quit|don't) (?:reminding|remind) me (?:every .+? )?(?:to |about |that )?(.+)$/i;

// "Make sure I take my pills every day at 8" is a reminder, not something for her to do.
const SURE = /^(?:(?:make|be) sure (?:that )?(?:i|we) (?:(?:don't|do not|never) forget (?:to )?)?|(?:don't|do not|never) let me forget (?:to )?)(?=.*\b(?:every|each|daily)\b)/i;

/** What a message asks of her routines, or null for everything else. */
export function parseRoutineCommand(content, now = new Date()) {
  const whole = String(content ?? "").trim();
  if (!whole || whole.length > 400 || /[\n\r]/.test(whole)) return null;
  const text = bareClocks(flat(whole).replace(/[’]/g, "'").replace(LEAD, "").replace(/[?.!\s]+$/, "").replace(/,? (?:please|for me|thanks|thank you)$/i, "")
    .replace(SURE, "remind me to "));
  // REMIND-BEFORE-1: "every monday an hour before my 6pm class" is at five.
  const early = everyBefore(text, now); if (early !== text) return parseRoutineCommand(early, now);
  // The forecast hour by hour, looked at once: not a new order for every hour.
  if (/^(?:(?:show|give|tell|get)(?: me)? |what(?:'s| is) )?(?:the |an? )?(?:hourly|daily) (?:weather|forecast)\b(?!.* at \d)/i.test(text)) return null;
  if (LIST.test(text)) return { action: "list" };
  if (CANCEL_ALL.test(text)) return { action: "cancel_all" };
  let m = CANCEL.exec(text);
  if (m) return { action: "cancel", query: flat(`${m[1]} ${m[2] ?? ""}`) };
  m = RUN.exec(text);
  if (m && !kept(EVERY, "i").test(text)) return { action: "run", query: flat(`${m[1]} ${m[2] ?? ""}`) };
  m = NO_MORE.exec(text);
  if (m) return { action: "cancel", query: m[1], only: "say" };
  // "What is the monthly payment on a loan at 6%" asks for a sum.
  if (/^(?:what|how|is|are|do|does|can|which|why|if)\b/i.test(text) && /\d ?(?:%|percent)|\b(?:payments?|pay|cost|loan|mortgage|budget|salary|rent|interest|fee|price|dollars|bill)\b|[$€£]/i.test(text)) return null;
  // An event that repeats belongs to the calendar, not here.
  if (/^(?:add|put|schedule|pencil in)\b/i.test(text) && (/\b(?:to|on|in) my calendar\b/i.test(text) || isEvent(text) && !/\b(?:reminder|alarm|timer|briefing|summary)\b/i.test(text))) return null;
  // "Add water the plants every monday at 6" is a chore to be reminded of. A list keeps its own.
  const [rest, end, tail] = splitEnd(momentClocks(endLast(plainDays(digitClocks(text.replace(CHORE, (all, at, whole) => /^\S+ (?:every|each|daily|weekly|monthly|yearly)\b/i.test(whole.slice(all.length)) ? "remind me about " : "remind me to "))))), now), other = readRepeat(rest, now);
  if (!other) { const made = parseNew(oftenADay(rest)); return made?.action === "add" && !made.reason ? { ...made, ...end } : made; }
  const { rule, from, times, today, tooOften } = other, made = parseNew(oftenADay(momentClocks(other.sentence)));
  if (made?.action !== "add" || made.reason) return made;
  if (tooOften) return { action: "add", reason: "too_often", gap: other.gap };
  const all = { ...made, ...other.end, ...end, ...(times ? { times, assumed: false, gap: other.gap, ...(other.guess ? { guess: true } : {}) } : {}), ...(today ? { until: dayKey(now) } : {}) };
  if (other.ask) return { ...all, reason: "which_day", open: { kind: "repeat", ask: other.ask, ...(other.count ? { count: other.count } : {}), ...(made.kind === "ask" ? { look: true } : {}), what: made.kind === "ask" ? flat(other.sentence.replace(/\bevery day\b/i, "")) : thingIn(other.sentence, made.text), clock: made.assumed ? "" : `at ${join(made.times.map(clock))}`, tail } };
  // Only a first day: from then on the days of the week as a rule.
  const every = rule ?? (from ? tidyRule({ unit: "week", days: made.days }) : null);
  return every ? { ...all, days: every.unit === "week" ? [...every.days] : made.days, every, from: firstDay(every, from ?? null, all.times, now), ...(other.unsure ? { unsure: true } : {}) } : all;
}
/** "to pay the rent", with the word that stood before it. */
function thingIn(sentence, thing) { const at = sentence.toLowerCase().indexOf(thing.toLowerCase()), lead = /\b(to|about|that|for|of) $/i.exec(sentence.slice(0, Math.max(at, 0)))?.[1]; return `${lead?.toLowerCase() ?? "to"} ${thing}`; }
/** "Remind me every friday" says no thing: the question, and what `completeOpen` needs. */
export function missingThing(content, command) {
  const order = flat(content).replace(/[’]/g, "'").replace(LEAD, "").replace(/[?.!\s]+$/, "").replace(/,? (?:please|for me|thanks|thank you)$/i, "");
  return { question: `What should I remind you of${command.reason ? "" : ` ${whenWords(command)}`}?`, open: { kind: "repeat", ask: "thing", order } };
}
/** The whole order, once the day is said: "the 1st", "mondays at 6". Null when it is about something else. */
export function completeRepeat(open, text) {
  const days = daysSaid(open.ask, text); return days ? `${open.look ? "" : "remind me "}${days}${open.clock && !/ at \d| at (?:noon|midnight)/i.test(days) ? ` ${open.clock}` : ""} ${open.what}${open.tail ?? ""}` : null;
}
const CHORE = /^(?:add|put down) (?=.*\b(?:every|each|daily|weekly|monthly|yearly)\b)(?!.*\b(?:lists?|reminders?|alarms?|routines?|calendar|cart|basket|notes?|playlist)\b)(?:(?:a |the )?(?:chore|task|to-?do)s?:? (?:to |of )?)?(?:to )?/i;

function parseNew(text) {
  // Where the time may stand: first, last, or right after "remind me".
  const head = /^((?:remind me|wake me(?: up)?|(?:(?:set|create|add|make|give me)(?: me)?(?: up)? )(?:an? |my )?(?:daily |repeating |recurring )?(?:alarm|reminder)))\b[, ]*/i.exec(text)?.[1] ?? "";
  const ringing = Boolean(head), rest = flat(text.slice(head.length).replace(/^[, ]+/, ""));
  const daily = /\bdaily\b/i.test(head);
  let when = null, body = null, clocked = "";
  const first = kept(`^(${WHEN})\\b[,:]? ?(.*)$`, "i").exec(rest), last = kept(`^(.*?)[, ]*\\b(${WHEN})$`, "i").exec(rest);
  if (first) [, when, body] = first;
  else if (last) { body = last[1]; when = last[2]; }
  if (when === null) {
    if (daily) { when = "daily"; body = rest; }
    else if (NOT_YET.test(rest) && !OF_A_THING.test(rest) && (ringing || /\bremind me\b/i.test(rest) || ASK.test(rest.replace(NOT_YET, "").replace(/^[, ]+/, "")))) return { action: "add", reason: "unsupported" };
    else return null;
  }
  // "Every weekday remind me at 8 to stretch": the reminder follows the days.
  const inner = !ringing && /^(remind me|wake me(?: up)?)\b[, ]*(.*)$/i.exec(body);
  const ring = ringing || Boolean(inner), rings = inner ? inner[1] : head;
  if (inner) body = inner[2];
  if (ring && /alarm|reminder/i.test(rings)) body = body.replace(/^for (?=\d|noon|mid)/i, "at ");
  if (!kept(CLOCK, "i").test(when)) {
    const loose = kept(`^(${CLOCK})\\b[,]? ?(.*)$`, "i").exec(body) ?? null, end = !loose && kept(`^(.*?)[, ]*\\b(${CLOCK})$`, "i").exec(body);
    if (loose) [, clocked, body] = loose;
    else if (end) { body = end[1]; clocked = end[2]; }
  }
  body = flat(body);
  if (NOT_YET.test(when)) return { action: "add", reason: "unsupported" };
  const timing = readWhen(/morning/i.test(when) || !/^wake|alarm/i.test(rings) ? when : `${when} morning`, clocked);
  if (ring) {
    const what = /^wake/i.test(rings) ? "wake up" : flat(body.replace(/^(?:to|about|that|for)\s+/i, "")) || (/alarm/i.test(rings) ? "your alarm" : "");
    return timing ? { action: "add", kind: "say", text: what, ...timing } : { action: "add", reason: "bad_time" };
  }
  const asks = readAsks(body), timed = Boolean(clocked) || !timing?.assumed;
  if (!asks) return null;
  // "How does she get up every morning at 5?" asks about a time. Only a
  // sentence that starts with the time turns a question into a routine, and
  // without a clock only the things she knows by name do.
  if (!first && asks.steps?.some(step => step.label === step.ask && QUESTION.test(step.ask))) return null;
  if (!timed && !asks.never && !(asks.brief || asks.steps.every(step => step.label !== step.ask))) return null;
  if (asks.never) return timed ? { action: "add", reason: "never" } : null;
  return timing ? { action: "add", kind: "ask", steps: asks.steps, ...timing } : { action: "add", reason: "bad_time" };
}

// ---- words ----
const join = items => items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
const clock = minutes => `${Math.floor(minutes / 60) % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${minutes < 720 ? "am" : "pm"}`;
const same = (a, b) => a.length === b.length && a.every((item, index) => item === b[index]);
// "Make that every day", right after a reminder was set or came due.
const REPEAT_IT = new RegExp(`^(?:(?:and|actually|no|oh|wait|then)[, ]+)*(?:(?:make|set|do|have|turn|change) (?:it|that|this|(?:the|that|my) (?:reminder|alarm))(?: (?:repeat|into|to|for|happen|an?))*|repeat (?:it|that|this|(?:the|that|my) (?:reminder|alarm))|(?:re)?remind me(?: (?:of|about) (?:it|that))?|(?:it should|it has to|i (?:need|want) (?:it|that))(?: (?:to )?(?:repeat|be|happen))?)? ?(${EVERY}|(?:every|each) week|weekly)(?:,? (${CLOCK}))?(?: (?:reminder|alarm|one|instead|too|then|please))*$`, "i");
/** The routine those words make of the reminder she just spoke of, or null. */
export function repeatThat(text, reminder) {
  const words = flat(text).replace(/[’]/g, "'").replace(LEAD, "").replace(/[?.!\s]+$/, ""), m = reminder && REPEAT_IT.exec(words);
  if (!m) return reminder ? repeatLike(words, reminder) : null;
  const due = new Date(reminder.due), was = due.getHours() * 60 + due.getMinutes(), said = /week(?:ly)?$/i.test(m[1]) ? `every ${DAYS[due.getDay()]}` : m[1];
  const timing = readWhen(said, m[2] ?? ""), part = kept(`\\b${PART}\\b`, "i").exec(said)?.[0].toLowerCase(); if (!timing) return null;
  return { action: "add", kind: "say", text: reminder.text, days: timing.days, times: m[2] || part && part !== partOf(was) ? timing.times : [was], instead: reminder.id };
}
const REPEAT_LEAD = /^(?:(?:and|actually|no|oh|wait|then)[, ]+)*(?:(?:make|set|do|have|turn|change) (?:it|that|this|(?:the|that|my) (?:reminder|alarm))(?: (?:repeat|into|to|for|happen|an?))*|repeat (?:it|that|this|(?:the|that|my) (?:reminder|alarm))|(?:re)?remind me(?: (?:of|about) (?:it|that))?|(?:it should|it has to|i (?:need|want) (?:it|that))(?: (?:to )?(?:repeat|be|happen))?)? ?(?=(?:on )?(?:every|each|once an?|twice a|three times a|daily|weekly|monthly|yearly|annually|bi-?weekly|hourly|the (?:\d|first|last))\b)/i;
/** "Make that every month", "every other week": counted from the day it was set for. */
function repeatLike(words, reminder) {
  const lead = REPEAT_LEAD.exec(words), how = lead && words.slice(lead[0].length).replace(/(?: (?:reminder|alarm|one|instead|too|then|please))+$/i, ""), due = new Date(reminder.due); if (!how || how.length > 60) return null;
  const made = parseRoutineCommand(`remind me ${how} starting ${dateWords(due)} to do this`, new Date(due.getTime() - 60_000));
  if (made?.action !== "add" || made.reason || made.text !== "do this") return null;
  const times = made.assumed ? [due.getHours() * 60 + due.getMinutes()] : made.times;
  return { ...made, text: reminder.text, times, ...(made.every ? { from: firstDay(made.every, due, times, new Date(due.getTime() - 60_000)) } : {}), instead: reminder.id };
}
const dateWords = date => new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric" }).format(date);
export const whatWords = routine => routine.kind === "say" ? routine.text : join(routine.steps.map(step => step.label));
const partOf = minutes => minutes < 240 ? "night" : minutes < 720 ? "morning" : minutes < 1020 ? "afternoon" : minutes < 1260 ? "evening" : "night";
const HELP = "Say it like “every weekday at 7:30 tell me the weather, my calendar and the news”, or “remind me every day at 8 to take my pills”.";

let sequence = 0;
/** Decide on a new routine. Returns {ok, routines, reply, reason}. */
export function planRoutine(routines, command, { now, reach = "" }) {
  const no = (reason, reply) => ({ ok: false, routines, reason, reply });
  if (command.reason === "unsupported") return no("unsupported", `I can repeat things every day, on days of the week, every other week, every month, every year or every few hours. ${HELP}`);
  if (command.reason === "too_often") return no("too_often", command.gap < 5 ? "Every 5 minutes is the most often I can remind you. For less, set a timer." : `That is more than ${MOST_TIMES} times a day. Give me fewer hours, such as “from 9 to 5”.`);
  if (command.reason === "never") return no("never", "By myself I only look things up and show or tell you. For anything that sends, buys, changes or deletes something, ask me then, or have me remind you: “remind me every Friday at 5 to pay the rent”.");
  if (command.reason === "bad_time") return no("bad_time", `I could not read that time. ${HELP}`);
  const { kind, days, times } = command, text = flat(command.text), steps = command.steps ?? [];
  if (command.reason === "which_day" && (text || command.open.look)) return no("which_day", repeatQuestion(command.open, toYou(command.open.what)));
  if (kind === "say" && !text) return no("empty", `Tell me what to remind you of. ${HELP}`);
  const words = kind === "say" ? [text] : steps.map(step => step.ask);
  if (words.some(word => screenInput(word).length)) return no("aegis", "Aegis refused that routine. It reads as an instruction meant to get around him.");
  if (words.some(looksSecret)) return no("secret", "I will not keep that. It looks like a password, key or card number.");
  if (words.some(word => word.length > ROUTINE_LIMITS.text)) return no("too_long", `Keep each part under ${ROUTINE_LIMITS.text} characters.`);
  if (steps.length > ROUTINE_LIMITS.steps) return no("too_many", `One routine can hold ${ROUTINE_LIMITS.steps} things. Split it into two.`);
  if (times.length > ROUTINE_LIMITS.times && !command.gap) return no("too_many", `One routine can have ${ROUTINE_LIMITS.times} times a day.`);
  if (steps.some(step => !safeStep(step.ask, now))) return no("never", "A routine can't change your notes or reminders. Ask me for that directly.");
  const twin = routines.find(routine => routine.kind === kind && whatWords(routine).toLowerCase() === whatWords({ kind, text, steps }).toLowerCase() && whenWords({ ...routine, until: undefined }) === whenWords({ ...command, until: undefined }) && routine.from === command.from);
  if (twin) return { ...no("same", `I do that already. ${routineLine(twin, now)}.`), routine: twin };
  if (routines.length >= ROUTINE_LIMITS.routines) return no("full", `I hold ${ROUTINE_LIMITS.routines} routines and that is the limit. Cancel one first.`);
  const plain = { id: `t${now.getTime().toString(36)}${(sequence++).toString(36)}`, kind, text, steps, days, times, made: now.toISOString(), last: now.toISOString(), ...(command.every ? { every: command.every, from: command.from } : {}) }, until = command.until ?? (command.lasts ? lastDay(plain, command.lasts, now) : null);
  const routine = freeze(until ? { ...plain, until } : plain), next = nextTimes(routine, now, 1)[0];
  if (!next) return no("over", "That would end before its first time. Tell me a later day.");
  const start = `${whenWords(routine)[0].toUpperCase()}${whenWords(routine).slice(1)}`, other = command.unsure ? " If you meant only this once, say “just once”." : command.guess ? " For other hours, say “from 8 to 6”." : "";
  const reply = kind === "say"
    ? `${start} I will remind you: ${text}. The first time is ${dayWords(next, now)}.${other} ${reach}`
    : `${start} I will do this by myself: ${whatWords(routine)}. The first time is ${dayWords(next, now)}. I need to be open for it. If I am closed then, I do it when you open me later that day.`;
  return { ok: true, reason: "made", routine, routines: [...routines, routine], reply: `${reply.trim()} ${routine.until ? "It ends by itself then. To stop it sooner, say “cancel the routine”." : "To end it, say “cancel the routine”."}` };
}
/** A routine asks. It never changes notes, reminders or other routines. */
function safeStep(ask, now) {
  const memory = parseMemoryCommand(ask), reminder = parseReminderCommand(ask, now), routine = NEVER.test(ask) || CANCEL.test(ask) || CANCEL_ALL.test(ask) || RUN.test(ask) || NO_MORE.test(ask);
  return !routine && (!memory || !/remember|forget/.test(memory.action)) && (!reminder || reminder.action === "list");
}
export function dayWords(at, now) {
  const start = date => new Date(date.getFullYear(), date.getMonth(), date.getDate()), away = Math.round((start(at) - start(now)) / 86_400_000);
  const far = away > 7 ? `, ${new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", ...(away > 300 ? { year: "numeric" } : {}) }).format(at)}` : "";
  return `${away === 0 ? "today" : away === 1 ? "tomorrow" : `on ${DAYS[at.getDay()]}${far}`} at ${clock(at.getHours() * 60 + at.getMinutes())}`;
}

/** BRIEFING-TALK-1: the same routine with other parts, under the rules a new one has. Its turn today still stands. */
export function putSteps(routines, routine, steps, now) {
  const no = (reply, reason) => ({ ok: false, routines, routine, reply, ...(reason ? { reason } : {}) }), words = steps.map(step => step.ask);
  if (words.some(word => screenInput(word).length)) return no("Aegis refused that. It reads as an instruction meant to get around him.", "aegis");
  if (words.some(looksSecret)) return no("I will not keep that. It looks like a password, key or card number.", "secret");
  if (words.some(word => word.length > ROUTINE_LIMITS.text)) return no(`Keep each part under ${ROUTINE_LIMITS.text} characters.`);
  if (steps.some(step => !safeStep(step.ask, now))) return no("A routine can't change your notes or reminders. Ask me for that directly.");
  const next = freeze({ ...routine, steps: steps.map(({ label, ask }) => ({ label, ask })) }), at = nextTimes(next, now, 1)[0];
  return { ok: true, routine: next, was: routine, routines: routines.map(each => each.id === routine.id ? next : each), reply: `All right, ${whenWords(next)}: ${whatWords(next)}.${at ? ` The next time is ${dayWords(at, now)}.` : ""}` };
}

/** The routines a phrase such as "morning", "7:30" or "pills" points at. */
export function findRoutines(routines, query, only) {
  const words = flat(query).toLowerCase().replace(/[^\p{L}\p{N}: ]/gu, " ").split(" ").filter(word => word && !/^(?:the|my|to|about|at|for|a|an|and|with|every|am|pm)$/.test(word));
  return routines.filter(routine => {
    if (only && routine.kind !== only) return false;
    const about = `${whatWords(routine)} ${routine.steps.map(step => step.ask).join(" ")} ${whenWords(routine)} ${routine.times.map(partOf).join(" ")} daily`.toLowerCase();
    // "My workout reminder" is the one to "work out", "my pills" the one to "take a pill".
    const joined = about.replace(/[^\p{L}\p{N}]/gu, "");
    return words.every(word => about.includes(word) || word.length > 5 && joined.includes(word) || word.length > 3 && /s$/.test(word) && about.includes(word.slice(0, -1)));
  });
}
export const routineLine = (routine, now = new Date()) => `${whenWords(routine)[0].toUpperCase()}${whenWords(routine).slice(1)}: ${whatWords(routine)}${offWords(routine, now) && ` (${offWords(routine, now)})`}`;
export function routineListReply(routines) {
  if (!routines.length) return `You have no routines yet. ${HELP}`;
  return [`You have ${routines.length} ${routines.length === 1 ? "routine" : "routines"}, kept on this device:`, ...routines.map(routine => `- ${routineLine(routine)}`)].join("\n");
}
/** Which one a cancel or run means. Returns {routine} or {reply}. */
export function pickRoutine(routines, { query, only }) {
  if (!routines.length) return { reply: routineListReply(routines) };
  const hits = findRoutines(routines, query, only);
  if (hits.length === 1) return { routine: hits[0] };
  return { reply: hits.length ? `Which one do you mean?\n${hits.map(routine => `- ${routineLine(routine)}`).join("\n")}` : `I have no routine like that. ${routineListReply(routines)}` };
}

// ---- days off ----
// REMIND-MEND-1: `off` holds the days on which one that repeats does not come, as
// [first, last]. It is only there while such days are ahead or not yet told over,
// and a copy that does not know it simply reminds on those days too.
const MOST_OFF = 12, isOff = (off, key) => off.some(([first, last]) => key >= first && key <= last);
const lengthOf = ([first, last]) => Math.round((dayFrom(last) - dayFrom(first)) / 86_400_000) + 1;
const tidyOff = (off, last) => (Array.isArray(off) ? off : []).filter(days => Array.isArray(days) && days.length === 2 && days.every(day => typeof day === "string" && DAY_KEY.test(day)) && days[0] <= days[1] && lengthOf(days) <= 400 && days[1] >= last).slice(-MOST_OFF);
const withOff = (routine, off) => { const { off: old, ...kept } = routine; return freeze(off.length ? { ...kept, off } : kept); };
/** The routine without its times on those days: { routine }, { over } when none would be left, or {} when it does not come then. */
export function setOff(routine, days, now) {
  // From now on, so that one that is just due is still told.
  const start = new Date(Math.max(now, dayFrom(days[0]))), at = nextTimes(routine, new Date(start.getTime() - (start > now ? 1 : 0)), 1)[0];
  if (!at || dayKey(at) > days[1]) return {};
  const next = withOff(routine, [...tidyOff(routine.off, dayKey(new Date(routine.last))), days].slice(-MOST_OFF));
  return nextTimes(next, now, 1).length ? { routine: next } : { over: true };
}
/** Back to all its days. What it would have said meanwhile is over. */
export const clearOff = (routine, now) => withOff({ ...routine, last: now.toISOString() }, []);
/** The days off that come first, today's too, or null. */
export const nextOff = (routine, now) => { const today = dayKey(now); return (routine.off ?? []).filter(([, last]) => last >= today).sort((a, b) => (a[0] < b[0] ? -1 : 1))[0] ?? null; };
/** "not tomorrow" and "paused until Monday, January 4" for the days off that come first, or "". `named` says which ones. */
export function offWords(routine, now = new Date(), named = null) {
  const today = dayKey(now), days = named ?? nextOff(routine, now); if (!days) return "";
  const tomorrow = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)), say = date => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(date), [first, last] = days, end = dayFrom(last), back = new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1);
  if (first === last) return first === today ? "not today" : first === tomorrow ? "not tomorrow" : `not on ${say(end)}`;
  return first <= today ? `paused until ${say(back)}` : `not from ${say(dayFrom(first))} to ${say(end)}`;
}

// ---- time ----
function occurrences(routine, now, step, count) {
  const found = [], first = routine.every ? dayFrom(routine.from) : null, from = step > 0 && first > now ? first : now, off = routine.off ?? [];
  // REMIND-MEND-1: past the days off as far as it takes to find the next ones.
  for (let day = 0, most = daysFor(routine, count + off.length) + off.reduce((sum, days) => sum + lengthOf(days), 0); day < most && found.length < count; day++) {
    const date = new Date(from.getFullYear(), from.getMonth(), from.getDate() + day * step);
    if (step < 0 && date < first) break;
    if (!fallsOn(routine, date) || routine.until && dayKey(date) > routine.until || isOff(off, dayKey(date))) continue;
    const times = step > 0 ? routine.times : routine.times.toReversed();
    for (const minutes of times) {
      const at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), Math.floor(minutes / 60), minutes % 60);
      if (step > 0 ? at > now : at <= now) found.push(at);
      if (found.length === count) break;
    }
  }
  return found;
}
export const nextTimes = (routine, now, count) => occurrences(routine, now, 1, count);

/**
 * Routines whose time has come since they last ran. A look-up missed on an
 * earlier day is passed over: yesterday's weather helps nobody. A reminder is
 * still told, once, with the time it was due.
 */
export function dueRoutines(routines, now) {
  const due = [], passed = [];
  for (const routine of routines) {
    const at = occurrences(routine, now, -1, 1)[0];
    if (!at || at <= Date.parse(routine.last)) continue;
    if (routine.kind === "ask" && at.toDateString() !== now.toDateString()) passed.push(routine);
    else due.push({ routine, at, late: now - at > LATE_MS });
  }
  return { due, passed };
}
/** One that repeats, at another time of day. A time that has gone by today waits for tomorrow. */
export function retime(routines, routine, minutes, now) {
  const next = freeze({ ...routine, times: [minutes], last: now.toISOString() });
  return { routine: next, routines: routines.map(each => each === routine ? next : each) };
}
/** Note that these have had their turn, and with `came` that it really came: "did it run today". One that has had its last goes. */
export const markDone = (routines, ids, now, came = false) => routines.map(routine => ids.includes(routine.id) ? freeze({ ...routine, last: now.toISOString(), ...(came ? { ran: now.toISOString() } : {}) }) : routine).filter(routine => !(routine.until && ids.includes(routine.id) && !nextTimes(routine, now, 1).length));

export function openingWords({ routine, at, late, asked }, now) {
  // Many times a day, the hours each time would be too much.
  if (routine.kind === "say") return `You asked me to remind you${gapOf(routine.times) ? "" : ` ${whenWords(routine)}`}: ${routine.text}.${late ? ` This one was due ${at.toDateString() === now.toDateString() ? "today" : `on ${DAYS[at.getDay()]}`} at ${clock(at.getHours() * 60 + at.getMinutes())}.` : ""}`;
  const hour = now.getHours(), hello = hour >= 4 && hour < 12 ? "Good morning. " : hour >= 17 && hour < 22 ? "Good evening. " : "";
  return `${asked ? "" : hello}Here is your routine: ${whatWords(routine)}.${late ? ` It was due at ${clock(at.getHours() * 60 + at.getMinutes())}.` : ""}`;
}

/** Notices for the system to show when Athena is not in front. */
export function routineNotices(routines, now) {
  // One that comes every hour gets a day of them. The system takes nothing a year away.
  return routines.flatMap(routine => nextTimes(routine, now, Math.min(14, Math.max(ROUTINE_LIMITS.noticesEach, routine.times.length))).filter(at => at - now < 360 * 86_400_000).map(at => ({
    id: `${routine.id}-${Math.floor(at / 60_000).toString(36)}`, dueMs: at.getTime(),
    text: routine.kind === "say" ? routine.text : `Open Athena for ${whatWords(routine)}`.slice(0, ROUTINE_LIMITS.text),
  })));
}

// ---- storage ----
const freeze = routine => Object.freeze({ ...routine, ...(routine.off ? { off: Object.freeze(routine.off.map(days => Object.freeze([...days]))) } : {}), steps: Object.freeze(routine.steps.map(Object.freeze)), days: Object.freeze([...routine.days]), times: Object.freeze([...routine.times]) });
const text = (value, most) => typeof value === "string" && Boolean(value.trim()) && value.length <= most;
const sorted = (list, most, top) => Array.isArray(list) && list.length > 0 && list.length <= most && list.every((item, index) => Number.isInteger(item) && item >= 0 && item < top && (!index || item > list[index - 1]));
const DAY_KEY = /^20\d\d-[01]\d-[0-3]\d$/;
function readRoutine(raw, now) {
  if (!raw || !text(raw.id, 20) || !/^t[a-z0-9]+$/.test(raw.id) || !["say", "ask"].includes(raw.kind) || !sorted(raw.days, 7, 7) || !sorted(raw.times, MOST_TIMES, 1440) ||
    Number.isNaN(Date.parse(raw.made)) || Number.isNaN(Date.parse(raw.last)) || raw.until !== undefined && !DAY_KEY.test(raw.until) || raw.every !== undefined && !(tidyRule(raw.every) && DAY_KEY.test(raw.from))) return null;
  const steps = raw.kind === "ask" ? raw.steps : [];
  if (raw.kind === "say" ? !text(raw.text, ROUTINE_LIMITS.text) : !Array.isArray(steps) || !steps.length || steps.length > ROUTINE_LIMITS.steps || !steps.every(step => text(step?.label, ROUTINE_LIMITS.text) && text(step?.ask, ROUTINE_LIMITS.text) && safeStep(step.ask, now))) return null;
  const words = [raw.kind === "say" ? raw.text : "", ...steps.flatMap(step => [step.label, step.ask])];
  if (words.some(word => screenInput(word).length || looksSecret(word))) return null;
  // A clock that was once wrong must not silence a routine for good.
  const last = Math.min(Date.parse(raw.last), now.getTime()), off = tidyOff(raw.off, dayKey(new Date(last)));
  return freeze({ id: raw.id, kind: raw.kind, text: raw.kind === "say" ? raw.text : "", steps: steps.map(({ label, ask }) => ({ label, ask })), days: raw.days, times: raw.times, made: raw.made, last: new Date(last).toISOString(), ...(typeof raw.ran === "string" && Date.parse(raw.ran) <= now.getTime() ? { ran: new Date(raw.ran).toISOString() } : {}), ...(raw.until ? { until: raw.until } : {}), ...(raw.every ? { every: tidyRule(raw.every), from: raw.from } : {}), ...(off.length ? { off } : {}) });
}
export function decodeRoutines(raw, now = new Date()) {
  if (raw == null) return { routines: [], problem: null };
  try {
    const data = JSON.parse(raw);
    if (data?.v !== ROUTINE_VERSION || !Array.isArray(data.routines)) return { routines: [], problem: "unreadable" };
    const routines = data.routines.map(item => readRoutine(item, now)).filter(Boolean).slice(0, ROUTINE_LIMITS.routines);
    return { routines, problem: routines.length === data.routines.length ? null : "partly_unreadable" };
  } catch { return { routines: [], problem: "unreadable" }; }
}
export const encodeRoutines = routines => JSON.stringify({ v: ROUTINE_VERSION, routines });
export function loadRoutines(storage = deviceStorage(), now = new Date()) {
  try { return decodeRoutines(storage?.getItem(ROUTINE_STORAGE_KEY) ?? null, now); } catch { return { routines: [], problem: "unavailable" }; }
}
export function saveRoutines(routines, storage = deviceStorage()) {
  try { storage.setItem(ROUTINE_STORAGE_KEY, encodeRoutines(routines)); return true; } catch { return false; }
}
