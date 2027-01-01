// COURSE-LOOK-1 browser proof. Usage: node tests/course-look-browser.mjs [output folder]
// The page of a course shows how far the owner is, what the levels are for and
// the way through the lessons, at every size. ONLY=pc or another name runs one.
import assert from "node:assert/strict";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const last = "2026-12-22T10:00:00.000Z", own = { id: "own-bees", brief: "beekeeping", name: "Beekeeping for a very small garden in the city", lessons: ["Choosing a place", "The first hive", "What bees do all day"], kind: "", code: "", tongue: "", lang: "" };
const kept = JSON.stringify({ v: 1, lessons: [], courses: { algebra: { level: "some", done: [0, 1, 3], last }, geometry: { level: "new", done: [0, 1, 2, 3, 4, 5, 6, 7], last }, "own-bees": { level: "new", done: [], last, own } } });
const SIZES = { pc: DESKTOP, wide: { viewport: { width: 2560, height: 1369 } }, window: { viewport: { width: 900, height: 700 } }, phone: PHONE, small: { ...PHONE, viewport: { width: 320, height: 568 } }, german: { ...PHONE, viewport: { width: 360, height: 740 } } };
const app = await launch(process.argv[2] ?? "course-look-captures");
await Promise.all(Object.entries(SIZES).filter(([name]) => !process.env.ONLY || process.env.ONLY.split(",").includes(name)).map(async ([label, options]) => {
  const german = label === "german", { page, errors, shot, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.lessons.v1": kept, ...(german && { "athena.language.v1": "de" }) } });
  const fits = async () => assert.deepEqual(await tooWide(page, "#lessons, #lessons .lessons-body, #lessons .lessons-body *:not(.sr-only)"), [], label);
  const pick = async (kind, i) => { await page.locator(`.lessons-${kind} button`).nth(i).click(); await page.waitForSelector(".lessons-body .lessons-page"); await page.waitForTimeout(250); await fits(); };
  // On a phone the arrow goes one step at a time (BACK-STEP-1).
  const home = async () => { for (let n = 0; n < 4 && await page.evaluate(() => document.querySelector("#lessons").dataset.page !== "welcome"); n++) { await page.evaluate(() => document.querySelector("#lessons [data-lessons=home]").click()); await page.waitForTimeout(150); } };
  await openAbility(page, "nav-lessons"); await page.waitForSelector("#lessons[open]"); await page.waitForTimeout(700);
  await pick("subjects", 0); await shot(`${label}-subject`);
  await page.locator(".lessons-courses button", { hasText: "lgebra" }).first().click(); await page.waitForSelector(".lessons-course"); await page.waitForTimeout(250); await fits(); await shot(`${label}-begun`);
  const ring = () => page.evaluate(() => Number(getComputedStyle(document.querySelector(".lessons-sign")).getPropertyValue("--done")));
  assert.equal(await ring(), 3 / 8); assert.deepEqual(await page.locator(".lessons-row button").evaluateAll(all => all.map(node => node.dataset.state)), ["done", "done", "next", "done", "later", "later", "later", "later"]);
  assert.ok(await page.isVisible("#lessons-known"), "what the levels are for is said on the page");
  assert.deepEqual(await page.locator(".lessons-course button").evaluateAll(all => all.filter(node => node.offsetHeight < 43).map(node => node.textContent)), [], `${label}: everything is large enough for a finger`);
  assert.equal(await page.evaluate(() => { const box = document.querySelector(".lessons-row b").getBoundingClientRect(), item = document.querySelector(".lessons-row li"), line = getComputedStyle(item, "::after"); return Math.abs(item.getBoundingClientRect().left + parseFloat(line.left) - 1 - (box.left + box.width / 2 - 1)) < 1.5; }), true, "the line runs through the middle of the circles");
  await page.locator(".lessons-levels button").last().click(); assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-pressed")), "true", "the keyboard stays on the level that was picked");
  await page.evaluate(() => { document.querySelector(".lessons-body").scrollTop = 9999; }); await page.waitForTimeout(150); await shot(`${label}-end`);
  await page.click(".lessons-up"); await page.waitForSelector(".lessons-courses"); assert.equal(await page.locator(".lessons-courses button").count(), 6);
  await page.locator(".lessons-courses button", { hasText: "eometr" }).click(); await page.waitForSelector(".lessons-course"); assert.equal(await ring(), 1); await fits(); await shot(`${label}-finished`);
  await home(); await page.locator(".lessons-going button", { hasText: "Beekeeping" }).click(); await page.waitForSelector(".lessons-course"); await page.waitForTimeout(150); assert.equal(await ring(), 0); assert.equal(await page.locator(".lessons-up").count(), 0); await fits(); await shot(`${label}-own`);
  await home(); await page.locator(".lessons-subjects button").nth(11).click(); await page.locator(".lessons-courses button").first().click(); await page.waitForSelector(".lessons-course"); await page.waitForTimeout(150); assert.equal(await page.locator(".lessons-known").count(), 0, "phrases have no level"); await fits(); await shot(`${label}-phrases`);
  await context.close(); assert.deepEqual(errors, []);
}));
await app.close();
console.log(`Course pages: every check passed. The captures are in ${app.out}`);
