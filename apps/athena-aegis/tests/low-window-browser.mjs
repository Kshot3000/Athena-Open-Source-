// LOW-1: a phone held sideways, and a PC with its text at 150 and 200 %.
// node tests/low-window-browser.mjs <folder for pictures>
// TYPING-1: then a phone with its keyboard open, each page's field in use.
// ONLY=sideways, large, larger or typing runs one of the four.
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/low", { answer: () => "Understood." });
const touch = { hasTouch: true, isMobile: true, userAgent: "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36" };
const windows = { sideways: { viewport: { width: 780, height: 360 }, ...touch }, large: { viewport: { width: 920, height: 510 } }, larger: { viewport: { width: 690, height: 405 } } };
// The pages where buttons lay over the board, the picture or each other (2026-12-31).
const pages = ["sudoku", "solitaire", "wallcal", "draw", "sky", "solar", "pulse", "graphs", "molecules", "body", "cards", "markets", "sports", "meeting"];

/** Every button of the open page, or of the home screen, that is out of reach: outside the window with nothing to scroll, or under something else. */
const outOfReach = () => {
  const page = [...document.querySelectorAll("dialog[open]")].at(-1) ?? document.querySelector(".olympus");
  const scroller = node => { for (let up = node.parentElement; up; up = up.parentElement) { const { overflowX, overflowY } = getComputedStyle(up); if (/auto|scroll/.test(overflowY) && up.scrollHeight > up.clientHeight + 2 || /auto|scroll/.test(overflowX) && up.scrollWidth > up.clientWidth + 2) return up; } return null; };
  const faults = [];
  for (const node of page.querySelectorAll("button,select,input,textarea,summary")) {
    const at = node.getBoundingClientRect(), x = at.x + at.width / 2, y = at.y + at.height / 2, name = (node.ariaLabel || node.textContent || node.placeholder || node.title).trim().slice(0, 30), moves = scroller(node);
    if (at.width < 2 || at.height < 2 || !node.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    if (!moves && (at.bottom > innerHeight + 4 || at.right > innerWidth + 4 || at.top < -4 || at.left < -4)) { faults.push(`${name} is outside`); continue; }
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight || node.disabled) continue;
    if (moves) { const room = moves.getBoundingClientRect(); if (y < room.top || y > room.bottom || x < room.left || x > room.right) continue; }
    // A field is used along its whole length: the whiteboard's lay under a button at its left end.
    for (const across of /^(?:INPUT|TEXTAREA)$/.test(node.tagName) && at.width > 120 ? [.08, .5, .92] : [.5]) {
      const top = document.elementFromPoint(at.x + at.width * across, y);
      if (top && !node.contains(top) && !top.contains(node) && ![...node.labels ?? []].some(label => label.contains(top))) { faults.push(`${name} is under ${top.className || top.tagName}`); break; }
    }
  }
  return faults;
};

for (const [name, options] of Object.entries(windows)) {
  if (process.env.ONLY && process.env.ONLY !== name) continue;
  const { page, shot, errors } = await app.open({ ...options, reducedMotion: "reduce" });
  await page.waitForTimeout(1500); assert.deepEqual(await page.evaluate(outOfReach), [], `${name}, home: everything can be pressed`);
  assert.ok(await page.evaluate(() => { const words = document.querySelector(".oly-under"), last = [...words.querySelectorAll("*")].filter(node => node.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && node.getClientRects().length).map(node => node.getBoundingClientRect().bottom); return Math.max(0, ...last) <= document.querySelector("#composer").getBoundingClientRect().top + 1; }), `${name}: the greeting ends above the Ask field`);
  for (const id of pages) {
    await page.evaluate(id => document.getElementById(`nav-${id}`).click(), id);
    await page.waitForFunction(() => document.querySelector("dialog[open]"), null, { timeout: 20000 });
    await page.waitForTimeout(600);
    assert.deepEqual(await page.evaluate(outOfReach), [], `${name}, ${id}: everything can be pressed`);
    if (["sudoku", "sky", "solar", "pulse"].includes(id)) await shot(`${name}-${id}`);
    // Beyond the planets other buttons stand there.
    if (id === "solar") {
      await page.click("#solar .solar-scales button[data-scale=universe]"); await page.waitForTimeout(500);
      assert.deepEqual(await page.evaluate(outOfReach), [], `${name}, the whole universe: everything can be pressed`);
    }
    // The board stands beside its keys.
    if (id === "sudoku") assert.ok(await page.evaluate(() => document.querySelector(".sudoku-board").getBoundingClientRect().right <= document.querySelector(".sudoku-pad .sudoku-key").getBoundingClientRect().left), `${name}: the keys stand beside the board`);
    for (let n = 0; n < 3 && await page.evaluate(() => Boolean(document.querySelector("dialog[open]"))); n++) { await page.keyboard.press("Escape"); await page.waitForTimeout(80); }
  }
  assert.deepEqual(errors, []);
  console.log(`${name}: ${pages.length} pages, everything in reach`);
}
if (!process.env.ONLY || process.env.ONLY === "typing") {
  const { page, shot, errors } = await app.open({ viewport: { width: 390, height: 844 }, ...touch, reducedMotion: "reduce" });
  await page.waitForTimeout(1500);
  for (const [id, field] of [["sky", "#sky-find"], ["solar", "#solar .pulse-form input"], ["draw", "#whiteboard .pulse-form input"], ["calendar", "#calendar .pulse-form input"], ["wallcal", "#wallcal textarea"], ["chess", "#chess .pulse-form input"], ["markets", "#markets .pulse-form input"]]) {
    await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(id => document.getElementById(`nav-${id}`).click(), id);
    await page.waitForSelector("dialog[open]", { timeout: 20000 }); await page.waitForTimeout(600);
    for (const height of [480, 410]) {
      // The phone brings the field into sight when the keyboard comes.
      await page.focus(field); await page.setViewportSize({ width: 390, height }); await page.waitForTimeout(300); await page.evaluate(() => document.activeElement.scrollIntoView({ block: "nearest" }));
      assert.ok(await page.evaluate(() => { const at = document.activeElement.getBoundingClientRect(); return [.1, .5, .9].every(y => document.activeElement.contains(document.elementFromPoint(at.x + at.width / 2, at.y + at.height * y))); }), `${id}, ${height}: the whole field is in sight`);
      // The calendar maker's two buttons stay, and its page passes under them.
      if (id !== "wallcal") assert.deepEqual(await page.evaluate(outOfReach), [], `${id}, ${height}: nothing lies over anything`);
    }
    await shot(`typing-${id}`); await page.setViewportSize({ width: 390, height: 844 });
    for (let n = 0; n < 3 && await page.evaluate(() => Boolean(document.querySelector("dialog[open]"))); n++) { await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press("Escape"); await page.waitForTimeout(80); }
  }
  assert.deepEqual(errors, []); console.log("typing: 7 pages, the field and what it finds in sight");
}
await app.close();
