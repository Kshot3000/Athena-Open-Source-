// FILES-AS-THEY-ARE-1: files as people have them, written by old programs, with the wrong name, or only half there.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { NOT_READ, decodeText, fileKind, openPicture, otherFile, pictureTrouble, pictureWords, readUtf8, rtfText } from "../ui/document-source.mjs";
import { DOCUMENT_LIMITS, readDocument } from "../ui/document-text.mjs";
import { photoAccess } from "../ui/photo-view.mjs";
import { zip } from "./document-fixture.mjs";

const latin = text => Uint8Array.from(text, letter => letter.charCodeAt(0)), utf8 = text => new TextEncoder().encode(text);
const wide = (text, big = false, mark = true) => { const out = mark ? big ? [0xfe, 0xff] : [0xff, 0xfe] : []; for (let at = 0; at < text.length; at++) { const code = text.charCodeAt(at); out.push(...(big ? [code >> 8, code & 255] : [code & 255, code >> 8])); } return Uint8Array.from(out); };
const words = async (name, bytes) => (await readDocument(name, bytes)).parts.map(part => part.text).join("\n");

test("a text keeps its letters, whichever Windows program wrote it", async () => {
  const said = "Café Müller costs 5 € – “nice”";
  for (const bytes of [utf8(said), utf8("\ufeff" + said), wide(said), wide(said, true), latin("Caf\xe9 M\xfcller costs 5 \x80 \x96 \x93nice\x94")]) assert.equal(await words("note.txt", bytes), said);
  assert.equal(decodeText(wide("plain words", false, false)), "plain words", "without the mark in front"); assert.equal(await words("preise.csv", latin("Name;Preis\n\xc4pfel;1,50")), "Name;Preis\nÄpfel;1,50");
  assert.equal(readUtf8(latin("Gr\xfc\xdfe")), "Grüße"); assert.equal(decodeText(utf8("")), "");
  for (const bytes of [Uint8Array.of(255), Uint8Array.of(65, 0, 42), latin("ab\x81cd"), Uint8Array.from({ length: 300 }, (_, at) => at * 37 % 256)]) assert.equal(decodeText(bytes), null);
});

test("a WordPad file is read without its codes", async () => {
  const file = "{\\rtf1\\ansi{\\fonttbl{\\f0 Calibri;}}{\\colortbl;\\red0\\green0\\blue0;}{\\*\\generator Riched20;}\\pard\\f0 Dear M\\'fcller,\\par\r\nthe rent is \\b 900\\b0  \\u8364? a month\\line due \\{soon\\}.{\\pict\\pngblip 89504e47}\\par}";
  assert.equal(await words("letter.rtf", latin(file)), "Dear Müller,\nthe rent is 900 € a month\ndue {soon}."); assert.equal(await words("letter.docx", latin(file)), "Dear Müller,\nthe rent is 900 € a month\ndue {soon}.", "the name can be wrong");
  assert.equal(rtfText("{\\rtf1\\trowd A\\cell B\\cell\\row}").trim(), "A | B"); assert.equal(rtfText("{\\rtf1 a}}} b"), "a b", "a damaged file ends quietly");
});

test("a long table is read up to the limit, and says that there was more", async () => {
  const line = "1;2;3\n", doc = await readDocument("big.csv", utf8(line.repeat(Math.ceil(DOCUMENT_LIMITS.chars / line.length) + 9))); assert.equal(doc.partial, true); assert.ok(doc.parts[0].text.length <= DOCUMENT_LIMITS.chars);
  assert.equal((await readDocument("rows.csv", utf8(line.repeat(120_000)))).partial, false, "over half a megabyte is fine");
});

test("what she cannot read is named, with what helps", async () => {
  const says = (name, bytes, pattern) => assert.rejects(readDocument(name, bytes), pattern);
  await says("talk.pptx", zip({ "ppt/presentation.xml": "<x/>" }), /a presentation\. Save it as a PDF/); await says("letter.odt", zip({ "content.xml": "<x/>" }), /another program than Word/); await says("all.zip", zip({ "a.txt": "x" }), /packed folder/); await says("odd.docx", zip({ "a.txt": "x" }), /something else/);
  await says("old.ppt", latin("\xd0\xcf\x11\xe0"), /a presentation/); await says("old.doc", latin("\xd0\xcf\x11\xe0"), /old \.doc/); await says("song.txt", latin("ID3\x04\x00"), /a sound file/); await says("film", latin("\x00\x00\x00\x18ftypisom"), /a video/); await says("x.bin", Uint8Array.of(1, 2, 3, 4), /something else/);
  assert.equal(otherFile("notes.txt"), ""); assert.match(otherFile("trip.key"), /presentation/); assert.match(NOT_READ, /PDF, Word/);
  const kinds = { jpeg: "\xff\xd8\xff", png: "\x89PNG", gif: "GIF89a", webp: "RIFF1234WEBP", sound: "RIFF1234WAVE", tiff: "II*\0", heic: "\0\0\0\x18ftypheic", avif: "\0\0\0\x18ftypavif", video: "\0\0\0\x18ftypqt  ", bmp: "BM\x36\x10\0\0\0\0\0\0\x36\0\0\0\x28\0\0\0", pdf: "junk%PDF-1.7", zip: "PK\x03\x04", rtf: "{\\rtf1", text: "BMW is a car, and so on", empty: "" };
  for (const [kind, start] of Object.entries(kinds)) assert.equal(fileKind(latin(start)), kind, kind);
});

test("a picture that does not open says why", async () => {
  const why = start => pictureTrouble(new Blob([latin(start)])), shut = { createImageBitmap: async () => { throw new DOMException("no", "InvalidStateError"); } };
  assert.match(await why("\0\0\0\x18ftypheic"), /HEIC.*save it as JPG/); assert.match(await why("MM\0*"), /TIFF.*PNG/); assert.match(await why("\xff\xd8\xff\xe0"), /damaged/); assert.match(await why("<svg xmlns='x'>"), /SVG/); assert.match(await why("%PDF-1.4"), /a PDF/); assert.match(await why("only words"), /not a picture/); assert.equal(await why(""), "This file is empty.");
  const error = await openPicture(new Blob([latin("\xff\xd8\xff")]), shut).catch(error => error); assert.match(pictureWords(error), /damaged/); assert.match(pictureWords(new TypeError("x is undefined")), /^That picture could not be opened/, "no words of a programmer");
  let asked; assert.equal(await openPicture("file", { createImageBitmap: async (file, options) => { asked = options; return "picture"; } }, { resizeQuality: "high" }), "picture"); assert.deepEqual(asked, { imageOrientation: "from-image", resizeQuality: "high" });
  const file = (name, type, size = 9) => ({ name, type, size }), allowed = entry => { try { photoAccess(entry, {}); return ""; } catch (error) { return error.message; } };
  for (const entry of [file("a.jpg", "image/jpeg"), file("a.gif", "image/gif"), file("IMG_1.HEIC", ""), file("big.jpg", "image/jpeg", 30e6)]) assert.equal(allowed(entry), "", entry.name);
  assert.match(allowed(file("a.pdf", "application/pdf")), /not a photo/); assert.match(allowed(file("a.jpg", "image/jpeg", 0)), /empty/); assert.match(allowed(file("a.jpg", "image/jpeg", 50e6)), /over 40 MB/);
});

test("every sentence about a file is there in the other languages", async () => {
  const source = await readFile(new URL("../ui/document-source.mjs", import.meta.url), "utf8"), said = [...new Set([...source.matchAll(/"(This [^"]{12,}\.)"/g)].map(hit => hit[1]))]; assert.ok(said.length > 15);
  for (const code of ["de", "es", "fr", "it", "pt"]) { const { default: pack } = await import(`../ui/lang/${code}.mjs`), flat = JSON.stringify(pack); for (const sentence of said) assert.ok(flat.includes(JSON.stringify(sentence).slice(1, -1)), `${code}: ${sentence}`); }
});
