/**
 * TIMES-REAL-1: reminders and the calendar as they are in real life. "Remind me
 * this Friday at 2", "every weekday at 7:15 except Fridays", "trash day is every
 * Thursday, remind me the night before", "I work Monday to Friday 9 to 5, add it
 * to my calendar", "add movie night Friday at 7 and brunch Sunday at 11". Part of
 * these was written down wrong, part of it was asked back or left to the model.
 *
 * Only the wording changes here: the sentence becomes one that the reminders and
 * the calendar know already, and they still decide and say back what they took.
 * The chat keeps the owner's own words. Fixed rules, English, `now` is given.
 */
import { kept } from "./kept-pattern.mjs";
import { nextDate } from "./named-days.mjs";
import { dayStart, hasDay, leftover, readWhen } from "./calendar-source.mjs";

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"], DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTH = `(?:${MONTHS.join("|")}|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)`, DAY = `(?:${DAYS.join("|")})`, NEAR = `(?:today|tomorrow|tonight|(?:(?:on|this|next) )?${DAY})`;
export const CLOCK = "(?:\\d{1,2}(?::[0-5]\\d)?(?: ?[ap]\\.?m\\b\\.?| o'?clock)?|noon|midnight)";
const MANY = "(?:\\d{1,2}|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve|a couple of|a few)", NTH = "(?:first|second|third|fourth|last|1st|2nd|3rd|4th)";
const flat = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|also|oh|well|um|uh|please|athena)[,.! ]+)*(?:(?:can|could|would|will) you (?:please )?)?(?:please )?/i, TAIL = /(?:,? (?:please|pls|thanks|thank you|for me|ok|okay))*[.!?\s]*$/i;
const named = date => `${MONTHS[date.getMonth()]} ${date.getDate()}`, ofMonth = word => MONTHS.findIndex(name => name.startsWith(word.toLowerCase().slice(0, 3)));
/** The coming one of a month's days: this year's, or next year's once it is over. */
const inMonth = (month, day, now) => { const date = new Date(now.getFullYear(), month, day); return date < dayStart(now) ? new Date(now.getFullYear() + 1, month, day) : date; };
const firstMonday = (month, now, nth = 1) => { const first = inMonth(month, 28, now), at = new Date(first.getFullYear(), month, 1), monday = new Date(first.getFullYear(), month, 1 + (8 - at.getDay()) % 7 + 7 * (nth - 1)); return monday < dayStart(now) ? dayStart(now, 1) : monday; };
const lastMonday = (month, now) => { const end = new Date(inMonth(month, 28, now).getFullYear(), month + 1, 0); return new Date(end.getFullYear(), month, end.getDate() - (end.getDay() + 6) % 7); };
const ORDER = { first: 1, "1st": 1, second: 2, "2nd": 2, third: 3, "3rd": 3, fourth: 4, "4th": 4 };
/** The one day some words name, with nothing left over, or null. */
function dayIn(words, now) { const said = flat(words).replace(/^(?:on|for) /i, ""), when = said && !leftover(said, now) ? readWhen(said, now) : null; return when?.allDay && when.end - when.start < 30 * 36e5 ? when.start : null; }

export const FEAST = "(?:christmas(?: eve| day)?|xmas|new year'?s?(?: eve| day)?|halloween|thanksgiving|black friday|cyber monday|valentine'?s day|(?:st\\.?|saint) patrick'?s day|easter(?: sunday| monday)?|good friday|mother'?s day|father'?s day|labor day|memorial day|veterans day|presidents'? day|columbus day|mlk day|juneteenth|independence day|cinco de mayo)";
const AHEAD = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10, "a couple of": 2, "a few": 3 };
/** "Easter" and "a week before christmas" as a date: her reminders knew some of these days and not the others. */
export function feast(said, many, unit, now) { const day = nextDate(said.replace(/^xmas$/i, "christmas"), now); if (!day) return ""; const back = !unit ? 0 : (AHEAD[many.toLowerCase()] ?? (/^the$/i.test(many) ? 1 : Number(many))) * (/^week/i.test(unit) ? 7 : 1), at = new Date(day.getFullYear(), day.getMonth(), day.getDate() - back); return at < dayStart(now) ? "" : `on ${named(at)}`; }

// ── A reminder's own words ──────────────────────────────────────
const HEAD = "(?:remind me|wake me(?: up)?|alert me|(?:set|create|add|make)(?: me)?(?: up)? (?:an? |my )?(?:reminder|alarm))";
const ON = "(?=$|,| (?:at|to|about|that|for|of|in the (?:morning|afternoon|evening))\\b)";
/** [words in a reminder, what they stand for]; "" leaves the sentence as it is. */
const TIMES = [
  // "This friday" is the coming one. "Next friday" has been known for longer.
  [`this (${DAY})${ON}`, m => m[1]],
  [`when it(?:'s| is|s) (?:about )?(${CLOCK})`, m => `at ${m[1]}`],
  [`(?:on|in|over|during|at) (?:my |the )?lunch (?:break|hour)`, () => "at noon"],
  [`(?:a bit |a little )?later (?:on )?(tonight|this evening)`, (m, now) => now.getHours() < 20 ? "tonight" : "in 1 hour"],
  ["(?:a bit |a little )?later (?:on )?(?:today|this afternoon)", (m, now) => now.getHours() < 15 ? "today at 4 pm" : "in 2 hours"],
  ["in (?:a (?:little )?(?:bit|while)|a little)", () => "in 30 minutes"],
  ["(?:at|by|before|towards?) the end of (?:the|this) week", (m, now) => now.getDay() > 0 && now.getDay() < 5 ? "friday" : now.getDay() === 5 && now.getHours() < 15 ? "today at 4 pm" : ""],
  [`(?:on |in |during )?(?:the )?(first|second|third|fourth|last) week (?:of|in) (next month|${MONTH})`, (m, now) => { const month = /^next/i.test(m[2]) ? (now.getMonth() + 1) % 12 : ofMonth(m[2]); return `on ${named(/last/i.test(m[1]) ? lastMonday(month, now) : firstMonday(month, now, ORDER[m[1].toLowerCase()]))}`; }],
  [`(?:in |at |around |by )?(?:the )?(early|beginning of|start of|mid(?:dle of)?|mid-|late|end of)[ -]?(next month|${MONTH})(?! \\d)`, (m, now) => { const month = /^next/i.test(m[2]) ? (now.getMonth() + 1) % 12 : ofMonth(m[2]), date = /^(?:early|beg|start)/i.test(m[1]) ? inMonth(month, 1, now) : /^mid/i.test(m[1]) ? inMonth(month, 15, now) : /^late/i.test(m[1]) ? inMonth(month, 25, now) : new Date(inMonth(month, 28, now).getFullYear(), month + 1, 0); return `on ${named(date)}`; }],
  [`(?:next month on the (\\d{1,2})(?:st|nd|rd|th)?|(?:on )?the (\\d{1,2})(?:st|nd|rd|th)? of next month)`, (m, now) => { const day = Number(m[1] ?? m[2]), date = new Date(now.getFullYear(), now.getMonth() + 1, day); return date.getDate() === day ? `on ${named(date)}` : ""; }],
  [`in (${MONTH})${ON}`, (m, now) => ofMonth(m[1]) === now.getMonth() ? "" : `on ${named(inMonth(ofMonth(m[1]), 1, now))}`],
  // Not "a gift for valentine's day" and "every christmas", which name no day for the reminder.
  [`(?:(${MANY}|the) (day|week|night|evening)s? before |on |(?<=^remind me |\\breminder (?:for|on) ))(${FEAST})${ON}`, (m, now) => m[1] && !/ (?:to|about|that) /i.test(m.input) ? "" : feast(m[3], m[1], m[2], now)],
  [`(?:on )?the (${DAY}) after next`, (m, now) => `on ${named(dayStart(now, ((DAYS.indexOf(m[1].toLowerCase()) - now.getDay() + 7) % 7 || 7) + 7))}`],
  [`(?:on )?the last day (?:of|in) (next month|${MONTH})`, (m, now) => { const month = /^next/i.test(m[1]) ? (now.getMonth() + 1) % 12 : ofMonth(m[1]); return `on ${named(new Date(inMonth(month, 28, now).getFullYear(), month + 1, 0))}`; }],
  ["(?:halfway through|in the middle of|midway through) (?:the|this) month", (m, now) => now.getDate() < 15 ? "on the 15th" : ""],
  ["(?:with)?in the (?:next )?hour", () => "in 30 minutes"],
  // "Before 8 am" is half an hour before, in time to do it.
  [`(?:before|by) (${CLOCK})(?= (?:tomorrow|today|on|${DAY}))`, m => `at ${earlier(m[1])}`],
  [`((?:every|each) (?:day|week ?day|morning|${DAY}(?:(?:,| and) ${DAY})*) |tomorrow |on ${DAY} |${DAY} )before (${CLOCK})`, m => `${m[1]}at ${earlier(m[2])}`],
  [`(?:every day |daily )?at (${CLOCK}) (?:every day |daily )?(?:for|over) the next (${MANY}) (day|week)s`, m => `every day at ${m[1]} for ${m[2]} ${m[3]}s`], [`for the next (${MANY}) (day|week)s at (${CLOCK})`, m => `every day at ${m[3]} for ${m[1]} ${m[2]}s`],
  [`(every (?:single )?(?:day|morning|evening|night|afternoon))( at ${CLOCK})? (?:for )?(?:this|the rest of the|the rest of this|all) week( at ${CLOCK})?`, (m, now) => now.getDay() ? `${m[1]}${m[2] ?? m[3] ?? ""} until sunday` : ""],
  [`(every (?:single )?(?:day|morning|evening|night|afternoon))( at ${CLOCK})? (?:for )?(?:all )?next week( at ${CLOCK})?`, (m, now) => { const from = (8 - now.getDay()) % 7 || 7; return `${m[1]}${m[2] ?? m[3] ?? ""} starting ${named(dayStart(now, from))} until ${named(dayStart(now, from + 6))}`; }],
  // The days that are left out are read right after "every day".
  [`((?:every |each )(?:single )?(?:day|week ?day|morning|afternoon|evening|night)|daily)( (?:at |around )${CLOCK}(?:(?:,| and) (?:at )?${CLOCK})*),? (?:except|but not|not|excluding|besides)(?: for)?(?: on)? ((?:${DAY}s?|weekends?)(?:(?:,? (?:and|or) |, )(?:on )?${DAY}s?)*)`, m => `${m[1]} except ${singular(m[3])}${m[2]}`],
  [`(?<!(?:every|each) .{0,80})(at ${CLOCK}),? (?:except|but not|excluding|besides)(?: for)?(?: on)? ((?:${DAY}s?|weekends?)(?:(?:,? (?:and|or) |, )(?:on )?${DAY}s?)*)`, m => `every day except ${singular(m[2])} ${m[1]}`],
  [`((?:every|each) (?:day|week ?day|morning|afternoon|evening|night)|daily) (.{3,60}?),? (?:except|but not|excluding|besides)(?: for)?(?: on)? ((?:${DAY}s?|weekends?)(?:(?:,? (?:and|or) |, )(?:on )?${DAY}s?)*)$`, m => `${m[1]} except ${singular(m[3])} ${m[2]}`],
  [`every month on the (${NTH}) (${DAY})`, m => `on the ${m[1]} ${m[2]} of every month`],
  ["(every (?:half )?hour|hourly) on the (?:hour|half hour)", m => m[1]],
].map(([words, say]) => [kept(`(?<![\\w-])${words}(?![\\w])`, "i"), say]);
const singular = days => days.replace(/s\b/gi, "").replace(/ on /gi, " ");
/** Half an hour before a clock, in the same words: "8am" as "7:30am". */
function earlier(clock) {
  const m = /^(\d{1,2})(?::(\d\d))?(.*)$/.exec(clock.replace(/^noon$/i, "12 pm").replace(/^midnight$/i, "12 am")), at = ((Number(m[1]) % 12) * 60 + Number(m[2] ?? 0) + 690) % 720, turns = Number(m[1]) % 12 === 0 && Number(m[2] ?? 0) < 30;
  const half = /([ap])\.?m/i.exec(m[3])?.[1].toLowerCase(); return `${Math.floor(at / 60) || 12}:${String(at % 60).padStart(2, "0")}${half ? ` ${turns ? (half === "a" ? "p" : "a") : half}m` : ""}`;
}
/** The times of a reminder in plain words. What it is about stays as it was said. */
function plainTimes(ask, now) {
  // "Remind me to check the card every month on the last friday": also behind the thing.
  for (const [words, say] of TIMES) { const m = words.exec(ask), put = m && m.index > 0 ? say(m, now) : ""; if (put) ask = flat(`${ask.slice(0, m.index)} ${put} ${ask.slice(m.index + m[0].length)}`).replace(/ ,/g, ","); }
  return ask;
}

/** The answer to "When should I remind you?" in plain words, or "" when it is plain already. */
export function plainWhen(said, now = new Date()) { const ask = flat(said).replace(TAIL, ""), plain = ask && ask.length < 80 ? plainTimes(`remind me ${ask}`, now).slice(10) : ""; return plain === ask ? "" : plain; }

// ── Whole sentences ─────────────────────────────────────────────
const IS_REMINDER = kept(`^${HEAD}\\b`, "i"), OFTEN = { daily: "every day", weekly: "every week", monthly: "every month", yearly: "every year" };
const ASKED = "(?:so |and |then )?(?:(?:can|could|would|will) you )?(?:please )?";
const ORDERS = [
  // "I need to take my pill every morning at 8, can you remind me".
  [`i(?:'ve got| have got| have| need| want|'ve gotta| gotta| got)(?: to)? (?!you\\b|a reminder)(.{4,120}?)[,.;]? ${ASKED}(?:remind me|set (?:me )?(?:an? )?reminder)(?: (?:about|of|for) (?:it|that)| to| to do (?:it|that|so))?`, m => `remind me to ${m[1]}`],
  // "I want a reminder every night at 10 to charge my phone".
  [`(?:(?:i(?:'d like| want| need| would like)|give me|can i (?:get|have)|i'll need) (?:an? |another )(?:(?:daily|weekly|monthly|yearly) )?|(?:an? )?(?:daily|weekly|monthly|yearly) )reminder ((?:to|about|at|for|on|in|every|each|tomorrow|tonight|today|next|this|${DAY})\\b.{3,160})`, m => { const often = /\b(daily|weekly|monthly|yearly) reminder\b/i.exec(m[0])?.[1]; return `remind me ${often ? `${OFTEN[often.toLowerCase()]} ` : ""}${m[1].replace(/^for (?=(?:tomorrow|today|tonight|next|this|every|each)\b)/i, "").replace(/^for (?=(?:my|the|our) )/i, "about ").replace(/^for /i, "on ").replace(/^on (?=\d{1,2}(?::\d\d)?(?: ?[ap]m)?\b(?!th|st|nd|rd))/i, "at ")}`; }],
  // "Set a monthly reminder for the 5th to pay the credit card".
  [`(?:set|create|make|add)(?: me)?(?: up)? an? (monthly|weekly|daily) reminder (?:for|on) (?:the )?(\\d{1,2})(?:st|nd|rd|th)((?: at ${CLOCK})? (?:to|about|for) .+)`, m => /monthly/i.test(m[1]) ? `remind me on the ${m[2]} of every month${m[3].replace(/^( at .+?)? for /i, "$1 about ")}` : ""],
  [`(?:set|create|make|add)(?: me)?(?: up)? an? weekly reminder (?:for|on) (${DAY})s?((?: at ${CLOCK})? (?:to|about|for) .+)`, m => `remind me every ${m[1]}${m[2].replace(/^( at .+?)? for /i, "$1 about ")}`],
  // Read already, but not with "every thursday before 8".
  [`(?:don't|dont|do not|never) let me forget (to .+)`, (m, now) => { const ask = `remind me ${m[1]}`; return plainTimes(ask, now) === ask && !/^(?:dont|do not)/i.test(m[0]) ? "" : ask; }],
];
const NIGHT_BEFORE = `(?:it'?s )?(.{3,40}?)(?:'s| is| comes| (are)|s)? (?:on )?every (${DAY})[,.;]? (?:so )?${ASKED}remind me (?:about (?:it|that) )?(?:(?:on |in )?(the (?:night|evening|day) before|that morning|in the morning|that day|the morning of))(?: at (${CLOCK}))?`;
const AGAIN = `(remind me (.+?) (to|about|that) (.+?)),? (?:and|then|and then) (?:once )?(?:again|once more|one more time) ((?:on |at |in |tomorrow|tonight|today|next |the ).+)`;
const TWO_DATES = `(remind me) (?:on )?the (\\d{1,2})(?:st|nd|rd|th)(?:,? and|,|&) (?:on )?(?:the )?(\\d{1,2})(?:st|nd|rd|th)((?: at ${CLOCK})?) ((?:to|about) .+)`;
const ONE_CLOCK = `(set an alarm for|set alarms for|wake me up at|wake me at|remind me at) (${CLOCK}) (?:on )?(${NEAR}(?:(?:, and |, | and )(?:on )?${NEAR})+)((?: to| about) .+)?`;
const BEFORE_AND_AT = `((?:i(?:'ve got| have| got)) (.{3,60}?)(?: (?:on |tomorrow |today )?at ${CLOCK}[^,.;]*)?[,.;]? (?:so |and )?remind me (?:\\d{1,3}|an?|half an|two|three) (?:minutes?|mins?|hours?|days?)(?: and a half)? before),? and (?:again |also )?(at ${CLOCK})`;

// ── The calendar ────────────────────────────────────────────────
const CAL = "(?:(?:to|on|in|onto) (?:my |the |our )?calendar)", NOT_THERE = /\b(?:list|reminders?|timers?|alarms?|notes?|cart|budget|playlist|recipe|photo|slide|sheet|document|invoice|bill|cup|cups|salt|sugar|minutes? more|memory)\b/i;
const PUT_IT = `(.{6,140}?)[,.;]? (?:so |and )?${ASKED}(?:add|put|save|write) (?:it|that|this|them|those)(?: down)? ${CAL}`;
const OWNER = /^(?:i(?:'m|m| am)|we(?:'re| are)|i(?:'ve got| have got| have| got)|we(?:'ve got| have| got)|i|we|there(?:'s| is)) (?:(?:going )?(?=on ))?(?:an? |the )?/i;
const HAVING = /^(?:i(?:'m|m| am)|we(?:'re| are)|i(?:'ve got| have got| have| got)|we(?:'ve got| have| got)|there(?:'s| is)) (?:on (?=vacation|holiday|leave|a trip)|going on )?(?:an? |the )?/i;
const SPAN_DAYS = new RegExp(`^(.+?) (?:from )?((?:on |this |next )?${DAY}|tomorrow|today) (?:to|through|thru|until|till?|-) ((?:this |next )?${DAY}|tomorrow)(?: (?:from )?(${CLOCK}) ?(?:to|until|till|-) ?(${CLOCK}))?$`, "i");
const LATE = /\b(?:movies?|dinner|supper|drinks|party|concert|game night|date night|happy hour|bar|club)\b/i;
const PART_OF = /^(?:doors?|kick ?off|check[- ]?in|check[- ]?out|parking|pick ?up|drop ?off|starts?|ends?|landing|boarding|dinner is|arriv\w*|leav\w*|warm ?up)\b/i;
const thing = new RegExp(`^(?:an? |my |the )?([\\p{L}\\d][\\p{L}\\d'&. -]{1,50}?)(?:,)? (?:((?:on |this |next )?${DAY}|today|tomorrow|tonight|(?:on )?the \\d{1,2}(?:st|nd|rd|th)|(?:on )?${MONTH} \\d{1,2}(?:st|nd|rd|th)?) (?:at |@ ?)?(${CLOCK}|from ${CLOCK} (?:to|until|till) ${CLOCK})|at (${CLOCK})(?: (?:on )?((?:this |next )?${DAY}|today|tomorrow|tonight|(?:on )?the \\d{1,2}(?:st|nd|rd|th)|${MONTH} \\d{1,2}(?:st|nd|rd|th)?))?)$`, "iu");
/** "Movie night friday at 7 and brunch sunday at 11": an order for each, or null. */
function severalThings(text) {
  const m = new RegExp(`^(?:add|put|schedule|write down|(?:i|we) have|(?:i|we)'ve got) (.+?)(?: ${CAL})?$`, "i").exec(text); if (!m || NOT_THERE.test(m[1])) return null;
  // "A team meeting every monday at 10 and a 1 on 1 with Sam friday at 3".
  const often = new RegExp(`^(.{3,50}? (?:every|each) .{3,50}? (?:at|from) ${CLOCK}(?: to ${CLOCK})?),? and (?:then )?((?:an? |my )?.+)$`, "i").exec(m[1]), other = often && thing.exec(often[2]); if (other && (other[2] ?? other[5])) return [`add ${often[1]} to my calendar`, ...severalOrders([other])];
  const pieces = m[1].split(/(?:,? and (?:then )?|, (?:then )?|; )(?=(?:an? |my |the )?\p{L})/iu); if (pieces.length < 2 || pieces.length > 5) return null;
  const read = pieces.map(piece => { const each = thing.exec(piece); return each && { name: each[1], day: each[2] ?? each[5] ?? "", clock: each[3] ?? each[4] }; }); if (read.includes(null) || read.slice(1).some(each => PART_OF.test(each.name))) return null;
  // "Concert friday 8pm, doors at 7" is one thing: without an "and", each has its own day.
  if (!/ and /i.test(m[1]) && !read.every(each => each.day)) return null;
  const days = read.filter(each => each.day); if (!days.length) return null;
  // "Lunch friday at 12 and dinner at 7" is one day, and so is "gym at 6 and dinner at 8 on friday".
  let day = read[0].day || read.at(-1).day; for (const each of read) day = each.day ||= day;
  return severalOrders(read);
}
/** Each as an order of its own. `read` is what was found, or the matches themselves. */
function severalOrders(found) {
  const read = found.map(each => (each.name ? each : { name: each[1], day: each[2] ?? each[5] ?? "", clock: each[3] ?? each[4] }));
  const late = (clock, name) => /^(?:[5-9]|1[01])(?::\d\d)?$/.test(clock) && LATE.test(name) ? `${clock} pm` : clock;
  return read.map(({ name, day, clock }) => `add ${name} to my calendar ${/^(?:on|the|this|next|to)/i.test(day) ? day : `on ${day}`} ${/^from/i.test(clock) ? clock : `at ${late(clock, name)}`}`);
}
/** "Out of town next thursday through sunday" and "work monday to friday 9 to 5" as what the calendar reads. */
function spanOrder(body, now) {
  const said = flat(body).replace(OWNER, ""), m = SPAN_DAYS.exec(said); if (!m) return "";
  const title = m[1].replace(/[,;]+$/, ""), [from, to] = [dayIn(m[2], now), dayIn(m[3], now)]; if (!from || !to) return "";
  const end = to < from ? dayStart(to, 7 * Math.ceil((from - to) / 6048e5)) : to;
  // With hours it is every week, as work and school are. Without them it is once, from the first day to the last.
  if (m[4]) { const days = []; for (let day = from.getDay(); ; day = (day + 1) % 7) { days.push(DAYS[day]); if (day === to.getDay() || days.length > 6) break; } return `add ${title} to my calendar every ${days.length === 5 && days[0] === "monday" ? "weekday" : days.length > 1 ? `${days.slice(0, -1).join(", ")} and ${days.at(-1)}` : days[0]} from ${m[4]} to ${m[5]}`; }
  return end > from ? `add ${title} to my calendar from ${named(from)} to ${named(end)}` : "";
}
const DATE = `(?:today|tomorrow|(?:this |next )?${DAY}|${MONTH} (?:the )?\\d{1,2}(?:st|nd|rd|th)?|(?:the )?\\d{1,2}(?:st|nd|rd|th))`;
/** "Add football every saturday at 10" is for the calendar, "add feed the cat every day at 8" a reminder. */
const DOES = /^(?:to|take|call|pay|water|feed|walk|clean|check|drink|buy|get|give|send|do|go|make|wash|change|turn|put|pick|write|read|charge|empty|order|renew|text|email|brush|floss|stretch|wake|eat|move|lock|close|open|bring|drop|return|set|tell|ask|visit|log|update|review|submit|cancel|refill|replace|remind|test|sweep|vacuum|mow|fold|start|stop)\b|^(?:out|up|away|off|down|back|on)\b/i;
const ADDS = [
  [`(?:add|put|schedule|enter) (?:an? |my |the |our )?(.{3,50}?) ((?:from |on )?${DATE} (?:to|until|till|through|thru) (?:${DATE}|\\d{1,2}))`, m => NOT_THERE.test(m[1]) || /\bcalendar\b/i.test(m[1]) ? "" : `add ${m[1]} to my calendar ${/^(?:from|on) /i.test(m[2]) ? m[2] : `from ${m[2]}`}`],
  [`(?:add|put|schedule|enter) (?:an? |my |the |our )?(.{3,50}?) ((?:every|each) .{3,60}? (at|from) ${CLOCK}.{0,40})`, m => NOT_THERE.test(m[1]) || /\bcalendar\b/i.test(m[0]) || DOES.test(m[1]) && m[3] !== "from" || /^(?:the )?(?:news|weather|briefing|sports|music|quote|joke)\b/i.test(m[1]) ? "" : `add ${m[1]} to my calendar ${m[2]}`],
  // "Add a flight on friday at 6:40am landing at 9:15".
  [`((?:add|put|schedule) .*?)\\bat (${CLOCK})(.*?),? (?:and )?(?:landing|arriving|arrives|lands|getting in|gets in|ending|ends|over) at (${CLOCK})(.*)`, m => `${m[1]}from ${m[2]} to ${m[4]}${m[3]}${m[5]}`],
  [`(?:add|put|schedule) (?:an? |my |the )?(.{3,50}?)(?: ${CAL})? in (${MANY}) (day|week|month|year)s?(?: ${CAL})?`, (m, now) => { if (NOT_THERE.test(m[1]) || hasDay(m[1], now)) return ""; const n = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, "a couple of": 2, "a few": 3 }[m[2].toLowerCase()] ?? Number(m[2]), unit = m[3].toLowerCase(), date = /^[dw]/.test(unit) ? dayStart(now, n * (unit === "week" ? 7 : 1)) : new Date(now.getFullYear() + (unit === "year" ? n : 0), now.getMonth() + (unit === "month" ? n : 0), now.getDate()); return `add ${m[1]} to my calendar on ${named(date)}, ${date.getFullYear()}`; }],
  // "Book the 22nd for the plumber between 8 and 12", "block friday for cleaning".
  [`(?:book|block|block off|block out|reserve|hold|save|keep) ((?:the )?[\\w ]{3,24}?) for (?:an? |my |the )?(.{3,50}?)(?: (?:between|from) (${CLOCK}) (?:and|to|until|till) (${CLOCK}))?`, (m, now) => dayIn(m[1], now) ? `add ${m[2]} to my calendar on ${named(dayIn(m[1], now))}${m[3] ? ` from ${m[3]} to ${m[4]}` : ""}` : ""],
];
const whole = words => kept(`^${words}$`, "i"), SENTENCES = ORDERS.map(([words, say]) => [whole(words), say]), ENTRIES = ADDS.map(([words, say]) => [whole(words), say]);
const NIGHT = whole(NIGHT_BEFORE), TWICE = whole(AGAIN), DATES = whole(TWO_DATES), CLOCKS = whole(ONE_CLOCK), BOTH = whole(BEFORE_AND_AT), IT = whole(PUT_IT), ON_FEAST = whole(`(?:add|put|schedule) (?:an? |my |the |our )?(.{3,50}?)(?: ${CAL})? (?:on|for) (${FEAST})( (?:at|from) ${CLOCK}.{0,40})?(?: ${CAL})?`);

/**
 * A reminder or an entry in words the older readers know: a sentence, { parts }
 * when it is several orders, or null when there is nothing to change.
 * @param {string} said what the owner wrote
 */
export function timesReal(said, now = new Date()) {
  const text = flat(said); if (text.length < 8 || text.length > 260 || /["“”\n]/.test(text)) return null;
  let ask = text.replace(LEAD, "").replace(TAIL, ""), m; if (!ask) return null;
  const was = ask; if (/\bremind me\b.* before\b/i.test(ask)) ask = ask.replace(/^(i|we)(?:'ve| have) got (?=an? |my |the )/i, "$1 have ");
  if ((m = NIGHT.exec(ask))) {
    const at = DAYS.indexOf(m[3].toLowerCase()), before = /before/i.test(m[4]), name = m[1].replace(/^(?:my|the|our) /i, "");
    if (!/\b(?:what|when|who|how)\b/i.test(name)) return `remind me every ${DAYS[(at + (before ? 6 : 0)) % 7]} at ${m[5] ? `${m[5]}${/^\d{1,2}(?::\d\d)?$/.test(m[5]) ? (/night|evening/i.test(m[4]) ? " pm" : " am") : ""}` : !before ? "8 am" : /day/i.test(m[4]) ? "9 am" : "8 pm"} that ${name} ${m[2] ? "are" : "is"} ${before ? "tomorrow" : "today"}`;
  }
  for (const [words, say] of SENTENCES) if ((m = words.exec(ask))) { const put = say(m, now); if (put) { ask = put; break; } }
  if (IS_REMINDER.test(ask)) {
    if ((m = TWICE.exec(ask))) {
      const next = m[5], first = plainTimes(m[1], now), sameDay = /^(?:at|in the) /i.test(next) && new RegExp(`\\b(?:on ${MONTH} \\d{1,2}(?:st|nd|rd|th)?|(?:on |next |this )?${DAY}|tomorrow|today)\\b`, "i").exec(m[2])?.[0], when = `${sameDay && !/^tomorrow|^today/i.test(next) ? `${sameDay} ` : ""}${next}`;
      if (!/ (?:to|about|that) /i.test(next)) return { parts: [first, plainTimes(`remind me ${when} ${m[3]} ${m[4]}`, now)] };
    }
    if ((m = DATES.exec(ask)) && !/\bevery\b|month/i.test(ask)) return { parts: [m[2], m[3]].map(day => `${m[1]} on the ${nth(day)}${m[4]} ${m[5]}`) };
    if ((m = CLOCKS.exec(ask))) return { parts: m[3].split(/,? and (?:on )?|, (?:on )?/i).map(day => `${m[1].replace(/alarms/i, "an alarm").replace(/ (?:for|at)$/i, "")} ${/alarm/i.test(m[1]) ? "for " : ""}${day.replace(/^(?:on|this) /i, "")} at ${m[2]}${m[4] ?? ""}`) };
    ask = plainTimes(ask, now);
    return ask === was ? null : ask;
  }
  if ((m = BOTH.exec(ask))) return { parts: [m[1], `remind me ${m[3]} about ${m[2].replace(/^an? /i, "the ")}`] };
  // What comes next is for the calendar.
  if ((m = IT.exec(ask))) {
    const order = spanOrder(m[1], now); if (order) return order;
    // "I'm on vacation from june 1 through june 8, add it": called "Vacation", not "I'm on vacation".
    const body = m[1].replace(HAVING, ""); if (body !== m[1] && !/^(?:to|been|not|no|thinking|going to|never)\b/i.test(body) && readWhen(body, now)?.rest) return `add ${body} to my calendar`;
  }
  if ((m = new RegExp(`^(?:add|put|schedule) (.+?)(?: ${CAL})?$`, "i").exec(ask)) && !NOT_THERE.test(m[1]) && !/^(?:it|that|this)\b/i.test(m[1])) { const order = spanOrder(m[1].replace(/^(?:an?|the) /i, ""), now); if (order) return order; }
  if (!NOT_THERE.test(ask) && (m = ON_FEAST.exec(ask))) { const day = feast(m[2], "", "", now); if (day) return `add ${m[1]} to my calendar ${day}${m[3] ?? ""}`; }
  const several = severalThings(ask); if (several) return { parts: several };
  for (const [words, say] of ENTRIES) if ((m = words.exec(ask))) { const put = say(m, now); if (put) return put; }
  return ask === was ? null : ask;
}
const nth = n => `${Number(n)}${["th", "st", "nd", "rd"][n % 10 > 3 || Math.floor(n % 100 / 10) === 1 ? 0 : n % 10]}`;
