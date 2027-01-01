// PDF-BLACKOUT-1 browser proof: words are blacked out by asking and by drawing,
// on a PC and on a phone, and the saved file is opened again: what was under the
// boxes is not in it, and the boxes lie where the words were.
// Usage: NODE_PATH=$(npm root -g) node tests/pdf-hide-browser.mjs [folder]
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { openForWriting } from "../ui/pdf-pages.mjs";
import { PDFDocument, PDFRawStream, StandardFonts, decodePDFRawStream, degrees } from "../ui/vendor/pdf-lib/pdf-lib.min.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

/** A letter of three pages: a name, an email address and a phone number, and a last page that lies on its side. */
async function letterPdf() {
  const made = await PDFDocument.create(), font = await made.embedFont(StandardFonts.TimesRoman), bold = await made.embedFont(StandardFonts.TimesRomanBold); made.setTitle("Olive Park");
  for (let at = 1; at <= 3; at++) {
    const side = at === 3, sheet = made.addPage([612, 792]), put = (text, x, y, size = 13, face = font) => sheet.drawText(text, side ? { x: 612 - y + 180, y: x, size, font: face, rotate: degrees(90) } : { x, y, size, font: face }); if (side) sheet.setRotation(degrees(90));
    put(`Rental letter ${at}`, 72, 700, 24, bold); if (at !== 2) put("This letter is for Olive Park, who rents the house by the lake.", 72, 650);
    for (let line = 0; line < 6; line++) put(`${line + 1}. The home is looked after and the rent is paid on the first day.`, 72, 610 - line * 20); if (at === 2) put("Write to olive@example.com or call 555-123-4567.", 72, 480);
  }
  return made.save();
}
const folder = resolve(process.argv[2] ?? "/tmp/pdf-hide"), saved = [], app = await launch(folder, { native: (command, args) => { if (command !== "save_made_file") throw new Error("Not in this stand-in"); saved.push(args); return args.name; } });
async function textOf(made) { const file = await openForWriting(new Uint8Array(Buffer.from(made.data, "base64"))), all = []; for (const [, object] of file.context.enumerateIndirectObjects()) if (object instanceof PDFRawStream) { try { all.push(Buffer.from(decodePDFRawStream(object).decode()).toString("latin1")); } catch { /* a picture */ } } const text = all.join("\n"); return { pages: file.getPageCount(), title: file.getTitle(), text: text + [...text.matchAll(/<([\dA-F]{4,})>/gi)].map(([, hex]) => Buffer.from(hex, "hex").toString("latin1")).join("\n") }; }
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].map(async ([size, options]) => {
    const { page, errors, shot, say, lastReply, context } = await app.open({ ...options, reducedMotion: "reduce" });
    /** Saves, and gives the file of this size: both save at once. */
    const save = async () => { await page.evaluate(() => { document.querySelector("#pdf [data-pdf=said]").textContent = ""; }); const before = saved.length; await press("save"); await has("said", "^Saved\\. What is under the black boxes is not in the new file"); return saved.slice(before).find(each => each.name.startsWith(`Letter ${size}`)); };
    const at = name => `#pdf [data-pdf=${name}]`, press = async name => { if (await page.isVisible(at("more")) && await page.locator(at(name)).evaluate(node => node.classList.contains("pdf-rest") && !node.checkVisibility())) await page.click(at("more")); await page.click(at(name)); }, has = (name, form) => page.waitForFunction(([name, form]) => new RegExp(form).test(document.querySelector(`#pdf [data-pdf=${name}]`).textContent), [name, form]);
    const inside = async () => assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#pdf .pdf-card *,#pdf .pdf-tools *,#pdf .pdf-foot *")].filter(node => node.checkVisibility() && (node.getBoundingClientRect().right > innerWidth + 1 || node.scrollWidth > node.clientWidth + 1 && node.tagName === "BUTTON")).map(node => node.dataset.pdf || node.tagName)), [], `${size}: nothing past the edge`);
    const painted = () => page.waitForTimeout(900), covers = () => page.locator("#pdf .pdf-mark[data-kind=cover]").count();
    if (await page.isVisible("#mobile-menu")) await page.click("#mobile-menu"); await page.click('.oly-tab[data-group="chat"]');
    await page.setInputFiles("#attach-file", { name: `Letter ${size}.pdf`, mimeType: "application/pdf", buffer: Buffer.from(await letterPdf()) }); await page.waitForFunction(() => !document.querySelector("#composer [aria-busy=true]")); await page.waitForTimeout(1500);

    // By asking: the words are in the field, and how often they stand there is told before anything happens.
    await say("Can you black out Olive Park in this PDF?"); await page.waitForSelector(at("hiding")); assert.equal(await page.inputValue(at("gone")), "Olive Park"); await has("found", "^Found in 2 places on 2 pages\\."); await inside(); await shot(`${size}-asked`); assert.match(await lastReply(), /not in the file you save/);
    await press("hide"); await has("said", "^2 places are black now"); await painted(); await shot(`${size}-pages`);
    await press("blackout"); await page.fill(at("gone"), "olive park"); await has("found", "^That is covered already"); assert.ok(await page.isDisabled(at("hide"))); await page.fill(at("gone"), "Springfield"); await has("found", "^I did not find that"); await page.click("#pdf [data-kind-of=email]"); await has("found", "^Found in one place"); assert.equal(await page.inputValue(at("gone")), ""); await page.click("#pdf [data-kind-of=phone]"); await has("found", "^Found in one place"); assert.equal(await page.locator("#pdf .pdf-quick [aria-pressed=true]").count(), 1); await shot(`${size}-kinds`);
    await page.keyboard.press("Escape"); assert.equal(await page.isVisible(at("hiding")), false); assert.ok(await page.isVisible("#pdf[open]"));

    // By hand, on the second page.
    await page.click("#pdf .pdf-list li:nth-child(2) button"); await press("blackout"); await press("byhand"); await page.waitForSelector("#pdf[data-state=one][data-covering]"); await painted(); assert.equal(await page.textContent(at("where")), "2 of 3"); const sheet = await page.locator(at("sheet")).boundingBox(), spot = (x, y) => [sheet.x + sheet.width * x / 612, sheet.y + sheet.height * (792 - y) / 792];
    await page.mouse.move(...spot(66, 498)); await page.mouse.down(); await page.mouse.move(...spot(200, 490), { steps: 4 }); await page.mouse.move(...spot(350, 474), { steps: 4 }); await page.mouse.up(); assert.equal(await covers(), 1); await inside(); await shot(`${size}-drawn`);
    // The dot makes it wider alone; a tap beside it draws nothing; a drag moves it.
    const before = await page.locator("#pdf .pdf-mark[data-on]").boundingBox(), dot = await page.locator("#pdf .pdf-mark[data-on] i").boundingBox(); await page.mouse.move(dot.x + 16, dot.y + 16); await page.mouse.down(); await page.mouse.move(dot.x + 16 + 20, dot.y + 16, { steps: 4 }); await page.mouse.up(); const after = await page.locator("#pdf .pdf-mark[data-on]").boundingBox(); assert.ok(after.width > before.width + 10 && Math.abs(after.x - before.x) < 1.5 && Math.abs(after.y - before.y) < 1.5, JSON.stringify([before, after]));
    await page.mouse.click(...spot(300, 200)); assert.equal(await covers(), 1); await page.keyboard.press("Escape"); assert.equal(await page.getAttribute("#pdf", "data-state"), "all"); assert.equal(await page.getAttribute("#pdf", "data-covering"), null);

    const made = await save(), file = await textOf(made); assert.equal(made.name, `Letter ${size} (blacked out).pdf`); writeFileSync(join(folder, `${size}.pdf`), Buffer.from(made.data, "base64")); assert.equal(file.pages, 3); assert.notEqual(file.title, "Olive Park"); assert.doesNotMatch(file.text, /Olive|olive@|555-123/);
    // One page goes on its own as text: the first and the third stay pictures, the second has its words again after Undo.
    while (await page.isVisible(at("undo")) && await page.locator(at("undo")).isEnabled()) { await press("undo"); if ((await page.locator(at("undo")).isVisible()) === false) break; }
    await press("close"); await say("redact the phone numbers in this pdf"); await has("found", "^Found in one place"); await press("hide"); await has("said", "^One place is black now"); const one = await textOf(await save()); assert.match(one.text, /for Olive Park/); assert.doesNotMatch(one.text, /555-123|olive@/);
    // Said of the PDF that lies on the page; a page that is named opens to be drawn on.
    await press("close"); await say("now black out part of page 3"); await page.waitForSelector("#pdf[data-state=one][data-covering]"); await painted(); assert.equal(await page.textContent(at("where")), "3 of 3"); await page.focus(at("cover")); await page.keyboard.press("Enter"); assert.equal(await page.getAttribute(at("cover"), "aria-pressed"), "false"); await page.keyboard.press("Enter"); await page.waitForSelector("#pdf .pdf-mark[data-kind=cover][data-on]"); await page.keyboard.press("ArrowUp"); await shot(`${size}-keys`); await page.keyboard.press("Delete"); assert.equal(await covers(), 0);
    await press("close");
    // A picture without words: nothing is found, and it is said that a scan can be misread. Real scans: pdf-scan-browser.mjs.
    await page.setInputFiles("#attach-file", []); await page.evaluate(() => document.querySelector("#nav-pdf").click()); await page.waitForSelector("#pdf[open]"); if (await page.getAttribute("#pdf", "data-state") === "one") await press("done"); await press("over"); if (await page.getAttribute("#pdf", "data-state") !== "none") { if (!await page.isVisible(at("over"))) await press("more"); await press("over"); } /* NO-SLIP-1 */ await page.setInputFiles(at("files"), { name: "scan.webp", mimeType: "image/webp", buffer: readFileSync(new URL("../ui/assets/abilities/places.webp", import.meta.url)) }); await page.waitForSelector("#pdf[data-state=all]"); await press("blackout"); await has("rough", "^Scanned pages are pictures"); await page.fill(at("gone"), "Olive Park"); await page.waitForFunction(() => /^I did not find that/.test(document.querySelector("#pdf [data-pdf=found]").textContent), null, { timeout: 60_000 }); await has("rough", "^Words in a scan"); assert.ok(await page.isDisabled(at("hide"))); await inside(); await shot(`${size}-scan`);
    assert.deepEqual(errors, []); await context.close();
  }));
  console.log(`Blacked out words: both sizes pass, files and pictures in ${folder}`);
} finally { await app.close(); }
