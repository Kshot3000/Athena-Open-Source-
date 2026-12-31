// REMINDERS-1: the Reminders window. What a typed line fills in, and that the
// form makes the same command as the chat.
import test from "node:test";
import assert from "node:assert/strict";
import { IDEAS, byDay, commandOf, dateOf, fieldsOf, firstOffer, readLine, soonOf, whenOf } from "../ui/reminders-view.mjs";
import { whenWords } from "../ui/routines.mjs";

const NOW = new Date(2026, 11, 22, 19, 12, 30);   // a Tuesday evening

test("a line fills in the day, the time and how often", () => {
  const read = line => { const r = readLine(line, NOW); return r && [r.text, fieldsOf(r.due).day, fieldsOf(r.due).time, r.repeat]; };
  assert.deepEqual(read("Call mum tomorrow at 5"), ["Call mum", "2026-12-23", "17:00", ""]);
  assert.deepEqual(read("remind me to call mum tomorrow at 5pm"), ["call mum", "2026-12-23", "17:00", ""]);
  assert.deepEqual(read("dentist on Friday at 9:30"), ["dentist", "2026-12-25", "09:30", ""]);
  assert.deepEqual(read("in 20 minutes check the oven"), ["check the oven", "2026-12-22", "19:32", ""]);
  assert.deepEqual(read("take my pills every day at 8"), ["take my pills", "2026-12-23", "08:00", "daily"]);
  assert.deepEqual(read("every weekday at 7 stretch"), ["stretch", "2026-12-23", "07:00", "weekdays"]);
  assert.deepEqual(read("water the plants every Sunday at 10am"), ["water the plants", "2026-12-27", "10:00", "weekly"]);
  for (const line of ["buy milk", "", "the 5 pillars", "every day"]) assert.equal(read(line), null, line);
  // REPEAT-1: what repeats in other ways, and a day that is missing is a field of the form.
  assert.deepEqual(read("put out the recycling every other thursday at 7"), ["put out the recycling", "2026-12-24", "07:00", "week2"]);
  assert.deepEqual(read("pay the rent on the 1st of every month"), ["pay the rent", "2027-01-01", "09:00", "month"]);
  assert.deepEqual(read("pay the rent every month"), ["pay the rent", "2026-12-23", "09:00", "month"]);
  assert.deepEqual(read("call Mia every year on march 3"), ["call Mia", "2027-03-03", "09:00", "year"]);
  // What no choice of the form says keeps its whole meaning.
  for (const [line, day, time, when] of [["drink water every 2 hours", "2026-12-22", "21:00", "every 2 hours from 9:00 am to 9:00 pm"], ["work out mondays and thursdays at 6", "2026-12-24", "18:00", "every Monday and Thursday at 6:00 pm"], ["send invoices on the last day of every month", "2026-12-31", "09:00", null], ["send invoices on the last friday of every month", "2026-12-25", "09:00", "on the last Friday of every month at 9:00 am"], ["take my pills every day at 8 for 10 days", "2026-12-23", "08:00", "every day at 8:00 am"]]) {
    const r = readLine(line, NOW); assert.deepEqual([fieldsOf(r.due).day, fieldsOf(r.due).time, r.repeat], [day, time, when ? "own" : "month"], line); if (when) assert.equal(whenWords(r.command), when, line);
  }
});

test("the form offers a full hour that is still to come", () => {
  assert.deepEqual(fieldsOf(firstOffer(NOW)), { day: "2026-12-22", time: "20:00" });
  assert.deepEqual(fieldsOf(firstOffer(new Date(2026, 11, 31, 23, 40))), { day: "2027-01-01", time: "09:00" }); assert.deepEqual(fieldsOf(firstOffer(new Date(2026, 11, 31, 21, 10))), { day: "2027-01-01", time: "09:00" }); assert.deepEqual(fieldsOf(firstOffer(new Date(2026, 11, 31, 2, 0))), { day: "2026-12-31", time: "09:00" });
  assert.equal(dateOf("", "10:00"), null);
  assert.equal(dateOf("2026-12-24", ""), null);
});

test("the form makes the command the chat makes", () => {
  const form = { text: "stretch", day: "2026-12-27", time: "10:30" };
  assert.deepEqual(commandOf({ ...form, repeat: "" }), { action: "set", text: "stretch", due: new Date(2026, 11, 27, 10, 30) });
  assert.deepEqual(commandOf({ ...form, repeat: "daily" }).days, [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(commandOf({ ...form, repeat: "weekdays" }).days, [1, 2, 3, 4, 5]);
  const weekly = commandOf({ ...form, repeat: "weekly" });
  assert.deepEqual([weekly.action, weekly.kind, weekly.days, weekly.times], ["add", "say", [0], [630]]);
  assert.deepEqual(commandOf({ ...form, day: "", repeat: "weekly" }).times, []);
  assert.deepEqual([commandOf({ ...form, repeat: "week2" }), commandOf({ ...form, repeat: "month" }), commandOf({ ...form, repeat: "year" })].map(c => [whenWords(c), c.from]), [["every other Sunday at 10:30 am", "2026-12-27"], ["on the 27th of every month at 10:30 am", "2026-12-27"], ["every year on December 27 at 10:30 am", "2026-12-27"]]);
  // A first day further on is kept: the form showed it.
  assert.equal(commandOf({ ...form, repeat: "daily" }, NOW).from, "2026-12-27"); assert.equal(commandOf({ ...form, repeat: "weekly" }, NOW).from, undefined);
});

test("a day is named the way people name it", () => {
  assert.equal(whenOf(new Date(2026, 11, 22, 21, 0), NOW, "en-US"), "Today, 9:00 PM");
  assert.equal(whenOf(new Date(2026, 11, 23, 0, 5), NOW, "en-US"), "Tomorrow, 12:05 AM");
  assert.equal(whenOf(new Date(2026, 11, 25, 9, 30), NOW, "en-US"), "Friday, 9:30 AM");
  assert.equal(whenOf(new Date(2027, 0, 5, 9, 0), NOW, "en-US"), "Tuesday, January 5, 9:00 AM");
  assert.equal(whenOf(new Date(2026, 11, 23, 17, 0), NOW, "de-DE"), "Morgen, 17:00");
});

test("reminders stand under their day, in their order", () => {
  const at = (day, hour) => ({ due: new Date(2026, 11, day, hour).toISOString() }), all = [at(22, 21), at(23, 9), at(23, 17), at(29, 9)];
  assert.deepEqual(byDay(all, NOW, "en-US"), [["Today", [all[0]]], ["Tomorrow", [all[1], all[2]]], ["Tuesday, December 29", [all[3]]]]);
  assert.deepEqual(byDay([], NOW), []);
});

test("the next one says how far off it is, while that is near", () => {
  const soon = (minutes, locale = "en-US") => soonOf(new Date(NOW.getTime() + minutes * 60_000), NOW, locale);
  assert.deepEqual([soon(.2), soon(40), soon(89), soon(90), soon(300), soon(720)], ["In 1 minute", "In 40 minutes", "In 89 minutes", "In 2 hours", "In 5 hours", "In 12 hours"]);
  assert.equal(soon(40, "de-DE"), "In 40 Minuten");
  for (const minutes of [0, -5, 721]) assert.equal(soon(minutes), "", `${minutes}`);
});

test("every idea of the empty window can be read, at any hour", () => {
  for (let hour = 0; hour < 24; hour++) for (const idea of IDEAS) {
    const now = new Date(2026, 11, 22, hour, 40), read = readLine(idea.join(" "), now);
    assert.ok(read && read.due > now && read.text === idea[0] && !read.command, `${idea} at ${hour}`);
  }
});
