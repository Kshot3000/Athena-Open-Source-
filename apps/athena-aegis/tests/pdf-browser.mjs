// PDF-PAGES-1 browser proof: a PDF and a photo are opened, put in order, written
// on, signed by hand and saved, on a PC and on a phone. The saved files are read
// back here, and can be opened with any other reader.
// Usage: NODE_PATH=$(npm root -g) node tests/pdf-browser.mjs [folder]
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { formPdf, leasePdf } from "./pdf-files.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import * as pdfjs from "../ui/vendor/pdfjs/pdf.min.mjs";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("../ui/vendor/pdfjs/pdf.worker.min.mjs", import.meta.url).href;
const folder = resolve(process.argv[2] ?? "/tmp/pdf-pages"), saved = [];
const app = await launch(folder, { native: (command, args) => { if (command !== "save_made_file") throw new Error("Not in this stand-in"); saved.push(args); return args.name; } });
const file = (name, bytes, mimeType = "application/pdf") => ({ name, mimeType, buffer: Buffer.from(bytes) });
const FILES = { lease: file("Lease.pdf", await leasePdf()), form: file("Form.pdf", await formPdf()), photo: file("receipt.webp", readFileSync(new URL("../ui/assets/abilities/places.webp", import.meta.url)), "image/webp"),
  locked: file("Bank.pdf", await leasePdf({ pages: 1, title: "Bank", lock: { userPassword: "olive", ownerPassword: "boss", permissions: { modifying: true } } })), fixed: file("Fixed.pdf", await leasePdf({ pages: 1, title: "Fixed", lock: { userPassword: "", ownerPassword: "boss", permissions: { modifying: false } } })), broken: file("Broken.pdf", new TextEncoder().encode("%PDF-1.7 nothing")) };
async function look(args) {
  const loading = pdfjs.getDocument({ data: new Uint8Array(Buffer.from(args.data, "base64")), verbosity: 0, useWasm: false }), made = await loading.promise, pages = [];
  for (let at = 1; at <= made.numPages; at++) { const page = await made.getPage(at); pages.push({ rotate: page.rotate, items: (await page.getTextContent()).items, images: (await page.getOperatorList()).fnArray.filter(fn => fn === pdfjs.OPS.paintImageXObject).length }); }
  await loading.destroy(); return pages.map(page => ({ ...page, text: page.items.map(item => item.str).join(" ") }));
}
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].map(async ([size, options]) => {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }), mine = [];
    const at = name => `#pdf [data-pdf=${name}]`, text = name => page.textContent(at(name)), press = name => page.click(at(name)), thumb = nth => `#pdf .pdf-list li:nth-child(${nth}) button`;
    const choose = async (...names) => page.setInputFiles(at("files"), names.map(name => FILES[name])), many = count => page.waitForFunction(count => document.querySelectorAll("#pdf .pdf-list li").length === count && !document.querySelector("#pdf").hasAttribute("aria-busy"), count);
    const drawn = () => page.waitForFunction(() => [...document.querySelectorAll("#pdf .pdf-list canvas")].every(canvas => canvas.width > 20));
    const inside = async () => assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#pdf *")].filter(node => !node.closest(".pdf-sheet") && node.checkVisibility() && node.getBoundingClientRect().right > innerWidth + 1).map(node => node.className || node.dataset.pdf || node.tagName)), [], `${size}: nothing past the edge`);
    const save = async (name = "save") => { const before = saved.length; await press(name); await page.waitForFunction(() => /^Saved/.test(document.querySelector("#pdf [data-pdf=said]").textContent)); const made = saved.slice(before).at(-1); mine.push(made); writeFileSync(join(folder, `${size}-${mine.length}.pdf`), Buffer.from(made.data, "base64")); await page.evaluate(() => { document.querySelector("#pdf [data-pdf=said]").textContent = ""; }); return made; };
    const paperDrawn = () => page.waitForFunction(() => document.querySelector("#pdf [data-pdf=paper]").width > 100);

    // From its card: the first page. A broken file says so.
    await openAbility(page, "nav-pdf"); await page.waitForSelector("#pdf[open]"); await page.evaluate(() => document.querySelector("#pdf .start-art").decode()); await inside(); await shot(`${size}-first`);
    await choose("broken"); await page.waitForFunction(() => /Broken\.pdf is damaged/.test(document.querySelector("#pdf [data-pdf=said]").textContent)); assert.equal(await page.getAttribute("#pdf", "data-state"), "none");
    // Two files and a photo.
    await choose("lease", "form", "photo"); await many(5); await drawn(); await inside(); await shot(`${size}-all`);
    await page.click(thumb(5)); await press("earlier"); await press("earlier"); assert.equal(await page.getAttribute(thumb(3), "aria-pressed"), "true"); await page.click(thumb(3));
    await page.click(thumb(1)); await press("turn"); await page.click(thumb(1)); await page.click(thumb(2)); await press("remove"); await many(4); await press("undo"); await many(5); await press("undo"); await press("undo"); await press("undo"); assert.equal(await page.isVisible(at("undo")), false); assert.equal(await page.isVisible(at("turn")), false);
    if (size === "pc") { // Dragged with the mouse: the photo in front of everything.
      await page.click(at("list"), { position: { x: 2, y: 2 } }); const from = await page.locator(thumb(5)).boundingBox(), to = await page.locator(thumb(1)).boundingBox();
      await page.mouse.move(from.x + 40, from.y + 60); await page.mouse.down(); await page.mouse.move(from.x, from.y + 50); await page.mouse.move(to.x + 12, to.y + 60, { steps: 6 }); await shot("pc-drag"); await page.mouse.up(); await press("save"); await page.waitForFunction(() => /^Saved/.test(document.querySelector("#pdf [data-pdf=said]").textContent));
      const pages = await look(saved.at(-1)); assert.equal(pages[0].images, 1); assert.match(pages[1].text, /Page 1 of 3/); assert.equal(pages.length, 5); await press("undo"); await page.evaluate(() => { document.querySelector("#pdf [data-pdf=said]").textContent = ""; });
    }
    // Only some of them. Nothing moves under the hand when a page is chosen.
    const still = (await page.locator(thumb(1)).boundingBox()).y; await page.click(thumb(1)); await page.click(thumb(3)); assert.ok(Math.abs((await page.locator(thumb(1)).boundingBox()).y - still) < 1, `${size}: the pages stay where they are`); await inside(); await shot(`${size}-chosen`); const part = await save("part"); assert.equal(part.name, "Lease (part).pdf"); assert.deepEqual((await look(part)).map(page => /Page (\d)/.exec(page.text)[1]), ["1", "3"]);
    // A locked file, and one its maker locked against changes.
    await choose("locked"); await page.waitForSelector(at("lock")); await page.fill(at("password"), "wrong"); await press("unlock"); await page.waitForFunction(() => /does not fit/.test(document.querySelector("#pdf [data-pdf=why]").textContent)); await inside(); await shot(`${size}-locked`); await page.fill(at("password"), "olive"); await press("unlock"); await many(6);
    await choose("fixed"); await page.waitForSelector(at("lock")); assert.match(await text("why"), /Fixed\.pdf locked it against changes/); await press("skip"); await page.waitForSelector(at("lock"), { state: "hidden" }); await many(6); await choose("fixed"); await page.waitForSelector(at("lock")); await page.fill(at("password"), "boss"); await press("unlock"); await many(7);
    if (size === "phone") { // The tools for the whole file wait behind one button, and it closes again when a page is chosen.
      const at0 = (await page.locator(at("list")).boundingBox()).y; assert.equal(await page.isVisible(at("word")), false); await press("more"); assert.equal(await page.getAttribute(at("more"), "aria-expanded"), "true"); await inside(); await shot("phone-more"); await page.click(thumb(1)); assert.equal(await page.isVisible(at("word")), false); await page.click(thumb(1)); assert.ok(Math.abs((await page.locator(at("list")).boundingBox()).y - at0) < 1); await press("more");
    }
    if (size === "pc") { assert.equal(await page.isVisible(at("over")), false); await press("more"); }
    // NO-SLIP-1: a file that was worked on takes a second press.
    await press("over"); assert.equal(await page.getAttribute("#pdf", "data-state"), "all"); assert.match(await page.textContent("#pdf"), /once more to remove all pages/); await press("more");
    await press("over"); assert.equal(await page.getAttribute("#pdf", "data-state"), "none"); assert.equal(await page.getAttribute("#pdf", "data-more"), null); await press("close");

    // Asked for in the chat: the last page is there to be signed.
    if (await page.isVisible("#mobile-menu")) await page.click("#mobile-menu"); await page.click('.oly-tab[data-group="chat"]');
    await say("I need to sign a PDF"); await page.waitForSelector("#pdf[open]"); await choose("lease"); await page.waitForSelector("#pdf[data-state=one]"); assert.equal(await text("where"), "3 of 3"); await paperDrawn(); await inside();
    const before = await page.locator(at("sheet")).boundingBox(); await press("sign"); await page.waitForSelector(at("pad")); await page.waitForFunction(() => document.querySelector("#pdf [data-pdf=place]").disabled); const pad = await page.locator(at("ink")).boundingBox(); await page.mouse.move(pad.x + pad.width * .2, pad.y + pad.height * .6); await page.mouse.down();
    for (let step = 0; step <= 60; step++) await page.mouse.move(pad.x + pad.width * (.2 + step / 60 * .6), pad.y + pad.height * (.55 + Math.sin(step / 3.2) * .22 * (1 - step / 90)));
    await page.mouse.up(); await inside(); await shot(`${size}-pad`); await press("place"); await page.waitForSelector("#pdf .pdf-mark[data-kind=sign]"); await page.waitForTimeout(150); assert.deepEqual(await page.locator(at("sheet")).boundingBox(), before, `${size}: the page does not move when something is put on it`);
    const drag = async (kind, x, y) => { const sheet = await page.locator(at("sheet")).boundingBox(), node = await page.locator(`#pdf .pdf-mark[data-kind=${kind}][data-on]`).boundingBox(); await page.mouse.move(node.x + node.width / 2, node.y + node.height / 2); await page.mouse.down(); await page.mouse.move(sheet.x + sheet.width * x, sheet.y + sheet.height * y, { steps: 5 }); await page.mouse.up(); };
    await drag("sign", 172 / 612, (792 - 165) / 792); await press("date"); await page.waitForSelector("#pdf .pdf-mark[data-kind=text][data-on]"); await drag("text", 440 / 612, (792 - 162) / 792);
    await press("text"); await page.fill(at("words"), "Olive Park"); await press("larger"); await drag("text", .5, .5); await press("tick"); await page.waitForSelector("#pdf .pdf-mark[data-kind=tick][data-on]"); await drag("tick", .8, .3); const ticked = (await page.locator("#pdf .pdf-mark[data-on]").boundingBox()).width; const was = await page.getAttribute("#pdf .pdf-mark[data-on]", "style"); await page.focus("#pdf .pdf-mark[data-on]"); await page.keyboard.press("ArrowRight"); assert.notEqual(await page.getAttribute("#pdf .pdf-mark[data-on]", "style"), was); await inside(); await page.waitForTimeout(200); await shot(`${size}-signed`);
    if (size === "phone") { await press("closer"); await page.waitForTimeout(500); await shot("phone-closer"); await press("closer"); }
    await press("done"); await drawn(); await page.waitForTimeout(500); await shot(`${size}-after`); const signed = (await look(await save())).at(-1);
    assert.equal(signed.images, 2, "the signature and the tick"); assert.ok(ticked < 40, `${size}: moved, not made larger`); const olive = signed.items.find(item => item.str === "Olive Park"); assert.ok(Math.abs(olive.transform[4] + olive.width / 2 - 306) < 6 && Math.abs(olive.transform[5] - 396) < 12, `${size}: words are saved where they stood, ${olive.transform}`);
    // Back later: it is still there. Then a typed name, on a page that was turned.
    await press("close"); await openAbility(page, "nav-pdf"); await many(3); await page.click(thumb(1)); await press("turn"); await press("write"); await paperDrawn(); await press("sign"); await page.fill(at("name"), "Olive Park"); await page.waitForTimeout(150); await shot(`${size}-typed`); await press("place"); await page.waitForSelector("#pdf .pdf-mark[data-kind=sign]"); await page.waitForTimeout(400); await shot(`${size}-turned`); await page.keyboard.press("Escape"); assert.equal(await page.getAttribute("#pdf", "data-state"), "all"); const turned = (await look(await save()))[0]; assert.deepEqual([turned.rotate, turned.images], [90, 1]);
    assert.deepEqual(errors, []); await context.close();
  }));
  console.log(`PDF pages: both sizes pass, ${saved.length} files saved, in ${folder}`);
} finally { await app.close(); }
