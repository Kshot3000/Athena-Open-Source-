// LATER-WORDS-1 browser proof: in another language the closed pages of index.html wait, and no English shows when one opens at once.
// Usage: NODE_PATH=$(npm root -g) node tests/later-words-browser.mjs <outdir>
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/later-words", { native: command => { if (command === "pack_list") return []; throw new Error("Not in this stand-in"); } });
const { page, errors } = await app.open({ ...DESKTOP, reducedMotion: "reduce" }, { storage: { "athena.language.v1": "de" } });
await page.reload(); await page.waitForFunction(() => document.documentElement.lang === "de");
const title = id => page.evaluate(id => document.querySelector(`#${id} h2`).textContent, id), kids = await page.evaluate(() => document.getElementById("nav-kids").getAttribute("aria-controls"));
assert.equal(await title(kids), "Kids' corner", "a closed page waits");
assert.equal(await page.evaluate(async id => { const dialog = document.getElementById(id); dialog.showModal(); await new Promise(done => requestAnimationFrame(done)); const words = dialog.querySelector("h2").textContent; dialog.close(); return words; }, kids), "Kinderecke", "it is German before it is drawn");
const habits = await page.evaluate(() => document.getElementById("nav-habits").getAttribute("aria-controls"));
await page.waitForFunction(id => document.querySelector(`#${id} h2`).textContent === "Gewohnheiten", habits, { timeout: 15_000 });
assert.deepEqual(errors, []); await app.close();
console.log("The closed pages wait for their words, and have them before they are seen.");
