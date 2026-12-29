// WRITER-1 browser proof, with the real engine under the app's own security policy: asked for
// in the chat, a real Word file with a picture, a table, a link and a header opened, changed by
// typing and by the buttons, her wording for chosen words taken and undone, saved and read
// back; kept over a restart; files that are none told apart; the same with a finger on a phone, where the words are large and wrap.
// Usage: NODE_PATH=$(npm root -g) node tests/writer-browser.mjs [folder]
// ONLY=pc,phone,window,small,german does some of them.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { inflateRawSync } from "node:zlib";
import { listZip } from "../ui/sheet-repair.mjs";
import { readDocument } from "../ui/document-text.mjs";
import { leaseFile } from "./fixtures/word-file.mjs";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const DOCX = { name: "Lease.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: leaseFile(readFileSync(new URL("../src-tauri/icons/128x128.png", import.meta.url))) };
const folder = resolve(process.argv[2] ?? "/tmp/writer"), saved = [], app = await launch(folder, { answer: () => "Pets are allowed if they are small.", native: (command, args) => { if (command !== "save_made_file") throw new Error("Not in this stand-in"); saved.push(args); return args.name; } });
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["german", PHONE]];
async function round([size, options]) {
  const { page, errors, calls, shot, say, lastReply, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: size === "german" ? { "athena.language.v1": "de" } : {} });
  const touch = !!options.isMobile, on = part => `#writer [data-wr=${part}]`, rest = (ms = 200) => page.waitForTimeout(ms), press = async part => { await page.evaluate(sel => document.querySelector(sel).scrollIntoView({ block: "nearest", inline: "center" }), on(part)); await (touch ? page.tap(on(part)) : page.click(on(part))); await rest(); };
  const told = words => page.waitForFunction(words => new RegExp(words).test(document.querySelector("#writer [data-wr=said]").textContent), words.source, { timeout: 6000 }).catch(async () => assert.match(await page.textContent(on("said")), words));
  const paper = () => page.evaluate(() => [...document.querySelectorAll("#writer .docx-paragraph-fragment")].map(node => node.textContent).join("\n")), holds = async want => { for (let go = 0; go < 30; go++) { if (want.test(await paper())) return; await rest(100); } assert.match(await paper(), want, size); };
  const spot = words => page.evaluate(words => { const walk = document.createTreeWalker(document.querySelector("#writer .docx-pages"), 4); for (let node; (node = walk.nextNode());) { const at = node.data.indexOf(words); if (at < 0) continue; const range = document.createRange(); range.setStart(node, at); range.setEnd(node, at + words.length); const box = range.getBoundingClientRect(); return [box.x, box.y + box.height / 2, box.width]; } return null; }, words);
  const into = async words => { const at = await spot(words); assert.ok(at, `${size}: "${words}" is on the page`); await (touch ? page.touchscreen.tap(at[0] + 1, at[1]) : page.mouse.click(at[0] + 1, at[1])); await rest(); };
  const open = async file => { await page.setInputFiles(on("file"), file); await page.waitForFunction(() => !document.querySelector("#writer").dataset.busy); await rest(400); };
  const inside = async when => {
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#writer :is(button,p,input,h3,select)")].filter(node => { const box = node.getBoundingClientRect(); return box.width && node.checkVisibility() && !node.closest(".wr-tools,.wr-more,.wr-stage") && (box.left < -1 || box.right > innerWidth + 1); }).map(node => node.dataset.wr ?? node.textContent)), [], `${size} ${when}: nothing hangs over the edge`);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#writer button")].filter(node => { const box = node.getBoundingClientRect(); return node.checkVisibility() && !node.closest(".wr-stage") && box.width && (box.height < 43.5 || node.scrollWidth > node.clientWidth + 1); }).map(node => node.dataset.wr ?? node.textContent)), [], `${size} ${when}: buttons are large enough and hold their words`);
  };
  if (size === "german") { await openAbility(page, "nav-writer"); await page.waitForSelector("#writer[open]"); await inside("start"); await shot("german-start"); await press("letter"); await holds(/Liebe/); await press("ask"); await inside("letter"); await shot("german-letter"); assert.deepEqual(errors, []); await context.close(); console.log(size, "passes"); return; }
  await say("open a word file"); await page.waitForSelector("#writer[open]"); assert.match(await lastReply(), /^Choose your Word file/); await rest(400); await inside("start"); await shot(`${size}-start`);
  await open({ name: "broken.docx", mimeType: "", buffer: Buffer.from("no document at all") }); await told(/could not be opened/); await open({ name: "torn.docx", mimeType: "", buffer: DOCX.buffer.subarray(0, 3000) }); await told(/could not be opened/); await open({ name: "old.doc", mimeType: "", buffer: Buffer.from([1]) }); await told(/end in \.docx/); await open({ name: "locked.docx", mimeType: "", buffer: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 1]) }); await told(/password/);
  await open(DOCX); await holds(/12 Harbor Street/); assert.equal(await page.textContent(on("title")), "Lease"); await inside("open"); await shot(`${size}-open`);
  assert.ok(await page.evaluate(() => { const picture = document.querySelector("#writer .docx-page img, #writer .docx-page image"); return picture && (picture.naturalWidth ?? 1) > 0; }), "the picture is shown"); assert.match(await page.textContent(on("pages")), /^Page 1 of [4-9]$/);
  if (touch) assert.ok(await page.evaluate(() => { const words = [...document.querySelectorAll("#writer .docx-page-content")][0].getBoundingClientRect(), stage = document.querySelector("#writer .wr-stage").getBoundingClientRect(); return words.left >= stage.left - 1 && words.right <= stage.right + 1 && words.width > stage.width * .85; }), "the words fill the phone, without the empty edges");
  if (touch) {
    // WRITER-PHONE-1: words of normal size that wrap at the phone's edge, and the page as it is on paper one tap away.
    const letters = () => page.evaluate(() => { const walk = document.createTreeWalker(document.querySelector("#writer .docx-pages"), 4); for (let node; (node = walk.nextNode());) if (/landlord/.test(node.data)) { const range = document.createRange(); range.selectNodeContents(node); return range.getClientRects()[0].height; } }), over = () => page.evaluate(() => { const stage = document.querySelector("#writer .wr-stage"); return stage.scrollWidth - stage.clientWidth; });
    const large = await letters(); assert.ok(large >= 16, `${size}: lines are ${large} pixels high`); assert.ok(await over() <= 1, "nothing runs off the screen"); assert.equal(await page.isVisible(on("pages")), false, "no page numbers that are not those of the paper");
    await press("nearer"); assert.ok(await letters() > large * 1.1); assert.ok(await over() <= 1, "larger words wrap too"); await press("farther");
    await press("asPage"); assert.ok(await letters() < large * .7); assert.match(await page.textContent(on("pages")), /^Page 1 of [4-9]$/); assert.equal(await page.textContent(on("asPage")), "Large words"); await inside("as a page"); await shot(`${size}-page`); await press("asPage"); assert.ok(Math.abs(await letters() - large) < 1);
  }
  // Typing, a style, a list, undone and redone.
  await into("tenant"); await page.keyboard.press("Home"); await page.keyboard.type("Hello. "); await holds(/Hello\. The tenant/); await press("undo"); await holds(/(?<!Hello\. )The tenant/); await press("redo"); await holds(/Hello\. The tenant/);
  await page.selectOption(on("style"), { label: "Smaller heading" }); await rest(); assert.equal(await page.evaluate(() => document.querySelector("#writer [data-wr=style]").selectedOptions[0].textContent), "Smaller heading"); await press("center"); assert.equal(await page.getAttribute(on("center"), "aria-pressed"), "true"); await press("bullet"); assert.equal(await page.getAttribute(on("bullet"), "aria-pressed"), "true"); for (let go = 0; go < 3; go++) await press("undo"); assert.equal(await page.getAttribute(on("bullet"), "aria-pressed"), "false");
  // Her wording for the paragraph the caret is in: shown first, then put in.
  await into("Pets"); await press("ask"); assert.match(await page.textContent(on("quoted")), /^“Pets is allowed if they is small\.”$/); await inside("ask"); await (touch ? page.tap("#writer [data-way=fix]") : page.click("#writer [data-way=fix]")); await page.waitForSelector(`${on("offer")}:not([hidden])`); assert.equal(await page.textContent(on("fresh")), "Pets are allowed if they are small."); assert.match(await paper(), /Pets is allowed/, "nothing changes before the owner says so"); await inside("offer"); await shot(`${size}-ask`);
  await press("use"); await holds(/Pets are allowed if they are small\./); await press("undo"); await holds(/Pets is allowed/); await press("redo"); await holds(/Pets are allowed/); await press("ask");
  // In a table the buttons for it are there; a link asks before it opens.
  await into("Water"); await page.waitForSelector(`${on("inTable")}:not([hidden])`); await press("rowBelow"); await page.keyboard.type("Heating"); await holds(/Heating/); await inside("table"); await shot(`${size}-table`);
  await into("our "); if (!touch) { await told(/^https:\/\/example\.com\/rules$/); assert.ok(await page.isVisible(on("follow"))); }
  await press("more"); await inside("more"); await press("more"); await press("nearer"); await press("farther"); assert.match(await page.textContent(on("zoom")), /^\d+%$/);
  if (!touch) {
    await page.evaluate(() => { window.print = () => { window.printed = [...document.querySelectorAll("#print-sheet .docx-page")].map(node => node.textContent); }; }); await press("print"); await page.waitForFunction(() => window.printed, null, { timeout: 20000 }); const pages = await page.evaluate(() => window.printed), total = Number(/of (\d+)/.exec(await page.textContent(on("pages")))[1]);
    assert.equal(pages.length, total, "every page goes to the paper"); assert.ok(pages.some(text => text.includes("Rule 120.")), "the last one too"); if (size === "pc") await page.pdf({ path: resolve(folder, "print.pdf"), preferCSSPageSize: true, printBackground: true }); await page.evaluate(() => dispatchEvent(new Event("afterprint")));
  }
  // Saved, and read back by the reader of the chat: what was changed is in it, and what was not is still there.
  await press("save"); await told(/Saved as a Word file/); const file = saved.at(-1); assert.equal(file.name, "Lease.docx"); const bytes = new Uint8Array(Buffer.from(file.data, "base64")), read = (await readDocument("Lease.docx", bytes)).parts.map(({ text }) => text).join("\n"); assert.match(read, /Hello\. The tenant/); assert.match(read, /Pets are allowed/); assert.match(read, /Heating/); assert.match(read, /Rule 120/); assert.match(Buffer.from(bytes).toString("latin1"), /word\/media\/|word\/header/);
  const sizes = data => { const part = listZip(new Uint8Array(data)).find(({ name }) => name === "word/document.xml"); return (part.method ? inflateRawSync(part.data) : Buffer.from(part.data)).toString().match(/<w:(?:pgSz|pgMar|gridCol|ind|cols)\b[^>]*>|<wp:extent[^>]*>/g).map(tag => [...tag.matchAll(/[\w:]+(?:="[^"]*")?/g)].map(([part]) => part).sort().join(" ")); }; assert.deepEqual(sizes(bytes), sizes(DOCX.buffer), `${size}: the page, the table and the picture in the file keep their sizes`);
  if (touch) {
    // A word too long for the phone is not cut: the table reaches out, and the next document knows nothing of it.
    const over = () => page.evaluate(() => { const stage = document.querySelector("#writer .wr-stage"); return stage.scrollWidth - stage.clientWidth; });
    await into("Water"); await page.keyboard.insertText("Donaudampfschifffahrtsgesellschaftskapitaensmuetze"); await rest(600); assert.ok(await over() > 40, `${size}: the wide table can be pushed aside`); await open(DOCX); await holds(/12 Harbor Street/); assert.ok(await over() <= 1, `${size}: a new document starts at the phone's width`);
  }
  // Another one, and back; then a restart.
  await press("other"); await inside("again"); assert.match(await page.textContent(on("goon")), /Lease/); await press("letter"); await holds(/Dear \[name\],/); await inside("letter"); await shot(`${size}-letter`); await press("other"); assert.match(await page.textContent(on("back")), /Lease/); await press("goon"); await rest(1600); await press("close"); await page.reload(); await rest(1200);
  await say("open my word document"); await page.waitForSelector("#writer[open]"); await page.waitForSelector(on("goon")); await press("goon"); await holds(/Dear \[name\],/);
  assert.deepEqual(calls.map(([command]) => command).filter(command => /fetch|web_|page_open/.test(command)), []); assert.deepEqual(errors, []); await context.close(); console.log(size, "passes");
}
try { const list = SIZES.filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size)); for (let at = 0; at < list.length; at += 3) await Promise.all(list.slice(at, at + 3).map(round)); console.log(`Writer: passes, pictures in ${folder}`); } finally { await app.close(); }
process.exit(0);
