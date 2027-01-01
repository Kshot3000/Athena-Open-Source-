// KEEP-WORK-1: pages that were scanned and not saved, after the phone has closed the app.
// node tests/kept-scan-browser.mjs <folder for pictures>
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

let saves = 0;
const app = await launch(process.argv[2] ?? "/tmp/kept-scan", { native: command => { if (command === "save_made_file") { saves++; return "Scan.pdf"; } throw Error("Not in this stand-in"); } });
const { page, shot, errors, calls } = await app.open({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, reducedMotion: "reduce", userAgent: "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36" });
/** A white sheet with lines on a dark table, a little askew. */
const paper = async lines => ({ name: `${lines}.png`, mimeType: "image/png", buffer: Buffer.from(await page.evaluate(lines => { const sheet = document.createElement("canvas"); sheet.width = 1000; sheet.height = 1300; const c = sheet.getContext("2d"); c.fillStyle = "#3a2a20"; c.fillRect(0, 0, 1000, 1300); c.translate(500, 650); c.rotate(.06); c.fillStyle = "#f7f4ea"; c.fillRect(-380, -530, 760, 1060); c.fillStyle = "#222"; for (let at = 0; at < lines; at++) c.fillRect(-300, -440 + at * 60, 560 - at % 3 * 90, 16); return sheet.toDataURL().split(",")[1]; }, lines), "base64") });
const at = name => `#scan [data-scan="${name}"]`, open = async () => { await page.evaluate(() => document.getElementById("nav-scan").click()); await page.waitForSelector("#scan[open]"); }, close = () => page.evaluate(() => document.getElementById("scan").close());
const ready = () => page.waitForFunction(() => document.querySelector("#scan").dataset.state === "pages" && !document.querySelector("#scan").hasAttribute("aria-busy") && !document.querySelector("#scan [data-scan=save]").disabled);
const how = () => page.evaluate(() => ({ count: document.querySelector("#scan [data-scan=count]").textContent, look: document.querySelector("#scan [data-scan-look][aria-pressed=true]")?.dataset.scanLook, wide: document.querySelector("#scan [data-scan=sheet]").width > document.querySelector("#scan [data-scan=sheet]").height }));
const left = () => page.evaluate(() => new Promise((done, failed) => { const asked = indexedDB.open("athena-work"); asked.onerror = failed; asked.onsuccess = () => { if (!asked.result.objectStoreNames.length) return done(0); const all = asked.result.transaction("files").objectStore("files").getAllKeys(); all.onsuccess = () => done(all.result.length); }; }));

await open(); await page.setInputFiles(at("files"), [await paper(5), await paper(12)]); await page.waitForFunction(() => /2/.test(document.querySelector("#scan [data-scan=count]").textContent)); await ready();
await page.click(at("turn")); await page.waitForTimeout(700); await page.click("#scan .scan-strip button:nth-child(2)"); await page.click('#scan [data-scan-look="gray"]'); await page.waitForTimeout(900);
const second = await how(); await page.click("#scan .scan-strip button:nth-child(1)"); await page.waitForTimeout(300); const first = await how(); assert.ok(first.wide && !second.wide); assert.equal(second.look, "gray");

await page.reload(); await page.waitForTimeout(1200); await open(); await page.waitForFunction(() => /2/.test(document.querySelector("#scan [data-scan=count]").textContent)); await ready(); await page.waitForTimeout(300);
assert.deepEqual(await how(), first, "the first page, turned"); await shot("back"); await page.click("#scan .scan-strip button:nth-child(2)"); await page.waitForTimeout(300); assert.deepEqual(await how(), second, "the second in black and white"); assert.equal(await left(), 2);

// A page that comes now joins them. Once it is saved as a PDF, nothing is kept any more.
await page.setInputFiles(at("files"), [await paper(8)]); await page.waitForFunction(() => /3/.test(document.querySelector("#scan [data-scan=count]").textContent)); await ready(); await page.waitForTimeout(700); assert.equal(await left(), 3);
await page.click(at("save")); await page.waitForFunction(() => /Saved/.test(document.querySelector("#scan [data-scan=said]").textContent)).catch(error => { console.log(calls.map(([name]) => name).slice(-5)); throw error; });
await page.waitForTimeout(700); assert.equal(await left(), 0); assert.equal(await page.evaluate(() => localStorage.getItem("athena.scan.v1")), null);
await close(); await page.reload(); await page.waitForTimeout(1200); await open(); await page.waitForTimeout(500); assert.equal(await page.getAttribute("#scan", "data-state"), "none");
assert.deepEqual(errors, []);
await app.close();
console.log("kept-scan: ok");
