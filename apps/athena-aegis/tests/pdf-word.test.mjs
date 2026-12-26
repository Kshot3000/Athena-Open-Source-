// PDF-WORD-1: a PDF as a Word document. Pictures and scans need a page to draw on: pdf-word-browser.mjs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { readDocument } from "../ui/document-text.mjs";
import { furniture, readPage } from "../ui/pdf-layout.mjs";
import { fontFor, pdfToWord, readPdfPages, readerPieces, wholeText, wordSaid } from "../ui/pdf-word.mjs";
import { writerKind } from "../ui/writer-logic.mjs";
import { parseWriterRequest, writerAnswer } from "../ui/writer-source.mjs";
import { routeOf } from "./everyday/route.mjs";
import { LONG, columnsPdf, listPdf, reportPdf } from "./pdf-word-files.mjs";

const plain = block => block.runs.map(run => run.text).join(""), blocksOf = async bytes => wholeText(await readPdfPages(bytes)), cellText = cell => cell.blocks.map(plain).join(" / ");

test("asked for in plain words, about a PDF in the chat or one still to choose", () => {
  for (const said of ["turn this pdf into word", "Can you convert my PDF to a Word document?", "pdf to word", "save this pdf as word", "export this pdf to docx", "make a word document from this pdf", "make this pdf editable", "I want to edit the text in this pdf", "change some words in this pdf", "open this pdf in word", "turn a scanned pdf into word", "copy the text from this pdf",
    "convierte este pdf a word", "convertis ce pdf en word", "wandle dieses pdf in word um", "converti questo pdf in word", "converta este pdf para word"]) {
    assert.deepEqual(parseWriterRequest(said), { pdf: true }, said); assert.equal(routeOf(said), "writer", said);
  }
  assert.deepEqual(parseWriterRequest("turn this pdf into word", { pdf: true }), { pdf: true, here: true }); assert.deepEqual(parseWriterRequest("convert a pdf to word", { pdf: true }), { pdf: true }, "another one is still to be chosen");
  assert.deepEqual(parseWriterRequest("convert it to word", { pdf: "new" }), { pdf: true, here: true }); assert.equal(parseWriterRequest("convert it to word", { pdf: true }), null, "later on, it may be her answer");
  for (const [said, want] of [["sign this pdf", "pdf"], ["edit this pdf", "pdf"], ["make this pdf smaller", "pdf"], ["turn my photos into a pdf", "pdf"], ["make a word document about rome", "studio"]]) assert.equal(routeOf(said), want, said);
  for (const said of ["what is a pdf", "summarize this pdf", "what words are in this pdf", "is word better than pdf"]) assert.equal(parseWriterRequest(said, { pdf: true }), null, said);
  for (const wish of [{ pdf: true }, { pdf: true, here: true }]) assert.match(writerAnswer(wish), /PDF itself stays as it is\.$/); assert.equal(writerKind("Lease.PDF"), "pdf");
});
test("lines become paragraphs, headings and lists again", async () => {
  const { sections: [{ blocks }], head, foot, start } = await blocksOf(await reportPdf()), texts = blocks.filter(block => block.kind === "text");
  assert.deepEqual([head.map(({ text }) => text), foot.map(({ text }) => text), start], [["Garden club report"], ["Page \u0001 of \u0002"], 1], "what is on every page is no part of the text");
  assert.equal(plain(texts[0]), "The garden in spring"); assert.equal(texts[0].heading, 0); assert.ok(texts[0].runs[0].bold); assert.deepEqual([texts[1], texts[2]].map(plain), [LONG, LONG]);
  const need = texts.find(block => plain(block) === "What we need"); assert.equal(need.heading, 1); assert.equal(need.runs[0].color, "1F4C9E"); assert.equal(texts[1].runs[0].color, "", "black is left to the reader's own black");
  const lists = texts.filter(block => block.list); assert.deepEqual(lists.map(block => block.list.dot ?? block.list.n), ["•", "•", 1, 2, 3]); assert.match(plain(lists[0]), /^Twenty bags .* since the front gate is too narrow for the truck$/); assert.equal(plain(lists[2]), "Order the soil");
  assert.match(plain(texts.at(-1)), /The club meets again when the days are longer and the first of the roses behind the library are open\.$/, "a sentence goes on over the page break");
  const tab = texts.find(block => block.tabs); assert.deepEqual(tab.runs.map(run => [run.text, !!run.tab]), [["Olive Park", false], ["June 4, 2026", true]]); assert.ok(tab.tabs[0].right);
});
test("a drawn table keeps its rows, its wide box and the words that wrap in it", async () => {
  const { sections: [{ blocks }] } = await blocksOf(await reportPdf()), table = blocks.find(block => block.kind === "table"); assert.ok(table.drawn);
  assert.deepEqual(table.rows.map(row => row.map(cellText)), [["Item", "How many", "Price"], ["Soil from the shop near the old railway station that also delivers", "20", "$140.00"], ["Spades", "6", "$89.40"], ["Total", "$229.40"]]);
  assert.deepEqual(table.rows.map(row => row.map(cell => cell.wide)), [[1, 1, 1], [1, 1, 1], [1, 1, 1], [2, 1]]); assert.deepEqual(table.widths.map(Math.round), [228, 120, 120]);
});
test("a table without lines, and two columns that are none", async () => {
  const list = (await blocksOf(await listPdf())).sections[0].blocks; assert.equal(list.length, 1); assert.equal(list[0].drawn, false);
  assert.deepEqual(list[0].rows.map(row => row.map(cellText)), [["Sam Reed", "Owner of the bakery", "555-0101"], ["Ana Cole", "Manager", "555-0102"], ["Joe Hill", "Teacher", "555-0103"]]);
  const columns = (await blocksOf(await columnsPdf())).sections[0].blocks.map(plain); assert.deepEqual(columns, ["On the growth of roses near the water of a river", ...[1, 2].flatMap(k => [1, 2, 3].map(part => `Part ${part} of column ${k}. ${LONG}`))]);
});
test("the Word file holds every word, and its numbers count on", async () => {
  const pdf = await reportPdf(), made = await pdfToWord(pdf, { title: "Report" }), read = await readDocument("Report.docx", made.bytes), text = read.parts.map(part => part.text).join("\n"), words = text => text.match(/[\p{L}\p{N}$.]+/gu).sort();
  assert.equal(made.total, 3); assert.deepEqual([made.scanned, made.pictured, made.partial], [[], [], false]); assert.match(text, /The garden in spring/);
  const before = (await readDocument("Report.pdf", pdf)).parts.map(part => part.text).join("\n").replace(/Garden club report|Page \d of 3|•|^\d\. ?$|^\d\.(?= )/gm, ""), left = words(text);
  for (const word of words(before)) { const at = left.indexOf(word); assert.ok(at >= 0, `"${word}" is in the Word file`); left.splice(at, 1); }
});
test("what the text reader finds in a scan gets a place and one size", () => {
  const line = (text, x, y, tall) => ({ text, sure: 1, corners: [[x, y], [x + .5, y], [x + .5, y + tall], [x, y + tall]] }), pieces = readerPieces([line("The lease", .1, .1, .04), line("The tenant keeps", .1, .2, .02), line("the home clean", .1, .23, .021), line("and in order.", .1, .26, .019)], 612, 792);
  assert.equal(new Set(pieces.slice(1).map(({ size }) => size)).size, 1, "small differences between lines are no other letters"); assert.ok(pieces[0].size > 1.5 * pieces[1].size); assert.deepEqual(readerPieces([line(" ", 0, 0, .02)], 612, 792), []);
});
test("a file with nothing in it, a locked one and a broken one say so", async () => {
  await assert.rejects(pdfToWord(new TextEncoder().encode("%PDF-1.7 nothing")), error => /damaged/.test(error.plain));
  await assert.rejects(pdfToWord(await reportPdf({ lock: { userPassword: "olive", ownerPassword: "boss" } })), error => /has a password/.test(error.plain));
  await assert.rejects(pdfToWord(await reportPdf({ lock: { userPassword: "", ownerPassword: "boss", permissions: { modifying: false } } })), error => /locked against changes/.test(error.plain));
  await assert.rejects(pdfToWord(await reportPdf(), { alive: () => false }), { stopped: true });
  assert.deepEqual(furniture([{ parts: [], height: 792 }]).head, null); assert.deepEqual(readPage({ parts: [] }, { x0: 72, x1: 540 }), []);
});
test("typefaces Word has, and its nearest for the others", () => {
  assert.deepEqual(["BAAAAA+Calibri-Bold", "TimesNewRomanPSMT", "ArialMT", "CMR10", "Inter"].map(name => fontFor(name, "sans-serif")), ["Calibri", "Times New Roman", "Arial", "Times New Roman", "Arial"]); assert.equal(fontFor("Odd", "serif"), "Times New Roman"); assert.equal(fontFor("Odd", "monospace"), "Courier New");
});
test("every new text is there in all five languages", async () => {
  const code = ["pdf-word.mjs", "writer-source.mjs", "writer-view.mjs"].map(name => readFileSync(new URL(`../ui/${name}`, import.meta.url), "utf8")).join("\n"), texts = [...code.matchAll(/"([A-Z][^"\n]{12,}[.…?])"/g)].map(hit => hit[1]); texts.push("Reading page {} of {}…", "Reading the picture on page {} of {}…", "Choose a Word file or a PDF", "Change the words");
  for (const made of [{ partial: true }, { scanned: [1], pictured: [] }, { scanned: [], pictured: [1] }, { scanned: [], pictured: [] }]) assert.ok(texts.includes(wordSaid(made)));
  for (const code of ["de", "es", "fr", "it", "pt"]) { const words = Object.values(await import(`../ui/lang/${code}.mjs`)).find(value => value && typeof value === "object"); assert.deepEqual(texts.filter(text => !words[text]), [], code); }
});
