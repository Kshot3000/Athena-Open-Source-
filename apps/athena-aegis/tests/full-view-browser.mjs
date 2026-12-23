// FULL-VIEW-1 browser proof: the views that are a picture with panels beside it have a button that clears the
// panels. What is seen keeps its name, Escape brings the panels back before it closes the view, and a view that
// is opened again has its panels. Usage: NODE_PATH=$(npm root -g) node tests/full-view-browser.mjs [folder] [view...]
// Name some views to run parts side by side; each part starts its own browser.
import assert from "node:assert/strict";
import { DESKTOP, launch, tooWide } from "./view-harness.mjs";

const NAV = { graphs: "nav-graphs", molecules: "nav-molecules", "body-view": "nav-body", solar: "nav-solar", sky: "nav-sky", places: "nav-places", chess: "nav-chess", physics: "nav-physics", pulse: "nav-pulse" };
const only = process.argv.slice(3), app = await launch(process.argv[2] ?? "/tmp/full-view", { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const { page, errors, shot, context } = await app.open({ ...DESKTOP, viewport: { width: 1380, height: 850 } }, {});
  // Without a graphics card Real places draws about one picture in two seconds, with its panels and without them.
  // So the time to wait is long, and a press does not wait for the next picture.
  page.setDefaultTimeout(60_000);
  for (const [id, nav] of Object.entries(NAV)) {
    if (only.length && !only.includes(id)) continue;
    const open = async () => { await page.evaluate(nav => document.getElementById(nav).click(), nav); await page.waitForSelector(`#${id}[open]`); await page.waitForTimeout(id === "body-view" ? 6000 : 1800); };
    const button = page.locator(`#${id} .view-full`), pressed = () => button.getAttribute("aria-pressed"), press = () => button.evaluate(node => node.click());
    /** What stands over the picture: the lists, and the parts and width of the card on the right. (The Solar system's words before a planet is chosen are no card.) */
    const seen = () => page.evaluate(id => { const view = document.getElementById(id), shown = [...view.querySelectorAll(":scope > :is(.pulse-side,.physics-toys,.physics-worlds)")].filter(node => node.checkVisibility()), info = [...view.querySelectorAll(":scope > .pulse-info")].find(node => node.checkVisibility());
      return { sides: shown.length, info: info ? [...info.children].filter(node => node.checkVisibility()).map(node => node.className || node.tagName.toLowerCase()) : [], wide: info && !("brief" in info.dataset) ? Math.round(info.getBoundingClientRect().width) : 0, full: "full" in view.dataset }; }, id);
    await open(); const before = await seen();
    assert.equal(await pressed(), "false", id); assert.ok(before.sides || before.info.length, `${id}: it has panels to clear`); assert.equal(await button.locator("span").textContent(), "Full view");
    const middle = await page.evaluate(id => { const node = document.querySelector(`#${id} > :is(.pulse-side,.physics-toys,.pulse-info)`), box = node.getBoundingClientRect(); return [box.left + box.width / 2, box.top + box.height * 0.6]; }, id);
    await press(); await page.waitForTimeout(1600); const after = await seen();
    // Graphs opens with its endless pattern: it is drawn, not a flat dark page (that is under 60 kB as a PNG).
    if (id === "graphs") { let size = 0; for (let k = 0; k < 20 && size < 200_000; k++) { size = (await page.locator('#graphs [data-graph="deep"]').screenshot()).length; if (size < 200_000) await page.waitForTimeout(500); } assert.ok(size >= 200_000, `the figure is drawn: ${size} bytes`); }
    await shot(`${id}-full`);
    assert.equal(await pressed(), "true"); assert.equal(await button.getAttribute("title"), "Show the panels again"); assert.equal(after.sides, 0, `${id}: no list`);
    assert.ok(after.info.every(part => ["h3", "chess-words", "graph-key"].includes(part)), `${id}: only its name is left: ${after.info}`); assert.ok(after.wide <= 345, `${id}: ${after.wide} px`);
    assert.ok(await page.evaluate(([id, [x, y]]) => { const node = document.elementFromPoint(x, y); return !!node && !node.closest(".pulse-panel") && !!node.closest(`#${id}`); }, [id, middle]), `${id}: the picture is where a panel was`);
    // Something typed has no name of its own: the card shows the formula, and never stands there empty. Numbers are a chart, not a flat line for each.
    if (id === "graphs") for (const [typed, reads] of [["sin(x)*cos(y)", /^z = sin\(x\)·cos\(y\)$/], ["12, 15, 18", /^Your own numbers$/]]) {
      await page.fill("#graph-find", typed); await page.press("#graph-find", "Enter"); await page.waitForTimeout(1500);
      const card = await page.evaluate(() => [...document.querySelectorAll("#graphs > .pulse-info > *")].filter(node => node.checkVisibility()).map(node => node.textContent.trim()).join(" ")); assert.match(card, reads, `${typed}: ${card}`);
    }
    if (id === "graphs") { await press(); await page.waitForTimeout(300); Object.assign(before, await seen()); await press(); await page.waitForTimeout(500); }
    // Escape brings the panels back and leaves the view open; the next one closes it. Opened again, it has its panels.
    await page.keyboard.press("Escape"); await page.waitForTimeout(500); assert.deepEqual({ ...await seen(), info: 0, wide: 0 }, { ...before, info: 0, wide: 0 }, `${id}: the panels are back`); assert.ok(await page.locator(`#${id}[open]`).count(), `${id} is still open`);
    // In Real places the walk is on when it opens, and there Escape ends the walk before it closes the view.
    await press(); await page.keyboard.press("Escape"); if (id === "places") await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await page.waitForTimeout(300); assert.equal(await page.locator(`#${id}[open]`).count(), 0, `${id}: the next Escape closes it`);
    await page.evaluate(nav => document.getElementById(nav).click(), nav); await page.waitForSelector(`#${id}[open]`); await press(); await page.evaluate(id => document.getElementById(id).close(), id); await page.waitForTimeout(200);
    await page.evaluate(nav => document.getElementById(nav).click(), nav); await page.waitForSelector(`#${id}[open]`); assert.equal((await seen()).full, false, `${id}: opened again it has its panels`); assert.equal(await pressed(), "false");
    // In a window of half a screen the bar still fits, with the corners alone.
    await page.setViewportSize({ width: 960, height: 850 }); await page.waitForTimeout(400); assert.deepEqual(await tooWide(page, `#${id} .pulse-bar`), []);
    const box = await button.boundingBox(); assert.ok(box && box.x + box.width <= 960 && box.width <= 60 && box.height >= 43, `${id}: ${JSON.stringify(box)}`);
    await page.setViewportSize({ width: 1380, height: 850 }); await page.evaluate(() => document.querySelectorAll("dialog[open]").forEach(each => each.close())); await page.waitForTimeout(250);
    assert.deepEqual(errors, [], id); console.log(`${id}: ok`);
  }
  await context.close();
  console.log("Full view clears the panels, keeps the name, and Escape brings them back.");
} finally { await app.close(); }
