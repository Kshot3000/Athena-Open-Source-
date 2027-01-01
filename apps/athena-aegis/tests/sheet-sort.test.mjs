// SHEET-SORT-1: every row of a table changes places with all that stands in it,
// days go by the calendar, names stay on top and sums at the foot, and a formula
// says after it what it said before. What is no wish about the sheet is left alone.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createBook, loadEngine } from "../ui/sheet-engine.mjs";
import { READY } from "../ui/sheet-logic.mjs";
import { CANT, findWish, foundSaid, missSaid, movedFormula, placesOf, planSort, sortSaid, sortWish, tableAt } from "../ui/sheet-sort.mjs";

const HOW = { language: "en", region: "en-US", zone: "UTC", currency: "USD" }, GERMAN = { language: "de", region: "de-DE", zone: "UTC", currency: "EUR" };
await loadEngine(readFileSync(new URL("../ui/vendor/ironcalc/wasm_bg.wasm", import.meta.url)));
const filled = async (rows, how = HOW) => { const book = await createBook(how); book.put(rows); return book; }, column = (book, at) => book.rows().map(row => row[at]);
/** As it goes in the worker: a sentence, the tables, the rows. */
const ask = (book, words) => { const plan = planSort(sortWish(words), book.tables()); if (!plan.table) return plan; const did = book.sort(plan.table, plan.keys); return did.why ? CANT[did.why] : sortSaid({ ...plan, ...did }); };

test("a list longer than 300 rows is sorted to its end, and one Undo brings it back", async () => {
  const rows = [["Date", "Text", "Amount"], ...Array.from({ length: 500 }, (_, at) => [`${at % 12 + 1}/${at % 27 + 1}/2026`, `Shop ${at}`, String(at * 37 % 1000 - 300)])], book = await filled(rows), was = book.rows();
  assert.equal(ask(book, "sort it by amount"), "Sorted by Amount, largest first."); const amounts = column(book, 2).slice(1).map(Number); assert.deepEqual(amounts, [...amounts].sort((a, b) => b - a)); assert.equal(amounts.length, 500);
  for (const [date, text, amount] of book.rows().slice(1)) assert.ok(rows.some(row => row[0] === date && row[1] === text && row[2] === amount), `${text} kept its own day and amount`); book.undo(); assert.deepEqual(book.rows(), was);
});
test("days go by the calendar, also where a file wrote the day first", async () => {
  const book = await filled([["Date", "Who"], ["1/10/2026", "a"], ["1/2/2026", "b"], ["12/1/2025", "c"], ["", "d"], ["1/1/2027", "e"]]); assert.equal(ask(book, "sort by date"), "Sorted by Date, oldest first."); assert.equal(column(book, 1).slice(1).join(""), "cbaed"); assert.deepEqual(column(book, 0).slice(1, 3), ["12/1/2025", "1/2/2026"], "written as it was");
  assert.equal(ask(book, "newest first"), "Sorted by Date, newest first."); assert.equal(column(book, 1).slice(1).join(""), "eabcd", "an empty day is last either way");
  const abroad = await filled([["Datum", "x"], ["12/01/2026", "a"], ["13/02/2026", "b"], ["02/03/2026", "c"], ["28/01/2026", "d"]]); ask(abroad, "sort by datum"); assert.equal(column(abroad, 1).slice(1).join(""), "adbc");
});
test("a table with formulas and a total is sorted, and every line says what it said", async () => {
  const book = await filled([["What", "Count", "Price", "Cost"], ["Chairs", "4", "$25.00", "=B2*C2"], ["Table", "1", "$180.00", "=B3*C3"], ["Lamps", "3", "$19.50", "=B4*C4"], ["Total", "", "", "=SUM(D2:D4)"]]); book.look({ top: 2, left: 1, bottom: 2, right: 1 }, "fill.color", "#FFE699");
  assert.equal(ask(book, "sort it by cost"), "Sorted by Cost, largest first."); assert.deepEqual(book.rows().map(row => `${row[0]} ${row[3]}`), ["What Cost", "Table $180.00", "Chairs $100.00", "Lamps $58.50", "Total $338.50"]); assert.equal(book.content(3, 4), "=B3*C3"); assert.equal(book.content(5, 4), "=SUM(D2:D4)"); assert.deepEqual([book.style(3, 1).fill, book.style(2, 1).fill], ["#FFE699", ""], "a color goes with its row"); assert.equal(book.style(2, 3).format, "$#,##0.00");
  // A balance that goes on from line to line stays with its line.
  const bank = await filled([["Date", "In", "Balance"], ["3/1/2026", "5", "=B2"], ["1/1/2026", "7", "=C2+B3"], ["2/1/2026", "9", "=C3+B4"]]); ask(bank, "sort by date"); assert.deepEqual(bank.rows().slice(1).map(row => row.slice(1)), [["7", "12"], ["9", "21"], ["5", "5"]]);
  for (const how of [HOW, GERMAN]) { const own = await createBook(how); own.ready(READY.budget, word => word); [["90", "80"], ["1200", "1250"], ["400", "380"]].forEach((row, r) => row.forEach((value, c) => own.write(7 + r, 2 + c, value))); const left = own.text(19, 2), total = own.text(17, 2); ask(own, "sort by planned"); assert.deepEqual([7, 8, 9].map(row => own.text(row, 1)), ["Groceries", "Electricity, water and heat", "Rent or mortgage"]); assert.deepEqual([own.content(7, 4), own.text(19, 2), own.text(17, 2), own.text(6, 1), own.text(17, 1)], ["=B7-C7", left, total, "Money going out", "Total going out"]); }
});
test("what can't be sorted rightly is left as it is, and says why", async () => {
  const sums = await filled([["Day", "In", "So far"], ["3", "5", "=SUM(B$2:B2)"], ["1", "7", "=SUM(B$2:B3)"], ["2", "9", "=SUM(B$2:B4)"]]), was = sums.rows(); assert.equal(ask(sums, "sort by day"), CANT.part); assert.deepEqual(sums.rows(), was); assert.equal(missSaid(ask(sums, "sort by city")), "There is no column “city” in this sheet. It has Day, In and So far."); assert.equal(missSaid(ask(await filled([["Who", "Where"], ["b", "y"], ["a", "x"]]), "newest first")), "I see no column with dates in this sheet.");
  const pointed = await filled([["What", "Cost", "", "Half"], ["b", "4", "", "=B2/2"], ["a", "6", "", ""]]); assert.match(ask(pointed, "sort by what"), /A formula outside the table points to one of its rows/); assert.match(ask(pointed, "sort by what"), /^It is in that order already: by What, A to Z\.$/); assert.deepEqual(ask(await createBook(HOW), "sort it"), { miss: "table" });
});
test("words keep their zeros and signs, and go A to Z without regard to accents, size or the length of a number", async () => {
  const book = await filled([["Name", "Phone", "Zip"], ["Zoe", "+1 555 201 3344", "01234"], ["Émile", "- none", "99501"], ["adam 10", "", "00501"], ["Adam 9", "5", "10001"]]); ask(book, "sort alphabetically"); assert.deepEqual(book.rows().slice(1), [["Adam 9", "5", "10001"], ["adam 10", "", "00501"], ["Émile", "- none", "99501"], ["Zoe", "+1 555 201 3344", "01234"]]);
  assert.match(ask(book, "sort by zip"), /smallest first/); assert.deepEqual(column(book, 2).slice(1), ["00501", "01234", "10001", "99501"]); const two = await filled([["Who", "Day"], ["Bo", "2"], ["Al", "9"], ["Bo", "1"]]); assert.equal(ask(two, "sort by who and then by day smallest first"), "Sorted by Who, A to Z, then by Day, smallest first."); assert.deepEqual(column(two, 1).slice(1), ["9", "1", "2"]);
});
test("a formula keeps the cells it used, and leaves words, other sheets and functions alone", () => {
  const goes = row => ({ 2: 4, 3: 2, 4: 3 })[row], moved = (text, own = "Sheet1") => movedFormula(text, { first: 2, last: 4, own, goes });
  for (const [from, to] of [["=B2*C2", "=B4*C4"], ["=$B2/B$9", "=$B4/B$9"], ["=IF(A3=\"B2\",B3,0)", "=IF(A2=\"B2\",B2,0)"], ["=SUM(B3:D3)", "=SUM(B2:D2)"], ["=B2/SUM(B2:B4)", "=B4/SUM(B2:B4)"], ["=SUM(B$1:B$20)", "=SUM(B$1:B$20)"], ["=Prices!B2+B2", "=Prices!B2+B4"], ["='My list'!B2", "='My list'!B2"], ["=Sheet1!B2", "=Sheet1!B4"], ["=LOG10(B2)", "=LOG10(B4)"], ["=SUMIF($C:$C,A2,$B:$B)", "=SUMIF($C:$C,A4,$B:$B)"], ["=SUMME(B2;B3)", "=SUMME(B4;B2)"]]) assert.equal(moved(from), to);
  for (const text of ["=SUM(B2:B3)", "=SUM(B$2:B3)", "=SUM(2:3)", "=SUM(B1:B3)"]) assert.equal(moved(text), null, text);
});
test("a title stays above the names, and two tables are two", () => {
  const grid = [["Party", "", "", "", ""], ["Name", "Costs", "", "Who", "Pays"], ["Cake", "12", "", "Al", "3"], ["Juice", "6", "", "Bo", "4"], ["", "", "", "", ""], ["Note", "", "", "", ""]], one = tableAt(grid, 3, 1), two = tableAt(grid, 4, 5); assert.deepEqual([one.head, one.first, one.last, one.names], [2, 3, 4, ["Name", "Costs"]]); assert.deepEqual([two.left, two.names], [4, ["Who", "Pays"]]); assert.equal(tableAt(grid, 6, 4), null); assert.equal(tableAt([["Zoe"], ["Al"]], 1, 1).named, false, "a plain list has no names on top");
});
test("words are found however they are written, and figures by their digits", () => {
  const grid = [["Café Paris", "$1,200.00"], ["Lamps", "1/20/2026"]]; assert.deepEqual(placesOf(grid, "cafe"), [[1, 1]]); assert.deepEqual(placesOf(grid, "1200"), [[1, 2]]); assert.deepEqual(placesOf(grid, "amp"), [[2, 1]]); assert.deepEqual(placesOf(grid, "amp", { start: true }), []); assert.deepEqual(placesOf(grid, "lamp", { start: true }), [[2, 1]]); assert.deepEqual(placesOf(grid, " "), []); assert.equal(foundSaid({ words: "rent", others: [{ name: "May" }] }), "“rent” is not on this sheet, but it is on “May”.");
});
test("wishes are heard the way people say them", () => {
  const one = words => { const wish = sortWish(words); return wish && (wish.turn ? "turn" : wish.keys.map(({ by, down, kind }) => `${by || kind || "-"}${down === null ? "" : down ? "↓" : "↑"}`).join(" ")); };
  for (const [words, want] of [["sort it", "-"], ["Can you sort this by amount please?", "amount"], ["sort by price, highest first", "price↓"], ["sort by highest price", "price↓"], ["sort by lowest", "number↑"], ["sort it by date oldest to newest", "date↑"], ["sort by date, newest first", "date↓"], ["sort it from a to z", "words↑"], ["put them in alphabetical order", "words↑"], ["sort column C", "C"], ["sort by who and then by date", "who date"], ["rank them by score from high to low", "score↓"], ["newest first", "day↓"], ["put the biggest at the top", "number↓"], ["put it in order of date", "date"], ["sort it the other way", "turn"], ["reverse the order", "turn"]]) assert.equal(one(words), want, words);
  for (const words of ["sort my photos by date", "order a pizza", "order more milk", "sort my shopping list", "put the milk on the list", "organize my desktop", "thank you"]) assert.equal(sortWish(words), null, words);
  for (const [words, want] of [["find lamps", { words: "lamps", sure: false }], ["is rent in there?", { words: "rent", sure: true }], ["search the sheet for rent", { words: "rent", sure: true }], ["which row is Bob in", { words: "Bob", sure: true }], ["go to row 200", { row: 200 }], ["next one", { next: true }], ["go to b40", { cell: "B40" }]]) assert.deepEqual(findWish(words), want, words);
  for (const words of ["where is my phone", "find me a gas station", "find my keys", "go to bed", "what's the weather"]) assert.equal(findWish(words), null, words);
  // What everyday people ask of other tools is no order for the rows.
  const asks = readFileSync(new URL("./everyday/requests.txt", import.meta.url), "utf8").split("\n").filter(line => line.includes("|") && !line.startsWith("#")).map(line => line.slice(line.indexOf("|") + 1).trim()); assert.deepEqual(asks.filter(words => sortWish(words)), []); assert.deepEqual(asks.filter(words => findWish(words)?.sure), []);
});
