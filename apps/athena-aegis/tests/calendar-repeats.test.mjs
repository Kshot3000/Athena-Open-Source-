// CALENDAR-REPEATS-1: "soccer practice every tuesday at 5" comes back every Tuesday.
import test from "node:test";
import assert from "node:assert/strict";
import { everyWords, moveAll, nextOnes, readEvery, ruleKind, ruleLine, simpleRule, spread, tidyRule } from "../ui/calendar-repeats.mjs";
import { createCalendarBook } from "../ui/calendar-book.mjs";
import { eventNotices, eventWords, loadOwn, lookReply, makeEvent, parseCalendarFollow, parseCalendarRequest, saveOwn } from "../ui/calendar-source.mjs";
import { newFile, readBatch } from "../ui/calendar-files.mjs";

const NOW = new Date(2026, 11, 22, 13, 5); // a Tuesday
const asked = text => { const r = parseCalendarRequest(text, NOW); return r?.do === "add" && r.when ? makeEvent(r, "x") : null; };
const days = (event, many = 3) => nextOnes(event, NOW, many).map(one => `${one.start.getMonth() + 1}/${one.start.getDate()}${one.allDay ? "" : ` ${one.start.getHours()}`}`).join(", ");
const kept = () => { const all = new Map(); return { getItem: key => all.get(key) ?? null, setItem: (key, value) => all.set(key, value) }; };

test("what comes back is read the way people say it", () => {
  for (const [text, words, next] of [
    ["add soccer practice every tuesday at 5 to my calendar", "Soccer practice, every Tuesday from 5 pm to 6 pm", "12/22 17, 12/29 17, 1/5 17"], ["put trash day on my calendar every thursday", "Trash day, every Thursday", "12/24, 12/31, 1/7"],
    ["add piano to my calendar every tues and thurs at 4 until june", "Piano, every Tuesday and Thursday from 4 pm to 5 pm until May 31, 2027", "12/22 16, 12/24 16, 12/29 16"], ["add dance class every other friday at 6 for 10 weeks to my calendar", "Dance class, every other Friday from 6 pm to 7 pm until March 4, 2027", "12/25 18, 1/8 18, 1/22 18"],
    ["put book club on my calendar the first thursday of every month at 7", "Book club, on the first Thursday of every month from 7 pm to 8 pm", "1/7 19, 2/4 19, 3/4 19"], ["put pay rent on my calendar on the 1st of every month", "Pay rent, on the 1st of every month", "1/1, 2/1, 3/1"], ["add car payment to my calendar every 31st", "Car payment, on the last day of every month", "12/31, 1/31, 2/28"],
    ["add moms birthday to my calendar march 3", "Mom's birthday, every year on March 3", "3/3, 3/3, 3/3"], ["put gym on calendar every weekday at 6 am", "Gym, every weekday from 6 am to 7 am", "12/23 6, 12/24 6, 12/25 6"], ["add kids with dad every other weekend to my calendar", "Kids with dad, every other week on Saturday and Sunday", "12/26, 12/27, 1/9"],
    ["add piano lesson every friday in march at 5 to my calendar", "Piano lesson, every Friday from 5 pm to 6 pm until March 31, 2027", "3/5 17, 3/12 17, 3/19 17"], ["add church every sunday 10-11:30 to calendar", "Church, every Sunday from 10 am to 11:30 am", "12/27 10, 1/3 10, 1/10 10"], ["put movie night on the calendar every friday at 7", "Movie night, every Friday from 7 pm to 8 pm", "12/25 19, 1/1 19, 1/8 19"],
    ["add standup every tuesday at 9 to my calendar", "Standup, every Tuesday from 9 am to 10 am", "12/29 9, 1/5 9, 1/12 9"],
  ]) { const event = asked(text); assert.equal(event && eventWords(event, NOW), words, text); assert.equal(days(event), next, text); }
  // How often, but not when: she asks.
  assert.equal(parseCalendarRequest("add dentist every 6 months to calendar", NOW).when, null);
  for (const text of ["add dentist friday at 3 to my calendar", "put birthday party on my calendar saturday at 2", "add dinner for moms birthday friday at 7 to my calendar"]) assert.equal(asked(text).every, undefined, text);
  for (const text of ["everyone is coming friday", "what day is trash day", "practice at 5 on tuesday"]) assert.equal(readEvery(text, NOW), null, text);
});

test("right after she put it there, a few words make it repeat, end or go", () => {
  const once = makeEvent({ title: "Soccer", when: { start: new Date(2026, 11, 26, 10), end: new Date(2026, 11, 26, 11, 30) } }, "s"), then = (text, just = once) => { const r = parseCalendarFollow(text, NOW, [just], just); return r?.do === "repeat" ? eventWords(makeEvent({ ...r, title: just.title }, just.id), NOW) : r?.do ?? null; };
  for (const [text, words] of [["n every saturday after that", "Soccer, every Saturday from 10 am to 11:30 am"], ["make it weekly", "Soccer, every Saturday from 10 am to 11:30 am"], ["repeat that every other week until june", "Soccer, every other Saturday from 10 am to 11:30 am until May 31, 2027"], ["and every tuesday at 5", "Soccer, every Tuesday from 5 pm to 6:30 pm"], ["cancel that", "drop"], ["actually its sunday", "move"], ["thanks", null], ["every time i go there its closed", null]]) assert.equal(then(text), words, text);
  const row = asked("add soccer every tuesday at 5 to my calendar"); assert.equal(then("only till june", row), "Soccer, every Tuesday from 5 pm to 6 pm until May 31, 2027"); assert.equal(then("for 8 weeks", row), "Soccer, every Tuesday from 5 pm to 6 pm until February 15, 2027"); assert.equal(then("until may 4", once), null);
  const all = spread(row, NOW, new Date(2027, 2, 1)), drop = text => parseCalendarFollow(text, NOW, all, null);
  assert.equal(drop("skip soccer next tuesday").day.getDate(), 29); assert.equal(drop("cancel all soccer").all, true); assert.equal(drop("no soccer on tuesday").what, "Soccer"); assert.equal(drop("no soccer"), null);
});

test("a row keeps its hour when the clocks change, and its days in short months", () => {
  const at = (year, month, day, hour) => ({ start: new Date(year, month, day, hour), end: new Date(year, month, day, hour + 1), allDay: false });
  const weekly = makeEvent({ title: "x", when: at(2026, 9, 1, 17), every: { unit: "week", days: [4] } }, "x"); assert.ok(spread(weekly, new Date(2026, 9, 1), new Date(2027, 5, 1)).every(one => one.start.getHours() === 17 && one.end.getHours() === 18 && one.start.getDay() === 4));
  const last = makeEvent({ title: "x", when: at(2027, 0, 31, 9), every: { unit: "month", on: 31 } }, "x"); assert.deepEqual(spread(last, new Date(2027, 0, 1), new Date(2027, 6, 1)).map(one => one.start.getDate()), [31, 28, 31, 30, 31, 30]);
  const friday = makeEvent({ title: "x", when: at(2027, 0, 29, 9), every: { unit: "month", nth: -1, days: [5] } }, "x"); assert.deepEqual(spread(friday, new Date(2027, 0, 1), new Date(2027, 5, 1)).map(one => one.start.getDate()), [29, 26, 26, 30, 28]);
  // A window years later starts there, and gives the same days as counting from the first.
  for (const every of [{ unit: "day", step: 3 }, { unit: "week", step: 2, days: [1, 5] }, { unit: "month", step: 5, on: 30 }, { unit: "year", step: 1 }]) { const event = makeEvent({ title: "x", when: at(2024, 1, 29, 8), every }, "x"), from = new Date(2027, 1, 10), to = new Date(2028, 3, 1), whole = spread(event, new Date(2024, 0, 1), to, 5000).filter(one => one.end > from).map(one => +one.start); assert.deepEqual(spread(event, from, to, 5000).map(one => +one.start), whole, JSON.stringify(every)); assert.ok(whole.length); }
  assert.equal(tidyRule({ unit: "week" }), null); assert.equal(tidyRule({ unit: "month", on: 40 }), null); assert.equal(tidyRule({ unit: "hour" }), null);
});

const makeBook = () => { const storage = kept(); let id = 0; return { storage, book: createCalendarBook({ storage: () => storage, now: () => NOW, id: () => `n${++id}`, native: () => false, call: async () => [], changed() {} }) }; };
test("one day of a row can be taken out or moved, and so can all of them", async () => {
  const { storage, book } = makeBook(), row = asked("add soccer every tuesday at 5 to my calendar"); await book.commit(book.prepare({ kind: "add", title: row.title, when: row, every: row.every }));
  const list = () => book.events(new Date(2026, 11, 22), new Date(2027, 0, 13)).map(one => `${one.start.getDate()} ${one.start.getHours()}`); assert.deepEqual(list(), ["22 17", "29 17", "5 17", "12 17"]);
  const [, second] = book.events(NOW), out = book.prepare({ kind: "drop", event: second }); assert.equal(out.one, true); assert.match(await book.commit(out), /^Removed: Soccer, on Tuesday, December 29 from 5 pm/); assert.deepEqual(list(), ["22 17", "5 17", "12 17"]);
  const third = book.events(NOW)[1], when = { start: new Date(2027, 0, 6, 16), end: new Date(2027, 0, 6, 17), allDay: false }; await book.commit(book.prepare({ kind: "move", event: third, when })); assert.deepEqual(list(), ["22 17", "6 16", "12 17"]); assert.equal(book.own.length, 2);
  // It is all still there after a restart, the day that was taken out too.
  assert.deepEqual(loadOwn(storage).map(e => ({ ...e })), book.own.map(e => ({ ...e })));
  const next = book.events(NOW).find(one => one.every); await book.commit(book.prepare({ kind: "move", event: next, all: true, when: { start: new Date(2026, 11, 24, 18), end: new Date(2026, 11, 24, 19), allDay: false } })); assert.deepEqual(list(), ["24 18", "6 16"], "the days taken out move along");
  const again = book.own.find(e => e.every); await book.commit(book.prepare({ kind: "drop", event: again })); assert.deepEqual(book.own.map(e => e.start.getDate()), [6]);
  await assert.rejects(book.commit(book.prepare({ kind: "drop", event: next, all: true })), /no longer there/);
});
test("a row whose last day is taken out is gone, and one can stop repeating", async () => {
  const { book } = makeBook(), short = asked("add soccer every tuesday at 5 until december 24 to my calendar"); await book.commit(book.prepare({ kind: "add", title: "Soccer", when: short, every: short.every })); await book.commit(book.prepare({ kind: "drop", event: book.events(NOW)[0] })); assert.equal(book.own.length, 0);
  const row = asked("add soccer every tuesday at 5 to my calendar"); await book.commit(book.prepare({ kind: "add", title: "Soccer", when: row, every: row.every })); await book.commit(book.prepare({ kind: "move", event: book.own[0], when: row, every: null })); assert.equal(book.own[0].every, undefined); assert.equal(book.events(NOW).length, 1);
  await book.commit(book.prepare({ kind: "move", event: book.own[0], when: row, every: simpleRule("month", row.start) })); assert.equal(ruleKind(book.own[0]), "month");
});
test("answers and notices take each day by itself", () => {
  const row = asked("add soccer every tuesday at 5 to my calendar"), ones = spread(row, NOW, new Date(2027, 0, 13)); assert.match(lookReply(ones, { from: NOW, to: new Date(2027, 0, 13), label: "soon" }, NOW), /^You have 4 things soon:\n- Today, 5 pm to 6 pm: \*\*Soccer\*\*/);
  const notices = eventNotices(ones, { now: NOW }); assert.equal(notices.length, 2); assert.equal(new Set(notices.map(n => n.id)).size, 2);
  const moved = moveAll(row, ones[1], { start: new Date(2026, 11, 30, 18), end: new Date(2026, 11, 30, 19), allDay: false }); assert.equal(everyWords(moved), "every Wednesday"); assert.equal(moved.start.getDate(), 23);
});
test("in a linked calendar the row is written as every calendar reads it", () => {
  for (const text of ["add soccer every tuesday at 5 to my calendar", "add dance every other friday at 6 for 10 weeks to my calendar", "add rent to my calendar on the 31st of every month", "add book club every first thursday at 7 to my calendar", "add moms birthday to my calendar march 3", "add trash to my calendar every thursday until march 1", "add piano every tues and thurs at 4 until june to my calendar"]) {
    const event = asked(text), ics = newFile(event, "uid", NOW), to = new Date(2028, 5, 1), back = readBatch({ link: "l", calendar: "c", name: "Home", color: "", write: true, items: [{ href: "/a", etag: "1", ics }] }, NOW, to);
    assert.ok(ics.includes("RRULE:"), text); assert.deepEqual(back.map(one => [+one.start, +one.end, one.allDay]), spread(event, NOW, to).map(one => [+one.start, +one.end, one.allDay]), `${text}: ${ruleLine(event)}`); assert.equal(back[0].repeats, true);
  }
});

test("the book as a whole is made once and follows every change", async () => {
  const { book } = makeBook(), add = (title, day) => book.commit(book.prepare({ kind: "add", title, when: { start: new Date(2026, 11, day, 10), end: new Date(2026, 11, day, 11), allDay: false } }));
  await add("Dentist", 28); const was = book.events(); assert.equal(was.length, 1); was.length = 0; assert.equal(book.events().length, 1, "what somebody does with their copy stays there");
  await add("Bank", 27); assert.deepEqual(book.events().map(one => one.title), ["Bank", "Dentist"]); await book.commit(book.prepare({ kind: "drop", event: book.events()[0] })); assert.deepEqual(book.events().map(one => one.title), ["Dentist"]); book.forget(); assert.deepEqual(book.events(), []);
});
