// BY-HAND-1: what people type into a field, and days written in figures, are read for what they are.
import assert from "node:assert/strict";
import test from "node:test";
import { parseReminderCommand } from "../ui/athena-reminders.mjs";
import { parseBillRequest } from "../ui/bills-talk.mjs";
import { readList } from "../ui/flash-source.mjs";
import { readAmount } from "../ui/invoice-sums.mjs";
import { pastedLines } from "../ui/list-words.mjs";
import { dialled } from "../ui/qr-source.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { datesHeard, datesSpelled, monthsOn } from "../ui/reminder-times.mjs";
import { readLine } from "../ui/reminders-view.mjs";
import { readLength } from "../ui/roomplan-logic.mjs";
import { parseRoutineCommand } from "../ui/routines.mjs";
import { parseTrackRequest, readQuick } from "../ui/track.mjs";
import { readOwn } from "../ui/wallcal-logic.mjs";
import { entriesOf } from "../ui/wheel-logic.mjs";

const NOW = new Date(2026, 11, 31, 10, 5), at = date => date && `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()} ${date.getHours()}:${String(date.getMinutes()).padStart(2, "0")}`;

test("a reminder comes on the day that was written in figures", () => {
  for (const [said, thing, when] of [["dentist 1/15 at 2:30", "dentist", "2027-1-15 14:30"], ["dentist 1/15", "dentist", "2027-1-15 9:00"], ["pay the irs 4/15 at 9am", "pay the irs", "2027-4-15 9:00"], ["dentist 1/4 at 3", "dentist", "2027-1-4 15:00"], ["call mom 2:30", "call mom", "2026-12-31 14:30"],
    ["oil change in 3 months", "oil change", "2027-3-31 9:00"], ["renew passport in a year", "renew passport", "2027-12-31 9:00"], ["take 1/2 a pill at 8am", "take 1/2 a pill", "2027-1-1 8:00"], ["buy 3/4 inch screws at 3", "buy 3/4 inch screws", "2026-12-31 15:00"], ["read pages 1-15 at 3", "read pages 1-15", "2026-12-31 15:00"]]) {
    const asked = parseReminderCommand(`remind me to ${said}`, NOW), typed = readLine(said, NOW); assert.deepEqual([asked.text, at(asked.due)], [thing, when], said); assert.deepEqual([typed.text, at(typed.due)], [thing, when], said);
  }
  assert.equal(parseReminderCommand("remind me to dentist 2/30 at 3", NOW).due, null); assert.equal(parseReminderCommand("remind me to read john 3:15", NOW).due, null);
  assert.equal(monthsOn("in 2 months", new Date(2026, 11, 31)), "on February 28, 2027");
});
test("a repeating reminder keeps a clock that was said without at", () => {
  for (const [said, times] of [["take meds 8pm daily", [1200]], ["take meds daily 8pm", [1200]], ["take meds 8am and 8pm every day", [480, 1200]], ["call mom sundays 4pm", [960]]]) { const got = parseRoutineCommand(`remind me to ${said}`, NOW); assert.deepEqual(got.times, times, said); assert.doesNotMatch(got.text, /\d/, said); }
  assert.match(parseRoutineCommand("remind me to watch the 5pm news every day", NOW).text, /the 5pm news/);
});
test("figures are days where a day is meant, and parts of something elsewhere", () => {
  for (const [said, meant] of [["what day is 7/4", "what day is July 4"], ["days between 1/15 and 3/1", "days between January 15 and March 1"], ["is 3/15 a sunday", "is March 15 a sunday"], ["i paid rent on 1/1", "i paid rent on January 1"], ["set an alarm for 1/15 at 6am", "set an alarm for January 15 at 6am"], ["due 4/15/27", "due April 15, 2027"]]) assert.equal(datesHeard(said), meant);
  for (const said of ["what is 7/4", "reduce it by 1/2", "on 1/2 acre of land", "from 1/4 to 1/2 inch", "convert 7/8 to decimal", "open 24/7", "for 3-5 minutes", "from 9-5", "score for 7/10", "what is 1/2 + 1/4"]) assert.equal(datesHeard(said), said);
  assert.equal(datesSpelled("dentist 5/6 at 3", { dayFirst: true }), "dentist June 5 at 3"); assert.equal(datesSpelled("dentist 15/6 at 3", { dayFirst: false }), "dentist June 15 at 3");
  assert.match(parseQuickRequest(datesHeard("what day is 7/4"), NOW).answer, /Sunday, July 4, 2027/);
  const bill = parseBillRequest("add a bill electric $80 due 1/15", null, NOW); assert.doesNotMatch(JSON.stringify(bill), /1\/15/);
});
test("under Spending the price is the price", () => {
  const read = (said, kind = "money") => readQuick(kind, said, NOW)?.map(row => `${row.kind} ${row.value} ${row.text}`.trim()).join(" + ") ?? null;
  for (const [said, kept] of [["180 lbs", "weight 180"], ["4,50 coffee", "money 4.5 coffee"], ["12,99 book", "money 12.99 book"], ["1,250 rent", "money 1250 rent"], ["2 coffees 9.50", "money 9.5 2 coffees"], ["7 eleven 12.50", "money 12.5 7 eleven"], ["50 lbs dog food 42", "money 42 50 lbs dog food"],
    ["netflix 15.49, spotify 10.99", "money 15.49 netflix + money 10.99 spotify"], ["lunch 12 and coffee 4", "money 12 lunch + money 4 coffee"], ["slept 7.5 hours", "sleep 7.5"], ["ran 3 miles", "exercise 3 run"], ["12.50 lunch", "money 12.5 lunch"], ["$1,200.50 rent", "money 1200.5 rent"], ["coffee", null], ["tip 20%", null]]) assert.equal(read(said), kept, said);
  assert.equal(at(new Date(readQuick("money", "gas 40 12/28", NOW)[0].at)).split(" ")[0], "2026-12-28");
  assert.equal(read("lunch $12", "weight"), "money 12 lunch"); assert.equal(read("slept badly 5.55", "sleep"), null);
  for (const said of ["7:30", "7h 30m", "11pm to 6:30am"]) assert.equal(readQuick("sleep", said, NOW)[0].value, 7.5, said);
  assert.equal(parseTrackRequest("i spent 12,99 on a book", NOW).rows[0].value, 12.99); assert.equal(parseTrackRequest("i slept from 11pm to 6:30am", NOW), null);
});
test("amounts as people write them on an invoice, a bill and a room", () => {
  for (const [said, kept] of [["2 1/2", "2.5"], ["2½", "2.5"], ["1.5 hours", "1.5"], ["two", "2"], ["40/hr", "40"], ["$40 an hour", "40"], ["40 dollars", "40"], ["$1,500 a month", "1500"], ["30 minutes", null], ["1k", null], ["2 or 3", null], ["12:30", null], ["abc", null], ["", ""]]) assert.equal(readAmount(said), kept, said);
  assert.equal(readAmount("2 1/2", "de-DE"), "2.5"); assert.equal(readLength("12 1/2"), readLength("12.5")); assert.equal(readLength("12 ft 6 1/2 in"), readLength("12 ft 6.5 in"));
  assert.equal(dialled("(555) 123-4567 ext 3"), "5551234567,3"); assert.equal(dialled("ext 3"), "");
});
test("a pasted list is as many things as it has lines", () => {
  assert.deepEqual(pastedLines("Shopping list:\n- [ ] flour\n- [x] brown sugar\n* salt and pepper\n1. rice\n\n☐ milk, 2%"), ["flour", "brown sugar", "salt and pepper", "rice", "milk, 2%"]); assert.deepEqual(pastedLines("7 eggs\n2 lemons"), ["7 eggs", "2 lemons"]);
  assert.deepEqual(entriesOf("1. Anna\n2. Ben"), ["Anna", "Ben"]); assert.deepEqual(entriesOf("- Anna\n* Ben"), ["Anna", "Ben"]); assert.deepEqual(entriesOf("1\n2\n3"), ["1", "2", "3"]); assert.deepEqual(entriesOf("-5\n-10"), ["-5", "-10"]);
  const sides = text => readList(text).map(({ front, back }) => `${front}=${back}`); assert.deepEqual(sides("Q: What is 2+2?\nA: 4\nQ: Capital of France?\nA: Paris"), ["What is 2+2?=4", "Capital of France?=Paris"]);
  assert.deepEqual(sides("dog\nperro\n\ncat\ngato"), ["dog=perro", "cat=gato"]); assert.deepEqual(sides("dog - perro\ncat - gato\nhouse: casa"), ["dog=perro", "cat=gato", "house=casa"]); assert.deepEqual(sides("house: casa\ndog: perro"), ["house=casa", "dog=perro"]);
  assert.equal(readOwn("7-4 Independence day", "en-US").days[0].day, 4);
});
