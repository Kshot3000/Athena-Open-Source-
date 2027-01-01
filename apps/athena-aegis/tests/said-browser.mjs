// Browser proof for SAID-1: on a phone, large and small, what she says in a picture view covers neither the picture nor
// the buttons, and the card is back when she is done. In Human body her words and the buttons for the way on are both seen.
// Usage: NODE_PATH=$(npm root -g) node tests/said-browser.mjs [outdir]   (ONLY=phone or small, VIEW=solar,... for a part)
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";
import { openAbility } from "./open-ability.mjs";

const [, , folder = "/tmp/said-browser"] = process.argv, app = await launch(folder);
const SIZES = { phone: { width: 390, height: 844 }, small: { width: 360, height: 640 }, sideways: { width: 844, height: 390 } };
const VIEWS = { solar: "nav-solar", molecules: "nav-molecules", graphs: "nav-graphs", sky: "nav-sky", "body-view": "nav-body" };
const press = (page, id, words) => page.locator(`#${id} button`, { hasText: new RegExp(`^${words}$`) }).first().evaluate(node => node.click());
/** Where things are, in points from the top; null when it cannot be seen. */
const places = (page, id) => page.evaluate(id => {
  const view = document.getElementById(id), box = node => { if (!node?.checkVisibility({ visibilityProperty: true })) return null; const { top, bottom, height } = node.getBoundingClientRect(); return { top, bottom, height }; };
  const canvas = [...view.querySelectorAll("canvas")].find(node => node.checkVisibility()), card = [...view.querySelectorAll(":scope > :is(.pulse-side,.pulse-info)")].map(box).find(Boolean) ?? null;
  return { picture: box(canvas), card, caption: box(view.querySelector(":scope > .pulse-caption")), said: box(view.querySelector(".body-said")), next: [...view.querySelectorAll(".pulse-info .pulse-actions button")].map(box), foot: box(view.querySelector(":scope > .pulse-foot")) };
}, id);
const sizes = Object.entries(SIZES).filter(([name]) => !process.env.ONLY || process.env.ONLY === name), views = Object.keys(VIEWS).filter(id => !process.env.VIEW || process.env.VIEW.split(",").includes(id));
await Promise.all(sizes.map(async ([name, viewport]) => {
  const { page, errors } = await app.open({ ...PHONE, viewport, reducedMotion: "reduce" }); page.setDefaultTimeout(40_000);
  for (const id of views) {
    await openAbility(page, VIEWS[id]);
    await page.waitForFunction(id => !document.getElementById(id).hasAttribute("data-busy"), id); await page.waitForTimeout(2500);
    if (id === "body-view") {
      await press(page, id, "Follow your food"); await page.waitForFunction(() => document.querySelector(".body-count")?.textContent.startsWith("1 "));
      for (let stop = 1; stop < 4; stop++) {
        await page.waitForTimeout(400); const at = await places(page, id); if (stop === 1) await page.screenshot({ path: `${folder}/${name}-food.png` });
        assert.equal(at.caption, null, `${name}: nothing lies over the body`); if (name !== "sideways") assert.ok(at.said.top >= at.picture.bottom, `${name}: her words begin under the body`);
        for (const button of name === "sideways" ? at.next.slice(0, 2) : at.next) assert.ok(button.bottom <= at.card.bottom + 1, `${name} stop ${stop}: a button ends at ${button.bottom}, the card at ${at.card.bottom}`);
        await press(page, id, "Next"); await page.waitForFunction(stop => document.querySelector(".body-count")?.textContent.startsWith(`${stop + 1} `), stop);
      }
      await press(page, id, "Show the whole body"); await press(page, id, "Quiz me"); await page.waitForTimeout(300); assert.ok((await places(page, id)).said, `${name}: the quiz says what to find`); await press(page, id, "Stop");
    }
    await press(page, id, "Talk me through it"); await page.waitForTimeout(700); const at = await places(page, id); await page.screenshot({ path: `${folder}/${name}-${id}.png` });
    if (id === "body-view") assert.ok(at.said && !at.caption && at.next[0].bottom <= at.card.bottom + 1, `${name} ${id}`);
    else if (name === "sideways") {
      // Picture and card stand side by side there, and the list may stay beside her words.
      const faults = await page.evaluate(id => {
        const view = document.getElementById(id), words = view.querySelector(":scope > .pulse-caption"), is = words.getBoundingClientRect(), out = [];
        if (is.top < 0 || is.right > innerWidth || is.width < 200 || words.scrollHeight > words.clientHeight + 1 && getComputedStyle(words).overflowY !== "auto") out.push(`her words: ${JSON.stringify(is)}`);
        for (const node of view.querySelectorAll(":scope > :is(.pulse-side,.pulse-info,.pulse-foot), :scope > .pulse-bar > *")) {
          const other = node.getBoundingClientRect(); if (!other.width || !node.checkVisibility({ visibilityProperty: true })) continue;
          if (is.left < other.right - 1 && other.left < is.right - 1 && is.top < other.bottom - 1 && other.top < is.bottom - 1) out.push(`her words lie over ${node.className || node.tagName}`);
        }
        return out;
      }, id);
      assert.deepEqual(faults, [], `${name} ${id}`);
    } else {
      assert.equal(at.card, null, `${name} ${id}: her words stand where the card was`);
      // The sky and the universe go on behind the first few points of a card.
      assert.ok(at.caption.top >= at.picture.bottom - 6, `${name} ${id}: her words begin at ${at.caption.top}, the picture ends at ${at.picture.bottom}`);
      assert.ok(at.caption.bottom <= at.foot.top, `${name} ${id}: her words end above the buttons`);
      assert.ok(await page.evaluate(id => { const box = document.querySelector(`#${id} > .pulse-caption`); return box.scrollHeight <= box.clientHeight + 1; }, id), `${name} ${id}: her words fit`);
    }
    await press(page, id, "Stop"); await page.waitForTimeout(300); const after = await places(page, id);
    assert.ok(after.card && !after.caption && !after.said, `${name} ${id}: the card is back`);
    await page.locator(`#${id} [data-frame=back]`).click();
  }
  assert.deepEqual(errors, [], name);
}));
await app.close(); console.log("said-browser: passed");
