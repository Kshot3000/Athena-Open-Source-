// KEEP-WORK-1: a workout and a photo in the middle of being changed, after the phone has closed the app.
// node tests/kept-going-browser.mjs <folder for pictures>
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/kept-going", { answer: () => "Gladly." });
const { page, shot, errors } = await app.open({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, reducedMotion: "reduce", userAgent: "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36" }, { init: () => { const ahead = Number(sessionStorage.getItem("later") ?? 0), now = Date.now.bind(Date); Date.now = () => now() + ahead; } });
const press = id => page.evaluate(id => document.getElementById(id).click(), id), again = async () => { await page.reload(); await page.waitForTimeout(1300); }, stored = key => page.evaluate(key => localStorage.getItem(key), key);
const until = async (act, why) => { for (let at = 0; at < 60; at++) { if (await act()) return; await page.waitForTimeout(150); } assert.fail(why); };
const later = hours => page.evaluate(ms => sessionStorage.setItem("later", String(ms)), hours * 3_600_000);

// A workout: the same move, standing still until "Go on" is pressed.
const part = name => `#workout [data-workout=${name}]`, text = name => page.textContent(part(name)), openWorkout = async () => { await press("nav-workout"); await page.waitForSelector("#workout[open]"); await page.waitForTimeout(400); };
await openWorkout(); await page.click("#workout [data-kind=gentle]"); await page.click(part("start")); await page.click(part("skip")); await page.click(part("skip")); await page.waitForTimeout(1200);
const was = [await text("name"), await text("when")]; assert.ok(was[0]);
await again(); await openWorkout(); assert.equal(await page.getAttribute("#workout", "data-at"), "go"); assert.deepEqual([await text("name"), await text("when")], was); assert.equal(await text("pause"), "Go on"); await shot("workout");
const left = await text("left"); await page.waitForTimeout(1500); assert.equal(await text("left"), left, "it waits"); await page.click(part("pause")); await page.waitForTimeout(1500); assert.notEqual(await text("left"), left, "it goes on"); assert.equal(await text("pause"), "Pause");
// Ended by hand it does not come back, and neither does yesterday's.
await page.click(part("stop")); await page.click(part("close")); assert.equal(await stored("athena.workout.v1"), null);
await again(); await openWorkout(); assert.equal(await page.getAttribute("#workout", "data-at"), "pick"); await page.click(part("start")); await page.waitForTimeout(700); await later(3); await again(); await openWorkout(); assert.equal(await page.getAttribute("#workout", "data-at"), "pick"); assert.equal(await stored("athena.workout.v1"), null); await page.click(part("close")); await later(0);

// A photo: its crop, its light, its words, and the photo itself.
const picture = async color => ({ name: `${color}.png`, mimeType: "image/png", buffer: Buffer.from(await page.evaluate(color => { const sheet = document.createElement("canvas"); sheet.width = 900; sheet.height = 600; const c = sheet.getContext("2d"); c.fillStyle = color; c.fillRect(0, 0, 900, 600); return sheet.toDataURL().split(",")[1]; }, color), "base64") });
const openPhotos = async () => { await press("nav-photos"); await page.waitForSelector("#photo-dialog[open]"); }, changing = () => page.isVisible("#photo-fix"), files = () => page.evaluate(() => new Promise((done, failed) => { const asked = indexedDB.open("athena-work"); asked.onerror = failed; asked.onsuccess = () => { const all = asked.result.transaction("files").objectStore("files").getAllKeys(); all.onsuccess = () => done(all.result.length); }; }));
const slide = value => page.evaluate(value => { const slider = document.getElementById("photo-light"); slider.value = value; slider.dispatchEvent(new Event("input", { bubbles: true })); slider.dispatchEvent(new Event("change", { bubbles: true })); }, value), look = () => page.evaluate(() => ({ light: document.getElementById("photo-light").value, words: document.getElementById("photo-words-text").value, shape: document.querySelector("#photo-shapes [aria-pressed=true]").dataset.shape, box: document.getElementById("photo-crop-box").getAttribute("style"), name: document.getElementById("photo-name").textContent }));
await openPhotos(); await page.setInputFiles("#photo-files", [await picture("green"), await picture("navy")]); await page.waitForSelector("#photo-change", { state: "visible" }); await page.waitForTimeout(500); await page.click("#photo-next"); await page.waitForTimeout(600); await page.click("#photo-rotate"); await page.click("#photo-change"); await until(changing, "it can be changed");
await page.waitForTimeout(700); assert.equal(await stored("athena.photo.v1"), null, "a photo that is only looked at is not kept");
await page.click('#photo-shapes [data-shape="1:1"]'); await slide(25); await page.fill("#photo-words-text", "Lake house"); await page.waitForTimeout(700); const before = await look(); assert.equal(before.name, "navy.png"); assert.equal(await files(), 1);
await again(); await openPhotos(); await until(changing, "the photo is back"); await page.waitForTimeout(500); assert.deepEqual(await look(), before); assert.ok(await page.evaluate(() => { const sheet = document.getElementById("photo-preview"); return sheet.height > sheet.width; }), "turned as it was"); await shot("photo");
// Privacy names it. Another wish comes first, and it is still there afterwards.
assert.ok((await page.evaluate(() => { document.getElementById("photo-dialog").close(); return true; }))); await page.waitForTimeout(300); assert.equal(await stored("athena.photo.v1"), null, "closed by hand it is let go of"); await until(async () => await files() === 0, "and so is the photo");
await openPhotos(); await page.waitForTimeout(500); assert.equal(await changing(), false); await page.setInputFiles("#photo-files", await picture("green")); await page.waitForSelector("#photo-change", { state: "visible" }); await page.waitForTimeout(400); await page.click("#photo-change"); await until(changing, "it can be changed"); await slide(-20); await page.waitForTimeout(700);
await again(); await press("nav-privacy"); await page.waitForSelector("#privacy[open]"); await page.waitForTimeout(300); assert.match(await page.textContent("#privacy"), /The photo you are changing/); for (const name of [/^Delete:/, /^Delete for good:/]) await page.locator("#privacy li,#privacy .privacy-row").filter({ hasText: "The photo you are changing" }).last().getByRole("button", { name }).click();
await until(async () => await files() === 0, "deleted with its photo"); await page.evaluate(() => document.getElementById("privacy").close()); await openPhotos(); await page.waitForTimeout(500); assert.equal(await changing(), false); assert.equal(await stored("athena.photo.v1"), null);
assert.deepEqual(errors, []);
await app.close();
console.log("kept-going: ok");
