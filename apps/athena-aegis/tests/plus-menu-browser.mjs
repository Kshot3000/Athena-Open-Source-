// PLUS-1 browser proof: the + menu beside the Ask bar says what each thing is
// for, works with the keyboard, and shows only what can be used now.
// Usage: NODE_PATH=$(npm root -g) node tests/plus-menu-browser.mjs [folder]
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/plus-menu");
const rows = page => page.$$eval(".oly-more-list button", all => all.filter(button => button.checkVisibility()).map(button => button.querySelector("strong").textContent));
const FULL = ["Ask about a photo", "Ask about a document", "Look at my screen", "Share a folder", "Share a folder for writing", "Add text", "Add skill", "Change her brain"];
try {
  for (const [name, device, status, wanted] of [["pc", { viewport: { width: 1396, height: 889 } }, { vision: true }, FULL], ["low", { viewport: { width: 1000, height: 560 } }, { vision: true }, FULL], ["large", { viewport: { width: 2560, height: 1369 } }, {}, ["Photos", "Ask about a document", ...FULL.slice(3)]], ["phone", PHONE, {}, ["Photos", "Ask about a document", "Add text", "Add skill", "Change her brain"]]]) {
    const { page, errors, shot, context } = await app.open({ ...device, reducedMotion: "reduce" }, { status });
    const summary = page.locator("#oly-more > summary"), active = () => page.evaluate(() => document.activeElement.querySelector("strong")?.textContent ?? document.activeElement.getAttribute("aria-label"));
    await summary.focus(); await page.keyboard.press("Enter"); assert.deepEqual(await rows(page), wanted, name); await shot(name);
    assert.equal(await page.locator(".oly-more-list button:visible:not(:has(small)),.oly-more-list button:visible:not(:has(svg,.oly-sign))").count(), 0, "a sign and a line for each");
    const box = await page.locator(".oly-more-list").boundingBox(); assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= device.viewport.width, `${name}: in the window`); assert.deepEqual(await tooWide(page, ".oly-more-list *"), []);
    await page.keyboard.press("ArrowDown"); assert.equal(await active(), wanted[0]); await page.keyboard.press("ArrowUp"); assert.equal(await active(), wanted.at(-1)); await page.keyboard.press("ArrowDown"); assert.equal(await active(), wanted[0]);
    await page.keyboard.press("Escape"); assert.equal(await active(), "Add something"); assert.deepEqual(await rows(page), []);
    // With words in the Ask bar there is something to clear.
    await page.fill("#prompt", "a few words"); await summary.click(); assert.equal((await rows(page)).at(-1), "Clear draft"); await page.locator("#clear-prompt").click(); assert.equal(await page.inputValue("#prompt"), ""); assert.deepEqual(await rows(page), [], "it closes after a choice");
    // DRAFT-BACK-1: a slip of the finger costs nothing.
    await summary.click(); assert.equal((await rows(page)).at(-1), "Bring the draft back"); await page.locator("#clear-prompt").click(); assert.equal(await page.inputValue("#prompt"), "a few words");
    // Found on the test PC: with several lines typed, the list stands over the Ask bar and covers none of them.
    await page.fill("#prompt", "one\ntwo\nthree\nfour"); await summary.click();
    const [list, bar] = [await page.locator(".oly-more-list").boundingBox(), await page.locator("#composer").boundingBox()]; assert.ok(list.y + list.height <= bar.y, `${name}: the list ends above the Ask bar (${Math.round(list.y + list.height)} > ${Math.round(bar.y)})`); assert.ok(list.y >= 0, `${name}: and begins inside the window`);
    if (name === "pc") await shot("pc-lines"); await page.keyboard.press("Escape"); await page.fill("#prompt", "");
    assert.deepEqual(errors, []); await context.close();
  }
  console.log("The + menu says what each thing is for, in four window sizes and with the keyboard.");
} finally { await app.close(); }
