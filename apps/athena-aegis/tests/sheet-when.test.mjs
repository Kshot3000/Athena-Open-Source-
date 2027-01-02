// SHEET-TIMES-1: times and days as people write them, the looks of what is
// worked out from them, and how high a row with wrapped words is.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createBook, loadEngine } from "../ui/sheet-engine.mjs";
import { READY, linesIn } from "../ui/sheet-logic.mjs";
import { isClock, isDay, looksOf, writtenWhen } from "../ui/sheet-when.mjs";

await loadEngine(readFileSync(new URL("../ui/vendor/ironcalc/wasm_bg.wasm", import.meta.url)));
const US = { language: "en", region: "en-US", zone: "UTC", currency: "USD" }, GERMAN = { language: "de", region: "de-DE", zone: "UTC", currency: "EUR" };
const typed = async (how, cells) => { const book = await createBook(how), place = name => [Number(name.slice(1)), name.charCodeAt(0) - 64]; for (const [name, text] of cells) book.write(...place(name), text); return { book, at: name => book.text(...place(name)), kind: name => book.kind(...place(name)), place }; };

test("every minute of a day reads as that minute, typed, worked out or from a file", async () => {
  const book = await createBook(US); book.put(Array.from({ length: 1440 }, (_, n) => [String(n / 1440), `=${n}/1440`, String(46329 + n / 1440)])); for (const [column, look] of [[1, "h:mm"], [2, "[h]:mm"], [3, "m/d/yyyy h:mm"]]) book.look({ top: 1, bottom: 1440, left: column, right: column }, "num_fmt", look);
  for (let n = 0; n < 1440; n++) { const want = `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`; assert.deepEqual([book.text(n + 1, 1), book.text(n + 1, 2), book.text(n + 1, 3).split(" ")[1]], [want, want, want]); }
});
test("a time sheet typed by hand adds up, and the pay is money", async () => {
  const { book, at, place } = await typed(US, [["A1", "9:00"], ["B1", "5:30 pm"], ["C1", "=B1-A1"], ["A2", "8:15 AM"], ["B2", "17:45"], ["C2", "=B2-A2"], ["C3", "=SUM(C1:C2)"], ["D1", "$20.00"], ["E1", "=C1*24*D1"], ["F1", "=(B1-A1)*24"], ["G1", "=C1*2"], ["H1", "0:30"], ["H2", "=C1-H1"]]);
  assert.deepEqual(["A1", "B1", "C1", "C2", "C3", "F1", "G1", "H2"].map(at), ["9:00", "5:30 PM", "8:30", "9:30", "18:00", "8.5", "17:00", "8:00"]); assert.match(at("E1"), /^\$?170(?:\.00)?$/);
  book.sum([{ row: 4, column: 3, top: 1, bottom: 2, left: 3, right: 3 }]); assert.equal(at("C4"), "18:00", "the button as well");
  // One step for Undo, and what is written in again is read the same way.
  book.write(...place("A9"), "7am"); book.undo(); assert.equal(at("A9"), ""); book.redo(); assert.equal(at("A9"), "7:00 AM"); book.write(...place("A9"), book.content(...place("A9"))); assert.equal(at("A9"), "7:00 AM");
  const again = await createBook(US, { bytes: book.toXlsx() }); assert.deepEqual([again.text(1, 2), again.text(3, 3)], ["5:30 PM", "18:00"]);
});
test("the ready sheet for hours and pay takes 8:30 as eight and a half hours", async () => {
  for (const how of [US, GERMAN]) { const book = await createBook(how); book.ready(READY.hours, text => text); book.write(1, 2, "20"); book.write(4, 2, "8:30"); book.write(5, 2, "7"); assert.deepEqual([book.text(4, 2), book.text(11, 2)].map(text => text.replace(",", ".")), ["8.50", "15.50"]); assert.match(book.text(11, 3), /310[.,]00/); }
});
test("written days are days, and the time between them a number of days", async () => {
  const { at, kind } = await typed(US, [["A1", "Nov 3, 2026"], ["A2", "24 December 2026"], ["A3", "=A2-A1"], ["A4", "=EDATE(A1,1)"], ["A5", "=MAX(A1:A2)"], ["A6", "=A1+7"], ["A7", "Tuesday, November 3, 2026"], ["A8", "11/3/2026 2:30 PM"], ["A9", "=(A2-A1)/7"]]);
  assert.deepEqual(["A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8"].map(at), ["Nov 3, 2026", "24 December 2026", "51", "12/3/2026", "Dec 24, 2026", "Nov 10, 2026", "November 3, 2026", "11/3/2026 2:30 PM"]); assert.equal(kind("A1"), "number"); assert.match(at("A9"), /^7\.28/);
});
test("the same in German", async () => {
  const { at } = await typed(GERMAN, [["A1", "9:00"], ["B1", "17:30"], ["C1", "=B1-A1"], ["A2", "3. März 2026"], ["A3", "24. Dez. 2026"], ["A4", "=A3-A2"], ["A5", "=SUMME(C1:C1)"]]); assert.deepEqual(["C1", "A2", "A3", "A4", "A5"].map(at), ["8:30", "3.3.2026", "24.12.2026", "296", "8:30"]);
});
test("words, scores, codes and sums stay what they are", async () => {
  const how = { language: "en", looks: looksOf("en-US"), year: 2026 }; for (const text of ["Sam 3", "3:5", "16:9", "Room 12", "Feb 30", "May", "John 3:16", "25:61", "13 pm", "1/2", "100", "0900", "", "=A1", "Apt 4B", "Nov", "3:1", "may 2026", "Call at 9:00 about the car"]) assert.equal(writtenWhen(text, how), null, text);
  const { at } = await typed(US, [["A1", "$5.00"], ["A2", "=A1*3"], ["A3", "10"], ["A4", "=A3*24"], ["A5", "=A3-4"]]); assert.deepEqual(["A2", "A4", "A5"].map(at), ["$15.00", "240", "6"]);
  assert.ok(isDay("mm/dd/yyyy") && isClock("h:mm AM/PM") && isClock("[h]:mm")); for (const look of ["general", '"$"#,##0.00', "0%", '[Red]-"kg" 0', '_("$"* #,##0.00_)']) assert.ok(!isDay(look) && !isClock(look), look);
});
test("times in a pasted table and in a CSV, and an empty cell shows nothing", async () => {
  const book = await createBook(US); book.put([["Day", "In", "Out", "Hours"], ["Nov 3, 2026", "9:00 AM", "5:30 PM", "=C2-B2"]]); assert.deepEqual(book.rows()[1], ["Nov 3, 2026", "9:00 AM", "5:30 PM", "8:30"]); book.undo(); assert.deepEqual(book.rows().flat().filter(Boolean), []);
  const file = await createBook(US); file.put([["a", "b"]]); file.look({ top: 1, bottom: 3, left: 3, right: 3 }, "num_fmt", "mmm d"); file.look({ top: 1, bottom: 3, left: 4, right: 4 }, "num_fmt", '_("$"* #,##0.00_);_("$"* "-"??_)'); const opened = await createBook(US, { bytes: file.toXlsx() }); assert.deepEqual([opened.text(1, 3), opened.text(2, 4)], ["", ""]);
});
test("a row is as high as its wrapped words", () => {
  const wide = text => text.length; assert.equal(linesIn("one two", 20, wide), 1); assert.equal(linesIn("one two three four", 9, wide), 3); assert.equal(linesIn("a\nb\n\nc", 9, wide), 4); assert.equal(linesIn("Donaudampfschifffahrt", 7, wide), 3);
});
