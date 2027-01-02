/**
 * TIMES-REAL-2: what people go on to say about what stands on their calendar:
 * "yoga is on Tuesday this week", "no yoga in February", "yoga ends in March",
 * "actually it's next Friday", "can we do it at 1 instead", "make it one day
 * longer", "when do I leave for Denver", "what's my first free evening this
 * week", "when is my next day off", "do I have any conflicts".
 *
 * A name counts only when the calendar holds something called that, and "it" is
 * what her last answer was about. Out comes a request the calendar knows, or
 * one that is read off it here. Pure: every function takes `now`.
 */
import { aboutReply, parseCalendarAsk, spanIn } from "./calendar-talk.mjs";
import { FEAST, feast } from "./times-real.mjs";
import { readDays } from "./calendar-add.mjs";
import { parseChangeAsk } from "./calendar-change.mjs";
import { clockWords, dayName, dayStart, parseCalendarFollow, readWhen, timeWords, within } from "./calendar-source.mjs";
import { kept, RegExp } from "./kept-pattern.mjs";

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"], MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const DAY = `(?:${DAYS.join("|")})`, CLOCK = "(?:\\d{1,2}(?::[0-5]\\d)?(?: ?[ap]\\.?m\\b\\.?| o'?clock)?|noon|midnight)", NAME = "(?:my |the |our )?([\\p{L}\\d][\\p{L}\\d'&. -]{1,40}?)", COUNT = { a: 1, an: 1, one: 1, another: 1, "one more": 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
const flat = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim(), cap = text => text.replace(/^./, letter => letter.toUpperCase());
const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|also|oh|wait|no(?=,| (?:it|that|wait|sorry|actually)\b)|sorry|well|um|uh|actually|athena|please|btw|by the way)[,.! ]+)*(?:(?:tell me|do you know|can you tell me|i meant|i mean) )?/i, TAIL = /(?:,? (?:please|thanks|thank you|again|actually|though))*[.!?\s]*$/i;
const SMALL = new Set(["the", "my", "our", "an", "at", "for", "and", "to", "of", "in", "on", "with", "a"]), words = text => flat(text).toLowerCase().replace(/'s\b/g, "").split(/[^\p{L}\p{N}]+/u).filter(word => word && !SMALL.has(word));
/** Whole words of a name; one "s" more or less is the same word. */
const isCalled = (title, name) => { const own = words(title), all = words(name), short = all.filter(word => !/^(?:appointment|meeting|event|booking|visit|class|lesson|practice|session)s?$/.test(word)), said = short.length ? short : all; return said.length > 0 && said.every(word => own.some(each => each === word || each === `${word}s` || word === `${each}s`)); };
const whole = text => kept(`^${text}$`, "iu"), plus = (day, n) => new Date(day.getFullYear(), day.getMonth(), day.getDate() + n), monday = (now, weeks = 0) => dayStart(now, -((now.getDay() + 6) % 7) + 7 * weeks);
const weekOf = (said, now) => { const from = monday(now, /next/i.test(said) ? 1 : 0); return { from, to: plus(from, 7) }; };

const DATE = "((?:january|february|march|april|may|june|july|august|september|october|november|december)(?: \\d{1,2}(?:st|nd|rd|th)?)?(?:,? 20\\d\\d)?)";
const SHOW_AT = whole(`(?:show|show me|pull up|bring up|let me see|look at) ${DATE} (?:on|in) (?:my|the|our) calendar`), OPEN_AT = whole(`(?:(?:open|go to|show|show me|pull up|take me to) (?:my |the |our )?calendar (?:to|at|on|in) ${DATE}|(?:go|jump|take me|open) (?:to )?${DATE} (?:on|in) (?:my|the|our) calendar)`);
const ON_DAY = [whole(`(?:(?<w1>this|next) week,? )?${NAME}(?:'s| is| are| will be| is going to be| (?:got |is |was )?moved to| falls) (?:on )?(?<day>${DAY})(?: at (?<at>${CLOCK}))?(?: (?<w2>this|next) week)?(?: instead| only)?`)];
const ONE_DAY = whole(`(?:move|change|switch|shift|make|put) ${NAME} (?:to |at )(?<at>${CLOCK}) (?<day>(?:on |this |next )?${DAY}|today|tomorrow)(?: only| just (?:this|that) once| just (?:this|that) time)?`);
const NONE = [whole(`(?:there(?:'?s| is| will be|'ll be| are) |(?:i|we) (?:have|got) |we've got |i've got )?(?:no|(?:i|we) (?:don't|dont|do not|won't) have(?: any)?) ${NAME} (?<when>(?:in|on|this|next|tomorrow|today|for|over|during|until|${DAY}).*)`), whole(`(?:skip|cancel|drop|take out|leave out) ${NAME} (?<when>(?:in|on|this|next|tomorrow|today|for the next|over|during|${DAY}).*)`), whole(`${NAME} (?:is|are)(?:(?: not|n't) (?:on|happening)| off| cancell?ed| called off) (?<when>(?:in|on|this|next|tomorrow|${DAY}).*)`)];
const LAST_DAY = [whole(`${NAME} (?:ends|stops|finishes|is over|runs out|goes|runs|only goes|only runs|lasts)(?: (?:in|on|after|at|until|till?|through))+ (?:the end of )?(?<when>.{3,24})`), whole(`(?:stop|end|cancel|drop|finish) ${NAME} (?:after|at the end of|at the beginning of) (?<when>.{3,24})`), whole(`no more ${NAME} after (?<when>.{3,24})`)];
const WHICH_DAYS = [whole(`(?:what|which) days? (?:of the week )?(?:is|are|do (?:i|we) (?:have|do|go to)) ${NAME}(?: on)?`), whole(`how often (?:is|are|do (?:i|we) (?:have|do|go to)) ${NAME}`)];
const IT_IS = new RegExp(`^(?:(?:no|sorry|wait|oh|actually|my bad|oops)[, ]+)*(?:it'?s|it is|that's|it'll be|it will be|it should be) (?:actually |really |supposed to be )?(?:on )?(.{2,40}?)(?: instead|,? not .{1,30})?$`, "i");
const RATHER = [/^(?:(?:can|could) (?:we|you|i)|let'?s|i'd rather|i'?ll|we'll|better) (?:do|make|have) (?:it|that) (?:at |on |to |for )?(.{1,30}?)(?: instead)?$/i, /^(?:can|could) (?:we|you|i) (?:do|make) (?:it )?((?:at )?(?:\d|noon).{0,20}?) instead$/i, /^(?:how|what) about (.{1,30}?) instead$/i, /^(.{1,30}?) (?:would be|is|works|would work) better(?: for me)?$/i];
const LONGER = whole(`(?:(?:make|extend|have|keep) )?(?:(?<it>it|that|this)|${NAME})(?: by)?(?:'s| is)? (?<n>an?|one|two|three|four|five|six|seven|another|one more|\\d{1,2}) (?:more |extra )?(?<unit>days?|nights?|weeks?)(?: (?<way>longer|shorter|more|less|earlier to end))?`), MORE_DAYS = whole(`(?:add|tack on|give(?: it)?) (?<n>an?|one|two|three|four|five|another|one more|\\d{1,2}) (?:more |extra )?(?<unit>days?|weeks?)(?: (?:to|onto) (?:(?<it>it|that|this)|${NAME}))?`);
const TO_DAY = /^(?:(?:make|extend|have) )?(?:it|that) (?:go |to go |last |run )?(?:until|till|through|to) (.{3,24})$/i;
const LEAVE = [["start", whole(`(?:when|what (?:day|time)) (?:do|am|are) (?:i|we) (?:leave|leaving|go|going|fly|flying|drive|driving|head|heading|off|travel|traveling)(?: out| off)?(?:(?: (?:for|to|on|on my|for my|to my))+ ${NAME})?`)], ["end", whole(`(?:when|what (?:day|time)) (?:do|am|are) (?:i|we) (?:get|come|coming|getting|be|fly|flying|drive|driving)? ?(?:back|home|return|returning)(?: home)?(?: from ${NAME})?`)]];
const HOW_LONG = whole(`how long (?:is|are|was|will|does) ${NAME}(?: be| last| take| going to (?:be|last|take))?`), HOW_MANY = whole(`how many days (?:am i in|are we in|am i on|are we on|will (?:i|we) be (?:in|on)|are we at|is|are) ${NAME}`);
const FREE = whole("(?:what(?:'s|s| is)|when(?:'s|s| is)|find me|show me) (?:my|our|the) (?:first|next|earliest|soonest) (?:free|open|empty) (?<part>morning|afternoon|evening|night|day|weekend|saturday|sunday)(?: (?<when>(?:this|next|in|after|before) .{3,24}|tomorrow|today))?"), OFF = whole("(?:what(?:'s|s| is)|when(?:'s|s| is)) my next (?:day off|free day|off day)(?: (?:from )?work)?|when (?:am i|do i have|are we) (?:off(?: work)?|a day off)(?: next)?|when do i not work next");
const LAST = whole(`when (?:was|were) (?:my|our|the) last ${NAME}`), ANYTHING = /^(?:is there anything|(?:have i|have we) got anything|(?:is|are) (?:there )?anything) (?:on |planned |scheduled |happening |going on )?(?=(?:between|from|before|after|at) )/i;
const CLASH = whole("(?:(?:do (?:i|we) have|have i got|are there|is there|do you see) (?:any|a|an) (?:schedule |scheduling |calendar |time )?(?:conflicts?|overlaps?|clash(?:es)?|double bookings?)(?: on my (?:calendar|schedule))?|am i double[- ]booked(?: (?:anywhere|at all))?|(?:does|do) (?:anything|any(?: of)?(?: my)? (?:appointments|meetings|events|things)) (?:overlap|clash|conflict)(?: on my calendar)?|is (?:anything|something) (?:overlapping|clashing|conflicting|at the same time))(?: (?:on )?(?<when>.{3,24}))?");
const HOURS = [["when", whole(`(?:what time|when) (?:do|am) i (?<verb>work|working|start work|go to work|have to (?:be at )?work)(?: (?<day>.{3,20}))?`)], ["end", whole(`(?:what time|when) (?:do|am) i (?:get off|off|finish|done with|done|get done with|get done)(?: (?<verb>work|from work))(?: (?<day>.{3,20}))?`)], ["end", whole(`(?:what time|when) (?:does|do|is|will) ${NAME} (?:end|finish|over|be over|done|get out|let out)(?: (?<day>(?:on |this |next )?${DAY}|today|tomorrow|tonight))?`)], ["when", whole(`(?:what time|when) (?:does|do|is|will) ${NAME} (?:start|begin)(?: (?<day>(?:on |this |next )?${DAY}|today|tomorrow|tonight))?`)]];
const ON_FEAST = new RegExp(` (?:on |for )?(${FEAST})$`, "i");
const PART = { morning: [8, 12], afternoon: [12, 17], evening: [17, 21], night: [18, 22] };

/** The last day some words mean: a month to its end, a day as it is. */
function endDay(said, now) {
  const month = MONTHS.findIndex(name => new RegExp(`^(?:${name}|${name.slice(0, 3)}|${name.slice(0, 4)})$`, "i").test(said)); if (month >= 0) return new Date(now.getFullYear() + (month < now.getMonth() ? 1 : 0), month + 1, 0);
  if (/^(?:this|the) month$/i.test(said)) return new Date(now.getFullYear(), now.getMonth() + 1, 0); if (/^next month$/i.test(said)) return new Date(now.getFullYear(), now.getMonth() + 2, 0); if (/^the year$|^this year$/i.test(said)) return new Date(now.getFullYear(), 11, 31); if (/^(?:this|next) week$/i.test(said)) return plus(weekOf(said, now).from, 6);
  const span = spanIn(said, now); return span && !span.point && span.to - span.from < 30 * 36e5 && span.from.getHours() === 0 ? span.from : null;
}

/**
 * @param {string} content what the owner wrote
 * @param {object[]} events what the calendar holds, each day of a row by itself
 * @param {object[]} own her own entries as they are kept, a row as one
 * @param {object|null} just what her last answer was about
 * @returns a request for the calendar, or null
 */
export function calendarReal(content, now = new Date(), events = [], own = [], just = null) {
  const ask = flat(content).replace(LEAD, "").replace(TAIL, "").replace(/^(what|when|where)s /i, "$1's ").replace(/^its /i, "it's "); if (!ask || ask.length > 110 || /[;"“”]/.test(ask)) return null;
  let m;
  const row = name => own.find(e => e.every && isCalled(e.title, name)) ?? null, coming = name => events.filter(e => e.end > now && isCalled(e.title, name)).sort((a, b) => a.start - b.start), mine = name => coming(name).filter(e => e.source === "own");
  const day = said => { const span = said && spanIn(said.replace(/^on /i, ""), now); return span && !span.point && span.to - span.from < 30 * 36e5 ? dayStart(span.from) : null; }, same = (a, b) => +dayStart(a) === +dayStart(b);
  const tell = (say, event = null) => ({ do: "told", say, event });

  // ── A month or a date of it ──
  if ((m = SHOW_AT.exec(ask) ?? OPEN_AT.exec(ask))) { const date = m[1] ?? m[2], span = spanIn(`${/ \d{1,2}(?:st|nd|rd|th)?(?:,? 20\d\d)?$/i.test(date) ? "on" : "in"} ${date}`, now); if (span) return SHOW_AT.test(ask) ? { do: "look", span } : { do: "open", day: span.from }; }

  // ── One time of something that comes back ──
  for (const each of ON_DAY) if ((m = each.exec(ask)) && row(m[2])) {
    const week = m.groups.w1 ?? m.groups.w2; if (!week) continue;
    const { from, to } = weekOf(week, now), one = mine(m[2]).find(e => e.every && e.start >= from && e.start < to), next = mine(m[2])[0]; if (!one && !next) continue;
    if (!one) return tell(`There is no ${next.title.toLowerCase() === m[2].toLowerCase() ? m[2] : next.title} on your calendar ${week.toLowerCase()} week. The next one is ${dayName(next.start, now)}${next.allDay ? "" : `, ${timeWords(next)}`}.`, next);
    const target = plus(from, (DAYS.indexOf(m.groups.day.toLowerCase()) + 6) % 7); return { do: "move", event: one, single: true, when: placed(one, target, m.groups.at, now) };
  }
  if ((m = ONE_DAY.exec(ask)) && row(m[1])) { const at = day(m.groups.day), one = at && mine(m[1]).find(e => e.every && same(e.start, at)); if (one) return { do: "move", event: one, single: true, when: placed(one, at, m.groups.at, now) }; }
  for (const each of NONE) if ((m = each.exec(ask)) && row(m[1])) {
    const span = spanIn(m.groups.when.replace(/^(?:on|for|over|during) /i, ""), now), title = row(m[1]).title; if (!span || span.point || span.to - span.from > 100 * 864e5) continue;
    if (within(mine(m[1]).filter(e => e.every), span.from, span.to).length) return { do: "clear", span, kind: title.toLowerCase(), sure: true };
  }
  for (const each of LAST_DAY) if ((m = each.exec(ask))) {
    const it = /^(?:it|that|this)$/i.test(m[1]) ? just?.every && just : row(m[1]), until = it && endDay(m.groups.when.replace(/^the (?=\d|end)/i, "the ").replace(/^end of /i, ""), now);
    if (it && until > now && /^(?:the )?\d{1,2}(?::\d\d)?(?: ?[ap]m)?$/i.test(m.groups.when) === false) return { do: "repeat", event: it, when: { start: it.start, end: it.end, allDay: it.allDay }, every: { ...it.every, until } };
  }
  for (const each of WHICH_DAYS) if ((m = each.exec(ask)) && coming(m[1]).length) { const rows = coming(m[1]).filter(e => e.every); return tell(aboutReply(rows.length ? rows : coming(m[1]), { tell: "when", what: m[1] }, now), rows[0] ?? coming(m[1])[0]); }

  // ── "It" ──
  if (just) {
    if ((m = /^it'?s (?:in|at) ((?:(?:the|my|our) )?(?:(?:conference|meeting|class|main|big|small|upstairs|downstairs) )?(?:room|building|suite|office|gym|library|church|school|park|clubhouse|auditorium|cafeteria|hospital|clinic|city hall|community center)\b.{0,40})$/i.exec(ask))) return { do: "name", event: just, place: m[1] };
    if (/^how long (?:is|will|does) (?:it|that)(?: (?:be|take|last|going to (?:be|last|take)))?$/i.test(ask)) return tell(aboutReply([just.every ? coming(just.title).find(e => e.id === just.id) ?? just : just], { tell: "long", what: just.title }, now), just);
    if (/^.{3,60}?[,.;] ?(?:so )?(?:please )?(?:(?:cancel|remove|delete|drop|scrap) (?:it|that)|take (?:it|that) off)(?: (?:from |off )?(?:my |the )?calendar)?$/i.test(ask)) return { do: "drop", event: just };
    // "Make it 6:30 that week", when that one day was just moved.
    if (!just.every && / (?:for )?(?:just )?(?:that|this) (?:week|time|day|once)$/i.test(ask)) { const got = parseCalendarFollow(ask.replace(/ (?:for )?(?:just )?(?:that|this) (?:week|time|day|once)$/i, ""), now, events, just); if (got?.do === "move") return got; }
    const time = said => { const order = `move it to ${said.replace(/^(?:at|on|to) /i, "").replace(/,? (?:at )?(?:the )?same time$/i, "")}`; return parseCalendarFollow(order, now, events, just) ?? parseChangeAsk(order, now, events, just); };
    const plain = /,? (?:at )?(?:the )?same time$/i.test(ask) ? ask.replace(/,? (?:at )?(?:the )?same time$/i, "") : ""; if (plain) { const order = plain.replace(/^(?:can|could|would) (?:we|you|i) (?:please )?/i, "").replace(/^change/i, "move"), got = parseCalendarFollow(order, now, events, just) ?? parseChangeAsk(order, now, events, just); if (got?.do === "move") return got; }
    if ((m = TO_DAY.exec(ask)) && just.allDay && !just.every) { const last = endDay(m[1], now); if (last > just.start) return { do: "move", event: just, lastDay: last }; }
    if ((m = /^(?:make|have|let) (?:it|that) (?:go |run |last |end )?(?:until|till|at) (.{1,20})$/i.exec(ask)) && !just.allDay && /until|till|end/i.test(ask)) { const got = parseChangeAsk(`make it end at ${m[1]}`, now, events, just); if (got) return got; }
    if ((m = /^(?:do|have|repeat|i do|i have|we have|put) (?:it|that|this) ((?:every|each|on weekdays|weekly|daily|monthly).*)$/i.exec(ask))) { const got = parseCalendarFollow(`make it ${m[1]}`, now, events, just); if (got?.do === "repeat") return got; }
    // "It's from august 2 to august 9".
    if (just.allDay && !just.every && (m = /^(?:it'?s|it is|make it|move it to|change it to|that's) (?:from )?(.{3,24} (?:to|until|till|through) .{1,24})$/i.exec(ask))) { const days = readDays(`from ${m[1]}`, now); if (days && !days.rest) return { do: "move", event: just, firstDay: days.start, lastDay: plus(days.end, -1) }; }
    for (const each of RATHER) if ((m = each.exec(ask))) { const got = time(m[1]); if (got?.do === "move") return got; }
    if ((m = IT_IS.exec(ask)) && means(m[1], flat(content)) && !/^(?:at|in) \p{Lu}|^in |^at (?:\d+ \p{L}|\p{L}+'s)/iu.test(m[1].replace(new RegExp(`^at ${CLOCK}$`, "i"), ""))) { const got = time(m[1]); if (got?.do === "move") return got; }
    // "Its at 200 main street", without the sign that people leave out.
    if (/^its /i.test(flat(content).replace(LEAD, ""))) { const got = parseChangeAsk(ask, now, events, just); if (got) return got; }
  }
  if ((m = MORE_DAYS.exec(ask) ?? LONGER.exec(ask)) && (m.groups.way || /^(?:add|tack|give|extend)|\b(?:more|extra|another)\b/i.test(ask))) {
    const name = /^(?:add|tack|give)/i.test(ask) ? m[4] : m[2], it = m.groups.it || !name ? just : mine(name)[0], n = (COUNT[m.groups.n.toLowerCase()] ?? Number(m.groups.n)) * (/^week/i.test(m.groups.unit) ? 7 : 1) * (/shorter|less/i.test(m.groups.way ?? "") ? -1 : 1);
    if (it?.allDay && !it.every && n) return { do: "move", event: it, lastDay: plus(it.end, n - 1) };
  }

  // ── Asked about one of them ──
  for (const [edge, form] of LEAVE) if ((m = form.exec(ask))) {
    const [one] = m[1] ? coming(m[1]).filter(e => edge === "end" || e.start > now) : just ? [just] : []; if (!one || !m[1] && !one.allDay) continue;
    const last = one.allDay ? plus(one.end, -1) : one.end, at = edge === "start" ? one.start : last; return tell(`${one.title} ${edge === "start" ? "starts" : "ends"} ${dayName(at, now)}${one.allDay ? "" : ` at ${clockWords(at)}`}.`, one);
  }
  if ((m = HOW_LONG.exec(ask) ?? HOW_MANY.exec(ask))) { const [one] = /^(?:it|that)$/i.test(m[1]) ? [] : coming(m[1]); if (one && /\b(?:my|our|the|i|we)\b/i.test(ask) && !/^(?:flight|drive|movie|war|river|wall|day|year)s?$/i.test(m[1])) return tell(aboutReply([one], { tell: "long", what: m[1] }, now), one); }
  for (const [what, form] of HOURS) if ((m = form.exec(ask))) {
    const name = m.groups.verb ? "work" : m[1], at = m.groups.day ? day(m.groups.day) : null, those = name ? coming(name).filter(e => !m.groups.verb || !/\b(?:off|no|after|from home)\b/i.test(e.title)) : []; if (m.groups.day && !at || !name || /^(?:it|that|this|the (?:sun|moon))$/i.test(name) || !those.length) continue;
    const hits = those.filter(e => !at || same(e.start, at)); return hits.length ? tell(aboutReply([hits[0]].map(e => (at ? { ...e, every: null } : e)), { tell: what, what: name }, now), hits[0]) : tell(`${cap(name)} is not on your calendar ${dayName(at, now)}. The next time is ${dayName(those[0].start, now)}, ${timeWords(those[0])}.`, those[0]);
  }
  if ((m = LAST.exec(ask))) { const gone = events.filter(e => e.end <= now && isCalled(e.title, m[1])), next = coming(m[1])[0]; if (!gone.length && next) return tell(`I find no ${next.title.toLowerCase() === m[1].toLowerCase() ? m[1] : next.title} on your calendar before today. The next one is ${dayName(next.start, now)}${next.allDay ? "" : `, ${timeWords(next)}`}.`, next); }

  // ── Free time, and things at the same time ──
  if (ANYTHING.test(ask)) { const span = spanIn(ask.replace(ANYTHING, ""), now); if (span) return { do: "look", span }; }
  // "What am i doing on easter", "am i free on thanksgiving".
  if (/^(?:what|do|am|are|is|anything|have)\b/i.test(ask) && (m = ON_FEAST.exec(ask))) { const day = feast(m[1], "", "", now), got = day && parseCalendarAsk(ask.replace(m[0], ` ${day}`), now, events); if (/^(?:look|free|slots)$/.test(got?.do ?? "")) return got; }
  const busy = (from, to, but = () => true) => within(events, from, to).filter(e => !e.free && but(e));
  if ((m = FREE.exec(ask))) {
    const span = m.groups.when ? spanIn(m.groups.when, now) : { from: dayStart(now), to: plus(now, 60), label: "" }, part = m.groups.part.toLowerCase(); if (!span || span.point) return null;
    for (let at = dayStart(span.from); at < span.to; at = plus(at, 1)) {
      if (part === "weekend" && at.getDay() !== 6 || DAYS.includes(part) && DAYS[at.getDay()] !== part) continue;
      const [a, b] = PART[part] ?? [0, 24], from = new Date(+at + a * 36e5), to = part === "weekend" ? plus(at, 2) : new Date(+at + b * 36e5); if (from <= now && (a || part === "day")) continue;
      if (!busy(from, to, e => !e.allDay || e.end - e.start > 30 * 36e5).length) { const then = part === "weekend" ? at - monday(now) < 7 * 864e5 ? "this weekend" : `the weekend of ${cap(MONTHS[at.getMonth()])} ${at.getDate()}` : `${dayName(at, now)}${PART[part] ? ` ${part}` : ""}`.replace(/^today evening|^today night/, "this evening").replace(/^today /, "this "), rest = PART[part] ? busy(at, from).filter(e => !e.allDay).at(-1) : null; return tell(`${cap(then)}. Nothing is on your calendar then${rest && +rest.end > +from - 2 * 36e5 ? `; ${rest.title} ends at ${clockWords(rest.end)}` : ""}.`); }
    }
    return tell(`There is no free ${part}${span.label ? ` ${span.label}` : " in the next two months"} on your calendar.`);
  }
  if (OFF.test(ask)) {
    const work = events.filter(e => e.end > now && /^(?:work|shift|my shift|job|office)\b|\bwork$/i.test(e.title) && !/\b(?:off|no|after)\b/i.test(e.title)), within2 = work.filter(e => e.start < plus(now, 21));
    for (let i = 1; i < 60; i++) { const at = plus(dayStart(now), i), on = busy(at, plus(at, 1)); if (within2.length ? on.some(e => work.includes(e)) : on.some(e => !e.allDay)) continue; const other = on.filter(e => !work.includes(e)); return tell(within2.length ? `${cap(dayName(at, now))}: no work is on your calendar that day.${other.length ? ` You do have ${other.slice(0, 3).map(e => `${e.title}${e.allDay ? "" : ` from ${timeWords(e)}`}`).join(", and ")}.` : ""}` : `Your working days are not on your calendar, so I can't tell. The next day with nothing on it is ${dayName(at, now).replace(/^on /, "")}.`); }
    return null;
  }
  if ((m = CLASH.exec(ask))) {
    const span = m.groups.when ? spanIn(m.groups.when, now) : { from: now, to: plus(now, 31), label: "in the next month" }; if (!span) return null;
    const list = within(events, span.from, span.to).filter(e => !e.allDay && !e.free && e.end > now).sort((a, b) => a.start - b.start), pairs = []; for (const [i, a] of list.entries()) for (const b of list.slice(i + 1)) if (b.start < a.end && b.end > a.start) pairs.push([a, b]);
    return tell(pairs.length ? `${pairs.length === 1 ? "Yes, two things are at the same time" : `Yes, ${pairs.length} times`}:\n${pairs.slice(0, 6).map(([a, b]) => `- ${cap(dayName(a.start, now).replace(/^on /, ""))}: ${a.title} from ${timeWords(a)}, and ${b.title} from ${timeWords(b)}`).join("\n")}` : `No. Nothing on your calendar ${span.label} is at the same time as something else.`);
  }
  return null;
}
/** "It's 3 pm" may be the time now and "it's Friday" today: a correction has an "actually", an "at" or "on", or a date. */
const means = (said, all) => /^(?:at|on) |^(?:next|the \d|tomorrow)|^[a-z]{3,9} \d{1,2}(?:st|nd|rd|th)?\b/i.test(said) || /^\W*(?:no|actually|sorry|wait|oh|oops|my bad)\b|\b(?:actually|instead|supposed to be|not .{1,30}|should be|(?:it's|it is|its) (?:at|on) .+)$/i.test(all);
/** One day of a row on another day, at the hour that was said or at its own. */
function placed(one, day, clock, now) {
  const at = clock ? readWhen(`at ${clock}`, now)?.start : one.start, was = one.start.getHours() * 60 + one.start.getMinutes(); let minutes = at ? at.getHours() * 60 + at.getMinutes() : was;
  // "Move yoga to 7" stays in the half of the day it is in.
  if (clock && !/[ap]\.?m|noon|midnight/i.test(clock) && Math.abs((minutes + 720) % 1440 - was) < Math.abs(minutes - was)) minutes = (minutes + 720) % 1440;
  const start = one.allDay && !clock ? day : new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes), allDay = one.allDay && !clock;
  return { start, end: new Date(+start + (one.allDay && clock ? 36e5 : one.end - one.start)), allDay, exact: !allDay, dayOnly: allDay };
}
