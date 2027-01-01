// TABLE-ASK-1: figures about an Excel or CSV file are worked out over every row, and right.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createBook, loadEngine } from "../ui/sheet-engine.mjs";
import { askFile, factsOfFile, readTableFile, tablesOf } from "../ui/table-file.mjs";
import { documentForModel, describeDocument, pickPassages } from "../ui/document-passages.mjs";
import { parseSheetRequest, sheetAnswer } from "../ui/sheet-source.mjs";

await loadEngine(readFileSync(new URL("../ui/vendor/ironcalc/wasm_bg.wasm", import.meta.url)));
const US = { language: "en", region: "en-US", zone: "UTC", currency: "USD" }, now = new Date(2027, 0, 1, 12), bytes = text => new TextEncoder().encode(text);
const open = how => async what => { const book = await createBook(how, what); return { ask: async () => ({ value: book.grids() }), close() {} }; };
const read = (name, text, how = US) => readTableFile(name, typeof text === "string" ? bytes(text) : text, how, open(how));
/** Asks one after the other, each going on from the one before. */
function talk(doc, how = US) { let lately = null; return said => { const got = askFile(said, doc, { how, now, lately }); lately = got?.wish ?? lately; return got?.text ?? null; }; }
const fresh = (doc, how = US) => said => askFile(said, doc, { how, now })?.text ?? null;

const BANK = `Transaction Date,Description,Category,Type,Amount
12/28/2026,"SMITH, JONES & CO. DDS",Health,Sale,-210.00
12/20/2026,TRADER JOE S #702,Groceries,Sale,-50.25
12/15/2026,ACME PAYROLL,Income,Payment,"2,450.00"
11/21/2026,TRADER JOE S #702,Groceries,Sale,-40.10
11/15/2026,ACME PAYROLL,Income,Payment,"2,450.00"
11/02/2026,STARBUCKS STORE 08812,Food & Drink,Sale,-5.75
10/30/2026,STARBUCKS STORE 08812,Food & Drink,Sale,-6.25
10/03/2026,AMZN MKTP US,Shopping,Sale,-120.00
10/04/2026,AMZN MKTP US,Shopping,Return,20.00
`;
const JOBS = `Smith Yard Care,,,,,
Updated 12/28/2026,,,,,

Date,Customer,Job,Hours,Total,Paid?
5/1/2026,Lee,Hedges,3.5,$210.00,yes
5/9/2026,Garcia,Mowing,1,$45.00,no
6/2/2026,O'Brien,Mowing,1.5,$67.50,yes
6/20/2026,Garcia,Gutters,2,$100.00,yes
7/8/2026,Lee,Mowing,1,$45.00,no
Total,,,9,$467.50,
`;

test("a bank export: what was spent, where, when and how often", async () => {
  const doc = await read("bank.csv", BANK), ask = fresh(doc);
  assert.match(ask("How much did I spend?"), /^You spent \$432\.35, in 6 rows\. Money that came in is not counted/);
  assert.match(ask("how much did I spend on groceries"), /^You spent \$90\.35 on groceries, in 2 rows\. Counted where “Category” says Groceries/);
  assert.match(ask("how much did I spend at Trader Joe's in November"), /^You spent \$40\.10 on Trader Joe's in November/);
  assert.match(ask("how much did I spend on amazon"), /^You spent \$100\.00 on amazon, in 2 rows\. \$20\.00 that came back is taken off/);
  assert.match(ask("how much came in in december"), /^In December 2026 \$2,450\.00 came in/);
  assert.match(ask("how many times did I go to Starbucks?"), /^2 times with Starbucks, \$12\.00 in all/);
  assert.match(ask("when did I last go to starbucks"), /^November 2, 2026: STARBUCKS STORE 08812, \$5\.75\. Before that it was October 30, 2026/);
  assert.match(ask("what was my biggest purchase"), /^The biggest is SMITH, JONES & CO\. DDS, \$210\.00, on December 28/);
  const month = ask("how much did I spend per month"); for (const line of ["October: $126.25", "November: $45.85", "December: $260.25"]) assert.ok(month.includes(line), month);
  assert.match(ask("what did I spend the most on"), /^The most: Health, with \$210\.00\. Then Shopping \(\$120\.00\)/);
  assert.match(ask("how much did I spend on sushi"), /^I find nothing with “sushi” in bank\.csv\. I looked through all 9 rows/);
  assert.match(ask("how much did I spend in 2024"), /^The file has nothing in 2024\. It goes from October 3, 2026 to December 28, 2026/);
  assert.match(ask("summarize this for me"), /9 rows.*\$432\.35 went out and \$4,920\.00 came in/);
});

test("it goes on with what was asked before", async () => {
  const doc = await read("bank.csv", BANK), ask = talk(doc), fresh_ = fresh(doc); ask("how much did I spend on groceries in december");
  assert.match(ask("and in november?"), /^You spent \$40\.10 on groceries in November/); assert.match(ask("what about shopping"), /nothing on shopping in November/); assert.match(ask("and in october"), /^You spent \$100\.00 on shopping in October/); assert.match(fresh_("how much did I spend on bills"), /^I find nothing with “bills”/);
  const job = talk(await read("jobs.csv", JOBS)); job("how much did garcia pay me"); assert.match(job("show me them"), /June 20: Garcia, \$100\.00/);
});

test("a job book: a title above the headings, a total below, and who has not paid", async () => {
  const doc = await read("jobs.csv", JOBS), ask = fresh(doc);
  assert.match(ask("how much did I make"), /^\$467\.50 came in, in 5 rows/); assert.match(ask("how many hours did I work"), /^9 hours, in 5 rows/);
  assert.match(ask("who still owes me money?"), /^\$90\.00 is still open, in 2 rows/); assert.match(ask("how much did Garcia pay me"), /^\$145\.00 came in from Garcia/);
  assert.match(ask("which customer paid the most"), /^The most: Lee, with \$255\.00/); assert.match(ask("what's the longest job"), /^The longest is Lee, 3\.5 hours, on May 1/);
  assert.match(ask("how much did I make in the summer"), /^In the summer of 2026 \$212\.50 came in/); assert.match(ask("how many customers do I have"), /“Customer” has 3 different ones/);
});

test("other ways banks write it: debit and credit, charges above zero, German", async () => {
  const two = fresh(await read("card.csv", "Transaction Date,Description,Debit,Credit\n2026-12-28,KROGER #412,84.12,\n2026-12-20,DELTA AIR,412.60,\n2026-12-15,MOBILE PYMT,,500.00\n2026-11-30,KROGER #412,61.05,\n2026-11-11,DELTA AIR,,112.60\n"));
  assert.match(two("how much did I spend"), /^You spent \$557\.77, in 3 rows/); assert.match(two("how much did I spend on delta"), /^You spent \$300\.00 on delta/);
  const card = fresh(await read("amex.csv", "Date,Description,Amount\n12/28/2026,KROGER,84.12\n12/20/2026,DELTA AIR,412.60\n12/15/2026,AUTOPAY PAYMENT - THANK YOU,-500.00\n11/30/2026,KROGER,61.05\n"));
  assert.match(card("how much did I spend"), /^You spent \$557\.77, in 3 rows/); assert.match(card("what was my biggest purchase"), /DELTA AIR, \$412\.60/);
  const german = fresh(await read("umsatz.csv", "Buchung;Auftraggeber;Betrag\n28.12.2026;REWE Markt;-1.050,25\n03.11.2026;REWE Markt;-20,50\n01.11.2026;Gehalt;2.000,00\n"), { ...US, region: "de-DE", currency: "EUR" });
  assert.match(german("how much did I spend at rewe"), /^You spent €1,070\.75 on rewe/); assert.match(german("how much did I spend in november"), /^You spent €20\.50 in November/);
  const orders = fresh(await read("orders.csv", "Order,Date,Product,Units,Price\n1,1/2/2026,Mug,3,10.00\n2,1/5/2026,Shirt,2,25.00\n3,2/5/2026,Mug,1,10.00\n"));
  assert.match(orders("how many units were sold"), /^6 units, in 3 rows/); assert.match(orders("how much did we sell"), /^\$90\.00 came in.*“Units” times “Price”/);
});

async function workbook(sheets) {
  const book = await createBook(US); sheets.forEach(([name, rows], at) => { if (at) book.addSheet(); book.nameSheet(name); rows.forEach((row, down) => row.forEach((cell, right) => { if (cell !== "") book.write(down + 1, right + 1, cell); })); }); return book.toXlsx();
}
test("an Excel file: every sheet, formulas, months as sheets and months across the top", async () => {
  const both = await read("work.xlsx", await workbook([["Jobs", [["Date", "Customer", "Total"], ["2026-05-01", "Lee", "$210.00"], ["2026-05-09", "Garcia", "$45.50"], ["Total", "", "=SUM(C2:C3)"]]], ["Mileage", [["Date", "Miles", "To"], ["2026-05-01", "12", "Lee"], ["2026-05-09", "20", "Garcia"]]]])), ask = talk(both);
  assert.equal(describeDocument(both), "Excel, 2 sheets"); assert.equal(both.sheets[0].rows[1][0], "2026-05-01", "a day is written plainly"); assert.equal(both.sheets[0].rows[3][2].replace("$", ""), "255.50", "a formula has its result");
  assert.match(ask("how much did I make"), /^\$255\.50 came in, in 2 rows\. This is from the sheet “Jobs”/); assert.match(ask("how many miles did I drive"), /^32 miles/); assert.match(ask("what's in this file"), /has 2 sheets.*“Jobs”.*“Mileage”/); assert.match(ask("what's in the mileage sheet"), /^The sheet “Mileage” is a table with 2 rows/);
  const month = (name, rows) => [name, [[`${name} spending`], ["Date", "Category", "Cost"], ...rows]], year = fresh(await read("2026.xlsx", await workbook([month("January", [["2026-01-03", "Rent", "900"], ["2026-01-09", "Gas", "40.5"]]), month("February", [["2026-02-03", "Rent", "900"], ["2026-02-11", "Gas", "30"]])])));
  assert.match(year("how much did I spend"), /^You spent \$1,870\.50, in 4 rows/); assert.match(year("how much did I spend on gas"), /\$70\.50/); assert.match(year("how much did I spend in february"), /\$930\.00/);
  const plan = await read("budget.xlsx", await workbook([["Budget", [["", "Jan", "Feb", "Mar", "Total"], ["Income"], ["Salary", "3000", "3000", "3000", "=SUM(B3:D3)"], ["Spending"], ["Rent", "900", "900", "950", "=SUM(B5:D5)"], ["Groceries", "400", "380", "410", "=SUM(B6:D6)"], ["Total", "=B5+B6", "=C5+C6", "=D5+D6", ""]]]])), budget = fresh(plan);
  assert.match(budget("how much is rent in march"), /\$950\.00/); assert.match(budget("how much did I spend in february"), /^You spent \$1,280\.00 in February/); assert.match(budget("which month was the most expensive"), /^The most: March, with \$1,360\.00/); assert.equal(tablesOf(plan)[0].table.months, "month");
});

test("what the file says nothing about goes on to the other tools and to her model", async () => {
  const ask = fresh(await read("bank.csv", BANK));
  for (const said of ["what is 20% of 340", "remind me to call Lee at 5", "how much is a latte at starbucks", "how many calories are in a latte", "show me the stars", "make that every day", "then what", "what does apr mean", "i make 22 an hour, how much is that a year", "which slow cooker should i buy", "how are you", "tell me a story", "what do I have to do every week", "tell me what to make for dinner", "every day", "why is the dentist so expensive?"]) assert.equal(ask(said), null, said);
});

test("her model gets the sums of all rows with the few rows it can read", async () => {
  const long = await read("long.csv", BANK + BANK.split("\n").slice(1).join("\n").repeat(20)), part = documentForModel(long, pickPassages(long, "is my spending sensible?", { budget: 900 }), factsOfFile(long, { how: US })); assert.match(part, /Worked out from every row.*\$9,079\.35 went out.*Never add up/s);
  const doc = await read("bank.csv", BANK), facts = factsOfFile(doc, { how: US }), sent = documentForModel(doc, pickPassages(doc, "is my spending sensible?", { budget: 800 }), facts);
  assert.match(facts, /by category: Health: \$210\.00/); assert.match(sent, /Worked out from every row.*\$432\.35 went out.*The rows:/s); assert.ok(facts.length <= 1700); assert.match(documentForModel(doc, { text: "", passages: [], held: 1 }, facts), /rows can't be shown.*\$432\.35 went out/s);
  const plain = { name: "a.txt", kind: "text", unread: [], parts: [{ page: null, heading: "", text: "Hello there" }] }; assert.doesNotMatch(documentForModel(plain, pickPassages(plain, "what")), /Worked out/);
});

test("files that can't be read say what helps, and a table can be opened to edit", async () => {
  await assert.rejects(read("old.xls", "x"), /Save this one as \.xlsx first/); await assert.rejects(read("locked.xlsx", new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 1])), /password/); await assert.rejects(read("broken.xlsx", "no workbook"), /Open it in Excel, save it again|This is/); await assert.rejects(read("empty.csv", "\n\n"), /nothing in this file/);
  for (const said of ["open it in Spreadsheets", "can you open this file in spreadsheets?", "let me edit it myself", "edit the spreadsheet"]) assert.deepEqual(parseSheetRequest(said, { here: true }), { here: true }, said);
  assert.equal(parseSheetRequest("open it in Spreadsheets"), null); assert.match(sheetAnswer({ here: true }), /Your own file stays as it is/);
});
