// PDF-PICTURES-1 browser proof: a PDF in the chat gets a watermark by asking and
// leaves as pictures, all of it or the page that was named, on a PC and on a
// phone. The saved pictures are opened here again.
// Usage: NODE_PATH=$(npm root -g) node tests/pdf-pictures-browser.mjs [folder]
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { leasePdf } from "./pdf-files.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/pdf-pictures"), saved = []; let where = "Holiday", full = Infinity;
const app = await launch(folder, { native: (command, args) => {
  if (command === "made_folder") return where;
  if (command === "made_folder_add" && saved.length >= full) throw new Error("The file could not be written there.");
  if (command !== "save_made_file" && command !== "made_folder_add") throw new Error("Not in this stand-in"); saved.push({ ...args, command }); return args.name;
} });
try {
  // One after the other: both sizes save into the same list.
  for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]]) {
    const { page, errors, shot, say, lastReply, context } = await app.open({ ...options, reducedMotion: "reduce" });
    const at = name => `#pdf [data-pdf=${name}]`, press = async name => { if (await page.isVisible(at("more")) && await page.locator(at(name)).evaluate(node => node.classList.contains("pdf-rest") && !node.checkVisibility())) await page.click(at("more")); await page.click(at(name)); }, text = name => page.textContent(at(name)), said = form => page.waitForFunction(form => new RegExp(form).test(document.querySelector("#pdf [data-pdf=said]").textContent), form);
    const inside = async () => assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#pdf .pdf-card *,#pdf .pdf-tools *")].filter(node => node.checkVisibility() && (node.getBoundingClientRect().right > innerWidth + 1 || node.scrollWidth > node.clientWidth + 1 && node.tagName === "BUTTON")).map(node => node.dataset.pdf || node.tagName)), [], `${size}: nothing past the edge`);
    const drawn = () => page.waitForFunction(() => [...document.querySelectorAll("#pdf .pdf-list canvas")].every(canvas => canvas.width > 20));
    /** A saved picture as it is seen: its size, and how dark its middle and its first line are. */
    const seen = made => page.evaluate(async data => { const image = await createImageBitmap(new Blob([Uint8Array.from(atob(data), letter => letter.charCodeAt(0))])), canvas = new OffscreenCanvas(image.width, image.height), pen = canvas.getContext("2d"); pen.drawImage(image, 0, 0); const count = (x, y, w, h) => { const { data } = pen.getImageData(x * image.width, y * image.height, w * image.width, h * image.height); let gray = 0, dark = 0; for (let i = 0; i < data.length; i += 4) { if (data[i] < 90) dark++; else if (data[i] < 228) gray++; } return { gray: gray / data.length * 4, dark: dark / data.length * 4 }; }; return { width: image.width, height: image.height, middle: count(.3, .35, .4, .3), all: count(0, 0, 1, 1) }; }, made.data);
    saved.length = 0; full = Infinity; where = "Holiday";

    // By asking: the file in the chat is meant, and its words are on the card already.
    if (await page.isVisible("#mobile-menu")) await page.click("#mobile-menu"); await page.click('.oly-tab[data-group="chat"]');
    await page.setInputFiles("#attach-file", { name: "Lease.pdf", mimeType: "application/pdf", buffer: Buffer.from(await leasePdf({ pages: 3 })) }); await page.waitForFunction(() => !document.querySelector("#composer [aria-busy=true]")); await page.waitForTimeout(1500);
    await say("Can you turn this PDF into pictures?"); await page.waitForSelector(at("shots")); await inside(); assert.equal(await text("which"), "The 3 pages become 3 pictures."); assert.equal(await page.isVisible(at("onlychosen")), false); await shot(`${size}-pictures`);
    // The folder window closed without one: the card stays.
    where = null; await press("shoot"); await page.waitForTimeout(300); assert.ok(await page.isVisible(at("shots"))); assert.equal(await page.isDisabled(at("shoot")), false); assert.equal(saved.length, 0); where = "Holiday";
    await press("shoot"); await said("^3 pages saved in Holiday"); assert.deepEqual(saved.map(each => each.name), ["Lease page 1.jpg", "Lease page 2.jpg", "Lease page 3.jpg"]); const plain = await seen(saved[0]); assert.ok(Math.abs(Math.max(plain.width, plain.height) - 842 * 200 / 72) < 180, JSON.stringify(plain)); assert.ok(plain.all.dark > .001, "the words are on it");
    await press("close"); assert.match(await lastReply(), /Each page becomes one picture/);

    await say("write DRAFT across every page of this pdf"); await page.waitForSelector(at("stamping")); await inside(); assert.equal(await page.inputValue(at("across")), "DRAFT"); assert.equal(await page.isVisible(at("nostamp")), false); await shot(`${size}-watermark`);
    await page.click("#pdf .pdf-quick button:nth-child(3)"); assert.equal(await page.inputValue(at("across")), "CONFIDENTIAL"); await press("stamped"); await said("^Every page has it now"); await page.waitForTimeout(700); await drawn(); await inside(); await shot(`${size}-marked`);

    // The page that was named is chosen, and only it becomes a picture, with the words on it.
    await press("close"); await say("save page 2 of this pdf as a png"); await page.waitForSelector(at("shots")); assert.ok(await page.isVisible(at("onlychosen"))); assert.ok(await page.isChecked("#pdf [data-shot=png] input")); assert.equal(await text("which"), "The page becomes one picture."); await page.click(at("onlychosen")); assert.match(await text("which"), /^The 3 pages/); await page.click(at("onlychosen")); await shot(`${size}-one`);
    await press("shoot"); await said("^Saved as a picture"); const one = saved.at(-1); assert.deepEqual([one.name, one.command], ["Lease page 2.png", "save_made_file"]); writeFileSync(join(folder, `${size}-page.png`), Buffer.from(one.data, "base64"));
    const marked = await seen(one); assert.ok(marked.width > 2300); assert.ok(marked.middle.gray > plain.middle.gray + .02, JSON.stringify([plain, marked])); assert.ok(marked.all.dark > .001, "what is under the words can be read");
    // Turned by asking: page 3 is chosen, and the words follow the turn. Undo takes each step back.
    await press("close"); await say("rotate page 3"); await said("^Page 3 is chosen"); assert.deepEqual(await page.$$eval("#pdf .pdf-list li button", all => all.map(each => each.getAttribute("aria-pressed"))), ["false", "false", "true"]); await press("turn"); await page.waitForTimeout(600); await drawn(); await shot(`${size}-turned`);
    await press("pictures"); await press("shoot"); await said("^Saved as a picture"); const turned = await seen(saved.at(-1)); assert.ok(turned.width > turned.height); assert.ok(turned.middle.gray > .02);
    await page.click("#pdf .pdf-list li:nth-child(3) button"); await press("stamp"); assert.equal(await page.inputValue(at("across")), "CONFIDENTIAL"); await press("nostamp"); await said("^The watermark is gone"); await press("undo"); await press("stamp"); assert.equal(await page.inputValue(at("across")), "CONFIDENTIAL"); await page.keyboard.press("Escape"); assert.equal(await page.isVisible(at("stamping")), false); assert.ok(await page.isVisible("#pdf[open]"));
    // A full disk, and a page that is not there.
    full = saved.length + 1; await press("pictures"); await press("shoot"); await said("^1 of 3 pages saved in Holiday\\. The rest could not"); await press("close"); await say("delete page 9 of this pdf"); await said("has only 3 pages");
    assert.deepEqual(errors, []); await context.close();
  }
  console.log(`PDF pages as pictures, and a watermark: both sizes pass, pictures in ${folder}`);
} finally { await app.close(); }
