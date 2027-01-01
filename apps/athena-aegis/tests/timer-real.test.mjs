// TIMER-REAL-1: timers and alarms as people ask for them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseReminderCommand } from "../ui/athena-reminders.mjs";
import { parseMoveRequest } from "../ui/reminder-moves.mjs";
import { planOff } from "../ui/reminder-mend.mjs";
import { parseRoutineCommand } from "../ui/routines.mjs";
import { parseStopwatchAsk } from "../ui/clocks.mjs";
import { timerReal } from "../ui/timer-real.mjs";

const now = new Date(2027, 0, 5, 10, 5), at = (day, hour, minute = 0) => new Date(2027, 0, day, hour, minute).toISOString();
const timer = (id, minutes, text = "your timer", ago = 0) => ({ id, text, set: new Date(+now - ago * 6e4).toISOString(), due: new Date(+now + (minutes - ago) * 6e4).toISOString() });
const ask = (said, on = {}) => timerReal(said, on, now), says = (said, on, want) => assert.match(ask(said, on)?.say ?? "-", want, said);
const set = (...rows) => ({ open: rows, just: rows.at(-1), lately: { kind: "set", ids: [rows.at(-1).id] } });

test("what is in the oven gets its timer, by its name", () => {
  for (const [said, plain] of [["i put a pizza in the oven, tell me in 12 minutes", "set a timer for 12 minutes for the pizza"], ["the cookies are in the oven, 11 minutes", "set a timer for 11 minutes for the cookies"], ["laundry is in the dryer, let me know in 50 minutes", "set a timer for 50 minutes for the laundry"],
    ["timer 25 minutes laundry", "set a timer for 25 minutes for the laundry"], ["set a timer for 20 minutes called homework", "set a timer for 20 minutes for the homework"], ["set a timer that goes off at 3:30", "remind me about your timer at 3:30"]]) { assert.equal(ask(said), plain, said); assert.ok(parseReminderCommand(plain, now)?.due, plain); }
  for (const said of ["hard boiled eggs in the fridge for 2 weeks ok?", "what temperature do i put the chicken in the oven", "timer from 5 to 10 minutes", "set a timer for 10 minutes", "i put 20 dollars in the jar", "is my timer app on the phone"]) assert.equal(ask(said), null, said);
});

test("two timers in one sentence, and the second one after the first", () => {
  assert.deepEqual(ask("set a 20 min timer and a 45 min timer").parts.length, 2);
  assert.deepEqual(ask("set a timer for 5 minutes then another one for 3 minutes after that").parts, ["set a timer for 5 minutes", "set a timer for 8 minutes for the second part"]);
  // The basting ends when the chicken is done.
  const both = ask("set a timer for half an hour for the chicken and remind me to baste it every 10 minutes").parts; assert.equal(both[0], "set a timer for 30 minutes for the chicken"); assert.equal(both[1], "remind me every 10 minutes until 10:35 am to baste it");
  assert.equal(ask("remind me every 10 minutes for 30 minutes to baste it"), "remind me every 10 minutes until 10:35 am to baste it"); assert.deepEqual(parseRoutineCommand(both[1], now).times, [615, 625, 635]);
});

test("which one is first, the shorter one, the other one", () => {
  const two = set(timer("a", 20), timer("b", 45));
  says("which one goes off first", two, /^The 20 minute timer, in 20 minutes\. Then the 45 minute timer/); assert.deepEqual(ask("cancel the shorter one", two), { drop: ["a"] }); assert.deepEqual(ask("cancel the 45 minute one", two), { drop: ["b"] });
  says("whats left on the other one", two, /^The 20 minute timer: 20 minutes left, until 10:25 am\.$/); says("how long on both", two, /20 minute timer[\s\S]*45 minute timer/);
  const pizza = set(timer("p", 12, "your pizza timer", 5));
  says("how long has the pizza been in", pizza, /^5 minutes since you set the timer\. The pizza timer: 7 minutes left/); says("how much time has passed", pizza, /^5 minutes so far/); says("when will it go off", pizza, /^10:12 am\. 7 minutes left/);
  says("did my pizza timer go off", pizza, /^Not yet/); says("did my tea timer go off", pizza, /no tea timer set, and none rang/); assert.equal(ask("its done, turn off the timer", pizza), "turn off the timer"); assert.equal(ask("how much pizza time is left", pizza), "how much time is left on the pizza timer");
  says("did my tea timer go off", { told: [{ text: "your tea timer", ts: new Date(2027, 0, 5, 9, 58) }] }, /^Yes, at 9:58 am/);
  // With nothing running these are about something else.
  for (const said of ["which one goes off first", "what comes next", "cancel the shorter one", "whats left on the other one", "how long has the pizza been in"]) assert.equal(ask(said), null, said);
});

test("a timer for the minutes she just named", () => {
  assert.equal(ask("set a timer for that", { answer: "6 to 7 minutes. Shall I set a timer? Say “set a timer for 7 minutes”." }), "set a timer for 7 minutes");
  const which = ask("set a timer for that", { answer: "Hard: **12 minutes**. Medium 9 minutes." }); assert.match(which.say, /12 minutes and 9 minutes/); assert.equal(which.about.open.kind, "timer"); assert.equal(ask("set a timer for that", { answer: "A nice day." }), null);
  const recipe = { steps: [{ text: "Whisk it.", times: [] }, { text: "Let it rest for 10 minutes.", times: [{ label: "10 minutes", ms: 6e5 }] }] };
  assert.equal(ask("set a timer for the rest", { recipe }), "set a timer for 10 minutes for the rest"); assert.equal(ask("set a timer for step 2", { recipe }), "set a timer for 10 minutes for the step 2"); assert.match(ask("set a timer for step 1", { recipe }).say, /names no time/);
});

test("alarms: the reason is not part of it, and one day can be different", () => {
  for (const [said, plain] of [["set a loud alarm for 5am i have a flight", "set an alarm for 5am"], ["im taking a nap, wake me in half an hour", "wake me in half an hour"], ["set an early alarm for 4:45 tomorrow because we're driving to grandma's", "set an alarm for 4:45 tomorrow"]]) assert.equal(ask(said), plain, said);
  assert.ok(parseRoutineCommand(ask("alarm at noon every saturday and sunday"), now)?.times.includes(720));
  const five = { id: "x", text: "your alarm", set: now.toISOString(), due: at(6, 5) }; assert.equal(ask("pm", set(five)), "make it 5:00 pm"); says("am", set(five), /^Yes, it is for tomorrow at 5:00 am/); assert.equal(ask("am"), null);
  const weekdays = { kind: "say", text: "your alarm", days: [1, 2, 3, 4, 5], times: [435] };
  assert.deepEqual(ask("set my alarm an hour earlier tomorrow", { alarms: [weekdays] }).parts, ["skip my alarm tomorrow", "set an alarm for 6:15 am tomorrow"]); assert.match(ask("set my alarm an hour earlier tomorrow").say, /no alarm for tomorrow/);
  const many = ask("set my alarm an hour earlier tomorrow", { open: [five], alarms: [weekdays] }).say; assert.match(many, /2 alarms for tomorrow: 5:00 am and 7:15 am/); assert.ok(parseMoveRequest(/“(.+)”/.exec(many)[1], now, null, [five]));
  says("wake me at sunrise", {}, /needs a time on the clock/); says("set an interval timer 30 seconds on 10 seconds off 8 rounds", {}, /ring one time each/);
});

test("when to get up, counted from the time to go to bed", () => {
  for (const said of ["what time should i set my alarm to get 8 hours of sleep if i go to bed at 11", "when should i wake up if i go to bed at 11 and want 8 hours of sleep"]) { const sum = ask(said); assert.match(sum.say, /\*\*7:00 am\*\*/, said); assert.equal(ask("yes", { lately: sum.about }), "set an alarm for 7:00 am"); }
  says("if i go to bed at midnight what time should i set my alarm to get 7 hours of sleep", {}, /\*\*7:00 am\*\*/); assert.equal(ask("when should i wake up"), null);
});

test("an alarm for that single day does not ring after “don't wake me up tomorrow”", () => {
  const five = { id: "x", text: "your alarm", due: at(6, 5) }, weekend = { id: "w", kind: "say", text: "your alarm", days: [0, 6], times: [420], made: now.toISOString(), last: now.toISOString() };
  const plan = planOff([weekend], [five], { action: "off", all: true, kind: "alarm", off: ["2027-01-06", "2027-01-06"], single: true }, now); assert.deepEqual(plan.once?.map(r => r.id), ["x"]);
  assert.equal(parseStopwatchAsk("what was my time", { from: 0, kept: 2000, laps: [] }), "read");
});
