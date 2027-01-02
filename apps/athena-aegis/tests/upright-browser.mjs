// UPRIGHT-1 browser proof: tablets and half a window. Held upright, a tablet shows Chess, Graphs and Molecules large, with their
// cards side by side under the picture; lying down, the orb stands in the middle of the room that is left. In half a window the
// dark behind the greeting reaches over its first line, and Music's words stand under the pictures.
// Usage: NODE_PATH=$(npm root -g) node tests/upright-browser.mjs <folder for pictures>   ONLY=upright|lying|half
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { PHONE, launch } from "./view-harness.mjs";
const out = process.argv[2] ?? "/tmp/upright", only = process.env.ONLY; mkdirSync(out, { recursive: true });
const app = await launch(out, { answer: () => "Sure." }), all = [];
const box = (page, query) => page.evaluate(query => { const one = [...document.querySelectorAll(query)].find(each => each.checkVisibility()); if (!one) return null; const { left, right, top, bottom, width, height } = one.getBoundingClientRect(); return { left, right, top, bottom, width, height }; }, query);
const open = async (page, id) => { await page.evaluate(id => { for (const one of document.querySelectorAll("dialog[open]")) one.close(); document.getElementById(`nav-${id}`).click(); }, id); await page.waitForSelector("dialog[open]"); await page.waitForTimeout(1200); };

if (!only || only === "upright") for (const [width, height] of [[800, 1280], [768, 1024]]) {
  const { page, errors } = await app.open({ ...PHONE, viewport: { width, height }, reducedMotion: "reduce" }); await page.waitForTimeout(1500); all.push(errors);
  for (const id of ["chess", "graphs", "molecules"]) {
    await open(page, id); const card = await box(page, `#${id} .pulse-info`), list = await box(page, `#${id} .pulse-side`), foot = await box(page, `#${id} .pulse-foot`);
    await page.screenshot({ path: join(out, `${id}-${width}.png`) });
    assert.ok(card.top > height * .5, `${id}: the card stands under the picture (${card.top})`); assert.ok(card.bottom <= foot.top, `${id}: the card ends above the buttons`);
    if (id !== "chess") { assert.equal(Math.round(list.top), Math.round(card.top)); assert.ok(list.right < card.left, `${id}: the cards stand side by side`); assert.ok(list.width > 250 && card.width > 300); }
    await page.locator(`#${id} .view-full`).click(); await page.waitForTimeout(400); const name = await box(page, `#${id} .pulse-info`); assert.ok(name.top < 140 && name.left > width / 2, `${id}: in the full view only its name is left, at the top`);
    await page.locator(`#${id} .view-full`).click(); await page.waitForTimeout(300);
  }
  await open(page, "graphs"); await page.evaluate(() => [...document.querySelectorAll("#graphs .pulse-foot button")].find(one => one.textContent.trim() === "Talk me through it").click());
  await page.waitForFunction(() => document.querySelector("#graphs .pulse-caption")?.checkVisibility()); const said = await box(page, "#graphs .pulse-caption"), card = await box(page, "#graphs .pulse-info"); assert.ok(said.bottom <= card.top, "her words stand above the cards"); await page.context().close();
}
if (!only || only === "lying") {
  const { page, errors } = await app.open({ ...PHONE, viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" }); await page.waitForTimeout(2500); all.push(errors); await page.screenshot({ path: join(out, "lying.png") });
  const orb = await box(page, ".oly-orb, .oly-core"), menu = await box(page, "#workspace-menu"), middle = (orb.left + orb.right) / 2; assert.ok(Math.abs(middle - (menu.right + 1280) / 2) < 12, `the orb stands in the middle (${middle})`); assert.equal(await box(page, ".oly-companion"), null); await page.context().close();
}
if (!only || only === "half") {
  const { page, errors } = await app.open({ viewport: { width: 960, height: 1040 }, reducedMotion: "reduce" }); await page.waitForTimeout(2500); all.push(errors); await page.screenshot({ path: join(out, "half.png") });
  assert.ok(await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".oly-under"), "::before").top)) < -60, "the dark reaches over the greeting");
  await open(page, "music"); await page.screenshot({ path: join(out, "half-music.png") });
  assert.ok(await page.evaluate(() => [...document.querySelectorAll("#music .music-mood")].every(card => card.querySelector("strong").getBoundingClientRect().top >= card.getBoundingClientRect().top + card.clientWidth * .62)), "the words stand under the pictures"); await page.context().close();
}
assert.deepEqual(all.flat(), []); await app.close(); console.log(`Upright, lying and half${only ? ` (${only})` : ""}: passes`);
