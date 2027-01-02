// FULL-TOOLS-1: tools with months of things in them. What is asked for is all there, in lines one can read.
import assert from "node:assert/strict";
import test from "node:test";
import { REMINDER_LIMITS, dueLabel, planReminder } from "../ui/athena-reminders.mjs";
import { createBills, dateOf } from "../ui/bills-logic.mjs";
import { billsDue, nameOf, readBill } from "../ui/bills-source.mjs";
import { answerBill, parseBillRequest } from "../ui/bills-talk.mjs";
import { aboutReply } from "../ui/calendar-talk.mjs";
import { findEvents, lookReply, makeEvent } from "../ui/calendar-source.mjs";
import { dueWords } from "../ui/due-words.mjs";
import { dueReply } from "../ui/reminder-day.mjs";
import { they } from "../ui/invoice-talk.mjs";
import { answerTrack, createTrack, parseTrackRequest } from "../ui/track.mjs";

const NOW = new Date(2026, 11, 31, 10), at = (day, hour) => new Date(2027, 0, day, hour);
const event = (title, day, hour) => makeEvent({ title, when: { start: at(day, hour), end: at(day, hour + 1) } }, `${title}-${day}-${hour}`);

test("a bill keeps the name it was given", () => {
  for (const [said, name, cents] of [["daycare is 320 a week", "Daycare", 32000], ["property tax is 4800 a year", "Property tax", 480000], ["hoa is 210 every 3 months", "HOA", 21000], ["icloud is 2.99 a month", "iCloud", 299], ["amazon prime is 139 a year", "Amazon Prime", 13900]]) {
    const bill = readBill(said, { now: NOW }); assert.equal(bill.name, name, said); assert.equal(bill.cents, cents, said);
  }
  assert.equal(nameOf("the youtube tv bill"), "YouTube TV");
});
test("a price beside a date is not the date", () => {
  const bill = readBill("property tax 4800 october 15 every year", { now: NOW }); assert.equal(bill.cents, 480000); 
  assert.equal(dateOf(bill.first).getDate(), 15); assert.equal(dateOf(bill.first).getMonth(), 9);
});
test("she holds sixty reminders, and says the day as people do", () => {
  const held = Array.from({ length: 30 }, (_, n) => ({ id: `r${n}`, text: `thing ${n}`, due: at(2 + n % 20, 9).toISOString(), set: NOW.toISOString() }));
  const plan = planReminder(held, { action: "set", text: "one more", due: at(3, 9) }, { now: NOW }); assert.ok(plan.ok, plan.reply); assert.equal(REMINDER_LIMITS.maxOpen, 60);
  assert.equal(dueLabel(at(8, 9), NOW), "Friday, January 8 at 9:00 am");
  for (const [code, want] of [["es", "el viernes 8 de enero"], ["fr", "le vendredi 8 janvier"], ["de", "am Freitag, 8. Januar"]]) assert.ok(dueWords("Friday, January 8 at 9:00 am", code).startsWith(want), code);
});
test("my next dentist appointment is one appointment", () => {
  const events = [event("Dentist", 10, 10), event("Dentist", 20, 11), event("Dentist", 30, 12), event("Next door party", 5, 18)];
  const found = findEvents(events, "Next dentist", NOW); assert.equal(found.length, 3);
  const told = aboutReply(found, { tell: "when", what: "Next dentist" }, NOW); assert.match(told, /^Dentist, on Sunday, January 10.* There are 2 more after it\.$/);
  assert.equal(findEvents(events, "next door party", NOW).length, 1);
  assert.match(aboutReply([], { tell: "when", what: "next haircut" }, NOW), /“haircut”/);
});
test("a full week names each day once", () => {
  const events = [4, 4, 4, 5, 5, 6, 8].map((day, n) => event(`Visit ${n}`, day, 9 + n)), told = lookReply(events, { from: at(4, 0), to: at(11, 0), label: "next week" }, NOW);
  assert.equal(told.match(/\*\*Monday\*\*/g)?.length, 1); assert.equal(told.match(/^- /gm).length, 7); assert.ok(!told.includes("2027"), told);
});

const shelf = count => { const bills = createBills({ now: () => NOW }); for (let n = 0; n < count; n++) assert.ok(bills.add({ name: `Bill ${n}`, cents: 1000 + n, every: "month", first: billsDay(1 + n) })); return bills; };
const billsDay = ahead => Math.round((Date.UTC(2026, 11, 31) - Date.UTC(1970, 0, 1)) / 864e5) + ahead;
test("what bills do I have names every one", () => {
  const bills = shelf(20), told = answerBill(parseBillRequest("what bills do i have", bills, NOW), bills).text;
  assert.equal(told.match(/^- Bill /gm)?.length, 20, told); assert.ok(!/more bills/.test(told));
});
test("what is due this week holds the bills, without those that pay themselves", () => {
  const bills = createBills({ now: () => NOW }); bills.add({ name: "Rent", cents: 150000, every: "month", first: billsDay(1) }); bills.add({ name: "Netflix", cents: 1549, every: "month", first: billsDay(1), auto: true }); bills.add({ name: "Water", cents: 6300, every: "month", first: billsDay(20) });
  const span = { from: new Date(2026, 11, 31), to: at(4, 0), label: "this week" }, owed = billsDue(bills, span, NOW); assert.deepEqual(owed.map(({ name, cost }) => [name, cost]), [["Rent", "$1,500.00"]]);
  const told = dueReply({ rows: [], events: [], bills: owed, span, now: NOW }); assert.match(told, /Rent, \$1,500\.00/); assert.match(told, /\(bill\)/);
  assert.deepEqual(billsDue(createBills({ now: () => NOW }), span, NOW), []);
});
test("twelve unpaid invoices are twelve lines, the oldest first", () => {
  const open = Array.from({ length: 12 }, (_, n) => ({ n, lines: [{ many: "1", each: "5" }] })), told = they(open, { book: { isLate: one => one.n > 1 }, cash: one => `$${one.n}`, called: one => `Bob ${one.n}`, words: text => text });
  const lines = told.trim().split("\n"); assert.equal(lines.length, 12); assert.equal(lines[0], "- Bob 11, $11, late"); assert.equal(lines.at(-1), "- Bob 0, $0");
});
test("how's my blood pressure is answered from what was written down", () => {
  const kept = new Map(), book = createTrack({ storage: () => ({ getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) }), now: () => NOW.getTime() });
  const say = text => { const wish = parseTrackRequest(text, NOW, { book }); return wish && answerTrack(wish, book, { now: NOW })?.reply; };
  assert.equal(say("how's my blood pressure") ?? null, null);
  for (const [high, low] of [[120, 80], [130, 84]]) book.add([{ kind: "pressure", value: high, low, value2: low, unit: "", text: "", at: +NOW }]);
  for (const text of ["how's my blood pressure", "how has my blood pressure been lately"]) assert.match(say(text) ?? "", /on average|\d/, text);
});
