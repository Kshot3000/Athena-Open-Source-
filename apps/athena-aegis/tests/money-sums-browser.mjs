// MONEY-2 browser proof: a loan asked for in the chat, then one figure changed by
// a short question, on a PC and on a phone, without her model.
// Usage: NODE_PATH=$(npm root -g) node tests/money-sums-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const asked = [], app = await launch(process.argv[2] ?? "/tmp/money-sums", { answer: said => { asked.push(said); return "From her model."; } });
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].map(async ([size, options]) => {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.voice.settings.v1": JSON.stringify({ autoSpeak: false }) } });
    const answered = words => page.waitForFunction(words => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent.includes(words), words);
    await say("Mortgage on 300000 at 6.5% for 30 years"); await answered("$1,896.20 a month");
    await say("and over 15 years?"); await answered("$2,613.32 a month");
    await say("what about 15 vs 30 years at 6%"); await answered("$1,798.65 a month"); await shot(`${size}-loan`);
    await say("which is cheaper 12 rolls for 8.99 or 30 rolls for 18.99"); await answered("63.3 cents each"); await shot(`${size}-price`);
    assert.deepEqual(asked, [], "her model was not asked");
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#messages *")].filter(node => node.checkVisibility() && node.getBoundingClientRect().right > innerWidth + 1).map(node => node.className)), [], `${size}: nothing past the edge`);
    assert.deepEqual(errors, []); await context.close();
  }));
  console.log("Money sums: PC and phone pass");
} finally { await app.close(); }
