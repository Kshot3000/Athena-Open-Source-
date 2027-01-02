// PDF-FORM-1 browser proof: a form with every kind of box is filled in on a PC and on a phone, and read back.
// Usage: NODE_PATH=$(npm root -g) node tests/pdf-form-browser.mjs [folder]
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { slipPdf } from "./pdf-files.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import * as pdfjs from "../ui/vendor/pdfjs/pdf.min.mjs";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("../ui/vendor/pdfjs/pdf.worker.min.mjs", import.meta.url).href;
const folder = resolve(process.argv[2] ?? "/tmp/pdf-form"), saved = [], slip = { name: "Slip.pdf", mimeType: "application/pdf", buffer: Buffer.from(await slipPdf()) };
const app = await launch(folder, { native: (command, args) => { if (command !== "save_made_file") throw new Error("Not in this stand-in"); saved.push(args); return args.name; } });
async function look(args) {
  const loading = pdfjs.getDocument({ data: new Uint8Array(Buffer.from(args.data, "base64")), verbosity: 0, useWasm: false }), file = await loading.promise, pages = [];
  for (let at = 1; at <= file.numPages; at++) { const page = await file.getPage(at); pages.push({ text: (await page.getTextContent()).items.map(item => item.str).join(" "), notes: (await page.getAnnotations()).length, images: (await page.getOperatorList()).fnArray.filter(fn => fn === pdfjs.OPS.paintImageXObject).length }); }
  await loading.destroy(); return pages;
}
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].map(async ([size, options]) => {
    const { page, errors, shot } = await app.open({ ...options, reducedMotion: "reduce" }), at = name => `#pdf [data-pdf=${name}]`, press = name => page.click(at(name)), box = name => page.locator(`#pdf .pdf-box[aria-label="${name}"]`);
    const pen = async (x, y) => page.evaluate(([x, y]) => { const paper = document.querySelector("#pdf [data-pdf=paper]"), part = paper.getContext("2d").getImageData(paper.width * (x - 7) / 612, paper.height * (792 - y - 7) / 792, paper.width * 14 / 612, paper.height * 14 / 792).data; let dark = 0; for (let at = 0; at < part.length; at += 4) if (part[at] + part[at + 1] + part[at + 2] < 240) dark++; return dark / (part.length / 4); }, [x, y]);
    await openAbility(page, "nav-pdf"); await page.setInputFiles(at("files"), [slip]); await page.waitForSelector("#pdf[data-state=all] .pdf-list li:nth-child(2)"); await press("write"); await box("child").waitFor();
    await page.waitForFunction(() => /Press a box/.test(document.querySelector("#pdf [data-pdf=said]").textContent)); await page.waitForFunction(() => document.querySelector("#pdf [data-pdf=paper]").width > 100); await shot(`${size}-open`);
    // Written, and on to the next box with Enter. A box too small to write in comes closer.
    const before = (await box("child").boundingBox()).height; await box("child").click(); const now = (await box("child").boundingBox()).height; assert.ok(now >= (size === "phone" ? 22 : 15) && now >= before - .5, `${size}: ${before} became ${now}`);
    await page.keyboard.type("Lina Müller-Park"); await shot(`${size}-writing`); await page.keyboard.press("Enter"); assert.equal(await page.evaluate(() => document.activeElement.ariaLabel), "notes"); assert.equal(await box("notes").inputValue(), "None");
    await page.keyboard.press("ControlOrMeta+a"); await page.keyboard.type("Peanuts.\nCall me first.");
    const empty = await pen(208, 564); await box("swim").click(); await box("lunch: school").click(); await box("shirt").selectOption("Large");
    await page.waitForFunction(() => !document.querySelector("#pdf .pdf-box[data-fresh]")); for (let tries = 0; await pen(208, 564) <= empty + .03; tries++) { assert.ok(tries < 40, `${size}: the tick is not seen`); await page.waitForTimeout(50); }
    assert.ok(await pen(307, 533) > await pen(207, 533) + .03, `${size}: the second of two is chosen`); await shot(`${size}-filled`);
    // The box for a signature asks for one, and it fits in there.
    await box("sign").click(); await page.fill(at("name"), "Olive Park"); await press("place"); await page.waitForSelector("#pdf .pdf-mark[data-kind=sign]"); const inside = await page.evaluate(() => { const a = document.querySelector("#pdf .pdf-mark[data-kind=sign]").getBoundingClientRect(), b = document.querySelector("#pdf .pdf-box[data-box=sign]").getBoundingClientRect(); return a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1; }); assert.ok(inside, `${size}: the signature stays in its box`);
    // What is being written when Done is pressed counts too. The same field on the second page is filled in as well.
    await box("child").click(); await page.keyboard.press("End"); await page.keyboard.type(" II"); await shot(`${size}-signed`); await press("after"); await page.waitForFunction(() => document.querySelector("#pdf .pdf-box[aria-label=child]")?.value === "Lina Müller-Park II"); await press("done"); await page.waitForTimeout(400); await shot(`${size}-all`);
    const save = async () => { const many = saved.length; await page.evaluate(() => { document.querySelector("#pdf [data-pdf=said]").textContent = ""; }); await press("save"); await page.waitForFunction(() => /^Saved/.test(document.querySelector("#pdf [data-pdf=said]").textContent)); assert.ok(saved.length > many); return saved.at(-1); };
    const made = await save(); if (size === "pc") writeFileSync(join(folder, "slip.pdf"), Buffer.from(made.data, "base64")); const [first, last] = await look(made);
    assert.match(first.text, /Lina Müller-Park II/); assert.match(first.text, /Peanuts\..*Call me first\./); assert.match(first.text, /Large/); assert.doesNotMatch(first.text, /Medium|None/); assert.equal(first.images, 1); assert.match(last.text, /Lina Müller-Park II/); assert.equal(first.notes + last.notes, 0);
    // One step back takes one box back.
    await press("undo"); await press("undo"); await press("undo"); assert.match((await look(await save()))[0].text, /Medium/);
    if (size === "pc") { // What was written in a box is found and covered, and a name in Greek letters is in the file as it was seen.
      await press("more"); await press("blackout"); await page.fill(at("gone"), "Lina"); await page.waitForFunction(() => /^Found in/.test(document.querySelector("#pdf [data-pdf=found]").textContent)); assert.match(await page.textContent(at("found")), /2 places on 2 pages/); await press("unhide");
      await press("write"); await box("child").click(); await page.keyboard.press("ControlOrMeta+a"); await page.keyboard.type("Ελένη"); await page.keyboard.press("Tab"); await page.waitForTimeout(300); await shot("pc-greek"); await press("done"); const greek = await look(await save()); assert.deepEqual(greek.map(each => each.images), [1, 1]); writeFileSync(join(folder, "greek.pdf"), Buffer.from(saved.at(-1).data, "base64"));
    }
    assert.deepEqual(errors, []); console.log(`${size}: ok`);
  }));
} finally { await app.close(); }
