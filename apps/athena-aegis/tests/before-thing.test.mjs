// REMIND-BEFORE-1: "remind me an hour before my flight tomorrow at 7am" rang at seven, with the plane leaving.
import { test } from "node:test";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import assert from "node:assert/strict";
import { beforeThing, beforesApart, everyBefore } from "../ui/before-thing.mjs";
import { remindersAlong } from "../ui/before-due.mjs";
import { makeEvent } from "../ui/calendar-source.mjs";
import { reminderQuestion } from "../ui/remind-ask.mjs";
import { reminderSteps } from "../ui/reminder-steps.mjs";
import { parseRoutineCommand } from "../ui/routines.mjs";
import { completeOpen } from "../ui/timer-ask.mjs";
import { splitAsks } from "../ui/two-asks.mjs";

const now = new Date(2026, 11, 27, 14, 30); // a Sunday
const event = (title, d, h) => makeEvent({ title, when: h === null ? { start: new Date(2026, 11, d), end: new Date(2026, 11, d + 1), allDay: true } : { start: new Date(2026, 11, d, h), end: new Date(2026, 11, d, h + 1) } }, title);
const events = [event("Dentist", 29, 15), event("Team meeting", 28, 10), event("Mia's birthday", 30, null)];
const at = d => `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
const says = (said, held = [], just = null) => { const hit = beforeThing(said, held, now, just); return !hit ? null : hit.reply ?? (hit.open ? `? ${reminderQuestion(hit.open)}` : hit.due ? `${at(hit.due)} ${hit.text}` : hit.reason); };

test("the time is the thing's, and the reminder comes before it", () => {
  for (const [said, want] of [
    ["remind me an hour before my flight tomorrow at 7am", "12/28 6:00 flight (Monday, December 28 at 7:00 AM)"],
    ["Hey Athena, can you remind me 15 minutes before my 3pm call please?", "12/27 14:45 call (Sunday, December 27 at 3:00 PM)"],
    ["remind me 15 minutes before my 3 o'clock call", "12/27 14:45 call (Sunday, December 27 at 3:00 PM)"],
    ["remind me half an hour before the movie at 8 tonight", "12/27 19:30 movie (Sunday, December 27 at 8:00 PM)"],
    ["remind me an hour before the game starts at 7", "12/27 18:00 the game starts (Sunday, December 27 at 7:00 PM)"],
    ["remind me the night before the exam on friday", "12/31 19:00 exam (Friday, January 1)"],
    ["remind me the day before my dentist appointment on january 5", "1/4 9:00 dentist appointment (Tuesday, January 5)"],
    ["remind me a day before my rent is due on the 1st", "12/31 9:00 my rent is due (Friday, January 1)"],
    ["remind me 30 minutes before kickoff at half past 7", "12/27 19:00 kickoff (Sunday, December 27 at 7:30 PM)"],
    ["remind me about the meeting tomorrow at 3 an hour before", "12/28 14:00 meeting (Monday, December 28 at 3:00 PM)"],
    ["set a reminder for 30 minutes before my 2pm meeting tomorrow", "12/28 13:30 meeting (Monday, December 28 at 2:00 PM)"],
    ["give me a heads up 10 minutes before my 4pm call", "12/27 15:50 call (Sunday, December 27 at 4:00 PM)"],
    ["remind me before my 4pm appointment", "12/27 15:00 appointment (Sunday, December 27 at 4:00 PM)"],
    ["remind me before my 3pm appointment", "12/27 14:45 appointment (Sunday, December 27 at 3:00 PM)"],
    ["remind me an hour before my meeting at 9", "12/28 8:00 meeting (Monday, December 28 at 9:00 AM)"],
    ["wake me up an hour before my flight tomorrow at 9am", "12/28 8:00 wake up (flight, Monday, December 28 at 9:00 AM)"],
    ["set an alarm an hour before my 9am meeting tomorrow", "12/28 8:00 your alarm"],
    ["remind me 10 minutes before I leave at 5", "12/27 16:50 leave (Sunday, December 27 at 5:00 PM)"],
  ]) assert.equal(says(said), want, said);
});
test("what is to be done before it is kept apart from the thing", () => {
  for (const [said, want] of [
    ["remind me an hour before my flight at 7am tomorrow to pack", "12/28 6:00 pack (flight, Monday, December 28 at 7:00 AM)"],
    ["remind me to pack an hour before my flight tomorrow at 7am", "12/28 6:00 pack (flight, Monday, December 28 at 7:00 AM)"],
    ["remind me an hour before my flight to Paris tomorrow at 7am", "12/28 6:00 flight to Paris (Monday, December 28 at 7:00 AM)"],
    ["remind me an hour before my flight to Paris tomorrow at 7am to pack", "12/28 6:00 pack (flight to Paris, Monday, December 28 at 7:00 AM)"],
    ["remind me 2 days before christmas to buy wine", "12/23 9:00 buy wine"],
    ["remind me 3 days before january 10 to send the form", "1/7 9:00 send the form"],
    ["remind me to call mom 10 minutes before 6", "12/27 17:50 call mom"],
    ["remind me to take 2 pills 30 minutes before breakfast", "12/28 7:30 take 2 pills"],
    ["remind me an hour before bed to take my pills", "12/27 21:00 take my pills"],
    ["remind me 10 minutes before 5", "no_text"],
  ]) assert.equal(says(said), want, said);
});
test("the thing first, and then how long before it", () => {
  assert.equal(says("my meeting is at 4, remind me 15 minutes before"), "12/27 15:45 meeting (Sunday, December 27 at 4:00 PM)");
  assert.equal(says("I have a meeting tomorrow at 3 and remind me 15 minutes before it starts"), "12/28 14:45 meeting (Monday, December 28 at 3:00 PM)");
  assert.equal(says("my flight is at 7am tomorrow. Remind me the night before to pack"), "12/27 19:00 pack (flight, Monday, December 28 at 7:00 AM)");
  assert.equal(says("I have a flight tomorrow, remind me 2 hours before"), "? What time is the flight tomorrow?");
  assert.equal(beforeThing("add milk to my list at 5, remind me an hour before", [], now, null, { taken: () => true }), null);
  assert.equal(says("she wants to know at 5, can you remind me"), null);
});
test("the calendar knows the time, but an hour that was said goes first", () => {
  assert.equal(says("remind me an hour before my meeting tomorrow", events), "12/28 9:00 Team meeting (Monday, December 28 at 10:00 AM)");
  assert.equal(says("remind me 30 minutes before the meeting tomorrow at 3", events), "12/28 14:30 meeting (Monday, December 28 at 3:00 PM)", "not the one at ten");
  assert.equal(says("remind me 30 minutes before my 10am meeting tomorrow", events), "12/28 9:30 Team meeting (Monday, December 28 at 10:00 AM)");
  assert.equal(says("remind me an hour before the dentist to brush my teeth", events), "12/29 14:00 brush my teeth (Dentist, Tuesday, December 29 at 3:00 PM)");
  assert.equal(says("remind me the day before Mia's birthday to buy a gift", events), "12/29 9:00 buy a gift (Mia's birthday, Wednesday, December 30)");
  assert.equal(says("remind me an hour before Mia's birthday", events), "? What time is Mia's birthday on December 30?");
  assert.match(says("remind me a week before Mia's birthday", events), /^Mia's birthday is Wednesday, December 30, so that time has gone by already/);
  // The dentist is moved: what is to be done before it goes along.
  const row = { id: "a", text: "brush my teeth (Dentist, Tuesday, December 29 at 3:00 PM)", due: new Date(2026, 11, 29, 14).toISOString() }, moved = remindersAlong([row], events[0], { ...events[0], start: new Date(2026, 11, 30, 9) }, now).reminders[0];
  assert.equal(`${at(new Date(moved.due))} ${moved.text}`, "12/30 8:00 brush my teeth (Dentist, Wednesday, December 30 at 9:00 AM)");
  assert.deepEqual(remindersAlong([row], events[0], null, now).reminders, []);
});
test("only the hour is missing: she asks for it, and the answer sets it", () => {
  for (const [said, question, answer, want] of [
    ["remind me an hour before my meeting tomorrow", "What time is your meeting tomorrow?", "at 3", "12/28 14:00 meeting (Monday, December 28 at 3:00 PM)"],
    ["remind me an hour before my meeting tomorrow", "What time is your meeting tomorrow?", "It's at half past 3.", "12/28 14:30 meeting (Monday, December 28 at 3:30 PM)"],
    ["remind me to pack 2 hours before my flight", "What time is your flight?", "tomorrow at 7am", "12/28 5:00 pack (flight, Monday, December 28 at 7:00 AM)"],
    ["remind me the day before my dentist appointment", "What day is your dentist appointment?", "january 5", "1/4 9:00 dentist appointment (Tuesday, January 5)"],
    ["remind me a week before mia's birthday", "What day is mia's birthday?", "the 20th of january", "1/13 9:00 mia's birthday (Wednesday, January 20)"],
    ["remind me to call mom the day before her birthday", "What day is her birthday?", "january 20", "1/19 9:00 call mom (her birthday, Wednesday, January 20)"],
    ["remind me 15 minutes before work", "What time does work start?", "9", "12/28 8:45 work (Monday, December 28 at 9:00 AM)"],
    ["wake me up an hour before my flight tomorrow", "What time is your flight tomorrow?", "9:30 am", "12/28 8:30 wake up (flight, Monday, December 28 at 9:30 AM)"],
  ]) { const { open } = beforeThing(said, [], now); assert.equal(reminderQuestion(open), question); const order = completeOpen(open, answer, now); assert.equal(says(order), want, order); assert.deepEqual(reminderSteps({ kind: "open", open }, [], now), [], "no buttons that would guess"); }
  const { open } = beforeThing("remind me an hour before my flight", [], now);
  assert.equal(says(completeOpen(open, "tomorrow", now)), "? What time is your flight tomorrow?", "the day first, then the hour");
  assert.equal(completeOpen(open, "never mind", now), "drop"); assert.equal(completeOpen(open, "what's the weather?", now), null); assert.equal(completeOpen(open, "tell me a joke", now), null);
});
test("what it leaves to the others", () => {
  for (const said of ["remind me an hour before", "remind me 2 hours before to pack", "remind me an hour before it starts", "remind me before bed to lock the door", "remind me before lunch to call mom", "remind me an hour before sunset", "remind me before I leave", "remind me 10 minutes before the timer ends", "remind me at 5 to pack before the flight", "remind me to call the bank before noon", "remind me to cook for an hour before dinner", "remind me tomorrow to call the bank before noon", "remind me before christmas to buy wine", "what should I do an hour before a flight", "tell me about life before the war", "tell me about the week before the crash", "tell me the day before the battle", "tell me 3 days before the battle", "remind me every day 10 minutes before 5 to stretch", "remind me to buy a gift before the party on friday"]) assert.equal(says(said), null, said);
});
test("again and again, and two at once", () => {
  const every = said => { const made = parseRoutineCommand(said, now); return `${made.times.map(t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`)} ${made.text}`; };
  assert.equal(every("remind me every monday an hour before my 6pm class"), "17:00 my class");
  assert.equal(every("remind me every day 10 minutes before 5 to stretch"), "16:50 stretch");
  assert.equal(every("remind me to take 2 pills 30 minutes before breakfast every day"), "7:30 take 2 pills");
  assert.equal(every("remind me to leave 20 minutes before work every weekday"), "7:40 leave");
  assert.equal(everyBefore("remind me every monday an hour before my class", now), "remind me every monday an hour before my class");
  const two = ["remind me a day before my flight on friday at 7am", "remind me an hour before my flight on friday at 7am"];
  assert.deepEqual(beforesApart("remind me a day before and an hour before my flight on friday at 7am", now), two);
  assert.deepEqual(splitAsks("remind me a day and an hour before my flight on friday at 7am", now), two);
  assert.equal(beforesApart("remind me an hour and 10 minutes before my flight tomorrow at 7am", now), null); assert.equal(says("remind me an hour and 10 minutes before my flight tomorrow at 7am"), "12/28 5:50 flight (Monday, December 28 at 7:00 AM)");
  assert.deepEqual(splitAsks("add milk to my list and remind me an hour before my flight tomorrow at 7am", now), ["add milk to my list", "remind me an hour before my flight tomorrow at 7am"]);
  // The calendar stayed empty here, and the reminder said "add dentist".
  assert.deepEqual(splitAsks("add dentist tomorrow at 3 and remind me an hour before", now), ["add dentist tomorrow at 3", "remind me an hour before Dentist on December 28 at 3:00 pm"]);
  assert.deepEqual(splitAsks("put lunch with Ana on friday at 12 on my calendar and remind me 30 minutes before to bring the book", now), ["put lunch with Ana on friday at 12 on my calendar", "remind me to bring the book 30 minutes before Lunch with Ana on January 1 at 12:00 pm"]);
  assert.equal(splitAsks("I have a meeting tomorrow at 3 and remind me 15 minutes before", now), null);
});
test("each of these files can be the first one that is loaded", async () => {
  // The routines read the calendar's words and the calendar reads theirs, so one of them is always half loaded.
  const run = promisify(execFile);
  await Promise.all(["calendar-repeats", "calendar-source", "calendar-change", "routines", "routine-rules", "remind-ask", "timer-ask", "two-asks", "before-thing"].map(name => run(process.execPath, ["--input-type=module", "-e", `await import(${JSON.stringify(new URL(`../ui/${name}.mjs`, import.meta.url).href)})`])));
});
