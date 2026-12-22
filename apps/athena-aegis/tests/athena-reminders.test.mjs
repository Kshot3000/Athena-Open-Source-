// ATHENA-PROACTIVE-1: owner-set reminders, her first unprompted act.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  parseReminderCommand, resolveTime, planReminder, planCancel, planCancelAll, listReply,
  takeDue, deliveryReply, reminderGreeting, dueLabel, decodeReminders, encodeReminders,
  loadReminders, saveReminders, REMINDER_LIMITS, REMINDER_STORAGE_KEY,
} from "../ui/athena-reminders.mjs";
import { parseMemoryCommand } from "../ui/athena-memory.mjs";

const appJs = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8").replaceAll("\r\n", "\n");
const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8").replaceAll("\r\n", "\n");
// Tuesday 8 December 2026, 2:30 pm local.
const NOW = new Date(2026, 11, 8, 14, 30);
const at = (text, now = NOW) => {
  const c = parseReminderCommand(text, now);
  return c?.due ? dueLabel(c.due, now) : c?.reason;
};

test("times are read by fixed local rules, in either order", () => {
  const cases = [
    ["remind me to call mum at 5pm", "today at 5:00 pm"],
    ["Athena, remind me at 5:15 pm to call mum", "today at 5:15 pm"],
    ["remind me in 20 minutes to stretch", "today at 2:50 pm"],
    ["remind me in half an hour to check the oven", "today at 3:00 pm"],
    ["remind me in two hours to leave", "today at 4:30 pm"],
    ["remind me in 3 days to renew the domain", "Friday 11 December at 2:30 pm"],
    ["remind me tomorrow to file taxes", "tomorrow at 9:00 am"],
    ["remind me tomorrow evening to call Sol", "tomorrow at 7:00 pm"],
    ["remind me tomorrow at 5 to review the PR", "tomorrow at 5:00 pm"],
    ["remind me tomorrow at 05:30 to run", "tomorrow at 5:30 am"],
    ["remind me at 05.30 to run", "tomorrow at 5:30 am"],
    ["remind me tomorrow at 05:30 pm to run", "tomorrow at 5:30 pm"],
    ["remind me at 09:30 to run", "tomorrow at 9:30 am"],
    ["remind me today at 08:15 to run", "past"],
    ["remind me tomorrow at 8 to run", "tomorrow at 8:00 am"],
    ["remind me tonight to back up the rig", "today at 9:00 pm"],
    ["remind me to x at 17.45", "today at 5:45 pm"],
    ["remind me at noon tomorrow to eat", "tomorrow at 12:00 pm"],
    ["remind me on Monday at 10am to plan the week", "Monday 14 December at 10:00 am"],
    ["remind me to pay rent on Friday", "Friday 11 December at 9:00 am"],
    ["remind me next Tuesday to check the build", "Tuesday 15 December at 9:00 am"],
  ];
  for (const [text, label] of cases) assert.equal(at(text), label, text);
});

test("a bare hour takes the next time the clock reads it", () => {
  assert.equal(at("remind me at 9 to walk"), "today at 9:00 pm");
  assert.equal(at("remind me at 3 to walk"), "today at 3:00 pm");
  assert.equal(at("remind me at 2 to walk"), "tomorrow at 2:00 am");
  assert.equal(at("remind me today at 9 to eat"), "today at 9:00 pm");
  assert.equal(at("remind me at 1:00pm to walk"), "tomorrow at 1:00 pm");
});

test("a weekday named on that day is today while the time is ahead", () => {
  assert.equal(at("remind me on Tuesday at 6pm to call"), "today at 6:00 pm");
  assert.equal(at("remind me on Tuesday at 9am to call"), "Tuesday 15 December at 9:00 am");
});

test("unreadable, past and far-off times are refused, never guessed", () => {
  assert.equal(at("remind me to buy milk"), "no_time");
  assert.equal(at("remind me to x at 25:00"), "bad_time");
  assert.equal(at("remind me to x at 13pm"), "bad_time");
  assert.equal(at("remind me this morning to x"), "past");
  assert.equal(at("remind me in 0 minutes to x"), "bad_time");
  assert.equal(at("remind me in 400 days to x"), "too_far");
  for (const reason of ["no_time", "bad_time", "past", "too_far"]) {
    const plan = planReminder([], { text: "x", due: null, reason }, { now: NOW });
    assert.equal(plan.ok, false);
    assert.equal(plan.reason, reason);
    assert.doesNotMatch(plan.reply, /!/);
  }
});

test("ordinary chat and memory commands are not reminder commands", () => {
  for (const text of ["Can you remind me how streaming works?", "What did I ask you to remember?",
    "remember that I like tea", "reminders are useful", "remind me"]) {
    const c = parseReminderCommand(text, NOW);
    assert.ok(c === null || c.reason !== "ok", text);
  }
  assert.equal(parseReminderCommand("Can you remind me how streaming works?", NOW), null);
  assert.equal(parseMemoryCommand("remind me to call mum at 5pm"), null);
});

test("setting states the exact time understood and the open-app limit", () => {
  const cmd = parseReminderCommand("remind me to Call the bank at 3pm.", NOW);
  const plan = planReminder([], cmd, { now: NOW });
  assert.equal(plan.ok, true);
  assert.equal(plan.reminders.length, 1);
  assert.equal(plan.reminder.text, "call the bank");
  assert.match(plan.reply, /^I will remind you today at 3:00 pm: call the bank\./);
  assert.match(plan.reply, /while Athena is open/);
  assert.doesNotMatch(plan.reply, /!/);
});

test("Aegis findings, secrets, length and capacity refuse honestly", () => {
  const cmd = parseReminderCommand("remind me in 1 hour to rotate the key", NOW);
  assert.equal(planReminder([], cmd, { now: NOW, findings: ["instruction_override"] }).reason, "aegis");
  const secret = parseReminderCommand("remind me in 1 hour that password is hunter2!", NOW);
  assert.equal(planReminder([], secret, { now: NOW }).reason, "secret");
  const long = { ...cmd, text: "x".repeat(REMINDER_LIMITS.maxTextChars + 1) };
  assert.equal(planReminder([], long, { now: NOW }).reason, "too_long");
  let list = [];
  for (let i = 0; i < REMINDER_LIMITS.maxOpen; i++) {
    list = planReminder(list, { ...cmd, text: `task ${i}` }, { now: NOW }).reminders;
  }
  const full = planReminder(list, cmd, { now: NOW });
  assert.equal(full.reason, "full");
  assert.equal(full.reminders, list);
});

test("reminders stay ordered; list, cancel and cancel all", () => {
  let list = [];
  for (const text of ["remind me tomorrow to b", "remind me in 10 minutes to a", "remind me on Friday to c"]) {
    list = planReminder(list, parseReminderCommand(text, NOW), { now: NOW }).reminders;
  }
  assert.deepEqual(list.map(r => r.text), ["a", "b", "c"]);
  assert.match(listReply(list, NOW), /^I hold 3 reminders, kept on this device:\n- today at 2:40 pm: a\n- tomorrow at 9:00 am: b/);
  assert.match(listReply([], NOW), /^I hold no reminders\./);
  assert.equal(planCancel(list, "zzz", NOW).reason, "not_found");
  const one = planCancel(list, "b", NOW);
  assert.equal(one.ok, true);
  assert.deepEqual(one.reminders.map(r => r.text), ["a", "c"]);
  assert.equal(planCancelAll(list).reminders.length, 0);
  assert.deepEqual(parseReminderCommand("cancel the reminder about b", NOW), { action: "cancel", query: "b" });
  assert.deepEqual(parseReminderCommand("Cancel all my reminders.", NOW), { action: "cancel_all" });
  assert.deepEqual(parseReminderCommand("what are my reminders?", NOW), { action: "list" });
});

test("due reminders are delivered once, and late ones say so", () => {
  const list = planReminder([], parseReminderCommand("remind me in 10 minutes to stretch", NOW), { now: NOW }).reminders;
  assert.equal(takeDue(list, NOW).due.length, 0);
  const onTime = new Date(NOW.getTime() + 10 * 60 * 1000 + 15 * 1000);
  const { due, waiting } = takeDue(list, onTime);
  assert.equal(due.length, 1);
  assert.equal(waiting.length, 0);
  assert.equal(deliveryReply(due[0], onTime), "You asked me to remind you: Stretch.");
  const nextDay = new Date(2026, 11, 9, 9, 0);
  const late = "You asked me to remind you yesterday at 2:40 pm: Stretch. It came due while ";
  assert.equal(deliveryReply(due[0], nextDay), late + "Athena was closed.");
  assert.equal(deliveryReply(due[0], nextDay, NOW), late + "I was busy.", "she was open, in the middle of a long answer");
});

test("the greeting mentions open reminders only", () => {
  let list = planReminder([], parseReminderCommand("remind me at 5pm to call", NOW), { now: NOW }).reminders;
  assert.equal(reminderGreeting(list, NOW), "One reminder is set, today at 5:00 pm.");
  list = planReminder(list, parseReminderCommand("remind me tomorrow to file", NOW), { now: NOW }).reminders;
  assert.equal(reminderGreeting(list, NOW), "2 reminders are set; the next is today at 5:00 pm.");
  assert.equal(reminderGreeting([], NOW), "");
});

test("storage is a versioned envelope, re-screened on load", () => {
  const list = planReminder([], parseReminderCommand("remind me at 5pm to call", NOW), { now: NOW }).reminders;
  const raw = encodeReminders(list);
  assert.deepEqual(decodeReminders(raw).reminders.map(r => r.text), ["call"]);
  assert.equal(decodeReminders(raw, () => ["flag"]).problem, "partly_unreadable");
  assert.equal(decodeReminders("{bad").problem, "unreadable");
  assert.equal(decodeReminders(JSON.stringify({ v: 9, reminders: [] })).problem, "unreadable");
  assert.deepEqual(decodeReminders(null), { reminders: [], problem: null });
  const store = new Map();
  const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  assert.equal(saveReminders(list, storage), true);
  assert.ok(store.has(REMINDER_STORAGE_KEY));
  assert.equal(loadReminders(storage).reminders.length, 1);
  assert.equal(saveReminders(list, { setItem() { throw new Error("quota"); } }), false);
});

test("resolveTime needs a real clock", () => {
  assert.throws(() => resolveTime("tomorrow", "now"));
});

test("the app answers reminders itself and delivers them in the chat", () => {
  assert.match(appJs, /parseReminderCommand\(content,new Date\(\)\)/);
  assert.ok(appJs.indexOf("parseReminderCommand(content") < appJs.indexOf("parseMemoryCommand(content)"));
  assert.match(appJs, /source:"reminder"/);
  assert.match(appJs, /Reminder · on this device/);
  assert.match(appJs, /function deliverDueReminders\(\)\{\n  if\(state\.busy\)\{[^}]*toldEarly/);
  assert.match(appJs, /setInterval\(deliverDueReminders,15000\)/);
  assert.match(appJs, /loadReminders\(deviceStorage\(\),screenInput\)/);
  assert.match(appJs, /if\(!m\.source&&thread\.messages\.at\(-1\)===m/);
  assert.match(html, /id="reminder-list"/);
  assert.match(html, /Athena speaks up when one comes due/);
});

// RELIABLE-1: the model has no reminders, so a phrasing missed here is a
// reminder she can only pretend to set.
test("everyday ways to ask for a reminder, alarm or timer", () => {
  const now = new Date(2026, 11, 22, 13, 5);
  const set = ask => { const plan = planReminder([], parseReminderCommand(ask, now), { now }); return plan.ok ? `${plan.reminder.text} @ ${dueLabel(new Date(plan.reminder.due), now)}` : plan.reason; };
  for (const [ask, want] of Object.entries({
    "set a reminder for 3pm to check the oven": "check the oven @ today at 3:00 pm",
    "Can you remind me to water the plants at 6pm?": "water the plants @ today at 6:00 pm",
    "set an alarm for 7": "your alarm @ tomorrow at 7:00 am",
    "set an alarm for tomorrow at 6:15": "your alarm @ tomorrow at 6:15 am",
    "wake me up at 6:30": "wake up @ tomorrow at 6:30 am",
    "set a timer for 10 minutes": "your timer @ today at 1:15 pm",
    "start a 25 minute timer for the pasta": "your pasta timer @ today at 1:30 pm",
    "don't let me forget to pay rent on Friday": "pay rent @ Friday 25 December at 9:00 am",
    "I need to remember to buy milk tomorrow at 9": "buy milk @ tomorrow at 9:00 am",
    "don't let me forget to pay rent": "no_time",
    "set a timer for 30 seconds": "too_soon",
    "remind me every day at 9 to take my pills": "repeats",
    "remind me to take my daily vitamins at 8pm": "take my daily vitamins @ today at 8:00 pm",
  })) assert.equal(set(ask), want, ask);
  for (const ask of ["do I have any reminders today", "what's on my list today?", "any reminders?"]) assert.equal(parseReminderCommand(ask, now)?.action, "list", ask);
  for (const ask of ["I need to remember to buy milk", "how do I set a timer", "what is an alarm clock", "wake me when it's over", "set the table for dinner"]) assert.equal(parseReminderCommand(ask, now), null, ask);
});
