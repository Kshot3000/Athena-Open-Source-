// KEEP-WORK-1: a poster, a card and a collage, with their photos, after the phone has closed the app.
// node tests/kept-work-browser.mjs <folder for pictures>
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/kept-work", { answer: () => "Gladly." });
const { page, shot, errors } = await app.open({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, reducedMotion: "reduce", userAgent: "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36" });
const press = id => page.evaluate(id => document.getElementById(id).click(), id), open = async name => { await press(`nav-${name}`); await page.waitForSelector(`#${name}[open]`); }, close = name => page.evaluate(name => document.getElementById(name).close(), name);
const picture = async color => ({ name: `${color}.png`, mimeType: "image/png", buffer: Buffer.from(await page.evaluate(color => { const sheet = document.createElement("canvas"); sheet.width = 600; sheet.height = 400; const c = sheet.getContext("2d"); c.fillStyle = color; c.fillRect(0, 0, 600, 400); return sheet.toDataURL().split(",")[1]; }, color), "base64") });
/** How much of a canvas in `root` has this color, in hundredths. */
const share = (root, rgb) => page.evaluate(([root, rgb]) => Math.max(...[...document.querySelectorAll(`${root} canvas`)].filter(sheet => sheet.width && sheet.checkVisibility()).map(sheet => { const { data } = sheet.getContext("2d").getImageData(0, 0, sheet.width, sheet.height); let hits = 0, all = 0; for (let at = 0; at < data.length; at += 64) { all++; if (rgb.every((part, by) => Math.abs(data[at + by] - part) < 12)) hits++; } return Math.round(100 * hits / all); })), [root, rgb]);
const until = async (act, why) => { for (let at = 0; at < 60; at++) { if (await act()) return; await page.waitForTimeout(150); } assert.fail(why); };
const RED = [255, 0, 0], BLUE = [0, 0, 255], LIME = [0, 255, 0];

await open("poster"); await page.click('#poster [data-design="caption"]'); await page.setInputFiles('#poster [data-ps="file"]', await picture("red"));
await page.fill("#poster textarea", "Yard sale on Saturday"); await until(async () => await share("#poster", RED) > 20, "the photo is on the poster"); await close("poster");
await open("cards"); await page.fill('#cards [data-gc="name"]', "Grandma Rose"); await page.setInputFiles('#cards [data-gc="file"]', await picture("blue")); await until(async () => await share("#cards", BLUE) > 5, "the photo is on the card"); await close("cards");
await open("collage"); await page.setInputFiles('#collage [data-clg="files"]', [await picture("lime"), await picture("blue")]); await until(async () => await share("#collage", LIME) > 15, "two photos in the collage"); await page.fill('#collage [data-clg="words"]', "Summer"); await close("collage");

await page.reload(); await page.waitForTimeout(1500);
await open("poster"); assert.equal(await page.inputValue("#poster textarea"), "Yard sale on Saturday"); await until(async () => await share("#poster", RED) > 20, "the poster has its photo again"); await shot("poster"); await close("poster");
await open("cards"); assert.equal(await page.inputValue('#cards [data-gc="name"]'), "Grandma Rose"); await until(async () => await share("#cards", BLUE) > 5, "the card has its photo again"); await shot("cards"); await close("cards");
await open("collage"); await until(async () => await share("#collage", LIME) > 15 && await share("#collage", BLUE) > 15, "the collage has both photos again"); assert.equal(await page.inputValue('#collage [data-clg="words"]'), "Summer"); await shot("collage"); await close("collage");

// It stands on the Privacy page and goes when it is deleted there, with its photos.
await open("privacy"); const rows = await page.evaluate(() => document.querySelector("#privacy").textContent); for (const words of ["The poster you are making", "The greeting card you are making", "The collage you are making"]) assert.ok(rows.includes(words), words);
await shot("privacy"); await close("privacy");
const left = () => page.evaluate(() => new Promise((done, failed) => { const asked = indexedDB.open("athena-work"); asked.onerror = failed; asked.onsuccess = () => { const all = asked.result.transaction("files").objectStore("files").getAllKeys(); all.onsuccess = () => done(all.result.length); }; }));
assert.equal(await left(), 4);
await open("privacy");
for (const words of ["The poster you are making", "The greeting card you are making", "The collage you are making"]) for (const name of [/^Delete:/, /^Delete for good:/]) await page.locator("#privacy li,#privacy .privacy-row").filter({ hasText: words }).last().getByRole("button", { name }).click();
await until(async () => await left() === 0, "the photos are gone too"); await close("privacy");
await open("poster"); assert.ok(await page.isVisible('#poster [data-design="caption"]'), "the choice of designs again"); await close("poster");
await page.reload(); await page.waitForTimeout(1200); assert.equal(await left(), 0);
assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(key => /poster|cards|collage/.test(key))), []);
await open("cards"); assert.equal(await page.inputValue('#cards [data-gc="name"]'), ""); await close("cards");
assert.deepEqual(errors, []);
await app.close();
console.log("kept-work: ok");
