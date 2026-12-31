// REMIND-DONE-1: what is due on a day, what was missed, and a reminder crossed off before it rings.
import assert from "node:assert/strict";
import test from "node:test";
import { dueReply, dueRows, followLists, followWords, missReply, missedReply, nearItem, parseDoneAsk, parseDueAsk, remindersReply, whenOfThing } from "../ui/reminder-day.mjs";
import { planMove } from "../ui/reminder-moves.mjs";
import { isPast } from "../ui/list-words.mjs";
import { createLists, TODO } from "../ui/lists.mjs";

// A Thursday, half past eight in the morning.
const now = new Date(2026, 11, 24, 8, 30), at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute);
const reminder = (id, text, due, set = at(23, 9)) => ({ id, text, due: due.toISOString(), set: set.toISOString() });
const rent = reminder("a", "pay the rent", at(24, 17)), mom = reminder("b", "call mom", at(25, 9)), bank = reminder("c", "call the bank", at(28, 10)), pasta = reminder("d", "your pasta timer", at(24, 8, 40));
const open = [pasta, rent, mom, bank], pills = { text: "take my pills" };

test("what is due on a day is asked in many ways", () => {
  const asks = { "what's due today": 24, "What is due tomorrow?": 25, "anything due today": 24, "is anything due tomorrow": 25, "do i have anything due on friday": 25, "what do i have due today": 24, "what's still due today": 24, "what's due": 24, "tell me what's due tomorrow": 25, "hey athena, what's due today please": 24, "what do i have to do tomorrow": 25, "what do i need to get done tomorrow": 25, "what's left to do today": 24, "what's my plan for tomorrow": 25, "what are my plans for friday": 25 };
  for (const [said, day] of Object.entries(asks)) { const ask = parseDueAsk(said, now); assert.equal(ask?.do, "due", said); assert.equal(ask.span.from.getDate(), day, said); }
  for (const said of ["what are my reminders for tomorrow", "what reminders do i have tomorrow", "any reminders tomorrow", "do i have any reminders tomorrow", "show me my reminders for tomorrow", "how many reminders do i have tomorrow"]) assert.deepEqual([parseDueAsk(said, now)?.do, parseDueAsk(said, now)?.span.from.getDate()], ["reminders", 25], said);
  for (const said of ["what's overdue", "is anything overdue", "did i miss any reminders", "have i missed a reminder", "any missed reminders", "what reminders did i miss", "what reminders are overdue"]) assert.deepEqual(parseDueAsk(said, now), { do: "missed" }, said);
  // Talk, the world, and what other parts of the app answer.
  for (const said of ["what's due diligence", "is the rent due today", "when is my rent due", "what's due process", "due", "the report is due tomorrow", "my essay is due friday", "what do i have to do today", "what do i have to do to renew a passport", "what are my reminders", "how many reminders do i have", "what's my plan for losing weight", "what's left to do", "did i miss anything", "did i miss the game", "is my library book overdue", "what's tomorrow", "what's left to do on the project"]) assert.equal(parseDueAsk(said, now), null, said);
});

test("a day is answered with what rings, what repeats and what is on the calendar", () => {
  const day = parseDueAsk("what's due tomorrow", now).span, week = parseDueAsk("what's due this week", now).span, repeats = [{ ...pills, when: "every day at 9:00 pm", times: [24, 25, 26, 27, 28].map(d => at(d, 21)) }];
  const events = [{ title: "Dentist", start: at(25, 15), end: at(25, 16), allDay: false }];
  assert.equal(dueReply({ rows: dueRows(open, repeats, day, now), events, todo: ["Call mom", "Water the plants"], span: day, now }), "You have 3 things tomorrow:\n- 9 am: call mom\n- 3 pm to 4 pm: Dentist (calendar)\n- 9 pm: take my pills\n\nAlso on your to-do list: Water the plants.");
  // Named once over several days, and a timer is no errand.
  assert.deepEqual(dueRows(open, repeats, week, now).map(r => r.text), ["pay the rent", "take my pills (every day at 9:00 pm)", "call mom"]);
  const none = parseDueAsk("what's due tuesday", now).span;
  assert.match(dueReply({ rows: [], events: [], span: none, now }), /^Nothing is due on Tuesday: no reminder and nothing on your calendar\.$/);
  assert.doesNotMatch(dueReply({ rows: [], span: none, now }), /calendar/);
  assert.equal(remindersReply(dueRows(open, [], day, now), day, now), "You have one reminder tomorrow:\n- tomorrow at 9:00 am: call mom");
  assert.equal(remindersReply([], none, now), "You have no reminders on Tuesday.");
});

test("missed reminders are those she told, and nothing is made up", () => {
  assert.equal(missedReply([{ text: "old", at: at(20, 9) }], now), "Nothing is overdue, and no reminder came due in the last 24 hours.");
  assert.equal(missedReply([{ text: "pay the rent", at: at(23, 17), late: true }], now), "Nothing is still waiting. In the last 24 hours I told you:\n- yesterday at 5:00 pm: pay the rent (it came due while Athena was closed)");
});

test("a reminder is crossed off by its name", () => {
  for (const said of ["mark pay the rent as done", "check off pay the rent", "check pay the rent off", "tick off the rent", "mark my rent reminder as done", "cross off the reminder to pay the rent", "mark the rent done", "i paid the rent", "I've already paid the rent", "we just paid the rent.", "paid the rent", "done with paying the rent"]) {
    const ask = parseDoneAsk(said, { now, open }), plan = ask?.action && planMove(open, ask, now); assert.equal(plan?.reply, "Done: pay the rent. I will not remind you today at 5:00 pm.", said);
    assert.deepEqual(plan.reminders, [pasta, mom, bank]); assert.deepEqual(plan.about, { kind: "dropped", rows: [rent] });
  }
  // Two fit: she asks, and the choice is done, not cancelled.
  const which = planMove(open, parseDoneAsk("check off call", { now, open }), now); assert.match(which.reply, /^Which one: “call mom”/);
  assert.equal(planMove(open, { ...which.about.command, among: [mom.id], choice: "all" }, now).reply, "Done: call mom. I will not remind you tomorrow at 9:00 am.");
  // "It" is the one she just spoke of, and one that just rang is over.
  assert.match(planMove(open, parseDoneAsk("i already did it", { now, open, lately: { kind: "set", ids: ["b"] } }), now, { kind: "set", ids: ["b"] }).reply, /^Done: call mom/);
  assert.deepEqual(parseDoneAsk("done", { now, open, lately: { kind: "told", told: [{ text: "stretch" }] } }), { over: ["stretch"] });
  // One that repeats stays for next time.
  assert.deepEqual(parseDoneAsk("mark take my pills as done", { now, open, repeats: [pills] }), { repeats: pills });
  assert.deepEqual(parseDoneAsk("check off milk", { now, open }), { miss: "milk" });
});

test("a talk takes no reminder away", () => {
  for (const said of ["i need to pay the rent", "i have to pay the rent", "i want to call mom", "did i pay the rent", "i paid the rent yesterday and it was too much", "i called mom and she is fine", "pay the rent", "i call mom", "i called the bank", "i never paid the rent", "i paid", "done", "i did it", "it's done", "mark it as done", "check it off", "check off the second one", "mark step 3 as done", "mark all as done", "the movie is finished", "check the weather"]) assert.equal(parseDoneAsk(said, { now, open }), null, said);
  assert.deepEqual(["called", "paid", "took", "need", "feed", "call"].map(isPast), [true, true, true, false, false, false]);
});

test("a thing crossed off a list takes its reminder along, and brings it back", () => {
  let clock = +now, held = [rent, mom], change = null, book;
  const items = () => book ? book.names().flatMap(each => book.things(each.id)) : [], follow = followLists({ items, reminders: () => held, keep(next, what) { held = next; change = what; }, now: () => new Date(clock) });
  const box = new Map(); book = createLists({ storage: () => ({ getItem: key => box.get(key) ?? null, setItem: (key, value) => box.set(key, value), removeItem: key => box.delete(key) }), now: () => clock++, changed: () => follow() });
  book.add(TODO, ["Pay the rent", "Water the plants"]); assert.equal(held.length, 2);
  book.done([book.things(TODO)[0].id]); assert.deepEqual(held, [mom]); assert.equal(followWords(change, now), " Its reminder, today at 5:00 pm, is off too.");
  book.undo(); assert.deepEqual(held, [rent, mom]); assert.equal(followWords(change, now), " Its reminder, today at 5:00 pm, is back too.");
  // One set after that is another time, and stays whatever else changes.
  book.done([book.things(TODO)[0].id]); held = [reminder("e", "pay the rent", at(28, 9), new Date(clock + 5000)), ...held]; book.done([book.things(TODO)[1].id]); assert.equal(held.length, 2);
  // Too late for it to ring again.
  clock = +at(24, 18); book.done([book.things(TODO)[0].id], false); assert.equal(held.some(r => r.id === "a"), false);
});

test("nothing found is said, not claimed", () => {
  const items = [{ text: "Oat milk", done: 0 }, { text: "Eggs", done: 5 }];
  assert.equal(missReply("tent", items), "“Tent” is not on any of your lists, and no reminder says it. I crossed nothing off."); assert.equal(missReply("eggs", items), "“Eggs” is crossed off already.");
  assert.equal(nearItem("milk", items), items[0]); assert.equal(nearItem("tent", items), undefined);
});

test("when one thing is, asked without the word reminder", () => {
  const trash = { text: "take out the trash" }, held = { open, repeats: [pills, trash] }, ask = said => whenOfThing(said, held);
  for (const [said, want] of [["when do I pay the rent", "pay the rent"], ["what time am I calling the bank?", "call the bank"], ["when should I take my pills", "take my pills"], ["when is trash day", "take out the trash"], ["when is garbage day?", "take out the trash"], ["when do I take the trash out", "take out the trash"]]) assert.equal(ask(said), `when is my ${want} reminder`, said);
  for (const said of ["when is recycling day", "when do I start school", "when is Christmas", "when is mom's birthday", "when do I eat", "what time is it", "when does the bank open", "when did I call mom", "how do I pay the rent"]) assert.equal(ask(said), "", said);
  assert.equal(whenOfThing("when do I pay the rent"), "");
});
