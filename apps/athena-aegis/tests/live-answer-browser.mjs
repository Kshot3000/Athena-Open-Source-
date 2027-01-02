// LIVE-CARD-1, on a PC, a phone, a small one and in high contrast: weather, a price, markets, games and headlines as cards in the chat.
// Usage: NODE_PATH=$(npm root -g) [ONLY=desktop,phone,small,strong] node tests/live-answer-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";
import * as F from "./now-fixtures.mjs";

const sample = { place: F.place, weather: F.weather(), scores: F.scores, yesterday: F.scores, teams: F.teams, schedule: F.schedule, crypto: F.crypto, news: F.news(["Sample headline one, long enough to wrap on to a second line in a narrow card", "Sample headline two", "Sample headline three"]) };
const feed = ({ kind, query }) => { const value = kind === "quote" ? F.quote(query) : sample[kind]; if (!value) throw new Error(`${kind} did not answer.`); return { text: typeof value === "string" ? value : JSON.stringify(value), fetched_at: F.NOW, stale: false, note: "" }; };
const ASKS = [["what's the weather in Denver", ".live-card>.live-day", 2, /^It's 28° in Denver, Colorado with light snow/], ["what's the weather this weekend in Denver", ".live-card>.live-day", 2, /^This weekend in Denver, Colorado: Saturday light rain, high 43°, low 30°, 70%/], ["price of AAPL", ".live-hero[data-state=up] .live-most", 1, /^AAPL Test Co \(AAPL\) is at \$210\.00, up 5\.00% from the previous close/],
  ["how are the markets", ".live-card>.live-row", 6, /^Markets: S&P 500 210\.00, up 5\.00%; /], ["NBA scores", ".live-list .live-game", 4, /^NBA, from ESPN:/], ["did the Lakers win", ".live-card>.live-game", 2, /^The Lakers beat the Suns 118–109 on Sunday, December 20\. Next: /], ["what's in the news", ".live-news .live-headline", 3, /^Top stories right now, from Google News\./]];
const app = await launch(process.argv[2] ?? "/tmp/live-answer", { native: (command, args) => command === "now_feed" ? feed(args) : undefined }), only = process.env.ONLY?.split(",");
for (const [label, options] of [["desktop", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["strong", PHONE]].filter(([label]) => !only || only.includes(label))) {
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce", timezoneId: "America/Denver" }, { storage: { "athena.sounds.v1": "off", "athena.tool.permissions.v1": JSON.stringify({ "web-fetch": "allow" }) } });
  await page.clock.setFixedTime(F.NOW); if (label === "strong") await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
  for (const [at, [words, look, many, form]] of ASKS.entries()) {
    const before = await page.evaluate(() => document.querySelectorAll("#messages .message").length); await say(words);
    await page.waitForFunction(before => { const all = document.querySelectorAll("#messages .message"); return all.length > before + 1 && !/^Looking that up/.test(all[all.length - 1].querySelector(".message-content").textContent); }, before);
    // The answer stands beside her first on a PC, and in Right now for what has its own page there.
    await page.evaluate(() => { [...document.querySelectorAll("#oly-scene button")].find(button => /Back to the chat/.test(button.textContent))?.click(); document.querySelector("dialog[open]")?.close(); }); await page.waitForTimeout(400);
    const got = await page.evaluate(look => { const node = [...document.querySelectorAll("#messages .message .message-content")].at(-1); return { many: node.querySelectorAll(look).length, text: node.textContent }; }, look);
    assert.equal(got.many, many, `${label}: ${words}: ${got.text}`); assert.match(got.text, form); await shot(`${label}-${at + 1}`);
  }
  assert.deepEqual(await tooWide(page, ".message-content,.live-card,.live-row,.live-day,.live-game,.live-headline"), [], `${label}: nothing is wider than the page`); assert.deepEqual(errors, []); await context.close();
}
await app.close(); console.log("LIVE-CARD-1 proof passed");
