// WAY-UP-1 browser proof. Usage: node tests/way-up-browser.mjs [output folder]
// Inside something, a phone shows one arrow. It leads a step up, the back
// gesture does the same, and only the first page's arrow leads to the chat.
import assert from "node:assert/strict";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "way-up-captures");
const arrows = (page, id) => page.evaluate(id => [...document.querySelectorAll(`#${id} .pulse-bar :is(.view-up,[data-frame=back])`)].filter(node => node.getClientRects().length)
  .map(node => ({ up: node.matches(".view-up"), left: Math.round(node.getBoundingClientRect().left), width: Math.round(node.getBoundingClientRect().width), high: Math.round(node.getBoundingClientRect().height), drawn: !!node.querySelector("svg").getClientRects().length })), id);
// What Android's back gesture does with the window on top (phone-back.mjs).
const gesture = page => page.evaluate(async () => { const { goBack } = await import("./phone-back.mjs"); return goBack(document, { menu: () => false, home: () => false }); });

{
  const { page, errors, shot, context } = await app.open(PHONE);
  // Law, for real: its first page, a letter, and out again by arrow and by gesture.
  await openAbility(page, "nav-law"); await page.waitForSelector("#law[open]"); await page.waitForTimeout(900);
  const first = await arrows(page, "law"); assert.equal(first.length, 1); assert.equal(first[0].up, false);
  for (const way of ["arrow", "gesture"]) {
    await page.click("#law button:has-text('Check a contract')"); const inside = await arrows(page, "law");
    assert.equal(inside.length, 1, "one arrow"); assert.ok(inside[0].up && inside[0].drawn); assert.equal(inside[0].left, first[0].left, "in the same corner"); assert.ok(inside[0].width >= 44 && inside[0].high >= 44);
    if (way === "arrow") { await shot("phone-law-inside"); await page.click("#law .view-up"); } else assert.equal(await gesture(page), true);
    assert.equal(await page.evaluate(() => document.querySelector("#law").open && document.querySelector("#law").dataset.page), "home", way);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.frame), "back", "the keyboard stays on the arrow");
  }
  await gesture(page); assert.equal(await page.evaluate(() => document.querySelector("#law").open), false, "from the first page it leads to the chat");
  // The six that keep a list of what she made share one bar.
  const shared = await page.evaluate(() => [...document.querySelectorAll(".jobs .view-up")].map(node => node.closest("dialog").id)); assert.equal(shared.length, 6);
  for (const id of shared) {
    // A page's code is read when it is first opened the way an owner opens it (FAST-START-1).
    await page.evaluate(id => { const button = document.getElementById(`nav-${id}`); button.hidden = false; button.click(); }, id); await page.waitForSelector(`#${id}[open]`); await page.evaluate(id => document.getElementById(id).close(), id);
    const listed = await page.evaluate(id => { const view = document.getElementById(id); view.showModal(); view.dataset.picked = "false"; return view.open; }, id); assert.ok(listed);
    assert.deepEqual((await arrows(page, id)).map(one => one.up), [false], id);
    await page.evaluate(id => { document.getElementById(id).dataset.picked = "true"; }, id);
    const inside = await arrows(page, id); assert.deepEqual(inside.map(one => one.up), [true], id); assert.ok(inside[0].drawn && inside[0].width >= 44 && inside[0].high >= 44, id);
    assert.equal(await gesture(page), true);
    assert.deepEqual(await page.evaluate(id => { const view = document.getElementById(id); return [view.open, view.dataset.picked]; }, id), [true, "false"], `${id}: the gesture leads to the list`);
    await gesture(page); assert.equal(await page.evaluate(id => document.getElementById(id).open, id), false, id);
  }
  assert.deepEqual(errors, []); await context.close();
}
{
  // On a PC the way to the chat stays in its corner, and Law's step back stays a word.
  const { page, errors, shot, context } = await app.open(DESKTOP);
  await openAbility(page, "nav-law"); await page.waitForSelector("#law[open]"); await page.waitForTimeout(900);
  await page.click("#law button:has-text('Check a contract')"); const both = await arrows(page, "law").catch(() => null);
  assert.equal(both.length, 2); assert.equal(both.find(one => one.up).drawn, false); await shot("desktop-law-inside");
  await page.keyboard.press("Escape"); assert.equal(await page.evaluate(() => document.querySelector("#law").open), false);
  assert.deepEqual(errors, []); await context.close();
}
await app.close();
console.log(`Way up: every check passed. The captures are in ${app.out}`);
