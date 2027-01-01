// PICK-1 browser proof: a list of choices opens as one of the app's own cards, stays inside the window,
// shows which one is chosen, and is still worked by keys.
// Usage: NODE_PATH=$(npm root -g) node tests/pick-browser.mjs [output folder]
import assert from "node:assert/strict";
import { join } from "node:path";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
const folder = process.argv[2] ?? "/tmp/pick", app = await launch(folder, { answer: () => "Yes." });
await Promise.all([["pc", DESKTOP], ["phone", PHONE]].map(async ([label, options]) => {
  const { page, errors } = await app.open({ reducedMotion: "reduce", ...options }, { storage: { "athena.tour": "done" } }); await page.waitForTimeout(1200);
  await page.evaluate(() => document.getElementById("nav-translate").click()); const list = page.locator("#translate-language-0"); await list.waitFor(); await page.waitForTimeout(1500);
  const was = await list.inputValue(); await list.click(); await page.waitForTimeout(400);
  const seen = await list.evaluate(node => { const box = node.selectedOptions[0].getBoundingClientRect(), all = [...node.options].map(one => one.getBoundingClientRect()).filter(one => one.height > 0), card = getComputedStyle(node, "::picker(select)"); return { open: node.matches(":open"), look: getComputedStyle(node).appearance, tall: Math.min(...all.map(one => one.height)), left: Math.min(...all.map(one => one.left)), right: Math.max(...all.map(one => one.right)), wide: innerWidth, lit: getComputedStyle(node.selectedOptions[0]).backgroundImage, back: card.backgroundImage, box: box.height }; });
  await page.screenshot({ path: join(folder, `${label}-open.png`) });
  assert.ok(seen.open, label); assert.equal(seen.look, "base-select"); assert.ok(seen.tall >= 43.5, `${label}: ${seen.tall}`); assert.ok(seen.left >= 0 && seen.right <= seen.wide, `${label}: inside the window`); assert.match(seen.lit, /gradient/); assert.match(seen.back, /gradient/);
  await page.keyboard.press("ArrowDown"); await page.keyboard.press("Enter"); await page.waitForTimeout(200);
  assert.equal(await list.evaluate(node => node.matches(":open")), false); assert.notEqual(await list.inputValue(), was, "the next one is chosen by keys");
  // UNFOLD-1: and what stands under "More" unfolds (slowed down here, for a busy machine): half way it is smaller than at the end, closed it is gone.
  await page.emulateMedia({ reducedMotion: "no-preference" }); await page.reload(); await page.waitForTimeout(1500);
  const fold = await page.evaluate(async () => { const box = document.querySelector("#diagnostics-technical"), dialog = box.closest("dialog"), wait = ms => new Promise(done => setTimeout(done, ms)), tall = () => box.getBoundingClientRect().height; document.documentElement.dataset.motion = "running"; document.documentElement.style.setProperty("--a-calm", "1.5s linear"); box.hidden = false; box.querySelector("pre").textContent = "one\n".repeat(12); dialog.showModal(); const shut = tall(); box.open = true; const way = []; for (let n = 0; n < 12; n++) { await wait(60); way.push(tall()); } await wait(1700); const open = tall(); box.open = false; await wait(1900); return { shut, way, open, again: tall() }; });
  assert.ok(fold.open > fold.shut + 100, label); assert.ok(fold.way.some(one => one > fold.shut + 2 && one < fold.open - 2), `${label}: on the way ${fold.way}`); assert.ok(Math.abs(fold.again - fold.shut) < 1);
  assert.deepEqual(errors, [], label); console.log(`${label}: ok`);
}));
process.exit(0);
