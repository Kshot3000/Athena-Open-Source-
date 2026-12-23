// REMINDERS-1: her reminders in one window. A line and a time make a new one,
// below it stand the next ones and what repeats. The rules (what is allowed,
// how many, how far ahead) stay in athena-reminders.mjs and routines.mjs.
import { LOCALE, inLanguage } from "./language.mjs";
import { parseReminderCommand } from "./athena-reminders.mjs";
import { TIME } from "./reminder-times.mjs";
import { parseRoutineCommand } from "./routines.mjs";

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
/** The form as the command the chat makes from the same wish. */
export function commandOf({ text, day, time, repeat }) {
  const due = dateOf(day, time);
  if (!repeat) return { action: "set", text, due };
  const days = { daily: ALL, weekdays: WEEKDAYS, weekly: due ? [due.getDay()] : [] }[repeat];
  return { action: "add", kind: "say", text, days, times: due ? [due.getHours() * 60 + due.getMinutes()] : [] };
}
const TIME_FIRST = new RegExp(`^(${TIME}),?\\s+(?:(?:to|about)\\s+)?(.+)$`, "i");
/** The day, the time and the words in "call mum tomorrow at 5", or null when no time stands in it. */
export function readLine(line, now) {
  const words = line.trim().replace(/^remind me (?:to |about |that )?/i, ""), first = TIME_FIRST.exec(words);
  for (const ask of [`remind me to ${words}`, `remind me ${words}`]) {
    const again = parseRoutineCommand(ask);
    if (again?.action !== "add" || again.kind !== "say" || again.times.length !== 1 || /^(?:to)?$/i.test(again.text)) continue;
    const repeat = again.days.length === 7 ? "daily" : again.days.join() === WEEKDAYS.join() ? "weekdays" : again.days.length === 1 ? "weekly" : "";
    if (!repeat) return null;
    const due = new Date(now); due.setHours(0, again.times[0], 0, 0);
    while (due <= now || !again.days.includes(due.getDay())) due.setDate(due.getDate() + 1);
    return { text: again.text, due, repeat };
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
  const say = (words, tone = "") => { ui.status.textContent = words; ui.status.dataset.tone = tone; };
  function offer() { const { day, time } = fieldsOf(firstOffer(host.now())); ui.day.value = day; ui.time.value = time; ui.repeat.value = ""; cut = null; }

  // "Call mum tomorrow at 5" fills in the day and the time while it is typed.
  ui.what.addEventListener("input", () => {
    const line = ui.what.value, read = line.trim().length > 4 ? readLine(line, host.now()) : null;
    if (!read) { if (cut) offer(); return; }
    const { day, time } = fieldsOf(read.due); cut = { line, text: read.text };
    ui.day.value = day; ui.time.value = time; ui.repeat.value = read.repeat;
  });
  ui.add.addEventListener("submit", event => {
    event.preventDefault();
    const line = ui.what.value;
    const command = commandOf({ text: cut?.line === line ? cut.text : line, day: ui.day.value, time: ui.time.value, repeat: ui.repeat.value });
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
    ui.repeats.replaceChildren(...repeats.map(one => row(inLanguage(one.when), one.what, `Cancel routine: ${one.what}`, () => host.stop(one.id))));
    ui.never.hidden = repeats.length > 0;
  }
  return Object.freeze({ draw, open() { say(""); offer(); draw(); if (!root.open) root.showModal(); ui.what.focus(); } });
}
