// REMIND-ABOUT-1: "dinner is at 6, remind me at 5". The thing stands before "remind me".
import assert from "node:assert/strict";
import test from "node:test";
import { remindAbout } from "../ui/remind-about.mjs";
import { planReminder } from "../ui/athena-reminders.mjs";

// A Wednesday, half past eleven in the morning.
const now = new Date(2026, 11, 23, 11, 30);
const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute);
const set = (said, due, text, when = now) => {
  const command = remindAbout(said, when);
  assert.ok(command, said);
  assert.deepEqual([command.action, command.reason, command.text, +command.due], ["set", "ok", text, +due], said);
};

test("the thing before, and only a time after", () => {
  set("dinner is at 6, remind me at 5", at(23, 17), "dinner is at 6");
  set("Dinner is at 6. Remind me at 5.", at(23, 17), "Dinner is at 6");
  set("dinner is at 6 remind me at 5", at(23, 17), "dinner is at 6");
  set("the meeting is at 3, remind me at 2:30", at(23, 14, 30), "the meeting is at 3");
  set("my show starts at 8 so remind me at 7:45", at(23, 19, 45), "my show starts at 8");
  set("hey athena, the game starts at 7:30 and please remind me at 7", at(23, 19), "the game starts at 7:30");
  set("pizza is in the oven, remind me in 15 minutes", at(23, 11, 45), "pizza is in the oven");
  set("I put the kettle on. remind me in 5 minutes", at(23, 11, 35), "I put the kettle on");
  set("take out the trash, remind me at 7", at(23, 19), "take out the trash");
  set("trash pickup is tomorrow, can you remind me tonight", at(23, 21), "trash pickup is tomorrow");
  set("dinner is at 6, remind me about it at 5", at(23, 17), "dinner is at 6");
  set("dinner’s at 6, remind me at 5", at(23, 17), "dinner's at 6");
});

test("said as a reminder would be said", () => {
  set("I have a dentist appointment at 2pm, remind me at 1", at(23, 13), "dentist appointment at 2pm");
  set("I need to leave by 4, remind me at 3:30", at(23, 15, 30), "leave by 4");
  set("there's a parcel to collect, remind me in an hour", at(23, 12, 30), "parcel to collect");
  const plan = planReminder([], remindAbout("dinner is at 6, remind me at 5", now), { now });
  assert.equal(plan.ok, true);
  assert.match(plan.reply, /^I will remind you today at 5:00 pm: dinner is at 6\./);
});

test("the hour before the thing, not the next one on the clock", () => {
  // Five in the morning, before the flight; "tomorrow at 5" alone would be the afternoon.
  set("my flight is at 7am tomorrow, remind me at 5", at(24, 5), "my flight is at 7am tomorrow");
  // Half past five in the afternoon: five o'clock has gone by, and five tomorrow morning is not meant.
  const late = remindAbout("dinner is at 6, remind me at 5", at(23, 17, 30));
  assert.deepEqual([late.reason, late.due], ["past", null]);
  assert.match(planReminder([], late, { now: at(23, 17, 30) }).reply, /already passed/);
  assert.equal(remindAbout("lunch is at 12, remind me at 11", now).reason, "past");
  // A time after the thing is taken as it is said, and so is one with its half of the day.
  set("dinner is at 6, remind me at 7", at(23, 19), "dinner is at 6");
  set("my flight is at 7am tomorrow, remind me at 9pm", at(23, 21), "my flight is at 7am tomorrow");
  // A day alone moves nothing: the bins go out tonight.
  set("trash pickup is tomorrow, remind me at 8", at(23, 20), "trash pickup is tomorrow");
});

test("words of its own after the time, with a short fact before", () => {
  set("dinner is at 6, remind me at 5 to set the table", at(23, 17), "set the table (dinner is at 6)");
  set("the plumber comes tomorrow, remind me tonight to clear the sink", at(23, 21), "clear the sink (the plumber comes tomorrow)");
  // Without a time in it, what stands before may be something for her to answer: it stays whole.
  assert.equal(remindAbout("I had a rough day and my boss was mean, remind me tomorrow at 9 to update my resume", now), null);
  assert.equal(remindAbout("my back hurts, remind me at 5 to stretch", now), null);
});

test("left alone", () => {
  for (const said of [
    // Reminders as they stand go the usual way.
    "remind me at 5", "please remind me at 5", "can you remind me at 5", "remind me at 5 to start dinner", "ok so remind me in an hour",
    // The sentence only runs on.
    "she always forgets to remind me at 5", "you should remind me at 5", "he said he'd remind me at 5", "don't remind me at 5", "nobody has to remind me at 5",
    "songs remind me of you", "my kids remind me in the morning", "these photos on my wall remind me in the evening", "that smell, remind me of home at night",
    // A question, or no time to go by.
    "what's the weather, remind me at 5", "is dinner at 6? remind me at 5", "dinner is ready, remind me", "dinner is at 6, remind me later", "dinner is at 6",
    // A reminder that comes back is a routine, with its own words.
    "trash day is thursday, remind me every wednesday at 8",
  ]) assert.equal(remindAbout(said, now), null, said);
  // Another errand of the app before it is not a thing to be reminded of.
  assert.equal(remindAbout("set a timer for 10 minutes, remind me at 5", now, { taken: words => /^set a timer/.test(words) }), null);
  assert.ok(remindAbout("set the table, remind me at 5", now, { taken: words => /^set a timer/.test(words) }));
});
