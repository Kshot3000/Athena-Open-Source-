// TIMES-REAL-1: reminders and the calendar as they are in real life: what a sentence becomes, and what the older readers make of it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseEntryAsk } from "../ui/calendar-add.mjs";
import { createCalendarBook } from "../ui/calendar-book.mjs";
import { changedTime } from "../ui/calendar-change.mjs";
import { calendarReal } from "../ui/calendar-real.mjs";
import { movedTo, parseCalendarRequest } from "../ui/calendar-source.mjs";
import { openSpan } from "../ui/calendar-talk.mjs";
import { comeBack } from "../ui/come-back.mjs";
import { parseReminderCommand } from "../ui/athena-reminders.mjs";
import { parseRoutineCommand } from "../ui/routines.mjs";
import { whenWords } from "../ui/routine-rules.mjs";
import { plainWhen, timesReal } from "../ui/times-real.mjs";

const now = new Date(2027, 0, 5, 10, 5), at = date => `${date.getMonth() + 1}/${date.getDate()} ${date.getHours()}:${String(date.getMinutes()).padStart(2, "0")}`; // a Tuesday
/** What she would write down: "call mom @ 1/8 14:00", "pack lunch @ every ...", "Work # 1/6 9:00 - 1/6 17:00 every week 1,2,3,4,5". */
const read = said => {
  const real = timesReal(said, now); if (real?.parts) return real.parts.map(read).join(" + "); const text = real ?? said, routine = parseRoutineCommand(text, now), ring = !routine && parseReminderCommand(text, now), entry = !routine && !ring && (parseEntryAsk(text, now) ?? parseCalendarRequest(text, now));
  return routine ? `${routine.text} @ ${whenWords({ ...routine, until: routine.until })}${routine.lasts ? ` for ${routine.lasts} days` : ""}` : ring ? `${ring.text} @ ${ring.due ? at(new Date(ring.due)) : "?"}` : entry?.when ? `${entry.title} # ${at(entry.when.start)} - ${at(entry.when.end)}${entry.every ? ` every ${entry.every.step > 1 ? `${entry.every.step} ` : ""}${entry.every.unit} ${entry.every.days ?? ""}` : ""}` : "-";
};
const each = rows => { for (const [said, want] of rows) assert.equal(read(said), want, said); };

test("a day or an hour the way people say it", () => each([
  ["remind me this friday at 2 to call the school", "call the school @ 1/8 14:00"],
  ["can you remind me this sunday at noon to call grandma", "call grandma @ 1/10 12:00"],
  ["set a reminder for this thursday to return the books", "return the books @ 1/7 9:00"],
  ["remind me next month on the 10th to call the insurance", "call the insurance @ 2/10 9:00"],
  ["remind me on the 10th of next month to call mom", "call mom @ 2/10 9:00"],
  ["remind me the first week of february to do my taxes", "do my taxes @ 2/1 9:00"],
  ["remind me the last week of march to cancel the trial", "cancel the trial @ 3/29 9:00"],
  ["remind me in mid february to order flowers", "order flowers @ 2/15 9:00"],
  ["remind me in june to book the dentist", "book the dentist @ 6/1 9:00"],
  ["remind me on the last day of february to send the form", "send the form @ 2/28 9:00"],
  ["remind me the monday after next to return the modem", "return the modem @ 1/18 9:00"],
  ["remind me halfway through the month to check my budget", "check my budget @ 1/15 9:00"],
  ["remind me at the end of the week to send the report", "send the report @ 1/8 9:00"],
  ["remind me later tonight to lock the door", "lock the door @ 1/5 21:00"],
  ["remind me a bit later today to stretch", "stretch @ 1/5 16:00"],
  ["remind me in a little while to move the laundry", "move the laundry @ 1/5 10:35"],
  ["remind me on my lunch break to call the bank", "call the bank @ 1/5 12:00"],
  ["remind me to text Sarah when its 6", "text Sarah @ 1/5 18:00"],
  ["remind me tomorrow before 9 to call the school", "call the school @ 1/6 8:30"],
  ["remind me friday before noon to send the invoice", "send the invoice @ 1/8 11:30"],
  ["remind me on easter to call mom", "call mom @ 3/28 9:00"],
  ["remind me on labor day to close the pool", "close the pool @ 9/6 9:00"],
  ["remind me the day before thanksgiving to buy a turkey", "buy a turkey @ 11/24 9:00"],
  // A gift "for" a day names no day for the reminder.
  ["remind me to get a gift for valentine's day", "get a gift for valentine's day @ ?"],
]));

test("what comes back, and the days it leaves out", () => each([
  ["remind me every weekday at 7:15 except fridays to pack lunch", "pack lunch @ every Monday, Tuesday, Wednesday and Thursday at 7:15 am"],
  ["remind me every day at 9 except sundays to walk the dog", "walk the dog @ every day except Sunday at 9:00 am"],
  ["remind me to take the trash out at 8pm except on sundays", "take the trash out @ every day except Sunday at 8:00 pm"],
  ["remind me every morning to weigh myself except on weekends", "weigh myself @ every weekday at 8:00 am"],
  ["remind me every month on the second tuesday for book club", "book club @ on the second Tuesday of every month at 9:00 am"],
  ["set a monthly reminder for the 5th to pay the credit card", "pay the credit card @ on the 5th of every month at 9:00 am"],
  ["set a weekly reminder for friday at 4 to send my timesheet", "send my timesheet @ every Friday at 4:00 pm"],
  ["i want a reminder every night at 10 to charge my phone", "charge my phone @ every day at 10:00 pm"],
  ["daily reminder at 8am to take my vitamins", "take my vitamins @ every day at 8:00 am"],
  ["i need to take my blood pressure pill every morning at 8, can you remind me", "take my blood pressure pill @ every day at 8:00 am"],
  ["dont let me forget to move the car every thursday before 8am", "move the car @ every Thursday at 7:30 am"],
  ["wake me up at 6:30 every day this week", "wake up @ every day at 6:30 am until Sunday, January 10"],
  ["remind me every morning next week at 7:30 to feed the cat", "feed the cat @ every day at 7:30 am until Sunday, January 17"],
  ["remind me to take my medicine at 8 for the next 5 days", "take my medicine @ every day at 8:00 am for 5 days"],
  ["remind me every hour on the hour to stretch", "stretch @ every hour from 9:00 am to 9:00 pm"],
  ["trash day is every thursday, remind me the night before", "trash day is tomorrow @ every Wednesday at 8:00 pm"],
  ["recycling is every tuesday can you remind me the night before at 7", "recycling is tomorrow @ every Monday at 7:00 pm"],
  ["piano lessons are every wednesday, remind me that morning", "piano lessons are today @ every Wednesday at 8:00 am"],
]));

test("several times in one sentence are several reminders", () => each([
  ["remind me on jan 20 to buy tickets, and again on jan 22", "buy tickets @ 1/20 9:00 + buy tickets @ 1/22 9:00"],
  ["remind me on the 15th and the 30th to pay rent", "pay rent @ 1/15 9:00 + pay rent @ 1/30 9:00"],
  ["set an alarm for 5:45 tomorrow and friday", "your alarm @ 1/6 5:45 + your alarm @ 1/8 5:45"],
]));
test("before it, and at an hour", () => assert.deepEqual(timesReal("i have a meeting at 2, remind me 10 minutes before and at 1", now), { parts: ["i have a meeting at 2, remind me 10 minutes before", "remind me at 1 about the meeting"] }));

test("entries for the calendar as people say them", () => each([
  ["i work monday to friday 9 to 5, add it to my calendar", "Work # 1/6 9:00 - 1/6 17:00 every week 1,2,3,4,5"],
  ["im out of town next thursday through sunday, put it on my calendar", "Out of town # 1/7 0:00 - 1/11 0:00"],
  ["i'm on vacation from june 1 through june 8, add it to my calendar", "Vacation # 6/1 0:00 - 6/9 0:00"],
  ["add movie night friday at 7 and brunch sunday at 11", "Movie night # 1/8 19:00 - 1/8 20:00 + Brunch # 1/10 11:00 - 1/10 12:00"],
  ["add lunch friday at 12 and dinner with Ann at 7", "Lunch # 1/8 12:00 - 1/8 13:00 + Dinner with Ann # 1/8 19:00 - 1/8 20:00"],
  ["i have a doctors appointment tomorrow at 9 and the dentist thursday at 2", "Doctors appointment # 1/6 9:00 - 1/6 10:00 + Dentist # 1/7 14:00 - 1/7 15:00"],
  ["add a flight on friday at 6:40am landing at 9:15", "Flight # 1/8 6:40 - 1/8 9:15"],
  ["add concert next friday 8pm, doors at 7", "Concert, doors at 7 # 1/8 20:00 - 1/8 21:00"],
  ["add oil change in 3 months", "Oil change # 4/5 0:00 - 4/6 0:00"],
  ["book the 22nd for the plumber between 8 and 12", "Plumber # 1/22 8:00 - 1/22 12:00"],
  ["add football every saturday at 10am", "Football # 1/9 10:00 - 1/9 11:00 every week 6"],
  ["add work every weekday from 9 to 5", "Work # 1/6 9:00 - 1/6 17:00 every week 1,2,3,4,5"],
  ["add a beach trip from july 3 to july 6", "Beach trip # 7/3 0:00 - 7/7 0:00"],
  ["add dinner at moms on easter at 5", "Dinner at moms # 3/28 17:00 - 3/28 18:00"],
  // "Every other monday", said on a Tuesday, begins on the coming Monday.
  ["add piano lessons every other monday at 4", "Piano lessons # 1/11 16:00 - 1/11 17:00 every 2 week 1"],
  ["add feed the cat every day at 8", "feed the cat @ every day at 8:00 am"],
]));

test("what is not about a time stays as it is", () => {
  for (const said of ["I need a reminder app for my phone", "don't let me forget to buy cheese", "add milk and eggs to my list", "put out the recycling every other thursday at 7", "what time is it", "remind me to order halloween candy on october 10", "tell me about easter", "i have 3 kids and 2 dogs", "block my ex on facebook", "add a cup of sugar", "translate this friday at 2", "write a poem about later tonight", "remind me every day at 8 to take my pills"]) assert.equal(timesReal(said, now), null, said);
  assert.equal(plainWhen("this friday at 2", now), "friday at 2"); assert.equal(plainWhen("on my lunch break", now), "at noon"); assert.equal(plainWhen("at 5", now), "");
});

test("from 12 to 2 is two hours, and what ends today is said with today", () => {
  const span = text => { const got = openSpan(text, now); return got && `${at(got.from)} - ${at(got.to)}`; };
  assert.equal(span("friday from 12 to 2"), "1/8 12:00 - 1/8 14:00"); assert.equal(span("between 10 and 1 friday"), "1/8 10:00 - 1/8 13:00"); assert.equal(span("tomorrow from 1 to 3"), "1/6 13:00 - 1/6 15:00"); assert.equal(span("saturday from 9am to noon"), "1/9 9:00 - 1/9 12:00"); assert.equal(span("friday after 2"), "1/8 14:00 - 1/9 0:00");
  assert.equal(whenWords({ ...parseRoutineCommand("remind me every 2 hours until 8pm to drink water", now), until: "2027-01-05", made: now }), "today at 12:05 pm, 2:05 pm, 4:05 pm and 6:05 pm");
  assert.equal(comeBack("how long is it", [{ source: "calendar", answer: "It is on your calendar: Dentist, on Friday from 2 pm to 3 pm." }]), null);
});

// ── What people go on to say about it ──
async function calendar(...said) { const held = new Map(); let id = 0; const book = createCalendarBook({ storage: () => ({ getItem: key => held.get(key) ?? null, setItem: (key, value) => held.set(key, value) }), now: () => now, id: () => `e${++id}`, changed() {}, native: () => false }); for (const each of said) { const text = timesReal(each, now) ?? each, entry = parseEntryAsk(text, now) ?? parseCalendarRequest(text, now); await book.commit(book.prepare({ kind: "add", ...entry })); } return { book, ask: (text, just = book.own.at(-1)) => calendarReal(text, now, book.events(), book.own, just) }; }
const goes = ({ event, when, ...request }) => { const to = when ? movedTo(event, when) : changedTime(event, request); return `${at(event.start)} > ${at(to.start)} - ${at(to.end)}`; };

test("one day of something that comes back", async () => {
  const { book, ask } = await calendar("add yoga every monday at 6pm"), moved = ask("yoga is on tuesday next week");
  assert.equal(goes(moved), "1/11 18:00 > 1/12 18:00 - 1/12 19:00"); assert.equal(moved.single, true);
  assert.equal(goes(ask("move yoga to 7 this monday")), "1/11 18:00 > 1/11 19:00 - 1/11 20:00"); assert.equal(goes(ask("next week yoga is on wednesday at 7")), "1/11 18:00 > 1/13 19:00 - 1/13 20:00");
  assert.match(ask("yoga is on tuesday this week").say, /^There is no yoga on your calendar this week\. The next one is on Monday/);
  for (const said of ["no yoga in february", "theres no yoga in february", "we don't have yoga in february", "skip yoga in february", "yoga is off in february"]) { const off = ask(said); assert.equal(off?.do, "clear", said); assert.equal(off.kind, "yoga"); assert.equal(at(off.span.from), "2/1 0:00"); }
  assert.equal(at(ask("yoga ends in march").every.until), "3/31 0:00"); assert.equal(at(ask("stop yoga after february 20").every.until), "2/20 0:00");
  assert.match(ask("what days is yoga").say, /^Yoga, every Monday from 6 pm to 7 pm/); assert.match(ask("when was my last yoga").say, /^I find no yoga on your calendar before today/);
  // Only what stands on the calendar.
  for (const said of ["no pilates in february", "football ends in march", "no plans this weekend", "what days are bank holidays", "no yoga at 5"]) assert.equal(ask(said), null, said);
  // The one day moves, the others stay.
  const ready = book.prepare({ kind: "move", event: moved.event, when: movedTo(moved.event, moved.when) }); await book.commit(ready); assert.deepEqual(book.events(now, new Date(2027, 0, 20)).map(e => at(e.start)), ["1/12 18:00", "1/18 18:00"]);
});

test("putting right what she just wrote down", async () => {
  const { ask } = await calendar("add dentist friday at 2"); const to = said => { const got = ask(said); return got && goes(got).split(" > ")[1]; };
  assert.equal(to("actually its the 15th"), "1/15 14:00 - 1/15 15:00"); assert.equal(to("it's at 3 not 2"), "1/8 15:00 - 1/8 16:00"); assert.equal(to("can we do it at 1 instead"), "1/8 13:00 - 1/8 14:00"); assert.equal(to("3:30 would be better"), "1/8 15:30 - 1/8 16:30"); assert.equal(to("make it until 5"), "1/8 14:00 - 1/8 17:00"); assert.equal(to("change it to the 12th same time"), "1/12 14:00 - 1/12 15:00");
  assert.equal(ask("its at 200 main street").place, "200 main street"); assert.equal(ask("its in room 12").place, "room 12"); assert.equal(ask("do it every weekday").do, "repeat"); assert.match(ask("how long is it").say, /it takes 1 hour: Dentist/); assert.equal(ask("they can't make it, take it off").do, "drop");
  for (const said of ["it's nice", "its cold outside", "it's in the kitchen", "it's 3 pm", "its 102", "it's friday", "it's better", "it is on fire"]) assert.equal(ask(said), null, said);
  assert.equal(ask("can we do it at 1 instead", null), null);
});

test("days away: longer, when they begin and when they are over", async () => {
  const { ask } = await calendar("add a trip to Denver from march 5 to march 9"); const to = said => goes(ask(said)).split(" > ")[1];
  assert.equal(to("make it one day longer"), "3/5 0:00 - 3/11 0:00"); assert.equal(to("add two more days to it"), "3/5 0:00 - 3/12 0:00"); assert.equal(to("add one more day"), "3/5 0:00 - 3/11 0:00"); assert.equal(to("the trip is a day shorter"), "3/5 0:00 - 3/9 0:00"); assert.equal(to("make it until march 12"), "3/5 0:00 - 3/13 0:00"); assert.equal(to("actually it's from march 6 to march 10"), "3/6 0:00 - 3/11 0:00");
  assert.equal(ask("when do i leave for denver").say, "Trip to Denver starts on Friday, March 5."); assert.equal(ask("when do we get back").say, "Trip to Denver ends on Tuesday, March 9."); assert.match(ask("how long is the trip", null).say, /5 days/);
  // A month of it is told, and the page opens on the date that was named.
  assert.equal(ask("show me march 2027 on my calendar").do, "look"); assert.equal(at(ask("show me march on my calendar").span.from), "3/1 0:00"); const june = ask("open my calendar to june 4"); assert.equal(june.do, "open"); assert.equal(at(june.day), "6/4 0:00"); assert.equal(at(ask("go to march 10 on my calendar").day), "3/10 0:00"); assert.equal(ask("open my calendar"), null);
  assert.equal(ask("when do we leave", null), null); assert.equal(ask("when do i leave for paris"), null);
});

test("free time, days off and two things at once", async () => {
  const { ask } = await calendar("add work tomorrow from 9 to 5", "add dentist on thursday at 2", "add lunch with Ben friday at noon", "add a call friday at 12:30"), say = said => ask(said, null)?.say;
  assert.equal(say("whats my first free evening this week"), "This evening. Nothing is on your calendar then."); assert.match(say("when is my next day off"), /^On Thursday: no work is on your calendar that day\. You do have Dentist/); assert.equal(say("when is my next free weekend"), "This weekend. Nothing is on your calendar then.");
  assert.match(say("do i have any conflicts this week"), /^Yes, two things are at the same time:\n- Friday: Lunch with Ben from 12 pm to 1 pm, and Call from 12:30 pm/); assert.match(say("am i double booked thursday"), /^No\. /);
  assert.match(say("what time does work end tomorrow"), /^At 5 pm: Work/); assert.match(say("what time do i work friday"), /^Work is not on your calendar on Friday\. The next time is tomorrow/); assert.equal(ask("is there anything between 10 and 1 friday", null).do, "look");
  for (const said of ["what time does the store close", "when does the movie end", "when do i get paid", "how long is the flight to paris"]) assert.equal(ask(said, null), null, said);
  const bare = await calendar("add gym tomorrow at 6pm"); assert.match(bare.ask("when is my next day off", null).say, /^Your working days are not on your calendar, so I can't tell\./);
});
