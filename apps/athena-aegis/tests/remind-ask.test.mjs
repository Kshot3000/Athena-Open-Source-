// REMIND-ASK-1: what is missing in a reminder is asked for, a cancelled one comes back, and she says whether one is set.
import test from "node:test";
import assert from "node:assert/strict";
import { REMINDER_LIMITS, dueLabel, parseReminderCommand, planCancelAll } from "../ui/athena-reminders.mjs";
import { asksAfter, makeSure, openReminder, timeChoices, timeSaid, toYou } from "../ui/remind-ask.mjs";
import { afterReply, parseMoveRequest, planMove } from "../ui/reminder-moves.mjs";
import { reminderSteps } from "../ui/reminder-steps.mjs";
import { parseRoutineCommand } from "../ui/routines.mjs";
import { completeOpen, leftOpen, openQuestion } from "../ui/timer-ask.mjs";

const now = new Date(2026, 11, 23, 11, 30); // a Wednesday
const openFor = (text, at = now) => { const command = parseReminderCommand(text, at); return command ? openReminder(command) : leftOpen(text); };
const asks = text => openQuestion(openFor(text));
/** The question, one answer, and what is set then. */
const set = (text, answer, at = now) => { const command = parseReminderCommand(completeOpen(openFor(text, at), answer, at), at); return `${command.text} @ ${command.due ? dueLabel(command.due, at) : command.reason}`; };
const held = (...rows) => rows.map(([text, hours], index) => ({ id: `r${index}`, text, due: new Date(+now + hours * 3600e3).toISOString(), set: now.toISOString() }));

test("a reminder without a time makes her ask when, in the owner's words", () => {
  for (const [said, question] of Object.entries({
    "remind me later to call the bank": "When should I remind you to call the bank?",
    "remind me to call my mom later today": "When should I remind you to call your mom?",
    "remind me in a bit to check the oven": "When should I remind you to check the oven?",
    "remind me about my dentist appointment": "When should I remind you about your dentist appointment?",
    "remind me that I have a meeting": "When should I remind you that you have a meeting?",
    "remind me: dentist": "When should I remind you of that?",
    "remind me when I get home to feed the cat": "I can't tell when that happens: I only go by the clock. When should I remind you to feed the cat?",
    "remind me at 9 am today to call Sam": "That time has already passed. When should I remind you to call Sam?",
    "remind me sometime next week to call Sam": "Which day next week should I remind you to call Sam?",
    "make sure I leave by 4": "When should I remind you to leave by 4?",
    "make sure I don't miss the call at 3": "When should I remind you about the call at 3?",
  })) assert.equal(asks(said), question, said);
  assert.equal(toYou("I'm at my desk with Mia"), "you're at your desk with Mia");
});

test("a reminder without a thing makes her ask what", () => {
  for (const said of ["set a reminder", "remind me", "Hey Athena, can you set a reminder please", "remind me later", "remind me about something"]) assert.equal(asks(said), "What should I remind you of?", said);
  assert.equal(asks("remind me at 5"), "What should I remind you of at 5?");
  assert.equal(asks("remind me tomorrow"), "What should I remind you of tomorrow?");
  assert.equal(set("remind me at 5", "call the bank"), "call the bank @ today at 5:00 pm");
  assert.equal(set("remind me tomorrow", "to water the plants"), "water the plants @ tomorrow at 9:00 am");
  assert.equal(set("set a reminder", "call Mia at 3"), "call Mia @ today at 3:00 pm");
  // Without a time in the answer she asks once more.
  assert.equal(asks(completeOpen(openFor("set a reminder"), "call Mia", now)), "When should I remind you of that?");
  // Something else is no thing to be reminded of.
  for (const said of ["what's the weather", "thanks", "set a timer for 5 minutes", "start a timer", "is it raining?"]) assert.equal(completeOpen(openFor("set a reminder"), said, now), null, said);
});

test("her question takes the time however it is said", () => {
  for (const [answer, due] of Object.entries({
    3: "today at 3:00 pm", "at 3": "today at 3:00 pm", "3 o'clock.": "today at 3:00 pm", "um, half past 3 please": "today at 3:30 pm", "5pm works": "today at 5:00 pm",
    "in an hour": "today at 12:30 pm", "20 minutes": "today at 11:50 am", "in a bit": "today at 11:40 am", later: "today at 12:30 pm", "after lunch": "today at 1:00 pm",
    tomorrow: "tomorrow at 9:00 am", "the morning": "tomorrow at 9:00 am", evening: "today at 7:00 pm", "friday at 2": "Friday, December 25 at 2:00 pm",
  })) assert.equal(set("remind me to call the bank", answer), `call the bank @ ${due}`, answer);
  const open = openFor("remind me to call the bank");
  assert.equal(completeOpen(open, "never mind", now), "drop");
  for (const said of ["what's the weather", "call the bank", "45", "add milk to my shopping list", "why"]) assert.equal(completeOpen(open, said, now), null, said);
  assert.equal(parseRoutineCommand(completeOpen(open, "every day at 8", now))?.action, "add");
  assert.equal(timeSaid("somewhere"), "");
});

test("before the thing's own time, and a day of next week", () => {
  for (const [answer, due] of Object.entries({ "15 minutes before": "3:45 pm", "half an hour before": "3:30 pm", "a bit earlier": "3:45 pm", "an hour before that": "3:00 pm", "at 2": "2:00 pm" })) assert.equal(set("make sure I leave by 4", answer), `leave by 4 @ today at ${due}`, answer);
  assert.equal(set("remind me next week to call Sam", "tuesday"), "call Sam @ Tuesday, December 29 at 9:00 am");
  assert.equal(set("remind me to call Sam next week at 5", "Friday"), "call Sam @ Friday, January 1 at 5:00 pm");
  assert.equal(set("remind me next week to call Sam", "wednesday morning"), "call Sam @ Wednesday, December 30 at 9:00 am");
  // On a Monday, "monday" is the one a week on.
  assert.equal(set("remind me next week to call Sam", "monday", new Date(2026, 11, 28, 8, 0)), "call Sam @ Monday, January 4 at 9:00 am");
  assert.equal(openFor("remind me next weekend to clean the garage"), null);
  assert.equal(asks("remind me to plan next week's menu"), "When should I remind you to plan next week's menu?");
});

test("the times to press fit the ask and the hour, and each one sets it", () => {
  const labels = (text, at = now) => reminderSteps({ kind: "open", open: openFor(text, at) }, [], at).map(step => step.label ?? step.thing);
  assert.deepEqual(labels("remind me later to call the bank"), ["In 1 hour", "Tonight at 8", "Tomorrow at 9"]);
  assert.deepEqual(labels("remind me in a bit to check the oven"), ["In 10 minutes", "In 30 minutes", "In 1 hour"]);
  assert.deepEqual(labels("make sure I leave by 4"), ["15 minutes before", "30 minutes before", "1 hour before"]);
  assert.deepEqual(labels("make sure I leave by 4", new Date(2026, 11, 23, 15, 35)), ["15 minutes before"]);
  assert.deepEqual(labels("remind me next week to call Sam"), ["Monday", "Wednesday", "Friday"]);
  assert.deepEqual(labels("remind me later to call the bank", new Date(2026, 11, 23, 21, 0)), ["In 1 hour", "Tomorrow at 9"]);
  assert.deepEqual(labels("remind me later to call the bank", new Date(2026, 11, 23, 2, 0)), ["In 1 hour", "Today at 9", "Tomorrow at 9"]);
  assert.deepEqual(labels("start a timer for the pasta"), ["5 minutes", "10 minutes", "20 minutes"]);
  assert.deepEqual(labels("set an alarm"), ["6:00 am", "7:00 am", "8:00 am"]);
  assert.deepEqual(labels("set a reminder"), []);
  for (const at of [now, new Date(2026, 11, 23, 2, 0), new Date(2026, 11, 23, 23, 40)]) for (const text of ["remind me later to call the bank", "remind me soon to call the bank", "make sure I leave by 4", "remind me next week to call Sam", "start a timer", "set an alarm"])
    for (const step of reminderSteps({ kind: "open", open: openFor(text, at) }, [], at)) assert.ok(+parseReminderCommand(step.order, at)?.due > +at, `${at}: ${text}, ${step.said}`);
  assert.deepEqual(timeChoices({ kind: "reminder", what: "" }, now), []);
});

test("a promise she can keep with her clock is a reminder, a wish for an answer is not", () => {
  const text = said => { const c = parseReminderCommand(said, now); return c && `${c.text} @ ${c.due ? dueLabel(c.due, now) : c.reason}`; };
  assert.equal(text("make sure I don't forget to call mom at 5"), "call mom @ today at 5:00 pm");
  assert.equal(text("can you make sure I call the bank tomorrow please"), "call the bank @ tomorrow at 9:00 am");
  assert.equal(text("make sure I'm up by 7"), "wake up @ tomorrow at 7:00 am");
  assert.equal(text("take a note: remind me to call the bank at 3"), "call the bank @ today at 3:00 pm");
  for (const said of ["make sure I understand this", "make sure the text is under 100 words", "make sure I lock the door", "make sure to keep it short", "take a note: the bank closes at 3"]) assert.equal(parseReminderCommand(said, now), null, said);
  assert.equal(makeSure("plan my day"), null);
  for (const said of ["make sure I take my pills every day at 8", "don't let me forget to take my pills every day at 8"]) assert.deepEqual([parseRoutineCommand(said).text, parseRoutineCommand(said).times], ["take my pills", [480]], said);
  assert.equal(parseRoutineCommand("make sure I understand every word"), null);
});

test("did I set one: answered from what she holds, and offered when there is none", () => {
  const rows = held(["call the bank", 5], ["water the plants", 22], ["pay the bank fee", 30]), repeats = [{ text: "take my pills", when: "every day at 8:00 am" }];
  const reply = said => afterReply(rows, repeats, parseReminderCommand(said, now).about, now);
  assert.equal(reply("when are you reminding me about the plants").reply, "I will remind you tomorrow at 9:30 am: water the plants.");
  assert.equal(reply("did I set a reminder about my pills").reply, "Yes, I will remind you every day at 8:00 am: take my pills.");
  assert.match(reply("do I have a reminder for the bank?").reply, /^Yes, there are 2:\n- today at 4:30 pm: call the bank\n- tomorrow at 5:30 pm: pay the bank fee$/);
  assert.deepEqual(reply("do I have a reminder for the bank?").about, { kind: "listed", ids: ["r0", "r2"] });
  const none = reply("did you set a reminder to call my mom");
  assert.equal(none.reply, "No, I hold no reminder to call your mom. Tell me when, and I will set one.");
  assert.equal(completeOpen(none.about.open, "at 6", now), "remind me at 6 to call my mom");
  assert.equal(reply("when is my dentist reminder").reply, "I hold no reminder about the dentist. Tell me when, and I will set one.");
  for (const said of ["do I have any reminders for tomorrow", "when is my next reminder", "what are my reminders"]) assert.equal(parseReminderCommand(said, now).about, undefined, said);
  for (const said of ["will you remind me to call mom at 5", "when did the bank open", "did I set the table"]) assert.equal(asksAfter(said), null, said);
});

test("which one to cancel is one press, and what was cancelled comes back", () => {
  const rows = held(["call the bank", 5], ["water the plants", 22], ["call the bank", 30]), command = { action: "drop", kind: "reminder", query: "" }, which = planMove(rows, command, now);
  assert.equal(which.ok, false); assert.match(which.reply, /^Which one: “call the bank”, today at 4:30 pm; or “water the plants”/);
  const steps = reminderSteps(which.about, rows, now);
  assert.deepEqual(steps.map(step => step.thing), ["call the bank, today at 4:30 pm", "water the plants", "call the bank, tomorrow at 5:30 pm"]);
  const gone = planMove(rows, steps[1].move, now, which.about);
  assert.deepEqual(gone.reminders.map(r => r.id), ["r0", "r2"]); assert.equal(gone.reply, "Cancelled. I will not remind you tomorrow at 9:30 am: water the plants.");
  assert.deepEqual(reminderSteps(gone.about, gone.reminders, now).map(step => step.label), ["Put it back"]);
  for (const said of ["undo", "put it back", "no wait, keep it", "bring that back", "I still need it"]) assert.deepEqual(parseMoveRequest(said, now, gone.about, gone.reminders), { action: "back" }, said);
  for (const said of ["make it 6", "thanks", "10 more minutes"]) assert.equal(parseMoveRequest(said, now, gone.about, gone.reminders), null, said);
  const back = planMove(gone.reminders, { action: "back" }, now, gone.about);
  assert.deepEqual(back.reminders, rows); assert.equal(back.reply, "Put back. I will remind you tomorrow at 9:30 am: water the plants."); assert.deepEqual(back.about, { kind: "set", ids: ["r1"] });
});

test("all of them come back too, with those that repeat, but none whose time has passed", () => {
  const rows = held(["call the bank", 5], ["water the plants", 22]), all = planCancelAll(rows), pills = { kind: "say", text: "take my pills" };
  assert.deepEqual(all.removed, rows);
  const about = { kind: "dropped", rows: all.removed, routines: [pills] };
  assert.deepEqual(reminderSteps(about, [], now).map(step => step.label), ["Put them back"]);
  const back = planMove([], { action: "back" }, now, about);
  assert.equal(back.reply, "Put back, all 3."); assert.deepEqual(back.routines, [pills]); assert.deepEqual(back.reminders, rows);
  const late = new Date(+now + 6 * 3600e3), some = planMove([], { action: "back" }, late, { kind: "dropped", rows });
  assert.equal(some.reply, "Put back, 1 of 2. The time of the other one has passed."); assert.equal(some.reminders.length, 1);
  const none = new Date(+now + 48 * 3600e3);
  assert.equal(planMove([], { action: "back" }, none, { kind: "dropped", rows }).reply, "It is too late to put that back."); assert.deepEqual(reminderSteps({ kind: "dropped", rows }, [], none), []);
  assert.equal(planMove([], { action: "back" }, now, { kind: "dropped", rows: [], routines: [pills] }).reply, "Put back. It repeats as before.");
  const full = Array.from({ length: REMINDER_LIMITS.maxOpen }, (_, i) => ({ ...rows[0], id: `x${i}` }));
  assert.equal(planMove(full, { action: "back" }, now, { kind: "dropped", rows }).ok, false);
});
