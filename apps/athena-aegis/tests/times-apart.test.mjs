// SEVERAL-TIMES-1: one thing at several times, and two things at two times.
import assert from "node:assert/strict";
import test from "node:test";
import { parseReminderCommand } from "../ui/athena-reminders.mjs";
import { splitAsks } from "../ui/two-asks.mjs";

// A Wednesday, half past eleven in the morning.
const noon = new Date(2026, 11, 23, 11, 30);
const two = n => String(n).padStart(2, "0");
const set = (said, now = noon) => splitAsks(said, now)?.map(order => {
  const { text, due } = parseReminderCommand(order, now) ?? {};
  return due ? `${due.getMonth() + 1}/${due.getDate()} ${two(due.getHours())}:${two(due.getMinutes())} ${text}` : order;
}) ?? null;

test("a reminder at several times is set at each of them", () => {
  for (const [said, want] of [
    ["remind me at 9 and at 5 to take my pills", ["12/24 09:00 take my pills", "12/23 17:00 take my pills"]],
    ["Remind me to take my pills at 9 and 5, please.", ["12/24 09:00 take my pills", "12/23 17:00 take my pills"]],
    ["remind me at 8, 12 and 6 to take my drops", ["12/24 08:00 take my drops", "12/23 12:00 take my drops", "12/23 18:00 take my drops"]],
    ["remind me at 2 and 4 pm to stretch", ["12/23 14:00 stretch", "12/23 16:00 stretch"]],
    ["remind me at 9 and 5pm to stretch", ["12/24 09:00 stretch", "12/23 17:00 stretch"]],
    ["remind me at 9am and 5 to stretch", ["12/24 09:00 stretch", "12/23 17:00 stretch"]],
    ["remind me at 9 and 5 tomorrow to stretch", ["12/24 09:00 stretch", "12/24 17:00 stretch"]],
    ["remind me tomorrow at 9 and 5 to stretch", ["12/24 09:00 stretch", "12/24 17:00 stretch"]],
    ["remind me monday and thursday at 6 to go to the gym", ["12/28 18:00 go to the gym", "12/24 18:00 go to the gym"]],
    ["remind me friday at 3 and saturday at 5 to feed the fish", ["12/25 15:00 feed the fish", "12/26 17:00 feed the fish"]],
    ["remind me tomorrow morning and night to feed the cat", ["12/24 09:00 feed the cat", "12/24 21:00 feed the cat"]],
    ["remind me tonight and tomorrow morning to feed the cat", ["12/23 21:00 feed the cat", "12/24 09:00 feed the cat"]],
    ["remind me in 5, 10 and 15 minutes to stir", ["12/23 11:35 stir", "12/23 11:40 stir", "12/23 11:45 stir"]],
    ["remind me in 10 minutes and again in an hour about the oven", ["12/23 11:40 the oven", "12/23 12:30 the oven"]],
    ["remind me after lunch and before bed to brush my teeth", ["12/23 13:00 brush my teeth", "12/23 21:00 brush my teeth"]],
    ["set reminders for 9 and 5 to take my pills", ["12/24 09:00 take my pills", "12/23 17:00 take my pills"]],
  ]) assert.deepEqual(set(said), want, said);
});

test("the hour of the day decides what a bare number means", () => {
  const evening = new Date(2026, 11, 23, 20), morning = new Date(2026, 11, 23, 7);
  assert.deepEqual(set("remind me at 9 and 5 to take my pills", evening), ["12/24 09:00 take my pills", "12/24 17:00 take my pills"]);
  assert.deepEqual(set("remind me at 9 and 5 to take my pills", morning), ["12/23 09:00 take my pills", "12/23 17:00 take my pills"]);
  assert.deepEqual(set("remind me at 11 and 1 to check the turkey", evening), ["12/23 23:00 check the turkey", "12/24 01:00 check the turkey"]);
});

test("several alarms in one breath", () => {
  const three = ["12/24 06:00 your alarm", "12/24 06:15 your alarm", "12/24 06:30 your alarm"];
  for (const said of ["set alarms for 6, 6:15 and 6:30", "set three alarms: 6, 6:15 and 6:30", "alarms for 6, 6:15 and 6:30 tomorrow"]) assert.deepEqual(set(said), three, said);
  for (const said of ["set an alarm for 6 and 6:30", "set two alarms, one for 6 and one for 6:30"]) assert.deepEqual(set(said), [three[0], three[2]], said);
  assert.deepEqual(set("set alarms for 6am and 6pm"), ["12/24 06:00 your alarm", "12/23 18:00 your alarm"]);
  assert.deepEqual(set("wake me up tomorrow at 6 and 6:15"), ["12/24 06:00 wake up", "12/24 06:15 wake up"]);
});

test("two things at two times keep their own", () => {
  for (const [said, want] of [
    ["remind me to call mom at 3 and dad at 4", ["12/23 15:00 call mom", "12/23 16:00 call dad"]],
    ["remind me to call mom at 3 and leave at 4", ["12/23 15:00 call mom", "12/23 16:00 leave"]],
    ["remind me to pick up Mia at 3 and Leo's cake at 4", ["12/23 15:00 pick up Mia", "12/23 16:00 pick up Leo's cake"]],
    ["remind me tomorrow to call the bank at 10 and the dentist at 2", ["12/24 10:00 call the bank", "12/24 14:00 call the dentist"]],
    ["remind me at 5 to call mom and at 6 to call dad", ["12/23 17:00 call mom", "12/23 18:00 call dad"]],
  ]) assert.deepEqual(set(said), want, said);
});

test("beside something else the reminders still come first", () => {
  assert.deepEqual(set("what's the weather and remind me at 9 and 5 to take my pills"), ["12/24 09:00 take my pills", "12/23 17:00 take my pills", "what's the weather"]);
  assert.deepEqual(set("remind me at 9 and 5 to take my pills and tell me a joke"), ["12/24 09:00 take my pills", "12/23 17:00 take my pills", "tell me a joke"]);
});

test("one time, a routine or a sentence that only looks like several stays whole", () => {
  for (const said of [
    "remind me in an hour and a half to eat", "remind me in 2 hours and 15 minutes to eat", "remind me to buy apples, milk and eggs at 5",
    "remind me at 5 to call mom and dad", "remind me to email Bob and Sue at 5", "remind me at 5 to buy 2 and 4 inch nails",
    "remind me that lunch is at 12 and dinner is at 6", "remind me to tell Sam the show starts at 3 and ends at 5",
    "remind me every day at 9 and 5 to take my pills", "remind me mondays and thursdays at 6 to go to the gym", "remind me to set the clock to 5 and 6",
    "remind me to be there between 3 and 4", "how do I set alarms for 6 and 7", "what alarms do I have for 6 and 7", "alarm clocks and watches",
  ]) assert.equal(splitAsks(said, noon), null, said);
});
