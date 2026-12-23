// CHAT-CALM-1 browser proof: the name over an answer of the app opens the
// screen it came from, also in a chat from before the last start.
// Usage: NODE_PATH=$(npm root -g) node tests/source-names-browser.mjs [folder]
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/source-names", { answer: () => "Soup." });
try {
  for (const [name, device] of [["pc", { viewport: { width: 1396, height: 889 } }], ["phone", PHONE]]) {
    const { page, errors, shot, say, context } = await app.open({ ...device, reducedMotion: "reduce" }, { storage: { "athena.keepConversations": "on" } });
    const names = () => page.locator("#messages .message-source"), said = text => page.waitForFunction(text => [...document.querySelectorAll("#messages .message-content")].at(-1)?.textContent.includes(text) && !document.querySelector(".message-pending"), text);
    await say("add milk and eggs to my shopping list"); await said("shopping list"); await say("what is 18% of 240"); await said("43.2");
    assert.deepEqual(await names().allTextContents(), ["Lists · on this device", "Worked out · on this device"]);
    assert.deepEqual(await names().evaluateAll(all => all.map(node => node.tagName)), ["BUTTON", "SPAN"], "a sum has no screen to open"); await shot(`${name}-names`);
    // After a new start the chat is drawn before most of the app is there.
    await page.reload(); await page.waitForTimeout(1200);
    await page.evaluate(() => [...document.querySelectorAll("#conversation-list button, #threads button, .thread-row button")].find(node => /shopping|milk/i.test(node.textContent))?.click());
    await page.waitForFunction(() => document.querySelectorAll("#messages .message-source").length === 2);
    await names().first().click(); await page.waitForFunction(() => /milk/i.test([...document.querySelectorAll("dialog[open]")].at(-1)?.innerText ?? "")); await shot(`${name}-opened`);
    assert.deepEqual(errors, []); await context.close();
  }
  console.log("The name over an answer opens the screen it came from.");
} finally { await app.close(); }
