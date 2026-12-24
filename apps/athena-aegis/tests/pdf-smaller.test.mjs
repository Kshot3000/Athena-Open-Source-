// PDF-SMALLER-1: asked for in plain words, and what is and is not changed inside the file.
import { test } from "node:test";
import assert from "node:assert/strict";
import { deflateSync } from "node:zlib";
import { bareJpeg, choicesOf, firstChoice, smallerPdfs, unfiltered } from "../ui/pdf-smaller.mjs";
import { meansThatPdf, parsePdfRequest } from "../ui/pdf-source.mjs";
import { PDFDocument, PDFName, PDFRawStream } from "../ui/vendor/pdf-lib/pdf-lib.min.mjs";
import { routeOf } from "./everyday/route.mjs";
import { leasePdf } from "./pdf-files.mjs";

/** A page with pictures on it: each {dict, bytes} as it stands in the file. */
async function withPictures(pictures) {
  const made = await PDFDocument.load(await leasePdf({ pages: 1 })), sheet = made.getPage(0);
  for (const [at, { dict, bytes }] of pictures.entries()) {
    const ref = made.context.register(made.context.stream(bytes, { Type: "XObject", Subtype: "Image", ...dict }));
    sheet.node.setXObject(PDFName.of(`Pic${at}`), ref);
  }
  return made.save();
}
const imagesOf = async bytes => (await PDFDocument.load(bytes)).context.enumerateIndirectObjects().map(([, object]) => object).filter(object => object instanceof PDFRawStream && String(object.dict.get(PDFName.of("Subtype"))) === "/Image");
const value = (stream, name) => String(stream.dict.lookup(PDFName.of(name)));
const noise = length => { let seed = 7; return Uint8Array.from({ length }, () => (seed = seed * 16807 % 2147483647) & 255); };
/** Rows filtered the way PNG does it, a different filter on each. */
function filtered(plain, width, height, colors) {
  const row = width * colors, out = new Uint8Array((row + 1) * height);
  for (let y = 0; y < height; y++) { const kind = y % 5; out[y * (row + 1)] = kind;
    for (let x = 0; x < row; x++) {
      const at = y * row + x, a = x >= colors ? plain[at - colors] : 0, b = y ? plain[at - row] : 0, c = y && x >= colors ? plain[at - row - colors] : 0, p = a + b - c;
      const near = [a, b, c].reduce((best, each) => Math.abs(p - each) < Math.abs(p - best) ? each : best);
      out[y * (row + 1) + 1 + x] = plain[at] - [0, a, b, a + b >> 1, near][kind];
    } }
  return out;
}
const small = (sizes, lengths = [9000, 5000, 1000]) => sizes.map(({ side }, at) => ({ bytes: new Uint8Array(lengths[at]).fill(at + 1), width: side, height: side / 2 }));

test("asked for in plain words, with the size it has to stay under", () => {
  for (const ask of ["compress a pdf", "compress this PDF", "make this pdf smaller", "can you make my pdf smaller?", "reduce pdf size", "reduce the size of a pdf", "shrink my pdf so I can email it", "how do i make a pdf smaller", "my pdf is too big to email", "This PDF is too large to upload. Can you make it smaller?", "pdf compressor",
    "comprimir un pdf", "réduire la taille d'un pdf", "ein PDF verkleinern", "comprimere un pdf", "reduzir o tamanho do pdf"]) { assert.deepEqual(parsePdfRequest(ask), { task: "smaller" }, ask); assert.equal(routeOf(ask), "pdf", ask); }
  for (const [ask, under] of [["get this pdf under 5 MB", 5e6], ["make my pdf less than 200 kb", 2e5], ["compress a pdf to 1.5mb", 1.5e6], ["I need to get this PDF down to 2 megabytes", 2e6]]) assert.deepEqual(parsePdfRequest(ask), { task: "smaller", under }, ask);
  for (const ask of ["why is my pdf so big", "make a smaller pdf about dogs", "make the text in this pdf smaller", "is my pdf too big to email", "compress this folder", "compress these pdfs and email them to Bob", "explain this pdf in less than 200 words"]) for (const here of [false, true]) assert.equal(parsePdfRequest(ask, { here }), null, ask);
});

test("with a PDF in the chat, this file is that one, and her answer is still her answer", () => {
  for (const ask of ["compress it", "make this file smaller", "reduce the file size", "this file is too big to email"]) { assert.equal(parsePdfRequest(ask), null, ask); assert.equal(parsePdfRequest(ask, { here: true })?.task, "smaller", ask); }
  assert.deepEqual(parsePdfRequest("make it under 5 MB", { here: true }), { task: "smaller", under: 5e6 });
  for (const ask of ["make it smaller", "make this shorter", "shrink this", "make it less than 100 words", "reduce it to 3 points"]) assert.equal(parsePdfRequest(ask, { here: true }), null, ask);
  for (const ask of ["sign this pdf", "compress my pdf", "compress pdf", "remove a page from my pdf", "make this pdf a lot smaller"]) assert.equal(meansThatPdf(ask), true, ask);
  for (const ask of ["sign a pdf", "combine two pdfs", "combine this with another pdf", "turn my photos into a pdf", "compress a scanned pdf"]) assert.equal(meansThatPdf(ask), false, ask);
});

test("only the pictures are drawn anew, and each kind is read rightly", async () => {
  const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, 0, 6, 1, 2, 3, 4, 0xff, 0xdb, 0, 4, 9, 9, 0xff, 0xda, ...noise(30000)]), rgb = noise(120 * 100 * 3), grey = noise(200 * 150);
  const common = { BitsPerComponent: 8 }, asked = [];
  const file = await withPictures([
    { dict: { ...common, Width: 4000, Height: 2000, ColorSpace: "DeviceRGB", Filter: "DCTDecode" }, bytes: jpeg },
    { dict: { ...common, Width: 120, Height: 100, ColorSpace: "DeviceRGB", Filter: "FlateDecode", DecodeParms: { Predictor: 15, Colors: 3, Columns: 120 } }, bytes: deflateSync(filtered(rgb, 120, 100, 3)) },
    { dict: { ...common, Width: 200, Height: 150, ColorSpace: "DeviceGray", Filter: "FlateDecode" }, bytes: deflateSync(grey) },
    { dict: { ...common, Width: 100, Height: 100, ColorSpace: "DeviceCMYK", Filter: "DCTDecode" }, bytes: jpeg },
    { dict: { ...common, Width: 10, Height: 10, ColorSpace: "DeviceRGB", Filter: "DCTDecode" }, bytes: jpeg.subarray(0, 900) },
    { dict: { ...common, Width: 100, Height: 100, ColorSpace: "DeviceRGB", Filter: "DCTDecode", Mask: [0, 1, 0, 1, 0, 1] }, bytes: jpeg },
  ]);
  const made = await smallerPdfs(file, async (picture, sizes) => { asked.push(picture); return small(sizes); });
  assert.equal(asked.length, 3); assert.deepEqual([...asked[0].jpeg.subarray(0, 8)], [0xff, 0xd8, 0xff, 0xdb, 0, 4, 9, 9], "the notes of the camera are gone"); assert.equal(asked[0].jpeg.length, jpeg.length - 8);
  assert.deepEqual([...asked[1].dots.subarray(0, 12)], [...rgb.subarray(0, 3), 255, ...rgb.subarray(3, 6), 255, ...rgb.subarray(6, 9), 255]); assert.equal(asked[1].dots[(99 * 120 + 119) * 4 + 2], rgb.at(-1));
  assert.deepEqual([...asked[2].dots.subarray(0, 4)], [grey[0], grey[0], grey[0], 255]);
  assert.ok(made[0].length > made[1].length && made[1].length > made[2].length);
  const now = await imagesOf(made[1]), fresh = now.filter(each => each.contents.length === 5000);
  assert.equal(now.length, 6); assert.equal(fresh.length, 3); for (const each of fresh) assert.deepEqual([value(each, "Filter"), value(each, "Width"), value(each, "Height"), value(each, "ColorSpace"), value(each, "DecodeParms")], ["/DCTDecode", "1600", "800", "/DeviceRGB", "undefined"]);
  assert.equal(now.filter(each => each.contents.length === jpeg.length).length, 2, "print colours and see-through ones stay as they were");
});

test("a picture that would hardly shrink, or will not open, stays; and it can be stopped", async () => {
  const bytes = Uint8Array.from([0xff, 0xd8, 0xff, 0xda, ...noise(30000)]), file = await withPictures([{ dict: { BitsPerComponent: 8, Width: 900, Height: 900, ColorSpace: "DeviceRGB", Filter: "DCTDecode" }, bytes }]);
  for (const draw of [async (_, sizes) => small(sizes, [29000, 28000, 27000]), async () => { throw new Error("damaged"); }]) for (const made of await smallerPdfs(file, draw)) assert.equal((await imagesOf(made))[0].contents.length, bytes.length);
  assert.equal(await smallerPdfs(file, async (_, sizes) => small(sizes), () => false), null);
  assert.equal(bareJpeg(new Uint8Array(20)), null); assert.equal(unfiltered(new Uint8Array(5), 10, 10, 3), null);
});

test("words that were not packed are packed, and stay words", async () => {
  const made = await PDFDocument.load(await leasePdf({ pages: 1 })), text = "BT /F1 12 Tf 72 700 Td (A line of the lease) Tj ET\n".repeat(400); made.getPage(0).node.set(PDFName.of("Contents"), made.context.register(made.context.stream(text)));
  const before = await made.save(), [after] = await smallerPdfs(before, async () => null); assert.ok(after.length < before.length / 2, `${before.length} to ${after.length}`);
});

test("only sizes that make a difference are offered, and the one that fits is marked", () => {
  assert.deepEqual(choicesOf(100, [60, 30, 10]), [0, 1, 2]); assert.deepEqual(choicesOf(100, [99, 98, 40]), [2]); assert.deepEqual(choicesOf(100, [50, 50, 49]), [0]); assert.deepEqual(choicesOf(100, [100, 99, 98]), []);
  const sizes = [60, 30, 10]; assert.equal(firstChoice([0, 1, 2], sizes), 1); assert.equal(firstChoice([0, 2], sizes), 0); assert.equal(firstChoice([0, 1, 2], sizes, 70), 0); assert.equal(firstChoice([0, 1, 2], sizes, 30), 1); assert.equal(firstChoice([0, 1, 2], sizes, 5), 2); assert.equal(firstChoice([], sizes, 5), -1);
});
