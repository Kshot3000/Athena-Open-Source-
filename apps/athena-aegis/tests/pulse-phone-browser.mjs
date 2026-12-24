// LAST30-PHONE-1 browser proof: on a phone Last 30 days is for reading. The stories have most of the screen and all
// of it while they are scrolled, a source or a day shows only its own, an open story leads to the next one,
// and nothing starts talking or opens the keyboard by itself.
// Usage: NODE_PATH=$(npm root -g) node tests/pulse-phone-browser.mjs [folder]
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";

const today = new Date().toISOString().slice(0, 10), back = n => new Date(Date.parse(`${today}T00:00:00Z`) - n * 86400000).toISOString().slice(0, 10);
const news = ["opens in Oslo", "wins a prize", "closes early", "breaks a record", "gets a new home", "moves to Lyon", "sells out", "hires a crew", "paints a wall", "finds a map", "loses a wheel", "starts again"];
const app = await launch(process.argv[2] ?? "/tmp/pulse-phone", { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  native(command, { source } = {}) {
    if (command !== "research_feed") throw new Error("Not in this stand-in");
    const items = { hackernews: 12, lemmy: 3 }[source] ?? 0;
    return { source, withheld: 0, from: back(29), to: today, items: news.slice(0, items).map((words, i) => ({ id: `${source}${i}`, title: `Tram ${source === "lemmy" ? "talk: " : ""}${words}`, url: `https://news.ycombinator.com/item?id=${source.length}${i}`, date: back(i * 2), created: back(i * 2), engagement: { points: 90 - i, comments: 4 }, text: "" })) };
  } });
try {
  for (const [name, viewport] of [["cover", { width: 412, height: 920 }], ["inner", { width: 832, height: 720 }]]) {
    const { page, errors, shot, context } = await app.open({ ...PHONE, viewport, deviceScaleFactor: 1 }, {});
    const at = selector => page.evaluate(selector => { const { top, bottom, left, right, height } = document.querySelector(`#pulse ${selector}`).getBoundingClientRect(); return { top, bottom, left, right, height }; }, selector), count = selector => page.locator(`#pulse ${selector}`).count();
    await page.evaluate(() => document.getElementById("nav-pulse").click()); await page.waitForSelector("#pulse[open]"); await page.waitForTimeout(700);
    assert.notEqual(await page.evaluate(() => document.activeElement.tagName), "INPUT", "no keyboard over the topics");
    await page.fill("#pulse [data-pulse=topic]", "tram"); await page.click("#pulse [data-pulse=go]"); await page.waitForSelector("#pulse[data-state=ready]"); await page.waitForTimeout(1200);
    const all = await count(".pulse-story"); console.log(name, "stories", all); assert.ok(all >= 8);
    assert.equal(await page.isVisible("#pulse .pulse-caption"), false, "nothing starts by itself");
    // A source shows only its own, and once more all of them.
    const lemmy = page.locator("#pulse .pulse-source button", { hasText: "Lemmy" }); await lemmy.click(); const some = await count(".pulse-story"); assert.ok(some > 0 && some < all, `${some} of ${all}`);
    await page.locator("#pulse .pulse-source button", { hasText: "Lemmy" }).click(); assert.equal(await count(".pulse-story"), all);
    // A day too, and "Whole month" brings the others back.
    await page.evaluate(() => document.querySelector("#pulse .pulse-day[data-age='4']").click()); assert.ok(await count(".pulse-story") < all); await page.click("#pulse [data-pulse=whole]"); assert.equal(await count(".pulse-story"), all);
    if (name === "cover") {
      const side = await at(".pulse-side"); assert.ok(side.height > 920 * 0.45, `the stories have ${side.height}`);
      await page.evaluate(() => { document.querySelector("#pulse .pulse-side").scrollTop = 300; }); await page.waitForSelector("#pulse[data-reading]"); assert.ok((await at(".pulse-side")).height > side.height + 150); await shot("cover-reading");
      await page.evaluate(() => { document.querySelector("#pulse .pulse-side").scrollTop = 0; }); await page.waitForSelector("#pulse:not([data-reading])");
    }
    await page.locator("#pulse .pulse-story").first().click(); const title = () => page.textContent("#pulse .pulse-info[data-pulse=detail] h3"), first = await title();
    await page.getByRole("button", { name: "Next story" }).click(); const second = await title(); assert.notEqual(second, first);
    // A finger drawn to the right turns back.
    await page.evaluate(() => { const node = document.querySelector("#pulse [data-pulse=detail]"), touch = x => new Touch({ identifier: 1, target: node, clientX: x, clientY: 500 });
      node.dispatchEvent(new TouchEvent("touchstart", { touches: [touch(100)], changedTouches: [touch(100)] })); node.dispatchEvent(new TouchEvent("touchend", { touches: [], changedTouches: [touch(260)] })); });
    assert.equal(await title(), first); await page.waitForTimeout(1500); await shot(`${name}-story`);
    const card = await at("[data-pulse=detail]"), tools = await at(".pulse-tools"), list = await at(".pulse-side"); assert.ok(card.bottom <= tools.top + 1, "the story keeps clear of the buttons"); if (name === "inner") assert.ok(card.left >= list.right, "and of the list");
    await page.getByRole("button", { name: "All stories" }).click(); assert.equal(await page.isVisible("#pulse [data-pulse=detail]"), false);
    assert.deepEqual(errors, []); await context.close();
  }
  console.log("Last 30 days on a phone: all passed.");
} finally { await app.close(); }
