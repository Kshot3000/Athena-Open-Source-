// PDF-LOCK-1 browser proof: a PDF in the chat gets a password by asking, and a
// long one gets page numbers that follow its pages, on a PC and on a phone. The
// saved files are read back here.
// Usage: NODE_PATH=$(npm root -g) node tests/pdf-lock-browser.mjs [folder]
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { leasePdf } from "./pdf-files.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import * as pdfjs from "../ui/vendor/pdfjs/pdf.min.mjs";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("../ui/vendor/pdfjs/pdf.worker.min.mjs", import.meta.url).href;
const folder = resolve(process.argv[2] ?? "/tmp/pdf-lock"), saved = [];
const app = await launch(folder, { native: (command, args) => { if (command !== "save_made_file") throw new Error("Not in this stand-in"); saved.push(args); return args.name; } });
const open = (made, password = "") => pdfjs.getDocument({ data: new Uint8Array(Buffer.from(made.data, "base64")), password, verbosity: 0, useWasm: false }).promise;
async function numbers(made) {
  const file = await open(made), out = [];
  for (let at = 1; at <= file.numPages; at++) { const page = await file.getPage(at), item = (await page.getTextContent()).items.at(-1), view = page.getViewport({ scale: 1 }), [x, y] = view.convertToViewportPoint(item.transform[4], item.transform[5]); out.push({ text: item.str, x: x / view.width, y: y / view.height }); }
  await file.loadingTask.destroy(); return out;
}
try {
  // One after the other: both sizes save into the same list.
  for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]]) {
    const { page, errors, shot, say, lastReply, context } = await app.open({ ...options, reducedMotion: "reduce" });
    const at = name => `#pdf [data-pdf=${name}]`, press = async name => { if (await page.isVisible(at("more")) && await page.locator(at(name)).evaluate(node => node.classList.contains("pdf-rest") && !node.checkVisibility())) await page.click(at("more")); await page.click(at(name)); }, text = name => page.textContent(at(name)), said = form => page.waitForFunction(form => new RegExp(form).test(document.querySelector("#pdf [data-pdf=said]").textContent), form);
    const inside = async () => assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#pdf .pdf-card *,#pdf .pdf-tools *")].filter(node => node.checkVisibility() && (node.getBoundingClientRect().right > innerWidth + 1 || node.scrollWidth > node.clientWidth + 1 && node.tagName === "BUTTON")).map(node => node.dataset.pdf || node.tagName)), [], `${size}: nothing past the edge`);
    const attach = async (name, bytes) => { await page.setInputFiles("#attach-file", { name, mimeType: "application/pdf", buffer: Buffer.from(bytes) }); await page.waitForFunction(() => !document.querySelector("#composer [aria-busy=true]")); await page.waitForTimeout(1500); };
    const drawn = () => page.waitForFunction(() => [...document.querySelectorAll("#pdf .pdf-list canvas")].every(canvas => canvas.width > 20));
    const thumb = nth => `#pdf .pdf-list li:nth-child(${nth}) button`;

    // A password, by asking. The file in the chat is the one that is meant.
    if (await page.isVisible("#mobile-menu")) await page.click("#mobile-menu"); await page.click('.oly-tab[data-group="chat"]');
    await attach("Tax return.pdf", await leasePdf({ pages: 6, title: "Tax" })); await say("Can you put a password on this PDF?"); await page.waitForSelector(at("guard")); await inside();
    assert.equal(await page.isDisabled(at("guarded")), true); await page.fill(at("secret"), "blue olive 7"); await page.fill(at("again"), "blue olive"); assert.match(await text("match"), /not the same/); assert.equal(await page.isDisabled(at("guarded")), true); await shot(`${size}-password`);
    await page.click(`${at("see")}`); assert.equal(await page.getAttribute(at("secret"), "type"), "text"); await page.fill(at("again"), "blue olive 7"); assert.equal(await text("match"), ""); await page.press(at("again"), "Enter"); await said("^Saved\\. That copy"); await drawn(); await shot(`${size}-locked`);
    const locked = saved.at(-1); assert.equal(locked.name, "Tax return (locked).pdf"); writeFileSync(join(folder, `${size}-locked.pdf`), Buffer.from(locked.data, "base64"));
    await assert.rejects(open(locked), { name: "PasswordException" }); await assert.rejects(open(locked, "blue olive"), { name: "PasswordException" }); const again = await open(locked, "blue olive 7"); assert.equal(again.numPages, 6); await again.loadingTask.destroy();
    // Nothing of it stays on the page, and Escape leaves only the card.
    await press("protect"); assert.deepEqual([await page.inputValue(at("secret")), await page.inputValue(at("again")), await page.getAttribute(at("secret"), "type")], ["", "", "password"]); await page.keyboard.press("Escape"); assert.equal(await page.isVisible(at("guard")), false); assert.ok(await page.isVisible("#pdf[open]"));
    await press("close"); assert.match(await lastReply(), /Type the password there twice/);

    // Page numbers, by asking. The page is still there from before.
    await say("add page numbers to this pdf"); await page.waitForSelector(at("numbers")); await inside(); assert.equal(await page.isVisible(at("unnumber")), false); await shot(`${size}-numbers`);
    await page.click(at("of")); await press("numbered"); await said("^The pages have their numbers"); await page.waitForTimeout(700); await drawn(); await shot(`${size}-numbered`);
    await press("save"); await said("^Saved"); const first = await numbers(saved.at(-1)); assert.deepEqual(first.map(each => each.text), ["1 / 6", "2 / 6", "3 / 6", "4 / 6", "5 / 6", "6 / 6"]); for (const each of first) assert.ok(each.x > .45 && each.x < .5 && each.y > .94 && each.y < .98, JSON.stringify(each));
    // Turned, moved and taken out: every number is right again, and stands upright below.
    await page.click(thumb(1)); assert.equal(await page.isVisible(at("protect")), size === "pc", "a phone shows what is done to the chosen page"); await shot(`${size}-chosen`); await press("turn"); await press("later"); await page.click(thumb(2)); await page.click(thumb(6)); await press("remove"); await press("save"); await said("^Saved");
    const next = await numbers(saved.at(-1)); assert.deepEqual(next.map(each => each.text), ["1 / 5", "2 / 5", "3 / 5", "4 / 5", "5 / 5"]); for (const each of next) assert.ok(each.x > .44 && each.x < .5 && each.y > .93 && each.y < .98, JSON.stringify(each));
    // Another place, none on the first page, seen large; then off, and back with Undo.
    await press("number"); assert.ok(await page.isChecked(at("of"))); await page.click("#pdf [data-spot=right]"); await page.click(at("skipfirst")); await press("numbered"); await press("write"); await press("after"); await page.waitForTimeout(900); await shot(`${size}-large`); await press("done"); await press("save"); await said("^Saved");
    const right = await numbers(saved.at(-1)); assert.doesNotMatch(right[0].text, /\d \/ 5/); assert.deepEqual(right.slice(1).map(each => each.text), ["2 / 5", "3 / 5", "4 / 5", "5 / 5"]); assert.ok(right[2].x > .85);
    await press("number"); await press("unnumber"); await said("^The numbers are gone"); await press("save"); await said("^Saved"); assert.doesNotMatch((await numbers(saved.at(-1)))[2].text, /\/ 5/); await press("undo"); await press("save"); await said("^Saved"); await page.waitForTimeout(300); assert.equal((await numbers(saved.at(-1)))[2].text, "3 / 5");
    assert.deepEqual(errors, []); await context.close();
  }
  console.log(`PDF lock and page numbers: both sizes pass, ${saved.length} files saved, in ${folder}`);
} finally { await app.close(); }
