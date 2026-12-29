// PDF-WORD-1 browser proof: a PDF added in the chat is turned into Word there, changed in
// Writer, saved and read back; a scan goes through the real text reader; one is chosen from
// the start page; and the page for PDFs hands its pages over. On a PC and on a phone.
// Usage: NODE_PATH=$(npm root -g) node tests/pdf-word-browser.mjs [folder]     ONLY=pc,phone
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { readDocument } from "../ui/document-text.mjs";
import { openAbility } from "./open-ability.mjs";
import { LONG, reportPdf, scanPdf } from "./pdf-word-files.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/pdf-word"), saved = [];
const app = await launch(folder, { native: (command, args) => { if (command !== "save_made_file") throw new Error("Not in this stand-in"); saved.push(args); return args.name; } });
const report = Buffer.from(await reportPdf({ png: readFileSync(new URL("../src-tauri/icons/128x128.png", import.meta.url)) })), file = (name, buffer) => ({ name, mimeType: "application/pdf", buffer });
async function round([size, options]) {
  const { page, errors, calls, shot, say, lastReply, context } = await app.open({ ...options, reducedMotion: "reduce" }), on = part => `#writer [data-wr=${part}]`, rest = ms => page.waitForTimeout(ms);
  const press = part => page.evaluate(sel => document.querySelector(sel).click(), on(part)), idle = async () => { await page.waitForSelector("#writer[open]"); await page.waitForFunction(() => !document.querySelector("#writer").dataset.busy, null, { timeout: 90_000 }); await rest(500); };
  const paper = () => page.evaluate(() => [...document.querySelectorAll("#writer .docx-paragraph-fragment")].map(node => node.textContent).join("\n")), told = () => page.textContent(on("said"));
  const attach = async one => { await page.setInputFiles("#attach-file", one); await page.waitForFunction(name => document.body.innerText.includes(`Ask anything about ${name}`), one.name, { timeout: 90_000 }); await rest(600); };
  const inside = async when => assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#writer :is(button,p,h3)")].filter(node => { const box = node.getBoundingClientRect(); return box.width && node.checkVisibility() && !node.closest(".wr-tools,.wr-more,.wr-stage") && box.right > innerWidth + 1; }).map(node => node.textContent)), [], `${size}, ${when}: all inside`);
  // A picture of a page, as a scanner makes it.
  const scan = Buffer.from(await page.evaluate(async () => { const canvas = document.createElement("canvas"); canvas.width = 1275; canvas.height = 1650; const pen = canvas.getContext("2d"); pen.fillStyle = "#fbfaf6"; pen.fillRect(0, 0, 1275, 1650); pen.fillStyle = "#222"; pen.font = "bold 52px Georgia,serif"; pen.fillText("Notice to all tenants", 150, 200);
    pen.font = "30px Georgia,serif"; ["The water in the house is turned off on Monday, June 8, from nine in the", "morning until noon. Please fill a pot or two on Sunday evening."].forEach((line, k) => pen.fillText(line, 150, 300 + k * 44)); return canvas.toDataURL("image/jpeg", .9).split(",")[1]; }), "base64");

  await attach(file("Garden.pdf", report)); await say("turn this pdf into word"); assert.match(await lastReply(), /^I'm making a Word document of your PDF/); await idle();
  assert.equal(await page.textContent(on("title")), "Garden"); assert.match(await told(), /^Here is your PDF as a Word document\. The words are yours to change/); const first = await paper(); assert.ok(first.includes(LONG), "a paragraph is one paragraph"); await inside("open"); await shot(`${size}-word`);
  await page.evaluate(() => { const stage = document.querySelector("#writer .wr-stage"); stage.scrollTo(stage.scrollLeft, stage.scrollHeight * .36); }); await rest(700); assert.ok(await page.evaluate(() => [...document.querySelectorAll("#writer .docx-page img, #writer .docx-page image")].length), "the picture came along"); await shot(`${size}-table`);
  // Changed, saved, read back.
  await page.evaluate(() => document.querySelector("#writer .wr-stage").scrollTo(0, 0)); await rest(400);
  const spot = await page.evaluate(() => { const walk = document.createTreeWalker(document.querySelector("#writer .docx-pages"), 4); for (let node; (node = walk.nextNode());) { const at = node.data.indexOf("tenant"); if (at < 0) continue; const range = document.createRange(); range.setStart(node, at); range.setEnd(node, at + 1); const box = range.getBoundingClientRect(); return [box.left + 1, box.top + box.height / 2]; } });
  await (options.isMobile ? page.touchscreen.tap(...spot) : page.mouse.click(...spot)); await rest(300); await page.keyboard.type("new "); await rest(300); await press("save"); await page.waitForFunction(() => /Saved as a Word file/.test(document.querySelector("#writer [data-wr=said]").textContent));
  const made = saved.at(-1), bytes = Buffer.from(made.data, "base64"), text = (await readDocument(made.name, new Uint8Array(bytes))).parts.map(part => part.text).join("\n"); writeFileSync(join(folder, `${size}-${made.name}`), bytes); assert.equal(made.name, "Garden.docx"); for (const want of [/new tenant|tenew nant/, /Soil from the shop near the old railway station that also delivers/, /behind the library are open\./]) assert.match(text, want);
  await press("close");
  // A scan: read by the text reader that is in the app.
  await attach(file("Notice.pdf", Buffer.from(await scanPdf(scan)))); await say("convert it to word"); await page.waitForSelector("#writer[open]"); await idle(); assert.match(await told(), /scanned pages were read from pictures/); const read = await paper(); assert.match(read, /Notice to all tenants/); assert.match(read, /from nine in the morning until noon/, "the lines of a scan are one paragraph"); await inside("scan"); await shot(`${size}-scan`); await press("close");
  // Asked for without a file: the start page takes a PDF. A locked and a broken one say so, and what was open stays.
  await page.evaluate(() => document.querySelector("#attach-clear, [data-attached-remove]")?.click());
  await say("convert a pdf to word"); await page.waitForSelector("#writer[open]"); assert.match(await lastReply(), /^Choose the PDF/); await rest(400); assert.ok(await page.isVisible(on("choose"))); await inside("start"); await shot(`${size}-start`);
  await page.setInputFiles(on("file"), file("Locked.pdf", Buffer.from(await reportPdf({ lock: { userPassword: "olive", ownerPassword: "boss" } })))); await idle(); assert.match(await told(), /has a password/); await inside("locked"); await shot(`${size}-locked`);
  await page.setInputFiles(on("file"), file("Broken.pdf", report.subarray(0, 900))); await idle(); assert.match(await told(), /damaged/); await press("close");
  // From the page for PDFs, with only the pages that are left there.
  await openAbility(page, "nav-pdf"); await page.setInputFiles("#pdf [data-pdf=files]", file("Garden.pdf", report)); await page.waitForFunction(() => document.querySelectorAll("#pdf .pdf-list li").length === 3 && !document.querySelector("#pdf").hasAttribute("aria-busy")); await rest(500); await shot(`${size}-pdf-page`);
  await page.click("#pdf .pdf-list li:nth-child(1) button"); await page.click("#pdf [data-pdf=remove]"); if (await page.isVisible("#pdf [data-pdf=more]")) await page.click("#pdf [data-pdf=more]"); await page.click("#pdf [data-pdf=word]"); await idle(); assert.ok(!await page.evaluate(() => document.querySelector("#pdf").open)); assert.match(await paper(), /How many/); assert.doesNotMatch(await paper(), /What we need/);
  assert.deepEqual(calls.map(([command]) => command).filter(command => /fetch|web_|page_open/.test(command)), []); assert.deepEqual(errors, []); await context.close(); console.log(size, "passes");
}
try { await Promise.all([["pc", DESKTOP], ["phone", PHONE]].filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size)).map(round)); console.log(`PDF to Word: passes, pictures in ${folder}`); } finally { await app.close(); }
process.exit(0);
