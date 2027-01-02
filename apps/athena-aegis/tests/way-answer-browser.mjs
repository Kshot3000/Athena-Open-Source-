// WAY-CARD-1, on a PC, a phone and a small one: two clocks, an arc between two cities, a drive, a loan, sleep and water.
// Usage: NODE_PATH=$(npm root -g) [ONLY=desktop,phone,small,strong] node tests/way-answer-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const ASKS = [["what's the time difference between New York and London", ".way-clock .exact-clock", 2, /^New York is \d hours behind London\. Right now it is .+ in New York and .+ in London\.$/], ["how far is it from Chicago to New York", ".way-arc svg", 1, /^Chicago to New York is about 700 miles/], ["how long to drive 300 miles at 65 mph", ".way-line .figure-most", 1, /^300 miles are about 4 hours 35 minutes of driving/], ["what's the monthly payment on a 20000 loan at 6% for 5 years", ".sum-bar[data-cost]", 1, /^About \$386\.66 a month for 5 years\./], ["how much sleep does a teenager need", ".way-line .figure-most", 1, /^Teenagers need 8 to 10 hours in 24/], ["how much water should I drink", ".way-line .figure-most", 1, /^About 4 to 6 cups/]];
const app = await launch(process.argv[2] ?? "/tmp/way-answer"), only = process.env.ONLY?.split(",");
for (const [label, options] of [["desktop", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["strong", PHONE]].filter(([label]) => !only || only.includes(label))) {
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce", timezoneId: "America/Chicago" }, { storage: { "athena.sounds.v1": "off" } });
  if (label === "strong") await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
  for (const [at, [words, look, many, form]] of ASKS.entries()) {
    const before = await page.evaluate(() => document.querySelectorAll("#messages .message").length); await say(words); await page.waitForFunction(before => document.querySelectorAll("#messages .message").length > before + 1, before); await page.waitForTimeout(450);
    const got = await page.evaluate(look => { const node = [...document.querySelectorAll("#messages .message .message-content")].at(-1); return { many: node.querySelectorAll(look).length, text: node.firstElementChild.textContent }; }, look);
    assert.equal(got.many, many, `${label}: ${words}: ${got.text}`); assert.match(got.text, form); await shot(`${label}-${at + 1}`);
  }
  assert.deepEqual(await tooWide(page, ".message-content,.way-card,.way-clock,.way-words,.way-line"), [], `${label}: nothing is wider than the page`); assert.deepEqual(errors, []); await context.close();
}
await app.close(); console.log("WAY-CARD-1 proof passed");
