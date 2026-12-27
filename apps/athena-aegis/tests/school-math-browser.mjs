// SCHOOL-MATH-1 browser proof: equations, shapes and grades asked in the chat, on a PC and on a phone,
// without her model.
// Usage: NODE_PATH=$(npm root -g) node tests/school-math-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const asked = [], app = await launch(process.argv[2] ?? "/tmp/school-math", { answer: said => { asked.push(said); return "From her model."; } });
try {
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].map(async ([size, options]) => {
    const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.voice.settings.v1": JSON.stringify({ autoSpeak: false }) } });
    const answered = words => page.waitForFunction(words => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent.includes(words), words);
    await say("solve 2x + 3 = 11"); await answered("both sides are 11"); await shot(`${size}-equation`);
    assert.equal(await page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1).querySelectorAll("ol > li").length), 3, "one line for each step");
    await say("solve 2x^2 + 3x - 4 = 0"); await answered("√41"); await shot(`${size}-quadratic`);
    await say("area of a circle with radius 5 inches"); await answered("78.54 square inches");
    await say("and the circumference?"); await answered("31.42 inches");
    await say("what grade do I need on the final"); await answered("Tell me your grade now");
    await say("I have an 85, it's worth 20% and I want a 90"); await answered("110%");
    await say("what's my GPA with A, B+, A-, C"); await answered("3.25"); await shot(`${size}-grades`);
    assert.deepEqual(asked, [], "her model was not asked");
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#messages *")].filter(node => node.checkVisibility() && node.getBoundingClientRect().right > innerWidth + 1).map(node => node.className)), [], `${size}: nothing past the edge`);
    assert.deepEqual(errors, []); await context.close();
  }));
  console.log("School math: PC and phone pass");
} finally { await app.close(); }
