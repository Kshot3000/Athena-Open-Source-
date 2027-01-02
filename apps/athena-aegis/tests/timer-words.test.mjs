// TIMER-WORDS-1: a timer asked for in a few words is set, and other words are left alone.
import test from "node:test";
import assert from "node:assert/strict";
import { parseReminderCommand, planReminder } from "../ui/athena-reminders.mjs";
import { parseStopwatchAsk } from "../ui/clocks.mjs";
import { parseMusicStop } from "../ui/music-until.mjs";
import { completeOpen, leftOpen, openQuestion } from "../ui/timer-ask.mjs";
import { lengthOf, timerOrder, timersApart } from "../ui/timer-words.mjs";
import { splitAsks } from "../ui/two-asks.mjs";

const now = new Date(2026, 11, 23, 14, 0);
/** "pasta 9" for a pasta timer of nine minutes. */
const set = said => { const c = parseReminderCommand(said, now); return c?.action === "set" && c.due ? `${c.text.replace(/^your ?|timer$/g, "").trim()} ${(c.due - now) / 60_000}`.trim() : null; };

test("a timer asked for in a few words is set, with its time and name", () => {
  for (const [said, want] of [
    ["timer 10", "10"], ["Timer for 10.", "10"], ["timer please, 10 minutes", "10"], ["set a timer for 5", "5"], ["set timer for ten", "10"], ["set a timer for twenty five", "25"],
    ["timer 90s", "1.5"], ["timer 5m30s", "5.5"], ["timer 1h", "60"], ["timer 1h 20m", "80"], ["timer 1 hour 30", "90"], ["set a timer for 1:30", "1.5"], ["set a timer for 5:00", "5"], ["timer for 1:02:30", "62.5"],
    ["half hour timer", "30"], ["set a timer for a quarter of an hour", "15"], ["set a timer for two and a half minutes", "2.5"], ["set a timer for a couple minutes", "2"], ["1 hour and 20 minute timer", "80"],
    ["egg timer 6 min", "egg 6"], ["set a 3 minute egg timer", "egg 3"], ["pasta timer: 9 minutes", "pasta 9"], ["set a timer for the pasta for 10 minutes", "pasta 10"], ["set a timer for my eggs, 6 minutes", "eggs 6"], ["timer 10 minutes for the rice", "rice 10"], ["timer for 10 minutes called laundry", "laundry 10"],
    ["countdown 5 minutes", "5"], ["count down from 10 minutes", "10"], ["Athena, start a 5 minute countdown please", "5"], ["give me a 2 minute countdown", "2"], ["put 10 minutes on the clock", "10"], ["can you time 3 minutes", "3"], ["time me for 5 minutes", "5"],
    ["beep in 5 minutes", "5"], ["buzz me in 10", "10"], ["let me know in 10", "10"], ["start a pomodoro", "pomodoro 25"], ["start a 50 minute pomodoro", "pomodoro 50"], ["25 minute focus timer", "focus 25"],
    ["set a timer for 5pm", "180"], ["timer till 5:30pm", "210"], ["set a timer until 6", "240"], ["set an oven timer until half past 5", "oven 210"],
  ]) assert.equal(set(said), want, said);
});
test("she says the time back", () => {
  const reply = said => planReminder([], parseReminderCommand(said, now), { now }).reply;
  assert.match(reply("set a timer for 1:30"), /^Your timer is set: 1 minute and 30 seconds, until 2:01 pm\./);
  assert.match(reply("egg timer 6 min"), /^Your egg timer is set: 6 minutes, until 2:06 pm\./);
});
test("words that only look like a timer are left alone", () => {
  for (const said of ["count down from 10", "countdown 10", "what is a timer", "how long is a pomodoro", "bomb timer", "timer app", "the timer said 10 minutes", "I set a timer for 10 minutes", "is there a 5 minute timer", "make a 5 minute timer in python", "make a countdown timer page for my wedding", "countdown to christmas", "countdown to 2027", "ring in the new year", "ring in 2027", "set a timer for 5 people", "set a timer for 0", "cancel timer 10 minutes", "stop timer 2", "add 5 minutes to the timer", "track 30 minutes of running", "wake me in 8", ""]) assert.equal(timerOrder(said), null, said);
  assert.equal(lengthOf("1:75"), null); assert.equal(lengthOf("5pm"), null);
});
test("several timers in one breath are each set", () => {
  const each = said => timersApart(said)?.map(set) ?? null;
  for (const [said, want] of [
    ["set two timers, 5 and 10 minutes", ["5", "10"]], ["set timers for 5, 10 and 15 minutes", ["5", "10", "15"]], ["set a timer for 5 minutes and another for 10", ["5", "10"]], ["set a timer for 10 minutes and one for 20 minutes", ["10", "20"]],
    ["set a 5 and a 10 minute timer", ["5", "10"]], ["a 1 hour and a 20 minute timer", ["60", "20"]], ["timers 30 seconds and 2 minutes", ["0.5", "2"]], ["timers for 10 minutes for the rice and 6 for the eggs", ["rice 10", "eggs 6"]],
  ]) { assert.deepEqual(each(said), want, said); assert.deepEqual(splitAsks(said, now), timersApart(said), said); }
  for (const said of ["set three timers, 5 and 10 minutes", "set two timers", "cancel both timers", "1 hour and 20 minute timer", "set a timer for an hour and a half", "set a timer for 1 hour and 20 minutes", "my timers are 5 and 10 minutes", "remind me to set timers for 5 and 10 minutes"]) assert.equal(timersApart(said), null, said);
  assert.deepEqual(splitAsks("countdown 5 minutes and tell me a joke", now), ["countdown 5 minutes", "tell me a joke"]);
});
test("TIMERS-NAMED-1: several timers with what each is for before its length", () => {
  const each = said => timersApart(said)?.map(set) ?? null;
  for (const [said, want] of [
    ["set three timers: eggs 7 minutes, rice 18 minutes, chicken 40 minutes", ["eggs 7", "rice 18", "chicken 40"]], ["set two timers, pasta for 9 minutes and sauce for 20", ["pasta 9", "sauce 20"]], ["timers: pasta 9 min, sauce 20 min", ["pasta 9", "sauce 20"]],
    ["set a timer for the eggs 7 minutes and one for the rice 18 minutes", ["eggs 7", "rice 18"]], ["set 3 timers 5 10 and 15 minutes", ["5", "10", "15"]], ["start a 10 minute timer and a 20 minute timer", ["10", "20"]],
  ]) assert.deepEqual(each(said), want, said);
  for (const said of ["the timers are 5 and 10 minutes", "set three timers: eggs 7 minutes, rice 18 minutes", "timers were 5 and 10 minutes"]) assert.equal(each(said), null, said);
});
test("a named timer without a time is asked about, and any length answers it", () => {
  for (const said of ["egg timer", "tea timer", "focus timer", "soft boiled egg timer"]) assert.equal(openQuestion(leftOpen(said)), `How long should the ${said} run?`);
  const open = { kind: "timer", what: "egg" };
  for (const [said, want] of [["6", "egg 6"], ["six", "egg 6"], ["1:30", "egg 1.5"], ["90s", "egg 1.5"], ["half hour", "egg 30"]]) assert.equal(set(completeOpen(open, said, now)), want, said);
});
test("a stopwatch has no end, and a sleep timer of a bare number is minutes", () => {
  assert.equal(parseStopwatchAsk("time me"), "start"); assert.equal(parseStopwatchAsk("time me for the race"), "start"); assert.equal(parseStopwatchAsk("time me for 5 minutes"), null);
  const stop = said => (parseMusicStop(said, { playing: true, now })?.until - now) / 60_000;
  assert.equal(stop("set a sleep timer for 20"), 20); assert.equal(stop("sleep timer 45 minutes"), 45); assert.equal(stop("set a sleep timer for 11pm"), 540);
});
test("all alarms at once, and how many reminders", () => {
  assert.deepEqual(parseReminderCommand("turn off all my alarms", now), { action: "cancel_all", kind: "alarm" });
  assert.equal(parseReminderCommand("turn off my alarm", now).action, "cancel"); assert.equal(parseReminderCommand("how many reminders do I have", now).action, "list");
});
