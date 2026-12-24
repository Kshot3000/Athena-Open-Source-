// CAL-TALK-2: putting something on the calendar the way people say it, what only sounds like it, and taking it back.
import test from "node:test";
import assert from "node:assert/strict";
import { completeEntry, entryBefore, lacksHour, mealTime, parseEntryAsk, readDays } from "../ui/calendar-add.mjs";
import { eventWords, makeEvent, parseCalendarFollow } from "../ui/calendar-source.mjs";
import { createCalendarBook } from "../ui/calendar-book.mjs";
import { parseRoutineCommand } from "../ui/routines.mjs";
import { asksBack, difference, restored } from "../ui/take-back.mjs";

const now = new Date(2026, 11, 23, 11, 30); // a Wednesday
const words = said => { const r = parseEntryAsk(said, now); return r && (r.when && r.title ? eventWords(makeEvent({ title: r.title, place: r.place, when: r.when, every: r.every }, "e"), now) + ["took", "told", "book"].filter(k => r[k]).map(k => `, ${k}`).join("") : `${r.do}: ${r.title || "nothing"}`); };
const all = rows => { for (const [said, want] of Object.entries(rows)) assert.equal(words(said), want, said); };

test("asked for without the word calendar", () => all({
  "add dentist friday at 2": "Dentist, on Friday from 2 pm to 3 pm",
  "hey Athena, can you add lunch with Mara tomorrow at noon please": "Lunch with Mara, tomorrow from 12 pm to 1 pm",
  "put mom's birthday party on saturday at 4": "Mom's birthday party, on Saturday from 4 pm to 5 pm",
  "new event dentist friday at 2pm": "Dentist, on Friday from 2 pm to 3 pm",
  "new meeting with Sam tomorrow at 3": "Meeting with Sam, tomorrow from 3 pm to 4 pm",
  "new appointment haircut friday 10am": "Haircut, on Friday from 10 am to 11 am",
  "create an event for friday at 3 called review": "Review, on Friday from 3 pm to 4 pm",
  "jot down dentist friday at 2": "Dentist, on Friday from 2 pm to 3 pm",
  "add oil change saturday 9": "Oil change, on Saturday from 9 am to 10 am",
  "add call the plumber tomorrow at 9": "Call the plumber, tomorrow from 9 am to 10 am",
  "add dentist friday 2pm at 5th street": "Dentist, on Friday from 2 pm to 3 pm, at 5th street",
  "add dentist friday": "Dentist, on Friday, all day",
  "add mom's birthday may 3": "Mom's birthday, every year on May 3",
  "new event": "add: nothing",
}));
test("with the calendar named, the old sentences go on, and only a meal gets its hour here", () => {
  for (const said of ["add dentist Friday at 3pm to my calendar", "put mom's flight on my calendar friday at 2", "add soccer practice every tuesday at 5 to my calendar", "add it to my calendar", "is the dentist on my calendar"]) assert.equal(parseEntryAsk(said, now), null, said);
  all({ "add lunch with Sam to my calendar friday": "Lunch with Sam, on Friday from 12 pm to 1 pm, took", "block off friday afternoon on my calendar": "Busy, on Friday from 12 pm to 6 pm" });
});
test("booking is only written down, and she says so", () => all({
  "book the dentist for monday at 9": "Dentist, on Monday from 9 am to 10 am, book",
  "make an appointment with Dr. Lee friday at 2": "Appointment with Dr. Lee, on Friday from 2 pm to 3 pm, book",
  "book me a haircut for saturday at 10": "Haircut, on Saturday from 10 am to 11 am, book",
}));
test("a meal without an hour gets its usual one", () => {
  all({ "schedule lunch with Sam on thursday": "Lunch with Sam, tomorrow from 12 pm to 1 pm, took", "pencil in dinner with Sam on friday": "Dinner with Sam, on Friday from 7 pm to 8 pm, took", "I have lunch with Mara tomorrow": "Lunch with Mara, tomorrow from 12 pm to 1 pm, took, told", "I'm having dinner with Sam tonight": "Dinner with Sam, today from 7 pm to 8 pm, took, told", "add dinner tonight at 6": "Dinner, today from 6 pm to 7 pm" });
  const day = { start: new Date(2026, 11, 25), end: new Date(2026, 11, 26), allDay: true };
  assert.equal(mealTime("Breakfast with Sam", day).start.getHours(), 8); assert.equal(mealTime("Dinner", { ...day, allDay: false }), null); assert.equal(mealTime("Launch", day), null);
});
test("time kept free, whole days and trips", () => all({
  "block off friday afternoon": "Busy, on Friday from 12 pm to 6 pm",
  "block friday from 1 to 3": "Busy, on Friday from 1 pm to 3 pm",
  "block out saturday morning for cleaning": "Cleaning, on Saturday from 8 am to 12 pm",
  "block an hour tomorrow at 2 for email": "Email, tomorrow from 2 pm to 3 pm",
  "block off next week for vacation": "Vacation, from Monday to Sunday, January 3, 2027",
  "save the date march 14 for Mia's wedding": "Mia's wedding, on Sunday, March 14, 2027, all day",
  "vacation from the 5th to the 9th": "Vacation, from Tuesday, January 5 to Saturday, January 9, 2027",
  "I'm on vacation january 5 to 9": "Vacation, from Tuesday, January 5 to Saturday, January 9, 2027, told",
  "we're out of town friday to monday": "Out of town, from Friday to Monday, told",
  "my trip to Denver is june 5 to 9": "Trip to Denver, from Saturday, June 5 to Wednesday, June 9, 2027, told",
  "my parents are visiting from friday to monday": "Parents visiting, from Friday to Monday, told",
  "off work on friday": "Off work, on Friday, all day, told", "I have the day off tomorrow": "Off work, tomorrow, all day, told",
}));
test("told in passing, with its hour", () => all({
  "I'm having dinner with Sam at 7": "Dinner with Sam, today from 7 pm to 8 pm, told",
  "I'm meeting Sam at Joe's Diner tomorrow at noon": "Meeting with Sam, tomorrow from 12 pm to 1 pm, at Joe's Diner, told",
  "we have a doctor's appointment on tuesday at 11": "Doctor's appointment, on Tuesday from 11 am to 12 pm, told",
  "I've got soccer practice at 5": "Soccer practice, today from 5 pm to 6 pm, told",
  "my flight is on friday at 6am": "Flight, on Friday from 6 am to 7 am, told",
  "I'm flying to Denver friday at 6am": "Flight to Denver, on Friday from 6 am to 7 am, told",
  "the plumber is coming thursday at 9": "Plumber coming, tomorrow from 9 am to 10 am, told",
  "Mia has soccer practice at 5": "Mia: soccer practice, today from 5 pm to 6 pm, told",
  "there's a party at Mia's saturday at 8": "Party, on Saturday from 8 pm to 9 pm, at Mia's, told",
  "I work tomorrow from 9 to 5": "Work, tomorrow from 9 am to 5 pm, told",
  "I have class every tuesday at 5": "Class, every Tuesday from 5 pm to 6 pm, told",
  "our game is saturday at 7": "Game, on Saturday from 7 pm to 8 pm, told",
}));
test("only its name, the day and the hour", () => all({
  "team meeting today at 3pm": "Team meeting, today from 3 pm to 4 pm", "gym every monday at 6pm": "Gym, every Monday from 6 pm to 7 pm", "staff meeting every other thursday at 9am": "Staff meeting, every other Thursday from 9 am to 10 am", "trash day every wednesday": "Trash day, every Wednesday",
  "open house thursday 6 to 8": "Open house, tomorrow from 6 pm to 8 pm", "soccer game saturday at 8": "Soccer game, on Saturday from 8 am to 9 am", "dinner with Sam at 7": "Dinner with Sam, today from 7 pm to 8 pm",
}));
test("talk that only sounds like an entry is left alone", () => {
  for (const said of ["I have a headache today", "I have a question about dinner at 7", "I have an interview tomorrow and I'm nervous", "I have a test tomorrow", "I had lunch with Mara yesterday at noon", "I have to call my mom at 5", "I have to be at work at 9", "I'm going to the store at 5", "I'm going to bed at 10", "I'm having a baby in june",
    "I have a funeral friday at 2", "I have chemo on monday at 9", "I'm having surgery friday at 8", "I have court tomorrow at 9", "watch the game at 7", "the game is at 7", "the game starts at 7", "the store opens at 9", "the meeting is at 3", "make dinner at 6", "cook dinner tonight at 6", "dinner ideas for friday", "lunch tomorrow", "dinner at 7", "party",
    "train the dog at 5", "add milk", "add milk friday", "add milk at 5", "add bread tomorrow at 5", "add eggs and milk tomorrow at 5", "add dentist", "add 5 to 7", "add a reminder for dinner at 7", "add a timer for 5 minutes", "add a slide about the party on saturday at 7", "add music to the party at 7", "add lunch to my shopping list tomorrow",
    "put the kids to bed at 8", "put the chicken in the oven at 5", "put on some music at 7", "book a table for two friday at 7", "book a flight to Denver friday", "plan a party for saturday", "plan dinner for friday", "tell me the news every monday at 6", "workout plan every monday", "block this number", "block ads at 5", "I'm off to work", "turn off the lights at 7",
    "how was the trip from the 5th to the 9th", "vacation ideas january", "save the file tomorrow", "new chat", "mom's birthday is may 3", "let's meet at 5", "winter is coming december 25 at 5", "there is a storm coming friday at 5", "call the bank friday at 2", "summarize the meeting at 3", "cancel my meeting at 3", "move my meeting to 3", "join the meeting at 3",
    "is dinner at 7", "he has practice at 5", "everyone has a meeting at 5", "who has practice at 5", "breakfast at 8 is the healthiest", "the show was on friday at 8", "dinner was at 7", "I have dinner at 7 and a movie at 9", "what's on friday", "when is the dentist"]) assert.equal(parseEntryAsk(said, now), null, said);
});
test("what is still missing is asked for, and the answer finishes it", () => {
  const add = said => { const r = completeEntry({ title: "Haircut" }, said, now); return r?.when ? eventWords(makeEvent(r, "e"), now) : r?.do ?? null; };
  assert.equal(add("friday at 4"), "Haircut, on Friday from 4 pm to 5 pm"); assert.equal(add("it's tomorrow at noon"), "Haircut, tomorrow from 12 pm to 1 pm"); assert.equal(add("monday 3"), "Haircut, on Monday from 3 pm to 4 pm"); assert.equal(add("never mind"), "none");
  for (const said of ["what's the weather", "why", "add milk", "friday I'm in love", "is friday free?"]) assert.equal(add(said), null, said);
  assert.deepEqual(completeEntry({ when: null }, "the dentist", now), { do: "add", title: "Dentist", place: "", when: null }); assert.equal(completeEntry({ when: null }, "new event", now), null); assert.equal(completeEntry(undefined, "friday at 4", now), null);
  assert.equal(entryBefore("the dentist is friday at 2", now).title, "Dentist"); assert.equal(entryBefore("dentist friday at 2pm", now).title, "Dentist"); assert.equal(entryBefore("how are you", now), null);
  assert.ok(lacksHour(parseEntryAsk("add dentist friday", now))); assert.ok(!lacksHour(parseEntryAsk("add mom's birthday may 3", now))); assert.ok(!lacksHour(parseEntryAsk("vacation january 5 to 9", now)));
  // "At 3" gives a whole day its hour, right after she offered it.
  const day = makeEvent(parseEntryAsk("add dentist friday", now), "e"); assert.equal(parseCalendarFollow("at 3", now, [day], day).when.start.getHours(), 15);
});
test("days from one to another", () => {
  const at = said => { const d = readDays(said, now); return d && `${d.start.getMonth() + 1}/${d.start.getDate()} to ${d.end.getMonth() + 1}/${d.end.getDate()}`; };
  assert.equal(at("january 5 to january 9"), "1/5 to 1/10"); assert.equal(at("january 28 to 2"), "1/28 to 2/3"); assert.equal(at("friday to monday"), "12/25 to 12/29"); assert.equal(at("dec 30 through jan 2"), "12/30 to 1/3"); assert.equal(at("from 5 to 9"), null); assert.equal(at("friday 5 to 9 pm"), null); assert.equal(at("friday to friday"), null);
});
test("an event that repeats is no routine, and a routine is no event", () => {
  assert.equal(parseRoutineCommand("add gym every monday at 6"), null); assert.equal(parseRoutineCommand("every morning at 8 tell me the news")?.action, "add"); assert.equal(parseRoutineCommand("add a daily alarm at 7")?.action, "add"); assert.ok(parseRoutineCommand("remind me every day at 8 to take my pills"));
});
test("one press takes a change back, and nothing else", async () => {
  const kept = new Map(), book = createCalendarBook({ storage: () => ({ getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) }), now: () => now, id: () => `n${kept.size}${Math.random()}`, native: () => false, call: async () => [], changed() {} });
  const change = async what => { const before = book.own, ready = book.prepare(what); await book.commit(ready); return { rows: difference(before, book.own), ready }; }, titles = () => book.own.map(e => `${e.title} ${e.start.getHours()}`).sort();
  const dentist = await change({ kind: "add", ...parseEntryAsk("add dentist friday at 2", now) }); await change({ kind: "add", ...parseEntryAsk("add gym every monday at 6", now) });
  const moved = await change({ kind: "move", event: dentist.ready.to, when: { start: new Date(2026, 11, 25, 16), end: new Date(2026, 11, 25, 17), allDay: false } }); assert.deepEqual(titles(), ["Dentist 16", "Gym 18"]);
  await change({ kind: "add", ...parseEntryAsk("add haircut friday at 10", now) }); book.takeBack(moved.rows); assert.deepEqual(titles(), ["Dentist 14", "Gym 18", "Haircut 10"], "what came later stays");
  const gone = await change({ kind: "drop", event: book.own.find(e => e.title === "Gym") }); book.takeBack(gone.rows); assert.deepEqual(titles(), ["Dentist 14", "Gym 18", "Haircut 10"]); assert.ok(book.own.find(e => e.title === "Gym").every);
  book.takeBack(dentist.rows); assert.deepEqual(titles(), ["Gym 18", "Haircut 10"]);
  assert.deepEqual(restored([{ id: 1 }], { gone: [], came: [1] }), []);
  for (const [said, kind] of [["undo", "add"], ["oops, undo that", "move"], ["put it back", "drop"], ["change it back please", "move"], ["never mind", "add"], ["keep it", "drop"], ["take it off", "add"], ["take it off my calendar", "add"]]) assert.ok(asksBack(said, kind), said);
  for (const [said, kind] of [["take it off", "drop"], ["keep it", "add"], ["undo the tidy", "add"], ["put it back in the fridge", "drop"], ["go back", "move"], ["cancel it", "move"]]) assert.ok(!asksBack(said, kind), said);
});
