// SCAN-PAPER-1: the true shape of a sheet seen from the side, corners that never
// fold, paper that gets white while ink and pictures stay, a PDF with pages in
// real paper sizes, the words that open the scanner, and the pinned library.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { INSIDE, LOOKS, WHOLE, apart, cleanPaper, closeIn, goodCorners, moveCorner, paperOf, scanName, scansToPdf, sheetShape, shiftPage } from "../ui/scan-pages.mjs";
import { parseScanRequest, scanAnswer } from "../ui/scan-source.mjs";
import { blockFont, placeWords } from "../ui/scan-words.mjs";
import { unseen } from "../ui/pdf-hide.mjs";
import * as pdfjs from "../ui/vendor/pdfjs/pdf.min.mjs";
import { openForWriting } from "../ui/pdf-pages.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { routeOf } from "./everyday/route.mjs";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("../ui/vendor/pdfjs/pdf.worker.min.mjs", import.meta.url).href;

/** Where the corners of a sheet land in the photo of a camera that looks at it from the side. */
function seen(wide, high, { tilt = 0, turn = 0, spin = 0, far = 3, lens = .8, width = 4000, height = 3000 } = {}) {
  const long = Math.max(width, height);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => {
    let x = sx * wide / 2, y = sy * high / 2, z = 0; [x, y] = [x * Math.cos(spin) - y * Math.sin(spin), x * Math.sin(spin) + y * Math.cos(spin)];
    [y, z] = [y * Math.cos(tilt), y * Math.sin(tilt)]; [x, z] = [x * Math.cos(turn) + z * Math.sin(turn), z * Math.cos(turn) - x * Math.sin(turn)]; const away = far + z;
    return [.5 + x / away * lens * long / width, .5 + y / away * lens * long / height];
  });
}

test("a page seen from the side gets its own shape back", () => {
  const near = (shape, want, off, what) => assert.ok(Math.abs(shape / want - 1) < off, `${what}: ${shape} instead of ${want}`);
  for (const [name, wide, high] of [["A4", 1, 1.4142], ["Letter", 1, 1.2941], ["receipt", .6, 1.8], ["lying", 1.4142, 1]]) {
    near(sheetShape(seen(wide, high), 4000, 3000), wide / high, .001, `${name} from above`);
    near(sheetShape(seen(wide, high, { tilt: .6, turn: .35, spin: .3 }), 4000, 3000), wide / high, .001, `${name} from the side`);
    near(sheetShape(seen(wide, high, { tilt: -.5, turn: .5, width: 3000, height: 4000 }), 3000, 4000), wide / high, .001, `${name} upright photo`);
    // Tilted one way only, the corners do not tell how far the lens was.
    near(sheetShape(seen(wide, high, { tilt: .5 }), 4000, 3000), wide / high, .06, `${name} tilted back`);
  }
  // The edges alone would have made this A4 page a good deal shorter.
  const [tl, tr, br, bl] = seen(1, 1.4142, { tilt: .75, turn: .3 }).map(([x, y]) => [x * 4000, y * 3000]), side = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  assert.ok(Math.max(side(tl, tr), side(bl, br)) / Math.max(side(tl, bl), side(tr, br)) > .82);
  assert.ok(sheetShape(WHOLE, 4000, 3000) > 1.3 && sheetShape(WHOLE, 4000, 3000) < 1.36, "the whole photo keeps its shape");
});

test("a shape close to a paper is that paper, and anything else keeps its own", () => {
  assert.deepEqual(paperOf(.72), { width: 595.28, height: 841.89, known: true }); assert.deepEqual(paperOf(.765), { width: 612, height: 792, known: true });
  assert.deepEqual(paperOf(1.41), { width: 841.89, height: 595.28, known: true }); const slip = paperOf(.33); assert.equal(slip.known, false); assert.ok(Math.abs(slip.width / slip.height - .33) < 1e-9);
});

test("corners stay a page", () => {
  for (const each of [WHOLE, INSIDE]) assert.ok(goodCorners(each)); assert.equal(goodCorners(null), false); assert.equal(goodCorners([[0, 0], [1, 1], [1, 0], [0, 1]]), false); assert.equal(goodCorners([[0, 0], [1, 0], [1, .001], [0, .001]]), false); assert.equal(goodCorners([[0, 0], [NaN, 0], [1, 1], [0, 1]]), false);
  assert.deepEqual(moveCorner(WHOLE, 0, .2, .1)[0], [.2, .1]); assert.deepEqual(moveCorner(INSIDE, 1, 1.4, -.3)[1], [1, 0], "no further than the photo"); assert.equal(moveCorner(INSIDE, 0, .95, .95), INSIDE, "a corner is not drawn over the others");
  assert.ok(Math.abs(apart(WHOLE, INSIDE) - Math.hypot(.08, .08)) < 1e-9); assert.deepEqual(shiftPage(["a", "b", "c"], 1, -1), ["b", "a", "c"]); assert.deepEqual(shiftPage(["a", "b"], 1, 1), ["a", "b"]);
});

test("the line is drawn onto the edge of the sheet, and stays where there is none", () => {
  const width = 800, height = 1000, sheet = [[.2, .15], [.8, .18], [.77, .85], [.16, .8]], light = new Uint8Array(width * height).fill(90);
  const inside = (x, y, grow = 0) => sheet.every(([ax, ay], at) => { const [bx, by] = sheet[(at + 1) % 4], dx = (bx - ax) * width, dy = (by - ay) * height; return (dx * (y - ay * height) - dy * (x - ax * width)) / Math.hypot(dx, dy) > -grow; });
  // A table with some grain, a light sheet with a printed line near its edge, and lines of writing.
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) light[y * width + x] = inside(x, y) ? inside(x, y, -14) && !inside(x, y, -16) ? 120 : y % 20 < 5 && inside(x, y, -60) ? 60 : 225 : 90 + (x * 7 + y * 13) % 17;
  const rough = sheet.map(([x, y], at) => [x + [-.012, .011, .013, -.01][at], y + [-.01, -.012, .009, .012][at]]), { corners, clear } = closeIn(rough, light, width, height);
  assert.equal(clear, 4); assert.ok(apart(rough, sheet) > .014); assert.ok(apart(corners, sheet) < .003, `${apart(corners, sheet)} away`);
  const none = closeIn(rough, new Uint8Array(width * height).fill(120), width, height); assert.equal(none.clear, 0); assert.ok(apart(none.corners, rough) < 1e-9);
});

test("the paper gets white under a shadow and a yellow lamp, and the ink stays dark", () => {
  const width = 600, height = 800, data = new Uint8ClampedArray(width * height * 4), at = (x, y) => (y * width + x) * 4, ink = (x, y) => y % 24 < 4 && y > 60 && y < 740 && x > 60 && x < 540 && x % 9 < 5, logo = (x, y) => x > 380 && x < 420 && y > 10 && y < 40;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const light = .95 - .5 * x / width, [r, g, b] = logo(x, y) ? [200, 20, 30] : ink(x, y) ? [40, 40, 60] : [250, 240, 205]; data.set([r * light, g * light, b * light, 255], at(x, y)); }
  const clean = cleanPaper(data.slice(), width, height), gray = cleanPaper(data.slice(), width, height, true);
  for (const [x, y] of [[20, 20], [580, 20], [300, 50], [20, 780], [580, 780], [303, 420 - 420 % 24 + 12]]) { for (let c = 0; c < 3; c++) assert.ok(clean[at(x, y) + c] > 244, `paper at ${x},${y}: ${clean.slice(at(x, y), at(x, y) + 3)}`); assert.ok(gray[at(x, y)] > 244); }
  for (const [x, y] of [[65, 74], [533, 698]]) { assert.ok(ink(x, y)); assert.ok(clean[at(x, y)] < 60 && gray[at(x, y)] < 40, `ink at ${x},${y}`); }
  const red = clean.slice(at(400, 25), at(400, 25) + 3); assert.ok(red[0] > 150 && red[1] < 60 && red[2] < 70, `the red of a small sign stays: ${red}`); const [r, g, b] = gray.slice(at(400, 25), at(400, 25) + 3); assert.ok(r === g && g === b);
  assert.equal(clean[at(5, 5) + 3], 255); assert.doesNotThrow(() => cleanPaper(new Uint8ClampedArray(4 * 9), 3, 3)); assert.deepEqual(LOOKS, ["clean", "gray", "photo"]);
});

test("several pages become one PDF, each on its paper", async () => {
  // The smallest JPEG there is: one gray dot.
  const bytes = new Uint8Array(Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=", "base64"));
  const file = await openForWriting(await scansToPdf([{ bytes, width: 1500, height: 2121 }, { bytes, width: 2200, height: 1700 }, { bytes, width: 500, height: 1500 }])), sizes = file.getPages().map(page => { const { width, height } = page.getSize(); return [Math.round(width), Math.round(height)]; });
  assert.deepEqual(sizes, [[595, 842], [792, 612], [281, 842]]); await assert.rejects(scansToPdf([]), /no pages/); assert.equal(scanName(new Date(2026, 0, 5)), "Scan 2026-01-05.pdf");
});

/** A line as the text reader tells it on a sheet of 1500 by 2121: each letter a hundredth of the sheet wide. */
function readLine(text, x, y, lean = 0, tall = .02) {
  const shape = 1500 / 2121, cos = Math.cos(lean), sin = Math.sin(lean), at = (u, v) => [x + u * cos - v / shape * sin, y + u * sin * shape + v * cos], signs = [...text], wide = signs.length * .01;
  return { text, sure: 1, spots: signs.map((sign, n) => [sign, (n + .5) / signs.length]), corners: [at(0, 0), at(wide, 0), at(wide, tall), at(0, tall)] };
}
test("the words that were read lie unseen over their writing, in every alphabet the reader knows", async () => {
  const bytes = new Uint8Array(Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=", "base64")), sheet = { bytes, width: 1500, height: 2121 };
  const rows = ["Olive House", "Żółć naïve – 12,50 €", "a line that leans a little", "one that leans a lot"], lines = [readLine(rows[0], .1, .1, 0, .03), readLine(rows[1], .1, .2), readLine(rows[2], .1, .3, .01), readLine(rows[3], .1, .4, .1), readLine("Total", .1, .6), readLine("$9.50", .7, .6)];
  const made = await scansToPdf([{ ...sheet, lines }, { ...sheet, lines: [] }, sheet, { ...sheet, lines: [readLine("upside down", .9, .9, Math.PI)] }]), loading = pdfjs.getDocument({ data: made.slice(), verbosity: 0, useWasm: false, disableFontFace: true }), file = await loading.promise;
  const words = async number => { const page = await file.getPage(number); return { items: (await page.getTextContent()).items, hidden: unseen(await page.getOperatorList(), pdfjs.OPS) }; }, text = ({ items }) => items.map(({ str, hasEOL }) => str + (hasEOL ? "\n" : "")).join("");
  const first = await words(1); assert.deepEqual(text(first).split("\n").slice(0, 3), rows.slice(0, 3)); assert.match(text(first).replace(/\s+/g, " "), /one that leans a lot Total \$9\.50$/); assert.equal(first.hidden, 1, "not one letter is painted");
  const house = first.items.find(({ str }) => str.startsWith("Olive")); assert.ok(Math.abs(house.transform[4] - 59.5) < 3 && Math.abs(house.transform[5] - 841.89 * (.9 - .03 * .77)) < 1, String(house.transform)); const price = first.items.find(({ str }) => str.includes("9.50")); assert.ok(Math.abs(price.transform[4] - 595.28 * .7) < 4 && Math.abs(price.width - 595.28 * .05) < 5, `${price.transform[4]}, ${price.width}`);
  assert.deepEqual([text(await words(2)), text(await words(3)), (await words(2)).hidden], ["", "", 0]); const last = await words(4); assert.equal(text(last).trim(), "upside down"); assert.ok(last.items[0].transform[0] < 0); await loading.destroy();
  // A scan without words is the file it always was.
  assert.equal(Buffer.from(await scansToPdf([{ ...sheet, lines: [] }])).includes("AthenaWords"), false);
});
test("a space that wide letters hide is still a space, and the unseen font is sound", () => {
  const spots = [["w", .1], ["i", .2], ["l", .25], ["l", .3], [" ", .34], ["w", .4], ["e", .5]], [row] = placeWords([{ spots, corners: [[0, 0], [.2, 0], [.2, .05], [0, .05]] }], 1000, 1000); assert.deepEqual(row.words.map(({ text }) => text), ["will", "we"]); assert.ok(row.words[1].from - row.words[0].to > 1); assert.ok(row.words[0].from >= 0 && row.words[1].to <= 200);
  assert.deepEqual(placeWords([{ spots: [], corners: WHOLE }, { spots: [["a", .5]], corners: [[0, 0], [0, 0], [0, 0], [0, 0]] }], 100, 100), []);
  const font = blockFont(), view = new DataView(font.buffer); let sum = 0; for (let at = 0; at < font.length; at += 4) sum = (sum + view.getUint32(at)) >>> 0; assert.equal(sum, 0xB1B0AFBA, "its checksum"); assert.equal(font.length % 4, 0);
});

test("plain words open the scanner, and other scans go where they went", () => {
  for (const said of ["Scan a letter", "can you scan this receipt?", "Athena, scan my papers into a PDF please", "I need to scan a document", "help me scan my homework", "scan these receipts to pdf", "scan a birth certificate", "how do I scan a document with my phone?", "make a scan of my lease", "turn this paper into a pdf", "document scanner", "open the scanner", "scan something", "scan both contracts", "straighten a photo of a receipt", "can you scan in a permission slip",
    "Escanea una carta", "scanne une facture", "Scanne einen Brief", "eine Rechnung einscannen".replace("eine ", ""), "scansiona un documento", "digitalizar um documento"]) assert.ok(parseScanRequest(said), said);
  for (const said of ["scan this QR code", "scan my pc for viruses", "how does a scanner work", "scan the news", "should I keep a scan of my passport", "my MRI scan is tomorrow", "scan", "what does a brain scan show", "write a letter", "scan the text from a photo", "sign a PDF", "buy a paper scanner"]) assert.equal(parseScanRequest(said), null, said);
  assert.equal(parseScanRequest("scan this"), null, "without a photo this is about nothing"); assert.deepEqual(parseScanRequest("scan this", { photo: true }), { scan: true, here: true }); assert.deepEqual(parseScanRequest("scan this letter", { photo: true }), { scan: true, here: true }); assert.deepEqual(parseScanRequest("scan a letter", { photo: true }), { scan: true, here: false });
  for (const [said, route] of [["scan a letter", "scan"], ["open the scanner", "scan"], ["scan this QR code", "code"], ["sign a PDF", "pdf"], ["turn my photos into a pdf", "pdf"], ["copy the text from a photo", "text"]]) assert.equal(routeOf(said), route, said);
  assert.notEqual(scanAnswer(true), scanAnswer(false)); assert.equal(CHILD_SCREENS.includes("nav-scan"), false, "like Photos and PDF pages");
});

test("every word of the page is in every language", async () => {
  const page = /<dialog id="scan"[\s\S]*?<\/dialog>/.exec(readFileSync(new URL("../ui/index.html", import.meta.url), "utf8"))[0], view = readFileSync(new URL("../ui/scan-view.mjs", import.meta.url), "utf8");
  const words = [...page.matchAll(/>([^<>\n×]+)</g), ...page.matchAll(/aria-label="([^"]+)"/g), ...view.matchAll(/(?:say\(|textContent = |trouble = |plain\(|\? |: )"([A-Z][^"]{3,})"/g)].map(([, text]) => text.trim()).filter(Boolean); assert.ok(words.length > 45, String(words.length));
  for (const code of ["es", "fr", "de", "it", "pt"]) { const { default: list } = await import(`../ui/lang/${code}.mjs`), missing = [...words, scanAnswer(true), scanAnswer(false)].filter(text => !list[text]); assert.deepEqual(missing, [], code); assert.notEqual(makeTranslator(list)("Page 2 of 5"), "Page 2 of 5", code); }
});

test("the library is the pinned one, its network is shut, and its model is left out", () => {
  const folder = new URL("../ui/vendor/scanic/", import.meta.url), { files } = JSON.parse(readFileSync(new URL("manifest.json", folder), "utf8")); assert.deepEqual(Object.keys(files), ["scanic.js", "LICENSE"]);
  for (const [name, sum] of Object.entries(files)) assert.equal(createHash("sha256").update(readFileSync(new URL(name, folder))).digest("hex"), sum, name);
  const worker = readFileSync(new URL("../ui/scan-worker.mjs", import.meta.url), "utf8"); assert.match(worker, /no network access/); assert.ok(worker.indexOf("globalThis.fetch = ") < worker.indexOf("vendor/scanic")); assert.match(worker, /"Worker"\]/); assert.match(worker, /detector: "classical"/); assert.doesNotMatch(worker, /detector: "ml"/);
});
