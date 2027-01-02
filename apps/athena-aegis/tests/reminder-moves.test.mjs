// REMIND-MOVE-1: an open reminder, timer or alarm gets another time.
import assert from "node:assert/strict";
import test from "node:test";
import { aboutTimer, whichTimer } from "../ui/athena-reminders.mjs";
import { SNOOZE_MS, parseMoveRequest, planMove, toldText } from "../ui/reminder-moves.mjs";
import { deliveryReply, dueLabel } from "../ui/athena-reminders.mjs";
import { digitClocks } from "../ui/reminder-times.mjs";
import { nextTimes, parseRoutineCommand, planRoutine, retime, routineNotices, whenWords } from "../ui/routines.mjs";
import { splitAsks } from "../ui/two-asks.mjs";

const now = new Date(2026, 11, 23, 13, 5); // a Wednesday
const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute).toISOString();
const row = (id, text, due) => Object.freeze({ id, text, due, set: at(23, 13) });
const MOM = row("a", "call mom", at(23, 17)), DENTIST = row("b", "dentist appointment", at(24, 9)), PASTA = row("t", "your pasta timer", at(23, 13, 12)), ALARM = row("w", "your alarm", at(24, 7));
const HELD = [PASTA, MOM, ALARM, DENTIST];
const SET = { kind: "set", ids: ["a"] }, TIMER = { kind: "set", ids: ["t"] };
const told = (...texts) => ({ kind: "told", told: texts.map(text => ({ text, due: at(23, 13, 4), set: at(23, 12) })) });
const ask = (said, lately = null, held = HELD) => {
  const command = parseMoveRequest(said, now, lately, held);
  return command && planMove(held, command, now, lately);
};
/** The new day and clock of the one that was moved. */
const to = (said, lately, held) => { const plan = ask(said, lately, held); assert.ok(plan?.ok, `${said}: ${plan?.reply}`); const id = plan.about.ids[0], due = new Date(plan.reminders.find(r => r.id === id).due); return `${due.getDate()} ${due.getHours()}:${String(due.getMinutes()).padStart(2, "0")}`; };

test("a clock keeps the day, a day keeps the clock, and nobody is woken by a guess", () => {
  for (const [said, want] of [
    ["move my call mom reminder to 6", "23 18:00"], ["move the reminder to call mom to tomorrow", "24 17:00"], ["push the reminder to call mom back by 30 minutes", "23 17:30"],
    ["move the dentist reminder to 10", "24 10:00"], ["move the dentist reminder to 2", "24 14:00"], ["reschedule the dentist reminder for friday at 3", "25 15:00"],
    ["bring the dentist reminder forward an hour", "24 8:00"], ["put off my dentist reminder until friday", "25 9:00"], ["can you move my dentist reminder to half past ten please", "24 10:30"],
    ["move my 5pm reminder to 6pm", "23 18:00"], ["move my reminder from 5 to 6", "23 18:00"], ["change my alarm to 6:30", "24 6:30"], ["make my alarm an hour earlier", "24 6:00"],
    ["add 5 minutes to my timer", "23 13:17"], ["take 2 minutes off my timer", "23 13:10"], ["make my pasta timer 12 minutes", "23 13:17"], ["restart my timer", "23 13:17"],
  ]) assert.equal(to(said), want, said);
  assert.match(ask("move my call mom reminder to 6").reply, /^Moved\. I will remind you today at 6:00 pm: call mom\.$/);
  assert.match(ask("add 5 minutes to my timer").reply, /^Your pasta timer now goes off today at 1:17 pm, 12 minutes left\.$/);
});

test("nothing changes without a clear reminder and a clear time", () => {
  for (const [said, words] of [
    ["move my reminder to 5", /^Which one: .*call mom.*dentist/], ["move the yoga reminder to 6", /hold no reminder that matches/], ["postpone the dentist reminder", /^To when\?/],
    ["move my dentist reminder to whenever", /could not read a time/], ["take 20 minutes off my timer", /already passed\. It stays today at 1:12 pm/], ["snooze", /Nothing has just come due/],
    ["move my dentist reminder by 2 years", /could not read|year ahead/],
  ]) { const plan = ask(said); assert.ok(plan, said); assert.equal(plan.ok, false, said); assert.equal(plan.reminders, HELD, said); assert.match(plan.reply, words, said); }
  assert.doesNotMatch(ask("move my reminder to 5").reply, /timer|alarm/, "a timer is not what “my reminder” means");
  const all = ask("move all my reminders to tomorrow");
  assert.ok(all.ok); assert.ok(all.reminders.includes(PASTA) && all.reminders.includes(ALARM)); assert.equal(all.reminders.length, 4);
  assert.equal(to("move all my timers to 2pm"), "23 14:00");
});

test("“it” and “an hour later” are read only right after an answer about a reminder", () => {
  for (const [said, want] of [["make it 6 instead", "23 18:00"], ["no, 6pm", "23 18:00"], ["tomorrow instead", "24 17:00"], ["push it back an hour", "23 18:00"], ["half an hour earlier", "23 16:30"], ["sorry, I meant 6", "23 18:00"], ["add 10 minutes", "23 17:10"]]) {
    assert.equal(to(said, SET), want, said);
    if (said !== "add 10 minutes") assert.equal(parseMoveRequest(said, now, null, HELD), null, said);
  }
  assert.equal(to("make it 20 minutes", TIMER), "23 13:25"); assert.equal(to("5 more minutes", TIMER), "23 13:17");
  for (const said of ["cancel that", "never mind", "undo"]) { const plan = ask(said, SET); assert.ok(plan.ok, said); assert.ok(!plan.reminders.includes(MOM), said); assert.match(plan.reply, /^Cancelled\./); }
  for (const said of ["no", "thanks", "no thanks", "make it shorter", "change it to french", "what's the weather", "actually, tell me a joke", "ok"]) for (const lately of [SET, TIMER, told("stretch"), null]) assert.equal(parseMoveRequest(said, now, lately, HELD), null, said);
});

test("a move can be taken back, and a question answered in a word", () => {
  const moved = ask("move my call mom reminder to 6"), back = planMove(moved.reminders, parseMoveRequest("undo", now, moved.about, moved.reminders), now, moved.about);
  assert.ok(back.ok); assert.deepEqual(back.reminders, HELD); assert.match(back.reply, /^Put back\. I will remind you today at 5:00 pm: call mom/);
  const which = ask("move my reminder to 6").about;
  for (const [said, want] of [["the dentist one", "24 18:00"], ["call mom", "23 18:00"], ["the first one", "23 18:00"], ["the 5pm one", "23 18:00"]]) assert.equal(to(said, which), want, said);
  assert.match(ask("both", which).reply, /^Moved both:/); assert.equal(ask("what's the weather", which), null);
  const when = ask("postpone the dentist reminder").about;
  for (const [said, want] of [["5pm", "24 17:00"], ["to friday", "25 9:00"], ["an hour later", "24 10:00"]]) assert.equal(to(said, when), want, said);
});

test("snooze is about what just came due, counts from now, and rings once", () => {
  for (const [said, want] of [["snooze", "23 13:15"], ["snooze for 20 minutes", "23 13:25"], ["snooze until 3", "23 15:00"], ["remind me again in 10 minutes", "23 13:15"], ["remind me later", "23 14:05"], ["not now", "23 13:15"], ["10 more minutes", "23 13:15"], ["in an hour", "23 14:05"], ["push it back an hour", "23 14:05"], ["remind me again tomorrow", "24 13:04"]]) assert.equal(to(said, told("stretch"), []), want, said);
  const once = ask("snooze", told("stretch"), HELD); assert.equal(once.reminders.length, 5); assert.match(once.reply, /^Snoozed\. I will remind you again today at 1:15 pm: stretch\.$/); assert.equal(once.used.length, 1);
  const twice = planMove(once.reminders, { action: "snooze", it: true, when: { by: 2 * SNOOZE_MS } }, now, told("Stretch")); assert.equal(twice.reminders.length, 5, "it still rings once");
  assert.match(ask("snooze", told("stretch", "call Sam"), []).reply, /^Snoozed both:/);
  assert.equal(parseMoveRequest("remind me to stretch at 6", now, told("stretch"), HELD), null, "a new one stays a new one");
});

test("after a restart her own words still say what came due", () => {
  for (const [reminder, seen] of [[MOM, new Date(2026, 11, 23, 17)], [MOM, new Date(2026, 11, 23, 19)], [row("x", "check the oven: 200 degrees", at(23, 13)), now]]) assert.equal(toldText(deliveryReply(reminder, seen, new Date(2026, 11, 23, 12))).toLowerCase(), reminder.text, deliveryReply(reminder, seen, now));
  assert.equal(toldText(`You asked me to remind you: call mom. It came due while Athena was closed.`), "call mom");
  for (const said of ["Moved. I will remind you today at 6:00 pm: call mom.", "", null]) assert.equal(toldText(said), "");
});

test("words about other things are left alone", () => {
  for (const said of ["move my dentist appointment to monday at 4", "set my alarm for 7", "make a reminder for 5", "change the alarm code", "move the smoke alarm to the hall", "change the reminder sound to a bell", "add 5 minutes to my speech", "add milk to my list", "write a story about a timer", "how do I snooze an email?", "push the code to main", "delay the launch by a week"]) assert.equal(parseMoveRequest(said, now, null, HELD), null, said);
  assert.equal(parseMoveRequest("move my reminder to 5 ".repeat(20), now), null);
});

test("a repeating reminder keeps its days and gets another time", () => {
  const made = planRoutine([], parseRoutineCommand("remind me every weekday at 8 to take my pills"), { now }).routines;
  const { routine, routines } = retime(made, made[0], 21 * 60 + 30, now);
  assert.equal(whenWords(routine), "every weekday at 9:30 pm"); assert.equal(routines.length, 1); assert.equal(routine.id, made[0].id);
  assert.equal(dueLabel(nextTimes(routine, now, 1)[0], now), "today at 9:30 pm"); assert.ok(routineNotices(routines, now).length);
  assert.equal(dueLabel(nextTimes(retime(made, made[0], 9 * 60, now).routine, now, 1)[0], now), "tomorrow at 9:00 am", "one that has gone by today waits");
});

test("spoken times reach the rules that only read digits", () => {
  for (const [said, want] of [["remind me every day at half past nine to take my pills", "every day at 9:30 am|take my pills"], ["remind me every day at 10 to 8 to leave", "every day at 7:50 am|leave"], ["remind me every friday at five o'clock to put the bins out", "every Friday at 5:00 pm|put the bins out"],
    ["remind me every day at eight in the evening to lock the door", "every day at 8:00 pm|lock the door"], ["remind me every day at eight and at twenty past nine to drink water", "every day at 8:00 am and 9:20 am|drink water"], ["remind me every day to look at five trees", "every day at 9:00 am|look at five trees"]]) {
    const command = parseRoutineCommand(said); assert.equal(`${whenWords(command)}|${command.text}`, want, said);
  }
  assert.equal(whenWords(parseRoutineCommand("every weekday at quarter to 8 tell me the news")), "every weekday at 7:45 am");
  for (const said of ["look at five trees", "at 7", "at 7:30 pm", "at noon", "meet at the station"]) assert.equal(digitClocks(said), said);
});

test("a move, a snooze or a second timer asked for beside something else is done first", () => {
  for (const [said, want] of [
    ["what's the weather and move my dentist reminder to 5", ["move my dentist reminder to 5", "what's the weather"]], ["snooze for 10 minutes and tell me the news", ["snooze for 10 minutes", "tell me the news"]],
    ["set a pasta timer for 10 minutes and tell me a joke", ["set a pasta timer for 10 minutes", "tell me a joke"]], ["set a timer for ten minutes and an alarm for 7", ["set a timer for ten minutes", "set an alarm for 7"]],
    ["set a timer for 5 minutes, an egg timer for 6 minutes and an alarm for 7", null],
  ]) assert.deepEqual(splitAsks(said, now), want, said);
  for (const said of ["remind me to lock up at 6 and change the alarm code", "move my dentist appointment to 5 and tell me the weather", "remind me at 5 to set a timer and an alarm"]) assert.equal(splitAsks(said, now), null, said);
});

test("a reminder is dropped by its name, and only when there is one", () => {
  const now = new Date(2026, 11, 23, 9), open = [{ id: "a", text: "call the insurance", due: new Date(2026, 11, 24, 9).toISOString(), set: now.toISOString() }];
  for (const text of ["nvm cancel the insurance one", "hm on second thought the insurance thing can go", "forget about the insurance thing"]) {
    const command = parseMoveRequest(text, now, null, open); assert.equal(command?.action, "drop", text);
    assert.equal(planMove(open, command, now).reminders.length, 0, text);
  }
  for (const text of ["cancel the netflix one", "the first thing can go", "nvm", "cancel my insurance"]) assert.equal(parseMoveRequest(text, now, null, open), null, text);
  for (const text of ["nvm cancel it", "never mind, don't remind me", "I don't need it anymore", "scratch that"]) assert.equal(parseMoveRequest(text, now, { kind: "set", ids: ["a"] }, open)?.action, "drop", text);
});

test("delete that one, right after she read them out", () => {
  const now = new Date(2026, 11, 23, 10), one = (id, text, hour) => ({ id, text, due: new Date(2026, 11, 23, hour).toISOString(), set: now.toISOString() }), rows = [one("1", "call mom", 17), one("2", "water plants", 19)];
  const say = (text, ids) => { const lately = { kind: "listed", ids }, command = parseMoveRequest(text, now, lately, rows.filter(r => ids.includes(r.id))); return command && planMove(rows.filter(r => ids.includes(r.id)), command, now, lately); };
  assert.deepEqual(say("delete that one", ["1"]).reminders, []);
  assert.match(say("delete that one", ["1", "2"]).reply, /^Which one: /);
  assert.deepEqual(say("delete the second one", ["1", "2"]).reminders.map(r => r.id), ["1"]);
  assert.deepEqual(say("cancel the last one", ["1", "2"]).reminders.map(r => r.id), ["1"]);
  assert.equal(say("nvm", ["1"]), null); assert.equal(say("thanks", ["1"]), null);
});
test("an open reminder is moved by what it says", () => {
  const now = new Date(2026, 11, 23, 9), open = [{ id: "a", text: "mow the lawn", due: new Date(2026, 11, 23, 17).toISOString(), set: now.toISOString() }];
  const command = parseMoveRequest("move mow the lawn to tomorrow", now, null, open); assert.equal(command?.action, "move"); assert.equal(new Date(planMove(open, command, now).reminders[0].due).getTime(), new Date(2026, 11, 24, 17).getTime());
  assert.equal(parseMoveRequest("push mowing the lawn back an hour", now, null, open), null); assert.equal(parseMoveRequest("postpone mow the lawn until friday at 10", now, null, open)?.when.to, "friday at 10");
  for (const text of ["move the couch to the hall", "move the sofa to tomorrow", "move mow the lawn to the other list", "move mow the lawn"]) assert.equal(parseMoveRequest(text, now, null, open), null, text);
});

test("of two timers she says which one is gone", () => {
  const now = new Date(2027, 0, 5, 10, 5), timer = (id, minutes) => ({ id, text: "your timer", due: new Date(+now + minutes * 60_000).toISOString() }), two = [timer("a", 10), timer("b", 20)];
  assert.match(whichTimer(two[1], two, now), /^, the one until 10:25/); assert.equal(whichTimer(two[1], [two[1]], now), ""); assert.equal(whichTimer({ text: "call mom", due: two[0].due }, two, now), "");
  // A name of its own says which.
  const eggs = { ...timer("c", 4), text: "your eggs timer" }, pasta = { ...timer("d", 9), text: "your pasta timer" }; assert.equal(whichTimer(eggs, [eggs, pasta], now), ""); assert.match(whichTimer(eggs, [eggs, { ...eggs, id: "e" }], now), /the one until/);
  for (const ask of ["how long on the pasta", "how much longer for the pasta?", "how much time left on the pasta"]) assert.ok(aboutTimer(ask, [pasta]), ask); for (const ask of ["how long do I cook pasta", "how long on the rice", "how much pasta for 4 people", "how long does pasta take"]) assert.ok(!aboutTimer(ask, [pasta]), ask);
});
test("TIMERS-NAMED-1: “add 2 minutes to the eggs” is the eggs timer, while one runs", () => {
  const open = [{ id: "a", text: "your eggs timer", due: new Date(2027, 0, 4, 13, 10).toISOString() }, { id: "b", text: "call the eggs man", due: new Date(2027, 0, 4, 13, 10).toISOString() }], at = new Date(2027, 0, 4, 13, 3);
  assert.deepEqual(parseMoveRequest("add 2 minutes to the eggs", at, null, open), { action: "move", kind: "timer", query: "eggs", when: { by: 120_000 } });
  assert.equal(parseMoveRequest("add 2 minutes to the rice", at, null, open), null); assert.equal(parseMoveRequest("add 2 minutes to the eggs", at, null, [open[1]]), null);
});
