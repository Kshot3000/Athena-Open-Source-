// PDF-FORM-1: the boxes of a PDF form filled in, read back with PDF.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { boxesOf, answerPages, drawnAs } from "../ui/pdf-form.mjs";
import { buildPdf, newPage, withoutPages } from "../ui/pdf-pages.mjs";
import { slipPdf } from "./pdf-files.mjs";
import * as pdfjs from "../ui/vendor/pdfjs/pdf.min.mjs";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("../ui/vendor/pdfjs/pdf.worker.min.mjs", import.meta.url).href;
const slip = await slipPdf(), sources = new Map([["slip", { bytes: slip }]]), both = [newPage("slip", 0), newPage("slip", 1)];
async function look(bytes, read) { const loading = pdfjs.getDocument({ data: bytes.slice(), verbosity: 0, useWasm: false }), file = await loading.promise, pages = []; for (let at = 1; at <= file.numPages; at++) pages.push(await read(await file.getPage(at), file)); await loading.destroy(); return pages; }
const words = async page => ({ text: (await page.getTextContent()).items.map(item => item.str).join(" "), notes: (await page.getAnnotations()).length });
const filled = (answers, pages = both) => Object.entries(answers).reduce((list, [name, value]) => answerPages(list, "slip", name, value), pages);
const inkOf = async page => (await page.getOperatorList()).fnArray.length;

test("every box of a form is known, with what stands in it", async () => {
  const [boxes, last] = await look(slip, async page => boxesOf(await page.getAnnotations()));
  assert.deepEqual(boxes.map(({ kind, name, value }) => [kind, name, value]), [["text", "slip.child", ""], ["text", "slip.notes", "None"], ["tick", "slip.swim", ""], ["one", "slip.lunch", ""], ["one", "slip.lunch", ""], ["pick", "slip.shirt", "Medium"], ["sign", "slip.sign", undefined]]);
  assert.equal(boxes[0].label, "child"); assert.ok(boxes[1].long && !boxes[0].long); assert.deepEqual(boxes[5].options.map(each => each.words), ["Small", "Medium", "Large"]); assert.deepEqual(last.map(each => each.name), ["slip.child"]);
  const answers = { "slip.child": "Lina", "slip.swim": boxes[2].on, "slip.lunch": boxes[4].on };
  assert.deepEqual(drawnAs(boxes, answers).map(([, each]) => each.value), ["Lina", true, false, true]);
  assert.deepEqual(boxesOf([{ subtype: "Widget", fieldType: "Tx", fieldName: "a", rect: [0, 0, 50, 20], readOnly: true }, { subtype: "Link", rect: [0, 0, 9, 9] }, { subtype: "Widget", fieldType: "Btn", pushButton: true, fieldName: "b", rect: [0, 0, 50, 20] }]), []);
});

test("what is filled in stands on the pages of the new file, and nobody can change it there", async () => {
  const [boxes] = await look(slip, async page => boxesOf(await page.getAnnotations())), pages = filled({ "slip.child": "Lina Müller-Park", "slip.notes": "Peanuts.\nCall me first.", "slip.swim": boxes[2].on, "slip.lunch": boxes[4].on, "slip.shirt": "Large" });
  const [first, last] = await look(await buildPdf(pages, sources), words), bare = await look(await buildPdf(both, sources), inkOf), inked = await look(await buildPdf(filled({ "slip.swim": boxes[2].on }), sources), inkOf);
  assert.match(first.text, /Lina Müller-Park/); assert.match(first.text, /Peanuts\..*Call me first\./); assert.match(first.text, /Large/); assert.doesNotMatch(first.text, /Medium|None/); assert.match(last.text, /Lina Müller-Park/, "the same field on another page"); assert.equal(first.notes + last.notes, 0);
  assert.ok(inked[0] > bare[0], "the tick is drawn");
  for (const at of [3, 4]) assert.ok((await look(await buildPdf(filled({ "slip.lunch": boxes[at].on }), sources), inkOf))[0] > bare[0], "the one that was chosen is drawn, also when the form only numbers them");
});

test("a box can be emptied again, and a form nobody wrote in keeps its words", async () => {
  const [first] = await look(await buildPdf(filled({ "slip.notes": "" }), sources), words); assert.doesNotMatch(first.text, /None/); assert.match(first.text, /Medium/);
  const [same] = await look(await buildPdf(both, sources), words); assert.match(same.text, /None/); assert.equal(same.notes, 0);
});

test("letters the form cannot write: only the pages they stand on become pictures", async () => {
  const seen = [], flat = async page => { seen.push(page.index); return { jpeg: Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=", "base64"), width: 612, height: 792 }; };
  const [, last] = await look(await buildPdf(filled({ "slip.notes": "Ελένη" }), sources, null, { flat }), words); assert.deepEqual(seen, [0]); assert.match(last.text, /Keep this page/);
});

test("a page that is taken out takes its part of the form along", async () => {
  const pages = withoutPages(filled({ "slip.child": "Lina" }), new Set([both[0].id])), made = await look(await buildPdf(pages, sources), words); assert.equal(made.length, 1); assert.match(made[0].text, /Keep this page.*Lina|Lina.*Keep this page/);
});
