// SCALE-CARD-1, on a PC, a phone and a small one: a reading stands on its scale with the marker in the right zone, and its numbers never touch.
// Usage: NODE_PATH=$(npm root -g) [ONLY=desktop,phone,small,strong,huge] node tests/scale-answer-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const ASKS = [["my blood pressure is 120 over 80", "120 over 80 is a little high (stage 1).", "high", 2], ["is 150 over 95 high", "150 over 95 is high (stage 2).", "more", 2], ["is 72 a good heart rate", "Yes, 72 at rest is normal.", "good", 1], ["my oxygen is 93", "93 is a little under the usual 95 to 100,", "raised", 1], ["is 101 a fever", "Yes, 101° is a fever.", "high", 1], ["my blood sugar is 110", "With diabetes, the usual aim is 80 to 130", "good", 1], ["bmi 5 foot 10, 180 pounds", "Your BMI is 25.8,", "calm", 1]];
const app = await launch(process.argv[2] ?? "/tmp/scale-answer"), only = process.env.ONLY?.split(",");
for (const [label, options] of [["desktop", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["strong", PHONE], ["huge", PHONE]].filter(([label]) => !only || only.includes(label))) {
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce", timezoneId: "America/Chicago" }, { storage: { "athena.sounds.v1": "off" } });
  await page.evaluate(label => { if (label === "strong") document.documentElement.dataset.contrast = "more"; if (label === "huge") document.documentElement.dataset.words = "huge"; }, label);
  for (const [at, [words, opens, tone, scales]] of ASKS.entries()) {
    const before = await page.evaluate(() => document.querySelectorAll("#messages .message").length); await say(words); await page.waitForFunction(before => document.querySelectorAll("#messages .message").length > before + 1, before); await page.waitForTimeout(450);
    const got = await page.evaluate(() => {
      const card = [...document.querySelectorAll("#messages .message .message-content")].at(-1).querySelector(".scale-card"); if (!card) return null;
      const inside = [...card.querySelectorAll(".scale-mark")].every(mark => { const own = mark.getBoundingClientRect(), x = own.left + own.width / 2; return [...mark.parentElement.querySelectorAll(".scale-zone")].some(zone => { const box = zone.getBoundingClientRect(); return zone.dataset.tone === mark.dataset.tone && x >= box.left - 2 && x <= box.right + 2; }); });
      return { text: card.textContent, tone: card.dataset.tone, scales: card.querySelectorAll(".scale-row").length, inside };
    });
    assert.ok(got, `${label}: ${words}`); assert.ok(got.text.startsWith(opens), got.text); assert.deepEqual([got.tone, got.scales, got.inside], [tone, scales, true], `${label}: ${words}`); await shot(`${label}-${at + 1}`);
  }
  assert.deepEqual(await tooWide(page, ".message-content,.scale-card,.scale-board,.figure-rest"), [], `${label}: nothing is wider than the page`); assert.deepEqual(errors, []); await context.close();
}
await app.close(); console.log("SCALE-CARD-1 proof passed");
