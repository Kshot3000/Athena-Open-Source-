// SET-CARD-1: what she says when a timer, a reminder or a day is set can be read into its parts, and no letter is lost.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { handsOf, readSet, secondsOf } from "../ui/set-answer.mjs";
import { kindReply, parseReminderCommand, planReminder } from "../ui/athena-reminders.mjs";
import { planWatch } from "../ui/clocks.mjs";
import { parseRoutineCommand, planRoutine } from "../ui/routines.mjs";
import { thingFor } from "../ui/planned-things.mjs";

const NOW = new Date(2027, 0, 2, 11, 30), whole = read => read.parts.map(({ text }) => text).join(""), of = (read, kind) => read.parts.find(each => each.kind === kind)?.text;
const said = ask => planReminder([], parseReminderCommand(ask, NOW), { now: NOW }).reply;

test("timers", () => {
  for (const [ask, most, about] of [["set a timer for 9 minutes for the pasta", "9 minutes", "pasta"], ["set a timer for 25 minutes", "25 minutes", ""], ["set a timer for 90 minutes", "1 hour and 30 minutes", ""], ["set a timer for 30 seconds", "30 seconds", ""]]) {
    const reply = said(ask), read = readSet(reply, "reminder"); assert.ok(read, reply); assert.equal(read.kind, "timer"); assert.equal(whole(read), reply); assert.equal(of(read, "most"), most); assert.equal(read.about, about); if (!/seconds/.test(most)) assert.match(of(read, "rest"), /^until \d{1,2}:\d{2} [ap]m\.$/);
  }
  assert.equal(secondsOf("1 hour and 30 minutes"), 5400);
});
test("reminders", () => {
  for (const [ask, most, what] of [["remind me at 5pm to set the table", "today at 5:00 pm", "set the table."], ["remind me tomorrow at 9 am to call the dentist", "tomorrow at 9:00 am", "call the dentist."], ["remind me on friday at 3pm to take out the trash", /^Friday, January 8 at 3:00 pm$/, "take out the trash."]]) {
    const reply = said(ask), read = readSet(reply, "reminder"); assert.ok(read, reply); assert.equal(read.kind, "remind"); assert.equal(whole(read), reply); assert[most instanceof RegExp ? "match" : "equal"](of(read, "most"), most); assert.equal(of(read, "what"), what); assert.match(of(read, "note"), /^Reminders appear/);
  }
  assert.deepEqual(handsOf("today at 5:30 pm"), [165, 180]); assert.match(thingFor("call the dentist."), /tooth/);
  const reply = "Snoozed. I will remind you again today at 5:10 pm: set the table."; assert.equal(whole(readSet(reply, "reminder")), reply);
});
test("what comes again", () => {
  const made = planRoutine([], parseRoutineCommand("remind me every day at 8 am to take my pills", NOW), { now: NOW, findings: [] }), read = readSet(made.reply, "routine"); assert.ok(read, made.reply); assert.equal(whole(read), made.reply); assert.match(of(read, "most"), /^Every day at 8/); assert.match(of(read, "what"), /pills\.$/);
});
test("the calendar and the stopwatch", () => {
  const day = "It is on your calendar: Dentist, tomorrow from 3:00 pm to 4:00 pm.", read = readSet(day, "calendar"); assert.equal(whole(read), day); assert.equal(of(read, "most"), "Dentist"); assert.equal(of(read, "what"), "tomorrow from 3:00 pm to 4:00 pm.");
  let watch = null; for (const [what, later, most] of [["start", 0, "Go"], ["read", 74, "1 minute and 14 seconds"], ["lap", 75, "1 minute and 15 seconds"], ["lap", 90, "15 seconds"], ["stop", 100, "1 minute and 40 seconds"]]) { const plan = planWatch(watch, what, new Date(+NOW + later * 1000)); watch = plan.watch; const line = plan.reply.split("\n")[0], read = readSet(line, "clock"); assert.ok(read, plan.reply); assert.equal(whole(read), line); assert.equal(of(read, "most"), most); }
});
test("anything else stays a sentence", () => {
  for (const [text, source] of [["I hold 5 reminders, kept on this device:", "reminder"], ["That time has already passed. Give me a later one.", "reminder"], ["Cancelled all 2 timers.", "reminder"], ["Nothing is on your calendar tomorrow.", "calendar"], ["No stopwatch is running. Say “start a stopwatch”, and I will.", "clock"], ["Your pasta timer is set: 9 minutes, until 8:02 am.", "exact"], ["Your pasta timer is set: 9 minutes, until 8:02 am.", undefined]]) assert.equal(readSet(text, source), null, text);
  for (const file of ["clock/timer", "clock/watch", "signs/calendar", "shelves/remind-bell"]) assert.ok(existsSync(new URL(`../ui/assets/${file}.webp`, import.meta.url)), file);
});

test("SET-CARD-2: how long a timer still runs, and when an alarm rings", () => {
  const now = Date.parse("2027-01-02T12:00:00"), row = (kind, text, minutes, more) => ({ id: 1, kind, text, due: new Date(now + minutes * 60_000).toISOString(), ...more });
  for (const [kind, text, minutes, want] of [["timer", "your pasta timer", 80, "1 hour 20 minutes"], ["timer", "your timer", 9, "9 minutes"]]) { const said = kindReply([row(kind, text, minutes)], kind, "", now).reply, read = readSet(said, "reminder"); assert.ok(read, said); assert.equal(read.kind, "timer"); assert.equal(read.parts.find(({ kind }) => kind === "most").text, want); assert.equal(read.parts.map(({ text }) => text).join(""), said); }
  const alarm = readSet("Your alarm is set for today at 7:00 am.", "reminder"); assert.equal(alarm.kind, "remind"); assert.equal(alarm.parts.map(({ text }) => text).join(""), "Your alarm is set for today at 7:00 am."); assert.equal(readSet("No timer is running.", "reminder"), null);
});
