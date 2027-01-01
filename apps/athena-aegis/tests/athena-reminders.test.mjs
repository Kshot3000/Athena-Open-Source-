// ATHENA-PROACTIVE-1: owner-set reminders, her first unprompted act.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  parseReminderCommand, resolveTime, planReminder, planCancel, planCancelAll, listReply, kindReply,
  takeDue, deliveryReply, reminderGreeting, dueLabel, decodeReminders, encodeReminders,
  loadReminders, saveReminders, timeLeft, REMINDER_LIMITS, REMINDER_STORAGE_KEY,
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
    ["remind me in 3 days to renew the domain", "Friday, December 11 at 2:30 pm"],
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
    ["remind me on Monday at 10am to plan the week", "Monday, December 14 at 10:00 am"],
    ["remind me to pay rent on Friday", "Friday, December 11 at 9:00 am"],
    ["remind me next Tuesday to check the build", "Tuesday, December 15 at 9:00 am"],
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
  assert.equal(at("remind me on Tuesday at 9am to call"), "Tuesday, December 15 at 9:00 am");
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
  assert.match(appJs, /parseReminderCommand\(said,new Date\(\)\)/);
  assert.ok(appJs.indexOf("parseReminderCommand(said") < appJs.indexOf("parseMemoryCommand(said)"));
  assert.match(appJs, /source:"reminder"/);
  assert.match(appJs, /of sourceNames\(m\)/);   // the names: source-names.test.mjs
  assert.match(appJs, /function deliverDueReminders\(\)\{\n  \/\/ [^\n]*\n  kitchen\?\.due\(\);\n  ringOnTime\(\);\n  if\(state\.busy\)\{[^}]*toldEarly/);
  assert.match(appJs, /setInterval\(deliverDueReminders,15000\)/);
  assert.match(appJs, /loadReminders\(deviceStorage\(\),screenInput\)/);
  assert.match(appJs, /if\(!m\.source&&thread\.messages\.at\(-1\)===m/);
  assert.match(html, /id="reminder-list"/);
  assert.match(html, /<dialog id="reminders"[^]*?<form data-remind="add"[^]*?id="reminder-list"[^]*?id="routine-list"[^]*?<\/dialog>/);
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
    "don't let me forget to pay rent on Friday": "pay rent @ Friday, December 25 at 9:00 am",
    "I need to remember to buy milk tomorrow at 9": "buy milk @ tomorrow at 9:00 am",
    "don't let me forget to pay rent": "no_time",
    "set a timer for 30 seconds": "your timer @ today at 1:05 pm",
    "set a timer for 3 seconds": "too_soon",
    "remind me every day at 9 to take my pills": "repeats",
    "remind me to take my daily vitamins at 8pm": "take my daily vitamins @ today at 8:00 pm",
  })) assert.equal(set(ask), want, ask);
  for (const ask of ["do I have any reminders today", "what's on my list today?", "any reminders?"]) assert.equal(parseReminderCommand(ask, now)?.action, "list", ask);
  for (const ask of ["I need to remember to buy milk", "how do I set a timer", "what is an alarm clock", "wake me when it's over", "set the table for dinner"]) assert.equal(parseReminderCommand(ask, now), null, ask);
});

// TIMER-SECONDS-1: on a real PC "set a timer for 20 seconds" did nothing in the chat
// ("My shortest timer is one minute") while the kitchen took the same words.
test("a timer may be seconds long, and says so", () => {
  const now = new Date(2026, 11, 22, 13, 5, 10), set = (ask, list = []) => planReminder(list, parseReminderCommand(ask, now), { now });
  const timer = set("set a timer for 20 seconds");
  assert.equal(timer.ok, true); assert.equal(Date.parse(timer.reminder.due) - now, 20_000); assert.equal(timer.reply, "Your timer is set: 20 seconds.");
  for (const [ask, ms] of [["timer for 45 seconds", 45_000], ["start a 30 second timer for the eggs", 30_000], ["remind me in 10 seconds to breathe", 10_000], ["set a timer for 1 minute and 30 seconds", 90_000], ["set a timer for 5 seconds", 5_000]]) assert.equal(Date.parse(set(ask).reminder.due) - now, ms, ask);
  assert.equal(set("set a timer for 2 seconds").reply, "My shortest timer is five seconds."); assert.equal(set("set a timer for 90 seconds").reply.startsWith("Your timer is set: 1 minute and 30 seconds, until 1:06 pm."), true);
  assert.equal(timeLeft(timer.reminder, new Date(now.getTime() + 8_000)), ", 12 seconds left"); assert.equal(timeLeft(timer.reminder, new Date(now.getTime() + 19_500)), ", 1 second left");
  // A time on the clock still needs a minute, and "at 1:05" said at 1:05 is tomorrow's or tonight's.
  assert.notEqual(set("remind me at 1:05 pm to call").reminder?.due, now.toISOString());
  // The app looks every 15 seconds, so it also rings a near one on the second.
  assert.match(appJs, /function ringOnTime\(\)\{[^}]*setTimeout\(deliverDueReminders,next\+30\)/); assert.match(appJs, /function persistReminders\(\)\{[^}]*ringOnTime\(\);/);
});

// REMIND-WORDS-1: a time she misreads rings on the wrong day, and one she
// can't read is a reminder she never sets. Tuesday 22 December 2026, 1:05 pm.
const DEC = new Date(2026, 11, 22, 13, 5);
const setIn = (list, ask, now = DEC) => planReminder(list, parseReminderCommand(ask, now), { now });
const told = ask => { const plan = setIn([], ask); return plan.ok ? `${plan.reminder.text} @ ${dueLabel(new Date(plan.reminder.due), DEC)}` : plan.reason; };

test("a named day is that day, never today by mistake", () => {
  for (const [ask, want] of Object.entries({
    "remind me to call mom on 28 December at 5pm": "call mom @ Monday, December 28 at 5:00 pm",
    "remind me on December 28 to call mom": "call mom @ Monday, December 28 at 9:00 am",
    "remind me on January 3rd at 10am to renew my passport": "renew my passport @ Sunday, January 3 at 10:00 am",
    "remind me on Friday December 25 at 8 to open presents": "open presents @ Friday, December 25 at 8:00 am",
    "remind me to pay rent on the 1st": "pay rent @ Friday, January 1 at 9:00 am",
    "remind me to buy a gift on Christmas Eve": "buy a gift @ Thursday, December 24 at 9:00 am",
    "remind me the day after tomorrow to call Sam": "call Sam @ Thursday, December 24 at 9:00 am",
    "remind me tomorrow to call mom at 5": "call mom @ tomorrow at 5:00 pm",
    "remind me tomorrow morning to pick up Sam at 5": "pick up Sam at 5 @ tomorrow at 9:00 am",
    "remind me in the morning to call Sam": "call Sam @ tomorrow at 9:00 am",
    "set a reminder for December 28 to call": "call @ Monday, December 28 at 9:00 am",
    "remind me tonight at 12 to sleep": "sleep @ tomorrow at 12:00 am",
    "remind me tonight at midnight to sleep": "sleep @ tomorrow at 12:00 am",
    // Days she can't pin down are asked about.
    "remind me to call Sam next week at 5": "which_day",
    "remind me to call Sam on 12/28 at 5pm": "call Sam @ Monday, December 28 at 5:00 pm",
    "remind me on Monday December 25 to open presents": "which_day",
    "remind me on February 29 to jump": "which_day",
    "remind me next weekend to clean the garage": "which_day",
  })) assert.equal(told(ask), want, ask);
  assert.match(setIn([], "remind me to call Sam next week at 5").reply, /^Which day is that\?/);
});

test("times of day and lengths of time, the way people say them", () => {
  for (const [ask, want] of Object.entries({
    "remind me to call the bank at half past 3": "call the bank @ today at 3:30 pm",
    "remind me to call the bank at quarter to six": "call the bank @ today at 5:45 pm",
    "remind me to call the bank at 3 o'clock": "call the bank @ today at 3:00 pm",
    "remind me at 7 in the morning to take my pills": "take my pills @ tomorrow at 7:00 am",
    "remind me at 11 at night to lock up": "lock up @ today at 11:00 pm",
    "remind me to call the bank tomorrow 3pm": "call the bank @ tomorrow at 3:00 pm",
    "remind me to leave at five thirty": "leave @ today at 5:30 pm",
    "remind me to go at quarter to 12 am": "go @ today at 11:45 pm",
    "remind me at ten to one to go": "go @ tomorrow at 12:50 pm",
    "remind me in an hour and a half to check the oven": "check the oven @ today at 2:35 pm",
    "remind me in 2 hours and 15 minutes to move the car": "move the car @ today at 3:20 pm",
    "remind me 20 minutes from now to stretch": "stretch @ today at 1:25 pm",
    "remind me at 5 I need to leave": "I need to leave @ today at 5:00 pm",
    "set a timer for an hour and a half": "your timer @ today at 2:35 pm",
    "set a timer for 1 hour 30 minutes": "your timer @ today at 2:35 pm",
    "set a timer for 90 seconds": "your timer @ today at 1:06 pm",
    "set a pasta timer for 10 minutes": "your pasta timer @ today at 1:15 pm",
    "set an alarm for half past six": "your alarm @ tomorrow at 6:30 am",
    "set an alarm for 7 in the morning": "your alarm @ tomorrow at 7:00 am",
    "set an alarm for 20 minutes": "your alarm @ today at 1:25 pm",
    // Words that belong to the thing, not to its time.
    "remind me to catch the 5pm tomorrow": "catch the 5pm @ tomorrow at 9:00 am",
    "remind me to be on the second floor at 5": "be on the second floor @ today at 5:00 pm",
    "remind me to read about December 7": "no_time",
    "remind me to finish the report by 3pm": "no_time",
    "remind me at 5pm": "empty",
  })) assert.equal(told(ask), want, ask);
});

test("timers and alarms can be cancelled and asked about by name, kind or time", () => {
  let list = [];
  for (const ask of ["set a timer for 90 minutes", "wake me up at 6", "remind me to call the dentist at 5pm", "remind me tomorrow at 8 to feed the cat"]) list = setIn(list, ask).reminders;
  const cancel = (ask, from = list) => { const c = parseReminderCommand(ask, DEC); return c?.action === "cancel" ? planCancel(from, c.query, DEC, c.kind) : planCancelAll(from, c.kind); };
  for (const [ask, gone] of Object.entries({
    "cancel my timer": "your timer", "stop the timer": "your timer", "turn off my alarm": "wake up", "cancel my alarm for 6": "wake up",
    "remove the dentist reminder": "call the dentist", "delete my 5pm reminder": "call the dentist", "cancel the 8 o'clock reminder": "feed the cat",
  })) assert.equal(cancel(ask).removed?.text, gone, ask);
  assert.equal(cancel("cancel my reminder").reason, "ambiguous", "never a guess between several");
  assert.equal(cancel("cancel the egg timer").reason, "not_found");
  assert.equal(cancel("cancel my timer", []).reply, "I hold no timer.");
  assert.deepEqual(cancel("cancel all my timers").reminders.map(r => r.text), ["call the dentist", "wake up", "feed the cat"], "only the timers go");
  assert.equal(cancel("clear my reminders").reminders.length, 0);
  assert.match(listReply(list, DEC), /today at 2:35 pm: your timer, 1 hour 30 minutes left\n- today at 5:00 pm: call the dentist\n/);
  for (const ask of ["how long is left on my timer?", "when is my next reminder", "what alarms do I have", "show my timers", "what time is my alarm"]) assert.equal(parseReminderCommand(ask, DEC)?.action, "list", ask);
  for (const ask of ["turn off the house alarm", "stop the music", "delete the file about the timer", "set a timer", "how long is a marathon"]) assert.equal(parseReminderCommand(ask, DEC), null, ask);
});

test("the app cancels by kind, and leaves the other repeating reminders alone", () => {
  assert.match(appJs, /planCancel\(openReminders\(now\),command\.query,now,command\.kind\)/);
  assert.match(appJs, /planCancelAll\(openReminders\(now\),command\.kind\),repeating=state\.routines\.filter\(r=>r\.kind==="say"&&isKind\(r,command\.kind\)\)/);
});

// TIMER-STATUS-1: asked after a timer or an alarm, she answers about that, from
// her own clock. The model has none and used to make an answer up.
test("a question about a timer or an alarm is answered about that one", () => {
  const NOON = new Date(2026, 11, 23, 13, 5), hold = asks => asks.reduce((list, ask) => planReminder(list, parseReminderCommand(ask, NOON), { findings: [], now: NOON }).reminders, []);
  const list = hold(["set a pasta timer for 10 minutes", "set an eggs timer for 4 minutes", "wake me up at 6", "remind me to call the dentist at 5pm"]);
  const answer = (ask, from = list) => { const c = parseReminderCommand(ask, NOON); assert.equal(c?.action, "list", ask); assert.ok(c.kind, ask); return kindReply(from, c.kind, c.query, NOON).reply; };
  const both = "2 timers are running:\n- your eggs timer, 4 minutes left\n- your pasta timer, 10 minutes left";
  for (const ask of ["what timers are running", "is there a timer running?", "Hey Athena, is there a timer going right now?", "do I have a timer running", "is my timer still going", "how many timers do I have", "check the timer", "how's my timer doing", "what timers do I have", "do I have any timers", "whats the time left on my timer", "show my timers", "is the timer on"]) assert.equal(answer(ask), both, ask);
  for (const ask of ["how much longer on the eggs timer", "is the egg timer done yet", "how long until the eggs timer goes off", "how's the eggs timer", "how long do I have left on the eggs timer"]) assert.equal(answer(ask), "Your eggs timer has 4 minutes left.", ask);
  assert.equal(answer("how long is left on the rice timer"), `I hold no rice timer. ${both}`);
  for (const ask of ["is my alarm set", "do I have an alarm set", "did I set an alarm", "do I have an alarm set for tomorrow", "what time is my alarm", "any alarms"]) assert.equal(answer(ask), "Your wake-up alarm is set for tomorrow at 6:00 am.", ask);
  assert.equal(answer("what alarms do I have", hold(["wake me up at 6", "set an alarm for 7:30"])), "2 alarms are set:\n- tomorrow at 6:00 am: your wake-up alarm\n- tomorrow at 7:30 am: your alarm");
  // A reminder is neither: nothing is listed that was not asked about.
  const plain = hold(["remind me to call the dentist at 5pm"]);
  assert.equal(answer("what timers are running", plain), "No timer is running."); assert.equal(answer("is my alarm set", plain), "No alarm is set.");
  assert.equal(answer("check the timer", hold(["set a timer for 30 seconds"])), "Your timer has 30 seconds left.");
  assert.deepEqual(kindReply(list, "timer", "eggs", NOON).ids, [list.find(r => /eggs/.test(r.text)).id], "“cancel that one” said next means the one she named");
  assert.deepEqual(parseReminderCommand("what are my reminders", NOON), { action: "list" }, "the whole list is still the whole list");
  for (const [ask, kind] of [["stop timer", "timer"], ["cancel alarm", "alarm"], ["alarm off", "alarm"], ["turn the timer off", "timer"], ["Athena, stop timer.", "timer"]]) assert.deepEqual(parseReminderCommand(ask, NOON), { action: "cancel", query: "", kind }, ask);
  for (const ask of ["is the house alarm set", "is the fire alarm going off", "is my car alarm on", "is the smoke alarm working", "is my alarm clock set", "is there a timer app for windows", "do I have a timer on my phone", "how does a timer work", "how long is the timer in chess", "when does the timer start", "how's the timer function in excel work", "check the oven", "how's the pasta", "timer"]) assert.equal(parseReminderCommand(ask, NOON), null, ask);
  assert.match(appJs, /asksTimeLeft\(said,openReminders\(\)\)\?\{action:"list",kind:"timer",query:""\}/, "“how much time is left” is answered about the timer too");
  assert.match(appJs, /command\.kind\?kindReply\(open,command\.kind,command\.query,now\)/);
});
