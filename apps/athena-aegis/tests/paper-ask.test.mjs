// ASK-PAPER-1: in a long paper the right page is found for everyday words, and the payments of a PDF statement are added up.
import assert from "node:assert/strict";
import { test } from "node:test";
import { DOCS, KNOWN, NEW } from "./everyday/papers.mjs";
import { linesPdf } from "./pdf-files.mjs";
import { documentForModel, outlineOf, pickPassages, readInParts, splitDocument } from "../ui/document-passages.mjs";
import { readDocument, withoutRunningHeads } from "../ui/document-text.mjs";
import { readyWords } from "../ui/document-passages.mjs";
await readyWords();
import { askFile, factsOfFile, withStatement } from "../ui/table-file.mjs";

const US = { language: "en", region: "en-US", currency: "USD" }, now = new Date(2027, 0, 15, 12);
const missed = (asks, budget) => Object.entries(asks).flatMap(([name, list]) => list.filter(([said, want]) => !pickPassages(DOCS[name], said, { budget }).text.includes(want)).map(([said]) => `${name}: ${said}`));

test("everyday questions find the page that answers them, on a PC and with the small room of a phone", () => {
  assert.ok(Object.keys(KNOWN).every(name => readInParts(DOCS[name]))); assert.deepEqual(missed(KNOWN, 9000), []); assert.deepEqual(missed(KNOWN, 3000), []);
  const other = missed(NEW, 9000); assert.ok(other.length <= 4, `of 32 in papers the word list was not written for: ${other}`);
});

test("what is close in meaning comes with what matches by its words", () => {
  const doc = DOCS.school, said = "I want to help out in class"; assert.doesNotMatch(pickPassages(doc, said, { budget: 3000 }).text, /background check/);
  assert.match(pickPassages(doc, said, { budget: 3000, near: text => /background check/.test(text) ? .5 : .1 }).text, /background check/); assert.equal(pickPassages(doc, said, { near: () => 0 }).text, pickPassages(doc, said).text, "nothing read yet changes nothing");
});

test("the last page, page 12 and chapter 3 are what she reads, and an overview knows the titles", () => {
  const doc = structuredClone(DOCS.manual), pages = said => [...new Set(pickPassages(doc, said).passages.map(({ page }) => page))]; doc.parts[41].text = `Chapter 3: Driving\n${doc.parts[41].text}`; doc.parts[46].text = `Chapter 4: Care\n${doc.parts[46].text}`; delete doc.passages;
  assert.deepEqual(pages("what's on the last page"), [84]); assert.deepEqual(pages("what does the first page say?"), [1]); assert.deepEqual(pages("what does page 12 say"), [12]); assert.deepEqual(pages("the last two pages"), [83, 84]);
  assert.deepEqual(pages("summarize chapter 3"), [42, 43, 44, 45, 46]); assert.match(pickPassages(DOCS.lease, "what does section 7 say").text, /No animal/);
  assert.ok(outlineOf(doc).includes("Chapter 3: Driving (page 42)")); assert.match(pickPassages(doc, "summarize this").text, /^\[its titles\] .*Towing capacity \(page 37\)/); assert.ok(new TextEncoder().encode(pickPassages(doc, "summarize this").text).length <= 9100);
});

test("what stands on every page is kept once, and lines of a statement are not taken for it", () => {
  const long = withoutRunningHeads(Array.from({ length: 8 }, (_, at) => ({ page: at + 1, text: `ACME HANDBOOK\nPage ${at + 1} of 8\n\nTopic ${at} is about ${"abcdefgh"[at]}.` }))); assert.match(long[0].text, /^ACME HANDBOOK\nPage 1 of 8/); assert.ok(long.slice(1).every(({ text }) => /^Topic/.test(text)));
  const same = Array.from({ length: 8 }, (_, at) => ({ page: at + 1, text: `12/0${at + 1} NETFLIX.COM 15.49` })); assert.ok(withoutRunningHeads(same).every(({ text }) => /15\.49/.test(text)));
});

const statement = (name, text, how = US) => { const doc = withStatement({ name, kind: "pdf", total: 1, unread: [], parts: [{ page: 1, heading: "", text }] }, how); return { doc, ask: said => askFile(said, doc, { how, now })?.text ?? null }; };
test("a PDF statement: the way money went is read from the balance, a sign or the heading", () => {
  const balance = statement("checking.pdf", "Checking Jan 20, 2027\nOpening balance 1,000.00\n12/28 KROGER #412 50.00 950.00\n12/29 VENMO CASHOUT 200.00 1,150.00\n12/30 SHELL OIL 40.00 1,110.00\n01/02 CHECK 1021 100.00 1,010.00\n01/05 ZELLE FROM ANNA 60.00 1,070.00\n01/09 KROGER #412 25.50 1,044.50\n01/15 ACME PAYROLL 900.00 1,944.50\nTotal withdrawals 215.50\nTotal deposits 1,160.00");
  assert.equal(balance.doc.sure, true); assert.equal(balance.ask("how much did I spend"), "You spent $215.50, in 4 lines. Money that came in is not counted."); assert.match(balance.ask("how much came in"), /^\$1,160\.00/); assert.match(balance.ask("how much did I spend in december"), /^You spent \$90\.00 in December 2026/);
  const card = statement("card.pdf", "Statement closing date 12/31/2026\nPayments and Other Credits\n12/15 12/15 PAYMENT - THANK YOU -500.00\n12/20 12/20 AMAZON REFUND -20.00\nPurchases and Adjustments\n12/01 12/02 KROGER #412 CHICAGO IL 84.12\n12/03 12/04 DELTA AIR 0062 412.60\n12/05 12/05 UBER TRIP 18.40\n12/09 12/09 UBER TRIP 22.10\nFees Charged\n12/28 12/28 LATE FEE 29.00");
  assert.match(card.ask("how much did I spend"), /^You spent \$566\.22, in 5 lines\..*their sum is not printed in it, so check it/); assert.match(card.ask("how much did I spend on uber"), /\$40\.50.*6|\$40\.50.*7/); assert.match(card.ask("when was the late fee"), /^December 28, 2026: LATE FEE, \$29\.00/);
  const heads = statement("dec.pdf", "November 28, 2026 through December 29, 2026\nELECTRONIC WITHDRAWALS\nDec 01 Verizon Wireless $85.00\nDec 03 City Water $41.20\nDec 04 Gym Plus $29.99\nDEPOSITS AND ADDITIONS\nNov 30 Deposit 11875 $300.00\nDec 15 Acme Direct Dep $1,900.00\nATM & DEBIT CARD WITHDRAWALS\nDec 22 Card Purchase Target $54.10"); assert.match(heads.ask("how much did I spend"), /^You spent \$210\.29, in 4 lines/); assert.match(heads.ask("how much came in"), /^\$2,200\.00/);
  const german = statement("konto.pdf", "Kontoauszug 31.12.2026\n01.12. REWE Markt 45,20-\n03.12. Stadtwerke 120,00-\n05.12. Miete Dezember 1.100,00-\n15.12. Gehalt ACME 2.450,00+\n18.12. DB Vertrieb 59,90-\n20.12. REWE Markt 33,10-", { ...US, region: "de-DE", currency: "EUR" }); assert.match(german.ask("how much did I spend at rewe"), /^You spent €78\.30/); assert.match(german.ask("how much came in"), /^€2,450\.00/);
});
test("what its lines do not say is asked of the whole PDF, and other PDFs are left alone", () => {
  const { doc, ask } = statement("a.pdf", `Ending balance $4,092.82\n${Array.from({ length: 8 }, (_, at) => `12/0${at + 1} SHOP ${at} 10.00`).join("\n")}`); for (const said of ["what is my ending balance", "how much did I spend on rent", "summarize this", "who do I call about a mistake"]) assert.equal(ask(said), null, said);
  assert.match(factsOfFile(doc, { how: US }), /\$80\.00/); assert.match(documentForModel(doc, pickPassages(doc, "is that a lot?"), factsOfFile(doc, { how: US })), /Worked out from every row.*\$80\.00.*The rows:/s);
  assert.equal(statement("lease.pdf", "Rent is due on 12/01 and is 1,450.00\nCall 555-0144").doc.sheets, undefined);
});
test("the same out of a real PDF file", async () => {
  const lines = Array.from({ length: 90 }, (_, at) => `12/${String(1 + at % 28).padStart(2, "0")} ${["KROGER #412", "SHELL OIL", "NETFLIX.COM"][at % 3]} ${(10 + at / 100).toFixed(2)}`), doc = withStatement(await readDocument("statement.pdf", await linesPdf([["FIRST LAKE BANK", "December 1 - December 31, 2026", "", "Withdrawals", ...lines.slice(0, 40)], ["FIRST LAKE BANK", "", ...lines.slice(40)]])), US);
  assert.match(askFile("how much did I spend", doc, { how: US, now }).text, /^You spent \$940\.05, in 90 lines/); assert.ok(splitDocument(doc).length > 2);
});
