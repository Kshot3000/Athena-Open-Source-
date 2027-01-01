/**
 * CALENDAR-1: what a sentence about the calendar means, her own calendar on
 * this device, and linked ones read into the same shape. Pure: no page, no
 * network, no model, and every function takes `now`.
 */
import { dayKey, everyWords, packRule, readEvery, ruleLine, settleRule, tidyRule, untilWords } from "./calendar-repeats.mjs";
import { endsIt } from "./routines.mjs";
import { whenSaid } from "./reminder-times.mjs";
import ICAL from "./vendor/ical/ical.min.js";

export const STORE_KEY = "athena.calendar.v1";
export const SETTING_KEY = "athena.calendar.settings.v1";
export const LIMITS = Object.freeze({ own: 1000, title: 120, place: 160, shown: 1500, words: 300 });
const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const cap = word => word[0].toUpperCase() + word.slice(1);
const flat = text => String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
export const dayStart = (date, plus = 0) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + plus);
const at = (day, minutes) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes);
export const sameDay = (a, b) => dayStart(a).getTime() === dayStart(b).getTime();

// ── Times in a sentence ─────────────────────────────────────────
const CLOCK = String.raw`(?:noon|midday|midnight|\d{1,2}(?:[:.]\d{2})?(?:\s*[ap]\.?m\b\.?)?)`;
const NUM = String.raw`(?:\d{1,3}(?:\.5)?|an?|half an|one|two|three|four|five|six|seven|eight|nine|ten)`;
const WORDS = { a: 1, an: 1, "half an": .5, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const count = word => WORDS[word.toLowerCase()] ?? Number(word);
const DAY_NAMES = String.raw`(?:${DAYS.join("|")}|(?:sun|mon|tues?|weds?|thu(?:rs?)?|fri|sat)(?=\W|$))`;
const ONLY_DAY = new RegExp(`^(?:(?:on|this|coming)\\s+)?${DAY_NAMES}$`, "i");
const MONTH_NAMES = String.raw`(?:${MONTHS.map(m => `${m}|${m.slice(0, 3)}`).join("|")}|sept)\.?`;
const PART = { morning: [6 * 60, 12 * 60, 9 * 60], afternoon: [12 * 60, 18 * 60, 14 * 60], evening: [17 * 60, 22 * 60, 19 * 60], night: [18 * 60, 24 * 60, 20 * 60] };

const RANGE = new RegExp(String.raw`(?:\b(?:from|between|at)\s+)?(?<![\d/])(${CLOCK})\s*(?:-|–|to|until|till|and)\s*(${CLOCK})(?![\d/])`, "i");
const POINT = new RegExp(String.raw`(?:\b(?:at|@|by|around)\s+)(${CLOCK})(?![\d/])|(?<![\d/:.])(\d{1,2}(?:[:.]\d{2})?\s*[ap]\.?m\b\.?|\d{1,2}:\d{2}|\bnoon\b|\bmidday\b|\bmidnight\b)`, "i");
const LENGTH = new RegExp(String.raw`\bfor\s+(${NUM})\s*(hours?|hrs?|minutes?|mins?)(\s+and\s+a\s+half)?\b`, "i");

/** "3", "3:30", "3pm", "noon" as {minutes, sure}. */
function clock(raw) {
  const text = raw.toLowerCase().replace(/\s|\.(?=m|$)|(?<=m)\./g, "");
  if (text === "noon" || text === "midday") return { minutes: 720, sure: true };
  if (text === "midnight") return { minutes: 0, sure: true };
  const m = /^(\d{1,2})(?:[:.](\d{2}))?([ap]m?)?$/.exec(text); if (!m) return null;
  let hour = Number(m[1]); const minute = Number(m[2] ?? 0); if (hour > 24 || minute > 59) return null;
  if (m[3]) { if (hour < 1 || hour > 12) return null; hour = hour % 12 + (m[3][0] === "p" ? 12 : 0); return { minutes: hour * 60 + minute, sure: true }; }
  return { minutes: hour % 24 * 60 + minute, sure: hour > 12 || hour === 0 || m[1].length === 2 && m[1][0] === "0" };
}
/** An unsure "3" is the afternoon, an unsure "9" the morning, unless a part of the day says otherwise. */
function settle(time, part) {
  if (time.sure || time.minutes >= 720) return time.minutes;
  const late = part ? part !== "morning" : time.minutes < 7 * 60;
  return time.minutes + (late ? 720 : 0);
}
/** "The 26th": this month, or the next one that has it when that has gone by. */
function dayOfMonth(m, now) {
  const day = Number(m[1]); if (day < 1 || day > 31) return null;
  for (let ahead = 0; ahead < 3; ahead++) { const here = new Date(now.getFullYear(), now.getMonth() + ahead, day); if (here.getDate() === day && here >= dayStart(now)) return here; }
  return null;
}
const FINDERS = [
  // [pattern, (match, now) → day or null]
  [new RegExp(String.raw`\b(?:on\s+)?(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(${MONTH_NAMES})(?:,?\s+(\d{4}))?(?![a-z])`, "i"), (m, now) => date(now, month(m[2]), Number(m[1]), m[3])],
  [new RegExp(String.raw`\b(?:on\s+)?(${MONTH_NAMES})\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?(?![\d:])(?:,?\s+(\d{4}))?(?!\s*[ap]\.?m)`, "i"), (m, now) => date(now, month(m[1]), Number(m[2]), m[3])],
  [/\b(?:on\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?!\d)/, (m, now) => date(now, Number(m[1]) - 1, Number(m[2]), m[3])],
  [/\bon the (\d{1,2})(?:st|nd|rd|th)?\b(?! (?:st|street|ave|avenue|floor|freeway|bus|train)\b)/i, dayOfMonth],
  [/\b(?:the )?day after tomorrow\b/i, (m, now) => dayStart(now, 2)],
  [/\b(?:today|tonight)\b/i, (m, now) => dayStart(now)],
  [/\btomorrow\b/i, (m, now) => dayStart(now, 1)],
  [new RegExp(String.raw`\b(?:(?:on|this|coming)\s+)?(next\s+)?(${DAY_NAMES})(\s+week)?`, "i"), (m, now) => {
    const wanted = DAYS.findIndex(day => day.startsWith(m[2].slice(0, 3).toLowerCase()));
    let ahead = (wanted - now.getDay() + 7) % 7; if (m[1] && ahead === 0 || m[3]) ahead += 7; return dayStart(now, ahead);
  }],
  [new RegExp(String.raw`\bin\s+(${NUM})\s+(days?|weeks?)\b`, "i"), (m, now) => dayStart(now, Math.round(count(m[1]) * (/^w/i.test(m[2]) ? 7 : 1)))],
  [/\b(?:this\s+)(?=morning|afternoon|evening)/i, (m, now) => dayStart(now)],
  // "Dinner 26th 6pm". Not "5th grade play" or "her 9th birthday": only where a time or the end follows.
  [new RegExp(String.raw`\b(?:the )?(\d{1,2})(?:st|nd|rd|th)(?=\s*(?:[,.;?]|$|(?:at|from|around|by|for|in the|and|with|to|on)\b|@|${CLOCK}(?![\w/])))`, "i"), dayOfMonth],
];
const month = name => MONTHS.findIndex(m => m.startsWith(name.slice(0, 3).toLowerCase()));
/** A date without a year is the next one to come. */
function date(now, monthAt, day, year) {
  const make = y => { const made = new Date(y, monthAt, day); return made.getMonth() === monthAt && made.getDate() === day ? made : null; };
  if (year) return make(Number(year) < 100 ? 2000 + Number(year) : Number(year));
  const made = make(now.getFullYear()); return made && made < dayStart(now) ? make(now.getFullYear() + 1) : made;
}

/** "At 230" and "tuesday 1015" are 2:30 and 10:15, where a time ends there. "At 1200 Main Street" is a house. */
const FIGURES = new RegExp(String.raw`\b((?:at|@|by|around|from|until|till|${DAY_NAMES}|tomorrow|today|tonight|\d(?:st|nd|rd|th))\s+)(1\d|2[0-3]|[1-9])([0-5]\d)(?=\s*(?:[ap]\.?m\b|$|[,.;?!]|(?:on|with|w|for|in|to|till|until|and|n|then|put|add|remind|at|this|next|tomorrow|today|tonight|every|${DAY_NAMES}|${MONTH_NAMES})(?!\w)))`, "gi");
const withColon = text => text.replace(FIGURES, (all, before, hour, minute) => `${before}${hour}:${minute}`);

/**
 * Find the time in a sentence: {start, end, allDay, day, part, rest}, or null
 * when it names none. `rest` is the sentence without it.
 */
export function readWhen(text, now) {
  // "From January 12 to January 14" are whole days, the last one too. She took the first one only.
  const days = TWO_DAYS.exec(text), first = days && hasDay(days[1], now), until = first && hasDay(days[2], now);
  if (until) { const last = until < first ? new Date(until.getFullYear() + 1, until.getMonth(), until.getDate()) : until; if (last > first && last - first < 200 * DAY) return { start: first, end: dayStart(last, 1), allDay: true, day: first, rest: flat(`${text.slice(0, days.index)} ${text.slice(days.index + days[0].length)}`).replace(/[\s,]+(?:on|for)$/i, "") }; }
  let rest = ` ${withColon(flat(text))} `, named = false, day = null, part = null, from = null, to = null, length = null, sure = false;
  const take = (pattern, use) => { const m = pattern.exec(rest); if (!m || use(m) === false) return; rest = `${rest.slice(0, m.index)} ${rest.slice(m.index + m[0].length)}`; };
  take(LENGTH, m => { const hours = /^h/i.test(m[2]); length = Math.round((count(m[1]) + (m[3] ? .5 : 0)) * (hours ? 60 : 1)); });
  for (const [pattern, use] of FINDERS) { if (day) break; take(pattern, m => { day = use(m, now); if (!day) return false; named = ONLY_DAY.test(m[0]); if (/tonight/i.test(m[0])) part = "night"; }); }
  take(RANGE, m => {
    // "2 to 3" without a sign of a clock is not a time.
    // With a day it is one: "lunch with Amy friday 12 to 1", at the end of what is said.
    const bare = day && /(?:-|–|to|til|till|until)\s*\d{1,2}$/i.test(m[0].trim()) && !rest.slice(m.index + m[0].length).trim() && !/\b(?:ages?|aged|grades?|pages?|chapters?|levels?|rooms?|weeks?|lanes?|gates?|sizes?|class(?:es)?|kids|score|won|lost)\s*$/i.test(rest.slice(0, m.index));
    if (!bare && !/[ap]\.?m|:|noon|midnight/i.test(m[0]) && !/^\s*(?:from|between|at)\b/i.test(m[0])) return false;
    const a = clock(m[1]), b = clock(m[2]); if (!a || !b) return false;
    [from, to] = [a, b]; sure = true;
  });
  if (!from) take(POINT, m => { from = clock(m[1] ?? m[2]); return !!from; });
  take(/\b(?:in the |at |during the )?(morning|afternoon|evening|night)\b/i, m => { if (!day && !from) return false; part = m[1].toLowerCase(); });
  // Book club at 7 is after work, at 10 it is not.
  if (!part && from && !from.sure && from.minutes >= 300 && from.minutes < 540 && /\b(?:club|choir|rehearsal|recital|pta|potluck|party|vigil|pageant|(?:grade|school|christmas|nativity|kids|class) play)\b/i.test(rest)) part = "evening";
  // A game or a practice at 6 or 7 as well; at 8 on a saturday morning they play too.
  if (!part && from && !from.sure && from.minutes >= 300 && from.minutes < 480 && /\b(?:games?|match|practice|meet-?up|happy hour|class)\b/i.test(rest)) part = "evening";
  // "Movie night at 7" and "dinner saturday at 8" are in the evening.
  if (!part && !/\bbreakfast\b|\bbrunch\b/i.test(rest) && /_night\b|\b(?:dinner|supper|drinks|cocktails|concert|movies?|theat(?:er|re)|fireworks|prom|gala)\b/i.test(rest)) part = "evening";
  if (!day && !from) return null;
  rest = flat(rest.replace(/\ball[- ]day\b/i, " ").replace(/\s+([,.])/g, "$1")).replace(/^(?:on|at|for)\s+|[\s,]+(?:on|at|from|for)$/gi, "").replace(/^[\s,.:-]+|[\s,.:-]+$/g, "");
  if (!from) {
    if (part) { const minutes = PART[part][2]; return { start: at(day, minutes), end: at(day, minutes + (length ?? 60)), allDay: false, day, part, guessed: true, rest }; }
    return { start: day, end: dayStart(day, 1), allDay: true, day, part, rest };
  }
  let begin, finish = null;
  if (to) {
    finish = settle(to, part);
    // "from 3 to 4pm": the first takes its half of the day from the second.
    begin = from.sure ? from.minutes : to.sure ? (from.minutes + (finish >= 720 && from.minutes + 720 < finish ? 720 : 0)) : settle(from, part);
    if (!to.sure && from.sure) finish = [to.minutes, to.minutes + 720].find(m => m > begin) ?? finish;
    if (finish <= begin) finish += finish + 720 > begin && !to.sure ? 720 : 1440;
  } else begin = settle(from, part);
  // "I have a meeting at 9:30 today", said at ten: it has begun, and it is not at 9:30 at night.
  const begun = now - at(day ?? dayStart(now), begin), office = !from.sure && !part && begin >= 420 && begin < 720 && begun >= 0 && begun < 72e5 && /\b(?:meeting|appointment|interview|stand-?up|dentist|doctor|conference|webinar|presentation|court|training)\b/i.test(String(text)); if (office) { day ??= dayStart(now, 1); return { start: at(day, begin), end: at(day, finish ?? begin + (length ?? 60)), allDay: false, day, part, exact: sure || length !== null, near: !to, rest }; }
  if (!day) { day = dayStart(now); if (at(day, begin) <= now) { if (!from.sure && !part && begin < 720 && at(day, begin + 720) > now) begin += 720; else day = dayStart(now, 1); } }
  else if (sameDay(day, now) && at(day, begin) <= now && !from.sure && begin < 720 && at(day, begin + 720) > now && !part) begin += 720;
  // EARLIER-TODAY-1: "friday at 3", said on a Friday evening, is the next one.
  if (named && sameDay(day, now) && at(day, finish ?? begin + (length ?? 60)) <= now) day = dayStart(now, 7);
  return { start: at(day, begin), end: at(day, finish ?? begin + (length ?? 60)), allDay: false, day, part, exact: sure || length !== null, near: !from.sure && !part && !to, rest };
}

const MONTH_ONLY = new RegExp(String.raw`^(?:(?:in|for|during|all of|this|this coming) )*(${MONTH_NAMES})(?: (\d{4}))?$`, "i");
/** The stretch a question is about: {from, to, label}. */
export function readSpan(text, now) {
  const words = flat(text).toLowerCase(), week = plus => { const monday = dayStart(now, -((now.getDay() + 6) % 7) + 7 * plus); return [monday, dayStart(monday, 7)]; };
  if (/\bthis weekend\b|\bthe weekend\b/.test(words)) { const saturday = now.getDay() === 0 ? dayStart(now, -1) : dayStart(now, 6 - now.getDay()); return { from: saturday < dayStart(now) ? dayStart(now) : saturday, to: dayStart(saturday, 2), label: "this weekend" }; }
  if (/\bnext week\b/.test(words)) { const [from, to] = week(1); return { from, to, label: "next week" }; }
  if (/\b(?:this|the) (?:whole |rest of the )?week\b|\brest of the week\b/.test(words)) return { from: dayStart(now), to: week(0)[1], label: "this week" };
  if (/\bnext month\b/.test(words)) return { from: new Date(now.getFullYear(), now.getMonth() + 1, 1), to: new Date(now.getFullYear(), now.getMonth() + 2, 1), label: "next month" };
  if (/\bthis month\b/.test(words)) return { from: dayStart(now), to: new Date(now.getFullYear(), now.getMonth() + 1, 1), label: "this month" };
  const named = MONTH_ONLY.exec(words);
  if (named) {
    const at = month(named[1]), year = named[2] ? Number(named[2]) : now.getFullYear() + (at < now.getMonth() ? 1 : 0), from = new Date(year, at, 1);
    return { from: from < dayStart(now) && new Date(year, at + 1, 1) > now ? dayStart(now) : from, to: new Date(year, at + 1, 1), label: `in ${cap(MONTHS[at])}${year === now.getFullYear() || at < now.getMonth() ? "" : ` ${year}`}` };
  }
  const when = readWhen(words, now); if (!when) return null;
  if (when.part && when.guessed) { const [a, b] = PART[when.part]; return { from: at(when.day, a), to: at(when.day, b), label: when.part === "night" && sameDay(when.day, now) ? "tonight" : `${dayName(when.day, now)}${sameDay(when.day, now) ? "" : ` ${when.part}`}`.replace(/^today$/, `this ${when.part}`) }; }
  if (when.allDay) return { from: when.day, to: dayStart(when.day, 1), label: dayName(when.day, now) };
  return { from: when.start, to: when.end, label: `${dayName(when.day, now)} ${when.exact ? `from ${timeWords(when)}` : `at ${clockWords(when.start)}`}`, point: !when.exact };
}

// ── What she is asked ───────────────────────────────────────────
const LEAD = /^(?:(?:hey|hi|ok|okay)[, ]+)?(?:athena[,:]?\s+)?(?:(?:can|could|would|will) you\s+)?(?:please\s+)?/i;
const CAL = String.raw`(?:my |the |our )?(?:calendar|schedule|agenda|diary)`;
const THING = String.raw`(?:appointment|meeting|event|booking)`;
const OPEN = new RegExp(String.raw`^(?:open|show(?: me)?|bring up|go to|see) ${CAL}$`, "i");
const LOOK = [
  new RegExp(String.raw`^(?:what(?:'s| is| do i have)|show me what(?:'s| is)|is there anything|do i have anything|anything|tell me what(?:'s| is))(?: coming up)? (?:on|in) ${CAL}(?: (?:for|on))?\b(.*)$`, "i"),
  new RegExp(String.raw`^(?:what(?:'s| is| does)|show(?: me)?|check|read(?: me)?|how(?:'s| is| does)) ${CAL}(?: look(?:ing)?(?: like)?)?(?: (?:for|on))?\b(.*)$`, "i"),
  new RegExp(String.raw`^(?:what|which|do i have(?: any| an?)?|any) (?:${THING}s?|plans)(?: do i have| have i got)?\b(.*)$`, "i"),
  /^(?:what do i have|what have i got|do i have (?:anything|something|plans)|what am i doing|what are my plans)(?: (?:planned|scheduled|going on|on|for))*\b(.*)$/i,
];
// "What does my week look like" and "clear my afternoon": a stretch of the
// owner's own days. Clearing shows what is there first, since each thing on it
// is taken off by name.
const MY_DAYS = /^(?:(?:what(?:'s| is| does)|how(?:'s| is| does)|show me) (?:my|the rest of my)|(?:clear|empty|free up) (?:my|the rest of my)) (day|schedule|calendar|today|tomorrow|week|weekend|month|morning|afternoon|evening|next week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?: (?:look(?:ing)?|shaping up)(?: like)?)?(.*)$/i;
const NEXT = new RegExp(String.raw`^(?:when(?:'s| is)|what(?:'s| is)) my next (?:${THING}|thing)$`, "i");
const WHEN_IS = new RegExp(String.raw`^(?:when(?:'s| is)|what time is) (?:my |the |our )(.{2,80}?)(?: ${THING})?$`, "i");
const FREE = /^(?:am i|are we|will i be) (?:free|busy|available)\b(.*)$|^do i have (?:time|room)\b(.*)$/i;
const ADD = [
  // "Dentist jan 7 at 2:30, put it on my calendar".
  new RegExp(String.raw`^(.{2,}?)[,.;:]*\s+(?:(?:and|so|then|can you|could you|please)\s+)*(?:add|put|enter|write|save|stick|pencil)\s+(?:it|that|this|them)\s+(?:to|on|in|into|down on|down in)\s+${CAL}()$`, "i"),
  new RegExp(String.raw`^(?:add|put|enter|write|save|pencil in)\s+(.+?)\s+(?:to|on|in|into)\s+${CAL}\b(.*)$`, "i"),
  new RegExp(String.raw`^(?:add|put)\s+(?:to|on|in)\s+${CAL}[:,]?\s+(.+)()$`, "i"),
  new RegExp(String.raw`^(?:add|create|make|set up|schedule|book|plan)\s+(?:an?|the|my)?\s*(?:new\s+)?(?:calendar\s+)?((?:.{0,60}\s)?${THING}\b.*)()$`, "i"),
  /^schedule\s+(.+)()$/i,
  // Telling her about one with a time is asking her to keep it.
  new RegExp(String.raw`^(?:i(?:'ve| have)(?: got)?|there(?:'s| is)) (?:an?|my)\s+(?!.*(?:[,?]|\b(?:question|problem|idea|how|what|why|should|help|can|could|need|every|each|and|but|because|so)\b))((?:[\w'-]+\s){0,4}${THING}\b.*)()$`, "i"),
];
// "Haircut friday 10am" and nothing else: an appointment, its day and its hour.
const VISIT = String.raw`(?:dentist|orthodontist|doctor'?s?|dr\.?|pediatrician|therapy|therapist|physical therapy|chiropractor|eye (?:doctor|exam)|optometrist|dermatologist|checkup|check-up|physical|blood work|vet|haircut|hair|nails?|nail appointment|massage|oil change|car inspection|interview|job interview|parent teacher conference|church|recital|practice|rehearsal|choir|book club|pta|play date|playdate|sleepover|lunch|dinner|brunch|breakfast|coffee|drinks)`;
const BARE_VISIT = new RegExp(String.raw`^(?:new |my |the |a |an |[a-z]+'s |(?:soccer|football|basketball|baseball|softball|hockey|swim|band|piano|dance|gymnastics|cheer|tennis|volleyball|karate) )*${VISIT}\b(?!.*(?:[?]|\b(?:what|how|should|can|could|why|where|who|when|need|ideas?|recipes?|menu|cook|make|bake|for \d|is|are|was|were|will|do|does|remind|wake|text|email|call|write|list|buy|get)\b))`, "i");
/** So many of these say the word calendar themselves. */
const CAL_NAMED = 3;
const DROP = new RegExp(String.raw`^(?:cancel|delete|remove|take|clear)\s+(?:my\s+|the\s+)?(.+?)(?:\s+(?:from|off)\s+${CAL}|\s+${THING})(?:\s+(.*))?$`, "i");
const MOVE = new RegExp(String.raw`^(?:move|reschedule|change|push)\s+(?:my\s+|the\s+)?(.+?)(?:\s+${THING})?(?:\s+(?:in|on)\s+${CAL})?\s+(?:to|until)\s+(.+)$`, "i");

// "Movie night" is a name, not a movie at night. It was kept as "Movie", and
// "cancel movie night" then found nothing.
const NIGHTS = /\b(movie|game|date|family|pizza|taco|trivia|girls'?|guys'?|boys'?|ladies'?|poker|bingo|quiz|opening|school|parents'?|karaoke|craft|book|wine|comedy|bowling|board game|video game|teacher'?s?|curriculum|open mic|christmas|wedding) (night|morning)\b/gi;
// "530 pm" is a clock too.
const LONG_FIRST = /(?<!\b(?:block|get|in|for|within|after|about|least|last|next|every|off|free|have|got) )(?<![\d:.])\b(?:(an?|the|my|our) )?(?:(\d{1,3}(?:\.5)?|two|three|four|five|six|eight|an?)(?: and a (half))?|(half)(?: an?)?)[ -](hour|minute|min)s?(?:[ -]long)? (?!(?:before|after|from|and|of|ago|later|early|late|to|each|every|until|till|for|at|on|in|if|when|that|with|because|so|is|a|an)\b)(?=\p{L})(?=.*\b(?:at|@) \d)(?!.*(?:\d(?: ?[ap]m)? (?:to|until|till|-) \d| for (?:\d|an? |half )))/iu;
const SOME_DAYS = "(\\d{1,2}|an?|one|two|three|four|five|six|seven|eight|nine|ten)[ -](day|week)s?(?:[ -]long)?", DAYS_FIRST = new RegExp(`\\b(?:(an?|the|my|our) )?${SOME_DAYS} (?!(?:from|after|before|ago|later|early|in|at|on|of|free|notice|trial|old|and|until|till|for|to|is)\\b)(?=\\p{L})`, "iu"), DAYS_LAST = new RegExp(`,? for ${SOME_DAYS}(?= |$)`, "i");
const TWO_DAYS = new RegExp(`\\b(?:from|between) ((?:${MONTH_NAMES})\\.? (?:the )?\\d{1,2}(?:st|nd|rd|th)?) (?:to|through|thru|until|till|and|-|–) ((?:${MONTH_NAMES})\\.? (?:the )?\\d{1,2}(?:st|nd|rd|th)?)(?! ?(?:at\\b|[\\d:]|[ap]\\.?m))`, "i"), STARTS_ON = new RegExp(`\\b(?:starting|beginning)(?: on)? (?=(?:${MONTH_NAMES})\\b|\\d{1,2}(?:st|nd|rd|th)?\\b|the \\d|today|tomorrow|(?:next |this )?(?:${DAY_NAMES})\\b)`, "i");
const A_DATE = new RegExp(`(?:,? \\b(?:starting|beginning|from|that starts|which starts))?(?: on)? ((?:${MONTH_NAMES})\\.? (?:the )?\\d{1,2}(?:st|nd|rd|th)?(?![\\d:])|(?:the )?\\d{1,2}(?:st|nd|rd|th)?(?: of)? (?:${MONTH_NAMES})\\b|the \\d{1,2}(?:st|nd|rd|th)\\b|today\\b|tomorrow\\b|(?:next |this )?(?:${DAY_NAMES})\\b)`, "i");
/** "A 3 day conference starting january 12" and "a trip on friday for 4 days" run to their last day. They took one. */
export function daysLong(text, now) {
  const first = DAYS_FIRST.exec(text), hit = first ?? DAYS_LAST.exec(text); if (!hit || /\b(?:at|@) ?\d|\d ?[ap]m\b|\d:\d|\b(?:every|each|weekly|daily|monthly|remind)\b/i.test(text)) return /\b(?:every|each|weekly|daily|monthly|yearly|remind)\b/i.test(text) ? text : text.replace(STARTS_ON, "on ");
  const [all, article = "", many, unit] = first ? hit : [hit[0], "", hit[1], hit[2]], long = count(many.toLowerCase()) * (/^w/i.test(unit) ? 7 : 1), rest = `${text.slice(0, hit.index)}${article ? `${article} ` : ""}${text.slice(hit.index + all.length)}`, day = A_DATE.exec(rest); if (!(long > 1 && long < 190) || !day) return text;
  const start = hasDay(/^the \d/i.test(day[1]) ? `on ${day[1]}` : day[1], now); if (!start) return text; const last = dayStart(start, long - 1), named = each => `${each.toLocaleDateString("en-US", { month: "long", day: "numeric" })}`, tail = rest.slice(day.index + day[0].length);
  return /^ ?(?:to|until|till|through|-|–) (?!(?:my|our|the calendar|the family|the shared)\b)/i.test(tail) ? text : `${rest.slice(0, day.index)} from ${named(start)} to ${named(last)}${tail}`;
}
/** SAID-RIGHT-1: "a two hour meeting tomorrow at 9" is a meeting tomorrow at 9 for two hours. It took one hour. */
export const lengthLast = text => { const hit = LONG_FIRST.exec(text); if (!hit) return text; const [all, article = "", many, more, half, unit] = hit, span = half ? "half an hour" : more ? `${count(many.toLowerCase())}.5 ${unit}s` : `${many} ${/^(?:1|an?)$/i.test(many) ? unit : `${unit}s`}`; return `${text.slice(0, hit.index)}${article ? `${/^an?$/i.test(article) ? /^[aeiou]/i.test(text.slice(hit.index + all.length)) ? "an" : "a" : article} ` : ""}${text.slice(hit.index + all.length).replace(/[.!?\s]+$/, "")} for ${span}`; };
export const glue = text => text.replace(NIGHTS, "$1_$2").replace(/(?<![\d:$.])(1[0-2]|[1-9])([0-5]\d) ?([ap])\.?m\b/gi, "$1:$2 $3m");
function clean(title) {
  const said = flat(title).replaceAll("_", " ").replace(new RegExp(String.raw`^(?:an?|my|the)\s+`, "i"), "").replace(new RegExp(String.raw`^${THING}\s+(?:for|called|named|titled|about|to)\s+(?=\S)`, "i"), "").replace(/^["“](.*)["”]$/, "$1").replace(/[.!?,;]+$/, "").trim()
    // "Moms 70th is saturday at 5" was saved as "Moms 70th is".
    .replace(/\s+(?:is|are|will be|starts?|begins?|for|on|at|from)$/i, "").replace(/^(mom|dad|grandma|grandpa|mum|nana|papa)s(?= \S)/i, "$1's");
  return said ? cap(said).slice(0, LIMITS.title) : "";
}
/** "lunch with Sam at Joe's Diner tomorrow at noon" → title and place. */
export function split(rest) {
  const m = /^(.{2,}?)\s+(?:at|in)\s+((?:the\s+)?[A-Z0-9].{1,})$/.exec(flat(rest)); return m && !new RegExp(DAY_NAMES, "i").test(m[2]) ? { title: clean(m[1]), place: m[2].replace(/[.!?,;]+$/, "").slice(0, LIMITS.place) } : { title: clean(rest), place: "" };
}

/** "Soccer practice every tuesday at 5": the name, and the rule with its first time. Null when nothing repeats. */
export function addOften(said, now) {
  const often = readEvery(said, now); if (!often) return null;
  const { rule } = often, strip = text => text.replace(new RegExp(String.raw`\s*\b(?:to|on|in)\s+${CAL}\b`, "i"), ""), day = hasDay(often.rest, now) ?? null;
  // "Every 6 months" and "every week" say how often, not when.
  if (!day && !often.from && (rule.unit === "year" || rule.unit === "week" && !rule.days || rule.unit === "month" && !rule.nth && !rule.on)) return { do: "add", title: clean(strip(often.rest)), when: null, place: "" };
  // Another day than today, so that "at 9" stays the morning when it is noon.
  const when = readWhen(day ? often.rest : `${often.rest} tomorrow`, now), { title, place } = split(strip(when.rest)), made = settleRule(often, { day: day && (when.day ?? day), start: when.start, end: when.end, allDay: when.allDay }, now); if (!made) return null;
  const { every, ...first } = made; return { do: "add", title, place, when: first, every };
}
/** An owner's sentence about the calendar, or null for ordinary chat. */
export function parseCalendarRequest(content, now) {
  const raw = lengthLast(daysLong(glue(whenSaid(flat(content), now ?? new Date())), now ?? new Date())); if (!raw || raw.length > LIMITS.words) return null;
  if (/^\/calendar$/i.test(raw)) return { do: "open" };
  const ask = raw.replace(LEAD, "").replace(/[?.!\s]+$/, "").replace(/,? (?:please|thanks|thank you)$/i, "");
  if (OPEN.test(ask)) return { do: "open" };
  if (NEXT.test(ask)) return { do: "next" };
  let m = FREE.exec(ask);
  if (m) { const span = readSpan(m[1] ?? m[2] ?? "", now); return span ? { do: "free", span } : null; }
  if ((m = MY_DAYS.exec(ask))) {
    const word = m[1].toLowerCase(), tail = m[2].replace(/^ (?:for|on)\b/i, ""), span = readSpan(/^(?:day|schedule|calendar)$/.test(word) && tail.trim() ? tail : `${{ day: "today", schedule: "today", calendar: "today", week: "this week", weekend: "this weekend", month: "this month", morning: "this morning", afternoon: "this afternoon", evening: "this evening" }[word] ?? word}${tail}`, now);
    if (span && !leftover(tail, now)) return { do: "look", span };
  }
  for (const look of LOOK) {
    if (!(m = look.exec(ask))) continue;
    const tail = m[1].trim(), span = tail ? readSpan(tail, now) : null;
    // "what do I have to do to…" is a question, not a look at the calendar.
    if (span && !leftover(tail, now)) return { do: "look", span };
    if (!tail && new RegExp(CAL, "i").test(ask)) return { do: "look", span: { from: dayStart(now), to: dayStart(now, 7), label: "in the next seven days" } };
  }
  for (const [i, add] of ADD.entries()) {
    if (!(m = add.exec(ask))) continue;
    const often = addOften(`${m[1]} ${m[2] ?? ""}`, now); if (often && (i < CAL_NAMED || often.when)) return often;
    // "Date night saturday 7": the last figure is the hour.
    const when = readWhen(`${m[1]} ${m[2] ?? ""}`.replace(new RegExp(String.raw`\b((?:${DAY_NAMES})|tomorrow|today|tonight) (\d{1,2})(?=\s*$)`, "i"), "$1 at $2"), now);
    // Without the word calendar, only a real time makes it an event.
    if (!when) { if (i < CAL_NAMED) return { do: "add", title: clean(m[1]), when: null, place: "" }; continue; }
    const { title, place } = split(when.rest.replace(new RegExp(String.raw`\s*\b(?:to|on|in)\s+${CAL}\b`, "i"), "")); if (!title) return { do: "add", title: "", when, place };
    // A birthday comes back every year; a birthday dinner at 7 does not.
    const every = when.allDay && /\b(?:birthday|bday|b-day|anniversary)$/i.test(title) && !/\d(?:st|nd|rd|th)\b/i.test(title) ? tidyRule({ unit: "year" }) : null;
    return { do: "add", title, place, when: { start: when.start, end: when.end, allDay: when.allDay }, ...(every ? { every } : {}) };
  }
  if (BARE_VISIT.test(ask) && ask.length <= 90 && !/[()]/.test(ask) && hasDay(ask, now)) {
    const often = addOften(ask, now); if (often?.when) return often;
    const when = readWhen(ask, now), { title, place } = split(when?.rest ?? "");
    if (when && !when.allDay && !when.guessed && title) return { do: "add", title, place, when: { start: when.start, end: when.end, allDay: false } };
  }
  if ((m = MOVE.exec(ask))) { const when = readWhen(m[2], now); if (when && !leftover(m[2], now) && (new RegExp(`${THING}|${CAL}`, "i").test(ask) || /^reschedule/i.test(ask))) return { do: "move", what: clean(m[1]), when: newTime(when, m[2], now) }; }
  if ((m = DROP.exec(ask)) && !/^(?:take|remove|delete) .*\b(?:notes|minutes)\b/i.test(ask) && !/\breminders?\b|\btimer\b|\balarm\b/i.test(ask)) { const words = `${m[1]} ${m[2] ?? ""}`, when = readWhen(words, now), what = clean(when ? when.rest : words); return { do: "drop", what, day: when ? when.day : null }; }
  if ((m = WHEN_IS.exec(ask)) && new RegExp(THING, "i").test(ask)) return { do: "find", what: clean(m[1]) };
  return null;
}
// CALENDAR-3: "delete the dentist" names no calendar, so it counts only when
// something on hers is called that. "Actually it's Friday" and "cancel it"
// count only right after she put something there.
const DROP_CALLED = /^(?:cancel|delete|remove|scrap|drop|take off|skip|(?:there(?:'s| is|s) )?no)\s+(?:all\s+(?:of\s+)?|every\s+)?(?:my\s+|the\s+|that\s+)?(.{2,60}?)(?:\s+(?:thing|one|entry))?$/i;
const FIX = /^(?:(?:no|nope|oh|sorry|wait|oops|actually|i mean|i meant)[,.]?\s+)+/i;
const FIX_TO = /^(?:(?:it'?s|its|it is|that'?s|thats|make (?:it|that)|move (?:it|that) to|change (?:it|that) to|put (?:it|that) on|it should be|should be|it was supposed to be)\s+)?(?:actually\s+)?(?:(?:on|at|for)\s+)?(.{1,60}?)(?:\s+(?:instead|not \w+))*$/i;
// "N every saturday after that", "make it weekly", "only till june": right after she put it there.
const AGAIN = /^(?:(?:and|n|then|also|ok|please|have (?:it|that)|let (?:it|that)|make (?:it|that)|set (?:it|that)(?: to)?|do (?:it|that)|put (?:it|that)(?: on)?|repeat(?:s|ing)?(?: (?:it|that))?|same(?: (?:thing|time))?|it(?:'s| is)?|its|that(?:'s| is)?|happens?)[, ]+)*/i, AFTER = /\b(?:after (?:that|this)|from (?:then|now|there) on|as well|too|also|please|repeat(?:ing|s)?|again|onwards?|forever|same time)\b/gi;
const BARE_HOUR = /^(?:(?:make|move|change|push|switch|put) (?:it|that)(?: (?:back|up))?(?: to| at)? |(?:to|at) )?(?:at )?(1[0-2]|[1-9])(?::?([0-5]\d))?(?: instead)?$/i;
const FIX_OUT = /^(?:cancel|delete|remove|scrap|undo|drop)(?: (?:it|that|that one|this))?$|^(?:never ?mind|nvm)$/i;
/**
 * @param {object[]} coming what is on her calendar
 * @param {object|null} just the event her last answer put or moved there
 */
export function parseCalendarFollow(content, now = new Date(), coming = [], just = null) {
  const ask = glue(whenSaid(flat(content), now ?? new Date())).replace(LEAD, "").replace(/[?.!\s]+$/, "").replace(/,? (?:please|thanks|thank you)$/i, ""); if (!ask || ask.length > 90) return null;
  if (just) {
    const fixes = FIX.test(ask), text = ask.replace(FIX, "");
    if (FIX_OUT.test(text)) return { do: "drop", event: just };
    const often = readEvery(text.replace(AGAIN, ""), now), rest = often && often.rest.replace(AFTER, " ").replace(/^[\s,]+|[\s,]+$/g, "");
    if (often && !leftover(rest || "today", now)) {
      const said = rest && readWhen(hasDay(rest, now) ? rest : `${rest} tomorrow`, now), hour = said && !said.allDay ? said : just, made = settleRule(often, { day: hasDay(rest, now) ?? just.start, start: hour.start, end: hour === just || said.exact ? hour.end : new Date(hour.start.getTime() + (just.allDay ? HOUR : just.end - just.start)), allDay: hour === just && just.allDay }, now);
      if (made) { const { every, ...when } = made; return { do: "repeat", event: just, when, every }; }
    }
    const until = just.every && endsIt(text, just.start, now); if (until) return { do: "repeat", event: just, when: { start: just.start, end: just.end, allDay: just.allDay }, every: tidyRule({ ...just.every, until }) };
    // "Move it to 3" is a clock here.
    // "At 3" is what she offers under an entry without an hour.
    const bare = (/^at \d/i.test(text) || !just.allDay && (fixes || /^(?:make|move|change|push|switch|put) (?:it|that)\b/i.test(text))) && BARE_HOUR.exec(text), m = FIX_TO.exec(text), words = bare ? `at ${bare[1]}${bare[2] ? `:${bare[2]}` : ""}` : m?.[1];
    const when = m && (bare || fixes || text !== m[1] || / instead$/i.test(text)) ? readWhen(words, now) : null;
    if (when && !leftover(words, now)) return { do: "move", event: just, when: newTime(when, words, now) };
  }
  // "Move the dentist to 3": only when something of that name is on it.
  const shift = MOVE.exec(ask);
  if (shift && !/\b(?:reminder|timer|alarm|list|chat|file|folder|window|meeting notes|it|that|this)s?\b/i.test(shift[1])) {
    const what = clean(shift[1]), clocked = shift[2].replace(/^(\d{1,2}?)(?::?([0-5]\d))?$/, (all, h, m) => `at ${h}${m ? `:${m}` : ""}`), when = readWhen(clocked, now);
    if (what && when && !leftover(clocked, now) && findEvents(coming, what, now, null).length) return { do: "move", what, when: newTime(when, clocked, now) };
  }
  const m = DROP_CALLED.exec(ask); if (!m || /\b(?:reminder|timer|alarm|list|chat|note|file|folder|it|that|this|everything|all)s?\b/i.test(m[1])) return null;
  const when = readWhen(m[1], now), what = clean(when ? when.rest : m[1]); if (!what) return null;
  const day = when && hasDay(m[1], now) ? when.day ?? dayStart(when.start) : null, all = /^\w+\s+(?:all|every)\b/i.test(ask);
  // "No practice on tuesday" is said about one day.
  if (!day && /^(?:skip|no|there)/i.test(ask)) return null;
  return findEvents(coming, what, now, day).length ? { do: "drop", what, day, ...(all ? { all } : {}) } : null;
}
/** Where something is to go: only a day, only a clock, or both. `near` is a clock without am or pm. */
const newTime = (when, said, now) => ({ start: when.start, end: when.end, allDay: when.allDay, exact: !!when.exact, dayOnly: when.allDay, timeOnly: !hasDay(said, now), near: !!when.near });
export const hasDay = (text, now) => { for (const [pattern, use] of FINDERS) { const m = pattern.exec(` ${text} `), day = m && use(m, now); if (day) return day; } return null; };
/** Words left once the time and small words are gone: then it was about something else. */
export function leftover(text, now) {
  if (MONTH_ONLY.test(flat(text))) return false;
  const rest = (readWhen(text, now)?.rest ?? text).replace(/\b(?:this|next|the|on|for|in|at|of|a|week|weekend|month|whole|rest|coming|scheduled|planned|calendar|my)\b/gi, "").replace(/[^a-z0-9]/gi, "");
  return rest.length > 0;
}

// ── Words for times ─────────────────────────────────────────────
export function clockWords(d) { const h = d.getHours(), m = d.getMinutes(); return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`; }
export function dayName(day, now) {
  const ahead = Math.round((dayStart(day) - dayStart(now)) / DAY);
  if (ahead === 0) return "today"; if (ahead === 1) return "tomorrow"; if (ahead === -1) return "yesterday";
  const name = cap(DAYS[day.getDay()]); if (ahead > 1 && ahead < 7) return `on ${name}`;
  return `on ${name}, ${cap(MONTHS[day.getMonth()])} ${day.getDate()}${day.getFullYear() === now.getFullYear() ? "" : `, ${day.getFullYear()}`}`;
}
export function timeWords(event) {
  if (event.allDay) return "all day";
  const late = !sameDay(event.start, event.end) && event.end - dayStart(event.start, 1) > 0;
  return `${clockWords(event.start)} to ${late ? `${cap(DAYS[event.end.getDay()])} ` : ""}${clockWords(event.end)}`;
}
/** Whole days in a row: "from Tuesday, January 5 to Saturday, January 9, 2027". */
const daysWords = (event, now) => { if (!event.allDay || event.end - event.start <= DAY + 2 * HOUR) return null; const [from, to] = [event.start, dayStart(event.end, -1)].map(day => dayName(day, now).replace(/^on /, "")), year = /, \d{4}$/.exec(to)?.[0]; return `from ${year && from.endsWith(year) ? from.slice(0, -year.length) : from} to ${to}`; };
export const eventWords = (event, now) => event.every && !event.one ? `${event.title}, ${everyWords(event)}${event.allDay ? "" : ` from ${timeWords(event)}`}${untilWords(event, now)}${event.place ? `, at ${event.place}` : ""}` : `${event.title}, ${daysWords(event, now) ?? `${dayName(event.start, now)}${event.allDay ? ", all day" : ` from ${timeWords(event)}`}`}${event.place ? `, at ${event.place}` : ""}`;

// ── Answers ─────────────────────────────────────────────────────
export const within = (events, from, to) => events.filter(e => e.start < to && (e.end > from || e.start >= from)).sort((a, b) => a.start - b.start || b.allDay - a.allDay);
const plain = text => String(text).replace(/([\\`*_[\]<>#|])/g, "\\$1");
export const plainTitle = plain;
export function lookReply(events, span, now) {
  const found = within(events, span.from, span.to);
  const gone = span.to <= now; if (!found.length) return `Nothing ${gone ? "was" : "is"} on your calendar ${span.label}.`;
  const lines = [`You ${gone ? "had" : "have"} ${found.length === 1 ? "one thing" : `${found.length} things`} ${span.label}:`], many = span.to - span.from > DAY + 2 * HOUR;
  // A full week: each day once, with what is on it under it.
  if (many && found.length > 6) {
    let day = ""; for (const e of found.slice(0, 40)) { const at = e.start < span.from ? span.from : e.start, name = cap(dayName(at, now).replace(/^on /, "")).replace(/, \d{4}$/, year => Math.abs(at - now) < 300 * DAY ? "" : year); if (name !== day) { lines.push(`\n**${day = name}**\n`); } lines.push(`- ${e.allDay ? "all day" : timeWords(e)}: ${plain(e.title)}${e.place ? `, ${plain(e.place)}` : ""}`); }
    if (found.length > 40) lines.push(`\nAnd ${found.length - 40} more. Open the calendar to see them all.`); return lines.join("\n");
  }
  for (const e of found.slice(0, 20)) { const name = dayName(e.start < span.from ? span.from : e.start, now).replace(/^on /, ""); lines.push(`- ${many ? `${cap(name)}, ` : ""}${e.allDay ? "all day" : timeWords(e)}: **${plain(e.title)}**${e.place ? `, ${plain(e.place)}` : ""}`); }
  if (found.length > 20) lines.push(`And ${found.length - 20} more. Open the calendar to see them all.`);
  return lines.join("\n");
}
export function freeReply(events, span, now, busyAsked = false) {
  // An all-day entry such as a birthday does not fill the hours.
  const all = within(events, span.from, span.to).filter(e => e.end > span.from), busy = all.filter(e => !e.allDay && !e.free), notes = all.filter(e => e.allDay);
  const note = notes.length ? ` All day: ${notes.map(e => plain(e.title)).slice(0, 5).join(", ")}.` : "";
  // "Am I busy tonight?" is the same look with the answer the other way round.
  if (!busy.length) return `${busyAsked ? "No" : "Yes"}, you are free ${span.label}.${note}`;
  return `${busyAsked ? span.point ? "Yes" : "Partly" : span.point ? "No" : "Not all of it"}. ${cap(span.label.replace(/^on /, ""))} you have ${busy.slice(0, 6).map(e => `${plain(e.title)} from ${timeWords(e)}`).join(", then ")}.${note}`;
}
export function nextReply(events, now) { const next = events.filter(e => e.start > now).sort((a, b) => a.start - b.start)[0]; return next ? `Next: ${plain(eventWords(next, now))}.` : "Nothing is coming up in the next months."; }
/** Coming events whose name holds the words asked for. */
export function findEvents(events, what, now, day = null) {
  const words = flat(what).toLowerCase().replace(/'s\b/g, "").split(/[^\p{L}\p{N}]+/u).filter(w => w && !["with", "the", "my", "a", "at", "for", "and", "appointment", "meeting", "event"].includes(w) && !(/^(?:next|upcoming|coming)$/.test(w) && /^(?:next|upcoming|coming) \S/.test(flat(what).toLowerCase())));
  if (!words.length && !day) return [];
  const called = events.filter(e => (!day || sameDay(e.start, day)) && words.every(w => e.title.toLowerCase().includes(w) || w.length > 3 && w.endsWith("s") && e.title.toLowerCase().includes(w.slice(0, -1)))).sort((a, b) => a.start - b.start), coming = called.filter(e => e.end > now);
  // EARLIER-TODAY-1: what was earlier today is meant when nothing of that name is still to come.
  return coming.length ? coming : called.filter(e => e.end > dayStart(now));
}

// ── Her own calendar ────────────────────────────────────────────
const line = (text, most) => flat(String(text ?? "").replace(/[\u0000-\u001f\u007f]/g, " ")).slice(0, most);
export function makeEvent({ title, when, place = "", every = null, skip = [] }, id) {
  const said = line(title, LIMITS.title); if (!said || !(when?.start instanceof Date) || !(when.end > when.start)) return null;
  return Object.freeze({ id, title: said, place: line(place, LIMITS.place), start: when.start, end: when.end, allDay: !!when.allDay, source: "own", write: true, ...(every && (every = tidyRule(every)) ? { every, skip: Object.freeze([...new Set(skip)].filter(key => /^\d{4}-\d\d-\d\d$/.test(key)).slice(-400)) } : {}) });
}
const localDate = date => dayKey(date); // asked for late: calendar-repeats may still be loading
const fromDate = text => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(text); return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null; };
export function loadOwn(storage) {
  try {
    const data = JSON.parse(storage?.getItem(STORE_KEY) ?? "null"); if (data?.v !== 1 || !Array.isArray(data.events)) return [];
    // A whole day is kept as a date, so it stays that day after travelling.
    return data.events.slice(0, LIMITS.own).map(e => makeEvent({ title: e.title, place: e.place, when: { start: e.allDay ? fromDate(e.start) : new Date(e.start), end: e.allDay ? fromDate(e.end) : new Date(e.end), allDay: e.allDay }, every: e.every, skip: Array.isArray(e.skip) ? e.skip : [] }, String(e.id))).filter(Boolean);
  } catch { return []; }
}
export function saveOwn(events, storage) {
  try { storage.setItem(STORE_KEY, JSON.stringify({ v: 1, events: events.map(({ id, title, place, start, end, allDay, every, skip }) => ({ id, title, place, allDay, ...(every ? { every: packRule(every), skip } : {}), start: allDay ? localDate(start) : start.toISOString(), end: allDay ? localDate(end) : end.toISOString() })) })); return true; } catch { return false; }
}
/** Which calendar new events go to: "own", or a linked one as [link, calendar]. */
export function loadSettings(storage) { try { const s = JSON.parse(storage?.getItem(SETTING_KEY) ?? "{}"); return { target: Array.isArray(s.target) && s.target.length === 2 && s.target.every(p => typeof p === "string") ? s.target : "own", lead: [0, 5, 15, 30, 60].includes(s.lead) ? s.lead : 15 }; } catch { return { target: "own", lead: 15 }; } }
export function saveSettings(settings, storage) { try { storage.setItem(SETTING_KEY, JSON.stringify(settings)); return true; } catch { return false; } }

// ── Linked calendars ────────────────────────────────────────────
/** An event's time as this device's own clock shows it. */
const local = time => (time.isDate ? new Date(time.year, time.month - 1, time.day) : time.toJSDate());
/** One calendar's answer as events between two moments, repeats included. */
export function readBatch(batch, from, to) {
  const found = [];
  for (const item of batch.items) {
    let root; try { root = new ICAL.Component(ICAL.parse(item.ics)); } catch { continue; }
    // A file's own time zones, for clocks that change on other days than ours.
    for (const zone of root.getAllSubcomponents("vtimezone")) { try { const made = new ICAL.Timezone(zone); if (made.tzid && !ICAL.TimezoneService.has(made.tzid)) ICAL.TimezoneService.register(made); } catch { /* its times are read as local */ } }
    const parts = root.getAllSubcomponents("vevent"), changed = new Map();
    for (const part of parts) if (part.hasProperty("recurrence-id")) { const uid = part.getFirstPropertyValue("uid"); changed.set(uid, [...changed.get(uid) ?? [], part]); }
    for (const part of parts) {
      if (found.length >= LIMITS.shown) return found;
      try {
        const uid = part.getFirstPropertyValue("uid");
        if (part.hasProperty("recurrence-id") && parts.some(p => p !== part && !p.hasProperty("recurrence-id") && p.getFirstPropertyValue("uid") === uid)) continue;
        const event = new ICAL.Event(part, { strictExceptions: false, exceptions: changed.get(uid) ?? [] });
        const add = (e, start, end) => {
          const [a, b] = [local(start), local(end)]; const last = b > a ? b : new Date(a.getTime() + (start.isDate ? DAY : 0));
          if (!(a < to && (last > from || a >= from)) || String(e.component.getFirstPropertyValue("status")).toUpperCase() === "CANCELLED") return;
          found.push(Object.freeze({ id: `${batch.link}|${batch.calendar}|${e.uid}|${a.getTime()}`, title: line(e.summary, LIMITS.title) || "Busy", place: line(e.location, LIMITS.place), start: a, end: last, allDay: start.isDate, source: "linked", calendar: batch.name, color: batch.color, link: batch.link, at: batch.calendar, href: item.href, etag: item.etag, ics: item.ics,
            repeats: event.isRecurring(), guests: e.component.hasProperty("attendee") || e.component.hasProperty("organizer"), free: String(e.component.getFirstPropertyValue("transp")).toUpperCase() === "TRANSPARENT", write: batch.write && !!item.href && !!item.etag }));
        };
        if (!event.isRecurring()) { add(event, event.startDate, event.endDate); continue; }
        const steps = event.iterator(); let next, n = 0;
        // Old daily events are stepped through from their first day.
        while (n++ < 20_000 && (next = steps.next())) { if (local(next) >= to) break; const one = event.getOccurrenceDetails(next); add(one.item, one.startDate, one.endDate); if (found.length >= LIMITS.shown) break; }
      } catch { /* one odd event does not hide the rest */ }
    }
  }
  return found;
}
const stamp = date => date.toISOString().replace(/[-:]|\.\d{3}/g, "");
export const moment = stamp;
function setTimes(part, when) {
  for (const [name, date] of [["dtstart", when.start], ["dtend", when.end]]) {
    part.removeAllProperties(name); const time = when.allDay ? ICAL.Time.fromDateString(localDate(date)) : ICAL.Time.fromJSDate(date, !when.every);
    part.addPropertyWithValue(name, time);
  }
  part.removeAllProperties("duration");
}
const file = root => `${root.toString().replace(/\r?\n/g, "\r\n")}\r\n`;
/** The file for a new event in a linked calendar. One that repeats keeps its hour as the clock on the wall shows it, also after the clocks change. */
export function newFile(event, uid, now) {
  const root = new ICAL.Component("vcalendar"), part = new ICAL.Component("vevent");
  root.addPropertyWithValue("version", "2.0"); root.addPropertyWithValue("prodid", "-//Athena//Calendar//EN");
  part.addPropertyWithValue("uid", uid); part.addPropertyWithValue("dtstamp", ICAL.Time.fromJSDate(now, true)); part.addPropertyWithValue("summary", event.title);
  if (event.place) part.addPropertyWithValue("location", event.place);
  setTimes(part, event); if (event.every) part.addPropertyWithValue("rrule", ICAL.Recur.fromString(ruleLine(event))); root.addSubcomponent(part); return file(root);
}
/** Why a linked event cannot be changed here, or "". */
export function fixedReason(event) {
  if (event.source === "own") return "";
  if (!event.write) return "That calendar can only be read here.";
  if (event.repeats) return "It repeats. Change it in your calendar app, so the other days stay right.";
  if (event.guests) return "It has guests, and changing it would send them mail. Change it in your calendar app.";
  return "";
}
/** The same event at another time, everything else in it kept. */
export function movedFile(event, when, now, words = null) {
  const root = new ICAL.Component(ICAL.parse(event.ics)), part = root.getFirstSubcomponent("vevent"); setTimes(part, when);
  if (words && words.title !== event.title) part.updatePropertyWithValue("summary", words.title);
  if (words && words.place !== event.place) { if (words.place) part.updatePropertyWithValue("location", words.place); else part.removeAllProperties("location"); }
  part.updatePropertyWithValue("sequence", (Number(part.getFirstPropertyValue("sequence")) || 0) + 1); part.updatePropertyWithValue("dtstamp", ICAL.Time.fromJSDate(now, true)); return file(root);
}
/** Where an event goes when it is moved: a new day keeps its hour, a new hour its day. */
export function movedTo(event, when) {
  const length = event.end - event.start; if (when.dayOnly) { if (event.allDay) return { start: when.start, end: new Date(when.start.getTime() + length), allDay: true }; const start = at(when.start, event.start.getHours() * 60 + event.start.getMinutes()); return { start, end: new Date(start.getTime() + length), allDay: false }; }
  const was = event.start.getHours() * 60 + event.start.getMinutes(), said = when.start.getHours() * 60 + when.start.getMinutes(), other = (said + 720) % 1440;
  // Dinner at 7 in the evening that goes "to 8" stays in the evening. A call at 9 that goes "to 5" is not at 5 in the morning.
  const start = when.timeOnly ? at(event.start, when.near && !event.allDay && Math.abs(other - was) < Math.abs(said - was) && (other >= 420 || was < 420) ? other : said) : when.start;
  return { start, end: new Date(start.getTime() + (when.exact ? when.end - when.start : event.allDay ? HOUR : length)), allDay: false };
}

/** Notices for the system to show before something starts. */
export function eventNotices(events, { now, lead = 15, most = 20 }) {
  if (!lead) return [];
  return events.filter(e => !e.allDay && e.start - now > lead * MIN + 5000 && e.start - now < 14 * DAY).sort((a, b) => a.start - b.start).slice(0, most)
    .map(e => ({ id: noticeId(e), dueMs: e.start.getTime() - lead * MIN, text: `${e.title.slice(0, 110)} at ${clockWords(e.start)}`, event: true }));
}
function noticeId(e) { let a = 0xdeadbeef, b = 0x41c6ce57; for (const c of `${e.id}|${e.start.getTime()}`) { const n = c.codePointAt(0); a = Math.imul(a ^ n, 2654435761); b = Math.imul(b ^ n, 1597334677); } return `e${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`; }
