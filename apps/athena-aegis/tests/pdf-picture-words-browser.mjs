// BLACKOUT-PICTURES-1 browser proof: words in a picture on a typed page are read by
// the real models and blacked out, on a PC and on a phone. Page 1 is a typed letter
// with a photographed note in it and a firm's head; page 2 lies on its side and has the
// same head; page 3 is typed alone. The saved file is drawn again and looked at.
// Usage: NODE_PATH=$(npm root -g) node tests/pdf-picture-words-browser.mjs [folder]     ONLY=pc or phone runs one size
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/pdf-picture-words"), saved = [], app = await launch(folder, { native: (command, args) => { if (command !== "save_made_file") throw new Error("Not in this stand-in"); saved.push(args); return args.name; } });
const typedPdf = page => page.evaluate(async () => {
  const { PDFDocument, StandardFonts, degrees } = await import("./vendor/pdf-lib/pdf-lib.min.mjs"), doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica);
  const draw = async (width, height, paint) => { const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height; const pen = canvas.getContext("2d"); paint(pen); return doc.embedPng(await new Promise(done => canvas.toBlob(async blob => done(new Uint8Array(await blob.arrayBuffer())), "image/png"))); };
  const head = await draw(600, 150, pen => { pen.fillStyle = "#1d3b5c"; pen.fillRect(0, 0, 600, 150); pen.fillStyle = "#fff"; pen.font = 'bold 40px "Liberation Sans", Arial, sans-serif'; pen.fillText("Maple Court Clinic", 30, 65); pen.font = '30px "Liberation Sans", Arial, sans-serif'; pen.fillText("Call (555) 765-4321", 30, 115); });
  const note = await draw(1000, 400, pen => { pen.fillStyle = "#efe9d8"; pen.fillRect(0, 0, 1000, 400); pen.fillStyle = "#2b2721"; pen.font = '38px "Liberation Serif", Georgia, serif'; ["The patient Olive Park visited us", "on Tuesday. Write to olive@example.com", "or call (555) 123-4567."].forEach((row, at) => pen.fillText(row, 60, 110 + at * 90)); });
  const lines = (sheet, from, name) => { for (let at = 0; at < 12; at++) sheet.drawText(`${at + 1}. This line is typed, and it speaks of ${at ? "nobody at all" : name}, only of rent and water.`, { x: 60, y: from - at * 20, size: 11, font }); };
  const first = doc.addPage([612, 792]); first.drawImage(head, { x: 60, y: 720, width: 200, height: 50 }); lines(first, 680, "Olive Park"); first.drawImage(note, { x: 80, y: 220, width: 400, height: 160 });
  const second = doc.addPage([612, 792]); second.drawImage(head, { x: 60, y: 720, width: 200, height: 50 }); lines(second, 680, "nobody"); second.setRotation(degrees(90));
  lines(doc.addPage([612, 792]), 680, "nobody"); return doc.saveAsBase64();
});
/** The lightest and darkest near these places of a page, given in points from its lower left. */
const looked = (page, data, spots) => page.evaluate(async ([data, spots]) => {
  const pdfjs = await import("./vendor/pdfjs/pdf.min.mjs"), file = await pdfjs.getDocument({ data: Uint8Array.from(atob(data), sign => sign.charCodeAt(0)), verbosity: 0, wasmUrl: new URL("./vendor/pdfjs/wasm/", location.href).href }).promise, sheet = await file.getPage(1), view = sheet.getViewport({ scale: 2 }), canvas = document.createElement("canvas"); canvas.width = view.width; canvas.height = view.height; await sheet.render({ canvas, viewport: view }).promise;
  const pen = canvas.getContext("2d"), texts = []; for (let at = 1; at <= file.numPages; at++) texts.push((await (await file.getPage(at)).getTextContent()).items.map(item => item.str).join(" "));
  return { texts, spots: spots.map(([x, y]) => { const { data } = pen.getImageData(x * 2 - 8, canvas.height - y * 2 - 4, 16, 8), all = []; for (let at = 0; at < data.length; at += 4) all.push(data[at]); return [Math.min(...all), Math.max(...all)]; }) };
}, [data, spots]);
try {
  for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY === size)) {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }), at = name => `#pdf [data-pdf=${name}]`;
    const press = async name => { if (await page.isVisible(at("more")) && await page.locator(at(name)).evaluate(node => node.classList.contains("pdf-rest") && !node.checkVisibility())) await page.click(at("more")); await page.click(at(name)); };
    const has = (name, form, timeout = 60_000) => page.waitForFunction(([name, form]) => new RegExp(form).test(document.querySelector(`#pdf [data-pdf=${name}]`).textContent), [name, form], { timeout });
    const bytes = await typedPdf(page); if (await page.isVisible("#mobile-menu")) await page.click("#mobile-menu"); await page.click('.oly-tab[data-group="chat"]');
    await page.setInputFiles("#attach-file", { name: `Letter ${size}.pdf`, mimeType: "application/pdf", buffer: Buffer.from(bytes, "base64") }); await page.waitForFunction(() => !document.querySelector("#composer [aria-busy=true]"), null, { timeout: 90_000 }); await page.waitForTimeout(1000);
    const began = Date.now(); await say("Can you black out Olive Park in this PDF?"); await page.waitForSelector(at("hiding")); await has("found", "^Reading the pictures: 1 of 2 pages"); assert.ok(await page.isDisabled(at("hide")), "nothing to press before the pictures are read"); await shot(`${size}-reading`);
    await has("found", "^Found in 2 places on one page\\."); console.log(`${size}: the pictures on two pages read in ${Date.now() - began} ms`); await has("rough", "^Words in a picture can be misread or missed"); assert.equal(await page.textContent(at("unread")), ""); await shot(`${size}-found`);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#pdf .pdf-card *")].filter(node => node.checkVisibility() && (node.getBoundingClientRect().right > innerWidth + 1 || node.getBoundingClientRect().bottom > innerHeight + 1)).map(node => node.dataset.pdf || node.tagName)), [], `${size}: nothing past the edge`);
    // What was read is kept, and the head of the firm counts on both pages, also on the turned one.
    await page.fill(at("gone"), ""); await page.click("#pdf [data-kind-of=phone]"); await has("found", "^Found in 3 places on 2 pages", 3000); await page.click("#pdf [data-kind-of=phone]"); await page.click("#pdf [data-kind-of=email]"); await has("found", "^Found in one place", 3000); await page.click("#pdf [data-kind-of=email]");
    // Letters the reader doesn't know: said, not passed over.
    await page.fill(at("gone"), "Ольга"); await has("unread", "^I can't read the pictures on these pages: 1, 2\\.", 3000); await shot(`${size}-unread`);
    await page.fill(at("gone"), "olive park"); await has("found", "^Found in 2 places", 3000); assert.equal(await page.textContent(at("unread")), ""); await press("hide"); await has("said", "^2 places are black now"); await page.waitForTimeout(1000); await shot(`${size}-black`);
    await press("blackout"); await page.fill(at("gone"), "Olive Park"); await has("found", "^That is covered already"); await page.keyboard.press("Escape");
    await press("save"); await has("said", "^Saved\\. What is under the black boxes is not in the new file"); const made = saved.at(-1); writeFileSync(join(folder, `${size}.pdf`), Buffer.from(made.data, "base64"));
    // In the note: "Olive Park" is black from end to end, "visited" beside it can be read.
    const wide = await page.evaluate(() => { const pen = document.createElement("canvas").getContext("2d"); pen.font = '38px "Liberation Serif", Georgia, serif'; return ["The patient ", "The patient Olive Park", "The patient Olive Park visi"].map(row => pen.measureText(row).width); }), place = x => [80 + (60 + x) * .4, 380 - 98 * .4];
    const { texts, spots } = await looked(page, made.data, [place(wide[0] + 14), place((wide[0] + wide[1]) / 2), place(wide[1] - 14), place(wide[2])]); assert.equal(texts[0], ""); assert.match(texts[1], /This line is typed/);
    for (const [, lightest] of spots.slice(0, 3)) assert.ok(lightest < 40, `${size}: black over the name, ${JSON.stringify(spots)}`); assert.ok(spots[3][1] > 200 && spots[3][0] < 160, `${size}: the word beside it can be read, ${JSON.stringify(spots)}`);
    assert.deepEqual(errors, []); await context.close();
  }
  console.log(`Blacked out words in pictures: files and pictures in ${folder}`);
} finally { await app.close(); }
