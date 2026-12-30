// SUM-SAY-1 browser proof: everyday sums in other words asked in the chat, on a PC and on a phone,
// without her model.
// Usage: NODE_PATH=$(npm root -g) node tests/say-sums-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const asked = [], app = await launch(process.argv[2] ?? "/tmp/say-sums", { answer: said => { asked.push(said); return "From her model."; } });
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].map(async ([size, options]) => {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.voice.settings.v1": JSON.stringify({ autoSpeak: false }) } });
    const answered = words => page.waitForFunction(words => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent.includes(words), words);
    await say("2 for $5 how much each"); await answered("$2.50 each");
    await say("I paid 40 after a 20% discount, what was the original price?"); await answered("$50.00 before the 20% discount");
    await say("sales tax on 45 at 8.25%"); await answered("$48.71 in all"); await shot(`${size}-prices`);
    await say("half off 60"); await answered("$30.00"); await say("plus 8% tax"); await answered("$32.40");
    await say("which is bigger 3/8 or 5/16"); await answered("3/8 is bigger");
    await say("grams to ounces 250"); await answered("8.818 ounces"); await shot(`${size}-rest`);
    assert.deepEqual(asked, [], "her model was not asked");
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#messages *")].filter(node => node.checkVisibility() && node.getBoundingClientRect().right > innerWidth + 1).map(node => node.className)), [], `${size}: nothing past the edge`);
    assert.deepEqual(errors, []); await context.close();
  }));
  console.log("Sums in other words: PC and phone pass");
} finally { await app.close(); }
