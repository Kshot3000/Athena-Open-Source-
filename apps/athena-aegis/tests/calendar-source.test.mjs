// CALENDAR-1: sentences, her own calendar, linked files.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dayStart, eventNotices, eventWords, findEvents, fixedReason, freeReply, loadOwn, lookReply, makeEvent, movedTo, parseCalendarFollow, parseCalendarRequest, readWhen, saveOwn, timeWords } from "../ui/calendar-source.mjs";
import { movedFile, newFile, readBatch } from "../ui/calendar-files.mjs";
import { parseReminderCommand } from "../ui/athena-reminders.mjs";

const NOW = new Date(2026, 11, 22, 13, 5); // a Tuesday
const show = d => `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
const added = text => { const r = parseCalendarRequest(text, NOW); return r?.do === "add" ? `${r.title}${r.place ? ` @${r.place}` : ""} | ${r.when ? r.when.allDay ? `${show(r.when.start).split(" ")[0]} all day` : `${show(r.when.start)}-${show(r.when.end).split(" ")[1]}` : "no time"}` : r?.do ?? null; };

test("everyday ways to add something", () => {
  for (const [ask, want] of Object.entries({
    "Add dentist Friday at 3pm to my calendar": "Dentist | 12/25 15:00-16:00",
    "put lunch with Sam on my calendar tomorrow at noon": "Lunch with Sam | 12/23 12:00-13:00",
    "schedule a meeting with Ann on January 5 from 2 to 3:30pm": "Meeting with Ann | 1/5 14:00-15:30",
    "Athena, can you schedule a haircut for Saturday at 10?": "Haircut | 12/26 10:00-11:00",
    "add Mom's birthday to my calendar on March 4th": "Mom's birthday | 3/4 all day",
    "book an appointment with the vet next Monday at 9:15 am for 30 minutes": "Appointment with the vet | 12/28 9:15-9:45",
    "add to my calendar: dinner at Luigi's tomorrow evening": "Dinner @Luigi's | 12/23 19:00-20:00",
    "add soccer practice to my calendar 1/8 5-6:30pm": "Soccer practice | 1/8 17:00-18:30",
    "create an event called Road trip on the 28th": "Road trip | 12/28 all day",
    "put gym on my calendar at 6": "Gym | 12/22 18:00-19:00",
    "add bread to my calendar": "Bread | no time",
  })) assert.equal(added(ask), want, ask);
});
test("everyday ways to look", () => {
  const look = text => { const r = parseCalendarRequest(text, NOW); return r ? `${r.do}${r.span ? ` ${show(r.span.from)}-${show(r.span.to)} ${r.span.label}` : ""}` : null; };
  for (const [ask, want] of Object.entries({
    "What's on my calendar today?": "look 12/22 0:00-12/23 0:00 today",
    "what do I have tomorrow": "look 12/23 0:00-12/24 0:00 tomorrow",
    "Do I have any meetings on Friday?": "look 12/25 0:00-12/26 0:00 on Friday",
    "what's my schedule for this week": "look 12/22 0:00-12/28 0:00 this week",
    "what's on my calendar next week?": "look 12/28 0:00-1/4 0:00 next week",
    "what am I doing this weekend?": "look 12/26 0:00-12/28 0:00 this weekend",
    "what's on my calendar": "look 12/22 0:00-12/29 0:00 in the next seven days",
    "Am I free Thursday afternoon?": "free 12/24 12:00-12/24 18:00 on Thursday afternoon",
    "am I free tomorrow at 3?": "free 12/23 15:00-12/23 16:00 tomorrow at 3 pm",
    "open my calendar": "open", "When is my next appointment?": "next", "when is my dentist appointment": "find",
  })) assert.equal(look(ask), want, ask);
});
test("changing and removing, without taking over reminders", () => {
  const move = parseCalendarRequest("move my dentist appointment to Monday at 4", NOW); assert.deepEqual([move.do, move.what, show(move.when.start)], ["move", "Dentist", "12/28 16:00"]);
  assert.equal(parseCalendarRequest("reschedule lunch with Sam to Friday", NOW).when.dayOnly, true); assert.equal(parseCalendarRequest("move my dentist appointment to 5pm", NOW).when.timeOnly, true);
  const drop = parseCalendarRequest("cancel my dentist appointment on Friday", NOW); assert.deepEqual([drop.do, drop.what, drop.day.getDate()], ["drop", "Dentist", 25]);
  assert.equal(parseCalendarRequest("take lunch with Sam off my calendar", NOW).what, "Lunch with Sam");
});
test("ordinary chat is left alone", () => {
  for (const text of ["what do I have to do to renew a passport?", "what is a calendar?", "schedule", "what's the schedule for the World Cup", "how do I add a calendar in Outlook", "remind me at 5pm to call Sam", "cancel the reminder about the meeting", "move the chess piece to e4", "what do i have in common with cats", "add two and three", "am I free to use this font?", "make a plan for a meeting", "who invented the calendar?", "cancel my subscription", "when is the next election?", "write a story about an appointment", "change the subject to dogs", "book recommendations for tomorrow's flight"]) assert.equal(parseCalendarRequest(text, NOW), null, text);
  assert.ok(parseReminderCommand("remind me tomorrow at 9 about the meeting", NOW));
});
test("times are read the way people mean them", () => {
  const at = text => { const w = readWhen(text, NOW); return w ? `${show(w.start)}-${show(w.end)}` : null; };
  for (const [text, want] of Object.entries({ "today at 9": "12/22 21:00-12/22 22:00", "tomorrow at 9": "12/23 9:00-12/23 10:00", "tomorrow night at 9": "12/23 21:00-12/23 22:00", "at 11am": "12/23 11:00-12/23 12:00", "Friday from 11 to 1": "12/25 11:00-12/25 13:00", "tuesday at 5pm": "12/22 17:00-12/22 18:00", "next tuesday at 5pm": "12/29 17:00-12/29 18:00", "tonight from 10pm to 1am": "12/22 22:00-12/23 1:00", "at 17:30 for an hour and a half": "12/22 17:30-12/22 19:00", "in 2 weeks": "1/5 0:00-1/6 0:00", "2/30": null, "the 5 to 7 best ideas": null })) assert.equal(at(text), want, text);
});

const event = (title, start, end, more = {}) => ({ ...makeEvent({ title, when: { start, end, allDay: false } }, title), ...more });
const d = (day, h, m = 0) => new Date(2026, 11, day, h, m);
test("answers name the day and never let a title draw markdown", () => {
  const events = [event("Dentist", d(23, 15), d(23, 16)), event("Call [Bob](http://x)", d(23, 9), d(23, 9, 30)), { ...event("Holiday", d(23, 0), d(24, 0)), allDay: true }];
  const span = { from: dayStart(NOW, 1), to: dayStart(NOW, 2), label: "tomorrow" }, reply = lookReply(events, span, NOW);
  assert.match(reply, /^You have 3 things tomorrow:\n- all day: \*\*Holiday\*\*\n- 9 am to 9:30 am: \*\*Call \\\[Bob\\\]/); assert.match(reply, /3 pm to 4 pm: \*\*Dentist\*\*/);
  assert.equal(freeReply(events, { from: d(23, 12), to: d(23, 14), label: "tomorrow" }, NOW), "Yes, you are free tomorrow. All day: Holiday."); assert.match(freeReply(events, { from: d(23, 15), to: d(23, 16), label: "tomorrow at 3 pm", point: true }, NOW), /^No\. Tomorrow at 3 pm you have Dentist from 3 pm to 4 pm/);
  assert.equal(eventWords(events[0], NOW), "Dentist, tomorrow from 3 pm to 4 pm"); assert.deepEqual(findEvents(events, "dentist", NOW).length, 1); assert.deepEqual(findEvents(events, "the", NOW), []);
});
test("her own calendar survives a restart, and a broken one is empty", () => {
  const kept = new Map(), storage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
  const all = [event("Dentist", d(23, 15), d(23, 16)), makeEvent({ title: "Trip", place: "Rome", when: { start: dayStart(NOW, 3), end: dayStart(NOW, 5), allDay: true } }, "t")];
  assert.ok(saveOwn(all, storage)); assert.deepEqual(loadOwn(storage).map(e => ({ ...e })), all.map(e => ({ ...e }))); kept.set("athena.calendar.v1", "{"); assert.deepEqual(loadOwn(storage), []);
  assert.equal(makeEvent({ title: " ", when: { start: d(1, 1), end: d(1, 2) } }, "x"), null); assert.equal(makeEvent({ title: "x", when: { start: d(1, 2), end: d(1, 2) } }, "x"), null);
});

const batch = (body, more = {}) => ({ link: "l", calendar: "c", name: "Home", color: "#ff8800", write: true, items: [{ href: "/a.ics", etag: "\"1\"", ics: `BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${body}END:VCALENDAR\r\n` }], ...more });
const vevent = lines => `BEGIN:VEVENT\r\nUID:u1\r\nDTSTAMP:20261201T000000Z\r\n${lines.join("\r\n")}\r\nEND:VEVENT\r\n`;
test("a linked calendar is read with repeats, exceptions and other time zones", () => {
  const zone = "BEGIN:VTIMEZONE\r\nTZID:Paris\r\nBEGIN:STANDARD\r\nDTSTART:19701025T030000\r\nTZOFFSETFROM:+0200\r\nTZOFFSETTO:+0100\r\nRRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU\r\nEND:STANDARD\r\nBEGIN:DAYLIGHT\r\nDTSTART:19700329T020000\r\nTZOFFSETFROM:+0100\r\nTZOFFSETTO:+0200\r\nRRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU\r\nEND:DAYLIGHT\r\nEND:VTIMEZONE\r\n";
  const body = zone + vevent(["SUMMARY:Standup", "DTSTART;TZID=Paris:20260901T100000", "DTEND;TZID=Paris:20260901T103000", "RRULE:FREQ=WEEKLY;BYDAY=TU,TH", "EXDATE;TZID=Paris:20261224T100000"]) + vevent(["SUMMARY:Standup, late", "RECURRENCE-ID;TZID=Paris:20261229T100000", "DTSTART;TZID=Paris:20261229T120000", "DTEND;TZID=Paris:20261229T123000"]);
  const found = readBatch(batch(body), new Date("2026-12-21T00:00:00Z"), new Date("2027-01-01T00:00:00Z"));
  assert.deepEqual(found.map(e => [e.title, e.start.toISOString()]), [["Standup", "2026-12-22T09:00:00.000Z"], ["Standup, late", "2026-12-29T11:00:00.000Z"], ["Standup", "2026-12-31T09:00:00.000Z"]]); assert.match(fixedReason(found[0]), /repeats/);
  const day = readBatch(batch(vevent(["SUMMARY:Trip", "DTSTART;VALUE=DATE:20261224", "DTEND;VALUE=DATE:20261226"])), dayStart(NOW), dayStart(NOW, 7))[0]; assert.equal(day.allDay, true); assert.equal(day.start.getDate(), 24); assert.equal(day.end.getDate(), 26);
  assert.deepEqual(readBatch(batch("BEGIN:VEVENT\r\nnonsense"), dayStart(NOW), dayStart(NOW, 7)), []); assert.deepEqual(readBatch(batch(vevent(["SUMMARY:Off", "STATUS:CANCELLED", "DTSTART:20261224T100000Z", "DTEND:20261224T110000Z"])), dayStart(NOW), dayStart(NOW, 7)), []);
});
test("ZONE-NAMES-1: a zone that is only named is read as that place's time, in Windows' words and in any other", () => {
  const at = (zone, more = []) => readBatch(batch(vevent(["SUMMARY:Call", `DTSTART;TZID=${zone}:20260701T090000`, "DURATION:PT30M", ...more])), new Date("2026-07-01T00:00:00Z"), new Date("2027-01-31T00:00:00Z")).map(e => e.start.toISOString().slice(0, 16));
  assert.deepEqual(at("America/New_York"), ["2026-07-01T13:00"]); assert.deepEqual(at("Eastern Standard Time"), ["2026-07-01T13:00"]); assert.deepEqual(at("\"Tokyo Standard Time\""), ["2026-07-01T00:00"]);
  assert.deepEqual(at("/example.org/20260101_1/Europe/Berlin"), ["2026-07-01T07:00"]); assert.deepEqual(at("India Standard Time"), ["2026-07-01T03:30"]);
  // One that repeats keeps its hour there when the clocks change.
  assert.deepEqual(at("Europe/London", ["RRULE:FREQ=MONTHLY;COUNT=5"]), ["2026-07-01T08:00", "2026-08-01T08:00", "2026-09-01T08:00", "2026-10-01T08:00", "2026-11-01T09:00"]);
  // A name nobody knows: the time here, as before.
  assert.deepEqual(at("Customized Time Zone"), [new Date(2026, 6, 1, 9).toISOString().slice(0, 16)]);
});
test("a new event and a moved one are whole files, and what else was in it stays", () => {
  const made = newFile(event("Lunch; with, Sam\nand Ann", d(24, 12), d(24, 13), { place: "Joe's" }), "uid-1", NOW), back = readBatch({ ...batch(""), items: [{ href: "/n.ics", etag: "\"1\"", ics: made }] }, dayStart(NOW), dayStart(NOW, 7))[0];
  assert.deepEqual([back.title, back.place, show(back.start), show(back.end)], ["Lunch; with, Sam and Ann", "Joe's", "12/24 12:00", "12/24 13:00"]); assert.ok(made.startsWith("BEGIN:VCALENDAR\r\n") && !/[^\r]\n/.test(made)); assert.doesNotMatch(made, /ATTENDEE|ORGANIZER/);
  const old = readBatch(batch(vevent(["SUMMARY:Dentist", "DESCRIPTION:Bring the card", "SEQUENCE:2", "DTSTART:20261224T150000Z", "DURATION:PT45M"])), dayStart(NOW), dayStart(NOW, 7))[0], to = movedTo(old, { start: dayStart(NOW, 6), end: dayStart(NOW, 7), dayOnly: true });
  assert.equal(to.end - to.start, 45 * 60000); assert.equal(to.start.getHours(), old.start.getHours()); const moved = movedFile(old, to, NOW); assert.match(moved, /Bring the card/); assert.match(moved, /SEQUENCE:3/); assert.doesNotMatch(moved, /DURATION/);
  assert.match(fixedReason({ ...old, guests: true }), /guests/); assert.match(fixedReason({ ...old, write: false }), /only be read/); assert.equal(fixedReason(old), "");
});
test("notices come before what starts, with names the native side accepts", () => {
  const list = eventNotices([event("Dentist", d(22, 15), d(22, 16)), event("Now", d(22, 13, 10), d(22, 14)), { ...event("Trip", d(23, 0), d(24, 0)), allDay: true }], { now: NOW });
  assert.deepEqual(list.map(({ text, dueMs, event }) => [text, dueMs, event]), [["Dentist at 3 pm", d(22, 14, 45).getTime(), true]]); assert.match(list[0].id, /^[a-z0-9]{3,32}$/); assert.deepEqual(eventNotices([], { now: NOW, lead: 0 }), []); assert.equal(timeWords(event("x", d(22, 23), d(23, 1))), "11 pm to Wednesday 1 am");
});

test("CALENDAR-3: delete the dentist, and actually it's Friday", () => {
  const now = new Date(2026, 11, 23, 10), dentist = { id: "a", title: "Dentist", start: new Date(2026, 11, 24, 15), end: new Date(2026, 11, 24, 16), allDay: false, source: "own" }, read = (text, just = dentist) => parseCalendarFollow(text, now, [dentist], just);
  for (const text of ["actually its friday", "no, friday", "actually make it friday", "it's friday"]) { const got = read(text); assert.equal(got?.do, "move", text); assert.deepEqual([movedTo(dentist, got.when).start, movedTo(dentist, got.when).end], [new Date(2026, 11, 25, 15), new Date(2026, 11, 25, 16)], text); }
  assert.deepEqual(movedTo(dentist, read("make it 4pm").when).start, new Date(2026, 11, 24, 16));
  for (const text of ["cancel it", "delete that", "nvm"]) assert.equal(read(text)?.do, "drop", text);
  for (const text of ["thanks", "its cold on friday", "what about friday", "remove milk from my shopping list"]) assert.equal(read(text), null, text);
  // Later on, only a name that is on the calendar counts.
  assert.deepEqual(read("delete the dentist", null), { do: "drop", what: "Dentist", day: null });
  for (const text of ["actually its friday", "cancel it", "delete the file", "cancel my gym membership", "delete the dentist reminder"]) assert.equal(read(text, null), null, text);
});

// CAL-SHARED-1: entries that share an hour stand side by side. In a week of seven columns two of them left
// about 50 px for words each, so the week showed "Lun…" and "Call …".
test("entries that share an hour get more room for words, and the whole name on request", async () => {
  const { lanes } = await import("../ui/calendar-view.mjs"), at = (h, m = 0) => new Date(2026, 11, 23, h, m);
  const lunch = { start: at(12), end: at(13, 15) }, call = { start: at(12, 30), end: at(13) }, concert = { start: at(20), end: at(22, 30) };
  assert.deepEqual(lanes([lunch, call, concert]).map(([event, lane, of]) => [event === lunch ? "lunch" : event === call ? "call" : "concert", lane, of]), [["lunch", 0, 2], ["call", 1, 2], ["concert", 0, 1]]);
  const read = name => readFileSync(new URL(`../ui/${name}`, import.meta.url), "utf8"), view = read("calendar-view.mjs"), css = read("calendar.css");
  assert.match(view, /if \(of > 1\) block\.dataset\.lanes = String\(of\);/, "the view says which entries stand side by side");
  assert.match(css, /dialog\.pulse\.calendar button\.cal-event\[data-lanes\] \{padding-left:calc\(6\*var\(--a-px\)\);padding-right:calc\(3\*var\(--a-px\)\)\}/, "less of their width goes to the edges");
  // The whole name and time stand beside a cut entry under the mouse or the keyboard's focus, and never take a press.
  assert.match(view, /cut = name\.scrollWidth > name\.clientWidth \+ 1 \|\| name\.scrollHeight > name\.clientHeight \+ 1 \|\| time\.offsetLeft >= block\.clientWidth \|\| block\.dataset\.short === "true";\s*if \(!cut\) return;/);
  assert.match(view, /if \(event\.pointerType === "mouse"\) tell\(/, "not on a touch, where a tap opens the entry"); assert.match(view, /block\?\.matches\(":focus-visible"\)\) tell\(block\)/);
  assert.match(css, /\.cal-tip \{[^}]*pointer-events:none/); assert.match(view, /tip\.setAttribute\("aria-hidden", "true"\)/, "a screen reader has the words in the entry already");
});
test("CAL-WHOLE-1: entries that share an hour leave each other's names in sight", async () => {
  const { cascade } = await import("../ui/calendar-view.mjs"), at = (h, m = 0) => new Date(2026, 11, 23, h, m), entry = (name, start, end) => ({ name, start, end });
  const show = parts => Object.fromEntries(cascade(parts).map(({ part, left, width, of, room }) => [part.name, [left, width, of, room].map(n => Math.round(n * 100) / 100)]));
  assert.deepEqual(show([entry("alone", at(9), at(10))]), { alone: [0, 1, 1, 60] });
  // Half an hour later: a little inward, and the first keeps the half hour above it for its words.
  assert.deepEqual(show([entry("lunch", at(12), at(13)), entry("call", at(12, 30), at(13, 30)), entry("club", at(19), at(20))]), { lunch: [0, 1, 2, 30], call: [.14, .86, 2, 60], club: [0, 1, 1, 60] });
  // At the same time, or minutes later: side by side, because one would hide the other's name.
  assert.deepEqual(show([entry("swim", at(16), at(17)), entry("school", at(16, 15), at(17))]), { swim: [0, .5, 2, 60], school: [.5, .5, 2, 45] });
  // A long shift is no reason to squeeze what lies in it, and what does not touch lies equally far in.
  assert.deepEqual(show([entry("shift", at(9), at(17)), entry("haircut", at(13), at(14)), entry("vet", at(15), at(15, 30))]), { shift: [0, 1, 2, 240], haircut: [.14, .86, 2, 60], vet: [.14, .86, 2, 30] });
  // However many begin one after another, each still has a width of its own and time above the next.
  const many = cascade(Array.from({ length: 7 }, (_, i) => entry(String(i), at(9, i * 30), at(18)))); assert.ok(many.every(each => each.width > .6 && each.room >= 30 && each.left + each.width < 1.001));
});

