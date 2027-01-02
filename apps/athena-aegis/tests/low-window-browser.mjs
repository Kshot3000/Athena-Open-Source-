// LOW-1: a phone held sideways, and a PC with its text at 150 and 200 %.
// node tests/low-window-browser.mjs <folder for pictures>
// TYPING-1: then a phone with its keyboard open, each page's field in use.
// SNAP-1: last, a window that is made smaller and larger while a page is open.
// SIDEWAYS-1: the chat, the tabs and the Ask field of a phone held sideways.
// ONLY=held, sideways, wider, large, larger, typing or snap runs one of them.
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/low", { answer: () => "Understood." });
const touch = { hasTouch: true, isMobile: true, userAgent: "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36" };
const windows = { sideways: { viewport: { width: 780, height: 360 }, ...touch }, wider: { viewport: { width: 844, height: 390 }, ...touch }, large: { viewport: { width: 920, height: 510 } }, larger: { viewport: { width: 690, height: 405 } } };
// The pages where buttons lay over the board, the picture or each other (2026-12-31).
const pages = ["sudoku", "solitaire", "wallcal", "draw", "sky", "solar", "pulse", "graphs", "molecules", "body", "cards", "markets", "sports", "meeting"];
// The pages where what one presses first stood below the window, or the name of the page lay over it (2027-01-01).
const first = { bills: null, qr: null, near: "choose", guess: null, physics: null, metronome: "go", password: "copy", workout: "start", reps: "go", tuner: "listen", practice: "Open a song", scores: "Start", beats: "Lo-fi", songbook: null, habits: null };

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

if (!process.env.ONLY || process.env.ONLY === "held") for (const [width, height] of [[844, 390], [780, 360], [915, 412], [844, 180]]) {
  const size = `${width} x ${height}`, { page, shot, errors } = await app.open({ ...touch, viewport: { width, height }, reducedMotion: "reduce" });
  await page.waitForTimeout(900);
  const reach = async what => assert.deepEqual(await page.evaluate(outOfReach), [], `${size}, ${what}: everything can be pressed`);
  if (height > 300) assert.ok(await page.evaluate(() => { const line = document.querySelector("#athena-greeting-detail").getBoundingClientRect(); return line.height && line.bottom < document.querySelector("#composer").getBoundingClientRect().top; }), `${size}: the greeting stands between the orb and the Ask field`);
  else assert.ok(!await page.evaluate(() => document.querySelector("#athena-greeting-line").checkVisibility()), `${size}: with the keyboard open no greeting lies behind the field`);
  await reach("home"); await shot(`held-${height}-home`);
  await page.fill("#prompt", "tell me about owls"); await page.press("#prompt", "Enter"); await page.waitForSelector(".message-athena .message-actions"); await page.waitForTimeout(300);
  const room = await page.evaluate(() => { const at = selector => document.querySelector(selector).getBoundingClientRect(), talk = at(".oly-talk .workspace-body"), words = at(".oly-talk .conversation"); return { high: talk.height, wide: words.width, left: words.left - at("#mobile-menu").right, right: at("#oly-find-top").left - words.right, under: innerHeight - at("#composer").bottom }; });
  assert.ok(room.high > height - 80 && room.wide > width * .75 && room.left >= 4 && room.right >= 4 && room.under <= 12, `${size}: the chat has the window to itself (${JSON.stringify(room)})`);
  await reach("chat"); await shot(`held-${height}-chat`);
  await page.click("#mobile-menu"); await page.waitForFunction(() => document.querySelector(".sidebar").getBoundingClientRect().left === 0);
  await page.evaluate(() => [...document.querySelectorAll(".oly-tab")].find(tab => tab.textContent.trim().startsWith("My day")).click()); await page.waitForTimeout(500);
  assert.ok(await page.evaluate(() => document.querySelector(".sidebar").getBoundingClientRect().right <= 0), `${size}: the tabs leave when one is chosen`);
  if (height > 300) assert.ok(await page.evaluate(() => { const name = document.querySelector("#nav-calendar strong")?.getBoundingClientRect(); return name && name.bottom < document.querySelector("#composer").getBoundingClientRect().top; }), `${size}: the first cards show their names`);
  await reach("My day"); await shot(`held-${height}-day`);
  assert.deepEqual(errors, [], size); await page.close();
}

for (const [name, options] of Object.entries(windows)) {
  if (process.env.ONLY && process.env.ONLY !== name) continue;
  const { page, shot, errors } = await app.open({ ...options, reducedMotion: "reduce" });
  await page.waitForTimeout(1500); assert.deepEqual(await page.evaluate(outOfReach), [], `${name}, home: everything can be pressed`);
  assert.ok(await page.evaluate(() => { const words = document.querySelector(".oly-under"), last = [...words.querySelectorAll("*")].filter(node => node.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && node.getClientRects().length).map(node => node.getBoundingClientRect().bottom); return Math.max(0, ...last) <= document.querySelector("#composer").getBoundingClientRect().top + 1; }), `${name}: the greeting ends above the Ask field`);
  for (const id of [...pages, ...Object.keys(first)]) {
    await page.evaluate(id => document.getElementById(`nav-${id}`).click(), id);
    await page.waitForFunction(() => document.querySelector("dialog[open]"), null, { timeout: 20000 });
    await page.waitForTimeout(600);
    assert.deepEqual(await page.evaluate(outOfReach), [], `${name}, ${id}: everything can be pressed`);
    if (first[id] !== undefined) {
      // Its name stands above what is on it: a card that is taller than the window grew upwards, under the name.
      assert.ok(await page.evaluate(() => { const view = [...document.querySelectorAll("dialog[open]")].at(-1), name = view.querySelector("h2").getBoundingClientRect(); return ![...view.querySelectorAll("h3,h4,p,button,input")].some(node => { const at = node.getBoundingClientRect(); return !node.closest(".pulse-bar") && at.width > 2 && node.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && at.top < name.bottom - 4 && at.bottom > name.top + 4 && at.left < name.right - 4 && at.right > name.left + 4; }); }), `${name}, ${id}: nothing lies over the name of the page`);
      if (first[id]) assert.ok(await page.evaluate(() => { const view = [...document.querySelectorAll("dialog[open]")].at(-1); return [...view.querySelectorAll("button")].some(node => { const at = node.getBoundingClientRect(), look = getComputedStyle(node); return at.width > 2 && at.top < innerHeight - 24 && !node.closest(".pulse-bar") && /rgb\(2[34]\d, (?:18|19|20|21)\d/.test(look.backgroundColor + look.backgroundImage); }) || Boolean(view.querySelector(".bt-styles button")?.getBoundingClientRect().bottom < innerHeight); }), `${name}, ${id}: what one presses first is in sight`);
    }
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
  console.log(`${name}: ${pages.length + Object.keys(first).length} pages, everything in reach`);
}
if (!process.env.ONLY || process.env.ONLY === "typing") {
  const { page, shot, errors } = await app.open({ viewport: { width: 390, height: 844 }, ...touch, reducedMotion: "reduce" });
  await page.waitForTimeout(1500);
  for (const [id, field] of [["sky", "#sky-find"], ["solar", "#solar .pulse-form input"], ["draw", "#whiteboard .pulse-form input"], ["calendar", "#calendar .pulse-form input"], ["wallcal", "#wallcal textarea"], ["chess", "#chess .pulse-form input"], ["markets", "#markets .pulse-form input"]]) {
    await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(id => document.getElementById(`nav-${id}`).click(), id);
    await page.waitForSelector("dialog[open]", { timeout: 20000 }); await page.waitForTimeout(600);
    for (const height of [480, 410]) {
      // FIELD-SEEN-1: the app brings the field into sight when the keyboard comes.
      await page.focus(field); await page.setViewportSize({ width: 390, height }); await page.waitForTimeout(300);
      assert.ok(await page.evaluate(() => { const at = document.activeElement.getBoundingClientRect(); return [.1, .5, .9].every(y => document.activeElement.contains(document.elementFromPoint(at.x + at.width / 2, at.y + at.height * y))); }), `${id}, ${height}: the whole field is in sight`);
      // The calendar maker's two buttons stay, and its page passes under them.
      if (id !== "wallcal") assert.deepEqual(await page.evaluate(outOfReach), [], `${id}, ${height}: nothing lies over anything`);
    }
    await shot(`typing-${id}`); await page.setViewportSize({ width: 390, height: 844 });
    for (let n = 0; n < 3 && await page.evaluate(() => Boolean(document.querySelector("dialog[open]"))); n++) { await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press("Escape"); await page.waitForTimeout(80); }
  }
  // Long forms: every field, when the keyboard comes and when its "Next" leads from one to the other.
  let tried = 0; const behind = [], seen = () => page.evaluate(() => { const at = document.activeElement, box = at.getBoundingClientRect(), top = Math.max(box.top, 0), end = Math.min(box.bottom, innerHeight), hit = document.elementFromPoint(box.x + box.width / 2, (top + end) / 2); return end - top >= Math.min(box.height * .9, innerHeight * .4) && (at === hit || hit?.matches("label") && hit.contains(at)); });
  for (const id of ["invoice", "resume", "cards", "qr", "backup", "home", "wheel"]) {
    await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(id => { for (const one of document.querySelectorAll("dialog[open]")) one.close(); document.getElementById(`nav-${id}`).click(); }, id);
    await page.waitForSelector("dialog[open]", { timeout: 20000 }); await page.waitForTimeout(600);
    const fields = await page.locator("dialog[open] :is(input[type=text],input[type=password],input[type=number],input[type=tel],input[type=email],input[type=url],input:not([type]),textarea):visible").all(); assert.ok(fields.length, `${id} has a field`);
    for (const [at, field] of fields.entries()) {
      if (at % 3 === 0) await page.setViewportSize({ width: 390, height: 844 });
      await field.evaluate(node => node.focus({ preventScroll: true })); if (at % 3 === 0) await page.setViewportSize({ width: 390, height: 480 });
      await page.waitForTimeout(150); tried++; if (!await seen()) behind.push(`${id}, field ${at + 1}`);
    }
  }
  assert.deepEqual(behind, []);
  assert.deepEqual(errors, []); console.log(`typing: 7 pages, the field and what it finds in sight; ${tried} fields of long forms`);
}
if (!process.env.ONLY || process.env.ONLY === "snap") {
  const { page, errors } = await app.open({ viewport: { width: 1440, height: 860 }, reducedMotion: "reduce" });
  const seen = () => page.evaluate(() => { const view = document.querySelector("dialog[open]"), at = view?.getBoundingClientRect(), back = view?.querySelector("[data-frame=back]").getBoundingClientRect(); return view && { id: view.id, left: at.left, width: at.width, back: view.contains(document.elementFromPoint(back.x + back.width / 2, back.y + back.height / 2)) }; });
  const sized = async (width, height) => { await page.setViewportSize({ width, height }); await page.waitForTimeout(400); return seen(); };
  await page.evaluate(() => document.getElementById("nav-sudoku").click()); await page.waitForSelector("#sudoku[open]");
  assert.ok((await seen()).left > 200, "a page stands beside the tabs");
  for (const size of [[960, 1000], [720, 860]]) assert.deepEqual(await sized(...size), { id: "sudoku", left: 0, width: size[0], back: true }, `${size}: the page covers the tabs, and its way back can be pressed`);
  await page.keyboard.press("Escape"); await page.waitForFunction(() => !document.querySelector("dialog[open]"));
  // The other way round: opened in a small window, and the window grows. What was written and where one writes stay.
  await page.evaluate(() => document.getElementById("nav-bills").click()); await page.waitForSelector("#bills[open]"); await page.fill("#bills input", "Rent");
  const large = await sized(1440, 860); assert.ok(large.id === "bills" && large.left > 200 && large.back, "there is room for the tabs again");
  assert.equal(await page.evaluate(() => document.activeElement.value), "Rent"); await page.click("#bills [data-frame=back]"); await page.waitForFunction(() => !document.querySelector("dialog[open]"));
  assert.deepEqual(errors, []); console.log("snap: smaller and larger with a page open, always a way back");
}
await app.close();
