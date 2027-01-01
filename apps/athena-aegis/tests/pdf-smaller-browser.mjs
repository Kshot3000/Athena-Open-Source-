// PDF-SMALLER-1 browser proof: a scan of several pages is attached in the chat,
// made smaller by asking, and saved, on a PC and on a phone. The saved files are
// read back here, and their colours compared with the scan.
// Usage: NODE_PATH=$(npm root -g) node tests/pdf-smaller-browser.mjs [folder]
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { leasePdf } from "./pdf-files.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { PDFDocument, StandardFonts } from "../ui/vendor/pdf-lib/pdf-lib.min.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/pdf-smaller"), saved = [];
const app = await launch(folder, { native: (command, args) => { if (command !== "save_made_file") throw new Error("Not in this stand-in"); saved.push(args); return args.name; } });
/** A page as a scanner gives it: grainy paper, small print and a photo, at 300 dots to the inch. */
const scanned = page => page.evaluate(async () => {
  const canvas = document.createElement("canvas"); canvas.width = 2480; canvas.height = 3508; const pen = canvas.getContext("2d"); pen.fillStyle = "#f4f0e6"; pen.fillRect(0, 0, 2480, 3508);
  const sky = pen.createLinearGradient(0, 300, 0, 1300); sky.addColorStop(0, "#2457b8"); sky.addColorStop(1, "#f0a050"); pen.fillStyle = sky; pen.fillRect(240, 300, 2000, 1000);
  pen.fillStyle = "#222"; for (let line = 0; line < 34; line++) { pen.font = `${line < 17 ? 46 : 32}px serif`; pen.fillText(`${line + 1}. The tenant looks after the home and pays the rent on the first day of the month, without being asked.`, 240, 1440 + line * 58); }
  const data = pen.getImageData(0, 0, 2480, 3508); let seed = 7; for (let at = 0; at < data.data.length; at += 4) { seed = seed * 16807 % 2147483647; const add = seed % 17 - 8; for (let c = 0; c < 3; c++) data.data[at + c] += add; } pen.putImageData(data, 0, 0);
  const bytes = new Uint8Array(await (await new Promise(done => canvas.toBlob(done, "image/jpeg", .92))).arrayBuffer()); let text = ""; for (let at = 0; at < bytes.length; at += 8192) text += String.fromCharCode(...bytes.subarray(at, at + 8192)); return btoa(text);
});
async function scanPdf(jpeg, pages, words) {
  const made = await PDFDocument.create(), font = await made.embedFont(StandardFonts.Helvetica);
  for (let at = 0; at < pages; at++) { const sheet = made.addPage([595, 842]); sheet.drawImage(await made.embedJpg(jpeg), { x: 0, y: 0, width: 595, height: 842 }); if (words) sheet.drawText(`Lease scan, page ${at + 1}`, { x: 60, y: 800, size: 14, font }); }
  return Buffer.from(await made.save());
}
/** The first page of a PDF as the app's own reader draws it: a dot of the sky, one of the paper, and its words. */
const look = (page, data) => page.evaluate(async data => {
  const pdfjs = await import("./vendor/pdfjs/pdf.min.mjs"); pdfjs.GlobalWorkerOptions.workerSrc = new URL("./vendor/pdfjs/pdf.worker.min.mjs", location.href).href;
  const file = await pdfjs.getDocument({ data: Uint8Array.from(atob(data), each => each.charCodeAt(0)), verbosity: 0 }).promise, sheet = await file.getPage(1), view = sheet.getViewport({ scale: 1 }), canvas = document.createElement("canvas"); canvas.width = view.width; canvas.height = view.height;
  await sheet.render({ canvas, viewport: view }).promise; const pen = canvas.getContext("2d"), dot = (x, y) => [...pen.getImageData(x, y, 1, 1).data.slice(0, 3)];
  return { pages: file.numPages, sky: dot(300, 90), low: dot(300, 300), paper: dot(20, 20), text: (await sheet.getTextContent()).items.map(item => item.str).join(" ") };
}, data);
const near = (a, b, what) => a.forEach((each, at) => assert.ok(Math.abs(each - b[at]) < 14, `${what}: ${a} against ${b}`));
try {
  // One after the other: both sizes save into the same list.
  for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]]) {
    const { page, errors, shot, say, lastReply, context } = await app.open({ ...options, reducedMotion: "reduce" });
    const at = name => `#pdf [data-pdf=${name}]`, press = async name => { if (await page.isVisible(at("more")) && await page.locator(at(name)).evaluate(node => node.classList.contains("pdf-rest") && !node.checkVisibility())) await page.click(at("more")); await page.click(at(name)); }, text = name => page.textContent(at(name)), row = id => `#pdf [data-size=${id}]`;
    const ready = () => page.waitForFunction(() => /^This PDF is/.test(document.querySelector("#pdf [data-pdf=now]").textContent), null, { timeout: 60_000 });
    const inside = async () => assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#pdf .pdf-card *,#pdf .pdf-tools *")].filter(node => node.checkVisibility() && node.getBoundingClientRect().right > innerWidth + 1).map(node => node.dataset.pdf || node.tagName)), [], `${size}: nothing past the edge`);
    const attach = async (name, buffer) => { // While she still reads a scan, the next file has to wait.
      await page.waitForFunction(() => !/Reading (?:scanned )?page/.test(document.body.textContent), null, { timeout: 60_000 }); await page.setInputFiles("#attach-file", { name, mimeType: "application/pdf", buffer }); await page.waitForFunction(() => !document.querySelector("#composer [aria-busy=true]")); await page.waitForTimeout(1500); };
    const toChat = async () => { if (await page.isVisible("#mobile-menu")) await page.click("#mobile-menu"); await page.click('.oly-tab[data-group="chat"]'); };
    const jpeg = Buffer.from(await scanned(page), "base64"), scan = await scanPdf(jpeg, 3, true), was = await look(page, scan.toString("base64"));

    // Attached in the chat, then asked: no need to choose it again. The size that fits is marked.
    await toChat(); await attach("Lease scan.pdf", scan); const under = Math.floor(scan.length / 5e6 * 10) / 10;
    await say(`Can you get this PDF under ${under} MB?`); await page.waitForSelector("#pdf[open]"); const from = Date.now(); await ready(); const took = Date.now() - from;
    const sizes = await page.evaluate(() => [...document.querySelectorAll("#pdf [data-size]:not([hidden])")].map(node => [node.dataset.size, node.querySelector("output").textContent, node.querySelector("input").checked]));
    console.log(size, `${(scan.length / 1e6).toFixed(2)} MB, asked under ${under}, worked out in ${took} ms:`, JSON.stringify(sizes), "|", await text("now"));
    assert.equal(sizes.length, 3); assert.equal(sizes.filter(each => each[2]).length, 1); await inside(); await shot(`${size}-sizes`);
    await press("least"); await page.waitForFunction(() => /^Saved\. It is .+ instead of/.test(document.querySelector("#pdf [data-pdf=said]").textContent)); await shot(`${size}-saved`);
    const made = saved.at(-1); assert.equal(made.name, "Lease scan (smaller).pdf"); const bytes = Buffer.from(made.data, "base64"); writeFileSync(join(folder, `${size}-smaller.pdf`), bytes); assert.ok(bytes.length <= under * 1e6, `${bytes.length} under ${under} MB`);
    const now = await look(page, made.data); assert.equal(now.pages, 3); assert.match(now.text, /Lease scan, page 1/); near(now.sky, was.sky, "sky"); near(now.low, was.low, "low sky"); near(now.paper, was.paper, "paper");
    await press("close"); assert.match(await lastReply(), /Your PDF is on the page/);

    // A scan with no words in it: she can't read it, and can still make it smaller. What was saved makes room for it.
    await attach("Photos.pdf", await scanPdf(jpeg, 1, false)); await say("compress this file"); await page.waitForSelector("#pdf[open]"); await ready(); assert.equal(await page.locator("#pdf .pdf-list li").count(), 1);
    await page.click(row("small")); await press("least"); await page.waitForFunction(() => /^Saved/.test(document.querySelector("#pdf [data-pdf=said]").textContent)); assert.equal(saved.at(-1).name, "Photos (smaller).pdf"); assert.ok(Buffer.from(saved.at(-1).data, "base64").length < 400_000);
    // Escape leaves only the card. Work that was not saved is never thrown away.
    await press("shrink"); await ready(); await page.keyboard.press("Escape"); assert.equal(await page.isVisible(at("less")), false); assert.equal(await page.isVisible("#pdf"), true); await press("turn"); await press("close");
    await attach("Lease scan.pdf", scan); await say("make this pdf smaller"); await page.waitForSelector("#pdf[open]"); assert.equal(await page.locator("#pdf .pdf-list li").count(), 1); assert.match(await lastReply(), /Choose the PDF/); await page.waitForSelector(at("less")); await press("keep"); await press("over"); if (await page.getAttribute("#pdf", "data-state") !== "none") { if (!await page.isVisible(at("over"))) await press("more"); await press("over"); } /* NO-SLIP-1 */ await press("close");

    // Words alone are small already, and the page says so instead of saving nothing gained.
    await openAbility(page, "nav-pdf"); await page.setInputFiles(at("files"), { name: "Lease.pdf", mimeType: "application/pdf", buffer: Buffer.from(await leasePdf()) }); await page.waitForSelector("#pdf[data-state=all]"); await press("shrink"); await ready();
    assert.match(await text("now"), /about as small as I can make it/); assert.equal(await page.isVisible(at("least")), false); await inside(); await shot(`${size}-words`); await press("keep"); await shot(`${size}-all`);
    assert.deepEqual(errors, []); await context.close();
  }
  console.log(`Smaller PDFs: both sizes pass, in ${folder}`);
} finally { await app.close(); }
