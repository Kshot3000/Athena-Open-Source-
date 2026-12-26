// EXACT-ANSWERS-1 browser proof: letters, lists, hours and pace asked in the chat, on a PC and on a phone,
// without her model.
// Usage: NODE_PATH=$(npm root -g) node tests/exact-answers-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const asked = [], app = await launch(process.argv[2] ?? "/tmp/exact-answers", { answer: said => { asked.push(said); return "From her model."; } });
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].map(async ([size, options]) => {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.voice.settings.v1": JSON.stringify({ autoSpeak: false }) } });
    const answered = words => page.waitForFunction(words => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent.includes(words), words);
    await say("how many r's in strawberry"); await answered("3rd, 8th and 9th");
    await say("put these in alphabetical order: pear, apple, fig"); await answered("apple"); await shot(`${size}-letters`);
    assert.deepEqual(await page.evaluate(() => [...[...document.querySelectorAll("#messages .message .message-content")].at(-1).querySelectorAll("li")].map(node => node.textContent.trim())), ["apple", "fig", "pear"]);
    await say("how many words is that"); await answered("My last answer has 3 words");
    await say("total hours: mon 9-5, tue 10-6, wed 8:30-4"); await answered("23 hours 30 minutes"); await shot(`${size}-hours`);
    await say("if I run 5k in 25 minutes what's my pace"); await answered("8 minutes 3 seconds a mile");
    await say("how many square feet in an acre"); await answered("43,560 square feet"); await shot(`${size}-pace`);
    assert.deepEqual(asked, [], "her model was not asked");
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#messages *")].filter(node => node.checkVisibility() && node.getBoundingClientRect().right > innerWidth + 1).map(node => node.className)), [], `${size}: nothing past the edge`);
    assert.deepEqual(errors, []); await context.close();
  }));
  console.log("Exact answers: PC and phone pass");
} finally { await app.close(); }
