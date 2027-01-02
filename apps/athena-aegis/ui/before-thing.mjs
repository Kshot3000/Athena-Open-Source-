/**
 * REMIND-BEFORE-1: a reminder set against something else. "Remind me an hour
 * before my flight tomorrow at 7am" rang at seven, with the plane leaving: the
 * seven was read as the time of the reminder. Here the amount and the time of
 * the thing are read apart, and the one is taken from the other. The time is
 * the one that was said, else the one on the calendar, and when neither is
 * there she asks for it ("What time is your meeting tomorrow?").
 *
 * Pure logic: it hands back the command the reminder parser gives, for the same
 * door (handleReminderCommand), and says the day and the hour it understood, so
 * a misreading shows at once. Null for everything else.
 */
import { kept, RegExp } from "./kept-pattern.mjs";
import { LEAD, TAIL, eventCalled } from "./calendar-change.mjs";
import { parseEntryAsk } from "./calendar-add.mjs";
import { dayStart, glue, hasDay, parseCalendarRequest, readWhen, sameDay } from "./calendar-source.mjs";
import { DAY, SPAN, digitClocks, isWhole, resolveTime, spanMs } from "./reminder-times.mjs";
import { headOf } from "./remind-about.mjs";
import { toYou } from "./remind-ask.mjs";

const MIN = 60_000, flat = text => String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
const COUNTED = `(?:(?:about|around|at least|like) )?(?:${SPAN}|a few (?:minutes|hours|days)|half (?:an )?hour|(?:a )?quarter (?:of an )?hour|\\d{1,2}h)`, AMOUNT = `(?:${COUNTED}|the (?:day|night|evening|morning|week))`;
const REMIND = "(?:please )?(?:(?:remind|tell|warn|alert|notify|ping|nudge|buzz) me|let me know|(?:(?:set|make|create|add|give|get)(?: me)?|i need|i want) (?:an? )?(?:quick |new )?(?:reminder|heads[ -]?up|warning|notice|nudge|notification)(?: for)?)";
const ORDER = new RegExp(`^(?:(${REMIND})|(wake me(?: up)?|get me up)|((?:set|make|create|add|give me)(?: me)? (?:an?|my) alarm(?: for)?)),? (.+)$`, "i");
const DAY_FIRST = "(?:(today|tonight|tomorrow(?: (?:morning|afternoon|evening|night))?|(?:on |next |this )?(?:mon|tues|wednes|thurs|fri|satur|sun)day),? )?";
const BEFORE = "(?:before|ahead of|prior to)";
/** "An hour before my flight to pack", "to pack an hour before my flight", "about my flight an hour before". */
const FIRST = new RegExp(`^${DAY_FIRST}(?:(${AMOUNT}) )?${BEFORE} (.{1,120})$`, "i");
const LAST = new RegExp(`^${DAY_FIRST}(?:(to|about|that|of) )(.{2,120}?),? (?:(${AMOUNT}) )?${BEFORE} (.{1,120})$`, "i");
const ABOUT = new RegExp(`^${DAY_FIRST}(?:(?:about|of|for) )?(.{2,120}?),? (${AMOUNT}) (?:before(?:hand)?|ahead(?: of time)?|early|earlier|in advance)(?: (?:it|that)(?: (?:starts|begins|is))?)?$`, "i");
/** "My meeting is at 4, remind me 15 minutes before to print the slides". */
const AFTER = new RegExp(`^(${AMOUNT}) (?:before(?:hand)?|ahead(?: of time)?|early|earlier|in advance)(?: (?:it|that|then)(?: (?:starts|begins|is))?)?(?: (?:to|that|about) (.{2,120}))?$`, "i");

/** What is no thing with a time of its own: "before it rains", "before that". */
const IT = /^(?:to|about|of|it|that|this|then|them|he|she|they|you|someone|somebody|anyone|due|the (?:date|time)|long|too|i|we)\b/i;
/** The sky has its own hours (sky-reminders), and a timer or an alarm its own list. */
const ELSEWHERE = /\b(?:sun(?:rise|set|down|up)|moon(?:rise|set)?|dawn|dusk|dark|eclipse|solstice|timer|alarm|reminder|weekend|end of)\b/i;
const MOMENT = /^(?:my |the )?(breakfast|lunch|dinner|supper|bed)(?: ?time)?$/i, STARTS_AT = /^(?:my |the )?(work|school)$/i;
const RUNS = /^(.{2,60}?) (starts?|begins?|leaves?|opens?|closes?|ends?|departs?|arrives?|lands?|boards?|kicks off|finish(?:es)?|is(?: due| over| on)?|are(?: due)?|expires?|goes)$/i;
const I_DO = /^(?:i|we)(?:'m| am| are|'re)? (?:have to |need to |gotta |got to |must |should |will )?(leave|leaving|go|going|start|starting|head out|meet .{2,40}|get (?:up|going))$/i;
/** "My flight to Rome" is one thing, "my flight to pack" is two. */
const TRAVEL = /\b(?:flight|train|bus|ferry|trip|drive|ride|visit|journey|tour|plane|cruise|transfer|move)$/i, DOING = /^(?:be|get|go|pack|check|leave|call|text|email|bring|take|print|charge|buy|grab|find|make|put|send|do|eat|drink|wake|feed|turn|start|stop|order|book|ask|tell|finish|prepare|clean|wash|iron|wear|pick|drop|head|look|study|review|read|write|set|lock|pay|stretch|shower|rest|sleep|walk|download|confirm|cancel|refill|water|have|see)\b/i;
/** At nine at night there is no dentist: a bare hour that has gone by today is tomorrow's then. */
const BY_DAY = /\b(?:work|school|meeting|appointment|interview|dentist|doctor|class|exam|test|standup|stand-up|court|haircut|checkup)\b/i;
/** "Add the dentist tomorrow at 3 and remind me": two orders (see addThenRemind), no fact. */
const ORDERS = /^(?:add|put|schedule|pencil in|book|set|create|make|move|push|cancel|block off|block out|start|open|play|show|send|write|call|text|email)\b/i;
const HOLIDAY = /^(.*?)\s*\b(?:on )?((?:christmas|new year's?)(?: (?:eve|day))?|halloween|thanksgiving|valentine's day|mother's day|father's day)$/i;

const clockWords = date => new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(date), dayWords = date => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(date);
const whenWords = ({ start, allDay }) => `${dayWords(start)}${allDay ? "" : ` at ${clockWords(start)}`}`, cap = text => text[0].toUpperCase() + text.slice(1);
const bareName = text => flat(text).replace(/^(?:my|the|our|an?|this|that)(?: |$)/i, "");
const tidy = text => digitClocks(glue(flat(text)).replace(/\b(\d{1,2}) ?o'? ?clock\b/gi, "$1:00")).replace(/\b(?:at |@ ?)?(half past|quarter past|quarter to) (\d{1,2})\b/gi, (all, part, hour) => digitClocks(`at ${part} ${hour}`)).replace(/_/g, " ");

/** The amount as { ms } or, for days and weeks, { days, evening }. */
function amountOf(said) {
  const text = flat(said).toLowerCase().replace(/^(?:about|around|at least|like) /, "");
  if (/^the /.test(text)) return { days: /week/.test(text) ? 7 : 1, evening: /night|evening/.test(text) };
  const few = /^a few (minute|hour|day)/.exec(text); if (few) return few[1] === "day" ? { days: 3 } : { ms: few[1] === "hour" ? 180 * MIN : 5 * MIN };
  if (/quarter/.test(text)) return { ms: 15 * MIN };
  if (/^half (?:an )?hour/.test(text)) return { ms: 30 * MIN };
  const ms = /^\d+h$/.test(text) ? parseInt(text, 10) * 60 * MIN : spanMs(text); if (!(ms > 0)) return null;
  return /\b(?:days?|weeks?)\b/.test(text) && !/hour|hr|min|sec/.test(text) ? { days: Math.max(1, Math.round(ms / DAY)) } : { ms };
}

/** What the words after "before" say about the time: { name, start, allDay, day, clock }. `day` and `clock` tell what was said. */
function timeOf(thing, now) {
  const said = tidy(thing);
  // "5" and "5:30" alone are clocks here, as in "10 minutes before 5".
  if (/^(?:at )?\d{1,2}(?::[0-5]\d)?(?: ?[ap]\.?m\.?)?$/i.test(said) || /^(?:noon|midday|midnight)$/i.test(said)) { const due = resolveTime(/^\d/.test(said) ? `at ${said}` : said.replace(/^(?=noon|mid)/i, "at "), now).due; return due ? { name: "", start: new Date(due), allDay: false, clock: true, day: false } : null; }
  const holiday = HOLIDAY.exec(said), feast = holiday && resolveTime(`on ${holiday[2]}`, now).due;
  if (feast) return { name: bareName(holiday[1]) || holiday[2], start: dayStart(new Date(feast)), allDay: true, clock: false, day: true, feast: true };
  const when = readWhen(said, now); if (!when) return null;
  const day = !!hasDay(said, now);
  let start = when.start;
  if (when.near && !day && BY_DAY.test(when.rest) && start.getHours() >= 19 && sameDay(start, now)) start = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1, start.getHours() - 12, start.getMinutes());
  const clock = !when.allDay && !when.guessed;
  return { name: flat(when.rest), start: clock ? start : dayStart(when.day ?? start), allDay: !clock, clock, day };
}

/** The thing before which she speaks up: { title, start, allDay } with its time, { ask } without one, or null. */
function thingOf(said, { events, now, just, days, sure }) {
  if (IT.test(said) && !I_DO.test(timeOf(said, now)?.name ?? "") || ELSEWHERE.test(said)) return null;
  const when = timeOf(said, now), moment = MOMENT.exec(said);
  const found = eventCalled(said, events, now, just, when?.clock ? when.start : null);
  if (found && !(moment && !sameDay(found.start, now))) {
    if (days || !found.allDay) return { title: found.title, start: found.start, allDay: found.allDay, named: true, event: true };
    if (!when?.clock) return { ask: `${said}${when?.day ? "" : ` on ${found.start.toLocaleDateString("en-US", { month: "long", day: "numeric" })}`}` };
  }
  if (moment && !days) { const due = resolveTime(/bed/i.test(moment[1]) ? "at bedtime" : `at ${moment[1].toLowerCase()}`, now).due; return due ? { title: moment[1].toLowerCase(), start: new Date(due), allDay: false, usual: true } : null; }
  const name = when ? when.name : said, i = I_DO.exec(name), title = i ? i[1] : (RUNS.test(name) ? name : bareName(name)) || (when?.clock ? clockWords(when.start) : "");
  if (when && (days ? when.day : when.clock)) return { title: title || dayWords(when.start), start: when.start, allDay: !when.clock, named: !!bareName(name), feast: when.feast };
  // Without an hour she asks for it, but only about something that surely has one.
  if (i || !bareName(name) || isWhole(`before ${said}`) && !sure || said.length > 70 || /[.;:!?]|\b(?:and|if|when|because|so)\b/i.test(said)) return null;
  return { ask: said };
}

/** The words after "before", split into the thing and what is to be done: "my flight at 7 | pack". */
function splitThing(said, world) {
  const { events, now, just } = world, parts = [{ thing: said, errand: "" }];
  if (eventCalled(said, events, now, just)) return parts[0];
  const joints = [...said.matchAll(/,? (?:to|that|about) /gi)], timed = text => { const when = timeOf(text, now); return when && (when.clock || when.day); };
  for (const m of joints) {
    const thing = said.slice(0, m.index), errand = said.slice(m.index + m[0].length);
    if (timed(thing) || MOMENT.test(thing) || STARTS_AT.test(thing) || !timed(errand) && (eventCalled(thing, events, now, just) || !TRAVEL.test(thing) || !/ to $/i.test(m[0]) || DOING.test(errand))) return { thing, errand };
  }
  return parts[0];
}

/** Without an amount: an hour, or less when the hour has gone by. */
function gapFor(amount, start, now) { return amount?.ms ?? [60, 30, 15, 10, 5].map(n => n * MIN).find(ms => start - ms > now) ?? 60 * MIN; }

/**
 * `{ action: "set", text, due }` for the reminders, `{ reply }` when that time has gone by,
 * `open` on it when only the hour (or the day) of the thing is missing, or null.
 * @param {{ start: Date, title: string, allDay: boolean }[]} events what the calendar holds
 * @param {object|null} just what her last answer put there
 * @param {(words: string) => boolean} taken the words before "remind me" are an errand of the app's own
 */
export function beforeThing(text, events = [], now = new Date(), just = null, { taken = () => false } = {}) {
  const said = flat(text).replace(/[?.!\s]+$/, "").replace(LEAD, "").replace(TAIL, "");
  if (!said || said.length > 260 || !/\b(?:before|ahead|early|earlier|in advance|prior)/i.test(said) || /\b(?:every|each|daily|weekly|monthly)\b/i.test(said)) return null;
  const m = ORDER.exec(said), world = { events, now, just };
  let verb = "remind me", amount = null, thing = "", errand = "", sure = false, telling = false;
  if (m) {
    const plain = /^(?:please )?remind me$/i.test(m[1] ?? "") || /reminder/i.test(m[1] ?? ""), body = m[4]; if (m[2]) verb = "wake me up"; else if (m[3]) verb = "set an alarm for";
    const first = FIRST.exec(body), last = !first && LAST.exec(body), about = !first && !last && ABOUT.exec(body); let day = "";
    if (first) { day = first[1]; amount = first[2]; ({ thing, errand } = splitThing(first[3], world)); }
    else if (last) { [, day, , errand, amount, thing] = last; }
    else if (about) { [, day, thing, amount] = about; }
    else return null;
    if (!amount && !plain) return null;
    // "Tell me about the week before the crash" is for her to tell.
    telling = /^(?:please )?(?:tell me|let me know)/i.test(m[1] ?? ""); if (telling && !kept(`^${COUNTED}$`, "i").test(amount)) return null;
    // "Cook for an hour before dinner" is how long, and "call Mom at 5 before the show" has its own time.
    if (errand && last && (/\b(?:for|about|least|within|than|every)$/i.test(errand) || !amount && readWhen(tidy(errand), now))) return null;
    if (day && !readWhen(tidy(thing), now)?.day) thing = `${thing} ${day}`; else if (day && !timeOf(thing, now)?.day) thing = `${thing} ${day}`;
    sure = !!amount;
  } else {
    // "My meeting is at 4, remind me 15 minutes before".
    const parts = headOf(said), after = parts && AFTER.exec(parts.tail.replace(/^remind me /i, "")); if (!after || ORDERS.test(parts.lead) || taken(parts.lead)) return null;
    const name = parts.what.replace(/\b(?:is|are|'s)(?: scheduled| set)?(?: (?=at |on |for |from |today|tonight|tomorrow|(?:next |this )?(?:mon|tues|wednes|thurs|fri|satur|sun)day|\d|noon)|$)/i, "").trim();
    [amount, errand, thing, sure] = [after[1], after[2] ?? "", flat(name), true]; if (!readWhen(tidy(thing), now)) return null;
  }
  thing = flat(thing).replace(/[,.\s]+$/, ""); errand = flat(errand).replace(/[,.\s]+$/, "");
  const much = amount ? amountOf(amount) : null; if (amount && !much || thing.length < 1) return null;
  const days = much?.days ?? 0, what = thingOf(thing, { ...world, days, sure }); if (!what) return null;
  if (what.ask) {
    // "Before the party on Friday" without an hour is Friday itself, as it always was.
    if (telling || !amount && (errand || !/^(?:my|the|our) /i.test(thing) || /\b(?:i|we|he|she|they|it)\b/i.test(thing))) return null;
    return { action: "set", text: flat(`${errand} ${thing}`), due: null, reason: "no_time", open: { kind: "reminder", what: errand ? `to ${errand}` : `about ${bareName(thing)}`, before: { verb, amount: amount ? flat(amount) : "", thing: what.ask, errand, days: days > 0 } } };
  }
  if (!amount && !(what.named && (what.event || !what.allDay))) return null;
  const start = new Date(what.start), due = days ? new Date(start.getFullYear(), start.getMonth(), start.getDate() - days, much.evening ? 19 : 9) : new Date(start - gapFor(much, start, now));
  const words = whenWords({ start, allDay: what.allDay }), named = what.named || what.usual || what.feast;
  if (due <= now) return { reply: `${named ? `${cap(what.title)} is ${what.usual ? `at ${clockWords(start)}` : words}` : `That is ${words}`}, so that time has gone by already. Tell me another one, such as “remind me in 10 minutes”.` };
  if (verb === "set an alarm for") return { action: "set", text: "your alarm", due, reason: null };
  if (verb === "wake me up") return { action: "set", text: `wake up${named ? ` (${what.title}, ${words})` : ""}`, due, reason: null };
  // "10 minutes before 5", and nothing else: she asks what for.
  if (!errand && !named) return { action: "set", text: "", due: null, reason: "no_text", said: `${sameDay(due, now) ? "at" : `on ${due.toLocaleDateString("en-US", { month: "long", day: "numeric" })} at`} ${clockWords(due).toLowerCase()}` };
  return { action: "set", text: !errand ? what.usual ? `${what.title} is at ${clockWords(start)}` : what.feast ? `${what.title} is on ${dayWords(start)}` : `${what.title} (${words})` : what.named && !what.usual && !what.feast ? `${errand} (${what.title}, ${words})` : errand, due, reason: null };
}

/** What she asks when the hour is missing. */
export function beforeQuestion({ thing, days }) {
  const starts = STARTS_AT.exec(thing), runs = RUNS.exec(thing), your = toYou(thing).replace(/^an? /i, "").replace(/^(?!your |the |this |that |our |his |her |their |\p{Lu}|\S+'s )/u, "the ");
  if (starts) return `What time does ${starts[1].toLowerCase()} start?`;
  if (runs) return days ? `“${cap(toYou(thing))}”: what day is that?` : `“${cap(toYou(thing))}”: what time is that?`;
  return `What ${days ? "day" : "time"} is ${your}?`;
}
/** The whole order once the hour is said, or "" when the answer is about something else. */
export function completeBefore({ verb, amount, thing, errand, days }, answer, now) {
  const said = tidy(answer).replace(/[.!?]+$/, "").replace(/^(?:(?:um+|uh+|ok|okay|oh|yes|maybe|i think|probably|it(?:'s| is| starts| begins| leaves)?|that(?:'s| is)?|around|about)[, ]+)+/i, "").replace(/(?:,? (?:please|pls|thanks|thank you|i think))+$/i, "").trim(); if (!said || said.length > 50) return "";
  const words = /^\d{1,2}(?::[0-5]\d)?$/.test(said) ? `at ${said}` : said, when = timeOf(`x ${words}`, now) ?? timeOf(words, now);
  if (!when || !/^x?$/.test(when.name) && !when.feast || (days ? !when.day : !when.clock && !when.day)) return "";
  const whole = `${thing} ${words}`;
  return errand ? `${verb} to ${errand} ${amount ? `${amount} ` : ""}before ${whole}` : `${verb} ${amount ? `${amount} ` : ""}before ${whole}`;
}

const AGAIN = /\b(?:every|each|daily|(?:mon|tues|wednes|thurs|fri|satur|sun)days|weekdays|weekends)\b/i, GAP = kept(`\\b(${AMOUNT}) ${BEFORE} (.{1,60}?)(?=$|,| (?:to|that|about|every|each|daily|on (?:mon|tues|wednes|thurs|fri|satur|sun|week)\\w*) ?)`, "i");
/** "Every Monday an hour before my 6pm class" with the hour worked out: "every Monday at 5:00 pm about my class". Everything else stays as it is. */
export function everyBefore(text, now = new Date()) {
  const m = AGAIN.test(text) && /\b(?:remind|wake|tell|alert|notify|ping|nudge|reminder|alarm)\b/i.test(text) ? GAP.exec(text) : null; if (!m) return text;
  const much = amountOf(m[1]), said = tidy(m[2]), noon = dayStart(now, 1); if (!much?.ms) return text;
  // Read for a day that has not begun, so that a bare 5 is the afternoon at any hour of today. Work and school start at eight, as in "before work".
  const usual = MOMENT.exec(said), starts = STARTS_AT.test(said);
  const when = usual || starts ? { start: usual ? new Date(resolveTime(/bed/i.test(usual[1]) ? "at bedtime" : `at ${usual[1].toLowerCase()}`, noon).due) : new Date(noon.getFullYear(), noon.getMonth(), noon.getDate(), 8), rest: "" } : readWhen(/^\d{1,2}(?::\d{2})?$/.test(said) ? `x at ${said}` : /^(?:\d|noon|midnight)/i.test(said) ? `x ${said}` : said, noon); if (!when || when.allDay || when.guessed) return text;
  const at = new Date(when.start - much.ms); if (!sameDay(at, when.start)) return text;
  const name = flat(when.rest).replace(/^x$/, ""), rest = text.slice(m.index + m[0].length), own = /\b(?:to|about|that) /i.test(text.slice(0, m.index)) || /^,? (?:to|that|about) /i.test(rest) || /\b(?:wake|alarm)\b/i.test(text) || !name;
  return `${text.slice(0, m.index)}at ${clockWords(at).toLowerCase()}${own ? rest : /^,? \w/.test(rest) ? `${rest} about ${name}` : ` about ${name}`}`;
}

/** "Remind me a day before and an hour before my flight": two orders, or null. */
export function beforesApart(text, now = new Date()) {
  const said = flat(text).replace(/[?.!\s]+$/, "").replace(LEAD, "").replace(TAIL, ""), piece = `(?:${AMOUNT.replace(SPAN, "(?:\\d{1,3}|an?|one|two|three|half an) ?(?:min(?:ute)?s?|h(?:ou)?rs?|days?|weeks?)")})`;
  const m = kept(`^(remind me) (${piece})( before)?,? and (?:again |also )?(${piece}) (before .+)$`, "i").exec(said);
  if (!m || !m[3] && !(/day|week|night/i.test(m[2]) && /min|h(?:ou)?r/i.test(m[4]))) return null;
  const out = [m[2], m[4]].map(amount => `${m[1]} ${amount} ${m[5]}`), due = out.map(order => beforeThing(order, [], now)?.due);
  return due.every(Boolean) ? out : null;
}

/**
 * "Add the dentist tomorrow at 3 and remind me an hour before" set a reminder
 * and left the calendar empty. Two orders: the entry, and the reminder with its
 * name and hour, so that it stands also where the entry waits for an OK.
 */
export function addThenRemind(text, now = new Date()) {
  const said = flat(text).replace(/[?.!\s]+$/, "").replace(LEAD, "").replace(TAIL, ""), parts = /^(?:add|put|schedule|pencil in)\b/i.test(said) ? headOf(said) : null, after = parts && AFTER.exec(parts.tail.replace(/^remind me /i, "")); if (!after) return null;
  const entry = parseEntryAsk(parts.lead, now) ?? parseCalendarRequest(parts.lead, now), when = entry?.do === "add" && !entry.every && entry.when; if (!when || !entry.title) return null;
  const start = new Date(when.start), day = `on ${start.toLocaleDateString("en-US", { month: "long", day: "numeric" })}`, thing = `${entry.title} ${day}${when.allDay ? "" : ` at ${clockWords(start).toLowerCase()}`}`;
  const order = `remind me ${after[2] ? `to ${after[2]} ` : ""}${after[1]} before ${thing}`; return beforeThing(order, [], now)?.due ? [parts.lead, order] : null;
}
