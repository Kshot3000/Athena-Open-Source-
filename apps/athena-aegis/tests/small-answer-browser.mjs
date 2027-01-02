// SMALL-CARD-1, SIGN-LINE-1, ODDS-CARD-1 on a PC, a phone and a small one: a joke, a fact, what was told, a birthday, timers, short answers of tools, odds and a chart.
// Usage: NODE_PATH=$(npm root -g) [ONLY=desktop,phone,small,strong] node tests/small-answer-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";
import { answers } from "./odds-fixtures.mjs";
import * as M from "./markets-fixtures.mjs";

const give = answers(Date.now()), native = (command, { kind, query } = {}) => { if (command !== "now_feed") throw new Error("Not in this stand-in"); let value; try { value = give(kind, query); } catch { value = undefined; } value ??= M.answer(kind, query); return { text: typeof value === "string" ? value : JSON.stringify(value), fetched_at: Date.now(), stale: false, note: "" }; };
const ASKS = [["set a timer for 5 minutes", ".set-card", 1], ["set a timer for 10 minutes called pasta", ".set-card", 1], ["what timers are running", ".money-list>.money-row", 2, /^2 timers are running:/], ["tell me a joke", ".small-card[data-small=joke]>.figure-most", 1], ["tell me a fun fact", ".small-card[data-small=fact]>.figure-rest", 1], ["I parked on level 3", "p", 1], ["where did I park", ".small-card[data-small=told]>.figure-most", 1, /^On level 3\. You told me that today at /],
  ["remember that Mom's birthday is March 3", ".done-card", 1], ["who's birthday is next", ".small-card[data-small=birthday]>.figure-most", 1, /^Mom, \p{L}+, March 3, in \d+ days?\.$/u], ["when is Mom's birthday", ".small-card[data-small=day]>.exact-leaf", 1], ["what's on my calendar today", ".sign-line", 1, /^Nothing is on your calendar today\.$/],
  ["who is favored in the Texans game", ".live-card>.live-share", 3, /The odds give them 72%, Polymarket gives them 74%, and ESPN's forecast says 71%\. These are prices, not advice\.$/], ["who will win the Super Bowl", ".live-card>.live-share", 3, /^To win the Super Bowl, Polymarket has /], ["show me the chart of Apple", ".live-signs .live-bead", 5, /^Apple \(AAPL\) .* 3 of 5 signs lean up and 2 lean down\./]];
const app = await launch(process.argv[2] ?? "/tmp/small-answer", { native }), only = process.env.ONLY?.split(",");
for (const [label, options] of [["desktop", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["strong", PHONE]].filter(([label]) => !only || only.includes(label))) {
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce", timezoneId: "America/Chicago" }, { storage: { "athena.sounds.v1": "off", "athena.tool.permissions.v1": JSON.stringify({ "web-fetch": "allow" }) } });
  if (label === "strong") await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
  for (const [at, [words, look, many, form]] of ASKS.entries()) {
    const before = await page.evaluate(() => document.querySelectorAll("#messages .message").length); await say(words);
    await page.waitForFunction(before => { const all = document.querySelectorAll("#messages .message"); return all.length > before + 1 && !/^(?:Looking|I am looking|One moment)/.test(all[all.length - 1].querySelector(".message-content").textContent); }, before);
    await page.evaluate(() => document.querySelector("dialog[open]")?.close()); await page.waitForTimeout(400);
    const got = await page.evaluate(look => { const node = [...document.querySelectorAll("#messages .message .message-content")].at(-1); return { many: node.querySelectorAll(look).length, text: node.textContent }; }, look);
    assert.equal(got.many, many, `${label}: ${words}: ${got.text}`); if (form) assert.match(got.text, form); await shot(`${label}-${String(at + 1).padStart(2, "0")}`);
  }
  assert.deepEqual(await tooWide(page, ".message-content,.small-card,.sign-line,.live-card,.live-share,.money-row"), [], `${label}: nothing is wider than the page`); assert.deepEqual(errors, []); await context.close();
}
await app.close(); console.log("SMALL-CARD-1 proof passed");
