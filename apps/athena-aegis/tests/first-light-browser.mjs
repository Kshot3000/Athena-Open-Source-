// FIRST-LIGHT-1 browser proof: she opens, the orb lights the stars once, every
// star can be pressed meanwhile, and nobody who wants stillness sees it.
// Usage: NODE_PATH=$(npm root -g) node tests/first-light-browser.mjs [folder]
import assert from "node:assert/strict";
import { launch, PHONE } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/first-light");
// Every mark with the moment it came, and what of the stars was seen while it stood.
const init = `globalThis.marks = []; new MutationObserver(() => { const now = document.querySelector(".olympus")?.dataset.dawn ?? ""; if ((marks.at(-1)?.[0] ?? "") !== now) marks.push([now, performance.now(), [...document.querySelectorAll(".oly-orb:not([hidden]) .oly-star")].map(star => getComputedStyle(star).opacity)]); }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-dawn"] });`;
const storage = { "athena.tour": "done" }, viewport = { width: 1396, height: 889 };
const stars = page => page.evaluate(() => [...document.querySelectorAll(".oly-orb:not([hidden])")].map(orb => [orb.textContent, getComputedStyle(orb).opacity, getComputedStyle(orb.firstElementChild).opacity, getComputedStyle(orb.lastElementChild).opacity].join(" ")));
const over = page => page.waitForFunction(() => marks.length && marks.at(-1)[0] === "", null, { timeout: 20000 });
try {
  {
    const { page, errors, context } = await app.open({ viewport }, { init, storage }); await over(page); await page.waitForTimeout(700);
    const marks = await page.evaluate(() => globalThis.marks);
    assert.deepEqual(marks.map(([name]) => name).filter((name, i, all) => name !== all[i - 1]), ["dark", "light", ""]);
    assert.ok(marks[0][2].length >= 6 && marks[0][2].every(seen => seen === "0"), "no star before the orb");
    assert.ok(marks[1][1] - marks[0][1] < 2500, "it does not wait long for the orb");
    const all = await stars(page); assert.ok(all.length >= 18); assert.ok(all.every(star => star.endsWith(" 1 1 1")), all.join("|"));
    // Away and home again: no second opening.
    await page.click('.oly-tab[data-group="files"]'); await page.click('.oly-tab[data-group="chat"]'); await page.waitForTimeout(1500);
    assert.equal((await page.evaluate(() => globalThis.marks)).length, marks.length); assert.deepEqual(errors, []); await context.close();
  }
  {
    // A star is pressed at once, before it is lit.
    const { page, errors, context } = await app.open({ viewport }, { init: init + `new MutationObserver((_, eye) => { if (document.querySelector(".olympus")?.dataset.dawn) { eye.disconnect(); requestAnimationFrame(() => { const star = document.querySelector('.oly-orb[data-group="create"]').getBoundingClientRect(); document.elementFromPoint(star.x + star.width / 2, star.y + star.height / 2).closest("button").click(); }); } }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-dawn"] });`, storage });
    await page.waitForFunction(() => document.querySelector(".olympus")?.dataset.group === "create"); assert.equal(await page.evaluate(() => document.querySelector(".olympus").dataset.dawn), undefined);
    assert.deepEqual(errors, []); await context.close();
  }
  for (const [name, options] of [["still", { viewport, reducedMotion: "reduce" }], ["phone", PHONE]]) {
    const { page, errors, context } = await app.open(options, { init, storage }); await page.waitForFunction(() => document.querySelector("#oly-core").dataset.lit === "true"); await page.waitForTimeout(800);
    assert.deepEqual(await page.evaluate(() => globalThis.marks), [], name);
    if (name === "still") assert.ok((await stars(page)).every(star => star.endsWith(" 1 1 1")));
    assert.deepEqual(errors, []); await context.close();
  }
  console.log("first-light: ok");
} finally { await app.close(); }
