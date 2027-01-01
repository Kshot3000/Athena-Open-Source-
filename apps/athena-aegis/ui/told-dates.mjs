/**
 * TOLD-DATES-1: days told in passing in this chat.
 *
 * "I have a chem midterm on the 14th and a history paper due the 19th" went to
 * her small model, and so did "how many days until the midterm" after it. Here
 * such a sentence is read into names and days, answered with the days worked
 * out, and the next questions are answered from it. Nothing is written down
 * unless the owner says so: "put them on my calendar", or "yes".
 */
import { kept } from "./kept-pattern.mjs";
import { daysIn } from "./before-due.mjs";
import { parseCalendarRequest } from "./calendar-source.mjs";

const WEEK = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"], MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const CLOCK = "(?: (?:at|from) \\d{1,2}(?::\\d{2})? ?(?:am|pm|a\\.m\\.|p\\.m\\.|o'clock)?(?: (?:to|until|-) \\d{1,2}(?::\\d{2})? ?(?:am|pm)?)?| at (?:noon|midnight))?";
const DAY = `(?:(?:on |every |each |next |this |this coming |on the |the |by )*(?:(?:mon|tues|wednes|thurs|fri|satur|sun)days?|\\d{1,2}(?:st|nd|rd|th)(?: of ${MONTH})?|${MONTH}\\.? \\d{1,2}(?:st|nd|rd|th)?(?:,? \\d{4})?|\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?)(?: (?:mornings?|afternoons?|evenings?|nights?))?|tomorrow)`;
const LEAD = /^(?:(?:ok|okay|so|well|athena|hey|hi|also|and|oh|um|uh|btw|by the way|fyi|remember(?: that)?)[, ]+)+/i;
const WHO = "(?:i|we|he|she|they|my [a-z]+|our [a-z]+|[a-z]+)", HAVE = `(?:(${WHO})(?: have| has|'ve got| have got| has got|'s got| got) )`;
const NOT = /^(?:to|no|not|a lot|lots?|feeling|bit|few|couple|hard time|a feeling|some|nothing|a bunch|plenty|one|it|that|this|what|when|how|who|where|why|there|off|a question|time|a headache|a cold|the day)\b|\b(?:is|are|was|were|not|no|if|because|but|off|closed|open|free|going|coming|went|broke|until|since|idea|dream|fever|know|need|what|which)\b/i;
const QUESTION = /^(?:take a note|note|make a note|write down|remember|what|when|how|who|where|why|which|is|are|do|does|did|can|could|will|would|should|remind|put|add|set|show|tell|move|cancel|delete|make|open|play|wake|schedule|book|find|if)\b/i;
const upper = text => text.charAt(0).toUpperCase() + text.slice(1), start = (date, plus = 0) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + plus);
const clean = text => String(text ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim().replace(/[?!.]+$/, "").replace(LEAD, "");
const stems = text => text.toLowerCase().replace(/'s\b/g, "").match(/[a-z]{2,}|\d+/g)?.filter(word => !/^(?:the|my|our|his|her|their|an|of|for|due|date|day|is|on|in|at|to|next)$/.test(word)).map(word => word.replace(/(?<=[a-z]{3})s$/, "")) ?? [];
const long = date => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(date);

/** The next time it comes round. */
function next(item, now) {
  if (!item.every) return item.start;
  const at = item.start; for (let plus = 0; plus < 8; plus++) { const day = start(now, plus), when = new Date(day.getFullYear(), day.getMonth(), day.getDate(), at.getHours(), at.getMinutes()); if (item.every.days.includes(day.getDay()) && (when > now || item.allDay && plus === 0)) return when; } return at;
}
const gap = (date, now) => { const days = Math.round((start(date) - start(now)) / 864e5); return days < 0 ? "that day has gone by" : days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`; };
const clock = item => item.allDay ? "" : ` at ${new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(item.start)}`;
const line = (item, now) => item.every ? `${upper(item.say)}: every ${item.every.days.map(day => upper(WEEK[day])).join(" and ")}${clock(item)}, next ${gap(next(item, now), now)}` : `${upper(item.say)}${item.due ? " due" : ""}: ${long(item.start)}${clock(item)}, ${gap(item.start, now)}`;

/** @returns {{name: string, who: string, say: string, day: string, due: boolean, start: Date, allDay: boolean, every: object|null}[]} the things with a day in one sentence */
export function datesIn(sentence, now = new Date()) {
  const said = clean(sentence); if (!said || said.length > 200 || /[\n?]/.test(String(sentence).trim()) || QUESTION.test(said)) return [];
  const out = []; let who = "", led = false;
  for (const part of said.split(/,? and (?=(?:(?:an?|the|my|our|his|her|their) )?[a-z][a-z' ]{1,40}? (?:is |are |on |due |every |next |this |the |tomorrow|[a-z]+days?\b|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)))|, (?=(?:an?|the|my|our) )/i)) {
    const had = kept(`^${HAVE}?(?:(an?|the|my|our|his|her|their|another) )?([a-z][a-z' ]{1,40}?)((?: (?:is|are))?(?: (?:due|coming up|scheduled|set|happening))?) (${DAY})(${CLOCK})$`, "i").exec(part.trim()); if (!had) return [];
    const [, holder, article, name, verb, day, hour] = had; if (holder) { who = /^(?:i|we)$/i.test(holder) ? "" : holder; led = true; }
    // "Dinner Friday" alone says too little: somebody has it, or it is on that day.
    if (!led && !/ (?:is|are|due)/i.test(verb) || NOT.test(name) || holder && /^(?:it|that|this|who|what|nobody|everyone|store|shop)$/i.test(holder)) return [];
    const asked = parseCalendarRequest(`put ${name} on my calendar ${/^(?:mon|tues|wednes|thurs|fri|satur|sun)days\b/i.test(day) ? `every ${day.replace(/days\b/i, "day")}` : /^on .*days\b/i.test(day) ? `every ${day.replace(/^on /i, "").replace(/days\b/i, "day")}` : /^(?:\d|the )/.test(day) ? `on ${day}` : day.replace(/^by /i, "on ")}${hour}`, now);
    if (asked?.do !== "add" || !asked.when) return [];
    const due = / due/i.test(verb), owner = who && !/^(?:he|she|they)$/i.test(who) ? who : "", plain = name.replace(/^(?:an?|the) /i, "").trim();
    out.push({ name: plain, who: owner, say: owner ? `${upper(owner.replace(/^my /i, "your "))}'s ${plain}` : /^(?:my|our)$/i.test(article ?? "") && /'s /.test(name) ? `your ${plain}` : article && /^(?:his|her|their)$/i.test(article) ? `${article.toLowerCase()} ${plain}` : plain, day: `${day}${hour}`, due, start: new Date(asked.when.start), allDay: asked.when.allDay, every: asked.every?.unit === "week" && asked.every.step === 1 ? { days: asked.every.days } : null });
    if (asked.every && !out.at(-1).every) return [];
  }
  return out;
}
/** All that was told in the chat, the newest first; what was said again stands as it was said last. */
function told(asks, now) {
  const all = []; for (const ask of asks.slice(-12).reverse()) for (const item of datesIn(ask, now)) if (!all.some(each => each.name.toLowerCase() === item.name.toLowerCase() && each.who === item.who)) all.push(item);
  return all;
}
const named = (items, words) => { const asked = stems(words); return asked.length ? items.filter(item => { const own = stems(`${item.who} ${item.name}`); return asked.every(word => own.includes(word)); }) : []; };
const EXAM = /\b(?:study|studying|review|reviewing|revise|cram|flash ?cards?|notes)\b/i, WRITE = /\b(?:writ\w+|outline|draft|research|print|turn|hand|submit)\b/i, NUMBER = { a: 1, an: 1, one: 1, the: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, "a couple of": 2, "a few": 3 };
const BEFORE = /^(?:(?:and|so|please|can you|could you) )*remind me (?:(?:to|about) (.{2,80}?) )?(?:(a couple of|a few|an?|one|two|three|four|five|six|seven|\d{1,2}) (days?|weeks?)|the (day|night|evening)) (?:before|ahead|early)(?:hand)?(?: (?:(?:it|that|this|them|each|both)|(?:the |my |our )?([a-z][a-z' ]{2,40}?)))?(?: (?:to|about) (.{2,80}))?$/i;

/** The ones an errand is for: by a shared word, or "study" for the exam and "write" for the paper. */
function about(items, words, errand) {
  const by = items.filter(item => stems(item.name).some(word => words.includes(word))); if (by.length) return by;
  return EXAM.test(errand) ? items.filter(item => /\b(?:midterm|exam|test|quiz|final|finals|sat|act|bar)\b/i.test(item.name)) : WRITE.test(errand) ? items.filter(item => item.due || /\b(?:paper|essay|report|form|application)\b/i.test(item.name)) : [];
}
/**
 * @param {string[]} asks what the owner said before in this chat, oldest first
 * @param {{late?: boolean, lastAnswer?: string, lastAsk?: string}} o lastAsk: the sentence right before, which `asks` leaves out when a tool took it; late: every tool had its turn, so the sentence that tells of the days is answered too
 * @returns {{answer: string}|{parts: string[]}|{remind: {text: string, due: Date}}|null} `parts` are whole orders for the calendar
 */
export function toldDate(raw, asks = [], now = new Date(), { late = false, lastAnswer = "", lastAsk = asks.at(-1) ?? "" } = {}) {
  const said = clean(raw); if (!said || said.length > 200) return null;
  if (late) {
    const items = datesIn(raw, now).filter(item => item.every || start(item.start) >= start(now)); if (!items.length) return null;
    // "I have chemo on Monday", "a first date on Friday": one such thing is told to somebody, not to a calendar.
    if (items.length < 2 && !items[0].due && !items[0].every && !/\b(?:midterm|exam|test|quiz|final|finals|deadline)\b/i.test(items[0].name) || items.some(item => /\b(?:chemo\w*|surgery|funeral|biopsy|scan|court|hearing|radiation|wake|memorial)\b/i.test(item.name))) return null;
    return { answer: `${items.length > 1 ? items.map(item => `- ${line(item, now)}`).join("\n") : `${line(items[0], now)}.`}\n\nShall I put ${items.length > 1 ? "them" : "it"} on your calendar?` };
  }
  const items = told(asks, now); let far;
  if ((far = /^(?:so )?how (?:many (?:more )?(days|weeks)|long|far|soon)(?: away| off)?(?: is| are| until| till)+ (?:it|that|then)(?: away| from now| off)?$/i.exec(said)) && !datesIn(lastAsk, now).length) {
    const days = daysIn(lastAnswer, now); if (days.length !== 1) return null; const gone = Math.round((days[0].date - start(now)) / 864e5), weeks = Math.floor(gone / 7), count = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`; if (gone < 1) return null;
    return { answer: `**${/weeks/i.test(far[1] ?? "") && weeks ? `${count(weeks, "week")}${gone % 7 ? ` and ${count(gone % 7, "day")}` : ""}` : count(gone, "day")}**, until ${long(days[0].date)}.` };
  }
  if (!items.length) return null;
  const last = datesIn(lastAsk, now), fresh = last.length > 0; let m;
  // The one the sentence before was about: "when is the paper due", and now "remind me the day before".
  const spoken = stems(clean(lastAsk ?? "")), lately = fresh ? last : about(items, spoken, clean(lastAsk ?? ""));
  if (fresh && /^(?:yes|yep|yeah|sure|ok|okay|please|please do|go ahead|do it|do that)(?:,? (?:please|do|do it|do that|go ahead|athena|thanks|thank you))*$/i.test(said) || /^(?:(?:yes|yeah|sure|ok|please),? )?(?:put|add|write|save) (?:it|them|that|those|both|all of (?:it|them)|these)(?: all| both)? (?:on|to|in|into) (?:my|the|our) calendar(?: please)?$/i.test(said)) {
    const these = fresh ? last : /\b(?:it|that)\b/i.test(said) && lately.length ? lately.slice(0, 1) : [...items].reverse();
    return { parts: these.map(item => `put ${item.who ? `${item.who.replace(/^my /i, "")}'s ` : ""}${item.name}${item.due ? " due" : ""} on my calendar ${item.every ? `every ${item.every.days.map(day => upper(WEEK[day])).join(" and ")}` : `on ${new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" }).format(item.start)}`}${item.allDay ? "" : ` at ${new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(item.start)}`}`) };
  }
  if (fresh && /^(?:no|nope|no thanks|no thank you|not now|don't|no need)(?:,? (?:thanks|thank you|please))?$/i.test(said)) return { answer: "All right. I know them as long as we are in this chat." };
  // "Yes, remind me" to the offer of the calendar: at 9 that morning, or an hour before it begins.
  if (fresh && last.length === 1 && /^(?:(?:yes|yep|yeah|sure|ok|okay|no|please|just|and|can you|could you|rather),? )*remind me(?: (?:of|about) (?:it|that|this))?(?: (?:then|instead|please|that day|that morning|on that day|too|when it(?:'s| is) due))*$/i.test(said)) {
    const day = next(last[0], now), due = last[0].allDay ? new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9) : new Date(day.getTime() - 3_600_000), text = `${last[0].say}${last[0].due ? " due" : ""}${last[0].allDay ? "" : ` (${clock(last[0]).trim()})`}`;
    return due <= now ? { answer: `${upper(last[0].say)} is ${start(day).getTime() === start(now).getTime() ? "today" : long(day)}, so tell me an hour, such as “remind me at 5”.` } : { remind: { text, due } };
  }
  if ((m = BEFORE.exec(said))) {
    const errand = (m[1] ?? m[6] ?? "").trim(), n = m[4] ? 1 : NUMBER[m[2].toLowerCase()] ?? Number(m[2]), week = /^w/i.test(m[3] ?? "");
    const pool = m[5] ? named(items, m[5]) : items, fits = about(pool, stems(errand), errand), from = fits.length ? fits : m[5] ? pool : lately;
    if (!from.length) return null;
    if (from.length > 1) return { answer: `Before which one: ${from.slice(0, 4).map(item => `“${item.say}” on ${long(next(item, now))}`).join(" or ")}?` };
    const day = next(from[0], now), due = new Date(day.getFullYear(), day.getMonth(), day.getDate() - n * (week ? 7 : 1), /night|evening/i.test(m[4] ?? "") ? 19 : 9), when = `${long(day)}${clock(from[0])}`;
    return due <= now ? { answer: `${upper(from[0].say)} is ${when}, so that time has gone by already. Tell me another one, such as “remind me tomorrow at 9”.` } : { remind: { text: errand ? `${errand} (${from[0].name}${from[0].due ? " due" : ""}, ${when})` : `${from[0].say}${from[0].due ? " due" : ""} (${when})`, due } };
  }
  if ((m = /^(?:when(?:'s| is| are)|what day is) (?:(?:my|the|our|his|her|their) )?(.{2,40}?)(?: due| again| this week| next)?$/i.exec(said) ?? /^(?:and )?(?:what about|how about|and) (?:(?:my|the|our|his|her|their) )?(.{2,40}?)$/i.exec(said))) {
    const hit = /^(?:it|that)$/i.test(m[1]) && fresh && last.length === 1 ? last : named(items, m[1]); if (!hit.length || hit.length > 1 && /^(?:and|what about|how about)/i.test(said)) return null;
    return { answer: `${hit.map(item => line(item, now)).join(". ")}.` };
  }
  if ((m = /^(?:so )?how (?:many (?:more )?(days|weeks|months)|long|far(?: away| off)?|soon|much longer)(?: is it| are there| is| are| do i have| have i got)?(?: left| away| more)?(?: until| till| til| to| before| for)? ?(?:(?:my|the|our|his|her|their) )?(.{2,40}?)(?: is| is due| away)?$/i.exec(said))) {
    const hit = /^(?:it|that|then)$/i.test(m[2]) && fresh && last.length === 1 ? last : named(items, m[2]); if (hit.length !== 1) return null;
    const day = next(hit[0], now), days = Math.round((start(day) - start(now)) / 864e5), weeks = Math.floor(days / 7), rest = days % 7, count = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;
    return { answer: days < 1 ? `It is today: ${hit[0].say}.` : `${/weeks/i.test(m[1] ?? "") && weeks ? `**${count(weeks, "week")}${rest ? ` and ${count(rest, "day")}` : ""}**` : `**${count(days, "day")}**`} until ${hit[0].who || /^(?:his|her|their|your) /.test(hit[0].say) ? hit[0].say : `the ${hit[0].say}`}, ${long(day)}${clock(hit[0])}.` };
  }
  if ((m = /^(?:so )?what(?:'s| does| do| is) (?:(?:my|our) )?([a-z]+)(?: have| got| doing)?(?: on| going on| coming up| planned)?(?: (?:this|next|the) week| again| coming up)?$/i.exec(said))) {
    const mine = items.filter(item => item.who.toLowerCase().replace(/^(?:my|our) /, "") === m[1].toLowerCase()).sort((a, b) => next(a, now) - next(b, now)); if (!mine.length) return null;
    return { answer: mine.map(item => `- ${line(item, now)}`).join("\n") };
  }
  return null;
}

/** "It's next Thursday at 2:15 with Dr. Patel", right after she could not find the doctor's appointment: the whole order, or "". */
export function foundNow(raw, answer) {
  const lost = /^I can't find “([^”]{2,60})” on your calendar/.exec(String(answer ?? "")), said = lost && /^(?:no,? |oh,? |well,? )?(?:it'?s|it is|that'?s|its)(?: on| actually)? (.{3,80})$/i.exec(clean(raw)); if (!said || !new RegExp(DAY, "i").test(said[1])) return "";
  return `I have a ${lost[1].replace(/^(?:my|the|an?) /i, "")} ${said[1]}`;
}
