// SPREADSHEET-1: the engine that ships opens, changes, works out and saves real
// Excel files, plain rows are read whichever way they are written, and only a
// wish for the page opens it.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createBook, loadEngine, moneyFormat, tongueOf } from "../ui/sheet-engine.mjs";
import { LAST_ROW, READY, bareName, between, columnName, contrast, createAxis, decodeText, fewerDecimals, inkOn, lostParts, oldOffice, parseRows, putCell, rangeName, sheetKind, sumPlan, toCommas, toTabs, wantsCell } from "../ui/sheet-logic.mjs";
import { listZip, wholeBook, wholeStyles, writeZip } from "../ui/sheet-repair.mjs";
import { parseSheetRequest, sheetAnswer } from "../ui/sheet-source.mjs";
import { makeFile } from "../ui/studio-files.mjs";
import { homeMoney } from "../ui/money-abroad.mjs";
import { routeOf } from "./everyday/route.mjs";

const vendor = new URL("../ui/vendor/ironcalc/", import.meta.url), HOW = { language: "en", region: "en-US", zone: "America/Chicago", currency: "USD" }, GERMAN = { language: "de", region: "de-DE", zone: "Europe/Berlin", currency: "EUR" };
await loadEngine(readFileSync(new URL("wasm_bg.wasm", vendor)));
const filled = async (rows, how = HOW) => { const book = await createBook(how); book.put(rows); return book; };

test("every byte of the engine is the pinned one, with its licences", () => {
  const { files, version } = JSON.parse(readFileSync(new URL("manifest.json", vendor), "utf8")); assert.equal(version, "0.10.0");
  const there = readdirSync(vendor, { recursive: true }).map(name => name.replaceAll("\\", "/")).filter(name => name !== "manifest.json" && statSync(new URL(name, vendor)).isFile()).sort(); assert.deepEqual(there, Object.keys(files).sort());
  for (const [name, sum] of Object.entries(files)) assert.equal(createHash("sha256").update(readFileSync(new URL(name, vendor))).digest("hex"), sum, name);
  assert.match(readFileSync(new URL("LICENSE-MIT", vendor), "utf8"), /IronCalc contributors/); assert.ok(readFileSync(new URL("../../../THIRD_PARTY_NOTICES.md", import.meta.url), "utf8").includes("## IronCalc"));
});
test("formulas follow a change, come back from an Excel file, and undo takes a change back", async () => {
  const book = await filled([["Rent", "$1,200.50"], ["Food", "300"], ["Total", "=SUM(B1:B2)"]]); assert.equal(book.text(3, 2), "$1,500.50"); book.write(2, 2, "400"); assert.equal(book.text(3, 2), "$1,600.50"); book.undo(); assert.equal(book.text(3, 2), "$1,500.50"); book.redo();
  book.look({ top: 1, left: 1, bottom: 1, right: 2 }, "font.b", "true"); book.look({ top: 2, left: 2, bottom: 2, right: 2 }, "fill.color", "#FFE699"); book.nameSheet("Home"); book.addSheet(); book.write(1, 1, "=Home!B3*2");
  const again = await createBook(HOW, { bytes: book.toXlsx() }); again.sheet = 0; assert.deepEqual([again.text(3, 2), again.content(3, 2), again.style(1, 1).bold, again.style(2, 2).fill, again.sheets.map(({ name }) => name)], ["$1,600.50", "=SUM(B1:B2)", true, "#FFE699", ["Home", "Sheet1"]]); again.sheet = 1; assert.equal(again.text(1, 1), "$3,201.00");
  assert.deepEqual(book.used(), { rows: 1, columns: 1 }); book.sheet = 0; assert.deepEqual(book.used(), { rows: 3, columns: 2 }); assert.deepEqual(book.rows()[1], ["Food", "$400.00"].map((word, at) => at ? book.text(2, 2) : word));
});
test("a sheet the Studio made opens with its formulas", async () => {
  const bytes = await makeFile({ kind: "sheet", title: "Party", pieces: [{ state: "done", sheet: { rows: [["What", "Count", "Price", "Cost"], ["Cake", "2", "12", ""], ["Juice", "6", "3", ""]], formulas: [{ column: 3, left: 1, op: "*", right: 2 }] } }] }, "xlsx"), book = await createBook(HOW, { bytes });
  const cost = [1, 2, 3, 4, 5].find(row => book.text(row, 1) === "Cake"); assert.equal(Number(book.text(cost, 4).replace(/[^\d.]/g, "")), 24); book.write(cost, 2, "3"); assert.equal(Number(book.text(cost, 4).replace(/[^\d.]/g, "")), 36);
});
test("numbers, money and functions are written the way the owner writes them", async () => {
  const book = await filled([["10,5"], ["2"]], GERMAN); book.sum(sumPlan({ top: 3, left: 1, bottom: 3, right: 1 }, (row, column) => book.kind(row, column) === "number" && !!book.text(row, column))); assert.deepEqual([book.content(3, 1), book.text(3, 1)], ["=SUMME(A1:A2)", "12,5"]); book.money({ top: 3, left: 1, bottom: 3, right: 1 }); assert.equal(book.text(3, 1).replace(/\s/g, " "), "12,50 €"); assert.ok(book.isMoney(3, 1));
  assert.deepEqual([tongueOf("en", "en-GB").locale, tongueOf("en", "en-US").locale, tongueOf("pt", "pt-BR"), tongueOf("xx")], ["en-GB", "en", { locale: "es", words: "en" }, { locale: "en", words: "en" }]); assert.equal(moneyFormat("en", "USD"), '"$"#,##0.00;-"$"#,##0.00'); assert.equal(moneyFormat("en", "JPY"), '"¥"#,##0;-"¥"#,##0'); assert.match(moneyFormat("de", homeMoney("Europe/Berlin")), /^#,##0\.00\s"€"$/);
  const own = await createBook({ ...HOW, zone: "Not/AZone" }); own.write(1, 1, "=1+1"); assert.equal(own.text(1, 1), "2");
});
test("filling down moves the formula along, and a copy is put elsewhere with its formulas", async () => {
  const book = await filled([["1", "=A1*2"], ["2"], ["3"]]); book.fill({ top: 1, left: 2, bottom: 1, right: 2 }, { bottom: 3, right: 2 }); assert.deepEqual([book.content(3, 2), book.text(3, 2)], ["=A3*2", "6"]);
  const copy = book.copy({ top: 1, left: 1, bottom: 3, right: 2 }); assert.equal(copy.csv.split("\n")[2], "3\t6"); assert.deepEqual(book.putCopy(10, 4, copy, false), { top: 10, left: 4, bottom: 12, right: 5 }); assert.equal(book.content(12, 5), "=D12*2");
  assert.deepEqual(book.facts({ top: 1, left: 1, bottom: LAST_ROW, right: 1 }), { filled: 3, count: 3, sum: "6", average: "2" }); assert.equal(book.sheets.length, 1, "nothing of it is written into the book"); assert.equal(book.edge(1, 1, "ArrowDown").row, 3); book.write(1, 1, "4"); assert.equal(book.facts({ top: 1, left: 1, bottom: 3, right: 1 }).sum, "9");
});
test("a file without the parts the engine wants is made whole first, and a good one is left as it is", async () => {
  const good = (await filled([["a", "1"]])).toXlsx(); assert.equal(await wholeBook(good), good); const files = listZip(good), names = files.map(({ name }) => name); assert.ok(names.includes("xl/styles.xml"));
  assert.deepEqual(listZip(writeZip(files)).map(({ name, crc, size }) => [name, crc, size]), files.map(({ name, crc, size }) => [name, crc, size])); const bare = writeZip(files.filter(({ name }) => name !== "xl/styles.xml" && !/theme|docProps/.test(name))), book = await createBook(HOW, { bytes: bare }); assert.equal(book.text(1, 1), "a");
  assert.match(wholeStyles("<x:styleSheet><x:cellXfs/></x:styleSheet>"), /<x:cellStyleXfs count="1">.*<x:cellXfs\/>/); await assert.rejects(wholeBook(writeZip([{ ...files[0], size: 2 ** 31 }])), error => error.tooBig === true); const junk = new Uint8Array(40); assert.equal(await wholeBook(junk), junk);
});
test("a formula that leads nowhere is an error on the screen, not a stop", async () => {
  const book = await createBook(HOW); for (const [text, seen] of [["=1/0", "#DIV/0!"], ["=NOPE(1)", "#NAME?"], ["=A9", "#CIRC!"], ["=A1+", "#ERROR!"]]) { book.write(9, 1, text); assert.equal(book.text(9, 1), seen); assert.equal(book.kind(9, 1), "error"); }
  await assert.rejects(createBook(HOW, { bytes: new Uint8Array([1, 2, 3]) })); await assert.rejects(createBook(HOW, { bytes: readFileSync(new URL("../ui/assets/abilities/sky.webp", import.meta.url)) })); book.write(1, 1, "still here"); assert.equal(book.text(1, 1), "still here");
});
test("the ready sheets add up, in English and in German", async () => {
  for (const how of [HOW, GERMAN]) {
    const num = text => Number(text.replace(/[^\d.,-]/g, "").replace(how === GERMAN ? /\./g : /,/g, "").replace(",", ".")), open = async id => { const book = await createBook(how); book.ready(READY[id], word => word); assert.ok(!book.canUndo, "Undo does not empty a ready sheet"); for (let row = 1; row <= 20; row++) for (let column = 1; column <= 9; column++) assert.ok(!book.text(row, column) || book.kind(row, column) !== "error", `${id} ${columnName(column)}${row}: ${book.text(row, column)}`); return book; };
    const budget = await open("budget"); for (const [row, column, value] of [[2, 2, 3000], [2, 3, 3100], [7, 2, 1200], [7, 3, 1200], [8, 2, 400], [8, 3, 450]]) budget.write(row, column, String(value)); assert.deepEqual([4, 17, 19].map(row => [2, 3, 4].map(column => num(budget.text(row, column)))), [[3000, 3100, 100], [1600, 1650, -50], [1400, 1450, 50]]);
    const shared = await open("shared"); [["Hotel", "300", "Ann"], ["Food", "90", "Ben"]].forEach((row, r) => row.forEach((cell, c) => shared.write(r + 2, c + 1, cell))); ["Ann", "Ben", "Cleo"].forEach((who, r) => shared.write(r + 2, 5, who)); assert.deepEqual([2, 3, 4].map(row => num(shared.text(row, 8))), [170, -40, -130]); assert.equal(num(shared.text(11, 6)), 390); assert.equal(shared.text(5, 8), "");
    const hours = await open("hours"); hours.write(1, 2, "20"); hours.write(4, 2, "8"); hours.write(5, 2, how === GERMAN ? "7,5" : "7.5"); assert.deepEqual([num(hours.text(11, 2)), num(hours.text(11, 3))], [15.5, 310]);
  }
});
test("plain rows are read with any separator, quotes, line ends and old letters", () => {
  assert.deepEqual(parseRows('a,b\r\n"x, ""y""","1\n2"\r\n\r\n'), [["a", "b"], ['x, "y"', "1\n2"]]); assert.deepEqual(parseRows("\uFEFFName;Preis\nBrot;2,50\n"), [["Name", "Preis"], ["Brot", "2,50"]]); assert.deepEqual(parseRows("sep=|\na|b,c"), [["a", "b,c"]]); assert.deepEqual(parseRows("a\tb"), [["a", "b"]]); assert.deepEqual(parseRows(""), []);
  assert.equal(decodeText(new Uint8Array([0x4d, 0xfc, 0x6c, 0x6c])), "Müll"); assert.equal(decodeText(new Uint8Array([0xff, 0xfe, 0x41, 0])).replace("\uFEFF", ""), "A"); const rows = [["a", 'q"', "x\ty"], ["1,5", "two\nlines", ""]]; assert.deepEqual(parseRows(toTabs(rows), "\t"), rows); assert.deepEqual(parseRows(toCommas(rows), ","), rows);
});
test("rows with quotes and line breaks arrive in the engine as they are", async () => { const book = await filled([["a", 'q"', "x\ty"], ["007", "two\nlines"], ["short"]]); assert.equal(book.text(3, 1), "short"); assert.deepEqual([book.text(1, 2), book.text(1, 3), book.text(2, 2)], ['q"', "x\ty", "two\nlines"]); });
test("names, places and colours of cells", () => {
  assert.deepEqual([1, 26, 27, 702, 703, 16384].map(columnName), ["A", "Z", "AA", "ZZ", "AAA", "XFD"]); assert.deepEqual([rangeName({ top: 2, left: 2 }), rangeName(between({ row: 9, column: 3 }, { row: 2, column: 2 })), rangeName({ top: 1, left: 3, bottom: LAST_ROW, right: 3 }), rangeName({ top: 4, left: 1, bottom: 4, right: 16384 })], ["B2", "B2:C9", "C:C", "4:4"]);
  const axis = createAxis(5, nr => nr === 3 ? 0 : 10); assert.deepEqual([axis.total, axis.at(0), axis.at(9), axis.at(10), axis.at(20), axis.at(999), axis.start(4), axis.size(3)], [40, 1, 1, 2, 4, 5, 20, 0]);
  assert.equal(inkOn("", "#000000"), null, "black words on the dark page get the page's own ink"); assert.equal(inkOn("#FFE699", ""), "#000000"); assert.equal(inkOn("#1D4E89", "#FFFFFF"), "#FFFFFF"); for (const fill of ["#808080", "#777777", "#ff0000", "#00aa55"]) assert.ok(contrast(fill, inkOn(fill, fill)) >= 4.5, fill);
});
test("a press on a cell writes its name into a formula, and into nothing else", () => {
  assert.ok(wantsCell("=", 1)); assert.ok(wantsCell("=SUM(", 5)); assert.ok(!wantsCell("=A1", 3)); assert.ok(!wantsCell("a-", 2)); const one = putCell("=SUM(", 5, null, "B2"); assert.deepEqual(one, { text: "=SUM(B2", last: { start: 5, end: 7 } }); assert.ok(wantsCell(one.text, 7, one.last)); assert.equal(putCell(one.text, 7, one.last, "B2:B9").text, "=SUM(B2:B9");
});
test("Add up finds the numbers above, beside, or in what is chosen", () => {
  const grid = [["", "x", "y"], ["a", 1, 2], ["b", 3, 4], ["", "", ""], ["c", 5, ""]], number = (row, column) => typeof grid[row - 1]?.[column - 1] === "number", at = (top, left, bottom = top, right = left) => sumPlan({ top, left, bottom, right }, number);
  assert.deepEqual(at(4, 2), [{ row: 4, column: 2, top: 2, bottom: 3, left: 2, right: 2 }]); assert.deepEqual(at(2, 4), [{ row: 2, column: 4, top: 2, bottom: 2, left: 2, right: 3 }]); assert.deepEqual(at(1, 1), []); assert.deepEqual(at(2, 2, 3, 3).map(({ row, column }) => [row, column]), [[4, 2], [4, 3]]); assert.deepEqual(at(2, 2, 4, 3).map(({ row, bottom }) => [row, bottom]), [[4, 3], [4, 3]]); assert.deepEqual(at(2, 2, 2, 3), [{ row: 2, column: 4, top: 2, bottom: 2, left: 2, right: 3 }]);
});
test("what a file is, and what of it would be lost", () => {
  assert.deepEqual(["a.xlsx", "B.CSV", "c.xls", "d.ods", "e.pdf", "", "f.xlsm"].map(sheetKind), ["book", "rows", "other", "other", null, null, "other"]); assert.equal(bareName("My budget.2026.xlsx"), "My budget.2026"); assert.equal(bareName(".xlsx"), "Spreadsheet");
  assert.deepEqual(lostParts(new TextEncoder().encode("PK..xl/worksheets/sheet1.xml..xl/charts/chart1.xml..xl/media/image1.png")), ["charts", "pictures"]); assert.ok(oldOffice(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0])));
});
test("asked for in plain words, and left alone when it is about something else", () => {
  for (const said of ["open an excel file", "Can you open a spreadsheet for me?", "edit my spreadsheet", "I need to open an Excel file", "open a csv file", "how do i open an xlsx file", "fix my spreadsheet"]) assert.deepEqual(parseSheetRequest(said), {}, said);
  for (const said of ["make a blank spreadsheet", "new spreadsheet", "give me an empty excel sheet", "create a spreadsheet", "I want to make a spreadsheet"]) assert.deepEqual(parseSheetRequest(said), { fresh: true }, said);
  assert.deepEqual(parseSheetRequest("split the trip costs in a spreadsheet"), { ready: "shared" }); assert.deepEqual(parseSheetRequest("make me a timesheet"), { ready: "hours" });
  for (const said of ["abre un archivo de excel", "ouvre un fichier excel", "öffne eine Excel-Datei", "apri un file excel", "abra uma planilha"]) assert.deepEqual(parseSheetRequest(said), {}, said);
  for (const said of ["make a spreadsheet for my party", "make a budget spreadsheet", "open excel", "what is a spreadsheet", "how do I add a column in excel", "open budget.xlsx", "excel is frozen", "open the pod bay doors", "make a sheet cake", "sheet music for amazing grace"]) assert.equal(parseSheetRequest(said), null, said);
  for (const [said, want] of [["open an excel file", "sheet"], ["open my spreadsheet", "sheet"], ["pull up spreadsheets", "sheet"], ["make a spreadsheet for my party", "studio"], ["make a budget spreadsheet", "studio"]]) assert.equal(routeOf(said), want, said);
  for (const wish of [{}, { fresh: true }, { ready: "shared" }, { ready: "hours" }]) for (const open of [true, false]) assert.match(sheetAnswer(wish, { open }), /\.$/);
});

test("an unrounded number loses decimals where its column is narrow, never its value", () => {
  const room = most => text => text.length <= most;
  assert.equal(fewerDecimals("3.333333333", room(6)), "3.3333"); assert.equal(fewerDecimals("66,666666", room(5)), "66,67"); assert.equal(fewerDecimals("-12.75", room(3)), "-13");
  for (const [text, most] of [["12345.5", 3], ["0.0004", 4], ["1234", 2], ["11/03/2026", 5], ["$1,234.50", 5], ["1.23457E+14", 6]]) assert.equal(fewerDecimals(text, room(most)), "", text);
});
