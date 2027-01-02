// FLIGHT-1 browser proof: a star opens its view at once, the light leaves
// nothing behind, and who wants stillness gets none of it.
// Usage: NODE_PATH=$(npm root -g) node tests/flight-browser.mjs [folder]
import assert from "node:assert/strict";
import { launch, PHONE } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/flight");
const init = `globalThis.discs = []; globalThis.pictures = []; new MutationObserver(list => { for (const { addedNodes } of list) for (const node of addedNodes) if (node.classList?.contains("flight-picture")) pictures.push([parseFloat(node.lastChild.style.left), parseFloat(node.lastChild.style.top)].map(Math.round)); else if (node.className === "flight") discs.push([parseFloat(node.firstChild.style.left), parseFloat(node.firstChild.style.top)].map(Math.round)); }).observe(document, { subtree: true, childList: true });`;
const storage = { "athena.tour": "done" }, viewport = { width: 1396, height: 889 };
const star = (page, name) => page.evaluate(name => { const node = [...document.querySelectorAll(".oly-orb")].find(orb => orb.textContent === name), box = node.querySelector(".oly-star").getBoundingClientRect(), rail = document.querySelector(".sidebar").offsetWidth; node.click(); return [box.x + box.width / 2 - rail, box.y + box.height / 2].map(Math.round); }, name);
const discs = page => page.evaluate(() => globalThis.discs), near = (a, b) => assert.ok(Math.abs(a[0] - b[0]) < 3 && Math.abs(a[1] - b[1]) < 3, `${a} is not ${b}`);
const pictures = page => page.evaluate(() => globalThis.pictures);
const place = page => page.evaluate(() => { const image = document.querySelector("#nav-draw .ability-look img").getBoundingClientRect(), rail = matchMedia("(min-width:1100px)").matches ? document.querySelector(".sidebar").offsetWidth : 0; return [image.x - rail, image.y].map(Math.round); });
const calm = page => page.waitForFunction(() => !document.querySelector(".flight") && !document.querySelector(".olympus").dataset.dawn, null, { timeout: 15000 });
const back = page => page.evaluate(() => document.querySelector("dialog[data-beside] [data-frame=back]").click());
try {
  {
    const { page, errors, context } = await app.open({ viewport }, { init, storage }); await page.waitForTimeout(2500); await calm(page);
    const from = await star(page, "Whiteboard"); await page.waitForSelector("dialog.drawing[open]", { state: "attached" });
    // Under the light the view is open and takes the mouse; the menu is never covered.
    const now = await page.evaluate(() => ({ open: document.querySelector("dialog.drawing").open, top: document.elementFromPoint(800, 400).closest("dialog,.flight")?.className, tab: document.elementFromPoint(90, 153).closest(".oly-tab") !== null }));
    assert.equal(now.open, true); assert.match(now.top, /drawing/); assert.equal(now.tab, true);
    near((await discs(page))[0], from); await calm(page);
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("dialog.drawing")).opacity), "1");
    assert.equal(await page.evaluate(() => document.querySelector("dialog.drawing").getAnimations().filter(one => one.playState === "running").length), 0, "it does not come in twice");
    await back(page); near((await discs(page))[1], from); await calm(page);
    // A tab takes over: no light on a page that is not there any more.
    await star(page, "Music"); await calm(page); const before = (await discs(page)).length; await page.click('.oly-tab[data-group="files"]'); await page.waitForTimeout(300);
    assert.equal((await discs(page)).length, before); assert.equal(await page.evaluate(() => document.querySelector("dialog[open]")), null);
    // PAGE-ARRIVE-1: the orb goes behind the cards on its way up, and every card has come. In Explore they stand still.
    await page.click('.oly-tab[data-group="chat"]'); await page.waitForTimeout(1500); await page.click('.oly-tab[data-group="learn"]');
    const layers = await page.evaluate(() => ["#oly-core", ".oly-pages"].map(what => Number(getComputedStyle(document.querySelector(what)).zIndex))); assert.ok(layers[0] < layers[1], String(layers));
    await page.waitForTimeout(1500); assert.ok(await page.evaluate(() => [...document.querySelectorAll("#page-learn .oly-abilities>*")].filter(card => card.checkVisibility()).every(card => getComputedStyle(card).opacity === "1")));
    await page.click('.oly-tab[data-group="explore"]'); assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("#page-learn .oly-abilities>*")).animationName), "none");
    // CARD-FLIGHT-1: a card's own picture grows into the page, and Escape lets it fall back to its place.
    await page.click('.oly-tab[data-group="create"]'); await calm(page); await page.waitForTimeout(1500); const home = await place(page); await page.evaluate(() => document.getElementById("nav-draw").click()); await calm(page); await page.keyboard.press("Escape"); await page.waitForTimeout(100);
    const [into, out] = await pictures(page); near(into, home); near(out, home); await calm(page); assert.deepEqual(errors, []); await context.close();
  }
  for (const [name, options, more] of [["still", { viewport, reducedMotion: "reduce" }, {}], ["narrow", { viewport: { width: 1000, height: 760 } }, {}], ["phone", PHONE, {}]]) {
    const { page, errors, context } = await app.open(options, { init, storage: { ...storage, ...more } }); await page.waitForTimeout(1500);
    await page.evaluate(() => document.getElementById("nav-draw").click()); await page.waitForTimeout(700);
    assert.equal(await page.evaluate(() => document.querySelector("dialog.drawing").open), true, name); assert.deepEqual(await discs(page), [], name); assert.deepEqual(errors, []); await context.close();
  }
  // A phone has the picture too, over its whole screen, and nobody who wants stillness gets it.
  for (const still of [false, true]) {
    const { page, errors, context } = await app.open(still ? { ...PHONE, reducedMotion: "reduce" } : PHONE, { init, storage }); await page.waitForTimeout(1500);
    await page.evaluate(() => document.querySelector('.oly-tab[data-group="create"]').click()); await page.waitForTimeout(900);
    const home = await place(page); await page.evaluate(() => document.getElementById("nav-draw").click()); await page.waitForSelector("dialog.drawing[open]"); await calm(page);
    assert.equal(await page.evaluate(() => document.querySelector("dialog.drawing").contains(document.elementFromPoint(190, 300))), true);
    await page.evaluate(() => document.querySelector("dialog.drawing").close()); await calm(page);
    const seen = await pictures(page); if (still) assert.deepEqual(seen, []); else { assert.equal(seen.length, 2); for (const one of seen) near(one, home); }
    assert.deepEqual(errors, []); await context.close();
  }
  console.log("flight: ok");
} finally { await app.close(); }
