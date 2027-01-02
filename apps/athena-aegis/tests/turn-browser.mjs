// KEEP-SIGHT-1: a phone is turned to its side and back while a page is in use. What stood in the middle of a long page is
// still in sight, what was typed is still there, and the page is no wider than the screen.
// Usage: NODE_PATH=$(npm root -g) node tests/turn-browser.mjs <folder for pictures>   ONLY=nav-bills,nav-cards
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { launch, PHONE } from "./view-harness.mjs";

const ids = process.env.ONLY?.split(",") ?? ["nav-bills", "nav-cards", "nav-flash", "nav-programs", "nav-resume", "nav-roomplan", "nav-songbook", "nav-lists", "nav-skills", "nav-wallcal"], UP = { width: 412, height: 860 }, SIDE = { width: 860, height: 390 };
const storage = JSON.parse(readFileSync(new URL("./fixtures/old-data/v0.1.8.json", import.meta.url), "utf8")), app = await launch(process.argv[2] ?? "/tmp/turn", { answer: () => "Sure." }), lost = [];
await Promise.all([0, 1].map(async half => {
  const { page, errors, shot, context } = await app.open({ ...PHONE, viewport: UP, reducedMotion: "reduce" }, { storage }); await page.waitForTimeout(900);
  const where = () => page.evaluate(() => { const { top, bottom } = window.mark.getBoundingClientRect(), root = [...document.querySelectorAll("dialog[open]")].at(-1); return { top, bottom, high: innerHeight, wide: root.scrollWidth - root.clientWidth, typed: [...root.querySelectorAll("input[type=text],input:not([type]),textarea")].map(field => field.value).join("|") }; });
  for (const id of ids.filter((_, at) => at % 2 === half)) {
    await page.evaluate(id => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); document.getElementById(id).click(); }, id); await page.waitForTimeout(600);
    const name = await page.evaluate(() => {
      const root = [...document.querySelectorAll("dialog[open]")].at(-1), box = [root, ...root.querySelectorAll("*")].filter(node => node.scrollHeight > node.clientHeight + 250 && node.clientHeight > 150 && /auto|scroll/.test(getComputedStyle(node).overflowY)).sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0]; if (!box) return "";
      box.scrollTop = (box.scrollHeight - box.clientHeight) * .6; const area = box.getBoundingClientRect(), middle = area.top + area.height / 2, far = node => { const { top, bottom } = node.getBoundingClientRect(); return Math.abs((top + bottom) / 2 - middle); };
      window.mark = [...box.querySelectorAll("p,li,h3,h2,button,label,input")].filter(node => node.checkVisibility() && node.offsetHeight && node.offsetHeight < 200).sort((a, b) => far(a) - far(b))[0]; return (window.mark.textContent || "a field").trim().slice(0, 30);
    }); assert.ok(name, `${id}: a long page`);
    await page.waitForTimeout(300); const before = await where(); await page.setViewportSize(SIDE); await page.waitForTimeout(500); const side = await where(); await shot(`${id}-side`); await page.setViewportSize(UP); await page.waitForTimeout(500); const back = await where();
    for (const [when, seen] of [["on its side", side], ["turned back", back]]) {
      if (seen.bottom < 0 || seen.top > seen.high) lost.push(`${id}, ${when}: “${name}” is out of sight (${Math.round(seen.top)} of ${seen.high})`);
      assert.equal(seen.typed, before.typed, `${id}, ${when}: what was typed`); assert.ok(seen.wide <= 1, `${id}, ${when}: too wide`);
    }
  }
  assert.deepEqual(errors, []); await context.close();
}));
await app.close(); assert.deepEqual(lost, []); console.log(`Turned to the side and back, ${ids.length} pages: passes`);
