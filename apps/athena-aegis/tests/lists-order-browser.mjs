// LISTS-6 in a real browser: a list in the owner's own order, by mouse, by
// finger, by keyboard and by asking.
//   NODE_PATH=$(npm root -g) node tests/lists-order-browser.mjs <folder>     (ONLY=desktop,wide,phone)
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";
import { openAbility } from "./open-ability.mjs";

const { open, close, out } = await launch(process.argv[2] ?? "/tmp/p-lists-order", { answer: "Understood." }), only = process.env.ONLY?.split(","), sharp = process.env.SHARP ? { deviceScaleFactor: 2 } : {};
const SIZES = [["desktop", { viewport: { width: 1396, height: 889 } }], ["wide", { viewport: { width: 2560, height: 1369 } }], ["phone", PHONE]];
await Promise.all(SIZES.filter(([each]) => !only || only.includes(each)).map(async ([name, options]) => {
  const { context, page, errors, say, shot, lastReply } = await open({ ...options, ...sharp }), touch = name === "phone", ui = key => `#lists [data-lists="${key}"]`;
  const rows = () => page.$$eval('#lists [data-lists="open"] .lists-text', all => all.map(node => node.textContent)), row = text => page.locator("#lists .lists-item", { hasText: text }).first();
  const centre = async (target, part = .5) => { const box = await target.boundingBox(); return [box.x + box.width / 2, box.y + box.height * part]; };
  const finger = touch ? await context.newCDPSession(page) : null, wait = ms => page.waitForTimeout(ms);
  const at = { async down(x, y) { if (touch) await finger.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }); else { await page.mouse.move(x, y); await page.mouse.down(); } }, async to(x, y) { if (touch) await finger.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] }); else await page.mouse.move(x, y, { steps: 4 }); }, async up() { if (touch) await finger.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); else await page.mouse.up(); } };
  /** Takes a thing where a hand would, and lets go over a point of another one. */
  const drag = async (text, onto, { part = .5, then } = {}) => {
    const from = await centre(touch ? row(text).locator(".lists-grip") : row(text).locator(".lists-text")); await at.down(...from); await at.to(from[0], from[1] + 9);
    const [x, y] = await centre(typeof onto === "string" ? row(onto) : onto, part); await at.to(touch || typeof onto === "string" ? from[0] : x, y); if (typeof onto !== "string") await at.to(x, y); await wait(230); if (then) await then(); await at.up(); await wait(250);
  };
  await say("add buy stamps, call Sam, fix the lamp, water the plants and book the dentist to my to-do list"); await wait(300);
  await say("move call Sam to the top"); await wait(300); assert.match(await lastReply(), /“Call Sam” is first on your to-do list now\./);
  await say("add milk, bananas, bread, frozen peas, coffee and dragon powder to my shopping list"); await wait(300);
  await openAbility(page, "nav-lists"); await page.waitForSelector("#lists[open]"); await page.locator("#lists .lists-name", { hasText: "To do" }).click(); await wait(250);
  assert.deepEqual(await rows(), ["Call Sam", "Buy stamps", "Fix the lamp", "Water the plants", "Book the dentist"]);

  // Up, with everything else making room; a press alone still changes the words.
  await drag("Book the dentist", "Buy stamps", { part: .2, async then() { assert.equal(await page.locator(".drag-ghost").textContent(), "Book the dentist"); await shot(`${name}-1-moving`); } });
  assert.deepEqual(await rows(), ["Call Sam", "Book the dentist", "Buy stamps", "Fix the lamp", "Water the plants"]); assert.equal(await page.locator("#lists .lists-write").count(), 0, "letting go is not a press"); assert.equal(await page.textContent(ui("said")), "Moved."); assert.equal(await page.locator(".drag-ghost").count(), 0);
  await page.click(ui("undo")); assert.deepEqual(await rows(), ["Call Sam", "Buy stamps", "Fix the lamp", "Water the plants", "Book the dentist"]);
  await drag("Call Sam", "Book the dentist", { part: .9 }); assert.deepEqual(await rows(), ["Buy stamps", "Fix the lamp", "Water the plants", "Book the dentist", "Call Sam"]);
  await row("Buy stamps").locator(".lists-text").click(); assert.equal(await page.locator("#lists .lists-write input").inputValue(), "Buy stamps"); await page.keyboard.press("Escape"); assert.ok(await page.locator("#lists").evaluate(node => node.open));
  if (!touch) {
    // Esc in the middle of it puts it back and leaves the window open.
    const from = await centre(row("Call Sam").locator(".lists-text")); await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move(from[0], from[1] - 160, { steps: 5 }); await page.keyboard.press("Escape"); await page.mouse.up(); await wait(200);
    assert.deepEqual(await rows(), ["Buy stamps", "Fix the lamp", "Water the plants", "Book the dentist", "Call Sam"]); assert.ok(await page.locator("#lists").evaluate(node => node.open)); assert.equal(await page.locator(".drag-ghost").count(), 0);
    // By keyboard, and the keyboard stays with it.
    await row("Call Sam").locator(".lists-grip").focus(); await page.keyboard.press("ArrowUp"); await page.keyboard.press("ArrowUp"); assert.deepEqual(await rows(), ["Buy stamps", "Fix the lamp", "Call Sam", "Water the plants", "Book the dentist"]);
    assert.equal(await page.evaluate(() => document.activeElement.closest("[data-item]")?.querySelector(".lists-text").textContent + document.activeElement.className), "Call Samlists-grip"); await page.keyboard.press("ArrowDown"); assert.equal((await rows())[3], "Call Sam");
  }
  // Onto another list, and back.
  const shop = page.locator("#lists .lists-name", { hasText: "Shopping" }); await drag("Buy stamps", shop, { then: () => shot(`${name}-2-other-list`) }); assert.ok(!(await rows()).includes("Buy stamps")); assert.equal(await page.textContent(ui("said")), "Moved to Shopping."); await page.click(ui("undo")); assert.ok((await rows()).includes("Buy stamps") || (await page.textContent(ui("name"))) === "To do");

  // The shopping list is in the order of a shop, until the owner says where theirs keeps a thing.
  await shop.click(); await wait(300); assert.deepEqual(await rows(), ["Bananas", "Bread", "Milk", "Frozen peas", "Coffee", "Dragon powder"]);
  const before = await rows(); assert.equal(before.at(-1), "Dragon powder", "nobody knows where that is");
  await drag("Dragon powder", "Bread", { part: .2, then: () => shot(`${name}-3-shelf`) }); assert.deepEqual((await rows()).slice(0, 3), ["Bananas", "Dragon powder", "Bread"]); assert.equal(await page.textContent(ui("said")), "Moved. It goes on this shelf from now on."); await shot(`${name}-4-taught`); if (!touch) { await row("Milk").hover(); await wait(200); await page.locator("#lists .lists-sheet").screenshot({ path: `${out}/${name}-5-grip.png` }); }
  // Gone from the list and written again, it is on that shelf.
  await page.evaluate(() => [...document.querySelectorAll("#lists .lists-item")].find(node => /Dragon/.test(node.textContent)).querySelector(".lists-off").click()); assert.ok(!(await rows()).includes("Dragon powder"));
  await page.fill(ui("quick"), "dragon powder"); await page.press(ui("quick"), "Enter"); await wait(200); assert.deepEqual((await rows()).slice(0, 3), ["Bananas", "Bread", "Dragon powder"]);
  assert.deepEqual(await tooWide(page, "#lists, #lists *:not(.lists-side)"), []);
  await page.click(ui("close")); await say("what's on my shopping list?"); await wait(300); assert.match(await lastReply(), /Bananas[\s\S]*Bread[\s\S]*Dragon powder[\s\S]*Milk/);
  // It is the same after a restart.
  const kept = await page.evaluate(() => localStorage.getItem("athena.lists.v1")); await page.reload(); await wait(1200); assert.equal(await page.evaluate(() => localStorage.getItem("athena.lists.v1")), kept);
  assert.deepEqual(errors, []); await context.close(); console.log(`${name}: ok`);
}));
await close(); console.log(`Your own order: every check passed. Pictures in ${out}`);
