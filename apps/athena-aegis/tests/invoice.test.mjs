// INVOICE-1: which sentences ask for an invoice, the sums to the cent, numbers in
// each language, what is kept, where the words stand and what is in the PDF.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { dayText, layoutInvoice } from "../ui/invoice-layout.mjs";
import { answerInvoice, moneyFor, parseInvoiceRequest } from "../ui/invoice-source.mjs";
import { INVOICES_KEY, LIMITS, cleaned, createInvoices, dayAfter } from "../ui/invoice-store.mjs";
import { lineTotal, moneyText, numberText, priceText, readAmount, sumsOf, typedAmount } from "../ui/invoice-sums.mjs";
import { invoiceFile } from "../ui/invoice-view.mjs";
import { faceRuler, paintPdf, strangeLetters } from "../ui/paper-draw.mjs";
import { PAPERS } from "../ui/resume-layout.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { pdfLibrary } from "../ui/pdf-library.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { KEPT, countKept } from "../ui/privacy.mjs";

const store = (value = null) => { const map = new Map(value === null ? [] : [[INVOICES_KEY, typeof value === "string" ? value : JSON.stringify(value)]]); return { map, getItem: key => map.get(key) ?? null, setItem: (key, text) => void map.set(key, text), removeItem: key => void map.delete(key) }; };
const book = (storage = null, day = "2026-12-26T10:00:00") => { let n = 0; return createInvoices({ storage, now: () => new Date(day), id: () => `new-${++n}` }); };
const line = (what, many, each) => ({ what, many, each }), made = lines => ({ action: "make", kind: "invoice", ...lines });
const FULL = cleaned({ id: "a", number: "2026-014", date: "2026-12-26", from: "Ann's Garden Care", reach: "ann@example.com\n555 0100", to: "Zoë Müller", toReach: "12 Garden Street\nSpringfield", lines: [line("Gardening, per hour", "3", "40"), line("Soil", "2.5", "8.25"), line("A word without a price", "", "")], tax: "8.25", taxName: "Sales tax", pay: "Bank transfer", note: "Thank you!" });

test("an invoice is asked for in plain words, with everything that was said on it", () => {
  for (const ask of ["make an invoice", "Hey Athena, can you create an invoice please?", "I need a new invoice", "make an invoice as a PDF", "haz una factura", "crie uma fatura", "fai una fattura", "fais-moi une facture", "erstelle eine Rechnung"]) assert.deepEqual(parseInvoiceRequest(ask), made(), ask);
  for (const [ask, want] of [
    ["Make me an invoice for Sarah", { to: "Sarah" }], ["erstelle eine Rechnung für Frau Weber", { to: "Frau Weber" }],
    ["invoice Sarah for 3 hours of gardening at $40", { to: "Sarah", lines: [line("Gardening, per hour", "3", "40")], sign: "$" }],
    ["Invoice Sarah for three hours of gardening at 40 dollars an hour and two bags of soil at $8.25", { to: "Sarah", lines: [line("Gardening, per hour", "3", "40"), line("Bags of soil", "2", "8.25")], sign: "$" }],
    ["bill Tom $250 for painting the fence", { to: "Tom", lines: [line("Painting the fence", "", "250")], sign: "$" }],
    ["make an invoice for Tom Baker for mowing and trimming, $50", { to: "Tom Baker", lines: [line("Mowing and trimming", "", "50")], sign: "$" }],
    ["invoice Acme Corp: website design $1,250.50, hosting $20", { to: "Acme Corp", lines: [line("Website design", "", "1250.5"), line("Hosting", "", "20")], sign: "$" }],
    ["can you make an invoice for Sarah for 3 hours of gardening for $120", { to: "Sarah", lines: [line("3 hours of gardening", "", "120")], sign: "$" }],
    ["invoice Kim for 4 windows at 25 each", { to: "Kim", lines: [line("Windows", "4", "25")] }],
    ["I need an invoice for my client Dana for tutoring 5 hours at 35 an hour", { to: "Dana", lines: [line("Tutoring, per hour", "5", "35")] }],
    ["make an invoice for Joe for half an hour of tutoring at $60 an hour", { to: "Joe", lines: [line("Tutoring, per hour", "0.5", "60")], sign: "$" }],
    ["make an invoice for 3 hours of gardening at $40", { lines: [line("Gardening, per hour", "3", "40")], sign: "$" }], ["invoice Sarah €50 for 3 pounds of apples", { to: "Sarah", lines: [line("3 pounds of apples", "", "50")], sign: "€" }],
    ["send Sarah an invoice for $40", { to: "Sarah", lines: [line("", "", "40")], sign: "$", send: true }],
  ]) assert.deepEqual(parseInvoiceRequest(ask), made(want), ask);
  assert.deepEqual(parseInvoiceRequest("create an estimate for Mrs. Lee for 2 days of painting at $300"), { action: "make", kind: "estimate", to: "Mrs. Lee", lines: [line("Painting, per day", "2", "300")], sign: "$" });
  assert.deepEqual(parseInvoiceRequest("make an estimate for Tom"), { action: "make", kind: "estimate", to: "Tom" });
  // What is not understood is not lost.
  assert.equal(parseInvoiceRequest("invoice Tom for the deck, 2 coats as agreed on 5/6").lines.map(one => one.what).join(" "), "Deck, 2 coats as agreed on 5/6");
  for (const ask of ["what is an invoice", "how do I write an invoice", "make an invoice template", "find the invoice from Acme", "make a quote about love", "give me an estimate of how much a new roof costs", "I need an estimate for how long the drive takes", "make an estimate of my taxes", "can you do an estimate of the crowd size", "I need an estimate for car repair", "make a bill", "bill gates", "bill me later", "write a bill for congress", "split the bill", "invoice", "pay the invoice", "remind me to send Sarah the invoice", "", "x".repeat(500)]) assert.equal(parseInvoiceRequest(ask), null, ask);
});
test("the list and what was paid are asked for once there is an invoice", () => {
  for (const [ask, want] of [["show my invoices", { action: "show", open: false }], ["who owes me money", { action: "show", open: true }], ["which invoices are unpaid?", { action: "show", open: true }], ["Sarah paid her invoice", { action: "paid", to: "Sarah" }], ["mark invoice 003 as paid", { action: "paid", number: "003" }], ["mark Sarah's invoice as paid", { action: "paid", to: "Sarah" }]]) { assert.deepEqual(parseInvoiceRequest(ask, { here: true }), want, ask); assert.equal(parseInvoiceRequest(ask), null, ask); }
  const invoices = book(), say = ask => answerInvoice(parseInvoiceRequest(ask, { here: true }), invoices).text;
  assert.equal(say("invoice Sarah Lee for 3 hours of gardening at $40"), "Here is the invoice for Sarah Lee, $120.00 in all. Check it, then save it as a PDF."); assert.match(say("send Tom an invoice for €20"), /^Here is the invoice for Tom, €20\.00 in all\. I can't send it from here/); assert.equal(say("who owes me money"), "2 invoices are unpaid: €20.00 + $120.00. They are: Sarah Lee, $120.00; Tom, €20.00.");
  assert.equal(say("Sarah paid her invoice"), "Invoice 001 for Sarah Lee is marked as paid."); assert.equal(say("Sarah paid her invoice"), "There is no unpaid invoice for Sarah."); assert.equal(say("mark invoice 9 as paid"), "There is no unpaid invoice 9."); assert.equal(say("mark invoice 2 as paid"), "Invoice 002 for Tom is marked as paid."); assert.equal(say("unpaid invoices"), "Every invoice is paid.");
  say("invoice Ann for $5"); say("invoice Ann for $6"); assert.match(say("Ann paid her invoice"), /^More than one/); assert.equal(invoices.unpaid.length, 2, "never a guess which one");
  assert.equal(moneyFor("$", "CAD"), "CAD"); assert.equal(moneyFor("$", "EUR"), "USD"); assert.equal(moneyFor("£", "USD"), "GBP"); assert.equal(moneyFor("", "JPY"), "JPY");
});
test("numbers are read the way they are typed in each language", () => {
  for (const [typed, locale, kept] of [["1,250.50", "en-US", "1250.5"], ["$1,250", "en-US", "1250"], ["1.250,50 €", "de", "1250.5"], ["1.250", "de", "1250"], ["1.250", "en-US", "1.25"], ["1,250", "de", "1.25"], ["1,5", "en-US", "1.5"], ["0.125", "de", "0.125"], ["1 250,50", "fr", "1250.5"], ["1\u202f250", "fr", "1250"], ["1.234.567", "pt-BR", "1234567"], ["12,34,567", "en-US", "1234567"], ["-20", "en-US", "-20"], ["USD 40", "en-US", "40"], ["007", "en-US", "7"], [".5", "en-US", "0.5"], ["", "en-US", ""], ["  ", "en-US", ""], ["abc", "en-US", null], ["1.2.3", "en-US", null], ["1,23,4", "en-US", null], ["$", "en-US", null], ["12 hours", "en-US", "12"], ["12 minutes", "en-US", null], ["1.23456", "en-US", null], ["12345678901", "en-US", null], ["1e5", "en-US", null]]) assert.equal(readAmount(typed, locale), kept, `${typed} (${locale})`);
  for (const locale of ["en-US", "de", "es", "fr", "it", "pt-BR"]) for (const kept of ["1250.5", "0.125", "-3", "1.25", "999999999"]) assert.equal(readAmount(typedAmount(kept, locale), locale), kept, `${kept} (${locale})`);
});
test("the sums are right to the cent", () => {
  const total = (many, each, money = "USD") => Number(lineTotal(line("", many, each), money)); assert.equal(total("3", "40"), 12000); assert.equal(total("", "40"), 4000); assert.equal(total("1.005", "100"), 10050); assert.equal(total("0.5", "0.05"), 3); assert.equal(total("0.5", "-0.05"), -3); assert.equal(total("3", "0.125"), 38); assert.equal(total("2", "1500", "JPY"), 3000); assert.equal(total("1", "1.234", "KWD"), 1234); assert.equal(lineTotal(line("x", "2", ""), "USD"), null);
  const sums = sumsOf(FULL); assert.deepEqual([sums.subtotal, sums.tax, sums.total], [14063n, 1160n, 15223n]); assert.equal(sumsOf(cleaned({ lines: Array(10).fill(line("", "", "0.1")) })).total, 100n);
  assert.equal(moneyText(123456789012345n, "USD"), "$1,234,567,890,123.45"); assert.equal(moneyText(-2005n, "USD"), "-$20.05"); assert.equal(moneyText(5n, "EUR", "de"), "0,05 €".replace(" ", moneyText(5n, "EUR", "de").at(4))); assert.equal(priceText("0.125", "USD"), "$0.125"); assert.equal(numberText("1250.5", "de"), "1.250,5");
  assert.deepEqual(strangeLetters([moneyText(100n, "INR"), moneyText(100n, "KRW"), moneyText(100n, "PLN")]), [], "a sign a PDF cannot hold is written in letters"); assert.match(moneyText(100n, "INR"), /INR/);
});
test("kept between visits, each with its own number, and a broken store is an empty one", () => {
  const storage = store(), invoices = book(storage); invoices.start(); assert.equal(storage.map.size, 0, "an empty one is nothing to keep"); assert.equal(invoices.begun, false);
  invoices.change({ to: "Sarah", from: "Ann", tax: "5", number: "2026-099", toReach: "12 Garden Street" }); const next = invoices.start({ to: "sarah" }); assert.equal(next.number, "2026-100"); assert.equal(next.from, "Ann"); assert.equal(next.tax, "5"); assert.equal(next.toReach, "12 Garden Street"); assert.equal(invoices.start({ kind: "estimate", to: "Tom" }).number, "E-001"); assert.equal(book(storage).list.length, 3);
  invoices.change({ from: "Ann & Co" }); assert.equal(invoices.list[1].from, "Ann", "an older one stays as it was sent"); invoices.start(); invoices.start(); assert.equal(book(storage).list.length, 3); assert.equal(invoices.list.length, 3);
  const { id } = invoices.list[2], gone = invoices.remove(id); assert.equal(invoices.list.length, 2); invoices.putBack(gone); assert.equal(invoices.list[2].id, id); assert.equal(invoices.now.id, id);
  for (const kept of ["{", "null", "[]", { invoices: "x" }, { invoices: [null, 5, {}] }]) assert.equal(book(store(kept)).begun, false);
  const [odd] = book(store({ invoices: [{ id: "a", to: "Tom", date: "2026-02-31", days: 3.5, money: "??", tax: "lots", lines: [{ what: 5, many: "x", each: "12.5" }, null], paid: "soon", kind: "x" }, { id: "a", to: "Twice" }] })).list; assert.deepEqual([odd.date, odd.days, odd.money, odd.tax, odd.lines[0].each, odd.lines[0].many, odd.paid, odd.kind], ["2026-12-26", 14, "USD", "", "12.5", "", "", "invoice"]);
  assert.equal(createInvoices({ storage: { getItem: () => null, setItem: () => { throw new Error("full"); } }, id: () => "a" }).start({ to: "Ann" }).to, "Ann"); const full = book(store({ invoices: Array.from({ length: LIMITS.invoices }, (_, at) => ({ id: `i${at}`, to: "Ann" })) })); assert.equal(full.start({ to: "Tom" }), null); assert.match(answerInvoice(parseInvoiceRequest("make an invoice for Tom"), full).text, /^There is no room/);
  assert.equal(dayAfter("2026-12-26", 14), "2027-01-09"); const late = book(store({ invoices: [{ ...FULL, date: "2026-12-01" }, { ...FULL, id: "b" }] })); assert.deepEqual(late.list.map(late.isLate), [false, true]);
});
const texts = pages => pages.flat().filter(op => op.t === "text").map(op => op.text);
test("every word is on the paper, inside its edges, in every language and on both papers", async () => {
  const measure = await faceRuler("sans"), long = cleaned({ ...FULL, from: "W".repeat(90), to: "N".repeat(90), number: "9".repeat(24), taxName: "T".repeat(30), money: "IDR", paid: "2026-12-30", lines: Array.from({ length: 40 }, (_, at) => line(`Line ${at} ${"with many words ".repeat(5)}`, "99999.5", "999999999")) });
  for (const locale of ["en-US", "de", "fr", "pt-BR"]) for (const paper of Object.keys(PAPERS)) for (const invoice of [FULL, { ...FULL, kind: "estimate" }, long, cleaned({ lines: [line("Logo", "", "100")] })]) {
    const [width, height] = PAPERS[paper], pages = layoutInvoice(invoice, { paper, measure, locale });
    for (const ops of pages) { const lines = ops.filter(op => op.t === "text"); for (const op of lines) assert.ok(op.x >= 53 && op.x + op.w <= width - 53 && op.y > 0 && op.y < height - 40, `${locale} ${paper}: ${op.text} ${op.x} ${op.w} ${op.y}`);
      for (const [at, one] of lines.entries()) for (const other of lines.slice(at + 1)) assert.ok(Math.abs(one.y - other.y) > 8 || one.x + one.w <= other.x + .5 || other.x + other.w <= one.x + .5, `${locale} ${paper}: “${one.text}” on “${other.text}”`); }
  }
  const said = texts(layoutInvoice(FULL, { measure })); for (const words of ["INVOICE", "2026-014", dayText("2026-12-26"), "January 9, 2027", "Zoë Müller", "$20.63", "2.5", "A word without a price", "$140.63", "Sales tax (8.25%)", "$152.23", "Bank transfer", "Thank you!"]) assert.ok(said.includes(words), words);
  assert.ok(!texts(layoutInvoice(cleaned({ lines: [line("Logo", "", "100")] }), { measure })).includes("Quantity"), "nothing to multiply"); const paid = texts(layoutInvoice({ ...FULL, paid: "2026-12-30" }, { measure })); assert.ok(paid.includes("Paid on December 30, 2026")); assert.ok(!paid.includes("How to pay"));
  const pages = layoutInvoice(long, { measure }); assert.ok(pages.length > 1); for (const ops of pages.slice(0, -1)) assert.ok(texts([ops]).includes("Description"), "the heads stand on every page with lines");
});
test("INVOICE-LOOK-1: the sum stands whole in its box, and the mark is the first letter of the name", async () => {
  const measure = await faceRuler("sans");
  for (const invoice of [FULL, cleaned({ ...FULL, money: "IDR", lines: [line("Roof", "99999.5", "999999999")] }), cleaned({ lines: [line("Logo", "", "100")] })]) for (const locale of ["en-US", "de"]) {
    const ops = layoutInvoice(invoice, { measure, locale }).flat(), at = ops.findIndex(op => op.t === "text" && op.text === "Total"), box = ops.slice(0, at).findLast(op => op.t === "rect");
    for (const op of ops.filter(op => op.t === "text" && op.y === ops[at].y)) assert.ok(op.x >= box.x && op.x + op.w <= box.x + box.w && op.y < box.y + box.h && op.y - op.size * .75 > box.y, `${op.text} ${JSON.stringify(box)}`);
  }
  assert.ok(texts(layoutInvoice(cleaned({ ...FULL, from: "“zoë” & Co" }), { measure })).includes("Z")); assert.ok(!texts(layoutInvoice(cleaned({ lines: [line("Logo", "", "100")] }), { measure })).some(text => text.length === 1 && /[A-Z]/.test(text)), "no name, no mark");
});
test("the PDF holds real text", async () => {
  const measure = await faceRuler("sans"), pages = layoutInvoice(FULL, { paper: "a4", measure }), bytes = await paintPdf(pages, { size: PAPERS.a4, title: "Invoice 1" }), { PDFDocument } = await pdfLibrary(), file = await PDFDocument.load(bytes); assert.equal(file.getPageCount(), pages.length); assert.equal(file.getTitle(), "Invoice 1");
  assert.equal(invoiceFile("Invoice", "A/7", 'Ann "B" Lee.'), "Invoice A 7, Ann B Lee"); assert.equal(invoiceFile("Rechnung", "", ""), "Rechnung");
});
test("what she and the page say is known in every language", async () => {
  const page = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8"), start = page.indexOf('<dialog id="invoice"'), dialog = page.slice(start, page.indexOf("</dialog>", start)), [view, layout, source] = ["view", "layout", "source"].map(name => readFileSync(new URL(`../ui/invoice-${name}.mjs`, import.meta.url), "utf8"));
  const said = [...[...dialog.matchAll(/>([^<>\s×][^<>]*)</g), ...dialog.matchAll(/aria-label="([^"]+)"/g), ...view.matchAll(/(?:say|button|make)\((?:"[a-z]+", )?(?:"[a-z-]*", )?"([A-Z][^"]+)"|\? "([A-Z][^"]+)"|: "([A-Z][^"]+)"|\["([A-Z][^"]+)", /g), ...layout.matchAll(/words\((?:estimate \? )?"([^"]+)"(?: : "([^"]+)")?\)/g), ...source.matchAll(/text: "([A-Z][^"]+)"/g)].flatMap(hit => hit.slice(1).filter(Boolean)).filter(text => !/^(?:Alex Morgan|Sam Rivera)$/.test(text)),
    "Paid on December 26, 2026", "Within 14 days", "Line 2", "Remove line 2", "This is a new one, number 002.", "Still to come: $20.00", "A PDF from here cannot hold these letters: ł ż", "One invoice is unpaid: $20.00.", "2 invoices are unpaid: $20.00 + €5.00.", "Invoice 002 for Tom is marked as paid.", "There is no unpaid invoice for Tom.", "There is no unpaid invoice 9."];
  for (const kind of ["invoice", "estimate"]) for (const to of ["", "Tom"]) for (const lines of [[], [line("x", "", "5")]]) for (const send of [false, true]) for (const tax of ["", "5"]) { const invoices = book(); invoices.start({ to: "Ann", kind: "estimate", tax }); said.push(answerInvoice({ action: "make", kind, to, lines, send }, invoices).text); }
  assert.ok(said.length > 90); for (const code of ["es", "fr", "de", "it", "pt"]) { const translate = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default); for (const text of said) { const told = translate(text); assert.ok(told, `${code}: ${text}`); assert.doesNotMatch(told, /\b(?:your|the|from|what)\b/i, `${code}: ${told}`); } }
});
test("it stays on the device, is closed to a child, and Privacy counts it", () => {
  for (const file of ["sums", "store", "layout", "source", "view"]) assert.doesNotMatch(readFileSync(new URL(`../ui/invoice-${file}.mjs`, import.meta.url), "utf8"), /https?:|localStorage|innerHTML|fetch\(/);
  assert.ok(!CHILD_SCREENS.includes("nav-invoice")); const storage = store(), invoices = book(storage); invoices.start({ to: "Ann" }); invoices.start({ to: "Tom" }); assert.equal(countKept(KEPT.find(kind => kind.id === "invoices"), storage), 2); invoices.forget(); assert.equal(storage.map.size, 0);
});
