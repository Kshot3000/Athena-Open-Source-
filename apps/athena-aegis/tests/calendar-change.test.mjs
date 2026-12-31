// CAL-TALK-3: changing what is on the calendar by plain sentences, which one is meant, and a reminder before something by its name.
import test from "node:test";
import assert from "node:assert/strict";
import { amountIn, changeSteps, changedTime, completeChange, parseChangeAsk, pickedOf, toClear } from "../ui/calendar-change.mjs";
import { madeWith, parseEntryAsk } from "../ui/calendar-add.mjs";
import { eventWords, lookReply, makeEvent, movedTo } from "../ui/calendar-source.mjs";
import { about, aboutReply, hourReply, parseCalendarAsk } from "../ui/calendar-talk.mjs";
import { spread } from "../ui/calendar-repeats.mjs";
import { beforeThing } from "../ui/before-thing.mjs";

const now = new Date(2026, 11, 23, 11, 30); // a Wednesday
const own = ["dentist friday at 2", "lunch with Mara tomorrow at noon", "team meeting today at 3pm", "dinner with Sam saturday at 7", "soccer practice every tuesday at 5", "call with Sam monday at 9", "budget meeting monday at 2", "flight friday, january 8 at 7am"].map((said, i) => makeEvent(parseEntryAsk(`add ${said}`, now), `e${i}`));
const events = own.flatMap(e => spread(e, new Date(2026, 10, 20), new Date(2027, 5, 1))).sort((a, b) => a.start - b.start), just = own[0];
/** What a sentence does, in words. */
function does(said, it = just) {
  const r = parseChangeAsk(said, now, events, it); if (!r) return null;
  if (r.do === "clear") return `clear ${r.span.label}: ${toClear(events, r, now).mine.map(e => e.title).join(", ")}`;
  const found = r.event ? [r.event] : about(events, r.what, now, r.day, r.span), e = found[0], many = new Set(found.map(f => f.id)).size; if (!e) return `${r.do} nothing`;
  const time = r.do === "move" ? r.when ? movedTo(e, r.when) : changedTime(e, r) : e;
  return `${r.do} ${eventWords({ ...e, ...time, title: r.title ?? e.title, place: r.place ?? e.place, every: null }, now)}${many > 1 ? `, one of ${many}` : ""}`;
}
const all = rows => { for (const [said, want] of Object.entries(rows)) assert.equal(does(said), want, said); };

test("the calendar these are asked about", () => assert.deepEqual(own.map(e => e.title), ["Dentist", "Lunch with Mara", "Team meeting", "Dinner with Sam", "Soccer practice", "Call with Sam", "Budget meeting", "Flight"]));
test("later, earlier, another day", () => all({
  "push the dentist back an hour": "move Dentist, on Friday from 3 pm to 4 pm", "move the dentist up 30 minutes": "move Dentist, on Friday from 1:30 pm to 2:30 pm", "bring the dentist forward by an hour": "move Dentist, on Friday from 1 pm to 2 pm", "make dinner an hour earlier": "move Dinner with Sam, on Saturday from 6 pm to 7 pm",
  "delay lunch by half an hour": "move Lunch with Mara, tomorrow from 12:30 pm to 1:30 pm", "postpone the dentist a week": "move Dentist, on Friday, January 1, 2027 from 2 pm to 3 pm", "move the dentist to next week": "move Dentist, on Friday, January 1, 2027 from 2 pm to 3 pm",
  "move the dentist to monday at 9": "move Dentist, on Monday from 9 am to 10 am", "postpone the dentist to january 5": "move Dentist, on Tuesday, January 5, 2027 from 2 pm to 3 pm", "change lunch with Mara to 1": "move Lunch with Mara, tomorrow from 1 pm to 2 pm", "move call with Sam to 5": "move Call with Sam, on Monday from 5 pm to 6 pm",
  "push my meeting to 4": "move Team meeting, today from 4 pm to 5 pm, one of 2", "can you move the dentist to 4?": "move Dentist, on Friday from 4 pm to 5 pm", "move it to monday": "move Dentist, on Monday from 2 pm to 3 pm", "reschedule the dentist": "ask Dentist, on Friday from 2 pm to 3 pm",
}));
test("told that it has moved", () => all({
  "the dentist got moved to 4": "move Dentist, on Friday from 4 pm to 5 pm", "the dentist has been moved to monday": "move Dentist, on Monday from 2 pm to 3 pm", "the team meeting is now at 4": "move Team meeting, today from 4 pm to 5 pm", "the dentist is friday at 3": "move Dentist, on Friday from 3 pm to 4 pm", "the team meeting is at 4": "move Team meeting, today from 4 pm to 5 pm",
  "dinner is at 6": null, "the dentist is at 4": null, "the dentist is monday at 3": null, "lunch is ready": null,
}));
test("how long it takes, its name and its place", () => all({
  "make it an hour longer": "move Dentist, on Friday from 2 pm to 4 pm", "make it 30 minutes": "move Dentist, on Friday from 2 pm to 2:30 pm", "make it 30 minutes later": "move Dentist, on Friday from 2:30 pm to 3:30 pm", "it takes 2 hours": "move Dentist, on Friday from 2 pm to 4 pm", "it goes until 5": "move Dentist, on Friday from 2 pm to 5 pm", "the dentist ends at 4": "move Dentist, on Friday from 2 pm to 4 pm", "shorten lunch by 15 minutes": "move Lunch with Mara, tomorrow from 12 pm to 12:45 pm",
  "rename it to Dr. Lee": "name Dr. Lee, on Friday from 2 pm to 3 pm", "rename the dentist to checkup": "name Checkup, on Friday from 2 pm to 3 pm", "it's at Rosa's": "name Dentist, on Friday from 2 pm to 3 pm, at Rosa's", "the address is 12 Main Street": "name Dentist, on Friday from 2 pm to 3 pm, at 12 Main Street", "what time was that again": "again Dentist, on Friday from 2 pm to 3 pm",
  "call it a day": null,
}));
test("taken off by name, or told that it is off", () => {
  all({ "cancel the meeting": "drop Team meeting, today from 3 pm to 4 pm, one of 2", "cancel my meeting today": "drop Team meeting, today from 3 pm to 4 pm", "cancel tomorrow's lunch": "drop Lunch with Mara, tomorrow from 12 pm to 1 pm", "delete the dentist": "drop Dentist, on Friday from 2 pm to 3 pm", "the dentist was cancelled": "drop Dentist, on Friday from 2 pm to 3 pm", "lunch with Mara is off": "drop Lunch with Mara, tomorrow from 12 pm to 1 pm",
    "I'm not going to the dentist anymore": "drop Dentist, on Friday from 2 pm to 3 pm", "they cancelled the dentist": "drop Dentist, on Friday from 2 pm to 3 pm", "skip soccer practice on tuesday": "drop Soccer practice, on Tuesday from 5 pm to 6 pm", "clear my friday": "clear on Friday: Dentist", "cancel everything tomorrow": "clear tomorrow: Lunch with Mara", "cancel all my meetings on monday": "clear on Monday: Budget meeting" });
  assert.equal(parseChangeAsk("cancel the meeting", now, [], null).do, "drop", "she says that there is none"); assert.ok(madeWith("Dentist") && madeWith("Flight to Denver") && !madeWith("Lunch with Mara"));
  assert.ok(parseChangeAsk("cancel the dentist", now, events).with); assert.ok(!parseChangeAsk("the dentist was cancelled", now, events).with, "then nobody is left to tell");
});
test("what is about something else is left alone", () => {
  for (const said of ["cancel my subscription", "cancel my netflix", "cancel the timer", "cancel my reminder", "delete the file", "move the file to friday", "push the button", "push the code to main", "move my car to the garage", "change the music to jazz", "change the subject", "clear the chat", "clear my mind", "clear my head tomorrow", "clear my browser history", "skip lunch", "the music is off", "the light is off", "the game is on at 7",
    "delete everything", "cancel everything", "should I cancel the dentist", "how do I cancel a meeting", "change dinner to steak", "rename the file to budget", "it's in the kitchen", "move to Denver", "take the dog for a walk", "the flight simulator is off the charts", "make it rain", "make it shorter", "make it 200 words", "is lunch with Mara off", "what's on friday", "add dentist friday at 2"]) assert.equal(does(said), null, said);
  for (const said of ["make it 30 minutes", "rename it to Dr. Lee", "it takes 2 hours", "it's at Rosa's", "what time was that again", "move it to monday"]) assert.equal(does(said, null), null, `${said}, about nothing`);
});
test("her questions: which one, when, and whether to take them off", () => {
  const calls = [own[5], own[2], own[6], own[1]], pick = said => pickedOf(calls, said, now)?.title ?? null;
  assert.equal(pick("the first one"), "Call with Sam"); assert.equal(pick("the one with Mara"), "Lunch with Mara"); assert.equal(pick("budget"), "Budget meeting"); assert.equal(pick("the one at 3"), "Team meeting"); assert.equal(pick("tomorrow"), "Lunch with Mara"); assert.equal(pick("monday"), null, "two are on monday"); assert.equal(pick("why"), null);
  const open = { pick: calls, request: { do: "drop" } }; assert.equal(completeChange(open, "the first one", now).event, own[5]); assert.equal(completeChange(open, "never mind", now).do, "none"); assert.equal(completeChange(open, "what's the weather?", now), null); assert.deepEqual(changeSteps(open, now).map(s => s.thing), calls.map(e => e.title));
  const ask = { move: { event: just } }; assert.equal(completeChange(ask, "friday at 4", now).when.start.getHours(), 16); assert.equal(completeChange(ask, "2 hours later", now).shift.ms, 7_200_000); assert.equal(completeChange(ask, "next week", now).shift.days, 7); assert.equal(completeChange(ask, "who cares", now), null); assert.deepEqual(changeSteps(ask, now).map(s => s.label), ["1 hour later", "The next day", "A week later"]);
  const clear = { clear: { span: parseChangeAsk("clear my friday", now, events).span }, count: 2 }; assert.ok(completeChange(clear, "yes", now).sure); assert.equal(completeChange(clear, "no", now).do, "none"); assert.equal(completeChange(clear, "friday is great", now), null); assert.equal(changeSteps(clear, now)[0].label, "Take them off"); assert.deepEqual(changeSteps(undefined, now), []);
  // Two of the same name are told apart by their day and hour.
  const twins = [own[0], makeEvent({ title: "Dentist", when: { start: new Date(2027, 0, 5, 9), end: new Date(2027, 0, 5, 10) } }, "x")]; assert.deepEqual(changeSteps({ pick: twins, request: {} }, now).map(s => s.thing), ["Friday, 2 pm to 3 pm", "Tuesday, January 5, 2027, 9 am to 10 am"]);
});
test("a reminder before something, by its name", () => {
  const due = (said, it = null) => { const got = beforeThing(said, events, now, it); return got ? `${got.text} at ${got.due?.getDate()}. ${got.due?.getHours()}:${String(got.due?.getMinutes()).padStart(2, "0")}` : null; };
  assert.equal(due("remind me an hour before the dentist"), "Dentist (Friday, December 25 at 2:00 PM) at 25. 13:00"); assert.equal(due("remind me 30 minutes before my meeting"), "Team meeting (Wednesday, December 23 at 3:00 PM) at 23. 14:30"); assert.equal(due("remind me the day before my flight"), "Flight (Friday, January 8 at 7:00 AM) at 7. 9:00"); assert.equal(due("remind me about the dentist an hour before"), "Dentist (Friday, December 25 at 2:00 PM) at 25. 13:00"); assert.equal(due("remind me before the dentist"), "Dentist (Friday, December 25 at 2:00 PM) at 25. 13:00"); assert.equal(due("set a reminder two hours before lunch with Mara"), "Lunch with Mara (Thursday, December 24 at 12:00 PM) at 24. 10:00");
  for (const said of ["remind me an hour before", "remind me before bed to lock the door", "remind me an hour before sunset", "remind me before I leave", "remind me at 5 to call Mara"]) assert.equal(beforeThing(said, events, now), null, said);
  assert.match(due("remind me an hour before the appointment", just), new RegExp(`^${just.title} \\(`), "that is the one she just spoke of");
});
test("amounts and times", () => {
  assert.deepEqual(amountIn("an hour and a half"), { ms: 5_400_000 }); assert.deepEqual(amountIn("half an hour"), { ms: 1_800_000 }); assert.deepEqual(amountIn("two weeks"), { days: 14 }); assert.deepEqual(amountIn("a couple of days"), { days: 2 }); assert.equal(amountIn("a while"), null);
  const day = makeEvent(parseEntryAsk("vacation january 5 to 9", now), "v"); assert.equal(changedTime(day, { shift: { ms: 3_600_000, days: 0 } }), null); assert.equal(changedTime(day, { shift: { ms: 0, days: 7 } }).start.getDate(), 12); assert.equal(changedTime(just, { length: 60_000 }), null); assert.equal(changedTime(just, { more: -7_200_000 }), null);
});
// CAL-HOUR-1: called by the hour, told who moved it, more time.
{
  // Two things today and one tomorrow at the same hour: taking the wrong one off is the fault this is about.
  const at = (id, title, day, hour, minute = 0) => ({ id, title, start: new Date(2026, 11, day, hour, minute), end: new Date(2026, 11, day, hour + 1, minute), allDay: false, source: "own" });
  const held = [at("a", "Dentist", 23, 15), at("b", "Meeting with Bob", 23, 17), at("c", "Haircut", 24, 15), at("d", "Lunch with Ana", 24, 12), at("e", "Flight to Denver", 26, 9, 30), at("f", "Gym", 26, 18)];
  const turns = (said, it = null) => {
    const r = parseChangeAsk(said, now, held, it); if (!r) return null; const found = r.event ? [r.event] : about(held, r.what, now, r.day, r.span, r.at), e = found[0]; if (!e) return `${r.do}: ${r.at ? hourReply(held, r, now).say : "nothing"}`;
    const time = r.do === "move" ? r.when ? movedTo(e, r.when) : changedTime(e, r) : e; return `${r.do} ${e.title}${r.do === "drop" || r.do === "ask" ? "" : `, ${eventWords({ ...e, ...time, title: r.title ?? e.title, place: r.place ?? "" }, now)}`}${found.length > 1 ? `, one of ${found.length}` : ""}`;
  };
  const each = rows => { for (const [said, want] of Object.entries(rows)) assert.equal(turns(said), want, said); };
  test("called by its hour, and never another one", () => each({
    "cancel my 3pm meeting": "drop Dentist", "cancel my 3pm": "drop Dentist", "cancel my 5pm meeting": "drop Meeting with Bob", "cancel my 3 o'clock appointment": "drop Dentist", "cancel my meeting at 5": "drop Meeting with Bob", "cancel tomorrow's 3pm": "drop Haircut", "cancel my 3pm tomorrow": "drop Haircut", "cancel my saturday 6pm": "drop Gym", "my 3pm got cancelled": "drop Dentist", "skip my 3pm": "drop Dentist",
    "move my 3pm meeting to 4": "move Dentist, Dentist, today from 4 pm to 5 pm", "move my 3 o'clock to 4": "move Dentist, Dentist, today from 4 pm to 5 pm", "push my 3pm back an hour": "move Dentist, Dentist, today from 4 pm to 5 pm", "push the 3 back 30 minutes": "move Dentist, Dentist, today from 3:30 pm to 4:30 pm", "move the meeting at 5 to 6": "move Meeting with Bob, Meeting with Bob, today from 6 pm to 7 pm", "my 3pm is now at 4": "move Dentist, Dentist, today from 4 pm to 5 pm", "make my 3pm 30 minutes": "move Dentist, Dentist, today from 3 pm to 3:30 pm", "move my noon to 1": "move Lunch with Ana, Lunch with Ana, tomorrow from 1 pm to 2 pm", "reschedule my 3pm": "ask Dentist", "rename my 3pm to checkup": "name Dentist, Checkup, today from 3 pm to 4 pm",
    "cancel my 4pm": "drop: There is nothing at 4 pm on your calendar today or tomorrow.", "cancel my 9:30": "drop: There is nothing at 9:30 on your calendar today or tomorrow. The next thing at that hour is Flight to Denver, on Saturday from 9:30 am to 10:30 am.", "cancel my 3pm call": "drop: There is no call at 3 pm on your calendar today or tomorrow. The next thing at that hour is Dentist, today from 3 pm to 4 pm.",
    "cancel the 3pm train": null, "change the 3 to 4": null, "move the 7 to 8": null, "the 8pm is off": null, "move my 3 day trip to friday": null, "cancel my 3pm reminder": null, "move my 7am alarm to 8": null,
  }));
  test("tomorrow's is not today's", () => { const two = [at("x", "Meeting with Bob", 23, 17), at("y", "Meeting with Eve", 24, 10)], r = parseChangeAsk("cancel tomorrow's meeting", now, two); assert.deepEqual(about(two, r.what, now, r.day, r.span).map(e => e.id), ["y"]); });
  test("told who moved it, and that it is late", () => each({
    "the dentist moved my appointment to thursday": "move Dentist, Dentist, tomorrow from 3 pm to 4 pm", "the dentist pushed my appointment back an hour": "move Dentist, Dentist, today from 4 pm to 5 pm", "they pushed the meeting to 6": "move Meeting with Bob, Meeting with Bob, today from 6 pm to 7 pm", "I moved my haircut to monday": "move Haircut, Haircut, on Monday from 3 pm to 4 pm",
    "my flight is delayed by 2 hours": "move Flight to Denver, Flight to Denver, on Saturday from 11:30 am to 12:30 pm", "my flight got pushed back an hour": "move Flight to Denver, Flight to Denver, on Saturday from 10:30 am to 11:30 am", "the meeting is running 30 minutes late": "move Meeting with Bob, Meeting with Bob, today from 5:30 pm to 6:30 pm", "the meeting was moved up an hour": "move Meeting with Bob, Meeting with Bob, today from 4 pm to 5 pm",
    "add 30 minutes to my meeting": "move Meeting with Bob, Meeting with Bob, today from 5 pm to 6:30 pm", "bump gym to 7": "move Gym, Gym, on Saturday from 7 pm to 8 pm", "move the haircut an hour": "ask Haircut", "the meeting is at Joe's Cafe": "name Meeting with Bob, Meeting with Bob, today from 5 pm to 6 pm, at Joe's Cafe",
    "Bob moved the file to friday": null, "she moved it to friday": null, "my package is delayed by 2 days": null, "add 20 minutes to the recipe": null, "add 30 minutes to my timer": null, "my dentist is in Denver": null, "the traffic is moving an hour late": null,
  }));
  test("asked about by its hour, and a reminder before it", () => {
    const asks = said => { const r = parseCalendarAsk(said, now, held); return !r ? null : r.do === "look" ? lookReply(held, r.span, now) : aboutReply(about(held, r.what, now, r.day, r.span, r.at), r, now); };
    for (const said of ["when is my 3pm", "what's my 3pm", "who is my 3pm with", "what is the 3 o'clock about"]) assert.equal(asks(said), "Dentist, today from 3 pm to 4 pm.", said);
    assert.equal(asks("is my 5pm still on"), "Yes. Meeting with Bob, today from 5 pm to 6 pm."); assert.equal(asks("how long until my 3pm"), "3 hours and 30 minutes until Dentist, today from 3 pm to 4 pm."); assert.match(asks("what's at 3 tomorrow"), /Haircut/);
    const there = parseCalendarAsk("did you put the dentist at 4pm on my calendar", now, held); assert.equal(hourReply(held, there, now).say, "There is no dentist at 4 pm on your calendar.");
    for (const said of ["what's at 4", "what is at stake", "is the game still on", "what time is 3pm in Tokyo", "what's the 3 day rule", "what is my name"]) assert.equal(parseCalendarAsk(said, now, held), null, said);
    assert.match(beforeThing("remind me 10 minutes before my 3pm", held, now).text, /^Dentist \(/);
  });
}

test("where it is, said right after it", () => {
  const place = said => parseChangeAsk(said, now, own, own[0])?.place;
  assert.equal(place("make it at Olive Garden"), "Olive Garden"); assert.equal(place("at my mom's place"), "my mom's place");
  for (const said of ["make it at 3", "make it in the evening", "it's in the kitchen", "make it in an hour", "say it in Spanish"]) assert.equal(place(said), undefined, said);
});

test("I can't make it: she names it and asks for another time, or takes it off", () => {
  const now = new Date(2026, 11, 28, 9), call = makeEvent({ title: "Call with Sam", when: { start: new Date(2026, 11, 28, 15), end: new Date(2026, 11, 28, 16) } }, "c"), events = [call], ask = (said, just = null) => parseChangeAsk(said, now, events, just);
  for (const said of ["I can't make my 3pm", "sorry, I can't make it to my call with Sam", "I don't think I can make the call with Sam", "I won't be able to make my call today", "I can't make the call with Sam"]) { const got = ask(said); assert.equal(got?.do, "ask", said); assert.equal(got.cant, true, said); }
  assert.equal(ask("I can't make it", call)?.event, call);
  for (const said of ["I can make my 3pm", "I can't make it", "I can't do my homework", "I can't make sense of this", "I can't make dinner without eggs"]) assert.equal(ask(said), null, said);
  const open = { move: { event: call } }; assert.deepEqual(changeSteps({ ...open, cant: true }, now)[0], { label: "Take it off", request: { do: "drop", event: call } }); assert.notEqual(changeSteps(open, now)[0].label, "Take it off");
  assert.deepEqual(completeChange(open, "cancel it", now), { do: "drop", event: call }); assert.deepEqual(completeChange(open, "take it off", now), { do: "drop", event: call }); assert.deepEqual(completeChange(open, "cancel", now), { do: "none" });
});
