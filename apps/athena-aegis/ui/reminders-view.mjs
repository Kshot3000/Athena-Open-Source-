// REMINDERS-1: her reminders in one window. A line and a time make a new one,
// below it stand the next ones and what repeats. REMIND-LOOK-1: they stand under
// their day, the time first, and a cancelled one can be put back. REMIND-PHONE-1:
// in a narrow window one line says when, and opens the three fields. The rules (what is allowed,
// how many, how far ahead) stay in athena-reminders.mjs and routines.mjs.
import { withThings } from "./things-later.mjs";
import { LOCALE, inLanguage } from "./language.mjs";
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
/** What the form offers first: the next full hour that is at least half an hour away. Late in the evening and at night that is nine in the morning: nobody asks to be told at midnight. */
export function firstOffer(now) {
  const at = new Date(now.getTime() + 30 * MINUTE);
  if (at.getMinutes() || at.getSeconds()) at.setHours(at.getHours() + 1, 0, 0, 0);
  if (at.getHours() >= 22) at.setDate(at.getDate() + 1); if (at.getHours() >= 22 || at.getHours() < 6) at.setHours(9, 0, 0, 0);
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
const timeOf = (due, locale = LOCALE) => due.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
/** "Tomorrow" or "Friday" in the owner's language. */
export function dayOf(due, now, locale = LOCALE) {
  const days = Math.round((new Date(due.getFullYear(), due.getMonth(), due.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / (1440 * MINUTE));
  const day = days === 0 || days === 1 ? new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(days, "day")
    : due.toLocaleDateString(locale, { weekday: "long", ...(days > 6 || days < 0 ? { day: "numeric", month: "long" } : {}) });
  return `${day[0].toLocaleUpperCase(locale)}${day.slice(1)}`;
}
/** "Tomorrow, 17:00" in the owner's language. */
export const whenOf = (due, now, locale = LOCALE) => `${dayOf(due, now, locale)}, ${timeOf(due, locale)}`;
/** "In 40 minutes" for what comes within the next twelve hours, or "". */
export function soonOf(due, now, locale = LOCALE) {
  const minutes = Math.max(1, Math.ceil((due - now) / MINUTE)), hours = Math.round(minutes / 60);
  if (due <= now || minutes > 720) return "";
  const said = new Intl.RelativeTimeFormat(locale).format(...(minutes < 90 ? [minutes, "minute"] : [hours, "hour"]));
  return `${said[0].toLocaleUpperCase(locale)}${said.slice(1)}`;
}
/** Reminders that are in order, as [day, the ones of that day]. */
export function byDay(reminders, now, locale = LOCALE) {
  const days = new Map();
  for (const one of reminders) { const day = dayOf(new Date(one.due), now, locale); days.set(day, [...days.get(day) ?? [], one]); }
  return [...days];
}
/** What an empty window offers to press: the thing, and an English line her rules read the time from. */
export const IDEAS = Object.freeze([["Take a break", "in 1 hour"], ["Call mom", "tomorrow at 9am"], ["Take my pills", "every day at 8am"]]);

const UNREAD = /\b\d{1,2}(?::\d{2})? ?[ap]\.?m\b|\b\d{1,2}:\d{2}\b|(?<!\d )\b\d{1,2}\/\d{1,2}\b(?! ?(?:cups?|an?|of|inch|pill|mile|lb|pound)\b)|\bo'?clock\b|\b(?:tomorrow|tonight)\b/i;

export function createReminders(root, host) {
  const ui = Object.fromEntries([...root.querySelectorAll("[data-remind]")].map(node => [node.dataset.remind, node]));
  let chosen = false; // The day or the time was set by hand for the line that stands there.
  let cut = null; // What she read in the line: the words without their time.
  const own = ui.repeat.querySelector("[value=own]"); // "As I wrote it", for what the other choices can't say.
  let ticking = 0;
  const say = (words, tone = "") => { ui.status.textContent = words; ui.status.dataset.tone = tone; };
  const make = (tag, words, kind) => { const node = document.createElement(tag); if (kind) node.className = kind; if (words) node.textContent = words; return node; };
  const large = text => `${text[0]?.toLocaleUpperCase() ?? ""}${text.slice(1)}`;
  function offer() { const { day, time } = fieldsOf(firstOffer(host.now())); ui.day.value = day; ui.time.value = time; own.hidden = true; ui.repeat.value = ""; cut = null; tellWhen(); }
  // Narrow windows show the day, the time and the repeat as one line; a press opens the fields.
  const unfold = open => { ui.add.toggleAttribute("data-open", open); ui.when.setAttribute("aria-expanded", String(open)); };
  function tellWhen() {
    const due = dateOf(ui.day.value, ui.time.value), often = ui.repeat.value && ui.repeat.selectedOptions[0].textContent;
    ui.when.replaceChildren(make("strong", due ? whenOf(due, host.now()) : inLanguage("Choose a day and a time.")), ...(often ? [make("small", often)] : []));
  }
  ui.when.addEventListener("click", () => unfold(!ui.add.hasAttribute("data-open")));
  // With fingers the keyboard comes when the line is touched, not by itself: it would cover the list.
  const title = root.querySelector("h2"), fingers = matchMedia("(pointer:coarse)");
  title.tabIndex = -1;
  const rest = () => (fingers.matches ? title : ui.what).focus({ preventScroll: fingers.matches });

  // "Call mum tomorrow at 5" fills in the day and the time while it is typed.
  ui.what.addEventListener("input", () => {
    const line = ui.what.value, read = line.trim().length > 4 ? readLine(line, host.now()) : null;
    if (!read) { if (cut) offer(); return; }
    const { day, time } = fieldsOf(read.due); cut = { line, text: read.text, command: read.command };
    own.hidden = !read.command; ui.day.value = day; ui.time.value = time; ui.repeat.value = read.repeat; tellWhen();
    if (read.command) { const when = whenHere(read.command); say(`${when[0].toUpperCase()}${when.slice(1)}`); } else say("");
  });
  // Another day or time by hand: from here on the form counts.
  for (const field of [ui.day, ui.time]) field.addEventListener("change", () => { chosen = true; if (ui.repeat.value === "own") { ui.repeat.value = ""; own.hidden = true; say(""); } });
  for (const field of [ui.day, ui.time, ui.repeat]) field.addEventListener("change", tellWhen);
  ui.add.addEventListener("submit", event => {
    event.preventDefault();
    const line = ui.what.value;
    const command = ui.repeat.value === "own" && cut?.command || commandOf({ text: cut?.line === line ? cut.text : line, day: ui.day.value, time: ui.time.value, repeat: ui.repeat.value }, host.now());
    if (!line.trim()) { say("Write what she should remind you of."); ui.what.focus(); return; }
    // "Meds at 8am and 8pm" holds a time she can't read: the one the form offers by itself would be wrong.
    if (cut?.line !== line && !chosen && !ui.repeat.value && UNREAD.test(line)) { chosen = true; unfold(true); say("I can't read when that is. Choose the day and the time here, then press Add.", "error"); ui.day.focus(); return; }
    if (command.action === "set" ? !command.due : !command.times.length) { unfold(true); say("Choose a day and a time."); return; }
    if (command.due && command.due <= host.now()) { say("That time has already passed. Give me a later one.", "error"); unfold(true); ui.time.focus(); return; }
    const { ok, reply } = host.add(command);
    say(reply, ok ? "" : "error");
    if (ok) { ui.what.value = ""; chosen = false; offer(); unfold(false); rest(); }
  });
  ui.close.addEventListener("click", () => root.close());

  // An idea fills in the form and nothing more: setting it stays the owner's own press.
  ui.ideas.replaceChildren(...IDEAS.map(([what, when]) => {
    const button = make("button"); button.type = "button"; button.append(make("strong", what), make("small"));
    button.addEventListener("click", () => {
      const read = readLine(`${what} ${when}`, host.now()), { day, time } = fieldsOf(read.due);
      ui.what.value = inLanguage(what); ui.day.value = day; ui.time.value = time; own.hidden = true; ui.repeat.value = read.repeat; cut = null; tellWhen();
      say(""); ui.submit.focus();
    });
    return button;
  }));
  /** A row with the way to cancel it; what was cancelled can be put back until something else is done. */
  function row(id, what, label, cancel, back, ...parts) {
    const li = make("li", "", seen && !seen.has(id) ? "remind-row remind-new" : "remind-row"), button = make("button", "×", "remind-cancel"), words = make("span"), strong = make("strong", large(what), "remind-words");
    strong.translate = false; words.append(strong); button.type = "button"; button.setAttribute("aria-label", label);
    button.addEventListener("click", () => {
      cancel(); say("");
      const undo = make("button", "Put it back"); undo.type = "button";
      undo.addEventListener("click", () => { const ok = back(); say(ok ? "Put back." : "That time has already passed. Give me a later one.", ok ? "" : "error"); rest(); });
      // The owner's own words stay as they are, whatever language stands around them.
      const gone = make("span", inLanguage("Cancelled: {}.").replace("{}", () => large(what))); gone.translate = false;
      ui.status.append(gone, undo); undo.focus();
    });
    withThings(things => things.showThing(li, what)); li.append(words, button); for (const [place, node] of parts) (place === "first" ? li : words)[place === "first" ? "prepend" : "append"](node);
    return li;
  }
  let seen = null; // What the open window has shown already: only what comes after it lights up.
  const soon = () => { const first = host.reminders()[0], node = ui.next.querySelector(".remind-soon"); if (node && first) node.textContent = soonOf(new Date(first.due), host.now()); };
  function draw() {
    // Opening draws it. Closed, every change would read all the ideas again for nobody.
    if (!root.open) return;
    const now = host.now(), next = host.reminders(), repeats = host.routines();
    ui.next.replaceChildren(...byDay(next, now).flatMap(([day, ones]) => [make("li", day, "remind-day"), ...ones.map(one => {
      const time = make("time", timeOf(new Date(one.due)), "remind-at"); time.dateTime = one.due;
      return row(one.id, one.text, `Cancel reminder: ${one.text}`, () => host.cancel(one), () => host.restore(one), ["first", time], ...(one === next[0] ? [["last", make("small", "", "remind-soon remind-note")]] : []));
    })]));
    soon();
    ui.repeats.replaceChildren(...repeats.map(one => row(one.id, one.what, `Cancel routine: ${one.what}`, () => host.stop(one.id), () => host.resume(one.id), ["last", make("small", one.when, "remind-note")])));
    if (root.open) {
      seen = new Set([...next, ...repeats].map(one => one.id));
      if (fingers.matches) root.querySelector(".remind-new")?.scrollIntoView({ block: "nearest" });
    }
    ui.none.hidden = next.length + repeats.length > 0; ui.never.hidden = repeats.length > 0;
    for (const [list, head] of [[next, ui.nexthead], [repeats, ui.repeatshead]]) head.hidden = !list.length;
    [...ui.ideas.children].forEach((button, i) => { const { due, repeat } = readLine(IDEAS[i].join(" "), now); button.lastChild.textContent = repeat ? `${inLanguage("Every day")}, ${timeOf(due)}` : whenOf(due, now); });
  }
  root.addEventListener("close", () => { clearInterval(ticking); seen = null; });
  return Object.freeze({ draw, open() { say(""); offer(); unfold(false); if (!root.open) root.showModal(); draw(); clearInterval(ticking); ticking = setInterval(soon, 20_000); rest(); } });
}
