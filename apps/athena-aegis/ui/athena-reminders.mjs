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

export const REMINDER_LIMITS = Object.freeze({
  maxOpen: 12,
  maxTextChars: 160,
  minLeadMs: 60 * 1000,
  maxLeadMs: 366 * 24 * 60 * 60 * 1000,
});
export const REMINDER_STORAGE_KEY = "athena.reminders.v1";
export const REMINDER_VERSION = 1;
// Delivered later than this after its time, a reminder says it came due
// while the app was closed.
export const LATE_AFTER_MS = 2 * 60 * 1000;

const flatten = text => String(text ?? "").replace(/\s+/g, " ").trim();
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const NUMBER_WORDS = Object.freeze({
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
  nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, "forty-five": 45,
});
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const PART_HOURS = Object.freeze({ morning: 9, afternoon: 14, evening: 19, night: 21 });

const NUM = String.raw`(?:\d{1,3}|half\s+an|${Object.keys(NUMBER_WORDS).join("|")})`;
const UNIT = String.raw`(?:minutes?|mins?|hours?|hrs?|days?|weeks?)`;
const REL = String.raw`in\s+${NUM}\s+${UNIT}`;
const CLOCK = String.raw`at\s+(?:noon|midday|midnight|\d{1,2}(?::\d{2}|\.\d{2})?\s*(?:[ap]\.?m\.?)?)`;
const PART = String.raw`(?:morning|afternoon|evening|night)`;
const DAYW = String.raw`(?:today|tonight|tomorrow(?:\s+${PART})?|this\s+${PART}|(?:on\s+)?(?:next\s+)?(?:${WEEKDAYS.join("|")})(?:\s+${PART})?)`;
const TIME = String.raw`(?:${REL}|${DAYW}(?:\s+${CLOCK})?|${CLOCK}(?:\s+${DAYW})?)`;

const LEAD = String.raw`^(?:athena[,:]?\s+)?(?:please\s+)?`;
const REMIND = new RegExp(LEAD + String.raw`remind\s+me\s+([\s\S]{1,600})$`, "i");
const TIME_FIRST = new RegExp(String.raw`^(${TIME})[,]?\s+(?:to|about|that)\s+(.+)$`, "i");
const TIME_LAST = new RegExp(String.raw`^(?:to|about|that)\s+(.+?)[,]?\s+(${TIME})$`, "i");
const LIST = new RegExp(LEAD + String.raw`(?:what are my reminders|what reminders do i have|(?:show|list)\s+(?:me\s+)?(?:my\s+)?reminders)\s*\??$`, "i");
const CANCEL_ALL = new RegExp(LEAD + String.raw`(?:cancel|clear|delete)\s+all\s+(?:my\s+)?reminders\s*\.?$`, "i");
const CANCEL = new RegExp(LEAD + String.raw`(?:cancel|delete)\s+(?:the\s+|my\s+)?reminder\s+(?:to\s+|about\s+|for\s+)?([\s\S]{1,200})$`, "i");

// RELIABLE-1: the other everyday ways to ask, turned into the plain ones
// above. The model has no reminders of its own, so whatever slips past here
// she could only pretend to set.
const REPEATS = /\b(?:every (?:other )?(?:day|morning|afternoon|evening|night|week|weekday|weekend|month|year|hour|minute|(?:mon|tues|wednes|thurs|fri|satur|sun)day|\d)|each (?:day|morning|evening|night|week|month)|(?:daily|weekly|monthly|hourly)(?= at\b| to\b|$))\b/i;
const SPAN = String.raw`(\d{1,3}|half an|an?|${Object.keys(NUMBER_WORDS).join("|")})[\s-]+(seconds?|secs?|minutes?|mins?|hours?|hrs?)`;
const LISTS = /^(?:do i have any reminders?|(?:are there |have i (?:got )?|have i set )?any reminders?|(?:read|tell)(?: me)? my reminders|what(?:'s| is) on my (?:list|reminders?|reminder list|to-?do list))(?: (?:set|coming up|for))*(?: (?:today|tonight|tomorrow|this week|right now|now))?$/i;
const hasTime = body => TIME_FIRST.test(body) || TIME_LAST.test(body);
const TOO_SHORT = "remind me about your timer in 0 minutes";
function plainAsk(text) {
  const flat = flatten(text).replace(/[’]/g, "'"), ask = flat.replace(/[?.!\s]+$/, "")
    .replace(/^(?:(?:hey|hi|ok|okay)[, ]+)?(?:athena[,:]?\s+)?(?:(?:can|could|would|will) you )?(?:please )?/i, "").replace(/,? (?:please|for me|thanks|thank you)$/i, "");
  if (LISTS.test(ask)) return "list my reminders";
  let m = /^remind me (.+)$/i.exec(ask);
  // "Can you remind me how streaming works?" is a question.
  if (m) return /^(?:how|what|why|who|where|which|if|whether)\b/i.test(m[1]) ? flat : ask;
  m = /^(?:set|create|add|make|give me)(?: me)?(?: up)? an? reminder (.+)$/i.exec(ask);
  if (m) return `remind me ${m[1].replace(/^(?:for|on) (?=(?:to|about|that)\b)/i, "").replace(/\bfor (?=\d|noon|midday|midnight)/i, "at ").replace(/\bfor (?=today|tonight|tomorrow|this|next|(?:mon|tues|wednes|thurs|fri|satur|sun)day)/i, "")}`;
  m = /^(?:don't|do not|never) let me forget (?:to |about |that )?(.+)$/i.exec(ask);
  if (m) return `remind me to ${m[1]}`;
  m = /^(?:i (?:need|have|want) to remember to|i (?:must|can't|cannot)(?: not)? forget to|don't forget to) (.+)$/i.exec(ask);
  if (m) return hasTime(`to ${m[1]}`) ? `remind me to ${m[1]}` : flat;
  m = /^wake me(?: up)? (.+)$/i.exec(ask);
  if (m) return hasTime(`to wake up ${m[1]}`) ? `remind me to wake up ${morning(m[1])}` : flat;
  m = /^(?:set|create|make)(?: me)?(?: up)? (?:an? |my )?alarm (?:for |at )?(.+)$/i.exec(ask);
  if (m) return `remind me about your alarm ${morning(/^\d|^noon|^midnight/i.test(m[1]) ? `at ${m[1]}` : m[1])}`;
  m = new RegExp(`^(?:(?:set|start|create|make|give me)(?: me)?(?: up)? )?(?:an? )?timer (?:for )?${SPAN}(?: (?:for|to) (.+))?$`, "i").exec(ask) ??
    new RegExp(`^(?:(?:set|start|create|make|give me)(?: me)?(?: up)? )?(?:an? )?${SPAN} timer(?: (?:for|to) (.+))?$`, "i").exec(ask);
  if (m) return /^s/i.test(m[2]) ? TOO_SHORT : `remind me about your ${m[3] ? m[3].replace(/^(?:the|my|your) /i, "") + " " : ""}timer in ${m[1]} ${m[2]}`;
  return flat;
}
/** An alarm at a bare "6:30" means the morning. */
const morning = phrase => (/evening|night|afternoon/i.test(phrase) ? phrase
  : phrase.replace(/\bat (\d{1,2})(:\d{2})?(?= |$)(?! ?[ap]\.?m)/i, (all, hour, rest = "") => (Number(hour) > 11 || hour === "0" ? all : `at ${hour}${rest} am`)));

/** Parse an owner command. Returns null for ordinary chat. */
export function parseReminderCommand(text, now) {
  const flat = plainAsk(text);
  if (!flat) return null;
  if (flat === TOO_SHORT) return { action: "set", text: "your timer", due: null, reason: "too_soon" };
  if (REPEATS.test(flat) && REMIND.test(flat)) return { action: "set", text: flat.match(REMIND)[1], due: null, reason: "repeats" };
  if (LIST.test(flat)) return { action: "list" };
  if (CANCEL_ALL.test(flat)) return { action: "cancel_all" };
  let m = flat.match(CANCEL);
  if (m) return { action: "cancel", query: m[1].replace(/[.?]+$/, "").trim() };
  m = flat.match(REMIND);
  if (!m) return null;
  const body = m[1].replace(/[.]+$/, "").trim();
  let phrase = null, what = null;
  const first = body.match(TIME_FIRST);
  const last = body.match(TIME_LAST);
  if (first) { phrase = first[1]; what = first[2]; }
  else if (last) { what = last[1]; phrase = last[2]; }
  else {
    return { action: "set", text: body.replace(/^(?:to|about|that)\s+/i, ""), due: null, reason: "no_time" };
  }
  const resolved = resolveTime(phrase, now);
  return { action: "set", text: what.trim(), due: resolved.due, reason: resolved.reason, phrase };
}

function parseNumber(raw) {
  const word = raw.toLowerCase().replace(/\s+/g, " ");
  if (word === "half an") return 0.5;
  if (/^\d+$/.test(word)) return Number(word);
  return NUMBER_WORDS[word] ?? NaN;
}

function atHour(base, hour, minute = 0) {
  const d = new Date(base.getTime());
  d.setHours(hour, minute, 0, 0);
  return d;
}

function addDays(base, days) {
  const d = new Date(base.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

// {hour, minute, explicit} from "at 5", "at 5:30pm", "at 17.30", "at noon".
export function parseClock(raw) {
  const s = raw.toLowerCase().replace(/^at\s+/, "").replace(/(\d)\.(\d{2})/, "$1:$2").replace(/\./g, "").trim();
  if (s === "noon" || s === "midday") return { hour: 12, minute: 0, explicit: true };
  if (s === "midnight") return { hour: 0, minute: 0, explicit: true };
  const m = s.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
  if (!m) return null;
  let hour = Number(m[1]);
  const minute = m[2] ? Number(m[2]) : 0;
  if (minute > 59) return null;
  if (m[3]) {
    if (hour < 1 || hour > 12) return null;
    if (m[3] === "pm" && hour < 12) hour += 12;
    if (m[3] === "am" && hour === 12) hour = 0;
    return { hour, minute, explicit: true };
  }
  if (hour > 23) return null;
  // A zero-padded clock such as 05:30 specifies a morning time.
  return { hour, minute, explicit: hour === 0 || hour > 12 || (m[1].startsWith("0") && Boolean(m[2])) };
}

/** Resolve a time phrase against `now` (local). Returns {due, reason}. */
export function resolveTime(phrase, now) {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) throw new Error("now must be a Date");
  const p = flatten(phrase).toLowerCase();
  const rel = p.match(new RegExp(String.raw`^in\s+(${NUM})\s+(${UNIT})$`, "i"));
  if (rel) {
    const n = parseNumber(rel[1]);
    const unit = rel[2][0] === "m" ? MINUTE : rel[2][0] === "h" ? HOUR : rel[2][0] === "d" ? DAY : 7 * DAY;
    if (!Number.isFinite(n) || n <= 0) return { due: null, reason: "bad_time" };
    return check(new Date(now.getTime() + Math.round(n * unit)), now);
  }

  const clockMatch = p.match(new RegExp(CLOCK, "i"));
  const clock = clockMatch ? parseClock(clockMatch[0]) : null;
  if (clockMatch && !clock) return { due: null, reason: "bad_time" };
  const dayPart = flatten(p.replace(new RegExp(CLOCK, "i"), "")).replace(/^on\s+/, "");

  let day = null, part = null, weekday = false;
  if (dayPart) {
    let m;
    if (dayPart === "today") day = 0;
    else if (dayPart === "tonight") { day = 0; part = "night"; }
    else if ((m = dayPart.match(/^tomorrow(?:\s+(\w+))?$/))) { day = 1; part = m[1] ?? null; }
    else if ((m = dayPart.match(/^this\s+(\w+)$/))) { day = 0; part = m[1]; }
    else if ((m = dayPart.match(/^(next\s+)?(\w+day)(?:\s+(\w+))?$/))) {
      const target = WEEKDAYS.indexOf(m[2]);
      if (target < 0) return { due: null, reason: "bad_time" };
      // "Monday" on a Monday is today if the time is still ahead, else a
      // week on; "next Monday" is never today.
      day = (target - now.getDay() + 7) % 7;
      if (m[1] && day === 0) day = 7;
      weekday = day === 0;
      part = m[3] ?? null;
    } else return { due: null, reason: "bad_time" };
  }

  if (clock) {
    let { hour } = clock;
    // A bare "at 5" in the evening part or "tonight" means 5 pm.
    if (!clock.explicit && hour < 12 && (part === "evening" || part === "night" || part === "afternoon")) hour += 12;
    if (day === null) {
      // No day named: the next time the clock reads that, today or
      // tomorrow. A bare hour takes whichever of am/pm comes first.
      const options = clock.explicit || hour >= 12 ? [hour] : [hour, hour + 12];
      for (const offset of [0, 1]) {
        for (const h of options) {
          const d = atHour(addDays(now, offset), h, clock.minute);
          if (d - now >= REMINDER_LIMITS.minLeadMs) return check(d, now);
        }
      }
      return { due: null, reason: "bad_time" };
    }
    if (!clock.explicit && hour < 12 && part === null) {
      // "tomorrow at 5": a waking-hours reading, 5 am is rarely meant.
      // Take pm for 1-6, am for 7-11.
      if (hour >= 1 && hour <= 6) hour += 12;
      // "today at 9" said at noon means 9 pm.
      else if (day === 0 && atHour(now, hour, clock.minute) - now < REMINDER_LIMITS.minLeadMs) hour += 12;
    }
    return weekdayCheck(atHour(addDays(now, day), hour, clock.minute), now, weekday);
  }
  if (day === null) return { due: null, reason: "bad_time" };
  const hour = part ? PART_HOURS[part] : 9;
  if (hour === undefined) return { due: null, reason: "bad_time" };
  return weekdayCheck(atHour(addDays(now, day), hour, 0), now, weekday);
}

function weekdayCheck(due, now, sameWeekday) {
  const result = check(due, now);
  return result.reason === "past" && sameWeekday ? check(addDays(due, 7), now) : result;
}

function check(due, now) {
  const lead = due - now;
  if (lead < REMINDER_LIMITS.minLeadMs) return { due: null, reason: "past" };
  if (lead > REMINDER_LIMITS.maxLeadMs) return { due: null, reason: "too_far" };
  return { due, reason: "ok" };
}

const two = n => String(n).padStart(2, "0");
function clockLabel(d) {
  const h = d.getHours();
  const h12 = h % 12 || 12;
  return `${h12}:${two(d.getMinutes())} ${h < 12 ? "am" : "pm"}`;
}
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const startOfDay = d => atHour(d, 0, 0);

/** "today at 5:00 pm", "tomorrow at 9:00 am", "Monday 15 December at 9:00 am". */
export function dueLabel(due, now) {
  const days = Math.round((startOfDay(due) - startOfDay(now)) / DAY);
  const time = clockLabel(due);
  if (days === 0) return `today at ${time}`;
  if (days === 1) return `tomorrow at ${time}`;
  if (days === -1) return `yesterday at ${time}`;
  const weekday = WEEKDAYS[due.getDay()];
  return `${weekday[0].toUpperCase()}${weekday.slice(1)} ${due.getDate()} ${MONTHS[due.getMonth()]} at ${time}`;
}

function cleanText(raw) {
  const flat = flatten(raw).replace(/[.!]+$/, "");
  if (!flat) return "";
  // "remind me to call my sister" is kept as "call my sister".
  return flat[0].toLowerCase() === flat[0] ? flat : flat[0].toLowerCase() + flat.slice(1);
}

let idSeq = 0;
const newId = now => `r${now.getTime().toString(36)}${(idSeq++).toString(36)}`;

const TIME_HELP = "Tell me when, for example “remind me to call the bank at 3pm” or “remind me in 20 minutes to stretch”.";

/** Said after setting one, when no system notice can be promised. */
export const OPEN_ONLY = "Reminders appear while Athena is open; if the app is closed then, I will tell you when you next open it.";

/** Decide a set request. Returns {ok, reminders, reply, reason}. */
export function planReminder(reminders, command, { findings = [], now, whenClosed = OPEN_ONLY } = {}) {
  if (!(now instanceof Date)) throw new Error("now must be a Date");
  const text = cleanText(command?.text);
  const refuse = (reason, reply) => ({ ok: false, reminders, reason, reply });
  if (!text) return refuse("empty", "Tell me what to remind you of, and when.");
  if (findings.length) return refuse("aegis", "Aegis refused that reminder. It reads as an instruction to me, not something for you.");
  if (looksSecret(text)) return refuse("secret", "I will not keep that. It looks like a password, key or card number.");
  if (text.length > REMINDER_LIMITS.maxTextChars) {
    return refuse("too_long", `Keep a reminder under ${REMINDER_LIMITS.maxTextChars} characters.`);
  }
  if (command.reason === "repeats") return refuse("repeats", "To repeat a reminder, name the days and a time. For example “remind me every day at 8 to take my pills”.");
  if (command.reason === "no_time" || command.reason === "bad_time" || !command.due) {
    if (command.reason === "past") return refuse("past", "That time has already passed. Give me a later one.");
    if (command.reason === "too_soon") return refuse("too_soon", "My shortest timer is one minute.");
    if (command.reason === "too_far") return refuse("too_far", "I hold reminders for up to a year ahead.");
    return refuse(command.reason === "no_time" ? "no_time" : "bad_time", `I could not read a time in that. ${TIME_HELP}`);
  }
  if (reminders.length >= REMINDER_LIMITS.maxOpen) {
    return refuse("full", `I hold ${REMINDER_LIMITS.maxOpen} reminders and that is the limit. Cancel one first.`);
  }
  const due = command.due;
  const reminder = Object.freeze({ id: newId(now), text, due: due.toISOString(), set: now.toISOString() });
  const next = [...reminders, reminder].sort((a, b) => Date.parse(a.due) - Date.parse(b.due));
  return { ok: true, reminders: next, reason: "set", reminder,
    reply: `I will remind you ${dueLabel(due, now)}: ${text}. ${whenClosed}` };
}

export function planCancel(reminders, query, now) {
  const q = flatten(query).toLowerCase().replace(/[.?]+$/, "");
  if (!q) return { ok: false, reminders, reason: "empty", reply: "Tell me which reminder to cancel." };
  const hits = reminders.filter(r => r.text.toLowerCase().includes(q));
  if (!hits.length) return { ok: false, reminders, reason: "not_found", reply: "I hold no reminder that matches that." };
  if (hits.length > 1) {
    return { ok: false, reminders, reason: "ambiguous",
      reply: `${hits.length} reminders match. Be more specific, or cancel one in the Memory panel.` };
  }
  return { ok: true, reminders: reminders.filter(r => r !== hits[0]), reason: "cancelled", removed: hits[0],
    reply: `Cancelled. I will not remind you ${dueLabel(new Date(hits[0].due), now)} to ${hits[0].text}.` };
}

export function planCancelAll(reminders) {
  return { ok: true, reminders: [], reason: "cancelled_all",
    reply: reminders.length ? `Cancelled all ${reminders.length} ${reminders.length === 1 ? "reminder" : "reminders"}.` : "There are no reminders to cancel." };
}

export function listReply(reminders, now) {
  if (!reminders.length) return `I hold no reminders. ${TIME_HELP}`;
  return [`I hold ${reminders.length} ${reminders.length === 1 ? "reminder" : "reminders"}, kept on this device:`,
    ...reminders.map(r => `- ${dueLabel(new Date(r.due), now)}: ${r.text}`)].join("\n");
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
