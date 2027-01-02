// OFFLINE-3 browser proof: Sports, Markets, Law and Add-ons while nothing comes from the internet, and once it is back.
// Usage: NODE_PATH=$(npm root -g) node tests/no-internet-browser.mjs [output folder], ONLY=pc or phone for one size, LOCALE=de
// The answers are made up (odds-fixtures.mjs, markets-fixtures.mjs): this proves the pages, not a real lost connection.
import assert from "node:assert/strict";
import { launch, PHONE } from "./view-harness.mjs";
import { answers } from "./odds-fixtures.mjs";
import * as markets from "./markets-fixtures.mjs";
import { leaveView, openAbility } from "./open-ability.mjs";

const HOST = "Athena could not resolve that host.", games = answers(Date.now()), locale = process.env.LOCALE, english = !locale; let fault = HOST;
const app = await launch(process.argv[2] ?? "/tmp/no-internet", { native: (command, { kind, query }) => {
  if (!/^(?:now_feed|law_feed|addon_fetch)$/.test(command)) throw new Error("Not in this stand-in"); if (fault || command !== "now_feed") throw new Error(fault || HOST);
  let text; try { text = markets.answer(kind, query); } catch { /* Not one of Markets'. */ } return { text: text ?? JSON.stringify(games(kind, query)), fetched_at: Date.now(), stale: false, note: "" };
} });
for (const [name, options] of [["pc", { viewport: { width: 1396, height: 889 } }], ["phone", PHONE]].filter(([name]) => !process.env.ONLY || name === process.env.ONLY)) {
  const { page, errors, shot, context } = await app.open({ ...options, ...(locale && { locale }) }, { storage: { "athena.sounds.v1": "off", "athena.tool.permissions.v1": JSON.stringify({ "web-fetch": "allow" }), ...(locale && { "athena.language.v1": locale }) } });
  const back = () => page.evaluate(() => dispatchEvent(new Event("online")));
  for (const [id, part] of [["sports", "sports"], ["markets", "markets"]]) {
    const at = `#${id} [data-${part}=gap]`, button = what => page.locator(`#${id} [data-${part}=${what}]`);
    /** One page: a title, why, three things to do, and one golden button. */
    const gone = async where => {
      await page.waitForSelector(`${at}:not([hidden]) .start h3`); if (english) assert.equal(await page.textContent(`${at} h3`), "No internet right now", where); assert.equal(await page.locator(`${at} .start-idea:visible`).count(), 3, where);
      assert.ok(await button("refresh").isVisible(), `${where}: looking again is there`); assert.ok(!await button("brief").isVisible(), `${where}: nothing is there to read aloud`); assert.ok(!await button("again").isVisible(), `${where}: one way to look again`);
      const gold = await page.evaluate(id => [...document.querySelectorAll(`#${id} .now-gold`)].filter(node => node.checkVisibility()).map(node => node.dataset[id]), id); assert.deepEqual(gold, ["refresh"], `${where}: one golden button`);
      const said = await page.evaluate(id => { let n = 0; const walk = document.createTreeWalker(document.getElementById(id), NodeFilter.SHOW_TEXT); for (let each; each = walk.nextNode();) if (/reach the internet/.test(each.data) && each.parentElement.checkVisibility() && !each.parentElement.closest(".sr-only")) n++; return n; }, id); if (english) assert.equal(said, 1, `${where}: said once`);
      assert.ok(await page.evaluate(at => { const all = document.querySelector(at); return all.scrollWidth <= all.clientWidth + 1; }, at), `${where}: fits`);
    };
    fault = HOST; await openAbility(page, `nav-${id}`); await gone(id); await page.waitForTimeout(450); await shot(`${name}-${id}`);
    // Looked at again, by itself and by hand: the page stands still and keeps what is marked on it.
    await page.locator(`${at} .start-idea`).nth(1).focus(); await page.evaluate(at => { document.querySelector(`${at} .start`).dataset.was = "here"; }, at);
    await back(); await page.waitForTimeout(250); await button("refresh").click(); await page.waitForTimeout(250);
    assert.equal(await page.locator(`${at} .start[data-was=here]`).count(), 1, `${id}: the same page, not a new one`); await gone(`${id} looked at again`);
    if (id === "sports") {
      for (const tab of ["news", "games"]) { await page.click(`#sports [data-tab=${tab}]`); await gone(`sports ${tab}`); }
      await page.click("#sports [data-league=nfl]"); for (const tab of ["title", "table"]) { await page.click(`#sports [data-tab=${tab}]`); await gone(`sports ${tab}`); }
      // One source alone is not the internet.
      fault = "Polymarket did not answer. Check the internet connection."; await page.click("#sports [data-tab=title]"); await page.waitForFunction(() => document.querySelector("#sports").dataset.gap === "one"); if (english) assert.equal(await page.textContent(`${at} h3`), "Polymarket is not answering");
      fault = HOST; await page.click("#sports [data-tab=table]"); await gone("sports table");
    }
    // The connection comes back, and so does what was asked for.
    fault = ""; await back(); await page.waitForFunction(id => !document.getElementById(id).hasAttribute("data-gap"), id);
    if (id === "sports") { await page.waitForSelector("#sports .odds-table"); assert.ok(await page.isVisible("#sports .odds-table"), "the table that was asked for"); } else { await page.waitForSelector("#markets .markets-list .now-price"); assert.ok(await page.isVisible("#markets .markets-side"), "the list is back"); }
    assert.ok(!await page.isVisible(at)); assert.ok(await button("brief").isVisible(), `${id}: she can read it aloud again`); await page.waitForTimeout(300); await shot(`${name}-${id}-back`);
    // What is on the screen stays when the connection goes later.
    fault = HOST; await back(); await page.waitForTimeout(200); assert.ok(!await page.isVisible(at), `${id}: what came stays`); await leaveView(page, id);
    // Without it the three things lead somewhere.
    if (id === "sports") { await openAbility(page, "nav-sports"); await gone("sports opened again"); await page.locator(`${at} .start-idea`).nth(2).click(); await page.waitForSelector("#words[open]"); assert.equal(await page.locator("#sports[open]").count(), 0); await leaveView(page, "words"); }
  }
  // A court case: no raw words of the program, and nobody is sent to a page that cannot open either.
  fault = HOST; await openAbility(page, "nav-law"); await page.fill("#law-input", "miranda v arizona"); await page.press("#law-input", "Enter"); await page.waitForSelector("#law .law-lost"); assert.equal(await page.locator("#law .law-lost .start-idea").count(), 3); await page.waitForTimeout(900); await shot(`${name}-law`);
  assert.doesNotMatch(await page.textContent("#law"), /resolve that host/); if (english) assert.doesNotMatch(await page.textContent("#law"), /at the source/); assert.equal(await page.locator("#law .law-row .law-gold:visible").count(), 1); await leaveView(page, "law");
  // Add-ons: what came of looking stands where one pressed.
  await page.evaluate(() => document.getElementById("nav-addons").click()); await page.waitForSelector("#addons .start"); await page.locator("#addons .start .pulse-actions button").first().click(); const told = page.locator("#addons .addon-told[data-tone=error]"); await told.waitFor(); await page.waitForTimeout(900);
  const box = await told.boundingBox(); assert.ok(box.y >= 0 && box.y + box.height <= options.viewport.height, "the answer is in sight"); if (english) assert.equal(await told.textContent(), "I can't reach the internet right now. Check the connection, then try again."); await shot(`${name}-addons`);
  assert.deepEqual(errors, []); await context.close(); console.log(`${name}: ok`);
}
await app.close(); console.log("No internet: every check passed.");
