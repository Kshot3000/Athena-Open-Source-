/**
 * AWAY-1: "write me an out of office message, I'm gone January 10 to 17" with
 * those days in it. The app knows the calendar; the ready-made one left every
 * day as a blank. "Back on the 18th actually" puts the day right afterwards.
 */
import { RegExp } from "./kept-pattern.mjs";
import { dayOf } from "./date-sums.mjs";

const MONTH = "(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\\.?", WEEKDAY = "(?:(?:next |this )?(?:mon|tues|wednes|thurs|fri|satur|sun)day)", NUMBER = "\\d{1,2}(?:st|nd|rd|th)?";
const DAY = `(?:${MONTH} ${NUMBER}|${NUMBER} (?:of )?${MONTH}|the ${NUMBER}|${WEEKDAY}|today|tomorrow|${NUMBER})`, TO = "(?: ?- ?| to | through | thru | until | till | til | and (?:back|returning) (?:on )?)";
const ASKS = /\bout of (?:the )?office\b|\b(?:auto|automatic|vacation|away) ?-?(?:reply|responder|response|message)\b/i, ELSE = /\b(?:set ?up|turn (?:on|off)|how do i (?:set|turn|add)|settings|movie)\b/i;
const RANGE = new RegExp(`\\b(?:from )?(${DAY})${TO}(${DAY})(?![\\d:])`, "i"), LAST = new RegExp(`\\b(?:until|till|til|through|thru) (${DAY})\\b`, "i"), BACK = new RegExp(`\\b(?:back|return(?:ing)?|in the office again)(?: in the office| at work| to work)?(?: on)? (${DAY})\\b`, "i"), ONE = new RegExp(`\\b(?:off|out|gone|away|on) (?:on )?(${DAY})\\b`, "i"), WEEK = /\b(next|this) week\b/i;
const flat = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/[–—]/g, "-").replace(/\s+/g, " ").trim(), plus = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const words = date => date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }), short = date => date.toLocaleDateString("en-US", { month: "long", day: "numeric" });
/** A day as said: "the 17th" and a bare "17" are of the month of `near`, or of the one after it. */
function dayFrom(said, now, near = null) {
  const text = said.toLowerCase().replace(/\.$/, ""), alone = /^(?:the )?(\d{1,2})(?:st|nd|rd|th)?$/.exec(text);
  if (!alone) { const found = dayOf(text.replace(/^this /, ""), near ?? now); return found && near && found < near ? null : found; }
  const from = near ?? now, n = Number(alone[1]); if (n < 1 || n > 31) return null;
  for (const month of [0, 1]) { const date = new Date(from.getFullYear(), from.getMonth() + month, n); if (date.getDate() === n && date >= plus(from, 0)) return date; } return null;
}
const nextWorkday = date => { let day = plus(date, 1); while (day.getDay() % 6 === 0) day = plus(day, 1); return day; };
/** { first, last, back } out of a sentence; what is not said is null. */
export function daysAway(said, now, near = null) {
  const text = flat(said), today = plus(new Date(now), 0); let m, first = null, last = null, back = null;
  if ((m = BACK.exec(text))) back = dayFrom(m[1], near ?? today, near);
  const rest = back ? text.replace(BACK, " ") : text;
  if ((m = RANGE.exec(rest)) && !(/^\d+$/.test(m[1]) && /^\d+$/.test(m[2]))) { first = dayFrom(m[1], today); last = first && dayFrom(m[2], today, first); }
  else if ((m = LAST.exec(rest))) { first = today; last = dayFrom(m[1], today); }
  else if ((m = WEEK.exec(rest))) { const monday = plus(today, (/next/i.test(m[1]) ? 7 : 0) - (today.getDay() + 6) % 7); first = monday < today ? today : monday; last = plus(monday, 4); }
  else if ((m = ONE.exec(rest))) first = last = dayFrom(m[1], today);
  if (back && last && back <= last) { const gone = plus(back, -1); last = gone; }
  return { first, last, back: back ?? (last ? nextWorkday(last) : null) };
}
function note({ first, last, back }, { name = "", stand = "" } = {}) {
  const gone = first && last ? first.getTime() === last.getTime() ? `on ${words(first)}` : `from ${words(first)} until ${words(last)}` : first ? `from ${words(first)}` : "at the moment";
  return `Subject: Out of the office until ${short(back)}\n\nHello,\n\nthank you for your message. I'm out of the office ${gone}, and I'll read it when I'm back on ${words(back)}.\n\nIf it can't wait, please write to ${stand || "[name] at [address]"}.\n\nThank you for your patience.\n\n${name || "[Your name]"}`;
}
/** The message with the owner's days, or "" when this asks for something else or names no day. `messages`: the chat before it. */
export function outOfOffice(said, messages = [], now = Date.now()) {
  const text = flat(said); if (text.length > 300 || ELSE.test(text)) return "";
  const last = messages.at(-1), before = messages.at(-2), open = last?.role === "assistant" && !last.source && /out of the office/i.test(last.content ?? "") && /Subject:/.test((last.content ?? "").replace(/\*/g, "")) && /\[first day\]|^Subject: Out of the office until/m.test(last.content);
  const asks = ASKS.test(text) && /\b(?:write|make|need|give|draft|create|do|want|message|reply|note|email)\b/i.test(text), days = asks ? daysAway(text, now) : open ? daysAway(text, now, daysAway(flat(before?.content), now).first) : null; if (!days) return "";
  if (asks) return days.back ? note(days) : "";
  if (text.split(" ").length > 16 || !days.first && !days.back) return "";
  const old = daysAway(flat(before?.content), now), first = days.first ?? old.first; let end = days.last ?? old.last;
  if (days.back && !days.last && end && days.back <= end) end = plus(days.back, -1);
  return days.back || end ? note({ first, last: end, back: days.back ?? nextWorkday(end) }) : "";
}
