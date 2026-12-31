// PDF-PAGES-1: the words that open the page, the list of pages, and the file that comes out, read back.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { PDF_LIMITS, anchorOf, buildPdf, markPage, movePages, newName, newPage, numberPages, numbersOf, openForWriting, photoPdf, shiftPages, turnPages, withoutPages } from "../ui/pdf-pages.mjs";
import { meansThatPdf, parsePdfRequest, pdfAnswer } from "../ui/pdf-source.mjs";
import { routeOf } from "./everyday/route.mjs";
import { formPdf, leasePdf } from "./pdf-files.mjs";
import * as pdfjs from "../ui/vendor/pdfjs/pdf.min.mjs";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("../ui/vendor/pdfjs/pdf.worker.min.mjs", import.meta.url).href;
const read = path => readFileSync(new URL(`../ui/${path}`, import.meta.url), "utf8"), sha = path => createHash("sha256").update(readFileSync(new URL(`../ui/vendor/${path}`, import.meta.url))).digest("hex");
const PNG = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYPj/HwADAgH/eL9GtQAAAABJRU5ErkJggg==", "base64"));
/** What a reader sees: each page's text with where it stands, its turn and its size. */
async function look(bytes) {
  const loading = pdfjs.getDocument({ data: bytes.slice(), verbosity: 0, useWasm: false, disableFontFace: true }), file = await loading.promise, pages = [];
  for (let at = 1; at <= file.numPages; at++) { const page = await file.getPage(at), items = (await page.getTextContent()).items; pages.push({ rotate: page.rotate, view: page.view, items, text: items.map(item => item.str).join(" "), notes: (await page.getAnnotations()).length }); }
  const info = (await file.getMetadata()).info; await loading.destroy(); return { pages, info };
}
const words = (text, more = {}) => ({ kind: "text", text, size: 20, x: 300, y: 400, w: 100, h: 24, up: 0, ...more });

test("the pages are put in order without touching the list that was there", () => {
  const pages = [0, 1, 2, 3].map(at => newPage("a", at)), ids = list => list.map(page => page.index).join(""), pick = (...at) => new Set(at.map(n => pages[n].id));
  assert.equal(ids(shiftPages(pages, pick(2), -1)), "0213"); assert.equal(ids(shiftPages(pages, pick(0, 1), 1)), "2013"); assert.equal(ids(shiftPages(pages, pick(0, 1), -1)), "0123"); assert.equal(ids(shiftPages(pages, pick(0, 2), -1)), "0213"); assert.equal(ids(shiftPages(pages, pick(3), 1)), "0123");
  assert.equal(ids(movePages(pages, pick(0, 2), pages[3].id)), "1023"); assert.equal(ids(movePages(pages, pick(0), null)), "1230"); assert.equal(ids(movePages(pages, pick(1, 2), pages[0].id)), "1203"); assert.equal(movePages(pages, pick(1), pages[1].id), pages);
  assert.equal(ids(withoutPages(pages, pick(1, 3))), "02"); const round = turnPages(turnPages(pages, pick(1), 270), pick(1)); assert.equal(round[1].turn, 0); assert.equal(turnPages(pages, pick(1), -90)[1].turn, 270); assert.equal(ids(pages), "0123"); assert.equal(pages[1].turn, 0);
});

test("several files become one, in the order that was chosen", async () => {
  const sources = new Map([["lease", { bytes: await leasePdf() }], ["photo", { bytes: await photoPdf(PNG, { png: true }) }], ["old", { bytes: await leasePdf({ pages: 1, turn: 90, title: "Old" }) }]]), kept = sources.get("lease").bytes.slice();
  let pages = [newPage("lease", 2), newPage("photo", 0), newPage("lease", 0), newPage("old", 0)]; pages = turnPages(pages, new Set([pages[2].id, pages[3].id]));
  const { pages: out, info } = await look(await buildPdf(pages, sources));
  assert.equal(out.length, 4); assert.match(out[0].text, /Page 3 of 3/); assert.deepEqual(out[1].view, [0, 0, PDF_LIMITS.side, PDF_LIMITS.side]); assert.match(out[2].text, /Page 1 of 3/); assert.match(out[3].text, /Old agreement/);
  assert.deepEqual(out.map(page => page.rotate), [0, 0, 90, 180]); assert.equal(info.Title, "Lease"); assert.equal(info.Producer, "Athena"); assert.deepEqual(sources.get("lease").bytes, kept, "the file that was opened is untouched");
  await assert.rejects(buildPdf([], sources), /no pages/);
});

test("words stand where they were put, however the page stands", async () => {
  const sources = new Map([["a", { bytes: await leasePdf({ pages: 1 }) }]]);
  for (const up of [0, 90, 180, 270]) {
    let pages = turnPages([newPage("a", 0)], new Set(), 0); pages = turnPages(pages, new Set([pages[0].id]), up); pages = markPage(pages, pages[0].id, [words("Olive Park", { up })]);
    const item = (await look(await buildPdf(pages, sources))).pages[0].items.find(each => each.str === "Olive Park"), [a, b, , , x, y] = item.transform, at = up * Math.PI / 180;
    assert.ok(Math.abs(a - 20 * Math.cos(at)) < .01 && Math.abs(b - 20 * Math.sin(at)) < .01, `upright at ${up}`);
    // From its start, half its room along and up is the middle that was chosen.
    const along = 50, rise = 12 - 24 * .21; assert.ok(Math.hypot(x + along * Math.cos(at) - rise * Math.sin(at) - 300, y + along * Math.sin(at) + rise * Math.cos(at) - 400) < .01, `in place at ${up}`);
  }
  assert.deepEqual(anchorOf({ x: 100, y: 100, w: 40, h: 10, up: 0 }), { x: 80, y: 95 }); assert.deepEqual(anchorOf({ x: 100, y: 100, w: 40, h: 10, up: 90 }), { x: 105, y: 80 });
});

test("other alphabets go in as a picture, and a signature once for every place it stands", async () => {
  const sources = new Map([["a", { bytes: await leasePdf({ pages: 1 }) }]]), asked = [], pages = [newPage("a", 0)], sign = { kind: "sign", png: PNG, x: 200, y: 160, w: 90, h: 30, up: 0 };
  const out = await buildPdf(markPage(pages, pages[0].id, [words("Ελιά 橄榄"), words("Café, 5 €"), words("  "), sign, { ...sign, x: 400 }]), sources, async mark => { asked.push(mark.text); return PNG.slice(); });
  assert.deepEqual(asked, ["Ελιά 橄榄"]); assert.match((await look(out)).pages[0].text, /Café, 5 €/); assert.equal((new TextDecoder("latin1").decode(await (await openForWriting(out)).save({ useObjectStreams: false })).match(/\/Subtype \/Image/g) ?? []).length, 2, "the words and the signature, each written once");
});

test("what was filled in stays, and a locked file needs its password", async () => {
  const locked = await leasePdf({ pages: 1, lock: { userPassword: "olive", ownerPassword: "boss" } }), sources = new Map([["form", { bytes: await formPdf() }], ["locked", { bytes: locked, password: "olive" }]]);
  const { pages } = await look(await buildPdf([newPage("form", 0), newPage("locked", 0)], sources)); assert.match(pages[0].text, /Olive Park/); assert.equal(pages[0].notes, 0); assert.match(pages[1].text, /Lease agreement/);
  await assert.rejects(openForWriting(locked, "wrong")); await assert.rejects(openForWriting(locked)); await assert.rejects(openForWriting(new TextEncoder().encode("%PDF-1.7 junk")));
});

test("a new file has a name both systems take", () => {
  assert.equal(newName("My lease.PDF"), "My lease (new).pdf"); assert.equal(newName("a/b:c?.jpeg", "part"), "a b c (part).pdf"); assert.equal(newName("..."), "PDF (new).pdf"); assert.equal(newName(""), "PDF (new).pdf"); assert.ok(newName("x".repeat(300)).length < 120);
  assert.match(readFileSync(new URL("../src-tauri/src/made_file.rs", import.meta.url), "utf8"), /\("pdf", "PDF", "application\/pdf"\)/);
});

test("asked for in plain words", () => {
  for (const [task, asks] of Object.entries({
    join: ["combine two pdfs", "Can you merge these PDFs into one?", "put my PDFs together", "join pdf files", "add a page to my pdf", "PDFs zusammenfügen", "fusionner des PDF", "unisci due file pdf", "juntar pdfs", "unir varios pdf"],
    sign: ["sign a pdf", "I need to sign this contract", "sign my lease", "how do I sign a PDF?", "add my signature to a pdf", "help me sign a document", "firmar un PDF", "signer un pdf", "ein PDF unterschreiben", "firmare un pdf", "assinar um pdf"],
    fill: ["fill in a pdf form", "fill out this pdf", "write on a pdf", "put the date on a pdf"], photos: ["turn my photos into a pdf", "make a pdf from my photos", "convert a picture to pdf", "combine my scans into one pdf"],
    pages: ["rotate a page in my pdf", "turn a pdf upright", "delete a page from a pdf", "remove page 3 from my pdf", "remove pages 2 to 4 from the pdf", "split a pdf", "split a pdf into two files", "extract pages from a pdf", "edit a pdf"], unlock: ["unlock a pdf", "remove the password from my pdf"],
    guard: ["password protect a pdf", "How do I password-protect a PDF?", "put a password on my pdf", "can you lock this pdf with a password so nobody else can open it", "encrypt a pdf", "add a password to a pdf file", "make a pdf password protected", "protect my pdf before I email it", "change the password on my pdf", "pon contraseña a un pdf", "mettre un mot de passe sur un pdf", "schütze mein PDF mit einem Passwort", "proteggi un pdf con password", "colocar senha no pdf"],
    number: ["add page numbers to my pdf", "number the pages of a pdf", "put page numbers at the bottom of every page of my pdf", "how do I add page numbers to a pdf", "numerar las páginas de un pdf", "ajouter des numéros de page à un pdf", "Seitenzahlen in ein PDF einfügen", "numerare le pagine del pdf", "adicionar números de página no pdf"], "": ["open PDF pages", "pdf editor"],
  })) for (const ask of asks) { assert.deepEqual(parsePdfRequest(ask), { task }, ask); assert.match(routeOf(ask) ?? "", /^(?:pdf|screenname)$/, `${ask}: ${routeOf(ask)}`); }
});

test("reading, finding or writing one, and other signing, is not for this page", () => {
  for (const ask of ["sign up for the newsletter", "read this pdf", "make a pdf about Rome", "summarize this pdf", "find my lease pdf", "how do i save this as a pdf", "what is a pdf", "sign language", "sign me in", "is it safe to sign this contract", "turn this chat into a pdf", "make a pdf", "combine these pdfs and email them to Bob", "write a python script to merge pdfs", "turn my word document into a pdf",
    "should I sign a lease", "what does my signature mean", "did i sign the lease", "sign", "what's a stop sign", "print a pdf", "what is my pdf password", "lock the door", "password protect my phone", "add page numbers", "add numbers to this list", "añade un pdf", "ajoute un pdf", "mein PDF"]) assert.equal(parsePdfRequest(ask), null, ask);
});

test("with a PDF in the chat, a password and page numbers are meant for it", () => {
  for (const ask of ["password protect this", "lock this file with a password", "put a password on it", "encrypt it"]) { assert.deepEqual(parsePdfRequest(ask, { here: true }), { task: "guard" }, ask); assert.equal(parsePdfRequest(ask), null, ask); assert.ok(meansThatPdf(ask)); }
  for (const ask of ["add page numbers", "number the pages", "put page numbers on every page"]) assert.deepEqual(parsePdfRequest(ask, { here: true }), { task: "number" }, ask);
  for (const ask of ["lock it", "protect it", "number this", "add numbers to this list"]) assert.equal(parsePdfRequest(ask, { here: true }), null, ask);
});

test("a locked copy opens with its password alone, in strong encryption, and whoever opens it may print", async () => {
  const sources = new Map([["a", { bytes: await leasePdf({ pages: 2 }) }]]), pages = [newPage("a", 0), newPage("a", 1)], password = "Grün 1 olive", made = await buildPdf(pages, sources, null, { password });
  const raw = new TextDecoder("latin1").decode(made); assert.match(raw, /\/CFM \/AESV3/); assert.doesNotMatch(raw, /Lease/);
  await assert.rejects(openForWriting(made)); await assert.rejects(openForWriting(made, "grün 1 olive"));
  const open = given => pdfjs.getDocument({ data: made.slice(), password: given, verbosity: 0, useWasm: false }).promise;
  await assert.rejects(open(""), { name: "PasswordException" }); await assert.rejects(open("olive"), { name: "PasswordException" });
  const file = await open(password), rights = await file.getPermissions(); assert.equal(file.numPages, 2); assert.match((await (await file.getPage(2)).getTextContent()).items.map(item => item.str).join(" "), /Page 2 of 2/);
  // null is every right; a list has to hold printing (4), changing (8) and copying (16).
  for (const right of [4, 8, 16]) assert.ok(!rights || [...rights].includes(right), String(right)); await file.loadingTask.destroy();
  // The page opens its own copies again.
  assert.equal((await buildPdf([newPage("b", 1)], new Map([["b", { bytes: made, password }]]))).length > 500, true);
});

test("page numbers stand where they were put, and follow the pages", async () => {
  const put = page => ({ x: 306, y: 30, w: 20, h: 13, size: 11, up: page.turn }), ids = [0, 1, 2].map(at => newPage("a", at)), said = list => list.map(page => page.number?.text ?? "");
  assert.equal(numbersOf(ids), null); assert.equal(numberPages(ids, null, put)[0], ids[0], "nothing to do leaves a page as it is");
  const style = { place: "middle", of: true, skip: true }, some = numberPages(ids, style, put); assert.deepEqual(said(some), ["", "2 / 3", "3 / 3"]); assert.equal(numbersOf(some), style); assert.equal(some[0], ids[0]); assert.equal(numberPages(some, style, put)[1], some[1]);
  assert.deepEqual(said(numberPages(shiftPages(some, new Set([some[2].id]), -1), style, put)), ["", "2 / 3", "3 / 3"]); assert.deepEqual(said(numberPages(some.slice(1), style, put)), ["", "2 / 2"]); assert.deepEqual(said(numberPages(some, null, put)), ["", "", ""]);
  const { pages } = await look(await buildPdf(numberPages(ids, { place: "middle", of: false, skip: false }, put), new Map([["a", { bytes: await leasePdf() }]])));
  pages.forEach((page, at) => { const item = page.items.at(-1); assert.equal(item.str, String(at + 1)); assert.ok(Math.abs(item.transform[4] - 296) < .01 && item.transform[5] < 35); });
});

test("nothing is stored or sent, and what it is built on ships as published", () => {
  for (const file of ["pdf-view.mjs", "pdf-pages.mjs", "pdf-source.mjs", "pdf-smaller.mjs"]) assert.doesNotMatch(read(file), /localStorage|deviceStorage|sessionStorage|fetch\(|invoke/, file);
  const written = read("vendor/pdf-lib/pdf-lib.min.mjs"); assert.doesNotMatch(written, /\beval\(|new Function|\bfetch\(|XMLHttpRequest/);
  // @cantoo/pdf-lib 2.11.1, dist/pdf-lib.esm.min.js; pdfjs-dist 6.5.438, wasm.
  assert.equal(sha("pdf-lib/pdf-lib.min.mjs"), "ac197f002ca7b6f7789334be108ee13a97928b561eafa774d303d43bb7dd7fd1"); assert.equal(sha("pdfjs/wasm/jbig2.wasm"), "466f45c2a61a698152fb5400c27e56ff2ceb73dcb71fde3fc366a502308eaab0"); assert.equal(sha("pdfjs/wasm/openjpeg.wasm"), "7ea4b2b04613370ad4e9c1162da750cc88b4b176eac0d0c164b3caff23fc0a46");
  assert.match(read("vendor/pdf-lib/LICENSE"), /Andrew Dillon/); assert.match(readFileSync(new URL("../../../THIRD_PARTY_NOTICES.md", import.meta.url), "utf8"), /cantoo-scribe\/pdf-lib/);
  assert.doesNotMatch(read("app.js"), /import[^\n]*pdf-lib/, "loaded only when the page is used");
});

test("everything she and the page say has its translation", () => {
  const page = /<dialog id="pdf"[\s\S]*?<\/dialog>/.exec(read("index.html"))[0], packs = ["de", "es", "fr", "it", "pt"].map(code => [code, read(`lang/${code}.mjs`)]);
  const texts = new Set([...page.matchAll(/(?:>|aria-label="|placeholder=")([A-Z][^<"]+)[<"]/g)].map(([, text]) => text)); for (const [, text] of read("pdf-view.mjs").matchAll(/(?:say\(|plain\(|\? |: |= )"([A-Z][^"]{8,})"/g)) texts.add(text);
  for (const [, text] of read("pdf-view.mjs").matchAll(/`((?:\$\{[^}]+\} |The |That |Page )[^`]*)`/g)) if (!/turn|px/.test(text)) texts.add(text.replace(/\$\{[^}]+\}/g, "{}"));
  for (const task of ["join", "photos", "sign", "fill", "pages", "unlock", "smaller", "guard", "number", "pictures", ""]) for (const here of [false, true]) texts.add(pdfAnswer(task, here)); assert.ok(texts.size > 60, String(texts.size));
  for (const text of texts) if (!/^(?:Athena PDF|PasswordException|Backspace)/.test(text)) for (const [code, pack] of packs) assert.ok(pack.includes(`\n  ${JSON.stringify(text)}:`), `${code}: ${text}`);
});

test("a PDF as pictures is not hers to make, and one page is asked for as often as the file", () => {
  for (const ask of ["turn a pdf into pictures", "convert my pdf to jpg", "pdf to png", "save a page of a pdf as an image"]) assert.deepEqual(parsePdfRequest(ask), { task: "pictures" }, ask);
  assert.match(pdfAnswer("pictures"), /^I can't/); for (const ask of ["rotate a pdf page", "delete pdf pages"]) assert.deepEqual(parsePdfRequest(ask), { task: "pages" }, ask);
  assert.deepEqual(parsePdfRequest("turn my photos into a pdf"), { task: "photos" });
});
