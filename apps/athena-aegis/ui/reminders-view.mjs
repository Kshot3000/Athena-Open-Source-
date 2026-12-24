// REMINDERS-1: her reminders in one window. A line and a time make a new one,
// below it stand the next ones and what repeats. The rules (what is allowed,
// how many, how far ahead) stay in athena-reminders.mjs and routines.mjs.
import { LOCALE } from "./language.mjs";
import { parseReminderCommand } from "./athena-reminders.mjs";
import { TIME } from "./reminder-times.mjs";
import { nextTimes, parseRoutineCommand } from "./routines.mjs";
import { whenHere } from "./routine-words.mjs";
import { dayKey, tidyRule } from "./routine-rules.mjs";

const MINUTE = 60_000, pad = n => String(n).padStart(2, "0");
/** A date as the two fields of a form hold it, in the owner's own time. */
export const fieldsOf = at => ({ day: `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`, time: `${pad(at.getHours())}:${pad(at.getMinutes())}` });
/** The two fields as a date, or null when one is empty. */
export function dateOf(day, time) {
  const at = day && time ? new Date(`${day}T${time}`) : null;
  return at && !Number.isNaN(at.getTime()) ? at : null;
}
/** What the form offers first: the next full hour that is at least half an hour away. */
export function firstOffer(now) {
  const at = new Date(now.getTime() + 30 * MINUTE);
  if (at.getMinutes() || at.getSeconds()) at.setHours(at.getHours() + 1, 0, 0, 0);
  return at;
}
const ALL = [0, 1, 2, 3, 4, 5, 6], WEEKDAYS = [1, 2, 3, 4, 5];
/** The form as the command the chat makes from the same wish. With `now`, a first day further on is kept. */
export function commandOf({ text, day, time, repeat }, now = null) {
  const due = dateOf(day, time);
  if (!repeat) return { action: "set", text, due };
  const command = { action: "add", kind: "say", text, days: { daily: ALL, weekdays: WEEKDAYS }[repeat] ?? (due ? [due.getDay()] : []), times: due ? [due.getHours() * 60 + due.getMinutes()] : [] };
  if (!due) return command;
  const { days } = command, other = { week2: { unit: "week", step: 2, days }, month: { unit: "month", on: [due.getDate()] }, year: { unit: "year" } }[repeat];
  if (other) return { ...command, every: tidyRule(other), from: day };
  const begins = now && dayKey(nextTimes(command, now, 1)[0]) < day;
  return begins ? { ...command, every: tidyRule({ unit: "week", days }), from: day } : command;
}
const TIME_FIRST = new RegExp(`^(${TIME}),?\\s+(?:(?:to|about)\\s+)?(.+)$`, "i");
/** Which choice of the form says the same as this routine: "" when none does. */
function choiceFor({ days, every, times }) {
  if (times.length !== 1) return "";
  if (!every || every.unit === "week" && every.step === 1) return days.length === 7 ? "daily" : days.join() === WEEKDAYS.join() ? "weekdays" : days.length === 1 ? "weekly" : "";
  if (every.unit === "week") return every.step === 2 && every.days.length === 1 ? "week2" : "";
  return every.step === 1 && (every.unit === "year" ? "year" : every.unit === "month" && every.on?.length === 1 ? "month" : "") || "";
}
/** The day, the time and the words in "call mum tomorrow at 5", or null when no time stands in it. What the form has no choice for comes with its whole `command`. */
export function readLine(line, now) {
  const words = line.trim().replace(/^remind me (?:to |about |that )?/i, ""), first = TIME_FIRST.exec(words);
  for (const ask of [`remind me to ${words}`, `remind me ${words}`]) {
    const again = parseRoutineCommand(ask, now);
    if (again?.action !== "add" || again.kind !== "say" || /^(?:to)?$/i.test(again.text)) continue;
    // "Pay the rent every month": the day is one of the fields.
    const open = again.reason === "which_day" && { month: "month", week: "weekly", date: "year" }[again.open.ask];
    if (again.reason && !open) return null;
    const due = open ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, again.times[0]) : nextTimes({ ...again, until: undefined }, now, 1)[0], repeat = open || !again.until && !again.lasts && choiceFor(again);
    // The last day of a month is not its 28th.
    const last = again.every?.on?.[0] === 31 && due.getDate() !== 31;
    return repeat && !last ? { text: again.text, due, repeat } : { text: again.text, due, repeat: "own", command: again };
  }
  const once = parseReminderCommand(first ? `remind me ${first[1]} to ${first[2]}` : `remind me to ${words}`, now);
  return once?.action === "set" && once.due && once.text ? { text: once.text, due: once.due, repeat: "" } : null;
}
/** "Tomorrow, 17:00" in the owner's language. */
export function whenOf(due, now, locale = LOCALE) {
  const days = Math.round((new Date(due.getFullYear(), due.getMonth(), due.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / (1440 * MINUTE));
  const time = due.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  const day = days === 0 || days === 1 ? new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(days, "day")
    : due.toLocaleDateString(locale, { weekday: "long", ...(days > 6 || days < 0 ? { day: "numeric", month: "long" } : {}) });
  return `${day[0].toLocaleUpperCase(locale)}${day.slice(1)}, ${time}`;
}

export function createReminders(root, host) {
  const ui = Object.fromEntries([...root.querySelectorAll("[data-remind]")].map(node => [node.dataset.remind, node]));
  let cut = null; // What she read in the line: the words without their time.
  const own = ui.repeat.querySelector("[value=own]"); // "As I wrote it", for what the other choices can't say.
  const say = (words, tone = "") => { ui.status.textContent = words; ui.status.dataset.tone = tone; };
  function offer() { const { day, time } = fieldsOf(firstOffer(host.now())); ui.day.value = day; ui.time.value = time; own.hidden = true; ui.repeat.value = ""; cut = null; }

  // "Call mum tomorrow at 5" fills in the day and the time while it is typed.
  ui.what.addEventListener("input", () => {
    const line = ui.what.value, read = line.trim().length > 4 ? readLine(line, host.now()) : null;
    if (!read) { if (cut) offer(); return; }
    const { day, time } = fieldsOf(read.due); cut = { line, text: read.text, command: read.command };
    own.hidden = !read.command; ui.day.value = day; ui.time.value = time; ui.repeat.value = read.repeat;
    if (read.command) { const when = whenHere(read.command); say(`${when[0].toUpperCase()}${when.slice(1)}`); } else say("");
  });
  // Another day or time by hand: from here on the form counts.
  for (const field of [ui.day, ui.time]) field.addEventListener("change", () => { if (ui.repeat.value === "own") { ui.repeat.value = ""; own.hidden = true; say(""); } });
  ui.add.addEventListener("submit", event => {
    event.preventDefault();
    const line = ui.what.value;
    const command = ui.repeat.value === "own" && cut?.command || commandOf({ text: cut?.line === line ? cut.text : line, day: ui.day.value, time: ui.time.value, repeat: ui.repeat.value }, host.now());
    if (!line.trim()) { say("Write what she should remind you of."); ui.what.focus(); return; }
    if (command.action === "set" ? !command.due : !command.times.length) { say("Choose a day and a time."); return; }
    if (command.due && command.due <= host.now()) { say("That time has already passed. Give me a later one.", "error"); ui.time.focus(); return; }
    const { ok, reply } = host.add(command);
    say(reply, ok ? "" : "error");
    if (ok) { ui.what.value = ""; offer(); ui.what.focus(); }
  });
  ui.close.addEventListener("click", () => root.close());

  function row(when, what, label, cancel) {
    const li = document.createElement("li"), words = document.createElement("span"), strong = document.createElement("strong"), small = document.createElement("small"), button = document.createElement("button");
    strong.textContent = `${what[0]?.toLocaleUpperCase() ?? ""}${what.slice(1)}`; small.textContent = when; words.append(strong, small);
    button.type = "button"; button.textContent = "Cancel"; button.setAttribute("aria-label", label);
    button.addEventListener("click", () => { cancel(); say(""); (root.querySelector(".memory-list button") ?? ui.what).focus(); });
    li.append(words, button); return li;
  }
  function draw() {
    const now = host.now(), next = host.reminders(), repeats = host.routines();
    ui.next.replaceChildren(...next.map(one => row(whenOf(new Date(one.due), now), one.text, `Cancel reminder: ${one.text}`, () => host.cancel(one))));
    ui.none.hidden = next.length > 0;
    ui.repeats.replaceChildren(...repeats.map(one => row(one.when, one.what, `Cancel routine: ${one.what}`, () => host.stop(one.id))));
    ui.never.hidden = repeats.length > 0;
  }
  return Object.freeze({ draw, open() { say(""); offer(); draw(); if (!root.open) root.showModal(); ui.what.focus(); } });
}
