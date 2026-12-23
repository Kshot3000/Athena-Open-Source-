// TIMER-ASK-1: a timer or an alarm without a time is asked about, never claimed.
import test from "node:test";
import assert from "node:assert/strict";
import { completeOpen, leftOpen, openQuestion } from "../ui/timer-ask.mjs";
import { parseReminderCommand } from "../ui/athena-reminders.mjs";
import { parseMoveRequest } from "../ui/reminder-moves.mjs";

test("an order without a time is asked about", () => {
  for (const [ask, question] of [["start a timer for the pasta", "How long should the pasta timer run?"], ["set a timer", "How long should it run?"], ["can you set a pasta timer", "How long should the pasta timer run?"], ["timer for my eggs please", "How long should the eggs timer run?"], ["set the timer for when we leave", "How long should it run?"], ["set an alarm", "For what time?"]])
    assert.equal(openQuestion(leftOpen(ask)), question, ask);
  for (const ask of ["what is a timer", "stop the timer", "the kitchen timer is broken", "make a timer app", "set a timer for 10 minutes", "bomb timer", "cancel my alarm", "my alarm didnt go off", ""]) assert.equal(leftOpen(ask), null, ask);
});
test("the answer completes it, and other words don't", () => {
  const now = new Date(2026, 11, 22, 20), at = (open, said) => { const whole = completeOpen(open, said), set = whole && parseReminderCommand(whole, now); return set ? `${set.text} ${set.due.getDate()} ${set.due.getHours()}:${String(set.due.getMinutes()).padStart(2, "0")}` : whole; };
  const pasta = { kind: "timer", what: "pasta" }, plain = { kind: "timer", what: "" }, alarm = { kind: "alarm", what: "" };
  assert.equal(at(pasta, "10 minutes"), "your pasta timer 22 20:10"); assert.equal(at(pasta, "10"), "your pasta timer 22 20:10"); assert.equal(at(plain, "um half an hour"), "your timer 22 20:30"); assert.equal(at(plain, "ten minutes please"), "your timer 22 20:10");
  assert.equal(at(alarm, "7:30 am"), "your alarm 23 7:30"); assert.equal(at({ kind: "alarm", what: "tomorrow" }, "7"), "your alarm 23 7:00");
  assert.equal(completeOpen(pasta, "nvm"), "drop"); assert.equal(completeOpen(pasta, "whats the weather"), null); assert.equal(completeOpen(alarm, "why"), null);
  assert.equal(parseMoveRequest("move it to 5", now, { kind: "open", open: plain }, []), parseMoveRequest("move it to 5", now, null, []));
});
