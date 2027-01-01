// WRITER-1: the page for Word files. The engine on a real page is proved in writer-browser.mjs.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { phonePage } from "../ui/writer-phone.mjs";
import { bareName, changePrompt, checkChange, chosenWords, countWords, firstZoom, isLocked, isZip, nextZoom, pictureSize, starter, stylesOf, writerKind, ZOOMS } from "../ui/writer-logic.mjs";
import { parseWriterRequest, writerAnswer } from "../ui/writer-source.mjs";
import { readDocument } from "../ui/document-text.mjs";
import { routeOf } from "./everyday/route.mjs";

const ui = new URL("../ui/", import.meta.url), read = path => readFileSync(new URL(path, ui), "utf8");
const TONGUES = await Promise.all(["de", "es", "fr", "it", "pt"].map(async code => [code, Object.values(await import(new URL(`lang/${code}.mjs`, ui))).find(value => value && typeof value === "object")]));

test("asked for in plain words, and left alone when it is about something else", () => {
  for (const said of ["open a word file", "Can you open a Word document for me?", "edit my word document", "I need to edit a docx file", "how do i open a docx file", "open a word document without word", "öffne eine Word-Datei", "abre un documento de word", "ouvre un fichier word", "apri un file word", "abra um arquivo do word"]) assert.deepEqual(parseWriterRequest(said), {}, said);
  for (const said of ["make a blank document", "new word document", "give me an empty page to write on", "create a word document"]) assert.deepEqual(parseWriterRequest(said), { fresh: true }, said);
  assert.deepEqual(parseWriterRequest("open a letter template"), { letter: true });
  for (const said of ["edit this document", "open it in writer", "let me edit it myself"]) { assert.deepEqual(parseWriterRequest(said, { here: true }), { here: true }, said); assert.equal(parseWriterRequest(said), null, said); }
  for (const said of ["make a word document about Rome", "write a letter to my landlord", "open lease.docx", "open word", "word is frozen", "what is a word document", "what's another word for happy", "word of the day", "write me a document on bees", "", null]) assert.equal(parseWriterRequest(said), null, String(said));
  for (const [said, want] of [["open a word file", "writer"], ["make a blank document", "writer"], ["make a word document about rome", "studio"]]) assert.equal(routeOf(said), want, said);
  for (const wish of [{}, { fresh: true }, { letter: true }, { here: true }]) for (const open of [true, false]) assert.match(writerAnswer(wish, { open }), /\.$/);
});
test("which files open here, and which have to be saved as .docx first", () => {
  assert.deepEqual(["a.docx", "B.DOCX", "c.doc", "d.odt", "e.rtf", "f.pdf", "g", "", undefined].map(writerKind), ["word", "word", "old", "old", "old", "pdf", null, null, null]);
  assert.equal(bareName("My lease.v2.docx"), "My lease.v2"); assert.ok(isLocked(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]))); assert.ok(isZip(new Uint8Array([0x50, 0x4b]))); assert.ok(!isLocked(new Uint8Array())); assert.ok(!isZip(new Uint8Array()));
});
test("the page fits the window, and larger and smaller stop at the ends", () => {
  assert.equal(firstZoom({ room: 390, page: 816, content: 624, narrow: true }), .6); assert.equal(firstZoom({ room: 1400, page: 816, content: 624 }), 1); assert.equal(firstZoom({ room: 1400, page: 816, content: 624, scale: 1.3 }), 1.3); assert.equal(firstZoom({ room: 100, page: 816, content: 624 }), ZOOMS[0]);
  assert.equal(nextZoom(1, 1), 1.15); assert.equal(nextZoom(1, -1), .9); assert.equal(nextZoom(3, 1), 3); assert.equal(nextZoom(.4, -1), .4); assert.equal(nextZoom(.6, -1), .5);
  assert.deepEqual(pictureSize(4000, 2000, 468), { widthPoints: 468, heightPoints: 234 }); assert.deepEqual(pictureSize(100, 100, 468), { widthPoints: 75, heightPoints: 75 }); assert.ok(pictureSize(1000, 9000, 468).heightPoints <= 562);
});
test("an empty page and a letter are real Word files", async () => {
  for (const paper of ["letter", "a4"]) { const bytes = await starter("empty", { paper }); assert.ok(isZip(bytes)); }
  const found = await readDocument("Letter.docx", await starter("letter", { date: "December 26, 2026", words: word => word === "Dear [name]," ? "Liebe/r [Name]," : word })), text = found.parts.map(part => part.text).join("\n");
  for (const want of [/Liebe\/r \[Name\],/, /December 26, 2026/, /\[What you want to say\]/, /Kind regards,/]) assert.match(text, want);
});
test("the styles have names a person knows, and the file's own ones come after", () => {
  const list = [{ type: "paragraph", styleId: "H1", name: "heading 1" }, { type: "paragraph", styleId: "N", name: "Normal", quickStyle: true }, { type: "character", styleId: "X", name: "Title" }, { type: "paragraph", styleId: "Clause", name: "Clause", quickStyle: true }, { type: "paragraph", styleId: "Foot", name: "footer", quickStyle: true }, { type: "paragraph", styleId: "Z", name: "Secret", quickStyle: true, hidden: true }];
  assert.deepEqual(stylesOf(list), [{ id: "N", label: "Plain text", own: false }, { id: "H1", label: "Heading", own: false }, { id: "Clause", label: "Clause", own: true }]);
});
test("the words to change: the chosen ones, or the whole paragraph, never over two", () => {
  const paragraph = { blockId: "a", acceptedText: "Pets are not allowed. ", spans: [{ start: 0, length: 22, acceptedStart: 0 }] }, range = (from, to, other = "a") => ({ anchor: { blockId: "a", offset: from }, head: { blockId: other, offset: to } });
  assert.deepEqual(chosenWords(range(3, 3), paragraph), { blockId: "a", start: 0, length: 21, text: "Pets are not allowed.", whole: true }); assert.deepEqual(chosenWords(range(9, 4), paragraph), { blockId: "a", start: 5, length: 3, text: "are", whole: false });
  assert.equal(chosenWords(range(0, 3, "b"), paragraph), null); assert.equal(chosenWords(null, paragraph), null); assert.equal(chosenWords(range(1, 40), paragraph), null, "a place that is no text");
});
test("what she is asked, and what of her answer may stand in the page", () => {
  assert.match(changePrompt("teh cat", "fix"), /Correct the spelling[\s\S]*Text:\nteh cat$/); assert.match(changePrompt("Hello", "say it in Spanish"), /say it in Spanish .*unless another one is asked for/); assert.ok(changePrompt("a", "x".repeat(900)).length < 700);
  assert.equal(checkChange('Here is the text: "The **cat**"', "teh cat"), "The cat"); assert.equal(checkChange('"Yes," she said.', "yes she said"), '"Yes," she said.'); assert.equal(checkChange("same", "same "), null); assert.equal(checkChange("", "a"), null); assert.equal(checkChange("long ".repeat(200), "short"), null); assert.equal(checkChange("one\ntwo", "x"), "one two");
  assert.equal(countWords(["Don't pay $1,200.50 twice", "", "Grüße an Zoë"]), 7);
});
test("on a phone the page is as wide as the phone, and what was made for paper gives way", () => {
  const phone = phonePage(264), real = { width: 612, height: 792, margin: { left: 72 }, evenPageMargin: {} }, page = phone.page(real); assert.equal(phone.room, 240); assert.equal(page.width - page.margin.left - page.margin.right, 240); assert.ok(!("evenPageMargin" in page)); assert.equal(real.width, 612);
  const least = () => [30, 60, 40], small = [100, 100]; assert.equal(phone.table(small, 240, least), small, "a table that fits is left alone");
  const fits = phone.table([156, 156, 156], 240, least); assert.ok(Math.abs(fits.reduce((a, b) => a + b) - 240) < .01); assert.ok(fits.every((one, at) => one >= least()[at])); assert.equal(phone.wide, 0);
  assert.deepEqual(phone.table([200, 200, 200], 240, () => [100, 100, 90]), [100, 100, 90], "no word is cut in two"); assert.equal(phone.wide, 50); assert.equal(phonePage(264, 50).page(real).width, 314);
  const photo = { picture: {}, extentEmu: { cx: 480 * 12700, cy: 120 * 12700 } }, shown = phone.picture(photo); assert.deepEqual(shown.extentEmu, { cx: 240 * 12700, cy: 60 * 12700 }); assert.equal(phone.picture(photo), shown); const drawing = { ...photo, picture: null }; assert.equal(phone.picture(drawing), drawing);
  const levels = [36, 72, 108, 252].map(left => phone.indent({ left, right: 0, hanging: 18, firstLine: 0 }, 240)); assert.equal(levels[0].left, 36); assert.ok(levels.every(({ left }, at) => !at || left > levels[at - 1].left)); assert.ok(levels.at(-1).left <= 96.01); assert.ok(phone.indent({ left: -30, right: 0, hanging: 0, firstLine: 0 }, 240).left === 0);
  const item = { indent: { left: 252, right: 0, hanging: 18, firstLine: 0 } }, words = phone.indent(item.indent, 240, item), mark = phone.item(item); assert.equal(mark.indent.left, words.left, "the bullet stays with its words"); assert.equal(phone.item(mark), mark); assert.equal(item.indent.left, 252);
  const tabs = { stops: [{ positionPt: 234 }, { positionPt: 468 }] }; assert.deepEqual(phone.tabs(tabs, 240).stops.map(({ positionPt }) => Math.round(positionPt)), [120, 240]); const near = { stops: [{ positionPt: 36 }] }; assert.equal(phone.tabs(near, 240), near);
});
test("every text of the page is there in all five languages", () => {
  const page = read("index.html"), html = page.slice(page.indexOf('id="writer"'), page.indexOf("</dialog>", page.indexOf('id="writer"'))), code = read("writer-view.mjs") + read("writer-source.mjs");
  const texts = new Set([...html.matchAll(/(?:aria-label|title|placeholder)="([^"]{4,})"/g), ...html.matchAll(/>([^<>\n]{4,}?)</g), ...code.matchAll(/"([A-Z][^"\n]{12,}[.…?])"/g)].map(hit => hit[1].replaceAll("&amp;", "&").trim()).filter(text => /[a-z]{3}/i.test(text) && text !== "Athena"));
  assert.ok(texts.size > 50); for (const [code, words] of TONGUES) assert.deepEqual([...texts].filter(text => !words[text]), [], code);
});
test("the engine is the pinned one, whole, and carries no tracking", () => {
  const folder = new URL("vendor/docxedit/", ui), manifest = JSON.parse(readFileSync(new URL("manifest.json", folder), "utf8")), files = readdirSync(folder).filter(name => name !== "manifest.json").sort();
  const sums = Object.entries(manifest.files).map(([name, one]) => [name, typeof one === "string" ? one : one.sha256]); assert.deepEqual(sums.map(([name]) => name).sort(), files);
  for (const [name, sum] of sums) { const bytes = readFileSync(new URL(name, folder)); assert.equal(createHash("sha256").update(bytes).digest("hex"), sum, name); if (name.endsWith(".js")) assert.doesNotMatch(bytes.toString("latin1"), /sendBeacon|new WebSocket|EventSource|posthog|segment\.io|sentry\.io|google-analytics/i, name); }
  assert.match(JSON.stringify(manifest), /2\.46\.0/); assert.match(readFileSync(new URL("LICENSE", folder), "utf8"), /Apache License/); assert.doesNotMatch(read("app.js"), /^import .*docxedit/m);
});

test("a Word file becomes a PDF by printing it", () => {
  for (const ask of ["turn a word file into a pdf", "convert a word document to pdf", "word to pdf", "can you make a pdf from my word document"]) assert.deepEqual(parseWriterRequest(ask), { out: true }, ask);
  assert.deepEqual(parseWriterRequest("turn the word file into a pdf", { here: true }), { out: true, here: true });
  assert.match(writerAnswer({ out: true }), /press Print/); assert.match(writerAnswer({ out: true }, { phone: true }), /can't make a PDF on the phone/);
  assert.deepEqual(parseWriterRequest("turn a pdf into word"), { pdf: true });
});

test("DESK-3D-1: in a wide window a pen and an inkwell lie beside the page, and the page's own paper stays white", () => {
  const css = read("writer.css"); for (const thing of ["fountain", "quill"]) { assert.match(css, new RegExp(`min-width:1300px[^@]*assets/desk/${thing}\\.webp`)); assert.ok(readFileSync(new URL(`assets/desk/${thing}.webp`, ui)).length < 24_000); }
  assert.match(css, /\.wr-stage \.docx-page \{background:#fff/);
});
