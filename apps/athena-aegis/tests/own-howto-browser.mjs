// OWN-HOWTO-1 browser proof: a question about her own app gets the real steps
// from the app itself, and "Show me" lights up the place.
// Usage: NODE_PATH=$(npm root -g) node tests/own-howto-browser.mjs [folder]
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

let asked = 0;
const app = await launch(process.argv[2] ?? "/tmp/own-howto", { bars: true, answer: () => { asked++; return "From her brain."; } });
const chat = (id, title) => ({ id, title, messages: [{ role: "user", content: "hello there", mode: "athena", ts: new Date(Date.now() - 6e5).toISOString() }, { role: "assistant", content: "A good dinner for six starts with one dish that can wait in the oven. Roast a chicken with lemon and thyme, put potatoes beside it, and make a green salad while it rests. Buy bread and fruit, and nobody leaves hungry.", mode: "athena", ts: new Date(Date.now() - 59e4).toISOString() }] });
const storage = { "athena.keepConversations": "on", "athena.conversations.v1": JSON.stringify({ v: 1, savedAt: new Date().toISOString(), threads: [chat("a", "Dinner for six"), chat("b", "Winter tires")] }) };
try {
  for (const [name, status] of [["sees", { vision: true }], ["blind", {}]]) {
    const { page, shot, errors, context } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "no-preference" }, { storage, status });
    const ask = async words => {
      const before = await page.locator("#messages .message").count();
      await page.fill("#prompt", words); await page.press("#prompt", "Enter");
      await page.waitForFunction(count => document.querySelectorAll("#messages .message").length >= count + 2, before);
      return page.evaluate(() => document.querySelector("#messages .message:last-child .message-content").innerText);
    };
    const show = async () => { await page.locator("#messages .message:last-child .message-action-next", { hasText: "Show me" }).click(); await page.waitForTimeout(150); return page.evaluate(() => { const lit = document.querySelector("[data-found]"); return lit ? lit.id || lit.className : ""; }); };
    const shows = () => page.locator("#messages .message:last-child .message-action-next", { hasText: "Show me" }).count();

    await page.click("#threads .thread-row:not([hidden]) button.thread");
    if (name === "blind") {
      // What this brain can't do is said, and nothing is promised.
      assert.doesNotMatch(await ask("how do i attach a photo"), /Ask about a photo/); assert.equal(await shows(), 0);
      assert.match(await ask("how do i rename a chat"), /Rename/); assert.equal(await shows(), 1);
      assert.deepEqual(errors, []); await context.close(); continue;
    }
    assert.match(await ask("how do i print an answer"), /Save or send.*Print or save as PDF/s);
    assert.match(await show(), /message-keep/); await shot("print");
    assert.match(await ask("how do i attach a photo"), /Ask about a photo/);
    assert.equal(await show(), "attach-photo"); assert.ok(await page.isVisible("#attach-photo"), "the + list is open"); await shot("photo");
    await page.keyboard.press("Escape");
    assert.match(await ask("how do i rename a chat"), /…/);
    assert.match(await show(), /thread-more-ways/);
    assert.match(await ask("How do I change your brain?"), /Models/);
    assert.equal(await show(), "nav-model"); assert.ok(await page.isVisible("#nav-model")); await shot("models");
    // Showing a switch never turns it over.
    await page.click("#oly-home"); await page.click("#threads .thread-row:not([hidden]) button.thread");
    const kept = await page.getAttribute("#chats-kept", "aria-pressed");
    assert.match(await ask("how do i keep my chats"), /Keep my chats/); assert.equal(await show(), "chats-kept"); assert.equal(await page.getAttribute("#chats-kept", "aria-pressed"), kept);
    await page.click("#threads .thread-row:not([hidden]) button.thread");
    assert.match(await ask("where are my reminders"), /Reminders.*My day/s);
    assert.match(await show(), /ability-box/); assert.equal(await page.evaluate(() => document.activeElement.id), "nav-reminders"); assert.ok(await page.isVisible("#nav-reminders")); await shot("reminders");
    await page.click("#threads .thread-row:not([hidden]) button.thread");
    // The glow is gone again, and only the last answer offers to show something.
    await ask("what does the orb do"); assert.equal(await shows(), 0);
    assert.equal(await page.locator("#messages .message-action-next", { hasText: "Show me" }).count(), 0);
    // She can't hear in this preview, and says so where a guess would have named a button.
    for (const words of ["how do i talk to you", "start voice mode", "why are you not talking"]) assert.doesNotMatch(await ask(words), /^$|undefined|null/);
    assert.equal(await page.inputValue("#prompt"), "");
    assert.equal(asked, 0, "none of it went to her brain");
    assert.match(await ask("how do i bake bread"), /From her brain/);
    await page.waitForTimeout(2500); assert.equal(await page.locator("[data-found]").count(), 0);
    assert.deepEqual(errors, []); await context.close();
  }
  console.log("Questions about her own app are answered with the real steps, and Show me lights up the place.");
} finally { await app.close(); }
