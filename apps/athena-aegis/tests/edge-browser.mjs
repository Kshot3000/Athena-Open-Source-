// EDGE-1 browser proof: on every page, at widths between a phone and a large window, nothing to press or read stands past an edge.
// Usage: NODE_PATH=$(npm root -g) node tests/edge-browser.mjs [output folder]   (4 minutes; PARTS=2 PART=0 for one half)
// IDS=draw,play looks at some pages only. LOCALE=de-DE looks at them in another language.
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

const WIDTHS = [[770, 720], [880, 700], [1000, 720], [1100, 700], [1200, 720], [1280, 720], [1366, 660]];
const { open, close } = await launch(process.argv[2] ?? "/tmp/edge-proof", { answer: () => "Yes." });
const { page } = await open({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce", ...(process.env.LOCALE && { locale: process.env.LOCALE }) });
const all = await page.evaluate(() => [...document.querySelectorAll(".ability[id^=nav-]")].filter(n => !n.hidden && !n.disabled && !n.hasAttribute("aria-pressed")).map(n => n.id.slice(4)));
// Not pages: these open the file picker, a part of Settings or the photos of a chat.
const pages = all.filter(id => !/^(files|folders|photos|permissions|model)$/.test(id)), parts = Number(process.env.PARTS ?? 1), wrong = [];
for (const id of process.env.IDS?.split(",") ?? pages.filter((_, at) => at % parts === Number(process.env.PART ?? 0))) {
  await page.evaluate(id => { for (const view of document.querySelectorAll("dialog[open]")) view.close(); document.getElementById(`nav-${id}`).click(); }, id);
  await page.waitForSelector("dialog[open]", { timeout: 20000 }); await page.waitForTimeout(300);
  for (const [width, height] of WIDTHS) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(80);
    wrong.push(...(await page.evaluate(() => {
      const view = [...document.querySelectorAll("dialog[open]")].at(-1), frame = view.getBoundingClientRect(), out = [];
      for (const node of view.querySelectorAll("button,input,select,textarea,a[href],h2,h3,p")) {
        const box = node.getBoundingClientRect(); if (box.width < 3 || box.height < 3 || node.closest(".sr-only,[inert]") || !node.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
        let aside = false, down = false;
        for (let up = node.parentElement; up && up !== view.parentElement; up = up.parentElement) { const look = getComputedStyle(up); aside ||= /auto|scroll/.test(look.overflowX) && up.scrollWidth > up.clientWidth + 1; down ||= /auto|scroll/.test(look.overflowY) && up.scrollHeight > up.clientHeight + 1; }
        if (!aside && (box.right > frame.right + 1 || box.left < frame.left - 1) || !down && (box.bottom > frame.bottom + 1 || box.top < frame.top - 1)) out.push((node.ariaLabel || node.textContent || node.placeholder || node.tagName).trim().slice(0, 40));
      }
      return out.slice(0, 6);
    })).map(what => `${id}, ${width} wide: ${what}`));
  }
  await page.setViewportSize({ width: 1280, height: 720 });
}
await close();
assert.deepEqual(wrong, [], "something stands past an edge");
console.log("Nothing stands past an edge.");
