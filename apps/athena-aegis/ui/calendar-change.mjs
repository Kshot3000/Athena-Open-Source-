/**
 * CAL-TALK-3: changing what is on the calendar the way people say it: "push
 * the dentist back an hour", "the meeting was cancelled", "make it 30
 * minutes", "clear my friday", "rename it to Dr. Lee".
 *
 * A name counts only when something on the calendar is called that, so "move
 * the file to friday" stays what it is. `just` is what her last answer was
 * about, which is what "it" means. Pure: every function takes `now`.
 */
import { RegExp } from "./kept-pattern.mjs";
import { dayName, glue, hasDay, leftover, readWhen, sameDay, split, timeWords, within } from "./calendar-source.mjs";
import { whenSaid } from "./reminder-times.mjs";
import { about, named, onlyHour, spanIn } from "./calendar-talk.mjs";

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const flat = text => String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
export const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|also|oh|btw|by the way|actually|sorry|wait|no|well|then|oops)[, ]+)*(?:athena[,:]?\s+)?(?:(?:can|could|would|will) you\s+)?(?:please\s+)?(?:(?:i need (?:you )?to|i want (?:you )?to|i have to|i'd like (?:you )?to|let's|just|it (?:looks|seems) like|turns out|i (?:just )?(?:heard|found out)(?: that)?)[, ]+)?/i;
export const TAIL = /(?:,? (?:please|thanks|thank you|for me|ok|okay|then))+$/i;
const NOT = /\b(?:reminders?|timers?|alarms?|lists?|chats?|files?|folders?|windows?|tabs?|notes?|music|songs?|volume|voice|language|theme|routine|order|subscription|subject)\b/i, NOT_NAME = /^(?:quits|off|(?:a|the) (?:day|night|draw|shot)|even|me|you|us|them|him|her)$/i;
const IT = /^(?:it|that|this|that one|this one)$/i, NAME = "(?:my |the |our |that |this )?(.{2,60}?)";

// ── Amounts ─────────────────────────────────────────────────────
const NUMBER = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, "a couple of": 2, "a couple": 2, "a few": 3 };
const AMOUNT = "((?:half an hour|a half[- ]hour|half hour|an hour and a half|(?:an?|one|two|three|four|five|six|a couple(?: of)?|a few|\\d{1,3}(?:\\.5)?) (?:and a half )?(?:minutes?|mins?|hours?|hrs?|days?|weeks?)(?: and a half)?))";
/** "An hour and a half" as { ms } or, for days and weeks, { days }. */
export function amountIn(text) {
  const said = flat(text).toLowerCase(); if (/^(?:half an hour|(?:a )?half[- ]hour)$/.test(said)) return { ms: 30 * MIN };
  const m = /^(.+?) (and a half )?(min|hour|hr|day|week)\w*( and a half)?$/.exec(said); if (!m) return null;
  const n = (NUMBER[m[1]] ?? Number(m[1])) + (m[2] || m[4] ? .5 : 0); if (!(n > 0)) return null;
  return m[3] === "min" ? { ms: n * MIN } : /^h/.test(m[3]) ? { ms: n * HOUR } : { days: Math.round(n * (m[3] === "week" ? 7 : 1)) };
}

// ── How it is said ──────────────────────────────────────────────
const LATER = "push|delay|postpone|put|bump", EITHER = "move|shift|bring|reschedule|make|change";
const SHIFT = new RegExp(`^(${LATER}|${EITHER}) ${NAME}(?: (back|up|forward|forwards|out|ahead|down))?(?: by)? ${AMOUNT}(?: (later|earlier|back|forward|forwards|up|sooner|ahead|out))?$`, "i");
const MOVE = new RegExp(`^(?:move|push|bump|reschedule|change|shift|bring|switch|postpone|delay|put) ${NAME}(?: (?:back|up|forward|out|ahead|over))? (?:to|until|till|for|at|on)(?: be)? (.+)$`, "i");
const RESCHEDULE = new RegExp(`^(?:reschedule|postpone|push back|move|change the (?:time|day|date) (?:of|for)) ${NAME}(?: back)?$`, "i");
const MOVED = new RegExp(`^${NAME} (?:(?:has|have|had|'s)? ?(?:been |just )?(?:got |gotten |was |is |are |were )?(?:just |being |been )?(?:moved|pushed|bumped|rescheduled|changed|postponed|delayed|switched)(?: (?:back|up|forward|over))? (?:to|until|till|for)|(?:is|are) now(?: (?:at|on))?) (.+?)(?: instead| now)?$`, "i");
const IS_AT = new RegExp(`^${NAME} (?:is|are|'s) (?:actually |really )?((?:at|on|this|next|today|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:from )?\\d).*?)( instead| now)?$`, "i");
/** CAL-HOUR-1: "my flight is delayed by 2 hours", "the call got pushed back 30 minutes", "the meeting is running an hour late". */
const MOVED_BY = [
  new RegExp(`^${NAME} (?:(?:has|have|had|'s) )?(?:been |just )?(?:got |gotten |was |is |are |were |'s )?(?:just |being |been )?(moved|pushed|bumped|postponed|delayed)(?: (back|up|forward|out|ahead))?(?: by)? ${AMOUNT}(?: (later|earlier|back|up))?$`, "i"),
  new RegExp(`^${NAME} (?:is|are|'s|starts?|will be|will start) (?:running )?${AMOUNT} (?:late|later|behind)$`, "i"),
];
/** "The dentist moved my appointment to thursday": who did it, then the same as an order. */
const THEY = /^(?:they|he|she|we|i|someone|somebody|(?:my |the |our )?([\p{L}'. ]{2,30}?))(?: (?:just|have|has|had|'ve|'s))* (moved|pushed|bumped|rescheduled|changed|postponed|delayed|shifted|switched) ((?:my|our|the|it|that)\b.+)$/iu;
const CANT = /^(?:(?:hey|hi|ok|okay|so|oh|sorry|shoot|ugh|athena|well|actually|looks like|it looks like)[, ]+)*(?:(?:i|we)(?:(?:'m| am|'re| are) (?:not able to|unable to|not going to)| (?:can't|cannot|can not|won't|will not))(?: be able to)?|i don't think (?:i|we)(?:'ll| will|'m| are| am| can)(?: (?:be able to|going to))?) (?:make(?: it to)?|attend|get to|go to|do|come to) ((?:my|our|the|tomorrow's|today's) .{2,60}|.{3,40}|it)$/i;
const ORDER_OF = { moved: "move", pushed: "push", bumped: "bump", rescheduled: "reschedule", changed: "change", postponed: "postpone", delayed: "delay", shifted: "shift", switched: "switch" };
const ADD_TIME = new RegExp(`^(?:add|give) (?:another |an extra )?${AMOUNT}(?: more| extra)? (?:to|onto) ${NAME}$`, "i");
const LONG = [
  new RegExp(`^(?:make|extend|lengthen|shorten|cut) ${NAME}(?: by| to)? ${AMOUNT}(?: (long|longer|shorter|short|less|more))?$`, "i"),
  new RegExp(`^(?:it|that|${NAME})(?:'s|(?: (?:takes|lasts|will take|is|goes for|will last|should be|runs))) (?:only |about )?${AMOUNT}(?: (?:long))?$`, "i"),
];
const ENDS = new RegExp(`^(?:(?:make|have) )?${NAME} (?:ends?|goes|go|lasts?|runs?|finish(?:es)?|will end|will go|is over|is done)(?: (?:until|till|at|by))+ (.+)$`, "i");
const RENAME = [new RegExp(`^(?:rename|retitle) ${NAME} (?:to|as) ["“]?(.{2,80}?)["”]?$`, "i"), new RegExp(`^(?:call|name|title) (it|that|this) ["“]?(.{2,80}?)["”]?$`, "i"), new RegExp(`^change (?:the |its )(?:name|title)(?: of ${NAME})? to ["“]?(.{2,80}?)["”]?$`, "i")];
const PLACE = [new RegExp(`^(?:it's|it is|that's|it'll be) (?:at|in) ((?:the )?(?:[A-Z]|\\d+ [A-Z]|\\d{1,5} (?=.*\\b(?:street|st|avenue|ave|road|rd|lane|ln|drive|dr|boulevard|blvd|way|court|ct|place|plaza|highway)\\b)).{1,})$`), new RegExp(`^(?:the |its )?(?:place|location|address)(?: (?:of|for) ${NAME})? is (.{2,})$`, "i"), new RegExp(`^(?:set|change|add) (?:the |its )?(?:place|location|address)(?: (?:of|for) ${NAME})?(?: to|:)? (.{2,})$`, "i")];
/** "Make it at Olive Garden", and "at my mom's" right after she said that no place is noted. */
const HERE = /^(?:make (?:it|that)|put (?:it|that) (?:down )?(?:as )?|(?:it|that) (?:should|will) be|we're (?:meeting|eating)|we are (?:meeting|eating)|have it) (?:over )?(?:at|in) ((?:(?:the|my|our) )?[\p{L}\d][\p{L}\d'’&., -]{1,58})$/iu, ONLY_AT = /^(?:(?:[Ii]t's|[Ii]t is|[Tt]hat's|[Tt]hat is) )?(?:[Aa]t|[Ii]n) ((?:(?:the|my|our) )?\p{Lu}[\p{L}\d'’&., -]{1,58}|(?:my|our) [\p{L}'’ ]{2,40}(?:place|house|home|office|'s))$/u;
const AT_PLACE = new RegExp(`^(?:[Mm]y |[Tt]he |[Oo]ur )(.{2,60}?)(?:'s| is| will be| is going to be)(?: now)? (?:at ((?:the )?(?:\\d+ )?\\p{Lu}.+)|in ((?:the )?(?:conference |meeting )?[Rr]oom \\S.*))$`, "u");
/** "Invite Tom too", "Tom is coming as well": the name goes into the title. Capital letters only, so "add milk" stays a list's. */
const NO_PLACE = [/^(?:the )?(?:morning|afternoon|evening|night|meantime|end|start|beginning|top|bottom|moment|same|usual)\b/i, /^(?:spanish|french|german|italian|portuguese|english|general|fact|case|bold|red|blue|green)\b/i, /\b(?:hours?|minutes?|days?|weeks?|months?|o'clock)$/i];
/** "Starbucks on 5th" and "Main and 3rd" are streets, "on the 5th" is a day. */
const offStreet = place => place.replace(/ (?:on|at|and|&|near|off) (?:(?:east|west|north|south|[ewns]\.?) )?\d{1,3}(?:st|nd|rd|th)(?: (?:street|st\.?|avenue|ave\.?|road|rd\.?))?$/i, "");
const COMPANY = [/^(?:invite|bring|include|add) ((?:my )?\p{Lu}[\p{L}'-]+(?:(?:,| and| &) \p{Lu}[\p{L}'-]+){0,3})(?: along)?(?: too| as well| to (?:it|that))?$/u, /^((?:my )?\p{Lu}[\p{L}'-]+(?: and \p{Lu}[\p{L}'-]+)?) (?:is|are|'s) (?:coming|joining(?: us| me)?|going)(?: along)?(?: too| as well| with (?:us|me))?$/u];
const DROP = new RegExp(`^(?:cancel|delete|remove|scrap|drop|take off|call off|skip|erase|get rid of|take|cross off) (all (?:of )?)?${NAME}(?: (?:off|from)(?: (?:my |the )?(?:calendar|schedule))?)?$`, "i");
const GONE = [
  new RegExp(`^${NAME} (?:(?:has|have|had) been |'s been |was |were |is |are |got |just got |'s )?(?:just |been |now )?(?:cancell?ed|called off|off(?: now| the table)?|not happening(?: anymore| any more)?)$`, "i"),
  new RegExp(`^${NAME} (?:isn't|is not|aren't|won't be|'s not) happening(?: anymore| any more| after all)?$`, "i"),
  new RegExp(`^(?:i'm|i am|we're|we are) not (?:going to|doing|having|making)(?: go to)? ${NAME}(?: anymore| any more| after all)?$`, "i"),
  new RegExp(`^(?:they|he|she|i|we|the (?:office|school|doctor|dentist)|somebody|someone|[a-z]+) (?:just |have |had |has )?(?:cancell?ed|called off) (?:on )?${NAME}$`, "i"),
];
const CLEAR = /^(?:cancel|clear|delete|remove|empty|free up|wipe|take off|get rid of) (?:(?:everything|all(?: of)?(?: (?:my|the))? ?(appointments?|meetings?|events?|plans|things?|calls?)?|it all|my (?:whole |entire )?(?:calendar|schedule|agenda|plans|appointments|meetings|events))(?: (?:on|for|from|i have|that i have))*(?: (.+))?|(?:my |the )?(?:whole |entire |rest of (?:my |the )?)?(.+))$/i;
const AGAIN = /^(?:when|what time|what day)(?: is| was|'s) (?:it|that)(?: again)?$/i, WHERE = /^where(?: is| was|'s) (?:it|that)(?: again)?$/i, HOW_LONG = /^how long (?:is|does|will) (?:it|that)(?: (?:take|last|be))?$/i;

const CLOCK = "(\\d{1,2}(?::[0-5]\\d)?(?: ?[ap]\\.?m\\b\\.?| o'?clock)?|noon|midnight)", ON = "(?= (?:to|back|up|forward|by|an?|got|was|is|has|until|half|\\d+ (?:min|h))\\b)";
const HOUR_LAST = new RegExp(`^((?:move|push|bump|shift|reschedule|change|switch|postpone|delay|make|bring) )?(my |the |our )?(.{2,40}?) at ${CLOCK}${ON}`, "i"), HOUR_ONLY = new RegExp(`^((?:move|push|bump|shift|reschedule|switch|postpone|delay|cancel|skip) )?(my |the |our )(\\d{1,2})(?:${ON}|$)`, "i");
/** "Push the meeting at 3 back" as "push the 3 o'clock meeting back", so that one rule reads both. `bare`: "the 3" is one only when something is there. */
function hourFirst(ask) {
  const sign = hour => (/^\d{1,2}$/.test(hour) ? `${hour} o'clock` : hour);
  if (HOUR_ONLY.test(ask)) return { ask: ask.replace(HOUR_ONLY, (all, verb = "", my, hour) => `${verb ?? ""}${my}${sign(hour)}`), bare: true };
  return { ask: ask.replace(HOUR_LAST, (all, verb, my, name, hour) => (/\b(?:is|are|was|got|to|'s)$/i.test(name) || /'s$/.test(name) ? all : `${verb ?? ""}${my ?? ""}${sign(hour)} ${name}`)), bare: false };
}

/** The time something goes to: "4", "friday 4", "monday at 9". Null when other words are left. */
function goesTo(text, now) {
  const said = flat(text).replace(/^(\d{1,2})(?::([0-5]\d))?$/, (all, h, m) => `at ${h}${m ? `:${m}` : ""}`).replace(/\b(today|tomorrow|tonight|(?:mon|tues|wednes|thurs|fri|satur|sun)day) (\d{1,2})$/i, "$1 at $2").replace(/^(\d{1,2}(?::[0-5]\d)?) (?=(?:on |next |this )?(?:today|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day)$)/i, "at $1 ");
  const when = readWhen(said, now); if (!when || leftover(said, now)) return null;
  return { start: when.start, end: when.end, allDay: when.allDay, exact: !!when.exact, dayOnly: when.allDay, timeOnly: !hasDay(said, now), near: !!when.near };
}
/** The same entry, later or earlier, longer or shorter. */
export function changedTime(event, change) {
  const { shift, length, more, until, firstDay, lastDay } = change; if (lastDay) { const end = new Date(lastDay.getFullYear(), lastDay.getMonth(), lastDay.getDate() + 1); const start = firstDay ?? event.start; return event.allDay && end > start ? { start, end, allDay: true } : null; }
  const days = shift?.days ?? 0, move = date => (days ? new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, date.getHours(), date.getMinutes()) : new Date(+date + (shift?.ms ?? 0)));
  if (shift) return event.allDay && !days ? null : { start: move(event.start), end: move(event.end), allDay: event.allDay };
  if (event.allDay && (more || until)) return null;
  if (until !== undefined) { const end = new Date(event.start.getFullYear(), event.start.getMonth(), event.start.getDate(), 0, until), late = end <= event.start ? new Date(+end + (until < 720 ? 12 * HOUR : DAY)) : end; return late > event.start && late - event.start <= DAY ? { start: event.start, end: late, allDay: false } : null; }
  const end = new Date(more ? +event.end + more : +event.start + length); return end - event.start >= 5 * MIN ? { start: event.start, end, allDay: false } : null;
}

/**
 * A change to what is on the calendar, or null for everything else.
 * `{ do: "drop" | "move" | "name" | "ask", ...who, ... }`, where `who` is `event`
 * (what "it" is) or `what`, `day` and `span` for `about()` to find.
 * @param {object[]} events what the calendar holds
 * @param {object|null} just what her last answer was about
 */
export function parseChangeAsk(content, now = new Date(), events = [], just = null) {
  // "Put dentist on friday at 10 on the calendar" is a new one, also when another dentist is on it.
  if (/^(?:please )?(?:put|add) (?!the |my |our |that |it )\S.* (?:on|in|to) (?:the|my|our) calendar(?: please)?[.! ]*$/i.test(content)) return null;
  // CAL-CANT-1: "I can't make my 3pm" asks for another time, or for it to go.
  const cant = CANT.exec(flat(content).replace(/[?.!\s]+$/, ""));
  if (cant) { const moved = parseChangeAsk(`reschedule ${cant[1]}`, now, events, just); return moved?.do === "ask" ? { ...moved, cant: true } : null; }
  const whole = glue((/\bat \d{1,2} to \d/i.test(content) ? flat(content) : whenSaid(flat(content), now)).replace(/\b(to|at|until|till|from) (\d{1,2})[ -]?o'?clock\b/gi, "$1 $2")), { ask, bare } = hourFirst(whole.replace(LEAD, "").replace(/[?.!\s]+$/, "").replace(TAIL, "")); if (!ask || ask.length > 120 || /[;?]/.test(ask) || NOT.test(ask)) return null;
  let m;
  // Told who moved it: "the dentist" is the appointment when that is on the calendar.
  if ((m = THEY.exec(ask))) {
    const [, by, verb, rest] = m, order = `${ORDER_OF[verb.toLowerCase()]} `, thing = /^(?:(?:my|our|the) )?(?:appointment|meeting|call|booking|it|that)\b/i, named = by && thing.test(rest) ? parseChangeAsk(order + rest.replace(thing, `the ${by}`), now, events, null) : null;
    return named?.do === "move" ? named : parseChangeAsk(order + rest, now, events, just);
  }
  /** Who is meant: null when the calendar holds nothing of that name. */
  const who = (name, { needs = true } = {}) => {
    const said = flat(name).replace(/\b(today|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day)'s /i, "$1 ");
    if (IT.test(said)) return just ? { event: just } : null;
    const { what, day, span, at } = named(said, now);
    // "My 3pm": the hour says which one, so a meeting at another hour is never taken for it.
    if (at) {
      if (IT.test(what)) return null;
      const only = onlyHour(what), hits = about(events, what, now, day, null, at).filter(e => only || isCalled(e.title, what)), mine = (only || /^calls?$/i.test(what)) && !bare && (/\b(?:my|our)\b/i.test(ask) || !!what || /^(?:cancel|reschedule|postpone)\b/i.test(ask));
      return hits.length || mine ? { what, day, at, found: hits } : null;
    }
    if (!what || IT.test(what) || /^(?:everything|all|anything|me|you|us|them|him|her)$/i.test(what)) return null;
    const plain = /^(?:appointment|meeting|event|booking|call)s?$/i.test(what), found = about(events, what, now, day, span).filter(e => plain || isCalled(e.title, what));
    return found.length || plain && !needs ? { what, day, ...(span ? { span } : {}), found } : null;
  }, put = (one, rest) => { const { found, ...said } = one; return { ...rest, ...said }; };

  if (just && AGAIN.test(ask)) return { do: "again", tell: "when", event: just };
  if (just && WHERE.test(ask)) return { do: "again", tell: "where", event: just };
  if (just && HOW_LONG.test(ask)) return { do: "again", tell: "long", event: just };
  for (const each of RENAME) if ((m = each.exec(ask))) { const one = m.length > 2 && m[1] === undefined ? just && { event: just } : who(m.length > 2 ? m[1] : "it"), title = split(m.at(-1)).title; if (one && title && !NOT_NAME.test(m.at(-1))) return put(one, { do: "name", title }); }
  for (const [i, each] of PLACE.entries()) if ((m = each.exec(ask))) { const one = i && m[1] ? who(m[1]) : just && { event: just }; if (one && !readWhen(offStreet(m.at(-1)), now)) return put(one, { do: "name", place: m.at(-1).replace(/[.!,;]+$/, "") }); }
  if (just && (m = HERE.exec(ask) ?? ONLY_AT.exec(ask)) && NO_PLACE.every(each => !each.test(m[1])) && !readWhen(`at ${offStreet(m[1])}`, now) && !readWhen(offStreet(m[1]), now)) return { do: "name", event: just, place: m[1].replace(/[.!,;]+$/, "") };
  if (just && !just.allDay) for (const each of COMPANY) if ((m = each.exec(ask)) && !readWhen(m[1], now)) return { do: "name", event: just, title: `${just.title}${/ with /i.test(just.title) ? " and" : " with"} ${m[1]}`, invited: m[1] };
  // "Make it 30 minutes" is how long it takes, "make it 30 minutes later" when it is.
  if ((m = LONG[0].exec(ask)) && !(/^make/i.test(ask) && /\bdays?|\bweeks?/i.test(m[2]))) {
    const one = who(m[1]), much = amountIn(m[2]), by = /^(?:extend|lengthen)/i.test(ask) && !/ to /i.test(ask) || /^(?:longer|more)$/i.test(m[3] ?? "") ? 1 : /^(?:shorten|cut)/i.test(ask) && !/ to /i.test(ask) || /^(?:shorter|less)$/i.test(m[3] ?? "") ? -1 : 0;
    if (one && much?.ms) return put(one, { do: "move", ...(by ? { more: by * much.ms } : { length: much.ms }) });
  }
  if (just && (m = LONG[1].exec(ask)) && !m[1]) { const much = amountIn(m[2]); if (much?.ms) return { do: "move", event: just, length: much.ms }; }
  if ((m = ENDS.exec(ask))) { const one = who(m[1]), when = one && goesTo(m[2], now); if ((one?.event || one?.found.length) && when?.timeOnly) { const start = (one.event ?? one.found[0]).start, at = when.start.getHours() * 60 + when.start.getMinutes(), late = at > start.getHours() * 60 + start.getMinutes() ? at : at + 720; return put(one, { do: "move", until: late % 1440 }); } }
  if ((m = ADD_TIME.exec(ask))) { const one = who(m[2]), much = amountIn(m[1]); if (one && much?.ms) return put(one, { do: "move", more: much.ms }); }
  for (const [i, each] of MOVED_BY.entries()) if ((m = each.exec(ask))) {
    const one = who(m[1]), much = amountIn(m[i ? 2 : 4]), way = i ? "" : `${m[3] ?? ""} ${m[5] ?? ""}`, early = /up|earlier|ahead/i.test(way) || /forward/i.test(way) && /^moved$/i.test(m[2]);
    if (one && much && (i || /delayed|postponed|pushed|bumped/i.test(m[2]) || way.trim())) return put(one, { do: "move", shift: { ms: (much.ms ?? 0) * (early ? -1 : 1), days: (much.days ?? 0) * (early ? -1 : 1) } });
  }
  if ((m = AT_PLACE.exec(ask))) { const one = who(m[1]), place = (m[2] ?? m[3]).replace(/[.!,;]+$/, ""); if (one && !readWhen(`at ${offStreet(place)}`, now)) return put(one, { do: "name", place }); }
  if ((m = SHIFT.exec(ask))) {
    const one = who(m[2]), much = amountIn(m[4]), word = `${m[3] ?? ""} ${m[5] ?? ""}`.toLowerCase();
    // "Back" is later, "up" and "ahead" are earlier. "Forward" is earlier when something is moved or brought, and later when it is pushed.
    const early = /earlier|sooner|\bup\b|ahead/.test(word) || /forward/.test(word) && !new RegExp(`^(?:${LATER})$`, "i").test(m[1]), late = /later|back|out|down/.test(word) || new RegExp(`^(?:${LATER})$`, "i").test(m[1]);
    if (one && much && (early || late) && !(/^make|^change/i.test(m[1]) && !m[5])) return put(one, { do: "move", shift: early ? { ms: -(much.ms ?? 0), days: -(much.days ?? 0) } : { ms: much.ms ?? 0, days: much.days ?? 0 } });
    // "Move the haircut an hour": earlier or later is hers to ask.
    if (one && much && /^(?:move|shift|reschedule)$/i.test(m[1]) && !word.trim()) return put(one, { do: "ask" });
  }
  if ((m = MOVE.exec(ask)) ?? (m = MOVED.exec(ask))) {
    const one = who(m[1]);
    if (one && /^(?:the )?(?:next|following) week$/i.test(m[2])) return put(one, { do: "move", shift: { ms: 0, days: 7 } });
    const when = one && goesTo(m[2], now); if (when) return put(one, { do: "move", when });
  }
  // "The dentist is at 4 now", and "the dentist is friday at 3" when it stands there at another hour of that day.
  if ((m = IS_AT.exec(ask)) && !/^(?:it|that|this)$/i.test(flat(m[1]))) {
    const one = who(m[1]), when = one && goesTo(m[2], now), only = one && one.found.every(e => e.id === one.found[0].id) ? one.found[0] : null;
    if (when && !when.allDay && only && (m[3] || sameDay(only.start, when.timeOnly ? now : when.start))) return put(one, { do: "move", when, fact: true });
  }
  if ((m = RESCHEDULE.exec(ask))) { const one = who(m[1]); if (one && !(one.event && /^move/i.test(ask))) return put(one, { do: "ask" }); }
  if (/^(?:cancel|clear|delete|remove|empty|free up|wipe|take off|get rid of)\b/i.test(ask) && (m = CLEAR.exec(ask))) {
    const rest = (m[2] ?? m[3] ?? "").trim(), span = rest ? spanIn(rest.replace(/^(day|week|weekend|month|morning|afternoon|evening|night)$/i, (all, word) => (/^day$/i.test(word) ? "today" : `this ${word}`)), now) : null, kind = m[1] && !/^(?:events?|plans|things?)$/i.test(m[1]) ? m[1].toLowerCase().replace(/s$/, "") : null;
    if (span && !span.point && span.to - span.from <= 32 * DAY) return { do: "clear", span, ...(kind ? { kind } : {}) };
  }
  if ((m = DROP.exec(ask)) && (!/^take (?!off)/i.test(ask) || / off| from/i.test(ask))) {
    if (IT.test(m[2])) return null; // "cancel that" is known to parseCalendarFollow
    const one = who(m[2], { needs: false }); if (/^skip/i.test(ask) && !hasDay(m[2], now) && !one?.at) return null;
    const all = !!m[1] || /^(?:every|all)\b/i.test(m[2]); if (one && !all && (one.found.length || one.at || /^cancel|^skip|^call off/i.test(ask))) return put(one, { do: "drop", ...(/^cancel|^call off/i.test(ask) ? { with: true } : {}) });
  }
  for (const each of GONE) if ((m = each.exec(ask))) { const one = IT.test(m[1]) ? just && { event: just } : who(m[1]); if (one) return put(one, { do: "drop" }); }
  return null;
}
const SMALL = /^(?:the|my|our|an?|at|for|and|to|of|in|on|with|appointment|meeting|event|'?s)$/;
/** Whole words of the name, so that "the light" is not the flight. One letter more or less at the end is the same word. */
function isCalled(title, what) {
  const parts = text => text.toLowerCase().replace(/'s\b/g, "").split(/[^\p{L}\p{N}]+/u).filter(Boolean), own = parts(title);
  return parts(what).filter(word => !SMALL.test(word)).every(word => own.some(each => each === word || each === `${word}s` || word === `${each}s`));
}
/** What one stretch holds that can be taken off at once: { mine, theirs }. */
export function toClear(events, { span, kind }, now) {
  const inside = within(events, span.from, span.to).filter(e => e.end > now && (!kind || e.title.toLowerCase().includes(kind) || kind === "appointment" && !e.allDay));
  return { mine: inside.filter(e => e.source === "own"), theirs: inside.filter(e => e.source !== "own") };
}

// ── What she asked back ─────────────────────────────────────────
const YES = /^(?:yes|yeah|yep|yup|sure|ok(?:ay)?|please(?: do)?|do it|do that|go ahead|all(?: of them)?|take (?:it|them)(?: all)? off|yes,? (?:please|all of them|do it|take (?:it|them) off))$/i, NO = /^(?:no|nope|nah|never ?mind|nvm|forget (?:it|that)|leave (?:it|them)(?: there| on)?|keep (?:it|them)|none(?: of them)?|cancel|stop|not now)$/i;
const OFF_IT = /^(?:(?:just|please|then) )*(?:cancel|delete|remove|drop|skip|scrap|call off|take|get rid of) (?:it|that|the whole thing)(?: off)?(?: (?:my|the) calendar)?(?: (?:then|please|instead|altogether))?$/i;
/** The answer to "Which one?", "When should it be?" or "Should I take them off?": a request, or null when it is about something else. */
export function completeChange(open, content, now = new Date()) {
  const said = flat(content).replace(/[.!\s]+$/, "").replace(/^(?:ok|okay|well|um|uh|athena)[, ]+(?=\S)/i, ""); if (!said || said.length > 80 || /\?/.test(said)) return null;
  if (NO.test(said)) return { do: "none" };
  if (open.clear) return YES.test(said) ? { do: "clear", ...open.clear, sure: true } : null;
  if (open.pick) { const event = pickedOf(open.pick, said, now); return event ? { ...open.request, event } : null; }
  if (open.move && OFF_IT.test(said)) return { do: "drop", ...open.move };
  const by = /^(?:make it )?(.+?) (later|earlier|sooner)$/i.exec(said), much = by && amountIn(by[1]); if (much) { const back = !/later/i.test(by[2]); return { do: "move", ...open.move, shift: { ms: (much.ms ?? 0) * (back ? -1 : 1), days: (much.days ?? 0) * (back ? -1 : 1) } }; }
  if (/^(?:the )?(?:next|following) week$/i.test(said)) return { do: "move", ...open.move, shift: { ms: 0, days: 7 } };
  const when = goesTo(said.replace(/^(?:(?:make|move|change|push) it (?:to )?|to |it(?:'s| is) (?:now )?)/i, ""), now); return when ? { do: "move", ...open.move, when } : null;
}
/** The buttons under those questions, and what each asks for. `label` is a text of the app, `thing` the owner's own words. */
export function changeSteps(open, now) {
  if (open?.clear) { const one = open.count === 1, label = one ? "Take it off" : "Take them off"; return [{ label, request: { do: "clear", ...open.clear, sure: true } }]; }
  if (open?.pick) return open.pick.slice(0, 5).map(event => ({ thing: pickName(event, open.pick, now), request: { ...open.request, event } }));
  if (open?.move) return [...(open.cant ? [{ label: "Take it off", request: { do: "drop", ...open.move } }] : []), ...[["1 hour later", { ms: HOUR, days: 0 }], ["The next day", { ms: 0, days: 1 }], ["A week later", { ms: 0, days: 7 }]].filter(([, shift]) => shift.days || !open.whole).map(([label, shift]) => ({ label, request: { do: "move", ...open.move, shift } }))];
  return [];
}

// ── The one that is meant ───────────────────────────────────────
/**
 * What the calendar holds under that name, the soonest first, or null. "The
 * appointment" alone is what her last answer was about. `at` is an hour that was
 * said: one of that name at another hour is not the one that was meant.
 */
export function eventCalled(name, events, now = new Date(), just = null, at = null) {
  // "Before my 3pm": what starts then.
  const hour = /^(?:my|our|the) /i.test(flat(name)) ? named(flat(name), now) : null, then = hour?.at && onlyHour(hour.what) && about(events, hour.what, now, hour.day, null, hour.at).find(e => e.start > now); if (then) return then;
  const said = flat(name), dayless = !hasDay(said, now) && readWhen(said, now), { what, day, span } = named(dayless ? dayless.rest : said, now); if (!what || IT.test(what)) return null;
  const plain = /^(?:appointment|meeting|event|booking|call)s?$/i.test(what); if (plain && just && !day && !at && just.start > now) return { ...just, start: new Date(just.start) };
  return about(events, what, now, day, span).filter(e => e.start > now && (plain || isCalled(e.title, what)) && (!at || !e.allDay && +e.start === +at))[0] ?? null;
}

// ── Which of several ────────────────────────────────────────────
const ORDER = { first: 0, second: 1, third: 2, fourth: 3, fifth: 4, last: -1, 1: 0, 2: 1, 3: 2, 4: 3, 5: 4 };
/** "The first one", "friday", "the one at 3": one of those she asked about, or null. */
export function pickedOf(events, content, now) {
  const said = flat(content).replace(LEAD, "").replace(/[.!\s]+$/, "").replace(TAIL, "").replace(/^(?:the )?(?:one )?(?:on |at |with |i mean )?(?:the )?/i, "").replace(/ one$/i, ""); if (!said || said.length > 60 || /\?/.test(said)) return null;
  const nth = ORDER[said.toLowerCase().replace(/(?<=\d)(?:st|nd|rd|th)$/, "")]; if (nth !== undefined && events.at(nth) && !(/^\d$/.test(said) && events.some(e => e.start.getHours() % 12 === Number(said) % 12))) return events.at(nth);
  const day = hasDay(said, now), when = readWhen(day ? said : /^\d/.test(said) ? `at ${said}` : said, now);
  if (when && !leftover(day ? said : `at ${said.replace(/^at /i, "")}`, now)) { const hits = events.filter(e => (!day || sameDay(e.start, day)) && (when.allDay || e.start.getHours() % 12 === when.start.getHours() % 12 && e.start.getMinutes() === when.start.getMinutes())); return hits.length === 1 ? hits[0] : null; }
  const words = said.toLowerCase().split(/[^\p{L}\p{N}']+/u).filter(Boolean), hits = events.filter(e => words.every(word => e.title.toLowerCase().includes(word))); return hits.length === 1 ? hits[0] : null;
}
/** What tells one of several from the others: its name, or its day and hour when the names are the same. */
export const pickName = (event, events, now) => (events.filter(e => e.title.toLowerCase() === event.title.toLowerCase()).length > 1 ? `${dayName(event.start, now).replace(/^on /, "").replace(/^./, c => c.toUpperCase())}${event.allDay ? "" : `, ${timeWords(event)}`}` : event.title);
