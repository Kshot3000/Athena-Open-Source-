/**
 * CAL-TALK-2: putting something on the calendar the way people say it: "add
 * dentist friday at 2", "I'm having dinner with Sam at 7", "block off friday
 * afternoon", "vacation january 5 to 9", "team meeting today at 3pm".
 *
 * Asked before the sentences that name the calendar, and only what is surely
 * an entry counts. Told in passing, it needs a known kind of thing and an
 * hour; a funeral or a treatment is never taken for an errand. Pure: every
 * function takes `now`.
 */
import { RegExp } from "./kept-pattern.mjs";
import { addOften, dayStart, daysLong, glue, hasDay, leftover, lengthLast, readSpan, readWhen, split } from "./calendar-source.mjs";
import { whenSaid } from "./reminder-times.mjs";
import { AWAY, EVENT, MEAL, VISIT } from "./calendar-nouns.mjs";
import { isGrocery } from "./list-aisles.mjs";
import { splitItems } from "./list-words.mjs";

const HOUR = 3_600_000, DAY = 24 * HOUR;
const flat = text => String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
const cap = text => text && text[0].toUpperCase() + text.slice(1);
const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|also|oh|btw|by the way)[, ]+)*(?:athena[,:]?\s+)?(?:(?:can|could|would|will) you\s+)?(?:please\s+)?(?:(?:i need you to|i want you to|i'd like you to|i'd like to|let's|remember(?: that)?|note(?: down)?(?: that)?|fyi)[, ]+)?/i;
const TAIL = /(?:,? (?:please|thanks|thank you|for me|ok|okay))+$/i;

// ── What is no entry ────────────────────────────────────────────
/** Other parts of the app, or things that are written into something else. */
const OTHER = /\b(?:reminders?|timers?|alarms?|lists?|notes?|slides?|pages?|sheets?|cells?|files?|folders?|columns?|rows?|tables?|charts?|graphs?|recipes?|playlists?|songs?|photos?|pictures?|paragraphs?|sentences?|sections?|contacts?|routine|email|text|message|cart|budget|poem|story|essay|flights to|tickets?)\b(?! (?:day|night|shoot|meeting|class|club|call|review|workshop|session|time))/i;
/** These are told for another reason than to be written down. */
const HARD = /\b(?:funeral|memorial|burial|wake|viewing|hospice|chemo(?:therapy)?|radiation|surgery|biopsy|dialysis|court|custody|divorce|detox|rehab|probation|parole|abortion|rehearsal of my life)\b/i;
/** Then it is a question, a feeling or a story, and hers to answer. */
const MORE = /[,;?!]|\b(?:questions?|problem|issue|idea|how|what|why|where|who|should|help|can|can't|could|need|needs|because|cause|so|but|if|when|while|until i|don't|do not|not|no|never|used to|maybe|might|wish|hope|nervous|worried|scared|excited|anxious|stressed|tired|late|early|hate|love|like|prepare|ready|wear|bring|cook|make|recipes?|menu|ideas?|think|thinking|feel|after|before|was|were|had|did|yesterday|last (?:night|week|month|year))\b/i;
const NAMES_ONLY = /\band (?![A-Z]|(?:my|his|her|the) )/;
const PRE = "(?:(?!(?:to|into|in|on|from|with|for|is|are|was|and|if|of|at|by)\\b)[\\p{L}\\d'’&.-]+ ){0,4}", MORE_NAME = "(?: (?:with|for|at|in|to|by|and|of|on) .+)?";
/** A name that ends in a kind of entry, or goes on with "with Sam": "soccer practice", "call with Mara". */
const KIND = new RegExp(`^(?:my |the |our |an? )?${PRE}${EVENT}${MORE_NAME}$`, "iu");
/** Said with nothing around it, only these may stand before the kind: "watch the game at 7" is no entry. */
const BEFORE = "(?:my|the|our|an?|new|team|staff|work|business|sales|board|client|project|company|office|department|weekly|monthly|quarterly|daily|annual|family|school|pre-?school|parents?|parent[- ]teacher|teachers?|pta|church|kids'?|phone|zoom|video|conference|job|first|second|follow-?up|soccer|football|basketball|baseball|softball|volleyball|hockey|lacrosse|tennis|golf|swim(?:ming)?|track|band|piano|guitar|violin|drum|art|math|spanish|french|english|cooking|dance|ballet|karate|gymnastics|cheer|choir|yoga|spin|driving|birthday|christmas|holiday|halloween|new year'?s|retirement|dental|doctor'?s|vet|eye|hair|[a-z]+'s|dr\\.? [a-z]+)";
const BARE = new RegExp(`^(?:${BEFORE} ){0,4}${EVENT}${MORE_NAME}$`, "i");
const PRONOUN = /^(?:it|this|that|them|these|those|that one|something|an? event|an? appointment|event|appointment|entry)?$/i;

// ── How it is said ──────────────────────────────────────────────
const NAMED = /^(?:add|create|make|set up|schedule|new|put)(?: an?| the| my)?(?: new)?(?: calendar)? (?:event|appointment|meeting|entry)\b(.*?) (?:called|named|titled) ["“]?(.{2,80}?)["”]?$/i;
const NEW = /^(?:new|another|add an?(?: new)?|create an?(?: new)?|make an?(?: new)?) (?:calendar )?(?:event|appointment|appt|entry)\b[:,-]? ?(?:for |on )?(.*)$/i;
const VERB = /^(?:add|enter|pencil in|pencil|put down|put in|jot down|mark down) (?:in )?(.+)$/i, PUT = /^(?:put|set up) (.+)$/i;
const BOOK = new RegExp(`^(?:book|make|get|set up|schedule)(?: me)?(?: in)? ((?:an? |the |my )?(?:appointment (?:with|at|for) .+|(?:[\\w'-]+ ){0,2}${VISIT}\\b(?: appointment)?.*))$`, "i");
const SCHEDULE = /^schedule (.+)$/i;
const BLOCK = /^block(?: off| out)? (.+?)(?: for (?!(?:an?|one|two|three|\d+|half an) (?:hours?|minutes?|mins?)\b)(.{2,80}))?$/i, AN_HOUR = /^((?:an?|one|two|three|four|half an|\d{1,3}) (?:hours?|minutes?|mins?))(?: of my (?:day|time))? /i;
const SAVE = /^(?:save the date|mark (?:my calendar|the date))(?: for)?[:,]? (.+?)$/i;
const TOLD = [
  // "I have lunch with Mara tomorrow", "we're having people over saturday at 6" (no kind: hers).
  [/^(?:i|we)(?:'ve| have)(?: got)? (?:an? |my |our |the |to go to (?:an? |my |the )?)?(.+)$/i],
  [/^(?:i|we)(?:'m|'re| am| are) (?:having|going to have|hosting|throwing) (?:an? |my |our )?(.+)$/i],
  [/^(?:i|we)(?:'m|'re| am| are) (?:going to|attending) (?:an? |my |our |the )?(.+)$/i],
  [/^(?:i|we)(?:'m|'re| am| are) (meeting(?: up)?(?: with)? .+)$/i, text => text.replace(/^meeting(?: up)?(?: with)? /i, "Meeting with ")],
  [/^(?:i|we)(?:'m|'re| am| are) (?:seeing|visiting|going to see) ((?:the |my |an? |dr\.? ).+)$/i],
  [/^(?:i|we)(?:'m|'re| am| are) (?:flying|taking a flight)( (?:to|home|back|out)\b.+)$/i, text => `Flight${text}`],
  [/^there(?:'s| is) (?:an? |my |our |the )?(.+)$/i],
];
/** "Mia has soccer practice at 5": whose it is stands in the name. */
const THEIRS = /^(?!(?:i|we|you|it|he|she|they|who|what|that|this|everyone|someone|nobody|one|the (?!kids|boys|girls|family|team)\w+)\b)(the \w+|my \w+|[\p{L}]{2,20}) (?:has|have)(?: got)? (?:an? |the |her |his |their )?(.+)$/iu;
const FACT = /^(my|our|the) (.+?)(?: is| are|'s)?(?: (?:set|scheduled|booked|planned|starting|starts?|leaves?|departs?|begins?|takes off))?(?: (?:for|on|at))? ?$/i;
const COMING = /^((?:the |my |our )?[\p{L}' ]{2,30}?) (?:is|are) (coming(?: over| by| to (?!the\b|a\b|an\b)[\p{L}' ]{2,30}| in)?|arriving|visiting|stopping by)$/iu, WEATHER = /\b(?:storm|rain|snow|winter|summer|spring|fall|christmas|holiday|weekend|hurricane|it|he|she|they|someone|nobody|movie|season|game|war|end)\b/i;
const OFF = /^(?:(?:i|we)(?:'m|'re| am| are|'ll be| will be)? )?(?:(?:have|take|taking|took|got|get) )?(?:the )?(?:day |days )?(?:off(?: (?:from )?work)?|off)$/i;
const TRIP = new RegExp(`^(?:(?:add|put|block(?: off)?|new) (?:my |our |an? |the )?)?(?:(?:i|we)(?:'m|'re| am| are|'ll be| will be)(?: going)? (?:on (?:an? )?|away on )?)?(?:my |our |an? |the )?(${AWAY}(?: (?:to|in) [\\p{L}' ]{2,40}| with [\\p{L}' ]{2,40})?)(?: is)?$`, "iu");
const WORK = /^i(?:'m| am)? (?:work|working|on shift)$/i;

// ── From one day to another ─────────────────────────────────────
const WEEKDAY = "(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?", MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const ONE_DAY = `(?:today|tomorrow|(?:next |this )?${WEEKDAY}|${MONTH} (?:the )?\\d{1,2}(?:st|nd|rd|th)?|(?:the )?\\d{1,2}(?:st|nd|rd|th)(?: of ${MONTH})?|\\d{1,2}/\\d{1,2})`;
const DAYS = new RegExp(`(?:\\b(?:from|between|on)\\s+)?\\b(${ONE_DAY})\\s*(?:to|until|till|through|thru|and|-|–)\\s*(${ONE_DAY}|\\d{1,2})(?![\\d:/]|\\s*(?:[ap]\\.?m|o'clock))\\b`, "i");
/** "January 5 to 9", "from friday to monday": { start, end, allDay, rest }, the end being the day after. */
export function readDays(text, now) {
  const m = DAYS.exec(flat(text)); if (!m) return null;
  const start = hasDay(/^\d+(?:st|nd|rd|th)/i.test(m[1]) ? `on the ${m[1]}` : m[1], now); if (!start) return null;
  const bare = /^(?:the )?(\d{1,2})(?:st|nd|rd|th)?$/i.exec(m[2]);
  let last = bare ? new Date(start.getFullYear(), start.getMonth(), Number(bare[1])) : hasDay(m[2], now); if (!last) return null;
  if (bare && last < start) last = new Date(start.getFullYear(), start.getMonth() + 1, Number(bare[1]));
  if (last < start) last = new RegExp(`^(?:next |this )?${WEEKDAY}$`, "i").test(m[2]) ? dayStart(last, 7) : new Date(last.getFullYear() + 1, last.getMonth(), last.getDate());
  if (last <= start || last - start > 200 * DAY) return null;
  return { start, end: dayStart(last, 1), allDay: true, rest: flat(`${m.input.slice(0, m.index)} ${m.input.slice(m.index + m[0].length)}`) };
}

const HOURS = { breakfast: 8, brunch: 11, lunch: 12, dinner: 19, supper: 19 };
/** A meal without an hour gets its usual one, and she says so. Null when it is no meal. */
export function mealTime(title, when) {
  const m = (when?.allDay || when?.guessed) && when.end - when.start < DAY + 2 * HOUR ? new RegExp(`^(?:[\\p{L}'’]+ ){0,2}(${MEAL})(?= (?:with|at|for|and)\\b|$)`, "iu").exec(title) : null; if (!m) return null;
  const start = new Date(when.start.getFullYear(), when.start.getMonth(), when.start.getDate(), HOURS[m[1].toLowerCase()]); return { start, end: new Date(+start + HOUR), allDay: false };
}

const NAMED_DATE = new RegExp(`\\b(?:mon|tues|wednes|thurs|fri|satur|sun)day,? (?=(?:the )?(?:${MONTH} \\d|\\d{1,2}(?:st|nd|rd|th)\\b))`, "i");
const TWO_HOURS = /\b((?:mon|tues|wednes|thurs|fri|satur|sun)day|tomorrow|today|tonight) (\d{1,2}(?::\d\d)?) ?(?:to|-|until) ?(\d{1,2}(?::\d\d)?)(?=$| (?:with|at|in|for) )/i;
/** A named thing and its time as a request, or null. `need`: "hour" when only a day is not enough. */
function made(text, now, { need = "day", kind = KIND, extra = {} } = {}) {
  if (OTHER.test(text)) return null;
  const often = addOften(text, now);
  if (often) { const known = kind.test(often.title); return often.when && often.title && known && (need !== "hour" || !often.when.allDay || / day$/i.test(often.title)) ? { ...often, ...extra } : null; }
  const words = text.replace(/\b((?:mon|tues|wednes|thurs|fri|satur|sun)day|tomorrow|today|tonight) (\d{1,2})(?=\s*$)/i, "$1 at $2"), when = readWhen(words, now); if (!when) return null;
  const { title, place } = split(when.rest.replace(/ to (?:catch|attend|get to|make|go to)$/i, "")); if (!title || PRONOUN.test(title)) return null;
  const known = kind.test(title), hour = !when.allDay && !when.guessed, meal = mealTime(title, when), took = !!meal || !!when.guessed;
  // Food and the like belong on the shopping list.
  if (!known && splitItems(title, true).every(isGrocery)) return null;
  if (!known && !(need === "any" && hour && hasDay(words, now) && title.split(" ").length <= 8) || need === "hour" && !hour && !(meal && / with /i.test(title))) return null;
  const every = when.allDay && /\b(?:birthday|bday|b-day|anniversary)$/i.test(title) ? { unit: "year" } : null;
  return { do: "add", title, place, when: meal ?? { start: when.start, end: when.end, allDay: when.allDay }, ...(took ? { took } : {}), ...(every ? { every } : {}), ...extra };
}
const ON_IT = /\s+(?:to|on|in|into|down on|down in)\s+(?:my |the |our )?(?:calendar|schedule|agenda|diary)\b/i;
/** A stretch kept free of other things. */
function blocked(m, now) {
  const long = AN_HOUR.exec(m[1]), said = long ? `${m[1].slice(long[0].length)} for ${long[1]}` : m[1], days = readDays(said, now), title = m[2] ? split(m[2]).title : "Busy";
  if (days && !days.rest) return { do: "add", title, place: "", when: { start: days.start, end: days.end, allDay: true } };
  const when = readWhen(said, now); if (!when || leftover(said, now)) { const span = readSpan(said, now); return span && !leftover(said, now) && !span.point ? { do: "add", title, place: "", when: { start: span.from, end: span.to, allDay: true } } : null; }
  // A morning kept free begins at 8, not at 6.
  if (when.guessed && !long) { const span = readSpan(said, now); if (span.from.getHours() === 6) span.from.setHours(8); return { do: "add", title, place: "", when: { start: span.from, end: span.to, allDay: false } }; }
  return { do: "add", title, place: "", when: { start: when.start, end: when.end, allDay: when.allDay } };
}

/**
 * Something for the calendar, or null for everything else:
 * `{ do: "add", title, place, when, every?, took?, told?, book? }`. `took`: the
 * hour is hers, `told`: said in passing, `book`: it sounds as if she should
 * arrange it with someone.
 */
export function parseEntryAsk(content, now = new Date()) {
  // With the calendar named, the old sentences know best. They only lack the hour of a meal.
  const plain = flat(content).replace(ON_IT, "");
  if (plain === flat(content)) return entry(content, now);
  const got = entry(plain, now); return got?.took || got?.when?.allDay && got.when.end - got.when.start > 1.5 * DAY || got && /^(?:block|save the date)\b/i.test(plain.replace(LEAD, ""))
    // "Party saturday from 7 to midnight on my calendar", with no verb at all.
    || got?.title && got.when && !got.when.allDay && /^(?!(?:add|put|schedule|is|are|what|who|when|do|does|did|can|could|how|show|move|change|cancel|delete|remove|find|open|i|we|write|enter|set|make)\b)\S.{4,80} (?:on|in|to) (?:my|our|the) calendar$/i.test(flat(content).replace(/[.!\s]+$/, "")) ? got : null;
}
function entry(content, now) {
  const ask = lengthLast(daysLong(glue(whenSaid(flat(content), now)), now)).replace(LEAD, "").replace(/[.!\s]+$/, "").replace(TAIL, "")
    // "Friday, january 8" is one day.
    .replace(NAMED_DATE, "")
    // "Open house thursday 6 to 8", and "is coming thursday" is not "this coming Thursday".
    .replace(TWO_HOURS, "$1 from $2 to $3").replace(/\b(is|are) coming (?=(?:mon|tues|wednes|thurs|fri|satur|sun)day)/i, "$1 coming on ");
  if (!ask || ask.length > 140 || /\?/.test(ask)) return null;
  let m;
  if ((m = NAMED.exec(ask))) { const when = readWhen(m[1], now); return { do: "add", title: split(m[2]).title, place: "", when: when && !leftover(m[1], now) ? { start: when.start, end: when.end, allDay: when.allDay } : null }; }
  if ((m = BLOCK.exec(ask))) return blocked(m, now);
  if ((m = SAVE.exec(ask))) { const when = readWhen(m[1], now), title = when && split(when.rest.replace(/^(?:for|of|is)\s+/i, "")).title; return when ? { do: "add", title: title || "Save the date", place: "", when: { start: when.start, end: when.end, allDay: when.allDay } } : null; }
  if (HARD.test(ask) && !/^(?:add|put|schedule|new|enter|pencil|book)\b/i.test(ask)) return null;
  // Whole days: a trip, a holiday, a day off.
  { const days = readDays(ask, now) ?? (() => { const span = /\b(?:next|this) (?:week|weekend)$/i.exec(ask), when = span ? null : readWhen(ask, now), over = span && readSpan(span[0], now); return over ? { start: over.from, end: over.to, allDay: true, rest: flat(ask.slice(0, span.index)) } : when?.allDay ? when : null; })();
    if (days && !MORE.test(ask)) {
      const rest = days.rest.replace(/ (?:on|from|for|is|are|will be)$/i, ""), several = days.end - days.start > DAY + 2 * HOUR;
      if (OFF.test(rest)) return { do: "add", title: "Off work", place: "", when: { start: days.start, end: days.end, allDay: true }, told: true };
      const trip = TRIP.exec(rest), here = several && COMING.exec(rest.replace(/ here$/i, ""));
      if (here && !WEATHER.test(here[1])) return { do: "add", title: cap(`${here[1].replace(/^(?:the|my|our) /i, "")} ${here[2]}`), place: "", when: { start: days.start, end: days.end, allDay: true }, told: true };
      if (trip && (several || /^(?:add|put|new|block)/i.test(rest))) return { do: "add", title: cap(flat(trip[1])), place: "", when: { start: days.start, end: days.end, allDay: true }, ...(/^(?:i|we|my|our)\b/i.test(rest) ? { told: true } : {}) };
    } }
  if ((m = BOOK.exec(ask))) { const got = made(m[1], now, { extra: { book: true } }); if (got) return got; }
  if (/^(?:an? )?new /i.test(ask) && !NEW.test(ask)) return made(ask.replace(/^(?:an? )?new /i, ""), now, { need: "hour", kind: BARE });
  if ((m = NEW.exec(ask))) { const said = m[1].trim(); if (!said) return { do: "add", title: "", when: null, place: "" }; const got = made(/^with\b/i.test(said) ? `appointment ${said}` : said, now, { need: "any" }); if (got) return got; }
  // An appointment is something the old sentences know well; here only what they miss.
  if ((m = SCHEDULE.exec(ask))) { const got = made(m[1], now); return got?.took ? got : null; }
  if ((m = VERB.exec(ask))) return made(m[1].replace(/^(?:an?|my|the) (?!.*(?:appointment|meeting)\b)/i, ""), now, { need: "any" });
  if ((m = PUT.exec(ask))) return made(m[1], now);
  if (MORE.test(ask) || NAMES_ONLY.test(ask)) return null;
  if ((m = THEIRS.exec(ask))) { const got = made(m[2], now, { need: "hour" }); return got && !got.took ? { ...got, title: `${cap(m[1].replace(/^(?:the|my) /i, ""))}: ${got.title[0].toLowerCase()}${got.title.slice(1)}`, told: true } : null; }
  for (const [pattern, turn] of TOLD) if ((m = pattern.exec(ask))) return made(turn ? turn(m[1]) : m[1], now, { need: "hour", extra: { told: true } });
  const when = readWhen(ask, now); if (!when) return null;
  const hour = !when.allDay && !when.guessed;
  if (hour && WORK.test(when.rest) && when.end - when.start > HOUR) return { do: "add", title: "Work", place: "", when: { start: when.start, end: when.end, allDay: false }, told: true };
  if (hour && (m = COMING.exec(when.rest)) && !WEATHER.test(m[1])) return { do: "add", title: cap(`${m[1].replace(/^(?:the|my|our) /i, "")} ${m[2]}`), place: "", when: { start: when.start, end: when.end, allDay: false }, told: true };
  if (/^(?:my|our|the) /i.test(ask)) { const fact = FACT.exec(when.rest); return hour && fact && hasDay(ask, now) && / (?:is|are|starts?|leaves?|departs?|begins?|takes off|set|scheduled|booked)\b|'s\b/i.test(ask) && KIND.test(fact[2]) ? { do: "add", ...split(fact[2]), when: { start: when.start, end: when.end, allDay: false }, told: true } : null; }
  // Nothing but its name, day and hour.
  return hasDay(ask, now) || /\bevery\b/i.test(ask) || / (?:with|at) (?:[A-Z]|my )/.test(when.rest) ? made(ask, now, { need: "hour", kind: BARE }) : null;
}

const DROPPED = /^(?:never ?mind|nvm|cancel(?: that| it)?|forget (?:it|that)|no|nothing|stop)$/i;
/**
 * The answer to "When is it?" or "What should I put on your calendar?".
 * `open` is `{ title, place, when }` with what is still missing left out.
 * Null when the words are about something else.
 */
export function completeEntry(open, content, now = new Date()) {
  const said = flat(content).replace(LEAD, "").replace(/[.!\s]+$/, "").replace(TAIL, "").replace(/^(?:it(?:'s| is)|that(?:'s| is)|make it) /i, ""); if (!open || !said || said.length > 80 || /\?/.test(said)) return null;
  if (DROPPED.test(said)) return { do: "none" };
  if (open.title) {
    const days = readDays(said, now), words = said.replace(/^(\d{1,2})(?::([0-5]\d))?$/, (all, h, m) => `at ${h}${m ? `:${m}` : ""}`).replace(/\b(today|tomorrow|tonight|(?:mon|tues|wednes|thurs|fri|satur|sun)day) (\d{1,2})$/i, "$1 at $2"), when = days && !days.rest ? days : readWhen(words, now);
    if (!when || when !== days && leftover(words, now)) return null;
    const plain = { start: when.start, end: when.end, allDay: when.allDay }, meal = mealTime(open.title, plain); return { do: "add", title: open.title, place: open.place ?? "", when: meal ?? plain, ...(meal ? { took: true } : {}) };
  }
  if (PRONOUN.test(said) || NEW.test(said) || MORE.test(said) || OTHER.test(said) || said.split(" ").length > 8 || readWhen(said, now)) return null;
  const { title, place } = split(said); return title ? { do: "add", title, place, when: open.when ?? null } : null;
}
/** "Add it to my calendar": the entry that was said just before, or null. */
export const entryBefore = (text, now = new Date()) => { const got = parseEntryAsk(text, now) ?? parseEntryAsk(`add ${flat(text).replace(/^(?:i|we)(?:'ve| have)(?: got)? /i, "")}`, now); return got?.do === "add" && got.when && got.title ? got : null; };
export const isPronoun = title => PRONOUN.test(title);
/** A whole day that surely has an hour: then she says how to give it one. */
export const lacksHour = ({ title, when, every }) => !!when?.allDay && !every && when.end - when.start < DAY + 2 * HOUR && KIND.test(title) && !/\b(?:day|birthday|anniversary|holiday)$/i.test(title);
/** Something that was agreed with someone: a visit, a flight, a booking. */
export const madeWith = title => new RegExp(`\\b(?:${VISIT}|appointment|flight|train|ferry|reservation|booking|photo shoot|inspection)\\b`, "i").test(title);
