/**
 * REMIND-ASK-1: the buttons under her last answer about a reminder. One press
 * says what the owner would type: a time she asked for, which of three she
 * should cancel, or that a cancelled one comes back.
 */
import { dueLabel } from "./athena-reminders.mjs";
import { dayKey } from "./routine-rules.mjs";
import { timeChoices } from "./remind-ask.mjs";
import { completeOpen } from "./timer-ask.mjs";

const short = text => (text.length > 42 ? `${text.slice(0, 40).trimEnd()}…` : text);

/**
 * @param {object|null} about what her last answer was about (see reminder-moves.mjs)
 * @param {object[]} reminders the ones she holds now
 * @returns {{ label?: string, thing?: string, said: string, order?: string, move?: object, once?: string, off?: object }[]}
 *   `label` is a text of the app, `thing` the owner's own words or a time. `order`
 *   is read as if it was typed, `move` goes to planMove, `once` is a routine that
 *   should come a single time, `off` goes to planOff (reminder-mend.mjs).
 */
export function reminderSteps(about, reminders, now) {
  if (about?.kind === "open") return timeChoices(about.open, now).map(({ label, said }) => ({ ...(label ? { label } : { thing: said }), said, order: completeOpen(about.open, said, now) })).filter(step => step.order && step.order !== "drop");
  if (about?.kind === "when") return timeChoices({ kind: "reminder", what: "to" }, now).map(({ label, said }) => ({ label, said, move: { action: "move", it: true, when: { to: said.toLowerCase() } } }));
  if (about?.kind === "which") {
    const rows = reminders.filter(r => about.ids.includes(r.id)).slice(0, 5);
    // Two with the same words are told apart by their time.
    return rows.map(r => { const name = rows.some(other => other !== r && other.text.toLowerCase() === r.text.toLowerCase()) ? `${short(r.text)}, ${dueLabel(new Date(r.due), now)}` : short(r.text); return { thing: name, said: name, move: { ...about.command, among: [r.id], choice: "all" } }; });
  }
  // "On the 1st of the month" may have meant this one time.
  if (about?.kind === "repeats") return [{ label: "Just once", said: "Just once", once: about.id }];
  // REMIND-MEND-1: she asked until when one that repeats should rest.
  if (about?.kind === "until") return [...(about.today ? [["Just today", 0]] : []), ["For a week", 6]].map(([label, days]) => ({ label, said: label, off: { action: "off", ids: about.ids, off: [dayKey(now), dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days))] } }));
  if (about?.kind === "dropped") {
    const back = about.rows.filter(r => Date.parse(r.due) > now).length + (about.routines?.length ?? 0), label = back > 1 ? "Put them back" : "Put it back";
    return back ? [{ label, said: label, move: { action: "back" } }] : [];
  }
  return [];
}
