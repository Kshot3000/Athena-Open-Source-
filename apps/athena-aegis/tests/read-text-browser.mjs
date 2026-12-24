// READ-TEXT-1 browser proof: the text of a photo and of a scanned PDF, with the real models.
// Usage: NODE_PATH=$(npm root -g) node tests/read-text-browser.mjs [folder]     ONLY=pc or phone runs one size
// PHOTO=<file> reads a photo of your own and prints its text. Without it a
// letter and a receipt are drawn here. The native layer is a stand-in: this
// proves the page and the models in this browser, not Windows or a real phone.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const LETTER = ["Maple Court Residents", "", "Dear Mr. Okafor,", "the water will be turned off on Tuesday,", "14 March 2028, from 9:00 to 12:30.", "Please fill a jug before then.", "", "Office: 555-0142, room 12"];
const RECEIPT = [["CORNER BAKERY"], ["Rye bread", "$4.75"], ["2 Croissants", "$6.20"], ["Total", "$10.95"]];
const asked = [], app = await launch(process.argv[2] ?? "/tmp/read-text", { answer: content => { asked.push(content); return "It is off on Tuesday, 14 March, from 9:00 to 12:30."; } });
/** A paper on a table, a little askew, as a phone would take it. Everything on it is made up. */
const paper = (page, rows, turn = 0) => page.evaluate(([rows, turn]) => {
  const canvas = document.createElement("canvas"); canvas.width = 1500; canvas.height = 1900; const pen = canvas.getContext("2d");
  const table = pen.createLinearGradient(0, 0, 1500, 1900); table.addColorStop(0, "#5b4230"); table.addColorStop(1, "#2f2118"); pen.fillStyle = table; pen.fillRect(0, 0, 1500, 1900);
  pen.translate(750, 950); pen.rotate(turn); pen.shadowColor = "#000"; pen.shadowBlur = 60; pen.fillStyle = "#f6f1e4"; pen.fillRect(-600, -780, 1200, 1560); pen.shadowBlur = 0;
  const shade = pen.createLinearGradient(-600, -780, 600, 780); shade.addColorStop(0, "#0000"); shade.addColorStop(1, "#0003"); pen.fillStyle = shade; pen.fillRect(-600, -780, 1200, 1560); pen.fillStyle = "#23211d";
  rows.forEach((row, i) => { const [left, right] = [row].flat(); pen.font = `${i ? 44 : 62}px "Liberation Serif", Georgia, serif`; pen.fillText(left, -500, -600 + i * 110); if (right) { pen.textAlign = "right"; pen.fillText(right, 500, -600 + i * 110); pen.textAlign = "left"; } });
  return canvas.toDataURL("image/jpeg", .82).split(",")[1];
}, [rows, turn]);
/** A PDF whose pages are nothing but pictures. */
const scanPdf = async (page, jpegs) => Buffer.from(await page.evaluate(async jpegs => {
  const { PDFDocument } = await import("./vendor/pdf-lib/pdf-lib.min.mjs"), doc = await PDFDocument.create();
  for (const jpeg of jpegs) { const picture = await doc.embedJpg(jpeg), sheet = doc.addPage([595, 754]); sheet.drawImage(picture, { x: 0, y: 0, width: 595, height: 754 }); }
  return doc.saveAsBase64();
}, jpegs), "base64");
const line = (page, start) => page.waitForFunction(start => document.getElementById("photo-text-line").textContent.startsWith(start), start, { timeout: 90_000 });
const jpeg = (name, data) => ({ name, mimeType: "image/jpeg", buffer: Buffer.from(data, "base64") });
try {
  for (const [size, options] of [["pc", { viewport: { width: 1396, height: 889 } }], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY === size)) {
    asked.length = 0;
    const { page, errors, shot, context, say, lastReply } = await app.open({ ...options, reducedMotion: "reduce" }, { status: { vision: size === "pc" }, permissions: ["clipboard-read", "clipboard-write"] });
    const letter = await paper(page, LETTER, -.06), receipt = await paper(page, RECEIPT, .04);
    // Asked for in words: Photos opens, and the reading starts as soon as a photo is chosen.
    await say("Can you copy the text from this photo?"); await page.waitForSelector("#photo-dialog[open]");
    assert.match(await lastReply(), /ready to copy/); assert.match(await page.textContent("#photo-note"), /^Choose a photo of a letter/); await shot(`${size}-asked`);
    let began = Date.now();
    await page.setInputFiles("#photo-files", process.env.PHOTO ? process.env.PHOTO : jpeg("Letter.jpg", letter)); await line(page, process.env.PHOTO ? "" : "Check names"); await page.waitForSelector("#photo-text:visible", { timeout: 90_000 });
    console.log(`${size}: ${process.env.PHOTO ? basename(process.env.PHOTO) : "letter"} read in ${Date.now() - began} ms`);
    const words = await page.inputValue("#photo-text"); await shot(`${size}-letter`); assert.deepEqual(await tooWide(page, "#photo-dialog, #photo-dialog *"), []);
    if (process.env.PHOTO) { console.log(words); await context.close(); continue; }
    assert.equal(words, LETTER.join("\n"), "every word, with the gaps between the parts");
    // A line pressed on the photo is marked in the text.
    const box = await page.locator("#photo-preview").boundingBox(), at = [.42, .345];
    await page.mouse.click(box.x + box.width * at[0], box.y + box.height * at[1]); await shot(`${size}-line`);
    assert.equal(await page.evaluate(() => { const text = document.getElementById("photo-text"); return text.value.slice(text.selectionStart, text.selectionEnd); }), "the water will be turned off on Tuesday,");
    await page.click("#photo-text-copy"); await page.waitForFunction(() => document.getElementById("photo-text-copy").textContent === "Copied"); assert.equal((await page.evaluate(() => navigator.clipboard.readText())).replaceAll("\r", ""), words);
    // Escape goes back to the photo and not out of Photos. Turned on its side, the photo reads the same.
    await page.keyboard.press("Escape"); assert.equal(await page.isVisible("#photo-dialog"), true); assert.equal(await page.isVisible("#photo-read"), false); assert.equal(await page.isVisible("#photo-actions"), true);
    await page.click("#photo-rotate"); await page.click("#photo-text-take"); await line(page, "Check names"); assert.equal(await page.inputValue("#photo-text"), words, "on its side");
    await page.click("#photo-text-back");
    // Names and prices of a receipt stand in one line.
    await page.setInputFiles("#photo-files", jpeg("Receipt.jpg", receipt)); await page.waitForFunction(() => document.getElementById("photo-name").textContent === "Receipt.jpg" && !document.querySelector("canvas[data-old]")); await page.click("#photo-text-take"); await line(page, "Check names");
    assert.equal(await page.inputValue("#photo-text"), "CORNER BAKERY\nRye bread    $4.75\n2 Croissants    $6.20\nTotal    $10.95"); await shot(`${size}-receipt`);
    // A photo without writing says so.
    await page.click("#photo-text-back"); await page.setInputFiles("#photo-files", jpeg("Table.jpg", await paper(page, []))); await page.waitForFunction(() => document.getElementById("photo-name").textContent === "Table.jpg" && !document.querySelector("canvas[data-old]")); await page.click("#photo-text-take"); await line(page, "She finds no writing"); assert.equal(await page.isVisible("#photo-text"), false);
    // The text goes to the chat as something to ask about, also where her brain cannot see.
    await page.click("#photo-text-back"); await page.setInputFiles("#photo-files", jpeg("Letter.jpg", letter)); await page.waitForFunction(() => document.getElementById("photo-name").textContent === "Letter.jpg" && !document.querySelector("canvas[data-old]")); await page.click("#photo-text-take"); await line(page, "Check names"); await page.click("#photo-text-ask");
    await page.waitForSelector("#photo-dialog", { state: "hidden" }); await page.waitForFunction(() => /Letter\.jpg/.test(document.getElementById("attached-document").textContent)); await shot(`${size}-attached`);
    await say("When is the water off?"); assert.match(JSON.stringify(asked.at(-1)), /turned off on Tuesday/);
    // A scanned PDF: each page is read, and she says it came from pictures.
    began = Date.now(); await page.setInputFiles("#attach-file", { name: "Scan.pdf", mimeType: "application/pdf", buffer: await scanPdf(page, [letter, receipt]) });
    await page.waitForFunction(() => /scanned page \d of 2: Scan\.pdf/.test(document.getElementById("attached-document").textContent)); await shot(`${size}-scan-reading`);
    await page.waitForFunction(() => /PDF, 2 pages/.test(document.getElementById("attached-document").textContent), null, { timeout: 90_000 }); console.log(`${size}: two scanned pages in ${Date.now() - began} ms`);
    await say("What did the bread cost?"); assert.match(JSON.stringify(asked.at(-1)), /Rye bread\s+\$4\.75/); assert.match(JSON.stringify(asked.at(-1)), /read from pictures/);
    assert.match(await page.locator(".doc-sources").last().textContent(), /Read from scanned pictures: pages 1, 2/); await shot(`${size}-scan-answer`);
    // "Stop reading" keeps what is there.
    await page.setInputFiles("#attach-file", { name: "Long.pdf", mimeType: "application/pdf", buffer: await scanPdf(page, [letter, receipt, letter, receipt, letter]) });
    await page.waitForFunction(() => /scanned page 2 of 5: Long\.pdf/.test(document.getElementById("attached-document").textContent), null, { timeout: 90_000 }); await page.click("#attached-document button:has-text('Stop reading')");
    await page.waitForFunction(() => /PDF, 5 pages, [34] pages without text/.test(document.getElementById("attached-document").textContent));
    assert.deepEqual(errors, []); await context.close(); console.log(`${size}: ok`);
  }
} finally { await app.close(); }
