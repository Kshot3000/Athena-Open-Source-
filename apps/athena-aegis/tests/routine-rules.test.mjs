// REPEAT-1: reminders that come back the way people say it, the question for a
// missing day, and what a short sentence afterwards changes.
import test from "node:test";
import assert from "node:assert/strict";
import { afterRoutine, changeRoutine, decodeRoutines, dueRoutines, encodeRoutines, missingThing, nextTimes, openingWords, parseRoutineCommand, planRoutine, repeatThat, routineNotices, whatWords, whenWords } from "../ui/routines.mjs";
import { completeOpen } from "../ui/timer-ask.mjs";
import { splitAsks } from "../ui/two-asks.mjs";
import { timeChoices } from "../ui/remind-ask.mjs";
import { toldText } from "../ui/reminder-moves.mjs";
import { MOST_TIMES, fallsOn, tidyRule } from "../ui/routine-rules.mjs";

const NOW = new Date(2026, 11, 23, 15); // a Wednesday
const plan = (ask, now = NOW) => planRoutine([], parseRoutineCommand(ask, now), { now });
const one = (ask, now) => plan(ask, now).routine;
const read = ask => { const got = parseRoutineCommand(ask, NOW); return got && (got.reason ?? `${whenWords(got)} | ${whatWords({ ...got, steps: got.steps ?? [] })}`); };
const days = (routine, count, now = NOW) => nextTimes(routine, now, count).map(at => `${at.getMonth() + 1}/${at.getDate()} ${at.getHours()}:${String(at.getMinutes()).padStart(2, "0")}`);

test("what repeats is read the way people say it", () => {
  for (const [ask, want] of Object.entries({
    "remind me to pay the rent on the 1st of every month": "on the 1st of every month at 9:00 am | pay the rent",
    "remind me on the 1st and 15th of every month to pay the bills": "on the 1st and 15th of every month at 9:00 am | pay the bills",
    "remind me on the last day of the month to send invoices": "on the last day of every month at 9:00 am | send invoices",
    "remind me on the first monday of every month to test the smoke alarm": "on the first Monday of every month at 9:00 am | test the smoke alarm",
    "remind me every other thursday to put out the recycling": "every other Thursday at 9:00 am | put out the recycling",
    "remind me every other week on mondays and thursdays at 6pm to do laundry": "every other week on Monday and Thursday at 6:00 pm | do laundry",
    "remind me every other tuesday night to take out the trash": "every other Tuesday at 9:00 pm | take out the trash",
    "remind me to take out the trash every week on tuesday night": "every Tuesday at 9:00 pm | take out the trash",
    "remind me every 3 days to water the orchid": "every 3 days at 9:00 am | water the orchid",
    "remind me every 3 days at 8 to water the orchid": "every 3 days at 8:00 am | water the orchid",
    "remind me every 2nd day to water the orchid": "every other day at 9:00 am | water the orchid",
    "remind me to change the air filter every 3 months": "every 3 months on the 23rd at 9:00 am | change the air filter",
    "remind me every year on march 3 to renew my passport": "every year on March 3 at 9:00 am | renew my passport",
    "remind me every 2 hours to drink water": "every 2 hours from 9:00 am to 9:00 pm | drink water",
    "remind me every hour from 9 to 5 to stand up": "every hour from 9:00 am to 5:00 pm | stand up",
    "remind me to stand up every hour during work hours on weekdays": "every weekday, every hour from 9:00 am to 5:00 pm | stand up",
    "remind me every 4 hours to take ibuprofen": "every 4 hours, day and night | take ibuprofen",
    "remind me to check the oven every 10 minutes": "every 10 minutes from 3:10 pm to 5:00 pm until Wednesday, December 23 | check the oven",
    "remind me every day except sunday at 8 to take my vitamins": "every day except Sunday at 8:00 am | take my vitamins",
    "remind me monday to friday at 8 to log in": "every weekday at 8:00 am | log in",
    "remind me mondays and wednesdays at 7 to go to class": "every Monday and Wednesday at 7:00 am | go to class",
    "remind me to run mondays and thursdays at 6": "every Monday and Thursday at 6:00 pm | run",
    "remind me every mon, wed and fri at 6am to go to the gym": "every Monday, Wednesday and Friday at 6:00 am | go to the gym",
    "add water the plants every monday at 6": "every Monday at 6:00 pm | water the plants",
    "every 2 hours tell me the news": "every 2 hours from 9:00 am to 9:00 pm | the news",
    "remind me every 2 minutes to check the eggs": "too_often",
    "remind me every month to pay the rent": "which_day", "remind me once a week to call mom": "which_day", "remind me twice a week to work out": "which_day", "remind me annually to renew the car registration": "which_day",
  })) assert.equal(read(ask), want, ask);
});

test("one time, a question and plain talk stay what they are", () => {
  for (const ask of ["remind me on tuesday to call mom", "remind me on the 15th to call the bank", "remind me about the monthly report tomorrow at 9", "remind me friday to send the monthly newsletter", "remind me tomorrow to buy a yearly pass", "remind me every now and then to drink water",
    "what's the first monday of the month", "i get paid every other friday", "my rent is due on the 1st of every month", "make a monthly budget", "make me a weekly meal plan", "twice a week i go running", "every other friday", "how often should i water a cactus every 2 weeks", "add milk to my shopping list every week", "add gym every monday at 6"]) assert.equal(parseRoutineCommand(ask, NOW), null, ask);
  const start = performance.now(); for (const ask of [`remind me every ${"1st and ".repeat(45)}x`, `remind me ${"every other ".repeat(30)}week`, `remind me every ${"day until ".repeat(35)}x`, `remind me monday ${"to friday ".repeat(35)}`]) parseRoutineCommand(ask, NOW);
  assert.ok(performance.now() - start < 500, "no slow patterns");
});

test("the days come right, over the ends of months and years", () => {
  assert.deepEqual(days(one("remind me every 31st to close the books"), 4), ["12/31 9:00", "1/31 9:00", "2/28 9:00", "3/31 9:00"]);
  assert.deepEqual(days(one("remind me on the 30th of every month to pay"), 3), ["12/30 9:00", "1/30 9:00", "2/28 9:00"]);
  assert.deepEqual(days(one("remind me every other friday at 5 to submit my hours"), 3), ["12/25 17:00", "1/8 17:00", "1/22 17:00"]);
  assert.deepEqual(days(one("remind me every other week on monday and thursday to work out"), 4), ["12/24 9:00", "1/4 9:00", "1/7 9:00", "1/18 9:00"]);
  assert.deepEqual(days(one("remind me on the last friday of the month to do my expenses"), 3), ["12/25 9:00", "1/29 9:00", "2/26 9:00"]);
  assert.deepEqual(days(one("remind me every 3 days to water the orchid"), 3), ["12/24 9:00", "12/27 9:00", "12/30 9:00"]);
  assert.deepEqual(days(one("remind me every year on february 29 to smile"), 2), ["2/28 9:00", "2/28 9:00"]);
  assert.deepEqual(days(one("remind me every other month on the 10th to give the dog his flea pill"), 3), ["1/10 9:00", "3/10 9:00", "5/10 9:00"]);
  assert.deepEqual(days(one("remind me every monday at 9 starting january 11 to submit my report"), 2), ["1/11 9:00", "1/18 9:00"]);
  assert.deepEqual(days(one("remind me every 20 minutes for the next 2 hours to look away"), 9), ["12/23 15:20", "12/23 15:40", "12/23 16:00", "12/23 16:20", "12/23 16:40", "12/23 17:00"], "for now, not for ever");
  // The clock change in spring: an every-other-day one keeps its rhythm.
  assert.deepEqual(days(one("remind me every other day at 7 to stretch", new Date(2027, 2, 12, 12)), 3, new Date(2027, 2, 12, 12)), ["3/13 7:00", "3/15 7:00", "3/17 7:00"]);
  assert.ok(!fallsOn({ days: [], every: { unit: "day", step: 1 }, from: "2026-12-24" }, new Date(2026, 11, 23)), "never before it begins");
});

test("she says it back, and asks for a day that is missing", () => {
  assert.match(plan("remind me on the 1st of the month to pay the rent").reply, /^On the 1st of every month at 9:00 am I will remind you: pay the rent\. The first time is on Friday, January 1 at 9:00 am\. If you meant only this once, say “just once”\./);
  assert.match(plan("remind me to drink water every 2 hours").reply, /The first time is today at 5:00 pm\. For other hours, say “from 8 to 6”\./);
  const asks = plan("remind me every month at 10 to pay my rent"), { open } = parseRoutineCommand("remind me every month at 10 to pay my rent", NOW);
  assert.equal(asks.reason, "which_day"); assert.equal(asks.reply, "On which day of the month should I remind you to pay your rent?");
  for (const [answer, want] of [["the 5th", "on the 5th of every month at 10:00 am"], ["The last day", "on the last day of every month at 10:00 am"], ["the first friday at 8", "on the first Friday of every month at 8:00 am"], ["1st and 15th please", "on the 1st and 15th of every month at 10:00 am"]]) assert.equal(whenWords(parseRoutineCommand(completeOpen(open, answer, NOW), NOW)), want, answer);
  assert.equal(completeOpen(open, "what's the weather?", NOW), null); assert.equal(completeOpen(open, "never mind", NOW), "drop");
  // Every button under her question is an answer she takes.
  for (const ask of ["remind me every month to pay the rent", "remind me weekly to call mom", "remind me twice a week to run", "remind me three times a week to run", "tell me the news every month"]) {
    const { open } = parseRoutineCommand(ask, NOW), choices = timeChoices(open, NOW); assert.ok(choices.length, ask);
    for (const { said } of choices) assert.equal(plan(completeOpen(open, said, NOW)).ok, true, `${ask}: ${said}`);
  }
});

test("the thing is missing, or something else is asked beside it", () => {
  const ask = "can you remind me every other tuesday please?", { question, open } = missingThing(ask, parseRoutineCommand(ask, NOW));
  assert.equal(question, "What should I remind you of every other Tuesday at 9:00 am?"); assert.equal(missingThing("remind me every month", parseRoutineCommand("remind me every month", NOW)).question, "What should I remind you of?");
  assert.equal(read(completeOpen(open, "to take the bins out", NOW)), "every other Tuesday at 9:00 am | take the bins out"); assert.equal(read(completeOpen(open, "Trash day", NOW)), "every other Tuesday at 9:00 am | Trash day");
  assert.equal(completeOpen(open, "never mind", NOW), "drop"); assert.equal(completeOpen(open, "remind me tomorrow at 5 to call Mia", NOW), null, "an order of its own");
  // Her question about the day is the last thing she says.
  assert.deepEqual(splitAsks("remind me every month to pay the rent and add milk to my shopping list", NOW), ["add milk to my shopping list", "remind me every month to pay the rent"]);
  assert.deepEqual(splitAsks("remind me every day at 8 to take my pills and tell me a joke", NOW), ["remind me every day at 8 to take my pills", "tell me a joke"]);
  for (const one of ["remind me every friday to clean and call mom", "every weekday at 7:30 tell me the weather and the news"]) assert.equal(splitAsks(one, NOW), null, one);
});

test("a short sentence afterwards changes it", () => {
  const talk = (ask, ...lines) => { let routine = one(ask), all = [routine]; for (const line of lines) { const change = afterRoutine(line, routine, NOW); assert.equal(change?.action, "change", line); ({ routine, routines: all } = changeRoutine(all, routine, change, NOW)); assert.equal(all.length, 1); } return whenWords(routine); };
  assert.equal(talk("remind me every month on the 5th to pay the rent", "make it the 1st"), "on the 1st of every month at 9:00 am");
  assert.equal(talk("remind me every monday and thursday at 6 to work out", "make it every other week"), "every other week on Monday and Thursday at 6:00 pm");
  assert.equal(talk("remind me every monday and thursday at 6 to work out", "make it every other week", "make it every week", "make it at 7"), "every Monday and Thursday at 7:00 pm");
  assert.equal(talk("remind me every 2 hours to drink water", "from 8 to 6", "not on weekends", "every 3 hours"), "every weekday at 8:00 am, 11:00 am, 2:00 pm and 5:00 pm");
  assert.equal(talk("remind me every 2 hours to drink water", "from 8 to 6", "stop reminding me on weekends", "every 3 hours"), "every weekday at 8:00 am, 11:00 am, 2:00 pm and 5:00 pm");
  assert.equal(talk("remind me every day at 8 to take my pills", "twice a day"), "every day at 8:00 am and 8:00 pm");
  assert.equal(talk("remind me on the first monday of every month to test the alarm", "every 3 months", "only the last friday"), "every 3 months on the last Friday at 9:00 am");
  const weekly = one("remind me every friday at 5 to send the report");
  for (const line of ["thanks", "make it shorter", "what's the weather", "tell me more", "add milk to my list", "every monday remind me to call mom"]) assert.equal(afterRoutine(line, weekly, NOW), null, line);
  assert.equal(afterRoutine("just once", weekly, NOW).action, "once"); assert.equal(afterRoutine("undo", weekly, NOW).action, "drop"); assert.equal(afterRoutine("undo", weekly, NOW, { was: {} }).action, "back");
  // Right after it rang, "make it 6" and "never mind" are about this one time.
  for (const line of ["make it 6", "never mind", "thanks", "ok", "undo"]) assert.equal(afterRoutine(line, weekly, NOW, { told: true }), null, line);
  assert.equal(afterRoutine("stop that", weekly, NOW, { told: true }).action, "drop"); assert.deepEqual(afterRoutine("from now on at 6", weekly, NOW, { told: true }).times, [18 * 60]);
});

test("a single reminder becomes one that repeats, from its own day", () => {
  const reminder = { id: "r1", text: "pay the rent", due: new Date(2027, 0, 5, 17).toISOString() }, again = words => { const made = repeatThat(words, reminder); return made && [whenWords(made), made.from, made.instead]; };
  assert.deepEqual(again("make that every month"), ["on the 5th of every month at 5:00 pm", "2027-01-05", "r1"]);
  assert.deepEqual(again("repeat that every other week"), ["every other Tuesday at 5:00 pm", "2027-01-05", "r1"]);
  assert.equal(again("every time I pay it is late"), null);
});

test("kept on the device, and what older versions kept is still read", () => {
  const routines = ["remind me on the last friday of every month to do my expenses", "remind me every 30 minutes from 9 to 5 to stretch", "remind me every year on june 5 about our anniversary", "remind me every day at 8 to take my pills"].map(ask => one(ask));
  assert.deepEqual(decodeRoutines(encodeRoutines(routines), NOW), { routines, problem: null });
  assert.equal(routines[3].every, undefined, "a plain one is kept the way 0.1.0 reads it");
  const old = JSON.parse(encodeRoutines([routines[3]])).routines[0], bad = change => decodeRoutines(JSON.stringify({ v: 1, routines: [{ ...old, ...change }] }), NOW).routines.length;
  assert.equal(bad({}), 1); for (const change of [{ every: { unit: "month", step: 1, on: [40] }, from: "2026-12-23" }, { every: { unit: "day", step: 2 } }, { every: { unit: "hour", step: 2 }, from: "2026-12-23" }, { times: Array.from({ length: MOST_TIMES + 1 }, (_, i) => i) }]) assert.equal(bad(change), 0, JSON.stringify(change));
  assert.equal(tidyRule({ unit: "week", step: 0, days: [1] }), null);
});

test("one that comes every hour is told in few words, and fills no more notices than it needs", () => {
  const water = one("remind me every hour to drink water"), rent = one("remind me on the 1st of every month to pay the rent"), at = new Date(2026, 11, 23, 16), due = dueRoutines([water], at).due[0];
  assert.equal(openingWords(due, at), "You asked me to remind you: drink water."); assert.equal(toldText(openingWords(due, at)), "drink water");
  const first = new Date(2027, 0, 1, 9); assert.equal(toldText(openingWords(dueRoutines([rent], first).due[0], first)), "pay the rent");
  assert.equal(routineNotices([water], NOW).length, 13); assert.ok(routineNotices([one("remind me every year on june 5 to call Mia")], NOW).length === 1, "none of them a year away");
});
