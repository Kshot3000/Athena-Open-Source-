// SKY-WORDS-1 browser proof: a question about the sky opens the Night sky with
// its own answer, and "what about tomorrow" follows it. No model is asked.
// Usage: NODE_PATH=$(npm root -g) node tests/sky-words-browser.mjs [folder]
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";

const requests = [];
const app = await launch(process.argv[2] ?? "/tmp/sky-words", { answer: (last, request) => { requests.push(request); return "A guess."; } });
try {
  for (const [name, device] of [["pc", { viewport: { width: 1396, height: 889 } }], ["phone", PHONE]].filter(([each]) => !process.env.ONLY || process.env.ONLY === each)) {
    const { page, errors, shot, say, context } = await app.open({ ...device, reducedMotion: "reduce", timezoneId: "America/Chicago" });
    const ask = async (text, pattern) => {
      await say(text); await page.waitForSelector("#sky[open]");
      const line = (await page.locator('[data-sky="line"]').textContent()).trim(); assert.match(line, pattern, text); assert.ok(!line.includes("\n"));
    };
    const back = async () => { await page.locator('[data-sky="close"]').click(); await page.waitForSelector("#sky", { state: "hidden" }); };
    await ask("what planets can I see tonight", /^From Chicago /); await page.waitForTimeout(2500); await shot(`${name}-planets`); await back();
    assert.match(await page.locator("#messages .message").last().innerText(), /Chicago/); await shot(`${name}-chat`);
    await ask("is it a full moon tonight", /^(?:Yes|No|Almost)[,.]/); await page.waitForTimeout(1500); await shot(`${name}-moon`); await back();
    await ask("when can I see Saturn", /Saturn/); await back(); await ask("what about tomorrow", /Saturn .*tomorrow night/); await back();
    assert.deepEqual(requests, []); assert.deepEqual(errors, []); await context.close();
  }
  console.log("sky words: ok");
} finally { await app.close(); }
