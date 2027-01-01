// CAL-TALK-1: everyday questions about the owner's days, answered from the calendar, and talk that only sounds alike left alone.
import test from "node:test";
import assert from "node:assert/strict";
import { about, aboutReply, edgeReply, nextAbout, openSpan, parseCalendarAsk, slotsReply, spanIn, spanWords } from "../ui/calendar-talk.mjs";
import { freeReply, lookReply, makeEvent, parseCalendarRequest } from "../ui/calendar-source.mjs";
import { spread } from "../ui/calendar-repeats.mjs";

const now = new Date(2026, 11, 23, 11, 30); // a Wednesday
const own = ["add team meeting to my calendar today at 3pm", "lunch with Mara tomorrow at noon", "dentist friday at 2pm", "put dinner on my calendar for saturday at 7pm at Rosa's", "add mom's birthday to my calendar saturday", "soccer practice every tuesday at 5"]
  .map((said, index) => { const { title, place, when, every } = parseCalendarRequest(said, now); return makeEvent({ title, place, when, every }, `e${index}`); });
const events = own.flatMap(e => spread(e, new Date(2026, 10, 20), new Date(2027, 5, 1))).sort((a, b) => a.start - b.start);
const reply = (said, held = events, at = now) => {
  const r = parseCalendarAsk(said, at, held); if (!r) return null;
  return r.do === "look" ? lookReply(held, r.span, at) : r.do === "free" ? freeReply(held, r.span, at, r.busy) : r.do === "slots" ? slotsReply(held, r.span, at) : r.do === "edge" ? edgeReply(held, r.span, r.last, at) : r.do === "next" ? nextAbout(held, at, r.tell ?? "when") : aboutReply(about(held, r.what, at, r.day, r.span), r, at);
};
const all = rows => { for (const [said, want] of Object.entries(rows)) assert.equal(reply(said)?.replace(/\n/g, " / "), want, said); };

test("the titles were understood as they are said", () => assert.deepEqual(own.map(e => `${e.title}${e.place ? ` @${e.place}` : ""}`), ["Team meeting", "Lunch with Mara", "Dentist", "Dinner @Rosa's", "Mom's birthday", "Soccer practice"]));
test("free or busy, and never the wrong way round", () => all({
  "am I busy tonight?": "No, you are free tonight.",
  "am I free tonight": "Yes, you are free tonight.",
  "am I busy today at 3": "Yes. Today at 3 pm you have Team meeting from 3 pm to 4 pm.",
  "am I busy tomorrow": "Partly. Tomorrow you have Lunch with Mara from 12 pm to 1 pm.",
  "am I free after 3": "Not all of it. Today after 3 pm you have Team meeting from 3 pm to 4 pm.",
  "am I free between 2 and 4 tomorrow": "Yes, you are free tomorrow from 2 pm to 4 pm.",
  "do I have time for a coffee tomorrow morning": "Yes, you are free tomorrow morning.",
  "is friday free": "Not all of it. Friday you have Dentist from 2 pm to 3 pm.",
  "can I do friday at 2": "No. Friday at 2 pm you have Dentist from 2 pm to 3 pm.",
}));
test("when there is room", () => all({
  "when am I free tomorrow": "Tomorrow you are free until 12 pm and after 1 pm.",
  "when am I free on sunday": "You are free on Sunday. Nothing is on your calendar then.",
  "what times am I free tomorrow afternoon": "Tomorrow afternoon you are free after 1 pm.",
  "when am I free this week": "You are free this week: / - Today: until 3 pm and after 4 pm / - Tomorrow: until 12 pm and after 1 pm / - Friday: until 2 pm and after 3 pm / - Saturday: until 7 pm and after 8 pm / - Sunday: all day",
}));
test("a day, or a part of it", () => all({
  "what's on my calendar after lunch": "You have one thing today after 1 pm: / - 3 pm to 4 pm: **Team meeting**",
  "what do I have after work": "Nothing is on your calendar today after 5:30 pm.",
  "what do I have before noon tomorrow": "Nothing is on your calendar tomorrow before 12 pm.",
  "what's tomorrow look like": "You have one thing tomorrow: / - 12 pm to 1 pm: **Lunch with Mara**",
  "how does friday look?": "You have one thing on Friday: / - 2 pm to 3 pm: **Dentist**",
  "today's schedule": "You have one thing today: / - 3 pm to 4 pm: **Team meeting**",
  "schedule for friday": "You have one thing on Friday: / - 2 pm to 3 pm: **Dentist**",
  "walk me through my day": "You have one thing today: / - 3 pm to 4 pm: **Team meeting**",
  "who am I meeting tomorrow": "You have one thing tomorrow: / - 12 pm to 1 pm: **Lunch with Mara**",
  "am I doing anything on friday": "You have one thing on Friday: / - 2 pm to 3 pm: **Dentist**",
  "what's on friday": "You have one thing on Friday: / - 2 pm to 3 pm: **Dentist**",
  "anything going on tomorrow": "You have one thing tomorrow: / - 12 pm to 1 pm: **Lunch with Mara**",
  "how many meetings do I have today": "You have one thing today: / - 3 pm to 4 pm: **Team meeting**",
}));
test("one thing: when, where, how long, until then", () => all({
  "when is the dentist": "Dentist, on Friday from 2 pm to 3 pm.",
  "can you tell me when the dentist is": "Dentist, on Friday from 2 pm to 3 pm.",
  "what time is lunch with Mara": "Lunch with Mara, tomorrow from 12 pm to 1 pm.",
  "when do I see Mara": "Lunch with Mara, tomorrow from 12 pm to 1 pm.",
  "what time is soccer practice": "Soccer practice, every Tuesday from 5 pm to 6 pm. The next one is on Tuesday.",
  "when is mom's birthday": "Mom's birthday, every year on December 26. The next one is on Saturday.",
  "when does the dentist end": "At 3 pm: Dentist, on Friday from 2 pm to 3 pm.",
  "where is my dinner on saturday": "At Rosa's: Dinner, on Saturday from 7 pm to 8 pm.",
  "when is my next appointment": "Team meeting, today from 3 pm to 4 pm.",
  "where is my next meeting": "No place is noted for Team meeting, today from 3 pm to 4 pm.",
  "how long until my meeting": "3 hours and 30 minutes until Team meeting, today from 3 pm to 4 pm.",
  "how long until the dentist": "2 days and 2 hours until Dentist, on Friday from 2 pm to 3 pm.",
  "how long is my meeting": "On your calendar it takes 1 hour: Team meeting, today from 3 pm to 4 pm.",
  "what do I have next": "Team meeting, today from 3 pm to 4 pm.",
  "what's my first meeting tomorrow": "Your first thing tomorrow is Lunch with Mara, from 12 pm to 1 pm.",
  "when am I done today": "Your last thing today is Team meeting, from 3 pm to 4 pm.",
  "when is the first thing on my calendar on sunday": "Nothing is on your calendar on Sunday.",
}));
test("is it there: yes, or a plain no", () => {
  all({
    "is the dentist on my calendar": "Yes. Dentist, on Friday from 2 pm to 3 pm.",
    "do I have a dentist appointment this week": "Yes. Dentist, on Friday from 2 pm to 3 pm.",
    "did I put the haircut on my calendar": "No, I can't find “haircut” on your calendar.",
    "do I have a meeting tomorrow": "No, there is no meeting on your calendar tomorrow.",
    "when is my meeting": "Team meeting, today from 3 pm to 4 pm.",
  });
  assert.equal(reply("when is my meeting", []), "There is no meeting on your calendar.");
  assert.equal(reply("what do I have next", []), "Nothing is coming up in the next months.");
});
test("without anything on her calendar, a loose question goes to her model", () => {
  for (const said of ["what's on friday", "anything going on tomorrow", "when is the dentist", "what's happening this weekend", "do I have soccer on tuesday"]) { assert.ok(reply(said), said); assert.equal(reply(said, []), null, said); }
});
test("talk that only sounds alike is left alone", () => {
  for (const said of ["what's happening", "what's happening today", "what's happening in the world today", "what's on tv tonight", "what time is it", "what time is it in Paris", "when is it", "how long is it", "when is christmas", "when is the super bowl", "when is sunset", "how long until christmas",
    "how long is the flight to Denver", "how long does a dentist appointment take", "how long does lunch take", "where is the dentist", "where is Paris", "where are my keys", "do I have a fever", "do I have to pay taxes", "do I have time", "what's the plan", "what is the plan of salvation", "when do I get paid",
    "when do I plant tomatoes", "what does love look like", "what does a day in Rome look like", "what's a good schedule for a baby", "make me a study schedule for this week", "give me a workout schedule for the week", "my schedule is crazy", "what's the schedule for the World Cup", "am I free to leave", "am I free",
    "who am I", "do I have room for dessert", "what's next", "what should I do this weekend", "what can I do tomorrow", "what should I wear tomorrow", "who is Mara", "can I make it to lunch on friday", "is the store open tomorrow", "is sugar free better", "what do I have to do today", "how busy is Rome in july",
    "when does the bank open on friday", "how does friday the 13th look like in movies", "tell me about my day", "where do I go for a passport", "how many days are left in the week", "what are the plans for the new bridge", "is it on"]) assert.equal(parseCalendarAsk(said, now, events), null, said);
});
test("the stretches", () => {
  const at = (said, t = now) => { const s = spanIn(said, t); return s && `${s.from.getDate()}. ${s.from.getHours()}:${String(s.from.getMinutes()).padStart(2, "0")} to ${s.to.getDate()}. ${s.to.getHours()}:00, ${s.label}`; };
  assert.equal(at("after 3"), "23. 15:00 to 24. 0:00, today after 3 pm"); assert.equal(at("friday after 2"), "25. 14:00 to 26. 0:00, on Friday after 2 pm");
  assert.equal(at("before lunch tomorrow"), "24. 0:00 to 24. 12:00, tomorrow before 12 pm"); assert.equal(at("after 8"), "23. 20:00 to 24. 0:00, today after 8 pm"); assert.equal(at("after 8 tomorrow"), "24. 8:00 to 25. 0:00, tomorrow after 8 am");
  assert.equal(at("the next 3 days"), "23. 0:00 to 27. 0:00, in the next 3 days"); assert.equal(at("after the war"), null); assert.equal(openSpan("tomorrow", now), null);
  assert.equal(spanWords(90 * 60e3), "1 hour and 30 minutes"); assert.equal(spanWords(26 * 3600e3), "1 day and 2 hours"); assert.equal(spanWords(5 * 86400e3 + 3600e3), "5 days");
});

test("EARLIER-TODAY-1: a weekday whose hour is over is the next one, and what was earlier today is still found", () => {
  const friday = new Date(2027, 0, 1, 19, 30), at = said => { const got = parseCalendarRequest(said, friday, []); return [got?.start ?? got?.when?.start].map(day => day && `${day.getMonth() + 1}/${day.getDate()} ${day.getHours()}`)[0]; };
  assert.equal(at("put the dentist on my calendar friday at 3pm"), "1/8 15"); assert.equal(at("put the dentist on my calendar friday at 11pm"), "1/1 23"); assert.equal(at("put the dentist on my calendar today at 3pm"), "1/1 15");
  const vet = { id: "a", source: "own", title: "Vet", start: new Date(2027, 0, 1, 9), end: new Date(2027, 0, 1, 10) }, next = { ...vet, id: "b", start: new Date(2027, 0, 5, 9), end: new Date(2027, 0, 5, 10) }, old = { ...vet, id: "c", start: new Date(2026, 11, 30, 9), end: new Date(2026, 11, 30, 10) };
  assert.deepEqual(about([old, vet], "vet", friday).map(e => e.id), ["a"]); assert.deepEqual(about([old, vet, next], "vet", friday).map(e => e.id), ["b"]); assert.deepEqual(about([old], "vet", friday), []);
  assert.match(aboutReply([vet], { tell: "until", what: "vet" }, friday), /^That is over: Vet/);
});
