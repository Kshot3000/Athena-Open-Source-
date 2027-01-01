// READ-TEXT-1: the words that start it, the sums between the two models, the order a page is read in, and the models themselves.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { cornersOf, cutLine, direct, findBoxes, findInput, findSize, flipped, layOut, onItsSide, readLetters, pieces, tightest } from "../ui/read-text.mjs";
import { createTextReader, doubtful, lineAt, placesIn, readScale } from "../ui/text-reader.mjs";
import { parseTextRequest, textAnswer } from "../ui/text-source.mjs";
import { describeDocument, documentForModel, documentSource, pickPassages } from "../ui/document-passages.mjs";

const read = name => readFileSync(new URL(`../ui/${name}`, import.meta.url), "utf8"), folder = new URL("../ui/vendor/ocr/", import.meta.url);
const near = (a, b, by = 1) => assert.ok(Math.abs(a - b) <= by, `${a} is not near ${b}`);

test("the plain words that ask for it", () => {
  for (const ask of ["copy the text from this photo", "Can you copy the text from a picture?", "extract the text from this image", "get the words out of my photo", "read the text in this picture please", "Athena, pull the text off this screenshot", "copy the text from this receipt", "what is it... no", "turn my photo into text", "convert this image to text", "photo to text", "image to text converter", "ocr", "transcribe this photo", "copy what it says on this sign", "how do I copy text from a photo", "type up the text in this picture"])
    assert.equal(!!parseTextRequest(ask), ask !== "what is it... no", ask);
  for (const ask of ["copia el texto de mi foto", "copie le texte de cette photo", "kopiere den Text aus diesem Foto", "copia il testo dalla foto", "copie o texto desta foto"]) assert.ok(parseTextRequest(ask), ask);
});
test("other texts, photos and copies stay where they were", () => {
  for (const ask of ["copy the text", "copy that", "read this letter", "read me a story", "copy the text from the email she sent", "copy the text from this website", "summarize this text", "take a photo", "what's in this photo?", "send a text", "text my mother", "write a text about signs", "read the signs of stress", "how do I copy photos to a usb stick", "make a picture of a sign", "turn my photos into a pdf", "remove the text from this photo", "translate the text in this photo", "what does ocr stand for", "scan this qr code"]) assert.equal(parseTextRequest(ask), null, ask);
  for (const ask of ["copy the text", "extract the text", "turn this into text", "grab the words from it"]) assert.ok(parseTextRequest(ask, { photo: true }), ask);
  for (const ask of ["read the text", "what does it say?", "what is this?"]) assert.equal(parseTextRequest(ask, { photo: true }), null, `${ask}: she can look at it herself`);
  assert.notEqual(textAnswer(true), textAnswer(false));
});

test("a picture is looked at in steps of 32 and never made larger", () => {
  assert.deepEqual(findSize(3000, 4000), { width: 1216, height: 1600 }); assert.deepEqual(findSize(300, 200), { width: 288, height: 192 }); assert.deepEqual(findSize(5, 5000), { width: 32, height: 1600 });
  const input = findInput(new Uint8ClampedArray([255, 0, 0, 255]), 1, 1); assert.ok(input[2] > 1 && input[0] < 0, "blue first, red last");
});
test("a line is found, straight or leaning, and specks are not", () => {
  const sure = new Float32Array(200 * 100); for (let y = 40; y < 50; y++) for (let x = 20; x < 120; x++) sure[y * 200 + x] = .9;
  sure[5 * 200 + 5] = .9; for (let y = 80; y < 90; y++) for (let x = 20; x < 60; x++) sure[y * 200 + x] = .25;
  const boxes = findBoxes(sure, 200, 100); assert.equal(boxes.length, 1); const [box] = boxes;
  near(box.x, 70); near(box.y, 45); near(box.lean, 0, .001); near(box.across, 10 + 100 * 10 * 1.4 / 110); near(box.along, 100 + 12.7);
  const cos = Math.cos(.3), sin = Math.sin(.3), leaning = tightest([[-50, -5], [50, -5], [50, 5], [-50, 5]].map(([x, y]) => [x * cos - y * sin, x * sin + y * cos])); near(leaning.lean, .3, .001); near(leaning.along, 100, .01); near(leaning.across, 10, .01);
});
test("a page on its side is noticed, and a lone tall digit does not count", () => {
  const flat = { x: 0, y: 0, along: 200, across: 20, lean: 0 }, up = { x: 0, y: 0, along: 20, across: 200, lean: 0 }, one = { x: 0, y: 0, along: 9, across: 22, lean: 0 };
  assert.equal(onItsSide([up, up, flat]), true); assert.equal(onItsSide([flat, flat, one]), false);
  assert.deepEqual(direct([flat, one]).map(({ lean }) => lean), [0, 0]); const turned = direct([up, up])[0]; assert.deepEqual([turned.along, turned.across], [200, 20]); near(turned.lean, Math.PI / 2, 1e-9);
  assert.equal(flipped(flat).lean, Math.PI); assert.deepEqual(cornersOf(flat), [[-100, -10], [100, -10], [100, 10], [-100, 10]]);
});
test("a line is cut out 48 points tall, from its own start", () => {
  const rgba = new Uint8ClampedArray(100 * 40 * 4).fill(255); for (let y = 0; y < 40; y++) for (let x = 0; x < 50; x++) rgba.fill(0, (y * 100 + x) * 4, (y * 100 + x) * 4 + 3);
  const box = { x: 50, y: 20, along: 80, across: 20, lean: 0 }, cut = cutLine(rgba, 100, 40, box), row = 24 * cut.width; assert.deepEqual([cut.height, cut.width], [48, 320]);
  assert.equal(cut.input[row + 10], -1); assert.equal(cut.input[row + 180], 1); assert.equal(cut.input[row + 300], 0, "beyond the line there is nothing");
  const back = cutLine(rgba, 100, 40, flipped(box)); assert.equal(back.input[row + 10], 1);
});
test("letters: the same one twice in a row is one, unless there is a gap", () => {
  const says = (...kinds) => { const out = new Float32Array(kinds.length * 5); kinds.forEach((kind, i) => { out[i * 5 + kind] = .9; }); return readLetters(out, kinds.length, 5, ["a", "b", "c"]); };
  assert.equal(says(1, 1, 0, 1, 2, 4, 3).text, "aab c"); near(says(1, 2).sure, .9, .001); assert.deepEqual(says(0, 0), { text: "", sure: 0, spots: [] });
  // BLACKOUT-SCAN-1: where the middle of each letter lies. Spaces at the ends are not part of the text, and have no place.
  assert.deepEqual(says(4, 1, 1, 0, 2, 4).spots, [["a", 2 / 6], ["b", 4.5 / 6]]);
});

const at = (text, x, y, along = text.length * 10, more = {}) => ({ text, sure: .95, x: x + along / 2, y, along, across: 20, lean: 0, ...more });
test("rows, prices and gaps come out as they stand on the page", () => {
  assert.equal(layOut([at("$4.75", 400, 101), at("Total", 0, 160), at("Rye bread", 0, 100), at("$4.75", 400, 160), at("SHOP", 0, 40), at("Thanks", 0, 300), at("~~", 0, 200), at("smudge", 0, 230, 60, { sure: .3 })]).text, "SHOP\nRye bread    $4.75\nTotal    $4.75\n\nThanks");
  const lean = Math.PI + .1, turn = line => ({ ...line, x: line.x * Math.cos(lean) - line.y * Math.sin(lean), y: line.x * Math.sin(lean) + line.y * Math.cos(lean), lean });
  assert.equal(layOut(["one more line", "then the second", "and a third"].map((text, i) => turn(at(text, 0, i * 30)))).text, "one more line\nthen the second\nand a third", "upside down and askew");
  assert.deepEqual(layOut([]), { text: "", lines: [] });
});
test("two columns are read one after the other, under their heading", () => {
  const left = ["the water is turned off", "on Tuesday from nine in", "the morning until noon.", "Please fill a jug first"], right = ["Parking on the north side", "is closed for the week and", "cars left there are moved", "to the lot behind the gym"];
  const page = [at("A notice to all residents of the court", 0, 0, 560), ...left.map((text, i) => at(text, 0, 60 + i * 30)), ...right.map((text, i) => at(text, 300, 60 + i * 30))];
  assert.equal(layOut(page).text, ["A notice to all residents of the court", "", ...left, "", ...right].join("\n"));
});
test("a line pressed on the photo is found in the text, and doubt is said", () => {
  const lines = [{ text: "Total", sure: .9, corners: [[0, 0], [.5, 0], [.5, .1], [0, .1]] }, { text: "Total", sure: .6, corners: [[0, .2], [.5, .2], [.5, .3], [0, .3]] }];
  assert.deepEqual(placesIn("Total\nTotal", lines), [[0, 5], [6, 11]]); assert.equal(lineAt(lines, .2, .25), 1); assert.equal(lineAt(lines, .8, .25), -1); assert.equal(doubtful(lines), true); assert.equal(doubtful(lines.slice(0, 1)), false); assert.equal(doubtful([]), false);
});
test("each picture gets its own answer, and closing lets go of all of them", async () => {
  let worker; const sent = [], told = [], reader = createTextReader(() => worker = { postMessage: message => sent.push(message.picture), terminate() { this.gone = true; } });
  const one = reader.read("one", (line, of) => told.push([line, of])), two = reader.read("two"); assert.deepEqual(sent, ["one", "two"]);
  worker.onmessage({ data: { id: 1, line: 4, of: 9 } }); worker.onmessage({ data: { id: 2, failed: "no" } }); worker.onmessage({ data: { id: 1, text: "hi", lines: [] } });
  assert.deepEqual(told, [[4, 9]]); assert.deepEqual(await one, { text: "hi", lines: [] }); await assert.rejects(two, /no/);
  const open = reader.read("three"); reader.end(); await assert.rejects(open, /closed/); assert.equal(worker.gone, true);
});
test("what was read from pictures is said to her model and kept with the answer", () => {
  const doc = { name: "Scan.pdf", kind: "pdf", total: 3, parts: [{ page: 1, heading: "", text: "The rent is $900." }], unread: [3], scanned: [1], partial: false }, picked = pickPassages(doc, "What is the rent?", { budget: 4000 });
  assert.equal(describeDocument(doc), "PDF, 3 pages, 1 page without text"); assert.match(documentForModel(doc, picked), /scanned pages were read from pictures/); assert.deepEqual(documentSource(doc, picked, "rent").scanned, [1]);
});

test("the pinned models read a small picture, letters with marks included", { timeout: 60_000 }, async () => {
  const width = 640, height = 224, gray = gunzipSync(readFileSync(new URL("fixtures/read-text-640x224.gray.gz", import.meta.url))), rgba = new Uint8ClampedArray(width * height * 4);
  gray.forEach((value, i) => rgba.fill(value, i * 4, i * 4 + 4));
  const { env, InferenceSession, Tensor } = await import("../ui/vendor/ocr/ort.mjs"), bytes = name => new Uint8Array(readFileSync(new URL(name, folder)));
  env.wasm.numThreads = 1; env.wasm.wasmBinary = bytes("ort.wasm"); env.logLevel = "error";
  const run = async (name, input, h, w) => { const session = await InferenceSession.create(bytes(name), { logSeverityLevel: 3 }); return async (data = input, tall = h, wide = w) => (await session.run({ [session.inputNames[0]]: new Tensor("float32", data, [1, 3, tall, wide]) }))[session.outputNames[0]]; };
  const seen = await (await run("find.onnx", findInput(rgba, width, height), height, width))(), boxes = direct(findBoxes(seen.data, width, height)), letters = JSON.parse(readFileSync(new URL("letters.json", folder), "utf8")), reading = await run("letters.onnx"), lines = [];
  for (const box of boxes) { const cut = cutLine(rgba, width, height, box), got = await reading(cut.input, cut.height, cut.width); assert.equal(got.dims[2], letters.length + 2, "a blank, the letters and the space"); lines.push({ ...box, ...readLetters(got.data, got.dims[1], got.dims[2], letters) }); }
  assert.equal(layOut(lines).text, "Größe und café: señor Muñoz\nTotal due $1,204.75");
});
test("every file is the pinned one, with its licence, and the worker has no way out", () => {
  const { files } = JSON.parse(readFileSync(new URL("manifest.json", folder), "utf8"));
  assert.deepEqual(readdirSync(folder).sort(), [...Object.keys(files), "manifest.json"].sort());
  for (const [name, sum] of Object.entries(files)) assert.equal(createHash("sha256").update(readFileSync(new URL(name, folder))).digest("hex"), sum, name);
  assert.match(readFileSync(new URL("LICENSE-paddleocr", folder), "utf8"), /Apache License\s+Version 2\.0/); assert.match(readFileSync(new URL("LICENSE-onnxruntime", folder), "utf8"), /MIT License/);
  const notices = readFileSync(new URL("../../../THIRD_PARTY_NOTICES.md", import.meta.url), "utf8"); assert.match(notices, /PaddleOCR/); assert.match(notices, /ONNX Runtime Web/);
  const worker = read("text-worker.mjs"); assert.ok(worker.indexOf("has no network access") < worker.indexOf("import(")); for (const way of ["XMLHttpRequest", "WebSocket", "EventSource", "WebTransport"]) assert.ok(worker.includes(`"${way}"`));
  for (const name of ["read-text.mjs", "text-reader.mjs", "text-source.mjs", "text-worker.mjs"]) assert.doesNotMatch(read(name), /https?:|localStorage/, name);
  assert.match(read("app.js"), /closedToChild[\s\S]{0,1600}parseTextRequest/, "Photos is closed in a child's profile, and so is this");
});

// ASK-PAPER-1
test("a very long picture is looked at in pieces, and every line belongs to one of them", () => {
  assert.equal(pieces(1500, 1900).length, 1); assert.equal(pieces(4000, 3000).length, 1); assert.equal(pieces(300, 900).length, 1, "small ones are seen whole");
  for (const [w, h] of [[1080, 11000], [9000, 1000], [640, 16000]]) {
    const tall = h > w, long = Math.max(w, h), all = pieces(w, h);
    for (const { x, y, width, height } of all) { assert.ok(x >= 0 && y >= 0 && x + width <= w + 1 && y + height <= h + 1); assert.ok(Math.max(width, height) <= Math.max(1600, Math.min(w, h) * 1.45), "no piece is made much smaller"); }
    for (let at = 0; at < long; at += 7) {
      const mine = all.filter(({ from, to }) => at >= from && at < to); assert.equal(mine.length, 1, `${at} is read once`);
      const start = tall ? mine[0].y : mine[0].x, size = tall ? mine[0].height : mine[0].width;
      assert.ok(at - 40 >= start || start === 0, "whole at its start"); assert.ok(at + 40 <= start + size || start + size >= long, "whole at its end");
    }
  }
});
test("the reader is given enough points of a long screenshot, and no more than a phone can hold", () => {
  assert.equal(readScale(1080, 11000), 1); assert.equal(readScale(1500, 1900), 1); assert.equal(readScale(4000, 3000), .8);
  for (const [w, h] of [[12000, 9000], [1440, 30000], [16000, 4000]]) { const s = readScale(w, h); assert.ok(w * h * s * s <= 31e6 && Math.max(w, h) * s <= 16001, `${w} x ${h}`); }
});
