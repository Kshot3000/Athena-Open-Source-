/** SHEET-REAL-1: what people say about a table with figures, on the Spreadsheets page and in the Studio. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createBook, loadEngine } from "../ui/sheet-engine.mjs";
import { sheetTalk } from "../ui/sheet-talk.mjs";
import { studioReal, studioStart } from "../ui/studio-real.mjs";

const HOW = { language: "en", region: "en-US", zone: "UTC", currency: "USD" }; await loadEngine(readFileSync(new URL("../ui/vendor/ironcalc/wasm_bg.wasm", import.meta.url)));
const COSTS = [["Item", "Amount"], ["Rent", "1200"], ["Food", "450"], ["Gas", "120"], ["Total", "=SUM(B2:B4)"]], HOURS = [["Name", "Hours", "Rate", "Pay"], ["Anna", "40", "18", "=B2*C2"], ["Bob", "35", "20", "=B3*C3"], ["Cara", "", "22", "=B4*C4"]];
const trim = rows => rows.map(line => line.slice(0, line.findLastIndex(Boolean) + 1)).filter(line => line.length);
const written = book => { const { rows, columns } = book.used(); return trim(Array.from({ length: rows }, (_, r) => Array.from({ length: columns }, (_, c) => String(book.content(r + 1, c + 1) ?? "")))); };
/** Says it to a sheet with the real engine behind it, does what comes back, and takes it back again. */
async function tell(words, rows = COSTS) {
  const book = await createBook(HOW, {}); if (rows.length) book.put(rows); const before = JSON.stringify([written(book), trim(book.grid())]), { rows: many, columns } = book.used(), cells = Array.from({ length: rows.length ? many : 0 }, (_, r) => Array.from({ length: columns }, (_, c) => String(book.content(r + 1, c + 1) ?? "")));
  const wish = sheetTalk(words, cells, book.grid().slice(0, cells.length).map(line => [...line])); if (!wish) return null; for (const [what, ...args] of wish.steps ?? []) book[what](...args);
  const shown = trim(book.grid()), now = written(book); for (const _ of wish.steps ?? []) book.undo(); assert.equal(JSON.stringify([written(book), trim(book.grid())]), before, `undo: ${words}`); return { ...wish, shown, now };
}
const line = (got, name) => got.shown.find(row => row[0] === name);

test("what is only told or asked is never written as a line of the sheet", async () => {
  for (const [words, want] of Object.entries({
    "which ones are over 400": /^Rent with 1,200 and Food with 450\.$/, "how many are over 400": /^2: /, "whats rent times 12": /^14,400\. That is Rent, 1,200, times 12\.$/, "whats left from 2500": /^730 is left of 2,500/, "can i afford it with 1500": /^No\. That is 270 too little/,
    "how much is rent and food together": /: 1,650\.$/, "how much more is rent than food": /750 more/, "what percent is rent": /67\.8% of the total/, "whats the average": /^The average is 590/, "whats the second biggest": /^Food, with 450\.$/, "whats the cheapest": /^Gas, with 120\.$/, "what would i save without gas": /1,650 instead of 1,770\. That saves 120\.$/,
    "how much would that be a year": /21,240 a year, if this sheet is one month/, "split the rent 3 ways": /^400\./, "read it to me": /^Rent 1,200, Food 450 and Gas 120\. The total is 1,770\.$/, "whats in row 3": /^Food: Amount 450\.$/, "how many bills do i have": /^3: /, "is internet on there": /^No, there is no line for internet/, "email it to me": /can't send a file/,
  })) { const got = await tell(words); assert.match(got?.say ?? "", want, words); assert.equal(got.steps, undefined, words); }
  for (const other of ["dinner at 7", "the store opens at 9", "january 5", "every 30 minutes", "his fever is 102", "I want to weigh 170", "what is rent control", "my rent is too high", "what time is it", "thank you", "gas prices are crazy", "how do i lower my rent", "set a timer for 5 minutes"]) assert.equal(await tell(other), null, other);
});
test("a figure that changed is changed, and the sum under the table follows", async () => {
  for (const [words, name, want, total] of [["gas went up to 140", "Gas", "140", "1790"], ["rent is 1250 now", "Rent", "1250", "1820"], ["actually food is 400", "Food", "400", "1720"], ["double the food", "Food", "900", "2220"], ["food went down 50", "Food", "400", "1720"], ["cut the food in half", "Food", "225", "1545"], ["add water 30", "Water", "30", "1800"], ["i forgot water its 30", "Water", "30", "1800"], ["water bill 30", "Water bill", "30", "1800"]]) { const got = await tell(words); assert.equal(line(got, name)?.[1], want, words); assert.equal(line(got, "Total")[1], total, words); }
  const more = await tell("add internet 60 and phone 45"); assert.deepEqual(more.shown.slice(-3), [["Internet", "60"], ["Phone", "45"], ["Total", "1875"]]); const all = await tell("everything went up 5 percent"); assert.equal(line(all, "Total")[1], "1858.5");
});
test("lines come, go and move, and the sum stays right", async () => {
  assert.deepEqual((await tell("delete row 3")).shown.map(row => row[0]), ["Item", "Rent", "Gas", "Total"]); assert.deepEqual((await tell("put gas under rent")).shown.map(row => row[0]), ["Item", "Rent", "Gas", "Food", "Total"]); assert.deepEqual((await tell("swap food and gas")).shown.map(row => row[0]), ["Item", "Rent", "Gas", "Food", "Total"]);
  assert.equal(line(await tell("take gas off"), "Total")[1], "1650"); assert.deepEqual((await tell("add a row at the top")).now.at(-1), ["Total", "=SUM(B2:B5)"]); assert.match((await tell("add 2 rows")).now.at(-1)[1], /=SUM\(B2:B6\)/); assert.deepEqual((await tell("clear it")).shown, []); assert.match((await tell("can i delete everything")).say, /^Yes\. Say “clear it”/);
});
test("a total and the tax are formulas, so they follow", async () => {
  const bare = COSTS.slice(0, 4), sum = await tell("add a total", bare); assert.deepEqual(sum.now.at(-1), ["Total", "=SUM(B2:B4)"]); assert.match((await tell("add a total")).say, /there already/);
  const tax = await tell("add 8 percent tax"); assert.deepEqual(tax.shown.slice(-3), [["Total", "1770"], ["Tax 8%", "141.6"], ["Total with tax", "1911.6"]]); assert.match(tax.say, /141\.60, so it comes to 1,911\.60/); assert.match((await tell("add tax")).say, /How many percent/);
  const home = [["Item", "Amount"], ["Income", "3000"], ["Rent", "1200"]], left = await tell("add a total", home); assert.deepEqual(left.shown.at(-1), ["Left over", "1800"]);
});
test("hours and pay, as people say it", async () => {
  const say = words => tell(words, HOURS);
  assert.deepEqual(line(await say("add dave 20 hours at 15"), "Dave"), ["Dave", "20", "15", "300"]); assert.deepEqual(line(await say("anna worked 2 more hours"), "Anna"), ["Anna", "42", "18", "756"]); assert.deepEqual(line(await say("cara worked 12 hours"), "Cara"), ["Cara", "12", "22", "264"]); assert.deepEqual(line(await say("eve 20 15"), "Eve"), ["Eve", "20", "15", "300"]);
  assert.deepEqual(line(await say("change bobs hours to 38"), "Bob"), ["Bob", "38", "20", "760"]); assert.deepEqual(line(await say("give bob a raise to 22"), "Bob"), ["Bob", "35", "22", "770"]); assert.deepEqual((await say("give everyone a dollar raise")).shown.slice(1).map(row => row.at(-2)), ["19", "21", "23"]);
  for (const [words, want] of Object.entries({ "how much do i owe them in total": /^1,420 in all/, "how much do i owe anna": /^Anna: 720\.$/, "how many hours did bob work": /^Bob: 35 hours\.$/, "who worked the most": /^Anna, with 40 hours\.$/, "who gets paid the most": /^Anna, with 720\.$/, "who is missing hours": /^No hours yet for Cara\.$/, "total hours": /75 hours/, "whats bobs rate": /^Bob: 20\.$/, "whats the average of hours": /37\.5 hours, over 2 lines\. Cara has no figure yet\.$/, "who worked less than 38 hours": /^Bob with 35 hours\.$/ })) { const got = await say(words); assert.match(got?.say ?? "", want, words); assert.equal(got.steps, undefined, words); }
  assert.equal(await say("just 5 minutes"), null); assert.match((await say("make a chart of the hours")).chart, /^Anna: 40\nBob: 35$/);
});
test("an empty sheet takes its columns or its first lines", async () => {
  const say = words => tell(words, []); assert.deepEqual((await say("rent 1200 food 450 gas 120")).shown, [["Item", "Amount"], ["Rent", "1200"], ["Food", "450"], ["Gas", "120"]]); assert.deepEqual((await say("monday 30 minutes tuesday 45 wednesday 20")).shown[0], ["Day", "Minutes"]);
  assert.deepEqual((await say("the columns are name, hours and pay")).shown, [["Name", "Hours", "Pay"]]); assert.deepEqual((await say("anna worked 40 hours at 18")).shown, [["Name", "Hours", "Rate", "Pay"], ["Anna", "40", "18", "720"]]); assert.match((await say("whats the total")).say, /^The sheet is empty/); assert.equal(await say("The sky is blue"), null);
});
test("how it looks, as it is said", async () => {
  const steps = async words => (await tell(words)).steps; assert.deepEqual(await steps("make the top row bold"), [["look", { top: 1, left: 1, bottom: 1, right: 2 }, "font.b", "true"]]); assert.deepEqual((await steps("make the rent red"))[0].slice(1, 3), [{ top: 2, left: 1, bottom: 2, right: 2 }, "fill.color"]); assert.deepEqual((await steps("highlight the biggest"))[0][1].top, 2);
  assert.equal(line(await tell("make the numbers dollars"), "Rent")[1], "$1,200.00"); assert.equal(line(await tell("show the cents"), "Gas")[1], "120.00"); assert.deepEqual(await steps("freeze the top row"), [["freeze", 1]]); assert.equal((await tell("make the columns wider")).wide, 1.3); assert.deepEqual([(await tell("save it as june costs")).title, (await tell("print it")).print], ["June costs", true]);
});
test("the Studio knows the same, and a first wish with its figures needs no model", () => {
  const sheet = { rows: [["Item", "Amount"], ["Rent", "1200"], ["Food", "450"], ["Gas", "120"]], formulas: [] }, work = { kind: "sheet", title: "Costs", pieces: [{ state: "done", heading: "", sheet }] }, say = words => studioReal(words, work, { near: true });
  assert.match(say("how much is rent and food together").answer, /1,650/); assert.match(say("how much would that be a year").answer, /21,240/); assert.match(say("which ones are over 400").answer, /^Rent with/); assert.deepEqual(sheet.rows[3], ["Gas", "120"]);
  const made = studioStart("make a spreadsheet of my workout monday 30 minutes tuesday 45 wednesday 20"); assert.deepEqual([made.sheet.title, ...made.sheet.rows], ["Workout", ["Day", "Minutes"], ["Monday", "30"], ["Tuesday", "45"], ["Wednesday", "20"]]);
  const hours = studioStart("i need an excel sheet for my employees hours"); assert.deepEqual(hours.sheet.rows[0], ["Name", "Hours", "Rate", "Pay"]); const filled = studioReal("anna worked 40 hours at 18", { kind: "sheet", title: "Hours", pieces: [{ state: "done", heading: "", sheet: hours.sheet }] }, { near: true }); assert.deepEqual(filled.set.sheet.rows[1].slice(0, 3), ["Anna", "40", "18"]); assert.equal(filled.set.sheet.rows.length, hours.sheet.rows.length);
  for (const other of ["make a spreadsheet of the 10 largest countries", "create a sheet comparing iphone 15 and pixel 8", "make a spreadsheet for 2027"]) assert.equal(studioStart(other)?.sheet, undefined, other);
});
