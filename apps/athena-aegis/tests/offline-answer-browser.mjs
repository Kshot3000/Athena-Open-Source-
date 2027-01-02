// OFFLINE-CARD-1 and SET-CARD-2, on a PC, a phone and a small one: a plug out of its socket when nothing came, and how long a timer still runs.
// Usage: NODE_PATH=$(npm root -g) [ONLY=desktop,phone,small,strong] node tests/offline-answer-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const native = command => { if (/remind|notif|schedul/i.test(command)) return null; throw new Error("could not resolve that host"); };
const app = await launch(process.argv[2] ?? "/tmp/offline-answer", { native }), only = process.env.ONLY?.split(",");
for (const [label, options] of [["desktop", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["strong", PHONE]].filter(([label]) => !only || only.includes(label))) {
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off" } });
  if (label === "strong") await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
  const ask = async (words, look) => { const before = await page.evaluate(() => document.querySelectorAll("#messages .message").length); await say(words); await page.waitForFunction(([before, look]) => document.querySelectorAll("#messages .message").length > before + 1 && [...document.querySelectorAll("#messages .message .message-content")].at(-1).querySelector(look), [before, look], { timeout: 9000 }); await page.waitForTimeout(400); return page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1).textContent.trim()); };
  assert.equal(await ask("what's the weather tomorrow", ".offline-card"), "I can't reach the internet right now. Ask me again when the connection is back."); await shot(`${label}-offline`);
  await ask("set a pasta timer for 20 minutes", ".set-card"); assert.match(await ask("how much time is left on the pasta timer", ".set-card .set-dial"), /^Your pasta timer has (?:19|20) minutes left\.$/); await ask("set an alarm for 7 am tomorrow", ".set-card"); assert.match(await ask("when is my alarm", ".set-card .exact-clock"), / is set for tomorrow at 7:00 am\.$/); await shot(`${label}-timer`);
  assert.deepEqual(await tooWide(page, ".message-content,.offline-card,.set-card"), [], `${label}: nothing is wider than the page`); assert.deepEqual(errors, []); await context.close();
}
await app.close(); console.log("OFFLINE-CARD-1 proof passed");
