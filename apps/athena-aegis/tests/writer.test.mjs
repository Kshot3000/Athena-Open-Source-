// WRITER-1: the page for Word files. The engine on a real page is proved in writer-browser.mjs.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { phonePage } from "../ui/writer-phone.mjs";
import { bareName, changePrompt, checkChange, chosenWords, countWords, firstZoom, isLocked, isZip, nextZoom, pictureSize, starter, stylesOf, writerKind, ZOOMS } from "../ui/writer-logic.mjs";
import { parseWriterRequest, writerAnswer } from "../ui/writer-source.mjs";
import { readDocument } from "../ui/document-text.mjs";
import { changeFor, findWish, findWords, foundSaid, lineAround, placeAfter, putAs, rangesOf, waysToSay, wordAround } from "../ui/writer-find.mjs";
import { writerNext } from "../ui/writer-source.mjs";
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
  const paragraph = { blockId: "a", acceptedText: "Pets are not allowed. ", acceptedSpans: [{ start: 0, length: 22, acceptedStart: 0 }] }, range = (from, to, other = "a") => ({ anchor: { blockId: "a", offset: from }, head: { blockId: other, offset: to } });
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

const pages = (...texts) => texts.map((text, at) => ({ blockId: `/word/document.xml#${at}`, text, acceptedText: text, acceptedSpans: [{ start: 0, length: text.length, acceptedStart: 0 }] })), texts = ({ hits }) => hits.map(({ text }) => text);
test("WRITER-FIND-1: a word is found however Word has written it, from the top", () => {
  const paper = pages("Tom doesn\u2019t pay. TOM said \u201cno\u201d.", "Tomorrow, Tom\u00a0Hill \u2013 maybe.", "Stra\u00dfe");
  assert.deepEqual(texts(findWords(paper, " tom ")), ["Tom", "TOM", "Tom", "Tom"]); assert.deepEqual(findWords(paper, "tom").hits.map(({ inside }) => inside), [false, false, true, false]); assert.equal(findWords(paper, "tom", { whole: true }).hits.length, 3);
  for (const [said, found] of [["doesn't", "doesn\u2019t"], ['"no"', "\u201cno\u201d"], ["tom hill - maybe", "Tom\u00a0Hill \u2013 maybe"], ["strasse", "Stra\u00dfe"]]) assert.deepEqual(texts(findWords(paper, said)), [found], said);
  assert.deepEqual(findWords(paper, "  ").hits, []); assert.deepEqual(findWords(paper, "Dana").hits, []);
  // An accent is a letter of its own, unless nothing else is there.
  const other = pages("Das ist sch\u00f6n, und schon da.", "Zo\u00eb"); assert.deepEqual(texts(findWords(other, "schon")), ["schon"]); const near = findWords(other, "Zoe"); assert.deepEqual([texts(near), near.loose], [["Zo\u00eb"], true]); assert.equal(findWords(pages("\u6211\u5011\u79df\u623f"), "\u79df").hits[0].inside, false);
  const { hits } = findWords(paper, "tom"); assert.equal(placeAfter(hits), 0); assert.equal(placeAfter(hits, { block: 0, start: 1 }), 1); assert.equal(placeAfter(hits, { block: 2, start: 0 }), 0, "after the last one comes the first"); assert.equal(placeAfter([]), -1); assert.equal(wordAround(hits[2]), "Tomorrow");
  // Letters struck out with "track changes" are not read, and the mark has a piece on each side of them.
  const struck = { blockId: "a", text: "agreXXment", acceptedText: "agrement", acceptedSpans: [{ start: 0, length: 4, acceptedStart: 0 }, { start: 6, length: 4, acceptedStart: 4 }] }; assert.deepEqual(rangesOf(findWords([struck], "agrement").hits[0]), [{ blockId: "a", start: 0, length: 4 }, { blockId: "a", start: 6, length: 4 }]);
});
test("WRITER-FIND-1: new words are written as the old ones were, and a word taken out leaves one space", () => {
  for (const [was, put, sought, want] of [["Tenant", "renter", "tenant", "Renter"], ["TENANT", "renter", "tenant", "RENTER"], ["tenant", "renter", "tenant", "renter"], ["USA", "America", "USA", "America"], ["Lease", "lease", "Lease", "lease"], ["Tom", "", "tom", ""], ["I", "we", "i", "We"]]) assert.equal(putAs(was, put, sought), want, `${was} ${put}`);
  const out = (text, word) => { const change = changeFor(findWords(pages(text), word).hits[0], ""); assert.equal(text.slice(change.start, change.start + change.length), change.expectedText); return text.slice(0, change.start) + text.slice(change.start + change.length); };
  assert.equal(out("It is very late.", "very"), "It is late."); assert.equal(out("It is late, very.", "very"), "It is late,."); assert.equal(out("Very late.", "very"), "late."); assert.equal(out("Annual", "ann"), "ual"); assert.equal(changeFor(findWords(pages("a very b"), "very").hits[0], "so").length, 4);
});
test("WRITER-FIND-1: asked for by talking, and what is not about the document goes on to the others", () => {
  for (const [said, want] of [["find deposit", { words: "deposit", sure: false }], ["Can you find \u201csecurity deposit\u201d in it?", { words: "security deposit", sure: true }], ["where does it say pets", { words: "pets", sure: true }], ["what does it say about pets?", { words: "pets", sure: true }], ["where's the part about paying late", { words: "paying late", sure: true }], ["is Tom in it", { words: "Tom", sure: true }], ["how many times does it say landlord", { words: "landlord", sure: true, count: true }], ["how often do cats sleep", { words: "cats sleep", sure: false, count: true }], ["next", { step: 1 }], ["the one before", { step: -1 }], ["go to page 3", { go: 3 }], ["go to the end", { go: "end" }], ["take me to the top", { go: "top" }]]) assert.deepEqual(findWish(said), want, said);
  for (const said of ["find my keys", "find me a good recipe", "find it", "where is my car", "is it raining", "does he like me", "write a poem about the sea", "", null]) assert.equal(findWish(said), null, String(said));
  for (const [said, of, text] of [["change every Tom to Dana", "Tom", "Dana"], ["replace all Tom with Dana", "Tom", "Dana"], ["change all instances of tenant to renter in the whole document", "tenant", "renter"], ["find and replace Tom with Dana", "Tom", "Dana"], ["take out the word very", "very", ""]]) assert.deepEqual(writerNext(said), { do: "replace", of, text }, said);
  assert.deepEqual(writerNext("delete the last paragraph"), { do: "drop" }); assert.equal(writerNext("change my alarm to 7"), null); for (const said of ["find a word in my word document", "find and replace words in a word file"]) assert.deepEqual(parseWriterRequest(said), { find: true }, said);
  assert.deepEqual(waysToSay("pets"), ["pets", "pet"]); assert.deepEqual(waysToSay("parties"), ["parties", "party"]); assert.deepEqual(waysToSay("boss"), ["boss"]);
});
test("WRITER-FIND-1: she reads the sentence it stands in, and which of how many it is", () => {
  const paper = pages("Rule 1. The rent is $1,200. Mr. Hill keeps the deposit for one month. Pets are fine."), [hit] = findWords(paper, "deposit").hits; assert.equal(lineAround(hit), "Mr. Hill keeps the deposit for one month.");
  const long = lineAround(findWords(pages(`${"word ".repeat(80)}deposit ${"more ".repeat(80)}`), "deposit").hits[0]); assert.ok(long.length < 190); assert.match(long, /^\u2026 word.* deposit .*more \u2026$/);
  assert.equal(foundSaid({ words: "deposit", line: "The deposit is due.", page: 3, nr: 1, many: 4 }), "On page 3: \u201cThe deposit is due.\u201d That is 1 of 4. Say \u201cnext\u201d for the next one."); assert.equal(foundSaid({ words: "rent", line: "Rent", many: 1, count: true }), "\u201crent\u201d is in it once. It says: \u201cRent\u201d."); assert.equal(foundSaid({ words: "cats" }), "I can't find \u201ccats\u201d in the document.");
});
