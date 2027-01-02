// GHOST-LINES-1, on a PC, a phone, a small one and with less motion: what stands there while her model works
// and no word has come yet, in the Workshop, the Studio, Crossword, Lessons, Flash cards and Law,
// and while the live sources answer in Right now, Markets, Sports and Email.
// Usage: NODE_PATH=$(npm root -g) [ONLY=desktop,phone,small,still] node tests/ghost-lines-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const typed = (page, field, words, send) => page.evaluate(([field, words, send]) => { const node = document.querySelector(field); node.value = words; node.dispatchEvent(new Event("input", { bubbles: true })); document.querySelector(send).click(); }, [field, words, send]);
const ASKS = [
  ["code", "#workshop", "Write me a script that renames photos"], ["slide", "#studio", "make slides about the history of coffee"], ["paper", "#studio", "write a document about solar energy for my school"], ["table", "#studio", "make a spreadsheet for a wedding budget"],
  ["board", "#crossword", "make a crossword about animals"], ["page", "#lessons", "teach me how photosynthesis works in a lesson"],
  ["deck", "#flash", "open flash cards", page => typed(page, '[data-fl="topic"]', "The history of lighthouses", '[data-fl="ask"]')],
  ["few", "#law", "what are my rights as a tenant"],
  ["rows", "#now", "open right now"], ["wave", "#markets", "open markets"], ["games", "#sports", "open sports"], ["rows", "#mail", "open email"],
];
const app = await launch(process.argv[2] ?? "/tmp/ghost-lines", { answer: () => new Promise(() => {}), native: command => { if (/now_feed|mail_accounts/.test(command)) return new Promise(() => {}); throw new Error("Not in this stand-in"); } }), only = process.env.ONLY?.split(",");
for (const [label, options] of [["desktop", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["still", { ...DESKTOP, reducedMotion: "reduce" }]].filter(([label]) => !only || only.includes(label))) {
  for (const [look, view, words, then] of ASKS.filter(([look]) => !process.env.LOOKS || process.env.LOOKS.split(",").includes(look))) {
    const { page, errors, shot, context } = await app.open(options, { storage: { "athena.sounds.v1": "off" } });
    await page.fill("#prompt", words); await page.press("#prompt", "Enter"); await page.locator(`${view}[open]`).waitFor({ timeout: 15000 }); if (then) await then(page);
    const ghost = page.locator(`${view} .ghost[data-look="${look}"]`).first(); await ghost.waitFor({ timeout: 15000 }).catch(() => { throw new Error(`${label}: no ${look} in ${view}`); });
    assert.equal(await ghost.getAttribute("aria-hidden"), "true"); assert.equal(await ghost.evaluate(node => node.textContent.trim()), "", "it says nothing");
    if (label === "still") assert.equal(await ghost.evaluate(node => node.getAnimations({ subtree: true }).length), 0, "nothing moves with less motion");
    await page.waitForTimeout(label === "still" ? 300 : 4200); await shot(`${label}-${look}${view.replace("#", "-")}`);
    assert.deepEqual(await ghost.evaluate(node => { const { left, right } = node.parentElement.getBoundingClientRect(); return [...node.children].map(each => each.getBoundingClientRect()).filter(box => box.left < Math.max(0, left) - 1 || box.right > Math.min(innerWidth, right) + 1).length; }), 0, `${label}: ${look} stays inside`); assert.deepEqual(errors, []); await context.close();
  }
}
// FIRST-LIGHT-1: a 3D page whose engine has not come yet shows its light, and one that has drawn does not.
if (!only || only.includes("desktop")) for (const [view, words, canvas] of [["#chess", "open chess", "canvas[data-chess]"], ["#solar", "open universe", "canvas[data-solar]"], ["#world", "open world", ".w-globe"]]) {
  const { page, shot, context } = await app.open(DESKTOP, { storage: { "athena.sounds.v1": "off" } }); let wait = null; const gate = new Promise(done => { wait = done; });
  await context.route(/vendor\/(three|cesium)/, async route => { await gate; await route.fallback(); }); await page.fill("#prompt", words); await page.press("#prompt", "Enter"); await page.locator(`${view}[open]`).waitFor(); await page.waitForTimeout(1500);
  const mask = () => page.evaluate(at => getComputedStyle(document.querySelector(at)).maskImage, `${view} ${canvas}`); assert.match(await mask(), /radial-gradient/, `${view} has its light`); await shot(`first-light${view.replace("#", "-")}`);
  wait(); await page.waitForFunction(at => getComputedStyle(document.querySelector(at)).maskImage === "none", `${view} ${canvas}`, { timeout: 60000 }); await context.close();
}
await app.close(); console.log("GHOST-LINES-1 proof passed");
