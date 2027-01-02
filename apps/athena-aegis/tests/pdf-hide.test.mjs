// PDF-BLACKOUT-1: words are found to the letter, and what is black is not in the file any more.
import { test } from "node:test";
import assert from "node:assert/strict";
import { KINDS, covered, fewWords, findOn, lettersOf, lettersRead, mayHave, onOne, pictured, pictureParts, readable } from "../ui/pdf-hide.mjs";
import { buildPdf, coverPages, isBlacked, newPage, openForWriting, turnPages } from "../ui/pdf-pages.mjs";
import { meansThatPdf, parsePdfRequest, pdfAnswer, pdfFollow } from "../ui/pdf-source.mjs";
import { PDFDocument, PDFName, PDFRawStream, PDFStream, StandardFonts, decodePDFRawStream, degrees } from "../ui/vendor/pdf-lib/pdf-lib.min.mjs";
import { routeOf } from "./everyday/route.mjs";
import { formPdf, leasePdf } from "./pdf-files.mjs";
import * as pdfjs from "../ui/vendor/pdfjs/pdf.min.mjs";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("../ui/vendor/pdfjs/pdf.worker.min.mjs", import.meta.url).href;
/** The letters of each page, as the page gets them. */
async function lettersIn(bytes) {
  const loading = pdfjs.getDocument({ data: bytes.slice(), verbosity: 0, useWasm: false, disableFontFace: true }), file = await loading.promise, out = [];
  for (let at = 1; at <= file.numPages; at++) { const page = await file.getPage(at); out.push(lettersOf(await page.getOperatorList(), pdfjs.OPS, name => page.commonObjs.get(name))); }
  await loading.destroy(); return out;
}
const near = (got, want, off = .6) => assert.ok(Math.abs(got - want) < off, `${got} is not ${want}`);
/** A line of letters of one width, to try the finding alone. */
const typed = text => { let x = 0, y = 0; const out = []; for (const sign of text) { if (sign === "\n") { x = 0; y -= 14; continue; } if (sign === "\t") { x += 40; continue; } out.push({ text: sign, from: [x, y], to: [x + 6, y], size: 10, angle: 0 }); x += 6; } return out; };
const hits = (text, wanted) => findOn(typed(text), wanted).length;

test("words are found where they stand, to the letter", async () => {
  const made = await PDFDocument.create(), font = await made.embedFont(StandardFonts.TimesRoman), before = "The tenant ", name = "Olive Park", sheet = made.addPage([612, 792]), long = (text, size) => [...text].reduce((sum, sign) => sum + font.widthOfTextAtSize(sign, size), 0);
  sheet.drawText(`${before}${name}, pays the rent.`, { x: 72, y: 600, size: 14, font }); sheet.drawText(name, { x: 300, y: 300, size: 20, font, rotate: degrees(90) });
  // Each of the two inside a drawing that is set down half as large, as letterheads are.
  const other = await PDFDocument.create(), small = other.addPage([300, 100]); small.drawText(name, { x: 10, y: 20, size: 20, font: await other.embedFont(StandardFonts.Courier) }); const [inside] = await made.embedPdf(await other.save()); sheet.drawPage(inside, { x: 100, y: 100, xScale: .5, yScale: .5 });
  const [letters] = await lettersIn(await made.save()), found = findOn(letters, { words: "olive park" }); assert.equal(found.length, 3); assert.ok(found.every(boxes => boxes.length === 1));
  const [line, up, half] = found.map(([box]) => box), left = 72 + long(before, 14), wide = long(name, 14);
  // A little more than the letters on each side, and never as far as the next word.
  near(line.x, left + wide / 2); near(line.w, wide + 14 * .16, .3); assert.ok(line.y - line.h / 2 < 597 && line.y + line.h / 2 > 611); assert.equal(line.up, 0);
  assert.equal(up.up, 90); near(up.y, 300 + long(name, 20) / 2); assert.ok(up.x < 300 && up.x > 285); near(half.w, 10 * 12 * .5 + 10 * .16, .3); near(half.x, 100 + 5 + 30);
});

test("a name over two lines gets a box on each, and a filled form is read too", async () => {
  const two = findOn(typed("write to Olive\nPark, please"), { words: "Olive Park" }); assert.equal(two.length, 1); assert.equal(two[0].length, 2); near(two[0][0].x, 54 + 15); near(two[0][1].x, 12); near(two[0][1].y - two[0][0].y, -14);
  const [letters] = await lettersIn(await formPdf()), [[box]] = findOn(letters, { words: "Olive Park" }); assert.ok(box.x > 120 && box.x < 200 && box.y > 690 && box.y < 714, JSON.stringify(box));
});

test("whole words count, however they are written", () => {
  for (const [text, words, many] of [["Ann met Ann.", "ann", 2], ["the manner of Annabelle", "Ann", 0], ["Ann's keys", "Ann", 1], ["two Parks", "Park", 1], ["OLIVE-PARK", "Olive Park", 1], ["O l i v e Park", "Olive Park", 1], ["José Muñoz", "jose munoz", 1], ["call 555-123-4567 now", "(555) 123 4567", 1], ["no 12345", "1234", 0], ["no 1234", "1234", 1], ["sent to olive.park@example.com", "olive.park@example.com", 1], ["橄榄公园在这里", "公园", 1], ["nothing", "x", 0], ["a b", "", 0], ["a b", "...", 0]]) assert.equal(hits(text, { words }), many, `${words} in ${text}`);
  const [[box]] = findOn(typed("two Parks"), { words: "Park" }); near(box.w, 30 + 1.6);
  assert.ok(mayHave("The Olive-\nPark", { words: "olive park" })); assert.ok(!mayHave("The olive", { words: "olive park" })); assert.ok(!mayHave("x", { words: "" }));
});

test("email addresses, phone numbers and account numbers, but no dates and no money", () => {
  for (const [kind, yes, no] of [
    ["email", ["write to a.b+c@example.co.uk, please", "(olive@example.com)"], ["me @ home", "a@b"]],
    ["phone", ["(555) 123-4567", "+1 555 123 4567", "+49 (0)30 1234567", "01 23 45 67 89", "555-1234", "5551234567"], ["12/31/2026", "2026-12-31", "31.12.2026", "$1 234 567", "1.234.567", "123-45-6789", "4111 1111 1111 1111", "2024\t2025\t2026", "1234567", "12"]],
    ["number", ["123-45-6789", "4111 1111 1111 1111", "DE89 3704 0044 0532 0130 00", "GB29NWBK60161331926819", "account 12345678"], ["12/31/2026", "2026-12-31", "$12345678.00", "555-123-4567", "+1 555 123 4567", "2024 2025 2026", "room 1204"]],
  ]) { assert.ok(KINDS[kind]); for (const text of yes) assert.equal(hits(text, { kind }), 1, `${kind}: ${text}`); for (const text of no) assert.equal(hits(text, { kind }), 0, `${kind}: ${text}`); }
  assert.equal(hits("a@example.com and b@example.com\nc@example.com", { kind: "email" }), 3);
});

test("what is covered already is not covered twice", () => {
  const box = { x: 100, y: 100, w: 40, h: 12, up: 0 }; assert.ok(covered(box, [{ ...box }])); assert.ok(covered(box, [{ ...box, w: 90, up: 180 }])); assert.ok(!covered(box, [{ ...box, x: 120 }])); assert.ok(!covered(box, [{ ...box, up: 90 }])); assert.ok(!covered(box, []));
});

const JPEG = Uint8Array.from(Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=", "base64"));
const flat = async () => ({ jpeg: JPEG, width: 612, height: 792 }), box = { x: 100, y: 700, w: 200, h: 20, up: 0 };
/** Everything a file holds, opened up: each object, each packed stream. */
async function inside(bytes) {
  const file = await openForWriting(bytes), out = []; for (const [, object] of file.context.enumerateIndirectObjects()) { out.push(String(object instanceof PDFStream ? object.dict : object)); if (object instanceof PDFRawStream) { try { out.push(Buffer.from(decodePDFRawStream(object).decode()).toString("latin1")); } catch { out.push(Buffer.from(object.contents).toString("latin1")); } } } return out.join("\n");
}
/** Three pages as many programs write them: one list of pictures for all, links from page to page, a form field on two of them. */
async function tangled() {
  const made = await PDFDocument.create(), { context } = made, font = await made.embedFont(StandardFonts.Helvetica); made.setTitle("SECRET-title");
  const raw = (dict, text) => context.register(context.stream(text, dict)), form = text => raw({ Type: "XObject", Subtype: "Form", BBox: [0, 0, 99, 99], Resources: {} }, `% ${text}`), image = text => raw({ Type: "XObject", Subtype: "Image", Width: 1, Height: 1, BitsPerComponent: 8, ColorSpace: "DeviceRGB" }, text);
  const deep = image("SEEN-deep"), nest = raw({ Type: "XObject", Subtype: "Form", BBox: [0, 0, 99, 99], Resources: { XObject: { Im9: deep } } }, "/Im9 Do"), shared = context.register(context.obj({ Font: { P: font.ref }, XObject: { Im1: image("SECRET-picture"), Im2: image("SEEN-picture"), Fm1: form("SECRET-drawing"), "Fm#32": nest }, Properties: { MC0: context.register(context.obj({ ActualText: "SECRET-note" })) } }));
  const sheets = ["/Im1 Do /Fm1 Do /Span /MC0 BDC BT /P 12 Tf 72 700 Td (SECRET-words) Tj ET EMC", "q /Im2 Do /Fm2 Do Q BT /P 12 Tf 72 700 Td (SEEN-words) Tj ET", "BT /P 12 Tf 72 700 Td (SEEN-last) Tj ET"].map(text => { const sheet = made.addPage([612, 792]); sheet.node.set(PDFName.of("Resources"), shared); sheet.node.set(PDFName.of("Contents"), raw({}, text)); return sheet; });
  const field = context.register(context.obj({ T: "name" })), widget = context.register(context.obj({ Type: "Annot", Subtype: "Stamp", Rect: [0, 0, 9, 9], Contents: "SECRET-comment", P: sheets[0].ref, Parent: field })); context.lookup(field).set(PDFName.of("Kids"), context.obj([widget]));
  sheets[0].node.set(PDFName.of("Annots"), context.obj([widget])); sheets[1].node.set(PDFName.of("Annots"), context.obj([{ Type: "Annot", Subtype: "Link", Rect: [0, 0, 9, 9], Dest: [sheets[0].ref, "Fit"], Parent: field }, { Type: "Annot", Subtype: "Link", Rect: [9, 9, 20, 20], A: context.register(context.obj({ S: "URI", URI: "https://example.com/SEEN-link" })) }]));
  return made.save();
}

test("nothing of a blacked out page is left in the file, wherever else it hangs", async () => {
  const sources = new Map([["a", { bytes: await tangled() }]]), pages = [0, 1, 2].map(at => newPage("a", at)), black = coverPages(pages, new Map([[pages[0].id, [box]]]));
  assert.deepEqual(black.map(isBlacked), [true, false, false]); assert.equal(black[1], pages[1]); assert.ok(!isBlacked(pages[0]));
  assert.match(await inside(sources.get("a").bytes), /SECRET-picture[\s\S]*SECRET-/);
  const out = await buildPdf(black, sources, null, { flat }), all = await inside(out); assert.doesNotMatch(all, /SECRET/);
  for (const stays of ["SEEN-picture", "SEEN-words", "SEEN-last", "SEEN-deep", "SEEN-link"]) assert.ok(all.includes(stays), stays);
  const letters = await lettersIn(out); assert.deepEqual(letters.map(page => page.map(each => each.text).join("")), ["", "SEEN-words", "SEEN-last"]);
  // A page that was only taken out does not travel along either.
  const less = await inside(await buildPdf(pages.slice(1), sources)); assert.doesNotMatch(less.replace("SECRET-title", ""), /SECRET-(?:words|picture|drawing|note|comment)/); assert.ok(less.includes("SEEN-deep"));
});

test("a page that cannot be read through becomes a picture as well, rather than taking a secret along", async () => {
  const file = await openForWriting(await tangled()), sheet = file.getPages()[1]; sheet.node.set(PDFName.of("Contents"), file.context.register(PDFRawStream.of(file.context.obj({ Filter: "Unknown", Length: 3 }), new Uint8Array([1, 2, 3]))));
  const sources = new Map([["a", { bytes: await file.save() }], ["b", { bytes: await leasePdf({ pages: 1 }) }]]), pages = [newPage("a", 0), newPage("a", 1), newPage("b", 0)], asked = [];
  const out = await buildPdf(coverPages(pages, new Map([[pages[0].id, [box]]])), sources, null, { flat: async page => { asked.push(page.id); return flat(); } }); assert.deepEqual(asked, [pages[0].id, pages[1].id]); assert.doesNotMatch(await inside(out), /SECRET/); assert.match((await lettersIn(out))[2].map(each => each.text).join(""), /Lease/);
});

test("a black box turns with its page and can be locked with a password", async () => {
  const sources = new Map([["a", { bytes: await leasePdf({ pages: 2 }) }]]); let pages = [newPage("a", 0), newPage("a", 1)]; pages = turnPages(coverPages(pages, new Map([[pages[1].id, [box]]])), new Set([pages[1].id])); assert.ok(isBlacked(pages[1])); assert.equal(pages[1].turn, 90);
  const out = await buildPdf(pages, sources, null, { flat, password: "olive" }); await assert.rejects(openForWriting(out)); assert.equal((await openForWriting(out, "olive")).getPageCount(), 2);
});

test("asked for in plain words, with the words to look for", () => {
  for (const [ask, more] of [["black out my address in a pdf"], ["redact a pdf"], ["how do I black out text in a PDF?"], ["remove my name from the pdf"], ["black out part of page 2 of my pdf"], ["put a black box over the price in my pdf"], ["pdf redaction"], ["cover up the prices on this pdf"],
    ["can you redact John Smith from this PDF?", { words: "John Smith" }], ["black out the word “Olive Park” on every page of my pdf", { words: "Olive Park" }], ["censor every mention of Anna Meyer in my pdf so nobody can read it", { words: "Anna Meyer" }], ["black out 12 Olive Street, Springfield in my pdf", { words: "12 Olive Street, Springfield" }],
    ["delete all phone numbers from my pdf", { find: "phone" }], ["redact all emails in the pdf", { find: "email" }], ["hide my social security number in a pdf", { find: "number" }], ["black out the credit card number on my pdf", { find: "number" }],
    ["tachar mi nombre en un pdf"], ["caviarder un pdf"], ["schwärze meinen Namen in einem PDF"], ["mein PDF schwärzen"], ["oscurare il mio nome in un pdf"], ["tarjar meu nome em um pdf"]]) { assert.deepEqual(parsePdfRequest(ask), { task: "hide", ...more }, ask); assert.equal(routeOf(ask), "pdf", ask); }
  for (const [ask, more] of [["black out John Smith", { words: "John Smith" }], ["black out John Smith on page 2", { words: "John Smith" }], ["black out John Smith in the file", { words: "John Smith" }], ["redact it"], ["black out my address"], ["black out the last page"], ["black out the phone numbers too", { find: "phone" }], ["hide my phone number", { find: "phone" }]]) { assert.deepEqual(parsePdfRequest(ask, { here: true }), { task: "hide", ...more }, ask); assert.equal(parsePdfRequest(ask), null, ask); assert.ok(meansThatPdf(ask, "hide")); }
  assert.deepEqual(parsePdfRequest("Can you black out Olive Park in this PDF?", { here: true }), { task: "hide", words: "Olive Park" });
  for (const ask of ["hide it", "remove it", "delete my data", "remove my name", "block out Saturday", "black out the windows", "what is my address", "delete my notes"]) assert.equal(parsePdfRequest(ask, { here: true }), null, ask);
  for (const ask of ["remove the password from my pdf", "remove page 3 from my pdf", "write a cover letter in a pdf", "remove page numbers from my pdf", "what is a blackout", "hide the faces in my photo", "remove the watermark from a pdf"]) assert.notEqual(parsePdfRequest(ask)?.task, "hide", ask);
  assert.deepEqual(pdfFollow("remove my email"), { task: "hide", find: "email" }); assert.deepEqual(pdfFollow("now black out the emails"), { task: "hide", find: "email" }); assert.equal(pdfFollow("delete my data"), null); assert.equal(pdfFollow("make it black and white"), null);
  assert.ok(!meansThatPdf("redact a pdf", "hide")); for (const here of [true, false]) assert.match(pdfAnswer("hide", here), /not in the file you save/);
});

// ── BLACKOUT-SCAN-1: pages that are pictures ─────────────────
/** What the reader of pictures gives for a line: letters of one width on a picture of 1000 by 1000, the line leaning by `lean`. */
const seenLine = (text, { x = 100, y = 200, wide = 20, high = 48.8, lean = 0 } = {}) => {
  const far = text.length * wide, cos = Math.cos(lean), sin = Math.sin(lean), at = (u, v) => [(x + u * cos - v * sin) / 1000, (y + u * sin + v * cos) / 1000];
  return { spots: [...text].map((sign, n) => [sign, (n + .5) / text.length]), corners: [at(0, 0), at(far, 0), at(far, high), at(0, high)] };
};
const onPage = (x, y) => [x * 1000, 1000 - y * 1000], seenHits = (text, wanted) => findOn(lettersRead([seenLine(text)], onPage), wanted).length;

test("words in a scan are covered where they stand, also on a crooked page and one upside down", () => {
  const before = "The tenant ", name = "Olive Park";
  for (const lean of [0, .03, -.05, Math.PI, Math.PI / 2]) {
    const line = seenLine(`${before}${name}, pays.`, { x: 500, y: 500, lean }), [[box], ...more] = findOn(lettersRead([line], onPage), { words: "olive park" }); assert.equal(more.length, 0);
    // The four corners of the name on the picture all lie in the box, and the words beside it do not.
    const cos = Math.cos(lean), sin = Math.sin(lean), spot = (letter, v) => [500 + letter * 20 * cos - v * sin, 1000 - (500 + letter * 20 * sin + v * cos)], turn = box.up * Math.PI / 180;
    const inside = ([px, py]) => { const a = px - box.x, b = py - box.y; return Math.abs(a * Math.cos(turn) + b * Math.sin(turn)) <= box.w / 2 && Math.abs(b * Math.cos(turn) - a * Math.sin(turn)) <= box.h / 2; };
    for (const corner of [spot(11, 0), spot(21, 0), spot(21, 48.8), spot(11, 48.8)]) assert.ok(inside(corner), `${lean}: ${corner} in ${JSON.stringify(box)}`);
    assert.ok(!inside(spot(9.5, 24)) && !inside(spot(23.5, 24)), `${lean}: the words beside it stay`);
  }
  assert.deepEqual(lettersRead([{ spots: [], corners: [[0, 0], [0, 0], [0, 0], [0, 0]] }], onPage), []);
});

test("letters a reader of pictures mixes up, and a space it missed, do not hide a name", () => {
  for (const [text, words, many] of [["for 0live Park now", "Olive Park", 1], ["Coll1ns", "Collins", 1], ["Mr. OlivePark, 12", "Olive Park", 1], ["to OlivePark", "Park", 1], ["the manner", "Ann", 0], ["Annabelle", "Anna", 0]]) assert.equal(seenHits(text, { words }), many, `${words} in ${text}`);
  // Typed words are known exactly, so nothing is taken for another letter there.
  assert.equal(hits("for 0live Park now", { words: "Olive Park" }), 0); assert.equal(hits("to OlivePark", { words: "Park" }), 0);
  assert.equal(seenHits("call 555-O123 or 5S", { kind: "phone" }), 1); assert.equal(seenHits("DE89 3704 0044 0532 0130 00", { kind: "number" }), 1); assert.equal(seenHits("write to a.b@example.com", { kind: "email" }), 1);
});

test("what counts as a scan, and one place is not counted twice", async () => {
  const made = await PDFDocument.create(), font = await made.embedFont(StandardFonts.Helvetica), picture = await made.embedJpg(JPEG);
  const scan = made.addPage([600, 800]); scan.drawImage(picture, { x: 0, y: 40, width: 600, height: 760 }); scan.drawText("Scanned with a phone", { x: 20, y: 10, size: 9, font }); const logo = made.addPage([600, 800]); logo.drawImage(picture, { x: 20, y: 700, width: 80, height: 60 });
  const loading = pdfjs.getDocument({ data: (await made.save()).slice(), verbosity: 0, useWasm: false, disableFontFace: true }), file = await loading.promise, share = async at => pictured(await (await file.getPage(at)).getOperatorList(), pdfjs.OPS, 600 * 800);
  near(await share(1), .95, .01); near(await share(2), .01, .001); await loading.destroy();
  assert.ok(fewWords("Scanned with a phone")); assert.ok(!fewWords("word ".repeat(70))); assert.ok(readable("José 12-3")); assert.ok(!readable("Ольга")); assert.ok(!readable("公园"));
  const box = { x: 100, y: 100, w: 40, h: 12, up: 0 }; assert.ok(onOne({ ...box, x: 104, y: 98, w: 50 }, [box])); assert.ok(!onOne({ ...box, x: 130 }, [box])); assert.ok(!onOne(box, []));
});

test("the pictures on a typed page that may hold words are found where they stand", async () => {
  const made = await PDFDocument.create(), picture = await made.embedJpg(JPEG), { degrees } = await import("../ui/vendor/pdf-lib/pdf-lib.min.mjs");
  const strips = made.addPage([600, 800]); for (let at = 0; at < 10; at++) strips.drawImage(picture, { x: 100, y: 300 + at * 12, width: 200, height: 12 });
  strips.drawImage(picture, { x: 20, y: 740, width: 80, height: 30 }); strips.drawImage(picture, { x: 400, y: 20, width: 16, height: 16 }); strips.drawImage(picture, { x: 20, y: 700, width: 560, height: 1 });
  const turned = made.addPage([600, 800]); turned.drawImage(picture, { x: 300, y: 100, width: 200, height: 40, rotate: degrees(90) }); turned.drawImage(picture, { x: 500, y: 600, width: 300, height: 300 }); made.addPage([600, 800]);
  const loading = pdfjs.getDocument({ data: (await made.save()).slice(), verbosity: 0, useWasm: false, disableFontFace: true }), file = await loading.promise;
  const parts = async at => { const sheet = await file.getPage(at); return pictureParts(await sheet.getOperatorList(), pdfjs.OPS, sheet.view).map(part => part.map(Math.round)).sort((a, b) => a[0] - b[0]); };
  // Strips are one part; an icon and a line hold no words.
  assert.deepEqual(await parts(1), [[20, 740, 100, 770], [100, 300, 300, 420]]);
  assert.deepEqual(await parts(2), [[260, 100, 300, 300], [500, 600, 600, 800]]); assert.deepEqual(await parts(3), []); await loading.destroy();
});
