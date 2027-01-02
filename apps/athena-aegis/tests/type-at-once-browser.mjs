// TYPE-AT-ONCE-1: after the start, after leaving a page in every way, and on a tab, the first letter typed stands in
// the Ask bar. Fields keep their letters, the space bar presses the marked button. About 15 s.
import assert from "node:assert/strict";
import { launch, DESKTOP } from "./view-harness.mjs";
const app = await launch("/tmp/type-at-once", { answer: () => "Sure." });
try {
  const { page, errors } = await app.open({ ...DESKTOP, reducedMotion: "reduce" });
  await page.waitForTimeout(1500);
  const value = () => page.inputValue("#prompt"), clear = () => page.fill("#prompt", "");
  const typed = async when => { await page.keyboard.type("hello"); assert.equal(await value(), "hello", when); await clear(); };
  const lists = async () => { await page.fill("#prompt", "open my lists"); await page.press("#prompt", "Enter"); await page.waitForSelector("#lists[open]"); await page.waitForTimeout(500); };
  const gone = async () => { await page.waitForFunction(() => !document.querySelector("#lists[open]")); await page.waitForTimeout(150); };
  await typed("right after the start");
  await lists(); await page.keyboard.press("Escape"); await gone(); await typed("after Escape");
  await lists(); await page.locator("#lists-name").click(); await page.keyboard.press("Escape"); await gone(); await typed("after a click on plain words in the page, and Escape");
  await lists(); await page.locator("#lists [data-frame=back]").click(); await gone(); await typed("after Back to chat");
  const day = page.locator('.oly-tab[data-group="day"]');
  await day.click(); await page.waitForTimeout(500); await page.evaluate(() => document.activeElement.blur()); await typed("on a tab");
  await page.locator("#nav-lists").click(); await page.waitForSelector("#lists[open]"); await page.waitForTimeout(500);
  await page.keyboard.type("x"); assert.equal(await value(), "", "a page that is open keeps the keyboard");
  await page.locator("#lists [data-frame=back]").click(); await gone(); await typed("after Back from a card");
  await day.focus(); await page.keyboard.press("Space"); assert.equal(await value(), "", "the space bar presses what is marked");
  await page.keyboard.press("Control+k"); await page.waitForTimeout(300); await page.keyboard.type("lists");
  assert.equal(await page.inputValue("#oly-search"), "lists", "Find keeps its letters"); assert.equal(await value(), "");
  assert.deepEqual(errors, []);
  console.log("Typing at once proof passed");
} finally { await app.close(); }
process.exit(0);
