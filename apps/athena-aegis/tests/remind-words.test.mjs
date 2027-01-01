// REMIND-WORDS-1 and EVERYDAY-TIMES-1: the other everyday ways to ask for a
// reminder, and the moments of a day people name where a clock could stand.
import assert from "node:assert/strict";
import test from "node:test";
import { dueLabel, parseReminderCommand, planReminder } from "../ui/athena-reminders.mjs";
import { isClock, isDay, isWhole, parseClock, resolveTime } from "../ui/reminder-times.mjs";
import { remindAbout } from "../ui/remind-about.mjs";
import { parseRoutineCommand } from "../ui/routines.mjs";
import { splitAsks } from "../ui/two-asks.mjs";

// A Wednesday, half past eleven in the morning.
const now = new Date(2026, 11, 23, 11, 30);
const read = (ask, when = now) => parseReminderCommand(ask, when) ?? remindAbout(ask, when);
const told = (ask, when = now) => {
  const command = read(ask, when);
  if (!command) return null;
  const plan = planReminder([], command, { now: when });
  return plan.ok ? `${plan.reminder.text} @ ${dueLabel(new Date(plan.reminder.due), when)}` : plan.reason;
};
const each = table => { for (const [ask, want] of Object.entries(table)) assert.equal(told(ask), want, ask); };

test("a reminder asked for by its name", () => each({
  "reminder: dentist friday 2pm": "dentist @ Friday, December 25 at 2:00 pm",
  "Reminder - call the bank at 3": "call the bank @ today at 3:00 pm",
  "reminder for 5pm pick up kids": "pick up kids @ today at 5:00 pm",
  "reminder at 5 to call mom": "call mom @ today at 5:00 pm",
  "reminder to call mom at 5": "call mom @ today at 5:00 pm",
  "new reminder: water the plants tomorrow morning": "water the plants @ tomorrow at 9:00 am",
  "I need a reminder at 3 to call the bank": "call the bank @ today at 3:00 pm",
  "i'd like a reminder tomorrow at 9 about the dentist": "the dentist @ tomorrow at 9:00 am",
  "set a reminder for 5pm: pick up kids": "pick up kids @ today at 5:00 pm",
  "set a reminder for 5pm pick up kids": "pick up kids @ today at 5:00 pm",
  "set a reminder for tomorrow at 9: dentist": "dentist @ tomorrow at 9:00 am",
  "set a reminder: call mom at 5": "call mom @ today at 5:00 pm",
  "add a reminder in 20 minutes - check the oven": "check the oven @ today at 11:50 am",
  "remind me: call the bank at 3": "call the bank @ today at 3:00 pm",
  "remind me call mom at 5": "call mom @ today at 5:00 pm",
  // As before.
  "set a reminder for 5pm to pick up the kids": "pick up the kids @ today at 5:00 pm",
  "create a reminder to call mom tomorrow at 9": "call mom @ tomorrow at 9:00 am",
  // Named, and no time in it: she asks when. Only a time: she asks what.
  "reminder: buy milk": "no_time",
  "reminder at 3": "empty",
}));

test("other words for remind me", () => each({
  "notify me at 4 to leave": "leave @ today at 4:00 pm",
  "alert me at 4 to leave": "leave @ today at 4:00 pm",
  "ping me at 4 about the call": "the call @ today at 4:00 pm",
  "ping me about the call at 4": "the call @ today at 4:00 pm",
  "nudge me in an hour to drink water": "drink water @ today at 12:30 pm",
  "give me a heads up at 4 about the call": "the call @ today at 4:00 pm",
  "give me a heads-up tomorrow at 9 that the plumber is coming": "the plumber is coming @ tomorrow at 9:00 am",
  "tell me at 4 to leave": "leave @ today at 4:00 pm",
  "tell me in 20 minutes to check the oven": "check the oven @ today at 11:50 am",
  "tell me to go to bed at 10": "go to bed @ today at 10:00 pm",
  "let me know at 5 to start dinner": "start dinner @ today at 5:00 pm",
  "Athena, can you let me know in an hour to move the car?": "move the car @ today at 12:30 pm",
  // The time first.
  "in 20 minutes tell me to check the oven": "check the oven @ today at 11:50 am",
  "at 5 remind me to call mom": "call mom @ today at 5:00 pm",
  "tomorrow remind me to call mom at 5": "call mom @ tomorrow at 5:00 pm",
  "after lunch ping me to call the bank": "call the bank @ today at 1:00 pm",
  // Only a time: a stretch of time is a timer, a clock is an alarm.
  "let me know in 20 minutes": "your timer @ today at 11:50 am",
  "buzz me in 15 minutes": "your timer @ today at 11:45 am",
  "give me a shout in 10 minutes": "your timer @ today at 11:40 am",
  "ping me at 4": "your alarm @ today at 4:00 pm",
  "check on me in 10 minutes": "your check-in timer @ today at 11:40 am",
  "tell me when it's 4": "your alarm @ today at 4:00 pm",
  "let me know when it is 5 o'clock": "your alarm @ today at 5:00 pm",
  "tell me when 20 minutes are up": "your timer @ today at 11:50 am",
  "let me know when it's been half an hour": "your timer @ today at 12:00 pm",
  // Alarms said in a hurry.
  "alarm 7am": "your alarm @ tomorrow at 7:00 am",
  "alarm for 7": "your alarm @ tomorrow at 7:00 am",
  "alarm at 6:30": "your alarm @ tomorrow at 6:30 am",
  "get me up at 6": "wake up @ tomorrow at 6:00 am",
  "wake me up at 6:30": "wake up @ tomorrow at 6:30 am",
}));

test("the thing first, and don't let me forget after it", () => each({
  "I have to call the bank at 3, don't let me forget": "call the bank @ today at 3:00 pm",
  "I have to call the bank at 3, remind me": "call the bank @ today at 3:00 pm",
  "I have a dentist appointment friday at 2pm so don't let me forget": "dentist appointment @ Friday, December 25 at 2:00 pm",
  "pick up the kids after school, don't let me forget": "pick up the kids @ today at 3:30 pm",
  "the bank closes at 5, don't let me forget": "the bank closes at 5 @ today at 5:00 pm",
  "don't let me forget, the bank closes at 5": "the bank closes at 5 @ today at 5:00 pm",
  "don't let me forget to call the bank at 3": "call the bank @ today at 3:00 pm",
  // No time in it: she asks when, and the words come back.
  "I need to call the bank, don't let me forget": "no_time",
  // "Remind me" at the end with no time is said in talk: "say it again".
  "sorry, remind me": null,
  "dinner is ready, remind me": null,
}));

test("moments of the day where a clock could stand", () => each({
  "remind me after lunch to call mom": "call mom @ today at 1:00 pm",
  "remind me to call mom after lunch": "call mom @ today at 1:00 pm",
  "remind me to call mom at lunch": "call mom @ today at 12:00 pm",
  "remind me at lunchtime to call mom": "call mom @ today at 12:00 pm",
  "remind me before lunch to send the invoice": "send the invoice @ tomorrow at 11:30 am",
  "remind me to take my pills after dinner": "take my pills @ today at 7:30 pm",
  "remind me to take my meds with breakfast": "take my meds @ tomorrow at 8:00 am",
  "remind me before bed to lock the door": "lock the door @ today at 9:00 pm",
  "remind me at bedtime to charge my phone": "charge my phone @ today at 10:00 pm",
  "remind me after work to buy milk": "buy milk @ today at 5:30 pm",
  "remind me before work to pack lunch": "pack lunch @ tomorrow at 7:30 am",
  "remind me to pick up the kids after school": "pick up the kids @ today at 3:30 pm",
  "remind me at the end of the day to send the report": "send the report @ today at 5:00 pm",
  "remind me end of day to send the report": "send the report @ today at 5:00 pm",
  // With a day.
  "remind me tomorrow after lunch to call mom": "call mom @ tomorrow at 1:00 pm",
  "remind me to call mom tomorrow after lunch": "call mom @ tomorrow at 1:00 pm",
  "remind me tomorrow to call mom after lunch": "call mom @ tomorrow at 1:00 pm",
  "remind me friday after work to get the cake": "get the cake @ Friday, December 25 at 5:30 pm",
  "remind me tonight before bed to set the alarm": "set the alarm @ today at 9:00 pm",
  // The moment belongs to the thing when a time is already said, or after "until", "for" and "by".
  "remind me at 5 to take the chicken out before dinner": "take the chicken out before dinner @ today at 5:00 pm",
  "remind me to stay off my phone until after work": "no_time",
  "remind me to book a table for after work": "no_time",
  "remind me to send the report by the end of the day": "no_time",
  "remind me to ask Sam about lunch": "no_time",
  "remind me to make dinner": "no_time",
}));

test("this weekend is the Saturday, or the Sunday once Saturday has gone by", () => {
  each({
    "remind me this weekend to mow the lawn": "mow the lawn @ Saturday, December 26 at 9:00 am",
    "remind me to mow the lawn on the weekend": "mow the lawn @ Saturday, December 26 at 9:00 am",
    "remind me this weekend at 5 to call grandma": "call grandma @ Saturday, December 26 at 5:00 pm",
    "remind me next weekend to mow the lawn": "which_day",
  });
  const saturday = new Date(2026, 11, 26, 14, 0), sunday = new Date(2026, 11, 27, 14, 0);
  assert.equal(told("remind me this weekend to mow the lawn", saturday), "mow the lawn @ tomorrow at 9:00 am");
  assert.equal(told("remind me this weekend at 5 to call grandma", saturday), "call grandma @ today at 5:00 pm");
  assert.equal(told("remind me this weekend at 5 to call grandma", sunday), "call grandma @ today at 5:00 pm");
  assert.equal(told("remind me this weekend to mow the lawn", sunday), "which_day");
});

test("roughly said", () => each({
  "remind me to call mom at around 5": "call mom @ today at 5:00 pm",
  "remind me at about 5 to call mom": "call mom @ today at 5:00 pm",
  "remind me to call mom at 5ish": "call mom @ today at 5:00 pm",
  "remind me around 5-ish to call mom": "call mom @ today at 5:00 pm",
  "remind me at 5 or so to call mom": "call mom @ today at 5:00 pm",
  "remind me in about 20 minutes to call mom": "call mom @ today at 11:50 am",
  "remind me to call mom in like 10 minutes": "call mom @ today at 11:40 am",
  "remind me in an hour or so to call": "call @ today at 12:30 pm",
  // "By five" at the start is no later than five. After the thing it says when the thing is due.
  "remind me by 5 to call the bank": "call the bank @ today at 5:00 pm",
  "remind me by friday to send the report": "send the report @ Friday, December 25 at 9:00 am",
  "remind me to be home by 5": "no_time",
  // A number after "about" is no clock.
  "remind me about 5 of my friends' birthdays": "no_time",
  // "Sometime" before a day or a part of one. Today alone names no hour that is still ahead.
  "remind me sometime tomorrow to call mom": "call mom @ tomorrow at 9:00 am",
  "remind me to call mom sometime this afternoon": "call mom @ today at 2:00 pm",
  "remind me sometime today to call mom": "no_time",
  "remind me in a bit to call mom": "no_time",
}));

test("a fact keeps its time in what she says then", () => each({
  "remind me that the meeting is at 3": "the meeting is at 3 @ today at 3:00 pm",
  "remind me the bank closes at 5": "the bank closes at 5 @ today at 5:00 pm",
  "remind me my flight leaves at 7am tomorrow": "my flight leaves at 7am tomorrow @ tomorrow at 7:00 am",
  // Something to do loses it, as before.
  "remind me to leave at five thirty": "leave @ today at 5:30 pm",
  "remind me to call the bank at 3": "call the bank @ today at 3:00 pm",
}));

test("when something happens: she has only the clock, and says so", () => {
  for (const ask of ["remind me when I get home to feed the cat", "remind me to feed the cat when I get home", "remind me as soon as I wake up to stretch", "remind me next time I'm at the store to buy stamps"]) {
    const plan = planReminder([], read(ask), { now });
    assert.equal(plan.reason, "event", ask);
    assert.match(plan.reply, /^I cannot tell when that happens: I only go by the clock\. Tell me when, for example/);
  }
  // The same words with a time in them are a reminder.
  assert.equal(told("remind me at 6 to feed the cat when I get home"), "feed the cat when I get home @ today at 6:00 pm");
});

test("questions and talk stay with her", () => {
  for (const said of [
    "tell me about the meeting at 5", "tell me a joke", "tell me in a few words what a black hole is", "tell me in 5 minutes how to cook rice", "tell me tomorrow",
    "tell me what happened at 5 yesterday", "tell me how to get to the airport by 5", "tell me when you're done", "tell me when the eggs are done", "tell me what time it is",
    "tell me about lunch", "tell me what to make for dinner", "let me know what you think", "let me know if you need anything", "let me know how it goes tomorrow",
    "let me know tomorrow", "let me know about the weather at 5", "notify me when the download is done", "alert me if the price drops", "ping me when you're done",
    "give me a heads up on what's new", "give me a call at 5", "check on the oven in 10 minutes", "check with me before you delete anything",
    "reminder emails are annoying", "reminders are useful", "I need a reminder app for my phone", "what's a good reminder app", "alarm clock recommendations",
    "get me up to speed on the project", "get me a coffee at 5", "at 5 we went home", "in 20 minutes the pasta was done", "tomorrow tell me a joke", "at lunch tell me a joke",
    "after lunch I felt sick", "what should I eat after lunch", "I always take a walk after work", "what should I do this weekend", "this weekend was great",
    "I have to call the bank at 3", "the bank closes at 5, can I still make it", "don't let me forget", "my alarm didn't go off at 7", "note to self: call mom at 5",
    // "Remind me" as "tell me again".
    "remind me what we said at 5", "remind me how to do it after lunch", "remind me why I came here", "remind me who she is", "remind me when the meeting is",
    "can you remind me how streaming works?", "that reminds me to call mom at 5", "he said to remind me at 5",
  ]) assert.equal(read(said), null, said);
});

test("every tool that reads a time reads these too", () => {
  for (const [said, hour, minute] of [["after lunch", 13, 0], ["before bed", 21, 0], ["at the end of the day", 17, 0], ["at 5ish", 5, 0], ["at about 5:30 pm", 17, 30]]) {
    assert.ok(isWhole(said) && isClock(said), said);
    const clock = parseClock(said);
    assert.deepEqual([clock.hour, clock.minute], [hour, minute], said);
  }
  assert.ok(isDay("this weekend") && isWhole("this weekend at 5"));
  assert.equal(+resolveTime("tomorrow after lunch", now).due, +new Date(2026, 11, 24, 13, 0));
  assert.equal(+resolveTime("in about 20 minutes", now).due, +new Date(2026, 11, 23, 11, 50));
  // Said in the afternoon, "after lunch" is tomorrow's.
  assert.equal(+resolveTime("after lunch", new Date(2026, 11, 23, 15, 0)).due, +new Date(2026, 11, 24, 13, 0));
  assert.equal(isWhole("by the end of the day"), false);
});

test("a reminder that comes back reads the moments too", () => {
  const routine = said => { const made = parseRoutineCommand(said, now); return made?.action === "add" ? `${made.text} @ ${made.days.join("")} ${made.times.map(t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`).join(",")}` : made; };
  assert.equal(routine("remind me every day after lunch to stretch"), "stretch @ 0123456 13:00");
  assert.equal(routine("remind me every weekday before work to pack lunch"), "pack lunch @ 12345 7:30");
  assert.equal(routine("remind me to take my pills every day after dinner"), "take my pills @ 0123456 19:30");
  assert.equal(routine("every night before bed remind me to brush my teeth"), "brush my teeth @ 0123456 21:00");
  assert.equal(routine("remind me after work every friday to buy flowers"), "buy flowers @ 5 17:30");
  // With a clock said, the moment belongs to the thing.
  assert.equal(routine("remind me every day at 5 to take the chicken out before dinner"), "take the chicken out before dinner @ 0123456 17:00");
  assert.equal(routine("remind me every day at 8 to take my pills"), "take my pills @ 0123456 8:00");
});

test("asked beside something else", () => {
  assert.deepEqual(splitAsks("what's the weather today and remind me after work to buy milk", now), ["remind me after work to buy milk", "what's the weather today"]);
  assert.deepEqual(splitAsks("remind me to call the bank at 3 and ping me at 4 about the call", now), ["remind me to call the bank at 3", "ping me at 4 about the call"]);
  assert.deepEqual(splitAsks("what's the weather and tell me in 20 minutes to check the oven", now), ["tell me in 20 minutes to check the oven", "what's the weather"]);
  assert.deepEqual(splitAsks("add milk to my shopping list and remind me after work to go to the store", now), ["add milk to my shopping list", "remind me after work to go to the store"]);
  // "Tell me in a few words" is for her, as before.
  assert.deepEqual(splitAsks("remind me to call mom at 5 and tell me in a few words what a quasar is", now), ["remind me to call mom at 5", "tell me in a few words what a quasar is"]);
  assert.equal(splitAsks("tell me a joke and let me know what you think", now), null);
});
