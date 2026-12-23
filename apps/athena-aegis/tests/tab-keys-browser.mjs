// TAB-KEYS-1 browser proof: Ctrl+1 to 8 and Ctrl+comma lead to the tabs from
// anywhere, also out of a view and while a question is being typed, and a tab
// shows its key only while it is pointed at.
// Usage: NODE_PATH=$(npm root -g) node tests/tab-keys-browser.mjs [output-folder]
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";
import { openAbility } from "./open-ability.mjs";

const app = await launch(process.argv[2] ?? "/tmp/tab-keys", { native: () => { throw new Error("Not in this stand-in"); } });
const lit = (page, group) => page.waitForFunction(g => document.querySelector(`.oly-tab[data-group="${g}"]`).getAttribute("aria-current") === "page", group, { timeout: 4000 });
try {
  const { page, errors, shot } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, { storage: { "athena.tour": "done" } });
  await page.waitForSelector(".oly-tab");
  await page.fill("#prompt", "half a question");
  for (const [n, group] of [[3, "files"], [8, "day"], [2, "explore"], [5, "create"]]) { await page.keyboard.press(`Control+${n}`); await lit(page, group); }
  await page.keyboard.press("Control+,"); await lit(page, "settings");
  await page.keyboard.press("Control+1"); await lit(page, "chat");
  assert.equal(await page.inputValue("#prompt"), "half a question", "what is typed stays");
  // Out of a view that stands beside the tabs.
  await openAbility(page, "nav-draw"); await page.waitForSelector("#whiteboard[open]");
  await page.keyboard.press("Control+7"); await lit(page, "play"); await page.waitForFunction(() => !document.querySelector("#whiteboard").open);
  // A small window in front keeps its place.
  await page.keyboard.press("Control+1"); await lit(page, "chat"); await page.click("#find-conversations"); await page.waitForSelector("#search-dialog[open]");
  await page.keyboard.press("Control+4"); await page.waitForTimeout(200); assert.ok(await page.$eval("#search-dialog", d => d.open)); await page.keyboard.press("Escape");
  // The key is shown on the tab that is pointed at, and on no other tab.
  await page.hover('.oly-tab[data-group="world"]'); await page.waitForTimeout(400);
  const seen = await page.$$eval(".oly-tab[data-group] kbd", all => all.filter(n => getComputedStyle(n).opacity === "1").map(n => n.textContent));
  assert.deepEqual(seen, ["Ctrl 4"]); await shot("pointed");
  const wide = await page.$$eval(".oly-tab[data-group]", all => all.every(tab => tab.scrollWidth <= tab.clientWidth)); assert.ok(wide, "no name is cut off by its key");
  assert.deepEqual(errors, []);
  const german = await app.open({ viewport: { width: 1396, height: 889 }, locale: "de-DE", reducedMotion: "reduce" }, { storage: { "athena.tour": "done" } });
  await german.page.waitForFunction(() => document.querySelector('.oly-tab[data-group="world"] kbd').textContent === "Strg 4");
  assert.ok(await german.page.$$eval(".oly-tab[data-group]", all => all.every(tab => tab.scrollWidth <= tab.clientWidth)));
  console.log("tab-keys: ok");
} finally { await app.close(); }
