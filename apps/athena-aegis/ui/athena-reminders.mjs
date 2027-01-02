import { kept, RegExp } from "./kept-pattern.mjs";
import { deviceStorage } from "./device-storage.mjs";

// ATHENA-PROACTIVE-1: reminders the owner sets — pure logic, no DOM, no
// clock of its own (every function takes `now`).
//
// Roadmap item 6, slice 1: the first thing Athena does on her own is
// speak up when something the owner asked her to watch comes due. The
// rules:
//
// - Only the owner's explicit words set a reminder ("remind me to ...
//   at 5pm", "remind me in 20 minutes to ..."). Nothing is inferred.
// - The time is parsed by fixed local rules, never by the model, and
//   the reply states the exact time she understood, so a misreading is
//   visible at once. A message with no time she can read is refused
//   with an example, not guessed.
// - Every reminder passes the Aegis input screen (the caller passes its
//   findings) and the memory credential-shape check.
// - In the chat, reminders fire only while the app is open. One that came
//   due while it was closed is delivered at the next launch and says so.
//   The notice that reaches a closed app is the system's own
//   (reminder-notices.mjs), and whenLabel promises it only when it is set.
// - Capacity is a hard limit with an honest refusal.
// - The store is a versioned envelope, re-screened on load; malformed
//   data loads as empty and says so.

import { looksSecret } from "./athena-memory.mjs";
import { asksAfter, makeSure } from "./remind-ask.mjs";
import { roughly } from "./clocks.mjs";
import { CLOCK_WORDS, DAY, LEAD_MS, OPEN_DAY, PART, SPAN, STARTS_WHEN, TIME, WEEKDAYS, addDayTo, atHour, datesSpelled, monthsOn, isClock, isWhole, parseClock, resolveTime, whenSaid } from "./reminder-times.mjs";
import { timerOrder } from "./timer-words.mjs";
export { parseClock, resolveTime };

export const REMINDER_LIMITS = Object.freeze({
  maxOpen: 60,
  maxTextChars: 160,
  minLeadMs: LEAD_MS.min,
  shortLeadMs: LEAD_MS.short,
  maxLeadMs: LEAD_MS.max,
});
export const REMINDER_STORAGE_KEY = "athena.reminders.v1";
export const REMINDER_VERSION = 1;
// Delivered later than this after its time, a reminder says it came due
// while the app was closed.
export const LATE_AFTER_MS = 2 * 60 * 1000;

const flatten = text => String(text ?? "").replace(/\s+/g, " ").trim();
const LEAD = String.raw`^(?:athena[,:]?\s+)?(?:please\s+)?`;
const REMIND = new RegExp(LEAD + String.raw`remind\s+me\s+([\s\S]{1,600})$`, "i");
// "Remind me at 5 I have to leave" has no joining word, but says who it is about.
const JOINED = String.raw`(?:(?:to|about|of|that)\s+|(?=(?:i|i'm|i've|we|we're|my|our)\s))`;
const TIME_FIRST = new RegExp(String.raw`^(${TIME})[,]?\s+${JOINED}(.+)$`, "i");
const TIME_LAST = new RegExp(String.raw`^${JOINED}(.+?)[,]?\s+(${TIME})$`, "i");
const KIND = "(reminder|timer|alarm)";
const LIST = new RegExp(LEAD + String.raw`(?:what are my ${KIND}s|what ${KIND}s do i have(?: set)?|(?:show|list)\s+(?:me\s+)?(?:my\s+)?${KIND}s|(?:when(?:'s| is)|what(?:'s| is)) my next ${KIND}|(?:when|what time)(?:'s| is) my ${KIND}(?: set)?(?: for)?|when (?:does|will) (?:my|the) ${KIND} (?:go off|ring|end)|how (?:much (?:time|longer)|long|many minutes)(?: is| do i have)?(?: left)?(?: on| for| until) (?:my|the) ${KIND})(?: (?:for )?(?:today|tonight|tomorrow|this week|now))?\s*\??$`, "i");
const STOP = "(?:cancel|clear|delete|remove|stop|end)", OFF_ALL = "(?:turn|switch|shut)\\s+off(?=\\s+all\\b)";
const CANCEL_ALL = new RegExp(LEAD + String.raw`(?:${STOP}|${OFF_ALL})\s+(?:all\s+)?(?:of\s+)?(?:(?:my|the)\s+)?${KIND}s\s*\.?$`, "i");
const CANCEL = new RegExp(LEAD + String.raw`(?:cancel|delete)\s+(?:the\s+|my\s+)?reminder\s+(?:to\s+|about\s+|for\s+)?([\s\S]{1,200})$`, "i");
// "Cancel the timer", "turn off my alarm", "remove the dentist reminder".
const CANCEL_NAMED = new RegExp(LEAD + String.raw`(?:${STOP}|(?:turn|switch|shut) off)\s+(?:my|the|that|this)\s+(?:((?:(?!(?:about|for|from|with|on|in|files?|notes?|chats?|events?)\s)\S+\s+){0,5}?\S+)\s+)?${KIND}$`, "i");
const CANCEL_KIND = new RegExp(LEAD + String.raw`(?:cancel|delete)\s+(?:the\s+|my\s+)?(?:timer|alarm)\s+(?:for\s+|at\s+)(?:the\s+|my\s+)?([\s\S]{1,80})$`, "i");
// A house or smoke alarm is no reminder of hers.
export const OTHER_ALARM = /\b(?:house|home|smoke|fire|security|burglar|car|door|office)\b/i;

// RELIABLE-1: the other everyday ways to ask, turned into the plain ones
// above. The model has no reminders of its own, so whatever slips past here
// she could only pretend to set.
const REPEATS = /\b(?:every (?:other )?(?:day|morning|afternoon|evening|night|week|weekday|weekend|month|year|hour|minute|(?:mon|tues|wednes|thurs|fri|satur|sun)day|\d)|each (?:day|morning|evening|night|week|month)|(?:daily|weekly|monthly|hourly)(?= at\b| to\b|$))\b/i;
const LISTS = /^(?:do i have any (?:reminder|timer|alarm)s?|(?:are there |have i (?:got )?|have i set )?any (?:reminder|timer|alarm)s?|(?:read|tell)(?: me)? my reminders|how many reminders (?:do i have|are there)|what(?:'s| is) on my (?:list|reminders?|reminder list|to-?do list))(?: (?:set|coming up|for))*(?: (?:today|tonight|tomorrow|this week|right now|now))?$/i;
const hasTime = body => TIME_FIRST.test(body) || TIME_LAST.test(body);
const CLOCK_START = kept(`^${CLOCK_WORDS}(?![\\w:.])`, "i"), SPAN_ONLY = kept(`^${SPAN}$`, "i");
const atClock = text => (CLOCK_START.test(text) && !kept(`^${SPAN}\\b`, "i").test(text) ? `at ${text}` : text);
// REMIND-WORDS-1: the thing after "a reminder", as the words after "remind me".
const TIME_THEN = new RegExp(`^(${TIME})[,]?\\s+(?!(?:to|about|of|that)\\s)(.+)$`, "i");
function afterReminder(rest) {
  // "for 5pm: pick up kids", "tomorrow at 9 - dentist": the time, a sign, the thing.
  const cut = /^(?:for |on )?(.{1,40}?)\s*(?::|\s[-–—])\s+(.+)$/i.exec(rest), when = cut && [`at ${cut[1]}`, cut[1], `in ${cut[1]}`].find(isWhole);
  if (when) return `${when} ${/^(?:to|about|that)\s/i.test(cut[2]) ? "" : "to "}${cut[2]}`;
  const body = rest.replace(/^(?:for|on) (?=(?:to|about|that)\b)/i, "").replace(/^for (.+)$/i, (all, when) => (STARTS_WHEN.test(when) ? when : atClock(when) === when && !/^(?:on|in|this|next) /i.test(when) ? `about ${when}` : all)).replace(/\bfor (.+)$/i, (all, when) => (atClock(when) === when ? all : atClock(when))).replace(/\bfor (?=today|tonight|tomorrow|this|next|on |in |(?:mon|tues|wednes|thurs|fri|satur|sun)day)/i, "");
  if (hasTime(body)) return body;
  // "at 5pm pick up kids": the time stands first with no joining word.
  const first = TIME_THEN.exec(body);
  if (first) return `${first[1]} to ${first[2]}`;
  // "dentist friday 2pm": the thing, then the time.
  return !/^(?:to|about|that|of)\s/i.test(body) && hasTime(`to ${body}`) ? `to ${body}` : body;
}
// Other words for "remind me". "Tell me" and "let me know" also begin questions, so they need more.
const NUDGE = "(?:notify|ping|alert|nudge|buzz|poke|prompt)\\s+me|give\\s+me\\s+(?:a\\s+|an\\s+)?(?:heads[\\s-]?up|shout|nudge|ping|buzz|poke|holler)";
const TELL = "tell\\s+me|let\\s+me\\s+know";
const SAID_BY = new RegExp(`^(?:(${NUDGE})|(${TELL})|(check\\s+(?:in\\s+|back\\s+)?(?:on|with)\\s+me))\\s+(.+)$`, "i");
const TIME_AHEAD = new RegExp(`^(${TIME}),?\\s+(?:please\\s+)?(?:(?:can|could|would|will)\\s+you\\s+)?(remind\\s+me|${NUDGE}|${TELL})\\s+(.+)$`, "i");
const WHEN_CLOCK = new RegExp(`^when\\s+it(?:'s|\\s+is|\\s+gets\\s+to|\\s+hits|\\s+turns)\\s+(${CLOCK_WORDS})$`, "i");
const WHEN_SPAN = new RegExp(`^when\\s+(?:(${SPAN})\\s+(?:is|are|has|have)\\s+(?:up|over|passed|gone(?:\\s+by)?|elapsed|done)|it(?:'s|\\s+has)\\s+been\\s+(${SPAN}))$`, "i");
const IN_SPAN = new RegExp(`^in\\s+(?:(?:about|around|roughly|approximately|like|maybe)\\s+)?${SPAN}(?:\\s+or\\s+so)?$`, "i");
const timeFirst = body => TIME_FIRST.test(body);
/** "ping me at 4 about the call", "tell me in 20 minutes to check the oven", "let me know when it's 5". */
function nudged(ask) {
  const m = SAID_BY.exec(ask);
  if (!m) return null;
  const rest = m[4], sure = Boolean(m[1]);
  let w = WHEN_CLOCK.exec(rest);
  if (w && !m[3]) return `remind me about your alarm at ${w[1]}`;
  w = WHEN_SPAN.exec(rest);
  if (w && !m[3]) return `remind me about your timer in ${w[1] ?? w[2]}`;
  // Only a time: "buzz me in 15 minutes" is a timer, "let me know at 5" an alarm.
  if (isWhole(rest) && !m[2]?.startsWith("tell")) {
    if (IN_SPAN.test(rest)) return `remind me about your ${m[3] ? "check-in " : ""}timer ${rest}`;
    if (isClock(rest)) return `remind me about your ${m[3] ? "check-in " : ""}alarm ${rest}`;
    return null;
  }
  if (m[3]) return null;
  // "Tell me about the meeting at 5" is a question: the time has to stand first, or the thing begin with "to".
  return (sure ? hasTime(rest) : timeFirst(rest) || /^to\s/i.test(rest) && hasTime(rest)) ? `remind me ${rest}` : null;
}
// Said without "to": "remind me call mom at 5". Not "remind me again at 5" or "remind me when I get home".
const NOT_A_THING = /^(?:again|later|when|whenever|if|once|as soon as|every|each|not|never|please|next time|too|also|soon|in a|sometime)\b/i;
function plainAsk(text) {
  const flat = flatten(text).replace(/[’]/g, "'"), ask = flat.replace(/[?.!\s]+$/, "")
    .replace(/^(?:(?:hey|hi|ok|okay)[, ]+)?(?:athena[,:]?\s+)?(?:(?:can|could|would|will) you )?(?:please )?/i, "").replace(/,? (?:please|for me|thanks|thank you)$/i, "");
  if (aboutKind(ask) || CANCEL_BARE.test(ask)) return ask;
  // "Take a note: remind me to call the bank at 3" is the reminder.
  const noted = /^(?:(?:take|make|write|leave)(?: me)? a note|note(?: to self)?|memo)\s*(?::|,|-|to)?\s*(?=remind me\b)(.+)$/i.exec(ask);
  if (noted) return plainAsk(noted[1]);
  if (LISTS.test(ask)) return `list my ${/\b(timer|alarm)s?\b/i.exec(ask)?.[1].toLowerCase() ?? "reminder"}s`;
  let m = /^remind me\s*(?::|\s[-–—])?\s+(.+)$/i.exec(ask);
  // "Remind me how streaming works" and "remind me when the meeting is" ask her to say something again.
  if (m) {
    if (/^(?:how|what|what's|why|who|who's|where|where's|which|if|whether)\b/i.test(m[1]) || /^when\b.*\b(?:is|are|was|were|starts?|started|begins?|ends?|ended|opens?|closes?|happens|happened)$/i.test(m[1])) return "";
    const body = m[1];
    return `remind me ${!hasTime(body) && !isWhole(body) && !NOT_A_THING.test(body) && !/^(?:to|about|that|of|at|in|on|by|around)\s/i.test(body) && hasTime(`to ${body}`) ? "to " : ""}${body}`;
  }
  // "In 20 minutes tell me to check the oven", "at 5 remind me to call mom".
  m = TIME_AHEAD.exec(ask);
  if (m) { const turned = plainAsk(`${m[2]} ${m[1]} ${m[3]}`); if (REMIND.test(turned) && hasTime(turned.match(REMIND)[1])) return turned; }
  m = /^(?:(set|create|add|make|give me)(?: me)?(?: up)? |(?:i need|i want|i'd like|i would like) )?((?:an? |another |one more )?)(?:new |quick )?reminder\b\s*([:,–—-])?\s*(.+)$/i.exec(ask);
  if (m) {
    const body = afterReminder(m[4]);
    // Without "set a" or a colon it may be talk about reminders: "reminder emails are annoying".
    if (m[1] && m[2] || m[3] || hasTime(body) || isWhole(body)) return `remind me ${body}`;
  }
  m = nudged(ask);
  if (m) return m;
  m = /^(?:don't|do not|never) let me forget[,:]? (?:to |about |that )?(.+)$/i.exec(ask);
  if (m) return `remind me to ${m[1]}`;
  m = /^(?:i (?:need|have|want) to remember to|i (?:must|can't|cannot)(?: not)? forget to|don't forget to) (.+)$/i.exec(ask);
  if (m) return hasTime(`to ${m[1]}`) ? `remind me to ${m[1]}` : flat;
  m = /^(?:wake me(?: up)?|get me up) (.+)$/i.exec(ask);
  if (m) return hasTime(`to wake up ${m[1]}`) ? `remind me to wake up ${morning(m[1])}` : flat;
  m = /^(?:set|create|make)(?: me)?(?: up)? (?:an? |my )?alarm (?:for |at )?(.+)$/i.exec(ask);
  if (m) return `remind me about your alarm ${SPAN_ONLY.test(m[1]) ? `in ${m[1]}` : morning(atClock(m[1]))}`;
  // "Alarm 7am", "alarm for 6:30": said in a hurry, and only with a time after it.
  m = /^(?:an? |new )?alarm[:,]? (?:for |at )?(.+)$/i.exec(ask);
  if (m && (SPAN_ONLY.test(m[1]) || isWhole(atClock(m[1])))) return `remind me about your alarm ${SPAN_ONLY.test(m[1]) ? `in ${m[1]}` : morning(atClock(m[1]))}`;
  m = kept(`^(?:(?:set|start|create|make|give me)(?: me)?(?: up)? )?(?:an? )?timer (?:for )?(${SPAN})(?: (?:for|to) (.+))?$`, "i").exec(ask) ??
    kept(`^(?:(?:set|start|create|make|give me)(?: me)?(?: up)? )?(?:an? )?(${SPAN})[ -]timer(?: (?:for|to) (.+))?$`, "i").exec(ask);
  if (!m) {
    const named = kept(`^(?:set|start|create|make|give me)(?: me)?(?: up)? (?:an? |my |the )?([\\w'-]+(?: [\\w'-]+){0,2}) timer (?:for |to )?(${SPAN})$`, "i").exec(ask);
    if (named) m = [ask, named[2], named[1]];
  }
  if (m) return `remind me about your ${m[2] ? m[2].replace(/^(?:the|my|your) /i, "") + " " : ""}timer in ${m[1]}`;
  // TIMER-WORDS-1: "timer 10", "egg timer 6 min", "countdown 5 minutes".
  const short = timerOrder(ask);
  if (short) return short.startsWith("remind") ? short : plainAsk(short);
  return flat;
}
/** An alarm at a bare "6:30" or "half past six" means the morning. */
const AT_CLOCK = new RegExp(`\\bat ${CLOCK_WORDS}(?![\\w:.])`, "i");
const morning = phrase => (kept(`\\b${PART}\\b|\\btonight\\b`, "i").test(phrase) ? phrase : phrase.replace(AT_CLOCK, said => {
  const clock = parseClock(said);
  return !clock || clock.explicit || clock.hour > 11 ? said : `${said} in the morning`;
}));

// TIMER-STATUS-1: the ways people ask after a timer or an alarm. The model has
// no clock, so whatever slips past here it could only make up.
const ITS_NAME = String.raw`((?:(?!(?:on|for|in|at|to|of|until|till|is|are|a|an|any|my|the|that|this|still|next)\s)[\w'-]+\s+){0,3}?)`;
const ONE = String.raw`(?:my|the|that|this)\s+${ITS_NAME}(timer|alarm)s?`, ANY = String.raw`(?:a|an|any|my|the)\s+${ITS_NAME}(timer|alarm)s?`;
const GOING = "(?:running|going|set|on|active|ticking|counting(?: down)?)", NOW = "(?: (?:right )?now| at the moment| currently)?";
const DAY_AFTER = "(?: (?:for|on) (?:today|tonight|tomorrow(?: morning)?|the morning|this (?:morning|afternoon|evening)))?";
const ABOUT_KIND = [
  String.raw`(?:what|which)\s+()(timer|alarm)s?\s+(?:are|is|do i have)\s+(?:still\s+)?${GOING}${NOW}`,
  String.raw`(?:is|are)\s+(?:there\s+)?${ANY}\s+(?:still\s+)?(?:${GOING}|done|up|over|finished)(?: yet)?${NOW}${DAY_AFTER}`,
  String.raw`(?:do i|have i|did i|do we|have we)\s+(?:still\s+)?(?:have|got|set)\s+${ANY}(?:\s+(?:still\s+)?${GOING})?${NOW}${DAY_AFTER}`,
  String.raw`how many\s+()(timer|alarm)s\s+(?:do i have|are there|are)(?:\s+(?:still\s+)?${GOING})?${NOW}`,
  String.raw`(?:check|check on|show(?: me)?)\s+${ONE}`,
  String.raw`how(?:'s| is| are)\s+${ONE}(?:\s+(?:doing|going|looking|coming(?: along)?))?`,
  String.raw`how (?:much (?:more )?(?:time|longer)|long|many (?:more )?(?:minutes|seconds))(?:(?: is| are|'s)(?: there)?| do i have| do we have)?(?: left| to go| remaining)?\s+(?:on|for|in|until|till|before)\s+${ONE}(?:\s+(?:goes off|rings|ends|is (?:done|up|over|finished)|runs out|finishes))?`,
  String.raw`(?:what(?:'s|s| is)|how much(?: time)?(?:'s| is)) (?:the )?(?:time )?(?:left|remaining)\s+(?:on|for|in)\s+${ONE}`,
  String.raw`when (?:does|will|is)\s+${ONE}\s+(?:go(?:ing)? off|ring|end|finish|run out|be (?:done|up|over|finished)|done|up|set for)`,
  String.raw`(?:what time|when)(?:'s| is| does| will)\s+${ONE}(?:\s+(?:set|go off|ring))?(?: for)?`,
].map(pattern => kept(`^${pattern}$`, "i"));
/** { kind, query } when the owner asks after a timer or an alarm of hers. */
function aboutKind(ask) {
  for (const pattern of ABOUT_KIND) {
    const m = pattern.exec(ask);
    if (m) return OTHER_ALARM.test(m[1]) || OTHER_ALARM.test(ask) && /alarm/i.test(m[2]) ? null : { kind: m[2].toLowerCase(), query: m[1].trim().toLowerCase() };
  }
  return null;
}
// "Stop timer", "alarm off", "turn the timer off": said in a hurry.
const CANCEL_BARE = new RegExp(String.raw`^(?:${STOP}\s+(timer|alarm)|(?:turn|switch|shut)\s+(?:off\s+(timer|alarm)|(?:my|the|that)\s+(timer|alarm)\s+off)|(timer|alarm)\s+off)$`, "i");

/** "How much time is left", which means a timer only while one runs. */
const TIME_LEFT = /^(?:how (?:much(?: more)? time|long|many (?:more )?minutes)(?: is| are| do (?:i|we) have|'?s)? ?(?:left|to go|remaining)(?: (?:on|for) (?:it|that|this))?|how much longer(?: (?:is it|do i have))?|(?:what(?:'s| is) the )?time (?:left|remaining))$/i;
export const asksTimeLeft = (text, open) => TIME_LEFT.test(flatten(text).replace(/[?.!\s]+$/, "").replace(/^(?:hey |ok |and |so )?(?:athena[,:]? )?/i, "")) && open.some(r => isKind(r, "timer"));

// "Remind me by 5 to call the bank": no later than five, so at five. Only at the
// start: "remind me to be home by 5" names when to be home, not when to say so.
const BY_CLOCK = new RegExp(`^by\\s+(?=${CLOCK_WORDS}(?![\\w:.]))`, "i");
const byThen = body => { const at = body.replace(BY_CLOCK, "at "), day = body.replace(/^by\s+/i, ""); return [at, day].find(tried => tried !== body && TIME_FIRST.test(tried)) ?? body; };
/** "Sometime tomorrow", "at some point this afternoon": the day or its part is the time. Not "sometime today". */
const SOMETIME = new RegExp(`\\b(?:sometime|some time|at some point)\\s+(?=(?:tonight|tomorrow|this\\s+(?:${PART}|weekend)|(?:on\\s+|next\\s+)?(?:${WEEKDAYS.join("|")}))\\b)`, "i");
/** A fact with its own time: "the meeting is", "the bank closes", "my flight leaves". */
const HAPPENS = /\S\s+(?:is|are|starts|begins|opens|closes|leaves|departs|arrives|lands|ends|kicks off|runs out)$|\w's$/i;
/** "When I get home", "as soon as he calls": she has a clock and nothing else to go by. */
const UNTIMED = /\b(?:when(?:ever)?\s+(?:i|i'm|we|we're|he|she|they|you|it|my|the)\b|as\s+soon\s+as\b|once\s+(?:i|i'm|we|he|she|they|it|my|the)\b|next\s+time\b|(?:before|after)\s+(?:i|we)\s+(?:leave|go|get|arrive|finish|come|wake|eat|start)\b)/i;
const NIGHT = /\b(?:wake|alarm|timer|baby|feed\w*|bottle|pump|pills?|meds?|medicine|medication|dose|oven|turkey|smoker|brisket|roast|night|sleep|bed|shift|check on|laundry|dryer|washer)\b/i;
/** "Call mom 2:30": a clock at the end needs no "at". "Read chapter 3:15" is no clock. */
const atMinutes = body => /\b(?:read|study|learn|memorize|quote|chapter|verse|ratio|scale|score|won|lost)\b/i.test(body) ? body : body.replace(/(?<=[a-z\d] )(?<!\b(?:at|around|about|by|before|after|until|till|from|to|for|and|or|the|than|@) )(1?\d|2[0-3]):([0-5][05])$/i, "at $1:$2");
/** Parse an owner command. Returns null for ordinary chat. */
export function parseReminderCommand(said, now) {
  const text = typeof said === "string" && /\d{3}|\b(?:day|week|month)s? (?:from|after)\b|\bin \S+ (?:day|week)s?,? at\b/i.test(said) ? whenSaid(said, now) : said;
  const flat = plainAsk(text);
  if (!flat) return null;
  if (REPEATS.test(flat) && REMIND.test(flat)) return { action: "set", text: flat.match(REMIND)[1], due: null, reason: "repeats" };
  const bare = flat.replace(/[.?!\s]+$/, ""), about = aboutKind(bare);
  if (about) return { action: "list", ...about };
  // REMIND-ASK-1: "did I set a reminder for the bank", and a time that is the thing's own.
  const after = asksAfter(bare), sure = after ? null : makeSure(bare);
  if (after) return { action: "list", about: after };
  if (sure?.ask) return { action: "set", text: sure.said.replace(/^(?:to|about)\s+/i, ""), due: null, reason: "no_time", said: sure.said };
  if (sure) return parseReminderCommand(sure.order ?? `remind me ${sure.said}`, now);
  if (LIST.test(flat)) { const kind = /\b(timer|alarm)s?\b/i.exec(flat)?.[1].toLowerCase(); return { action: "list", ...(kind ? { kind, query: "" } : {}), ...(kind !== "timer" && /\bmy next\b/i.test(flat) ? { next: true } : {}) }; }
  let m = bare.match(CANCEL_BARE);
  if (m) return { action: "cancel", query: "", kind: (m[1] ?? m[2] ?? m[3] ?? m[4]).toLowerCase() };
  m = flat.match(CANCEL_ALL);
  if (m) return { action: "cancel_all", ...(/^reminder$/i.test(m[1]) ? {} : { kind: m[1].toLowerCase() }) };
  m = flat.match(CANCEL) ?? flat.match(CANCEL_KIND);
  if (m) return { action: "cancel", query: m[1].replace(/[.?]+$/, "").trim() };
  m = flat.replace(/[.?!\s]+$/, "").match(CANCEL_NAMED);
  if (m && !OTHER_ALARM.test(m[1] ?? "")) return { action: "cancel", query: m[1] ?? "", kind: m[2].toLowerCase() };
  m = flat.match(REMIND);
  if (!m) return null;
  const body = byThen(atMinutes(monthsOn(datesSpelled(m[1].replace(/[.]+$/, "").trim().replace(SOMETIME, "")), now)));
  let phrase = null, what = null;
  const first = body.match(TIME_FIRST);
  const last = body.match(TIME_LAST);
  if (first) { phrase = first[1]; what = first[2]; }
  else if (last) { what = last[1]; phrase = last[2]; }
  else if (isWhole(body)) return { action: "set", text: "", due: null, reason: "no_text", said: body };
  else {
    return { action: "set", text: body.replace(/^(?:to|about|that)\s+/i, ""), due: null, reason: OPEN_DAY.test(body) ? "which_day" : UNTIMED.test(body) ? "event" : "no_time", said: body };
  }
  // "Remind me that the meeting is at 3": the time is part of what she says then.
  // "Finish the report by Friday" keeps its Friday.
  if (!first && (HAPPENS.test(what) || /\bby$/i.test(what.trim()))) what = `${what.trim()} ${phrase}`;
  // "Remind me tomorrow to call mom at 5" gives the day first and the hour last.
  const later = first && `to ${what}`.match(TIME_LAST), joined = later && addDayTo(phrase, later[2]);
  if (joined) { phrase = joined; what = later[1]; }
  // "Call Sam next week at 5" names a day this can't read. Today would be wrong.
  if (OPEN_DAY.test(what) && addDayTo("tomorrow", phrase)) return { action: "set", text: what.trim(), due: null, reason: "which_day", said: body };
  let resolved = resolveTime(phrase, now);
  // Late in the evening "at 3" is the next afternoon, unless the night is meant.
  const clock = parseClock(/\d{1,2}(?::\d{2})?/.exec(phrase)?.[0] ?? ""), late = now.getHours() >= 20 || now.getHours() < 4;
  if (late && clock && clock.hour >= 1 && clock.hour <= 4 && resolved.due && new Date(resolved.due).getHours() === clock.hour && /^(?:at )?\d{1,2}(?::\d{2})?$/i.test(phrase.trim()) && !NIGHT.test(what)) resolved = { ...resolved, due: new Date(+new Date(resolved.due) + 12 * 3600e3) };
  return { action: "set", text: what.trim(), due: resolved.due, reason: resolved.reason, phrase, ...(resolved.due ? {} : { said: body }) };
}

const two = n => String(n).padStart(2, "0");
function clockLabel(d) {
  const h = d.getHours();
  const h12 = h % 12 || 12;
  return `${h12}:${two(d.getMinutes())} ${h < 12 ? "am" : "pm"}`;
}
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const startOfDay = d => atHour(d, 0, 0);

/** "today at 5:00 pm", "tomorrow at 9:00 am", "Monday, December 15 at 9:00 am". */
export function dueLabel(due, now) {
  const days = Math.round((startOfDay(due) - startOfDay(now)) / DAY);
  const time = clockLabel(due);
  if (days === 0) return `today at ${time}`;
  if (days === 1) return `tomorrow at ${time}`;
  if (days === -1) return `yesterday at ${time}`;
  const weekday = WEEKDAYS[due.getDay()];
  return `${weekday[0].toUpperCase()}${weekday.slice(1)}, ${MONTHS[due.getMonth()]} ${due.getDate()} at ${time}`;
}

function cleanText(raw) {
  const flat = flatten(raw).replace(/[.!]+$/, "");
  if (!flat) return "";
  // "remind me to call my sister" is kept as "call my sister".
  // "Dr. Lee", "DMV appointment" and "Mia's party" keep their capital.
  return flat[0].toLowerCase() === flat[0] || /^(?:I\b|[A-Z]{2}|(?:Dr|Mrs?|Ms|Prof|St)\b|(?!(?:It|Let|That|What|There|Here|He|She|Who|Today|Tomorrow|Tonight)['’])[A-Z][a-z]+['’]s\b)/.test(flat) ? flat : flat[0].toLowerCase() + flat.slice(1);
}

let idSeq = 0;
export const newId = now => `r${now.getTime().toString(36)}${(idSeq++).toString(36)}`;

const TIME_HELP = "Tell me when, for example “remind me to call the bank at 3pm” or “remind me in 20 minutes to stretch”.";

/** Said after setting one, when no system notice can be promised. */
export const OPEN_ONLY = "Reminders appear while Athena is open; if the app is closed then, I will tell you when you next open it.";

/** Decide a set request. Returns {ok, reminders, reply, reason}. */
export function planReminder(reminders, command, { findings = [], now, whenClosed = OPEN_ONLY } = {}) {
  if (!(now instanceof Date)) throw new Error("now must be a Date");
  // Other languages keep their capitals: "Wäsche aufhängen".
  const text = command?.own ? flatten(command.text).replace(/[.!]+$/, "") : cleanText(command?.text);
  const refuse = (reason, reply) => ({ ok: false, reminders, reason, reply });
  if (!text || /^(?:it|that|this|them|those)$/i.test(text)) return refuse("empty", "Tell me what to remind you of, and when.");
  if (findings.length) return refuse("aegis", "Aegis refused that reminder. It reads as an instruction to me, not something for you.");
  if (looksSecret(text)) return refuse("secret", "I will not keep that. It looks like a password, key or card number.");
  if (text.length > REMINDER_LIMITS.maxTextChars) {
    return refuse("too_long", `Keep a reminder under ${REMINDER_LIMITS.maxTextChars} characters.`);
  }
  if (command.reason === "repeats") return refuse("repeats", "To repeat a reminder, name the days and a time. For example “remind me every day at 8 to take my pills”.");
  if (command.reason === "which_day") return refuse("which_day", "Which day is that? Name it, for example “remind me on Tuesday at 10 to call the bank” or “on 28 December at 5pm”.");
  if (command.reason === "no_time" || command.reason === "bad_time" || !command.due) {
    if (command.reason === "past") return refuse("past", "That time has already passed. Give me a later one.");
    if (command.reason === "too_soon") return refuse("too_soon", "My shortest timer is five seconds.");
    if (command.reason === "too_far") return refuse("too_far", "I hold reminders for up to a year ahead.");
    if (command.reason === "event") return refuse("event", `I cannot tell when that happens: I only go by the clock. ${TIME_HELP}`);
    return refuse(command.reason === "no_time" ? "no_time" : "bad_time", `I could not read a time in that. ${TIME_HELP}`);
  }
  if (reminders.length >= REMINDER_LIMITS.maxOpen) {
    return refuse("full", `I hold ${REMINDER_LIMITS.maxOpen} reminders and that is the limit. Cancel one first.`);
  }
  const due = command.due;
  const reminder = Object.freeze({ id: newId(now), text, due: due.toISOString(), set: now.toISOString() });
  const next = [...reminders, reminder].sort((a, b) => Date.parse(a.due) - Date.parse(b.due));
  return { ok: true, reminders: next, reason: "set", reminder,
    ...(isKind(reminder, "timer") ? { reply: `${text[0].toUpperCase()}${text.slice(1)} is set: ${roughly(due - now)}${due - now < LEAD_MS.min ? "" : `, until ${dueLabel(due, now).replace(/^today at /, "")}`}.${due - now < LEAD_MS.min ? "" : ` ${whenClosed}`}` } : {
    // Under a minute the clock says nothing ("today at 1:05 pm"), and Athena is open for certain.
    reply: due - now < LEAD_MS.min ? `I will remind you in ${seconds(due - now)}: ${text}.` : `I will remind you ${dueLabel(due, now)}: ${text}. ${whenClosed}` }) };
}

/** Is this one a timer, or an alarm? Every one of them is a reminder. */
export const isKind = (r, kind) => (kind === "timer" ? /\btimer$/i.test(r.text) : kind === "alarm" ? /\balarm$|^wake up\b/i.test(r.text) : true);
/** "How long on the rice" while the rice timer runs is about the timer, and "how long do I cook rice" still about the pot. */
export const aboutTimer = (said, reminders) => /^(?:and |so )?how (?:long|much (?:time|longer))\b/i.test(said) && !/\b(?:cook|boil|bake|steam|simmer|roast|fry|takes?|needs?|does|do|should|keep)\b/i.test(said) && reminders.some(r => { const name = isKind(r, "timer") && /^(?:your )?(.+?) timer$/i.exec(r.text)?.[1]; return !!name && said.toLowerCase().includes(name.toLowerCase()); });
/** Those due when the owner's words say: "5pm", "3 o'clock", "tomorrow at 9". */
export function dueThen(reminders, words, now) {
  const clock = parseClock(words.replace(/^at\s+/i, ""));
  if (clock) return reminders.filter(r => {
    const due = new Date(r.due), hour = due.getHours();
    return due.getMinutes() === clock.minute && (hour === clock.hour || !clock.explicit && hour % 12 === clock.hour % 12);
  });
  const said = isWhole(words) ? resolveTime(words, now).due : null;
  return said ? reminders.filter(r => Date.parse(r.due) === said.getTime()) : [];
}

/** ", the one until 10:25 am": only where another timer goes on, and its name alone does not say which. */
export const whichTimer = (gone, reminders, now) => isKind(gone, "timer") && reminders.some(r => r !== gone && isKind(r, "timer") && (/^(?:your )?timer$/i.test(gone.text) || r.text.toLowerCase() === gone.text.toLowerCase())) ? `, the one until ${dueLabel(new Date(gone.due), now).replace(/^(?:today )?at /, "")}` : "";

export function planCancel(reminders, query, now, kind = "") {
  const q = flatten(query).toLowerCase().replace(/[.?]+$/, "");
  if (!q && !kind) return { ok: false, reminders, reason: "empty", reply: "Tell me which reminder to cancel." };
  const held = reminders.filter(r => isKind(r, kind)), named = q ? held.filter(r => r.text.toLowerCase().includes(q)) : held;
  const hits = named.length ? named : dueThen(held, q, now);
  if (!hits.length) return { ok: false, reminders, reason: "not_found", reply: `I hold no ${kind || "reminder"}${q || !kind ? " that matches that" : ""}.` };
  if (hits.length > 1) {
    return { ok: false, reminders, reason: "ambiguous",
      reply: `${hits.length} ${kind || "reminder"}s match. Be more specific, or cancel one in the Memory panel.` };
  }
  return { ok: true, reminders: reminders.filter(r => r !== hits[0]), reason: "cancelled", removed: hits[0],
    reply: isKind(hits[0], "timer") ? `Cancelled: ${hits[0].text}${whichTimer(hits[0], reminders, now)}.` : `Cancelled. I will not remind you ${dueLabel(new Date(hits[0].due), now)}: ${hits[0].text}.` };
}

export function planCancelAll(reminders, kind = "") {
  const gone = reminders.filter(r => isKind(r, kind)), name = kind || "reminder";
  return { ok: true, reminders: reminders.filter(r => !gone.includes(r)), reason: "cancelled_all", removed: gone,
    reply: gone.length ? (gone.length === 1 ? `Cancelled the only ${name}.` : `Cancelled all ${gone.length} ${name}s.`) : `There are no ${name}s to cancel.` };
}

const seconds = ms => { const n = Math.max(1, Math.ceil(ms / 1000)); return `${n} second${n === 1 ? "" : "s"}`; };
/** ", 12 minutes left", for a timer. */
export function timeLeft(r, now) {
  if (Date.parse(r.due) - now < LEAD_MS.min) return `, ${seconds(Date.parse(r.due) - now)} left`;
  const left = Math.max(1, Math.ceil((Date.parse(r.due) - now) / 60_000)), hours = Math.floor(left / 60), minutes = left % 60;
  const say = (n, unit) => (n ? `${n} ${unit}${n === 1 ? "" : "s"}` : "");
  return `, ${[say(hours, "hour"), say(minutes, "minute")].filter(Boolean).join(" ")} left`;
}

/** The answer to a question about timers, or about alarms, and those it names. */
export function kindReply(reminders, kind, query, now) {
  const held = reminders.filter(r => isKind(r, kind) && Date.parse(r.due) > now), named = query ? held.filter(r => r.text.toLowerCase().includes(query.replace(/(?<=\w{3})s$/, ""))) : held;
  const timer = kind === "timer", none = timer ? "No timer is running." : "No alarm is set.";
  const name = r => (/\b(?:timer|alarm)$/i.test(r.text) ? r.text : "your wake-up alarm"), line = r => (timer ? `${name(r)}${timeLeft(r, now)}${r.paused ? " (paused)" : ""}` : `${dueLabel(new Date(r.due), now)}: ${name(r)}`);
  const all = list => `${list.length} ${kind}s are ${timer && !list.some(r => r.paused) ? "running" : "set"}:\n${list.map(r => `- ${line(r)}`).join("\n")}`;
  if (!named.length) return { ids: held.map(r => r.id), reply: !held.length ? none : `I hold no ${query} ${kind}. ${held.length === 1 ? `${one(held[0])}` : all(held)}` };
  return { ids: named.map(r => r.id), reply: named.length === 1 ? one(named[0]) : all(named) };
  function one(r) {
    const said = name(r), label = said[0].toUpperCase() + said.slice(1);
    return r.paused ? `${label} is paused, with ${roughly(r.paused.left)} left.` : timer ? `${label} has ${timeLeft(r, now).slice(2)}.` : `${label} is set for ${dueLabel(new Date(r.due), now)}.`;
  }
}

export function listReply(reminders, now) {
  if (!reminders.length) return `I hold no reminders. ${TIME_HELP}`;
  return [`I hold ${reminders.length} ${reminders.length === 1 ? "reminder" : "reminders"}, kept on this device:`,
    ...reminders.map(r => `- ${r.paused ? "paused" : dueLabel(new Date(r.due), now)}: ${r.text}${isKind(r, "timer") ? timeLeft(r, now) : ""}`)].join("\n");
}

/** Split into reminders due now and those still waiting. */
export function takeDue(reminders, now) {
  const due = [], waiting = [];
  for (const r of reminders) (Date.parse(r.due) <= now.getTime() ? due : waiting).push(r);
  return { due, waiting };
}

/** What she says when a reminder comes due. `since` is when she was opened. */
export function deliveryReply(reminder, now, since = now) {
  const due = new Date(reminder.due);
  const late = now - due > LATE_AFTER_MS;
  const text = reminder.text[0].toUpperCase() + reminder.text.slice(1);
  // Nobody asked to be reminded of a timer: it is over.
  if (isKind(reminder, "timer")) return late ? `${text} was done ${dueLabel(due, now)}, while ${due < since ? "Athena was closed" : "I was busy"}.` : `${text} is done.`;
  if (!late) return `You asked me to remind you: ${text}.`;
  return `You asked me to remind you ${dueLabel(due, now)}: ${text}. ${due < since ? "It came due while Athena was closed." : "It came due while I was busy."}`;
}

/** The greeting clause for open reminders, or "" when there are none. */
export function reminderGreeting(reminders, now) {
  const open = reminders.filter(r => Date.parse(r.due) > now.getTime());
  if (!open.length) return "";
  const next = dueLabel(new Date(open[0].due), now);
  return open.length === 1
    ? `One reminder is set, ${next}.`
    : `${open.length} reminders are set; the next is ${next}.`;
}

// ---- persistence (versioned envelope) ----
function validReminder(r) {
  return r && typeof r === "object" && typeof r.id === "string" && r.id.length <= 40
    && typeof r.text === "string" && r.text.trim() && r.text.length <= REMINDER_LIMITS.maxTextChars
    && typeof r.due === "string" && !Number.isNaN(Date.parse(r.due))
    && typeof r.set === "string" && !Number.isNaN(Date.parse(r.set)) && !looksSecret(r.text);
}

export function decodeReminders(raw, screen = () => []) {
  if (raw == null) return { reminders: [], problem: null };
  try {
    const data = JSON.parse(raw);
    if (!data || data.v !== REMINDER_VERSION || !Array.isArray(data.reminders)) return { reminders: [], problem: "unreadable" };
    const reminders = data.reminders.filter(r => validReminder(r) && screen(r.text).length === 0)
      .slice(0, REMINDER_LIMITS.maxOpen)
      .map(r => Object.freeze({ id: r.id, text: r.text, due: r.due, set: r.set }))
      .sort((a, b) => Date.parse(a.due) - Date.parse(b.due));
    return { reminders, problem: reminders.length === data.reminders.length ? null : "partly_unreadable" };
  } catch {
    return { reminders: [], problem: "unreadable" };
  }
}

export function encodeReminders(reminders) {
  return JSON.stringify({ v: REMINDER_VERSION, reminders: reminders.map(({ id, text, due, set }) => ({ id, text, due, set })) });
}

export function loadReminders(storage = deviceStorage(), screen = () => []) {
  try { return decodeReminders(storage?.getItem(REMINDER_STORAGE_KEY) ?? null, screen); }
  catch { return { reminders: [], problem: "unavailable" }; }
}

export function saveReminders(reminders, storage = deviceStorage()) {
  try { storage.setItem(REMINDER_STORAGE_KEY, encodeReminders(reminders)); return true; }
  catch { return false; }
}
