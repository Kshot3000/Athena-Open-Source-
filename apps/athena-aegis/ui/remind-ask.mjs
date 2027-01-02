/**
 * REMIND-ASK-1: "remind me later to call the bank" names no time, "remind me at
 * 5" no thing. Both were refused with a line under the Ask bar. She asks for
 * what is missing, "at 3" or one press answers her, and only then is it set.
 * timer-ask.mjs does the same for a timer and an alarm.
 */
import { RegExp } from "./kept-pattern.mjs";
import { beforeQuestion, completeBefore } from "./before-thing.mjs";
import { repeatChoices } from "./routine-rules.mjs";
import { CLOCK_WORDS, PART_HOURS, SPAN, TIME, WEEKDAYS, isDay, isWhole, parseClock, resolveTime, spanMs } from "./reminder-times.mjs";

const flat = text => String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
const VAGUE = "(?:(?:a (?:bit|little) )?later(?: on)?(?: today)?|in a (?:little )?(?:bit|while|minute|moment|sec(?:ond)?)(?: or (?:so|two))?|in a few(?: minutes)?|soon|shortly|(?:sometime|at some point)(?: (?:today|later|soon))*|today|(?:some )?other time|another time|one day)";
const VAGUE_FIRST = new RegExp(`^${VAGUE},? (?=(?:to|about|that|of) )`, "i"), VAGUE_LAST = new RegExp(`,? ${VAGUE}$`, "i"), ONLY_VAGUE = new RegExp(`^${VAGUE}$`, "i"), SOON = /\b(?:bit|minute|moment|sec(?:ond)?|few|soon|shortly)\b/i;
const EVENT = "(?:when(?:ever)?|once|as soon as|next time|before|after) (?:i|i'm|we|we're|he|she|they|you|it|my|the)\\b.*?";
const EVENT_FIRST = new RegExp(`^${EVENT},? (?=(?:to|about|that) )`, "i"), EVENT_LAST = new RegExp(`,? ${EVENT}$`, "i");
const WEEK_SAID = `(?:sometime |some time |at some point )?next week(?: at (${CLOCK_WORDS}))?`, NEXT_WEEK = new RegExp(`^${WEEK_SAID},? (?=(?:to|about|that|of) )|,? ${WEEK_SAID}$`, "i");
/** What she says back: "call my mom" is "call your mom". */
const YOURS = { my: "your", mine: "yours", me: "you", i: "you", "i'm": "you're", "i've": "you've", "i'll": "you'll", myself: "yourself", our: "your", we: "you", us: "you", am: "are" };
export const toYou = text => flat(text).replace(/[\p{L}']+/gu, word => YOURS[word.toLowerCase()] ?? word);

/**
 * What is missing in an order that could not be set: { kind: "reminder", what, soon, event } without a time,
 * { kind: "reminder", when } without a thing. Null when a question would not help.
 * @param {{ reason: string, said?: string, phrase?: string, text: string }} command from parseReminderCommand
 */
export function openReminder(command) {
  if (command?.action !== "set") return null;
  // "Remind me to feed the cat and remind me to lock up" is one with two things.
  const body = flat(command.said).replace(/ and (?:please |also |then )?remind me (?:to |about )?/gi, " and ");
  if (command.reason === "no_text") return { kind: "reminder", when: body };
  // "At 9 today", said at noon: the thing is known, and only the hour is asked again.
  if (command.reason === "past" && !/^today$/i.test(flat(command.phrase))) {
    const thing = flat(command.text), at = body.toLowerCase().indexOf(thing.toLowerCase()), joiner = /\b(?:to|about|that|of)$/i.exec(body.slice(0, Math.max(at, 0)).trim());
    return thing && at >= 0 ? { kind: "reminder", what: `${joiner ? joiner[0] : "to"} ${thing}`, past: true } : null;
  }
  const week = NEXT_WEEK.exec(body);
  if (command.reason === "which_day" || week && command.reason === "no_time") {
    const m = week, what = m && flat(body.replace(m[0], " "));
    return what && /^(?:to|about|that|of) \S/i.test(what) ? { kind: "reminder", what, week: true, ...(m[1] ?? m[2] ? { clock: m[1] ?? m[2] } : {}) } : null;
  }
  if (!["no_time", "event", "past"].includes(command.reason) || !body) return null;
  if (ONLY_VAGUE.test(body) || /^(?:to|of|about) (?:do )?(?:something|sth)$/i.test(body)) return { kind: "reminder", what: "", soon: SOON.test(body) };
  let what = body.replace(VAGUE_FIRST, "").replace(VAGUE_LAST, ""); const vague = body.slice(0, body.length - what.length) + body.slice(what.length);
  const event = command.reason === "event"; if (event) { const rest = what.replace(EVENT_FIRST, ""); what = rest !== what ? rest : what.replace(EVENT_LAST, ""); if (what === body || !what) return null; }
  return { kind: "reminder", what, ...(SOON.test(vague) && what !== body && !event ? { soon: true } : {}), ...(event ? { event: true } : {}) };
}
const BARE = /^(?:(?:hey|hi|ok|okay)[, ]+)?(?:athena[,:]? )?(?:(?:can|could|would|will) you )?(?:please )?(?:(?:set|create|make|add|give me|i need|i want)(?: me)?(?: up)? (?:an?|another|a new|a quick) reminder|remind me(?: (?:of|about) something)?|new reminder)(?: please)?[.!?]*$/i;
/** "Set a reminder", and nothing else. */
export const bareReminder = text => BARE.test(flat(text)) ? { kind: "reminder", what: "" } : null;

export function reminderQuestion(open) {
  if (open.before) return beforeQuestion(open.before);
  // Asked for in another language (reminder-tongues.mjs): one plain text around the owner's own words.
  if (open.own) return open.what ? `${open.past ? "That time has already passed. " : ""}When should I remind you to ${open.what.replace(/^to /, "")}?` : "What should I remind you of?";
  if (!open.what) return open.when ? `What should I remind you of ${/^(?:at|in|on|by|to|today|tonight|tomorrow|this|next|after|before)\b/i.test(open.when) ? "" : "at "}${open.when}?` : "What should I remind you of?";
  const joined = /^(?:to|about|that|of) /i.test(open.what);
  if (open.none) return `${open.none} Tell me when, and I will set one.`;
  if (open.week) return `Which day next week should I remind you ${toYou(open.what)}?`;
  return `${open.event ? "I can't tell when that happens: I only go by the clock. " : open.past ? "That time has already passed. " : ""}When should I remind you ${joined ? toYou(open.what) : "of that"}?`;
}

const LEAD = /^(?:(?:um+|uh+|ok|okay|oh|yes|yeah|maybe|let's say|say|how about|just|make it|remind me|do it)[, ]+)+/i, TAIL = /(?:,? (?:please|pls|thanks|thank you|then|is fine|is good|works|would be (?:great|good)))+$/i;
const PART_ONLY = { morning: "in the morning", "the morning": "in the morning", afternoon: "this afternoon", "the afternoon": "this afternoon", evening: "this evening", "the evening": "this evening", night: "tonight" };
/** A time said alone: "3", "at half past 3", "an hour", "the evening", "in a bit". */
export function timeSaid(text) {
  const said = flat(text).replace(/[.!?]+$/, "").replace(LEAD, "").replace(TAIL, "").trim(); if (!said || said.length > 60) return "";
  if (PART_ONLY[said.toLowerCase()]) return PART_ONLY[said.toLowerCase()];
  if (ONLY_VAGUE.test(said) && !/^today$/i.test(said)) return SOON.test(said) ? "in 10 minutes" : "in 1 hour";
  return [said, /^\d{1,3}$/.test(said) && Number(said) > 12 ? "" : `at ${said}`, `in ${said}`, `on ${said}`].find(each => each && isWhole(each)) ?? "";
}
const NO_THING = /^(?:what|why|how|who|where|when|which|is|are|was|do|does|did|can|could|will|would|thanks?|thank you|ok(?:ay)?|yes|yeah|no|nope|sure|hi|hello|hey|stop|undo|tell me|show me)\b|\?\s*$/i;
const BEFORE = new RegExp(`^(?:(${SPAN})|a (?:little|bit|little bit)) (?:before(?:hand)?|earlier|ahead)(?: (?:that|then|it|of time))?$`, "i"), EVERY = /^(?:every|each|daily|weekly|on weekdays|(?:mon|tues|wednes|thurs|fri|satur|sun)days)\b.{0,60}\d/i;
const DAY_SAID = new RegExp(`^(?:on |next |this )?(${WEEKDAYS.join("|")})(?: next week)?(?:,? (.+))?$`, "i"), MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "Tuesday at 5", said about next week, as "on 29 December at 5". */
function nextWeek(open, said, now) {
  const m = DAY_SAID.exec(said); if (!m) return "";
  const at = new Date(now); at.setDate(at.getDate() + (8 - (at.getDay() || 7)) + (WEEKDAYS.indexOf(m[1].toLowerCase()) + 6) % 7);
  const day = `on ${at.getDate()} ${MONTHS[at.getMonth()]}`, hour = PART_HOURS[flat(m[2]).toLowerCase().replace(/^in the /, "")], clock = hour ? `at ${hour}:00` : m[2] ?? (open.clock ? `at ${open.clock}` : "");
  return [`${day} ${clock}`.trim(), `${day} at ${clock}`].find(each => isWhole(each)) ?? "";
}
/** The whole order once the missing part is said, null when it is about something else. */
export function completeReminder(open, text, now = new Date()) {
  const said = flat(text).replace(/[.!]+$/, "");
  // REMIND-BEFORE-1: she asked for the hour of the thing, not for that of the reminder.
  if (open.before) return completeBefore(open.before, said, now) || null;
  if (open.what) {
    const early = BEFORE.exec(said.replace(LEAD, "").replace(TAIL, "")), due = early && dueIn(open.what, now);
    const when = due ? clockThen(new Date(due - (early[1] ? spanMs(early[1]) : 15 * 60e3)), now) : EVERY.test(said) ? said : open.week && nextWeek(open, said.replace(LEAD, "").replace(TAIL, ""), now) || timeSaid(said), joined = /^(?:to|about|that|of) /i.test(open.what) ? open.what : `to ${open.what}`;
    return when && `remind me ${when} ${joined}` || null;
  }
  if (!said || said.length > 200 || NO_THING.test(said) || timeSaid(said)) return null;
  const thing = said.replace(/^(?:it's |that's )(?=(?:to|about) )/i, "");
  return open.when ? `remind me ${isWhole(open.when) ? open.when : `at ${open.when}`} ${/^(?:to|about|that|of) /i.test(thing) ? thing : `to ${thing}`}` : `remind me${/^(?:to|about|that|of) /i.test(thing) ? "" : ":"} ${thing}`;
}

const DUE_BY = new RegExp(`\\b(?:by|at) (${CLOCK_WORDS})$`, "i"), clock = date => `${date.getHours() % 12 || 12}:${String(date.getMinutes()).padStart(2, "0")} ${date.getHours() < 12 ? "am" : "pm"}`;
/** The time the thing itself has: four o'clock, in "to leave by 4". */
function dueIn(what, now) { const m = DUE_BY.exec(what); return m && parseClock(m[1]) ? resolveTime(`at ${m[1]}`, now).due ?? null : null; }
const clockThen = (at, now) => `${at.toDateString() === now.toDateString() ? "at" : "tomorrow at"} ${clock(at)}`;
/**
 * The times under her question, as { label, said }: `label` is a text of the
 * app, `said` what one press says for the owner. A time of day alone has no label.
 */
export function timeChoices(open, now) {
  const same = label => ({ label, said: label }), hour = now.getHours();
  if (open.kind === "timer") return ["5 minutes", "10 minutes", "20 minutes"].map(same);
  if (open.kind === "alarm") return ["6:00 am", "7:00 am", "8:00 am"].map(said => ({ said }));
  if (open.kind === "repeat") return repeatChoices(open).map(same);
  if (!open.what || open.before) return [];
  if (open.week) return ["Monday", "Wednesday", "Friday"].map(same);
  // "Leave by 4": before that, not at it.
  const due = dueIn(open.what, now);
  if (due) {
    const before = [["15 minutes before", 15], ["30 minutes before", 30], ["1 hour before", 60]].filter(([, minutes]) => due - minutes * 60e3 - now > 60e3);
    if (before.length) return before.map(([label]) => same(label));
  }
  if (open.soon) return ["In 10 minutes", "In 30 minutes", "In 1 hour"].map(same);
  return [hour < 23 && "In 1 hour", hour < 5 ? "Today at 9" : hour < 18 && "Tonight at 8", "Tomorrow at 9"].filter(Boolean).map(same);
}

/** Without "hey Athena, can you please" before it and "please" after it. */
const plain = ask => flat(ask).replace(/[.?!\s]+$/, "").replace(/^(?:(?:hey|hi|ok|okay|and|so)[, ]+)*(?:athena[,:]? )?(?:(?:can|could|would|will) you )?(?:please )?/i, "").replace(/,? (?:please|thanks|thank you)$/i, "");
const SURE = /^(?:make sure|be sure|ensure)(?: that)? (?:(i'm|i am|we're|we are)|(?:i|we)|(to)) (.+)$/i, CLOCK_AT_END = new RegExp(`\\b(?:at|for) ${CLOCK_WORDS}$`, "i");
/**
 * "Make sure I leave by 4", "make sure I don't miss the call at 3": the words
 * after "remind me", and `ask` when the time in them is the thing's own.
 * `order` is a whole order. Null without a time in it: then it may be a wish for
 * one of her answers.
 */
export function makeSure(ask) {
  const m = SURE.exec(plain(ask)); if (!m || /[.;:!?]\s/.test(m[3])) return null;
  const body = m[3], not = /^(?:don't|do not|never|not) (?:(forget)|miss|sleep through|skip|(?:be |get )?late (?:for|to)) ?(.+)$/i.exec(body);
  if (not?.[1]) return { said: /^(?:to|about|that) /i.test(not[2]) ? not[2] : `about ${not[2]}` };
  if (not) return { said: `about ${not[2]}`, ask: true };
  const up = m[1] && /^(?:up|awake)(?: and \w+)? (?:by|at|before) (.+)$/i.exec(body); if (up && isWhole(`at ${up[1]}`)) return { order: `wake me up at ${up[1]}` };
  const what = `to ${m[1] ? "be " : ""}${body}`;
  if (new RegExp(`\\bby ${CLOCK_WORDS}$`, "i").test(what) || m[1] && CLOCK_AT_END.test(what)) return { said: what, ask: true };
  return new RegExp(`\\S (?:${TIME})$`, "i").test(what) ? { said: what } : null;
}

const ABOUT = "(?:(?<to>to)|for|about|of|on|that) (?<thing>.{2,80})", whole = each => new RegExp(`^${each}$`, "i");
const YES_NO = [
  `(?:did|have) (?:i|we|you)(?: already)? (?:set|setup|made?|add(?:ed)?|got|get|created?)(?: up| me)? (?:an?|any|the|that|my) reminders? ${ABOUT}`,
  `do (?:i|we|you) (?:already )?have (?:an?|any|the|my) reminders?(?: set)?(?: up)? ${ABOUT}`,
  `is there (?:already )?(?:an?|any) reminder(?: set)?(?: up)? ${ABOUT}`,
  `are you (?:going to remind|gonna remind|reminding) me ${ABOUT}`,
].map(whole);
const WHEN = [
  `(?:when|what time) (?:are you (?:going to remind|gonna remind|reminding)|(?:will|do) you remind) me ${ABOUT}`,
  `(?:when|what time)(?:'s| is| did i set) (?:my|the) reminder ${ABOUT}`,
  `(?:when|what time) (?:will|do) i get reminded ${ABOUT}`,
  "(?:when|what time)(?:'s| is) (?:my|the) (?<thing>.{2,60}?) reminder(?: set)?(?: for)?",
  "what reminders? do i have (?:for|about) (?<thing>.{2,80})",
].map(whole);
/**
 * "Did I set a reminder for the bank?": { query, words, yes }, or null.
 * A day is no name: "for tomorrow" asks for the list.
 */
export function asksAfter(ask) {
  const said = plain(ask).replace(/ (?:yet|already|again|by any chance)$/i, "");
  for (const each of [...YES_NO, ...WHEN]) {
    const m = each.exec(said);
    if (!m) continue;
    const { thing, to } = m.groups, named = !/\b(?:to|for|about|of|on|that) $/i.test(m[0].slice(0, m[0].toLowerCase().lastIndexOf(thing.toLowerCase())));
    return isDay(thing) || isWhole(thing) || /^(?:next|last|first|other)$/i.test(thing) ? null : { query: thing, words: `${to ? "to" : named ? "about the" : "about"} ${thing}`, yes: YES_NO.includes(each) };
  }
  return null;
}
