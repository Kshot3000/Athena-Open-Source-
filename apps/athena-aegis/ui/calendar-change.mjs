/**
 * CAL-TALK-3: changing what is on the calendar the way people say it: "push
 * the dentist back an hour", "the meeting was cancelled", "make it 30
 * minutes", "clear my friday", "rename it to Dr. Lee".
 *
 * A name counts only when something on the calendar is called that, so "move
 * the file to friday" stays what it is. `just` is what her last answer was
 * about, which is what "it" means. Pure: every function takes `now`.
 */
import { dayName, glue, hasDay, leftover, readWhen, sameDay, split, timeWords, within } from "./calendar-source.mjs";
import { about, named, spanIn } from "./calendar-talk.mjs";

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const flat = text => String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|also|oh|btw|by the way|actually|sorry|wait|no|well|then|oops)[, ]+)*(?:athena[,:]?\s+)?(?:(?:can|could|would|will) you\s+)?(?:please\s+)?(?:(?:i need (?:you )?to|i want (?:you )?to|i have to|i'd like (?:you )?to|let's|just|it (?:looks|seems) like|turns out|i (?:just )?(?:heard|found out)(?: that)?)[, ]+)?/i;
const TAIL = /(?:,? (?:please|thanks|thank you|for me|ok|okay|then))+$/i;
const NOT = /\b(?:reminders?|timers?|alarms?|lists?|chats?|files?|folders?|windows?|tabs?|notes?|music|songs?|volume|voice|language|theme|routine|order|subscription|subject)\b/i, NOT_NAME = /^(?:quits|off|(?:a|the) (?:day|night|draw|shot)|even|me|you|us|them|him|her)$/i;
const IT = /^(?:it|that|this|that one|this one)$/i, NAME = "(?:my |the |our |that |this |tomorrow's |today's )?(.{2,60}?)";

// ── Amounts ─────────────────────────────────────────────────────
const NUMBER = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, "a couple of": 2, "a couple": 2, "a few": 3 };
const AMOUNT = "((?:half an hour|an hour and a half|(?:an?|one|two|three|four|five|six|a couple(?: of)?|a few|\\d{1,3}(?:\\.5)?) (?:and a half )?(?:minutes?|mins?|hours?|hrs?|days?|weeks?)(?: and a half)?))";
/** "An hour and a half" as { ms } or, for days and weeks, { days }. */
export function amountIn(text) {
  const said = flat(text).toLowerCase(); if (said === "half an hour") return { ms: 30 * MIN };
  const m = /^(.+?) (and a half )?(min|hour|hr|day|week)\w*( and a half)?$/.exec(said); if (!m) return null;
  const n = (NUMBER[m[1]] ?? Number(m[1])) + (m[2] || m[4] ? .5 : 0); if (!(n > 0)) return null;
  return m[3] === "min" ? { ms: n * MIN } : /^h/.test(m[3]) ? { ms: n * HOUR } : { days: Math.round(n * (m[3] === "week" ? 7 : 1)) };
}

// ── How it is said ──────────────────────────────────────────────
const LATER = "push|delay|postpone|put", EITHER = "move|shift|bring|reschedule|make|change";
const SHIFT = new RegExp(`^(${LATER}|${EITHER}) ${NAME}(?: (back|up|forward|forwards|out|ahead|down))?(?: by)? ${AMOUNT}(?: (later|earlier|back|forward|forwards|up|sooner|ahead|out))?$`, "i");
const MOVE = new RegExp(`^(?:move|push|reschedule|change|shift|bring|switch|postpone|delay|put) ${NAME}(?: (?:back|up|forward|out|ahead|over))? (?:to|until|till|for|at|on)(?: be)? (.+)$`, "i");
const RESCHEDULE = new RegExp(`^(?:reschedule|postpone|push back|move|change the (?:time|day|date) (?:of|for)) ${NAME}(?: back)?$`, "i");
const MOVED = new RegExp(`^${NAME} (?:(?:has|have|had|'s)? ?(?:been |just )?(?:got |gotten |was |is |are |were )?(?:just |being |been )?(?:moved|pushed|rescheduled|changed|postponed|delayed|switched)(?: (?:back|up|forward|over))? (?:to|until|till|for)|(?:is|are) now(?: (?:at|on))?) (.+?)(?: instead| now)?$`, "i");
const IS_AT = new RegExp(`^${NAME} (?:is|are|'s) (?:actually |really )?((?:at|on|this|next|today|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:from )?\\d).*?)( instead| now)?$`, "i");
const LONG = [
  new RegExp(`^(?:make|extend|lengthen|shorten|cut) ${NAME}(?: by| to)? ${AMOUNT}(?: (long|longer|shorter|short|less|more))?$`, "i"),
  new RegExp(`^(?:it|that|${NAME})(?:'s|(?: (?:takes|lasts|will take|is|goes for|will last|should be|runs))) (?:only |about )?${AMOUNT}(?: (?:long))?$`, "i"),
];
const ENDS = new RegExp(`^(?:(?:make|have) )?${NAME} (?:ends?|goes|go|lasts?|runs?|finish(?:es)?|will end|will go|is over|is done)(?: (?:until|till|at|by))+ (.+)$`, "i");
const RENAME = [new RegExp(`^(?:rename|retitle) ${NAME} (?:to|as) ["“]?(.{2,80}?)["”]?$`, "i"), new RegExp(`^(?:call|name|title) (it|that|this) ["“]?(.{2,80}?)["”]?$`, "i"), new RegExp(`^change (?:the |its )(?:name|title)(?: of ${NAME})? to ["“]?(.{2,80}?)["”]?$`, "i")];
const PLACE = [new RegExp(`^(?:it's|it is|that's|it'll be) (?:at|in) ((?:the )?(?:[A-Z]|\\d+ [A-Z]).{1,})$`), new RegExp(`^(?:the |its )?(?:place|location|address)(?: (?:of|for) ${NAME})? is (.{2,})$`, "i"), new RegExp(`^(?:set|change|add) (?:the |its )?(?:place|location|address)(?: (?:of|for) ${NAME})?(?: to|:)? (.{2,})$`, "i")];
const DROP = new RegExp(`^(?:cancel|delete|remove|scrap|drop|take off|call off|skip|erase|get rid of|take|cross off) (all (?:of )?)?${NAME}(?: (?:off|from)(?: (?:my |the )?(?:calendar|schedule))?)?$`, "i");
const GONE = [
  new RegExp(`^${NAME} (?:(?:has|have|had) been |'s been |was |were |is |are |got |just got |'s )?(?:just |been |now )?(?:cancell?ed|called off|off(?: now| the table)?|not happening(?: anymore| any more)?)$`, "i"),
  new RegExp(`^${NAME} (?:isn't|is not|aren't|won't be|'s not) happening(?: anymore| any more| after all)?$`, "i"),
  new RegExp(`^(?:i'm|i am|we're|we are) not (?:going to|doing|having|making)(?: go to)? ${NAME}(?: anymore| any more| after all)?$`, "i"),
  new RegExp(`^(?:they|he|she|i|we|the (?:office|school|doctor|dentist)|somebody|someone|[a-z]+) (?:just |have |had |has )?(?:cancell?ed|called off) (?:on )?${NAME}$`, "i"),
];
const CLEAR = /^(?:cancel|clear|delete|remove|empty|free up|wipe|take off|get rid of) (?:(?:everything|all(?: of)?(?: (?:my|the))? ?(appointments?|meetings?|events?|plans|things?|calls?)?|it all|my (?:whole |entire )?(?:calendar|schedule|agenda|plans|appointments|meetings|events))(?: (?:on|for|from|i have|that i have))*(?: (.+))?|(?:my |the )?(?:whole |entire |rest of (?:my |the )?)?(.+))$/i;
const AGAIN = /^(?:when|what time|what day)(?: is| was|'s) (?:it|that)(?: again)?$/i, WHERE = /^where(?: is| was|'s) (?:it|that)(?: again)?$/i, HOW_LONG = /^how long (?:is|does|will) (?:it|that)(?: (?:take|last|be))?$/i;

/** The time something goes to: "4", "friday 4", "monday at 9". Null when other words are left. */
function goesTo(text, now) {
  const said = flat(text).replace(/^(\d{1,2})(?::([0-5]\d))?$/, (all, h, m) => `at ${h}${m ? `:${m}` : ""}`).replace(/\b(today|tomorrow|tonight|(?:mon|tues|wednes|thurs|fri|satur|sun)day) (\d{1,2})$/i, "$1 at $2").replace(/^(\d{1,2}(?::[0-5]\d)?) (?=(?:on |next |this )?(?:today|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day)$)/i, "at $1 ");
  const when = readWhen(said, now); if (!when || leftover(said, now)) return null;
  return { start: when.start, end: when.end, allDay: when.allDay, exact: !!when.exact, dayOnly: when.allDay, timeOnly: !hasDay(said, now), near: !!when.near };
}
/** The same entry, later or earlier, longer or shorter. */
export function changedTime(event, change) {
  const { shift, length, more, until } = change, days = shift?.days ?? 0, move = date => (days ? new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, date.getHours(), date.getMinutes()) : new Date(+date + (shift?.ms ?? 0)));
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
  const whole = glue(flat(content)), ask = whole.replace(LEAD, "").replace(/[?.!\s]+$/, "").replace(TAIL, ""); if (!ask || ask.length > 120 || /[;?]/.test(ask) || NOT.test(ask)) return null;
  let m;
  /** Who is meant: null when the calendar holds nothing of that name. */
  const who = (name, { needs = true } = {}) => {
    const said = flat(name).replace(/\b(today|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day)'s /i, "$1 ");
    if (IT.test(said)) return just ? { event: just } : null;
    const { what, day, span } = named(said, now); if (!what || IT.test(what) || /^(?:everything|all|anything|me|you|us|them|him|her)$/i.test(what)) return null;
    const plain = /^(?:appointment|meeting|event|booking|call)s?$/i.test(what), found = about(events, what, now, day, span).filter(e => plain || isCalled(e.title, what));
    return found.length || plain && !needs ? { what, day, ...(span ? { span } : {}), found } : null;
  }, put = (one, rest) => { const { found, ...said } = one; return { ...rest, ...said }; };

  if (just && AGAIN.test(ask)) return { do: "again", tell: "when", event: just };
  if (just && WHERE.test(ask)) return { do: "again", tell: "where", event: just };
  if (just && HOW_LONG.test(ask)) return { do: "again", tell: "long", event: just };
  for (const each of RENAME) if ((m = each.exec(ask))) { const one = m.length > 2 && m[1] === undefined ? just && { event: just } : who(m.length > 2 ? m[1] : "it"), title = split(m.at(-1)).title; if (one && title && !NOT_NAME.test(m.at(-1))) return put(one, { do: "name", title }); }
  for (const [i, each] of PLACE.entries()) if ((m = each.exec(ask))) { const one = i && m[1] ? who(m[1]) : just && { event: just }; if (one && !readWhen(m.at(-1), now)) return put(one, { do: "name", place: m.at(-1).replace(/[.!,;]+$/, "") }); }
  // "Make it 30 minutes" is how long it takes, "make it 30 minutes later" when it is.
  if ((m = LONG[0].exec(ask)) && !(/^make/i.test(ask) && /\bdays?|\bweeks?/i.test(m[2]))) {
    const one = who(m[1]), much = amountIn(m[2]), by = /^(?:extend|lengthen)/i.test(ask) && !/ to /i.test(ask) || /^(?:longer|more)$/i.test(m[3] ?? "") ? 1 : /^(?:shorten|cut)/i.test(ask) && !/ to /i.test(ask) || /^(?:shorter|less)$/i.test(m[3] ?? "") ? -1 : 0;
    if (one && much?.ms) return put(one, { do: "move", ...(by ? { more: by * much.ms } : { length: much.ms }) });
  }
  if (just && (m = LONG[1].exec(ask)) && !m[1]) { const much = amountIn(m[2]); if (much?.ms) return { do: "move", event: just, length: much.ms }; }
  if ((m = ENDS.exec(ask))) { const one = who(m[1]), when = one && goesTo(m[2], now); if (one && when?.timeOnly) { const start = (one.event ?? one.found[0]).start, at = when.start.getHours() * 60 + when.start.getMinutes(), late = at > start.getHours() * 60 + start.getMinutes() ? at : at + 720; return put(one, { do: "move", until: late % 1440 }); } }
  if ((m = SHIFT.exec(ask))) {
    const one = who(m[2]), much = amountIn(m[4]), word = `${m[3] ?? ""} ${m[5] ?? ""}`.toLowerCase();
    // "Back" is later, "up" and "ahead" are earlier. "Forward" is earlier when something is moved or brought, and later when it is pushed.
    const early = /earlier|sooner|\bup\b|ahead/.test(word) || /forward/.test(word) && !new RegExp(`^(?:${LATER})$`, "i").test(m[1]), late = /later|back|out|down/.test(word) || new RegExp(`^(?:${LATER})$`, "i").test(m[1]);
    if (one && much && (early || late) && !(/^make|^change/i.test(m[1]) && !m[5])) return put(one, { do: "move", shift: early ? { ms: -(much.ms ?? 0), days: -(much.days ?? 0) } : { ms: much.ms ?? 0, days: much.days ?? 0 } });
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
    if (/^skip/i.test(ask) && !hasDay(m[2], now)) return null;
    const one = who(m[2], { needs: false }), all = !!m[1] || /^(?:every|all)\b/i.test(m[2]); if (one && !all && (one.found.length || /^cancel|^skip|^call off/i.test(ask))) return put(one, { do: "drop", ...(/^cancel|^call off/i.test(ask) ? { with: true } : {}) });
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
/** The answer to "Which one?", "When should it be?" or "Should I take them off?": a request, or null when it is about something else. */
export function completeChange(open, content, now = new Date()) {
  const said = flat(content).replace(/[.!\s]+$/, "").replace(/^(?:ok|okay|well|um|uh|athena)[, ]+(?=\S)/i, ""); if (!said || said.length > 80 || /\?/.test(said)) return null;
  if (NO.test(said)) return { do: "none" };
  if (open.clear) return YES.test(said) ? { do: "clear", ...open.clear, sure: true } : null;
  if (open.pick) { const event = pickedOf(open.pick, said, now); return event ? { ...open.request, event } : null; }
  const by = /^(?:make it )?(.+?) (later|earlier|sooner)$/i.exec(said), much = by && amountIn(by[1]); if (much) { const back = !/later/i.test(by[2]); return { do: "move", ...open.move, shift: { ms: (much.ms ?? 0) * (back ? -1 : 1), days: (much.days ?? 0) * (back ? -1 : 1) } }; }
  if (/^(?:the )?(?:next|following) week$/i.test(said)) return { do: "move", ...open.move, shift: { ms: 0, days: 7 } };
  const when = goesTo(said.replace(/^(?:(?:make|move|change|push) it (?:to )?|to |it(?:'s| is) (?:now )?)/i, ""), now); return when ? { do: "move", ...open.move, when } : null;
}
/** The buttons under those questions, and what each asks for. `label` is a text of the app, `thing` the owner's own words. */
export function changeSteps(open, now) {
  if (open?.clear) { const one = open.count === 1, label = one ? "Take it off" : "Take them off"; return [{ label, request: { do: "clear", ...open.clear, sure: true } }]; }
  if (open?.pick) return open.pick.slice(0, 5).map(event => ({ thing: pickName(event, open.pick, now), request: { ...open.request, event } }));
  if (open?.move) return [["1 hour later", { ms: HOUR, days: 0 }], ["The next day", { ms: 0, days: 1 }], ["A week later", { ms: 0, days: 7 }]].filter(([, shift]) => shift.days || !open.whole).map(([label, shift]) => ({ label, request: { do: "move", ...open.move, shift } }));
  return [];
}

// ── A reminder before it ────────────────────────────────────────
const BEFORE = new RegExp(`^(?:(?:remind|tell|warn|wake|alert|notify) me|set (?:me )?a reminder|give me a (?:reminder|heads up))(?: ${AMOUNT}| (the (?:day|night|evening)))? (?:before|ahead of) ${NAME}(?: (?:starts?|begins?))?$`, "i"), ABOUT = new RegExp(`^remind me (?:about|of) ${NAME} (?:${AMOUNT}|(the (?:day|night|evening))) (?:before|ahead|early|earlier)(?:hand)?$`, "i");
/** "Remind me an hour before the dentist": { event, text } with the words beforeBooked() knows, or null. "The appointment" is what her last answer was about. */
export function remindBefore(content, events, now = new Date(), just = null) {
  const ask = glue(flat(content)).replace(LEAD, "").replace(/[?.!\s]+$/, "").replace(TAIL, ""), a = BEFORE.exec(ask), b = !a && ABOUT.exec(ask); if (!a && !b) return null;
  const [name, amount, day] = a ? [a[3], a[1], a[2]] : [b[1], b[2], b[3]], { what, day: on, span } = named(flat(name), now); if (!what || IT.test(what)) return null;
  const plain = /^(?:appointment|meeting|event|booking|call)s?$/i.test(what); if (plain && just && !on) return null;
  const event = about(events, what, now, on, span).filter(e => e.start > now && (plain || isCalled(e.title, what)))[0]; if (!event) return null;
  return { event, text: `remind me ${day ?? (amount && amountIn(amount)?.ms % (30 * MIN) === 0 && / and a half/i.test(amount) ? `${amountIn(amount).ms / MIN} minutes` : amount) ?? (event.allDay ? "the day" : "an hour")} before` };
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
