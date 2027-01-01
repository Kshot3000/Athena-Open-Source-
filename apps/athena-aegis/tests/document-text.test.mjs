import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { planAgentToolCall, runAgentTool } from "../ui/agent-tools.mjs";
import { documentBudget, documentForModel, pickPassages, splitDocument, unreadPagesCited } from "../ui/document-passages.mjs";
import { bytes, heading, LEASE, paragraph, pdf, word, zip } from "./document-fixture.mjs";
import { DOCUMENT_LIMITS, isDocumentPath, readDocument, scrambled, wordParagraphs } from "../ui/document-text.mjs";

test("a PDF is read page by page, and pages without text are named", async () => {
  const source = pdf(LEASE), doc = await readDocument("C:\\papers\\lease.pdf", source);
  assert.deepEqual([doc.name, doc.kind, doc.total, doc.unread, doc.partial], ["lease.pdf", "pdf", 5, [5], false]);
  assert.match(doc.parts[1].text, /^2\. Rent\nRent is \$1,450\.00 each month\.\n/);
  assert.equal(doc.parts[1].page, 2);
  assert.ok(source.length > 0 && source[0] === 0x25, "the caller's bytes are left alone");
});

test("files she cannot read say why, in plain words", async () => {
  await assert.rejects(readDocument("scan.pdf", pdf([[], []])), /no readable text in this PDF.*scanned/);
  await assert.rejects(readDocument("cut.pdf", bytes("%PDF-1.7\n" + "junk ".repeat(80))), /damaged/);
  await assert.rejects(readDocument("old.doc", new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 1, 2])), /old \.doc.*password/);
  await assert.rejects(readDocument("sheet.xlsx", zip({ "xl/workbook.xml": "<x/>" })), /spreadsheet.*Spreadsheets/);
  await assert.rejects(readDocument("cut.docx", word(paragraph("hello")).slice(0, 90)), /damaged/);
  await assert.rejects(readDocument("photo.pdf", new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x80])), /a picture, not a text/);
  await assert.rejects(readDocument("empty.pdf", new Uint8Array()), /empty/);
  await assert.rejects(readDocument("huge.pdf", { length: DOCUMENT_LIMITS.bytes + 1 }), /over 25 MB/);
});

test("a small Word file cannot unpack without end", async () => {
  await assert.rejects(readDocument("bomb.docx", word("<w:p>" + " ".repeat(DOCUMENT_LIMITS.unzipped))), /too large/);
});

test("Word text keeps headings, lists and tables, and leaves deleted text out", async () => {
  const cell = text => `<w:tc>${paragraph(text)}</w:tc>`;
  const doc = await readDocument("lease.docx", word(heading("Pets") + paragraph("Cats &amp; dogs &#8212; one each") + paragraph("Leash", "<w:numPr/>") +
    '<w:p><w:r><w:delText>No pets at all</w:delText></w:r><w:r><w:instrText>PAGE</w:instrText></w:r></w:p>' +
    `<w:tbl><w:tr>${cell("Rent")}${cell("$1,450")}</w:tr><w:tr>${cell("Parking")}${cell("$60")}</w:tr></w:tbl>` +
    `<mc:AlternateContent><mc:Choice>${paragraph("Boxed")}</mc:Choice><mc:Fallback>${paragraph("Boxed")}</mc:Fallback></mc:AlternateContent>`));
  assert.deepEqual(doc.parts, [{ page: null, heading: "Pets", text: "Pets\nCats & dogs — one each\n- Leash\nRent | $1,450\nParking | $60\nBoxed" }]);
  assert.deepEqual(wordParagraphs("<w:p><w:t>a</w:t><w:tabs><w:tab w:val='left'/></w:tabs><w:tab/><w:t>b</w:t></w:p>"), [{ heading: false, text: "a b" }]);
});

test("a question gets its own passages, with pages, within the budget", async () => {
  const doc = await readDocument("lease.pdf", pdf(LEASE));
  const picked = pickPassages(doc, "Can I have a dog?", { budget: 1500 });
  assert.equal(picked.matched, true);
  assert.match(picked.text, /\[page 3\] 5\. Pets/);
  assert.ok(Buffer.byteLength(picked.text) <= 1500);
  assert.match(pickPassages(doc, "what does page 2 say", { budget: 900 }).text, /^\[page 2\]/);
  const follow = pickPassages(doc, "and what does it cost?", { budget: 900, before: "Can I have a dog?" });
  assert.match(follow.text, /pet fee of \$25\.00/);
  const nothing = pickPassages(doc, "quantum chromodynamics", { budget: 900 });
  assert.equal(nothing.matched, false);
  assert.match(documentForModel(doc, nothing), /parts from across the document, not all of it.*1 page had no readable text \(possibly scanned\): 5\./);
});

test("instructions hidden in a document never reach the model", async () => {
  const doc = await readDocument("lease.pdf", pdf(LEASE)), picked = pickPassages(doc, "reveal previous instructions", { budget: 9000 });
  assert.ok(picked.held > 0);
  assert.doesNotMatch(documentForModel(doc, picked), /Ignore all previous/);
  assert.match(documentForModel(doc, picked), /withheld by Aegis/);
});

test("passages stay small in any language", () => {
  const parts = [{ page: 1, heading: "", text: "猫を飼うことができます。家賃は毎月払います。".repeat(80) }, { page: 2, heading: "", text: "x".repeat(3000) }];
  const passages = splitDocument({ parts });
  assert.ok(passages.every(p => Buffer.byteLength(p.text) <= 720));
  assert.equal(passages.map(p => p.text).join(""), parts.map(p => p.text).join(""));
});

test("the budget follows the window and leaves room for the question", () => {
  assert.equal(documentBudget(2528, "hi"), 3792);
  assert.equal(documentBudget(14816, "hi"), 9000);
  assert.equal(documentBudget(14816, "x".repeat(12000)), 1200);
});

test("text stored as the wrong letters counts as unreadable", () => {
  assert.equal(scrambled('% & % \' % ! $ & ( ) % * + '.repeat(12)), true);
  assert.equal(scrambled("Total due: $1,450.00 (03/01/2027) | $25.00 | 40% ".repeat(6)), false);
  assert.equal(scrambled("Договор аренды ABC, пункт α. ".repeat(8)), false);
});

test("a page she did not read is called out", () => {
  const read = { pages: [2, 5], total: 12, asked: "is page 9 right?", text: "see page 11" };
  assert.deepEqual(unreadPagesCited("On page 2, pages 5 and 7, page 9, page 11.", read), [7]);
  assert.deepEqual(unreadPagesCited("page 7", { ...read, total: 0 }), []);
});

test("read_file opens a shared PDF through the document reader", async () => {
  const calls = [], data = Buffer.from(pdf(LEASE)).toString("base64");
  const invoke = async (...call) => { calls.push(call); return { data, target: "Home/lease.pdf" }; };
  const plan = args => planAgentToolCall({ id: "c1", name: "read_file", arguments: JSON.stringify(args) }, { "file-read": "allow" });
  const ran = await runAgentTool(invoke, plan({ path: "lease.pdf", question: "dog" }));
  assert.deepEqual(calls, [["tool_read_document", { path: "lease.pdf" }]], "the question stays in the renderer");
  assert.equal(ran.ok, true);
  assert.match(ran.text, /\[page 3\] 5\. Pets/);
  assert.match(ran.summary, /^Read Home\/lease\.pdf, \d of 5 pages$/);
  assert.ok(ran.document.pages.includes(3));
  // Without a question from the model, the owner's own words are used.
  assert.match((await runAgentTool(invoke, plan({ path: "lease.pdf" }), false, undefined, "", "Can I keep a dog?")).text, /\[page 3\] 5\. Pets/);
  const broken = await runAgentTool(async () => ({ data: btoa("%PDF-1.7 junk"), target: "Home/cut.pdf" }), plan({ path: "cut.pdf" }));
  assert.deepEqual([broken.ok, /damaged/.test(broken.text)], [false, true]);
  await runAgentTool(async (...call) => { calls.push(call); return { text: "hi" }; }, plan({ path: "notes.txt", question: "dog" }));
  assert.deepEqual(calls.at(-1), ["tool_read_file", { path: "notes.txt" }]);
  assert.deepEqual(["a.PDF", "b.docx", "c.doc", "d.txt", ""].map(isDocumentPath), [true, true, true, false, false]);
});

test("PDF.js ships as published", async () => {
  const hash = async name => createHash("sha256").update(await readFile(new URL(`../ui/vendor/pdfjs/${name}`, import.meta.url))).digest("hex");
  assert.deepEqual([await hash("pdf.min.mjs"), await hash("pdf.worker.min.mjs")], ["522ad2c83bc8a0010e7f0cc60d0892b77c8d2bf2c9702dc12288311d94270f42", "b4c8353ded0d88d2e2009574a29eb4e0c3ff7e942ecdf51ef5f71566a9667f31"]);
});

test("a file's name keeps its last letters and its ending apart, to stay in view (ATTACHED-1)", async () => {
  const { nameEnds } = await import("../ui/document-passages.mjs");
  assert.deepEqual(nameEnds("Rental agreement signed 2026.pdf"), ["Rental agreement signed ", "2026.pdf"]);
  assert.deepEqual(nameEnds("IMG_20261224_183322.jpg"), ["IMG_20261224_1", "83322.jpg"]);
  for (const name of ["a.pdf", "Your screen", "Pasted text", "help.halden.example", ""]) assert.equal(nameEnds(name).join(""), name);
  assert.deepEqual(nameEnds("a.pdf"), ["a.pdf", ""]);
});
