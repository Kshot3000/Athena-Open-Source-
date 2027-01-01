// BLACKOUT-SCAN-1 browser proof: words in a scanned PDF are read by the real
// models and blacked out, on a PC and on a phone. The three pages are pictures: one a
// little crooked, one upside down with a typed line under it, one typed page.
// The saved file is drawn again and looked at: black where the name was, writing beside it.
// Usage: NODE_PATH=$(npm root -g) node tests/pdf-scan-browser.mjs [folder]     ONLY=pc or phone runs one size
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/pdf-scan"), saved = [], app = await launch(folder, { native: (command, args) => { if (command !== "save_made_file") throw new Error("Not in this stand-in"); saved.push(args); return args.name; } });
/** The pages, and where "Olive Park" and the word after it lie on each, as shares of the page from its top left. */
const scanPdf = page => page.evaluate(async () => {
  const { PDFDocument, StandardFonts } = await import("./vendor/pdf-lib/pdf-lib.min.mjs"), doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica), places = [];
  for (const [at, turn] of [[0, .02], [1, Math.PI - .015]]) {
    const canvas = document.createElement("canvas"); canvas.width = 1530; canvas.height = 1980; const pen = canvas.getContext("2d"); pen.fillStyle = "#f4f2ec"; pen.fillRect(0, 0, 1530, 1980); pen.translate(765, 990); pen.rotate(turn); pen.fillStyle = "#26241f"; pen.font = '36px "Liberation Serif", Georgia, serif';
    const rows = ["Maple Court Clinic", "", "The patient ", "was seen here on Tuesday and may go back to work.", "Call (555) 123-4567 or write to the office.", "Account 4111 1111 1111 1111", "", "Dr. W. Collins"];
    rows.forEach((row, i) => { const y = -700 + i * 80; pen.fillText(row, -600, y); if (i !== 2) return; const x = -600 + pen.measureText(row).width, wide = pen.measureText("Olive Park").width; pen.fillText("Olive Park visited us", x, y); const spot = (u, v) => [(765 + u * Math.cos(turn) - v * Math.sin(turn)) / 1530, (990 + u * Math.sin(turn) + v * Math.cos(turn)) / 1980]; places[at] = { under: [spot(x + 3, y - 20), spot(x + wide / 2, y - 10), spot(x + wide - 3, y - 20)], beside: spot(x + wide + 60, y - 9) }; });
    const sheet = doc.addPage([612, 792]), picture = await doc.embedJpg(await new Promise(done => canvas.toBlob(async blob => done(new Uint8Array(await blob.arrayBuffer())), "image/jpeg", .7))); sheet.drawImage(picture, { x: 0, y: 0, width: 612, height: 792 }); if (at) sheet.drawText("Scanned with a phone", { x: 20, y: 12, size: 8, font });
  }
  const typed = doc.addPage([612, 792]); for (let line = 0; line < 12; line++) typed.drawText(`${line + 1}. This page is typed, and it speaks of Olive Park ${line ? "no more, only of rent" : "once"}.`.replace(line ? "Olive Park" : "\0", line ? "nobody" : ""), { x: 60, y: 700 - line * 22, size: 12, font });
  return { bytes: await doc.saveAsBase64(), places };
});
/** How dark the saved page is at these places, 0 black to 255 white: the middle of each, and the darkest and lightest near it. */
const looked = (page, data, number, spots) => page.evaluate(async ([data, number, spots]) => {
  const pdfjs = await import("./vendor/pdfjs/pdf.min.mjs"), file = await pdfjs.getDocument({ data: Uint8Array.from(atob(data), sign => sign.charCodeAt(0)), verbosity: 0, wasmUrl: new URL("./vendor/pdfjs/wasm/", location.href).href }).promise, sheet = await file.getPage(number), view = sheet.getViewport({ scale: 2 }), canvas = document.createElement("canvas"); canvas.width = view.width; canvas.height = view.height; await sheet.render({ canvas, viewport: view }).promise;
  const pen = canvas.getContext("2d"), text = (await sheet.getTextContent()).items.map(item => item.str).join(" ");
  return { text, spots: spots.map(([x, y]) => { const { data } = pen.getImageData(x * canvas.width - 7, y * canvas.height - 3, 14, 6), all = []; for (let at = 0; at < data.length; at += 4) all.push(data[at]); return [Math.min(...all), Math.max(...all)]; }) };
}, [data, number, spots]);
try {
  for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY === size)) {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }), at = name => `#pdf [data-pdf=${name}]`;
    const press = async name => { if (await page.isVisible(at("more")) && await page.locator(at(name)).evaluate(node => node.classList.contains("pdf-rest") && !node.checkVisibility())) await page.click(at("more")); await page.click(at(name)); };
    const has = (name, form, timeout = 90_000) => page.waitForFunction(([name, form]) => new RegExp(form).test(document.querySelector(`#pdf [data-pdf=${name}]`).textContent), [name, form], { timeout });
    const inside = async () => assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#pdf .pdf-card *")].filter(node => node.checkVisibility() && (node.getBoundingClientRect().right > innerWidth + 1 || node.getBoundingClientRect().bottom > innerHeight + 1)).map(node => node.dataset.pdf || node.tagName)), [], `${size}: nothing past the edge`);
    const { bytes, places } = await scanPdf(page); if (await page.isVisible("#mobile-menu")) await page.click("#mobile-menu"); await page.click('.oly-tab[data-group="chat"]');
    await page.setInputFiles("#attach-file", { name: `Scan ${size}.pdf`, mimeType: "application/pdf", buffer: Buffer.from(bytes, "base64") }); await page.waitForFunction(() => !document.querySelector("#composer [aria-busy=true]"), null, { timeout: 90_000 }); await page.waitForTimeout(1000);

    const began = Date.now(); await say("Can you black out Olive Park in this PDF?"); await page.waitForSelector(at("hiding")); await has("found", "^Reading scanned page 1 of 2"); assert.ok(await page.isDisabled(at("hide")), "nothing to press before all is read"); await shot(`${size}-reading`);
    await has("found", "^Found in 3 places on 3 pages\\."); console.log(`${size}: two scanned pages read in ${Date.now() - began} ms`); await has("rough", "^Words in a scan can be misread or missed"); assert.equal(await page.textContent(at("blind")), ""); await inside(); await shot(`${size}-found`);
    // What was read is kept: the next thing to look for is there at once. Letters the reader doesn't know are not promised.
    await page.fill(at("gone"), ""); await page.click("#pdf [data-kind-of=phone]"); await has("found", "^Found in 2 places on 2 pages", 3000); await page.click("#pdf [data-kind-of=number]"); await has("found", "^Found in 2 places on 2 pages", 3000); await page.click("#pdf [data-kind-of=number]"); await page.fill(at("gone"), "Ольга"); await has("blind", "^I can't search 2 of the 3 pages", 3000);
    await page.fill(at("gone"), "olive park"); await has("found", "^Found in 3 places", 3000); await press("hide"); await has("said", "^3 places are black now"); await page.waitForTimeout(1200); await shot(`${size}-black`);
    await press("blackout"); await page.fill(at("gone"), "Olive Park"); await has("found", "^That is covered already"); await page.keyboard.press("Escape");
    await press("save"); await has("said", "^Saved\\. What is under the black boxes is not in the new file"); const made = saved.at(-1); writeFileSync(join(folder, `${size}.pdf`), Buffer.from(made.data, "base64"));
    for (const number of [1, 2]) { const { text, spots } = await looked(page, made.data, number, [...places[number - 1].under, places[number - 1].beside]); assert.equal(text, ""); for (const [, lightest] of spots.slice(0, 3)) assert.ok(lightest < 40, `${size} page ${number}: black over the name, ${JSON.stringify(spots)}`); assert.ok(spots[3][1] > 200 && spots[3][0] < 160, `${size} page ${number}: the word beside it can be read, ${JSON.stringify(spots)}`); }
    // Closed while it reads: it stops, and it starts again the next time.
    await press("over"); await page.waitForTimeout(200); if (await page.getAttribute("#pdf", "data-state") !== "none") await press("over"); await page.setInputFiles(at("files"), { name: "again.pdf", mimeType: "application/pdf", buffer: Buffer.from(bytes, "base64") }); await page.waitForSelector("#pdf[data-state=all]"); await press("blackout"); await has("rough", "^Scanned pages are pictures"); await shot(`${size}-empty`); await page.fill(at("gone"), "Collins"); await has("found", "^Reading scanned page 1"); await page.keyboard.press("Escape"); await press("blackout"); await page.fill(at("gone"), "Collins"); await has("found", "^Found in 2 places on 2 pages"); await page.keyboard.press("Escape");
    assert.deepEqual(errors, []); await context.close();
  }
  console.log(`Blacked out scans: files and pictures in ${folder}`);
} finally { await app.close(); }
