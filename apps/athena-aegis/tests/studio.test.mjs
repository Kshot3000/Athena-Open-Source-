import test from "node:test";
import { inflateRawSync } from "node:zlib";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as S from "../ui/studio-source.mjs";
import * as L from "../ui/studio-layout.mjs";
import { makeFile, makePptx } from "../ui/studio-files.mjs";
import { sourceLine } from "../ui/studio-text.mjs";
import { DOCUMENT, SHEET, SLIDES } from "./studio-fixture.mjs";
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

/** One file out of an Office file. */
const part = (bytes, name) => { const file = Buffer.from(bytes); let at = 0; while ((at = file.indexOf("PK\x01\x02", at, "latin1")) >= 0) { const long = file.readUInt16LE(at + 28), from = file.readUInt32LE(at + 42); if (file.toString("utf8", at + 46, at + 46 + long) === name) { const begin = from + 30 + file.readUInt16LE(from + 26) + file.readUInt16LE(from + 28), body = file.subarray(begin, begin + file.readUInt32LE(at + 20)); return (file.readUInt16LE(at + 10) ? inflateRawSync(body) : body).toString("utf8"); } at += 46; } return ""; };
test("asking for something to be made is recognised, with its kind and size", () => {
  for (const [words, kind, count] of [
    ["make slides about the Moon", "slides", 0], ["Athena, can you make me an 8 slide presentation on tides?", "slides", 8], ["create a short powerpoint about our team", "slides", 0],
    ["make 5 slides on bees", "slides", 5], ["turn this into slides", "slides", 0], ["write a report on electric bikes", "document", 0], ["write an essay about Rome", "document", 0],
    ["draft a business plan for a bakery", "document", 0], ["write a five page report about whales", "document", 5], ["make a monthly budget spreadsheet", "sheet", 0], ["create an excel sheet to track my workouts", "sheet", 0], ["make a budget for our trip", "sheet", 0],
  ]) assert.deepEqual([S.parseStudioRequest(words)?.kind, S.parseStudioRequest(words)?.count], [kind, count], words);
  assert.deepEqual({ ...S.parseStudioRequest("make a presentation") }, { kind: "slides", brief: "", count: 0 });
  assert.equal(S.parseStudioRequest("open the studio").kind, null);
  assert.equal(S.parseStudioRequest("make 99 slides about ants").count, 14);
});
test("ordinary chat, code and file requests are left alone", () => {
  for (const words of ["how do I make a presentation less boring?", "what is a white paper", "write a poem about slides", "write a file called notes.txt", "create a document in my notes folder", "make a slide show component", "write a report generator in python",
    "make a document parser", "I need a break", "show me the report", "make dinner plans", "write an email to my boss about the report", "create a presentation.pptx", "write me a guidebook-style joke", "x".repeat(1200)])
    assert.equal(S.parseStudioRequest(words), null, words);
});
test("a plan and each kind of slide are read from what the model writes", () => {
  const plan = S.readPlan("slides", "**Title:** The Moon\nSubtitle: Our neighbour\n1. **What it is** | points | size\n2. Phases | STEPS | the month\n3. Near and far | sides | faces");
  assert.equal(plan.title, "The Moon"); assert.deepEqual(plan.pieces.map(p => [p.heading, p.layout]), [["What it is", "points"], ["Phases", "steps"], ["Near and far", "points"]]);
  assert.equal(S.readPlan("slides", "Sorry, I cannot."), null);
  assert.deepEqual(S.readSlide("steps", "- **Fuel runs out:** the core cools\n- Core falls: fast\n**Notes:** Go slowly.\nThen pause."), { layout: "steps", points: ["Fuel runs out: the core cools", "Core falls: fast"], notes: "Go slowly. Then pause." });
  assert.equal(S.readSlide("idea", "Idea: One thing.\nNotes: Pause.").line, "One thing.");
  assert.deepEqual(S.readSlide("compare", "Left: A\n- one\nRight: B\n- two").right, { name: "B", points: ["two"] });
  assert.equal(S.readSlide("compare", "- one\n- two").layout, "points", "words that miss the layout are shown as points");
  assert.deepEqual(S.readSlide("table", "| A | B |\n|---|---|\n| 1 | 2 |").rows, [["A", "B"], ["1", "2"]]);
  assert.equal(S.readSlide("points", "I am not sure."), null, "nothing is made up for a reply that cannot be read");
});
test("a document section keeps paragraphs, lists and tables, without repeating its heading", () => {
  const { blocks } = S.readSection("Costs", "## Costs\n\nFirst **bold** line\nstill the first.\n\n- one\n- two\n\n### Detail\n\n| A | B |\n|---|---|\n| 1 | 2 |");
  assert.deepEqual(blocks.map(b => b.type), ["p", "ul", "ul", "h", "table"]); assert.equal(blocks[0].text, "First bold line still the first.");
});
test("a sheet works out its columns and totals, and leaves unknown figures empty", () => {
  const sheet = S.readSheet("Title: Deck\n| Item | Quantity | Unit price |\n|---|---|---|\n| Boards | 40 | 12.5 |\n| Glue | | 9 |\n| Total | | |\nFormula: Cost = Quantity * Unit price");
  assert.deepEqual(sheet.rows[0], ["Item", "Quantity", "Unit price", "Cost"]); assert.equal(sheet.rows.length, 3);
  const { cells, total } = S.sheetCells(sheet);
  assert.equal(cells[0][3].value, 500); assert.equal(cells[1][3].value, ""); assert.equal(total[3].value, 500); assert.equal(total[3].formula, "SUM(D2:D3)");
  assert.deepEqual([total[1].value, total[2].value], ["", ""], "amounts and unit prices are not added up");
  assert.equal(S.sheetCells({ rows: [["Name", "Year"], ["A", "1999"]] }).total, null);
  assert.equal(S.readSheet("| A | B |\n|---|---|\n| =HYPERLINK(1) | 2 |").rows[1][0], "=HYPERLINK(1)");
});
test("every box stays on the page and words go back where they came from", () => {
  for (const theme of Object.keys(L.THEMES)) for (let i = -1; i < SLIDES.pieces.length; i++) {
    const work = { ...SLIDES, theme }, { boxes } = i < 0 ? L.titleSlide(work) : L.pieceSlide(work, i);
    for (const b of boxes) if (b.t === "text") assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= L.PAGE.w + .01 && b.y + b.h <= L.PAGE.h, `${theme} ${i} ${b.text}`);
  }
  const work = structuredClone(SLIDES);
  L.setWords(work.pieces[1], ["points", 0, "name"], "Fuel: gone"); assert.equal(work.pieces[1].points[0], "Fuel gone: The core stops making energy");
  L.setWords(work.pieces[2], ["left", "points", 1], " Near\nus "); assert.equal(work.pieces[2].left.points[1], "Near us");
  L.setWords(work, ["title"], "New"); assert.equal(work.title, "New");
});
test("the saved files are real Office files holding the words", async () => {
  for (const [work, ext, part] of [[SLIDES, "pptx", "ppt/slides/slide1.xml"], [DOCUMENT, "docx", "word/document.xml"], [SHEET, "xlsx", "xl/worksheets/sheet1.xml"]]) {
    const bytes = await makeFile(work, ext); assert.deepEqual([...bytes.subarray(0, 4)], [0x50, 0x4b, 3, 4]);
    assert.ok(Buffer.from(bytes).includes(part), `${ext} has ${part}`);
  }
  assert.match(new TextDecoder().decode(await makeFile(SLIDES, "md")), /^# The Birth of Black Holes\n/);
  assert.equal(S.fileName({ ...SLIDES, title: "Q3: plan / draft?." }), "Q3 plan draft.pptx");
});
test("SLIDES-3D-1: a slide stands in its place, in PowerPoint too, and its words can be read there", async () => {
  const file = name => readFileSync(new URL(`../ui/assets/slides/${name}.jpg`, import.meta.url)), at = code => code.match(/../g).map(c => { const v = parseInt(c, 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }), light = code => { const [r, g, b] = at(code); return .2126 * r + .7152 * g + .0722 * b; };
  const reads = (a, b) => { const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x); return (hi + .05) / (lo + .05); };
  for (const theme of Object.values(L.THEMES)) {
    for (const [words, on] of [["ink", "bg"], ["soft", "bg"], ["ink", "panel"], ["soft", "panel"], ["accent", "panel"], ["accent", "bg"], ["glow", "bg"]]) assert.ok(reads(theme[words], theme[on]) >= 4.5, `${theme.name}: ${words} on ${on}, ${reads(theme[words], theme[on])}`);
    for (const name of theme.place ? [theme.place, `${theme.place}-page`] : []) assert.ok(file(name).length > 4000 && file(name).length < 140_000, name);
  }
  const places = [L.titleSlide(SLIDES), ...SLIDES.pieces.map((_, i) => L.pieceSlide(SLIDES, i))].map(slide => slide.place);
  assert.equal(places[0], "olympus"); assert.equal(places.at(-1), "olympus", "the closing thought"); assert.equal(places[1], "olympus-page");
  const asked = [], bytes = Buffer.from(await makePptx(SLIDES, null, async name => { asked.push(name); return `image/jpeg;base64,${file(name).toString("base64")}`; }));
  assert.deepEqual(asked, ["olympus", "olympus-page"], "each is read once"); assert.match(bytes.toString("latin1"), /ppt\/media\/[^\0]*?\.jpe?g/);
  assert.ok((await makePptx(SLIDES, null, async () => { throw new Error("gone"); })).length > 1000, "without it the slides are still saved");
});
test("a budget says what is left over, and remarks are no rows", () => {
  const sheet = S.readSheet("Title: Budget\n| Category | Planned | Actual |\n|---|---|---|\n| Rent | 1200 | 1200 |\n| Income | 4000 | 3900 |\n| Food | 500 | 640.5 |\n| Food Notes | | |\n| Side income | 100 | |\n| Notes | | |");
  assert.deepEqual(sheet.rows.slice(1).map(row => row[0]), ["Rent", "Income", "Food", "Side income", "Notes"]);
  const { total } = S.sheetCells({ ...sheet, rows: sheet.rows.slice(0, 5) });
  assert.deepEqual(total, [{ value: "Left over" }, { formula: "SUM(B3,B5)-SUM(B2,B4)", value: 2400 }, { formula: "SUM(C3,C5)-SUM(C2,C4)", value: 2059.5 }]);
  // Income alone, or a cost that only sounds like it, is added up as before.
  assert.equal(S.sheetCells({ rows: [["Source", "Amount"], ["Salary", "10"], ["Other income", "5"]] }).total[1].formula, "SUM(B2:B3)");
  assert.equal(S.sheetCells({ rows: [["Item", "Cost"], ["Income tax", "10"], ["Paint", "5"]] }).total[1].value, 15);
});
test("every part a PowerPoint file lists is in the file", async () => {
  const bytes = Buffer.from(await makeFile(SLIDES, "pptx")), parts = new Map();
  // The list at the end of a zip names every part and where it starts.
  for (let at = bytes.readUInt32LE(bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])) + 16); bytes.readUInt32LE(at) === 0x02014b50;) {
    const [name, extra, note] = [28, 30, 32].map(o => bytes.readUInt16LE(at + o)), start = bytes.readUInt32LE(at + 42), data = start + 30 + bytes.readUInt16LE(start + 26) + bytes.readUInt16LE(start + 28);
    const raw = bytes.subarray(data, data + bytes.readUInt32LE(at + 20)); parts.set(bytes.toString("utf8", at + 46, at + 46 + name), bytes.readUInt16LE(at + 10) ? inflateRawSync(raw) : raw); at += 46 + name + extra + note;
  }
  const listed = [...parts.get("[Content_Types].xml").toString().matchAll(/PartName="\/([^"]+)"/g)].map(m => m[1]);
  assert.ok(listed.includes("ppt/slideMasters/slideMaster1.xml") && listed.includes("ppt/slides/slide3.xml"));
  assert.deepEqual(listed.filter(name => !parts.has(name)), []);
});
test("finished work is kept on the device and checked when it is read back", () => {
  const store = new Map(), storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  assert.equal(S.saveWorks([SLIDES, DOCUMENT, SHEET], storage), true);
  assert.deepEqual(S.loadWorks(storage).map(w => w.title), [SLIDES.title, DOCUMENT.title, SHEET.title]); assert.deepEqual(S.loadWorks(storage)[2].pieces[0].sheet, SHEET.pieces[0].sheet);
  storage.setItem("athena.studio.works.v1", '[{"kind":"__proto__","pieces":[]},{"kind":"slides","pieces":[{"state":"done","layout":"table","rows":"x"},null]},7]'); assert.deepEqual(S.loadWorks(storage), []);
  storage.setItem("athena.studio.works.v1", "{"); assert.deepEqual(S.loadWorks(storage), []);
  assert.equal(S.saveWorks([SLIDES], { setItem() { throw new Error("full"); } }), false);
});
test("prompts forbid invented facts and fit the app's message limit", () => {
  const long = "a ".repeat(3000);
  for (const prompt of [S.planPrompt({ kind: "slides", brief: "x".repeat(900), source: long }), S.piecePrompt(SLIDES, 1, { change: "shorter", source: long }), S.piecePrompt(DOCUMENT, 0), S.sheetPrompt({ brief: "a budget", source: long })])
    assert.ok(new TextEncoder().encode(prompt).length < 12000);
  assert.match(S.piecePrompt(DOCUMENT, 0), /Do not make up figures/); assert.match(S.piecePrompt(DOCUMENT, 0, { source: "x" }), /Do not add facts of your own/);
});
test("the Studio is wired into the app and its save goes through the native window", () => {
  const app = read("../ui/app.js"), html = read("../ui/index.html"), native = read("../src-tauri/src/made_file.rs");
  assert.match(html, /id="nav-studio"/); assert.match(html, /<dialog id="studio"/); assert.match(app, /invoke\("save_made_file"/); assert.match(native, /blocking_save_file/); assert.match(read("../src-tauri/src/lib.rs"), /made_file::save_made_file/);
  assert.match(read("../ui/tool-library.mjs"), /"nav-studio"/); assert.match(read("../ui/olympus-entities.mjs"), /"nav-studio": "studio"/);
});

test("a budget keeps every figure it was given and gets none it was not", () => {
  const sheet = S.givenSheet("Make a monthly budget: income 4200, rent 1500, food 600, car 350, phone 60, fun 300");
  assert.deepEqual(sheet.rows.slice(0, 3), [["Category", "Planned", "Actual"], ["Income", "4200", ""], ["Rent", "1500", ""]]); assert.equal(sheet.title, "Monthly budget");
  assert.deepEqual(S.sheetCells(sheet).total.map(c => c.value), ["Left over", 1390, 0]);
  assert.deepEqual(S.givenSheet("make a budget: I make $4,200 a month, $1500 for rent and $60 for phone").rows.slice(1), [["Income", "4200", ""], ["Rent", "1500", ""], ["Phone", "60", ""]]);
  assert.deepEqual(S.givenSheet("make a spreadsheet of my bills: electric 120, water 40, internet 70").rows[0], ["Item", "Amount"]);
  assert.ok(S.givenSheet("make me a budget").rows.slice(1).every(row => row[1] === "" && row[2] === ""));
  for (const text of ["Make a budget for a wedding", "spreadsheet of my bills: electric 120 on the 5th, water 40 on the 12th, internet 70 on the 20th", "make a spreadsheet to track my workouts"]) assert.equal(S.givenSheet(text), null, text);
  const made = { title: "x", rows: [["Item", "Quantity", "Price each"], ["Tent", "1", "120"], ["Chair", "4", "25"]], formulas: [] };
  assert.deepEqual(S.onlyGiven(made, "camping for 4 people, the tent costs 120").rows.slice(1), [["Tent", "1", "120"], ["Chair", "4", ""]]);
  assert.equal(S.onlyGiven(made, "with rough prices"), made);
});

test("WHOLE-1: a text from a Wikipedia article names it at the end, a text of her own does not", () => {
  const work = { ...SLIDES, source: "Wikipedia: French Revolution" }, line = "Source: Wikipedia, “French Revolution”, en.wikipedia.org/wiki/French_Revolution";
  assert.equal(sourceLine(work), line); assert.equal(sourceLine({ ...work, source: "notes.pdf" }), ""); assert.equal(sourceLine({ ...work, kind: "sheet" }), ""); assert.equal(sourceLine(SLIDES), "");
  assert.ok(S.workMarkdown(work).endsWith(`\n\n${line}\n`)); assert.ok(L.titleSlide(work).boxes.some(box => box.text === line && !box.path)); assert.equal(L.titleSlide(SLIDES).boxes.some(box => /^Source/.test(box.text ?? "")), false);
  const plan = title => S.readPlan("document", `Title: ${title}\n1. One | a\n2. Two | b`).title; assert.equal(plan("The French Revolution Report Outline"), "The French Revolution"); assert.equal(plan("Outline"), "Outline"); assert.equal(plan("Volcano Basics"), "Volcano Basics");
});
test("PAPER-LOOK-1: a saved table has a deep blue head with white words, in Word and in Excel", async () => {
  const word = part(await makeFile(DOCUMENT, "docx"), "word/document.xml"), head = word.slice(word.indexOf("<w:tbl>"), word.indexOf("</w:tr>")); assert.match(head, /w:fill="12305F"/); assert.match(head, /w:color w:val="FFFFFF"/); assert.doesNotMatch(word, /EEE8D8/);
  const styles = part(await makeFile(SHEET, "xlsx"), "xl/styles.xml"); assert.match(styles, /12305F/i); assert.match(styles, /FFFFFF/i); assert.match(styles, /F3F7FC/i);
});
test("FILES-SEEN-1: long steps stand in two rows, and a column of notes is wider than one of prices", async () => {
  const many = { ...SLIDES.pieces[1], layout: "steps", points: Array.from({ length: 6 }, (_, i) => `Point ${i + 1}: this one has quite a few more words than usual, because people write long sentences on their slides`) }, work = { ...SLIDES, pieces: [many] };
  const { boxes } = L.pieceSlide(work, 0), rest = boxes.filter(box => box.path?.[2] === "rest"); assert.equal(rest.length, 6); assert.equal(new Set(rest.map(box => box.y)).size, 2); assert.ok(rest.every(box => box.size >= 15 && box.y + box.h <= 6.7));
  const few = L.pieceSlide({ ...work, pieces: [{ ...many, points: many.points.map((_, i) => `Step ${i}: short`) }] }, 0).boxes.filter(box => box.path?.[2] === "rest"); assert.equal(new Set(few.map(box => box.y)).size, 1);
  const word = part(await makeFile({ ...DOCUMENT, pieces: [{ heading: "", covers: "", state: "done", blocks: [{ type: "table", rows: [["Thing", "Price", "Note"], ["Tram", "€3", "buy it on board, or use the day ticket, which is cheaper after the third ride"]] }] }] }, "docx"), "word/document.xml"), widths = [...word.matchAll(/<w:gridCol w:w="(\d+)"/g)].map(([, w]) => Number(w));
  assert.ok(widths[2] > widths[1] * 3 && widths.reduce((a, b) => a + b) <= 9360, widths.join(" "));
});
