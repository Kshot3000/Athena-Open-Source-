// SUMS-2 browser proof: everyday sums asked in the chat, on a PC and on a phone,
// without her model.
// Usage: NODE_PATH=$(npm root -g) node tests/plain-sums-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const asked = [], app = await launch(process.argv[2] ?? "/tmp/plain-sums", { answer: said => { asked.push(said); return "From her model."; } });
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].map(async ([size, options]) => {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.voice.settings.v1": JSON.stringify({ autoSpeak: false }) } });
    const answered = words => page.waitForFunction(words => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent.includes(words), words);
    await say("average of 80, 90 and 75"); await answered("81.67");
    await say("what's the percent change from 200 to 150"); await answered("25% less");
    await say("$1400 rent split 3 ways"); await answered("$466.67 each"); await shot(`${size}-rent`);
    await say("46 hours at $20 an hour with overtime"); await answered("$980.00 before tax");
    await say("what's my BMI, I'm 5'10 and 180 pounds"); await answered("25.8"); await shot(`${size}-bmi`);
    assert.deepEqual(asked, [], "her model was not asked");
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#messages *")].filter(node => node.checkVisibility() && node.getBoundingClientRect().right > innerWidth + 1).map(node => node.className)), [], `${size}: nothing past the edge`);
    assert.deepEqual(errors, []); await context.close();
  }));
  console.log("Everyday sums: PC and phone pass");
} finally { await app.close(); }
