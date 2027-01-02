// CARDS-1 browser proof: a card asked for in the chat, changed by hand, opened,
// with a photo, saved as a picture and as a sheet to fold, on a PC, a phone and
// in German. The sheet is folded by calculation: its upper half, turned round,
// must be the page with the words.
// Usage: NODE_PATH=$(npm root -g) node tests/cards-browser.mjs [folder]
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/cards"), saved = []; let closed = false;
const app = await launch(folder, { native: (command, args) => { if (command !== "save_made_file") throw new Error("Not in this stand-in"); if (closed) return null; saved.push(args); return args.name; } });
const PHOTO = fileURLToPath(new URL("../ui/assets/abilities/photos.webp", import.meta.url));
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["german", { ...PHONE, locale: "de-DE" }]].map(async ([size, options]) => {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: size === "german" ? { "athena.language.v1": "de" } : {} });
    const at = part => `#cards [data-gc=${part}]`, value = part => page.inputValue(at(part)), painted = part => page.waitForFunction(([node]) => { const canvas = document.querySelector(node); return canvas.getContext("2d").getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[3] === 255; }, [at(part)]);
    const inside = async when => {
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#cards :is(button,input,select,textarea,label,p)")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 90))), [], `${size}, ${when}: nothing past the edge`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#cards button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 || node.scrollWidth > node.clientWidth + 1); }).map(node => node.outerHTML.slice(0, 90))), [], `${size}, ${when}: buttons large enough`);
    };
    await say(size === "german" ? "mach eine Geburtstagskarte für meine Mutter" : "make a card for my mom's 70th birthday from Kim"); await page.waitForSelector("#cards[open]"); await painted("front"); await painted("inside"); await page.waitForTimeout(700); await inside("new"); await shot(`${size}-new`);
    if (size === "german") { assert.equal(await value("title"), "Alles Gute zum Geburtstag"); assert.equal(await value("name"), "Mama"); assert.match(await value("words"), /^Ich wünsche dir/); assert.equal(await page.isVisible("#cards [data-gc-tone=warm]"), false); assert.equal(await page.textContent(at("turn")), "Karte öffnen"); await page.click(at("turn")); await page.waitForTimeout(200); await shot(`${size}-open`); assert.deepEqual(errors, []); return context.close(); }
    assert.equal(await value("title"), "Happy 70th birthday"); assert.equal(await value("name"), "Mom"); assert.equal(await value("from"), "Kim"); assert.match(await value("words"), /70 years/);
    // Tones, more words, and what the owner wrote is never lost.
    const warm = await value("words"); await page.click("#cards [data-gc-tone=funny]"); assert.notEqual(await value("words"), warm); assert.equal(await page.getAttribute(at("card"), "data-open"), "true"); const funny = await value("words"); await page.click(at("another")); assert.notEqual(await value("words"), funny);
    await page.fill(at("words"), "My own words for you."); await page.click("#cards [data-gc-tone=short]"); assert.doesNotMatch(await value("words"), /My own/); await page.click(at("own")); assert.equal(await value("words"), "My own words for you."); await page.fill(at("name"), "Mama Rose"); assert.equal(await value("words"), "My own words for you.");
    await page.click(at("card")); await page.waitForTimeout(150); assert.equal(await page.getAttribute(at("card"), "data-open"), "true"); await inside("open"); await page.waitForTimeout(150); assert.deepEqual(await page.evaluate(() => { const show = document.querySelector("#cards .gc-show").getBoundingClientRect(); return ["inside", "front"].map(part => document.querySelector(`#cards [data-gc=${part}]`).getBoundingClientRect()).filter(box => box.left < show.left - 20 || box.right > show.right + 1).length; }), 0, `${size}: the open card is whole`); await page.evaluate(() => { document.querySelector("#cards").scrollTop = 0; }); await shot(`${size}-open`);
    // Another occasion brings its own front and picture, and leaves own words alone.
    await page.selectOption(at("kind"), "thanks"); assert.equal(await value("title"), "Thank you"); assert.equal(await page.getAttribute("#cards [data-design=flowers]", "aria-pressed"), "true"); assert.equal(await value("words"), "My own words for you.");
    const before = await page.evaluate(node => document.querySelector(node).toDataURL(), at("front")); await page.setInputFiles(at("file"), PHOTO); await page.waitForSelector(at("noPhoto")); await page.waitForTimeout(200); assert.notEqual(await page.evaluate(node => document.querySelector(node).toDataURL(), at("front")), before); await inside("photo"); await page.evaluate(() => { document.querySelector("#cards").scrollTop = 0; }); await shot(`${size}-photo`);
    await page.setInputFiles(at("file"), { name: "no.png", mimeType: "image/png", buffer: Buffer.from("not a picture") }); await page.waitForFunction(node => /is not a picture, whatever its name says/.test(document.querySelector(node).textContent), at("said")); assert.equal(await page.isVisible(at("noPhoto")), true, "the photo that was there stays");
    if (size === "pc" || size === "phone") {
      const save = async part => { const count = saved.length; await page.click(at(part)); while (saved.length === count) await page.waitForTimeout(50); await page.waitForFunction(node => /Saved/.test(document.querySelector(node).textContent), at("said")); const { name, data } = saved.at(-1); writeFileSync(join(folder, `${size}-${name}`), Buffer.from(data, "base64")); return saved.at(-1); };
      const picture = await save("save"), sheet = await save("print"); assert.equal(picture.name, "Card for Mama Rose.png"); assert.equal(sheet.name, "Card for Mama Rose.pdf");
      const pages = await page.evaluate(async data => { const { PDFDocument } = await (await import("./pdf-library.mjs")).pdfLibrary(), made = await PDFDocument.load(data); return made.getPages().map(one => [one.getWidth(), one.getHeight()]); }, sheet.data); assert.deepEqual(pages, [[612, 792]]);
      // Folded: what lies at (x, y) of the open card is at (W - x, H - y) of the upper left quarter.
      const off = await page.evaluate(async () => { const art = await import("./cards-art.mjs"), H = art.heightOf("letter"), card = { title: "T", name: "", words: "Only at the top\n\n\n\n\n\nline", from: "" }, small = .2, paint = (w, h, how) => { const canvas = document.createElement("canvas"); canvas.width = w * small; canvas.height = h * small; const c = canvas.getContext("2d", { willReadFrequently: true }); c.scale(small, small); how(c); return c; };
        const sheet = paint(2000, H * 2, c => art.paintSheet(c, "stars", H, card)), folded = paint(1000, H, c => { c.translate(1000, H); c.rotate(Math.PI); c.drawImage(sheet.canvas, 0, 0, 1000 * small, H * small, 0, 0, 1000, H); }), want = paint(1000, H, c => { c.fillStyle = "#fff"; c.fillRect(0, 0, 1000, H); c.translate(56, (H - H * .888) / 2); c.scale(.888, .888); art.paintInside(c, "stars", H, card); });
        const a = folded.getImageData(0, 0, 200, H * small).data, b = want.getImageData(0, 0, 200, H * small).data; let far = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 90) far++; return far / (a.length / 4); });
      assert.ok(off < .01, `the folded sheet has the words inside and upright (${off})`);
      closed = size === "pc"; if (closed) { await page.evaluate(node => { document.querySelector(node).textContent = ""; }, at("said")); await page.click(at("save")); await page.waitForTimeout(900); assert.equal(await page.textContent(at("said")), "", "nothing is claimed when the save window was closed"); closed = false; }
    }
    // Closed and opened again: the card is still there. A new request is a new card.
    await page.click(at("close")); await openAbility(page, "nav-cards"); await page.waitForSelector("#cards[open]"); assert.equal(await value("words"), "My own words for you."); await page.click(at("close"));
    if (await page.isVisible("#mobile-menu")) await page.click("#mobile-menu"); await page.click('.oly-tab[data-group="chat"]'); await say("make a get well card for Tom"); await page.waitForSelector("#cards[open]"); assert.equal(await value("title"), "Get well soon"); assert.equal(await value("name"), "Tom"); assert.equal(await value("from"), ""); assert.equal(await page.isVisible(at("noPhoto")), false); assert.equal(await page.isVisible(at("own")), false);
    // The card that is being made is kept (KEEP-WORK-1), the one before it is not.
    await page.waitForTimeout(900); assert.match(await page.evaluate(() => localStorage.getItem("athena.cards.v1")), /"Tom"/); assert.doesNotMatch(await page.evaluate(() => JSON.stringify(localStorage)), /My own words/); assert.deepEqual(errors, []); await context.close();
  }));
  console.log(`Greeting cards: every size passes, ${saved.length} files saved in ${folder}`);
} finally { await app.close(); }
