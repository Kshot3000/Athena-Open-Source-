// PAPER-REAL-1 browser proof, in the real page: a PDF is turned, signed, numbered and saved, and photos are cut, lit and
// written on, all by everyday sentences one after another. What is saved is opened again and looked at.
// Usage: NODE_PATH=$(npm root -g) node tests/paper-real-browser.mjs [output folder]   (ONLY=phone or desktop)
import assert from "node:assert/strict";
import { join } from "node:path";
import { linesPdf } from "./pdf-files.mjs";
import { PDFDocument } from "../ui/vendor/pdf-lib/pdf-lib.min.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const saved = [], out = process.argv[2] ?? "/tmp/paper-real", app = await launch(out, { answer: () => "her model", native: (command, args) => { if (command === "save_made_file") { saved.push(args); return args.name; } if (command === "made_folder") return "Papers"; if (command === "made_folder_add") { saved.push(args); return args.name; } throw new Error("Not in this stand-in"); } });
const lease = { name: "lease.pdf", mimeType: "application/pdf", buffer: Buffer.from(await linesPdf([["LEASE", "Rent is 1,200 dollars a month."], ["House rules", "No smoking."], [""], ["The end", "Signature: ____________", "Date: ________"]])) };
for (const [name, device] of Object.entries({ desktop: DESKTOP, phone: PHONE })) {
  if (process.env.ONLY && process.env.ONLY !== name) continue;
  const { page, errors, context } = await app.open({ ...device, timezoneId: "America/Chicago", reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off" }, status: { vision: true } });
  const say = async (words, form) => {
    const before = await page.evaluate(() => document.querySelectorAll("#messages .message-athena").length);
    await page.evaluate(words => { const box = document.getElementById("prompt"); box.value = words; box.dispatchEvent(new Event("input", { bubbles: true })); box.form.requestSubmit(); }, words);
    await page.waitForFunction(before => document.querySelectorAll("#messages .message-athena").length > before, before, { timeout: 15000 }).catch(() => { throw Error(`${name}: no answer to “${words}”`); }); await page.waitForTimeout(250);
    assert.match(await page.evaluate(() => [...document.querySelectorAll("#messages .message-athena .message-content")].at(-1).innerText), form, `${name}: ${words}`);
  };
  const shot = part => page.screenshot({ path: join(out, `${name}-${part}.png`) }), count = () => page.evaluate(() => document.querySelectorAll("#pdf .pdf-list li").length), until = async many => { for (let at = 0; at < 60 && saved.length < many; at++) await page.waitForTimeout(150); assert.equal(saved.length, many); };
  const photo = async (named, hue) => ({ name: named, mimeType: "image/jpeg", buffer: Buffer.from(await page.evaluate(hue => { const canvas = document.createElement("canvas"); canvas.width = 1500; canvas.height = 1000; const pen = canvas.getContext("2d"); pen.fillStyle = `hsl(${hue} 50% 40%)`; pen.fillRect(0, 0, 1500, 1000); pen.fillStyle = "#e0b040"; pen.fillRect(300, 0, 700, 1000); return canvas.toDataURL("image/jpeg", .9).split(",")[1]; }, hue), "base64") });

  // The PDF, from "where do I sign" to the saved file.
  await say("i have a lease to sign", /Choose the PDF, then draw your signature/); await page.setInputFiles("[data-pdf=files]", lease); await page.waitForFunction(() => /of 4/.test(document.querySelector("#pdf [data-pdf=where]").textContent));
  await say("where do i sign", /^Page 4 has a line for it, and it is open now\./); assert.match(await page.innerText("#pdf [data-pdf=where]"), /^4 of 4/); await say("sign it", /Press Sign|press Sign/);
  await say("put my signature on page 4", /^Draw your signature/); await page.fill("#pdf [data-pdf=name]", "Anna Smith"); await say("yes", /^Done\./); await page.waitForSelector("#pdf .pdf-mark[data-kind=sign]"); const wide = () => page.evaluate(() => document.querySelector("#pdf .pdf-mark[data-kind=sign]").getBoundingClientRect().width), small = await wide();
  await say("make my signature smaller", /^It is smaller now\./); assert.ok(await wide() < small * .85); await say("put the date next to it", /^Today's date stands beside your signature\./);
  const [sign, date] = await page.evaluate(() => ["sign", "text"].map(kind => { const { left, right, top, bottom } = document.querySelector(`#pdf .pdf-mark[data-kind=${kind}]`).getBoundingClientRect(); return { left, right, middle: (top + bottom) / 2 }; })); assert.ok(date.left > sign.right - 2 && Math.abs(date.middle - sign.middle) < 12, JSON.stringify([sign, date])); await shot("signed");
  await say("what does page 2 say", /^Page 2 says:\s+House rules\s+No smoking\./); await say("take out the blank pages", /^Page 3 was blank, and it is out now\./); assert.equal(await count(), 3);
  await say("page 2 is upside down can you fix it", /^I turned page 2\./); await say("turn it again", /^I turned page 2\./); await say("turn it to the left", /^I turned page 2\./);
  await say("add page numbers", /Choose where the numbers stand/); await say("put them at the top", /top right now/); await say("don't number the first page", /^The first page has no number now\./); await shot("pages");
  await say("what time is it", /\d/); await say("i don't need page 2", /^I took out page 2\./); assert.equal(await count(), 2); await say("is it saved", /^Not yet\./);
  saved.length = 0; await say("perfect, save it as my lease", /Type the name you want/); await until(1); const pdf = await PDFDocument.load(Buffer.from(saved[0].data, "base64")); assert.equal(pdf.getPageCount(), 2); await page.waitForTimeout(300); await say("is it saved", /^Yes, it is saved\./); await say("where did it go", /lease \(new\)\.pdf/);
  await say("split it into single pages", /^Choose a folder/); await until(3); assert.deepEqual(saved.slice(1).map(each => each.name), ["lease page 1.pdf", "lease page 2.pdf"]); assert.equal((await PDFDocument.load(Buffer.from(saved[2].data, "base64"))).getPageCount(), 1);
  await page.evaluate(() => document.getElementById("pdf").close());

  // Two photos on their page.
  await say("my photo is too dark", /^Here are your photos/); await page.setInputFiles("#photo-files", [await photo("Beach.jpg", 210), await photo("IMG_20260714_101500.jpg", 120)]); await page.waitForFunction(() => !document.getElementById("photo-fix").hidden, null, { timeout: 20000 }).catch(async () => { await page.evaluate(() => document.getElementById("photo-approve").click()); await page.waitForFunction(() => !document.getElementById("photo-fix").hidden); });
  const pixels = () => page.innerText("#photo-fix-pixels");
  await say("still way too dark", /^It is brighter now\./); await say("ok a bit too much", /^A bit less now\./); await say("how big is it", /^It is 1500 by 1000 pixels, and the file is \d+ KB\./); await say("crop off the left side", /^I took a strip off the left\./); assert.equal(await pixels(), "1200 × 1000 px");
  await say("a bit more off the bottom", /^I took a strip off the bottom\./); assert.equal(await pixels(), "1200 × 800 px"); await say("put happy birthday mom at the top", /^It says “Happy birthday mom” now\./); await say("make it yellow", /^The words are gold now\./); await shot("photo");
  await say("get rid of the trash can", /^I can't take something out/); await say("put it back how it was", /^It is as it was\./); assert.equal(await pixels(), "1500 × 1000 px"); await say("make them all black and white", /Say “save all”, and the other photos get the same\./);
  saved.length = 0; await say("save all", /^I'm doing the same to all of them/); await until(2); await say("next", /^Here it is\./); await say("when was this taken", /^The file's name says Jul 14, 2026/);
  await page.evaluate(() => document.getElementById("photo-dialog").close());

  // A photo in the chat: "it" is that photo.
  await page.evaluate(() => document.getElementById("new-chat").click()); await page.setInputFiles("#attach-photo-file", await photo("Garden.jpg", 90)); await page.waitForFunction(() => !document.getElementById("attached-document").hidden); await say("what is this", /her model/); await say("how big is it", /^It is 1500 by 1000 pixels/);
  await say("make it brighter", /^Here is your photo, ready to change/); await say("a bit more", /^A bit more now\./); await say("turn it into a pdf", /^Your photo is a page of a PDF now\.|Choose your photos/);
  assert.deepEqual(errors, [], name); await context.close(); saved.length = 0; console.log(`${name}: a lease signed, dated, numbered and saved, two photos changed together, and a photo in the chat, all by saying so`);
}
await app.close();
