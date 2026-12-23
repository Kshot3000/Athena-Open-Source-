// ASK-AGAIN-1 browser proof, in the real page with a stand-in model: the up arrow in the empty Ask box
// brings back what was asked in this chat, down comes forward again, and words of one's own are never replaced.
// Usage: NODE_PATH=$(npm root -g) node tests/ask-again-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";
const asked = [];
const app = await launch(process.argv[2] ?? "/tmp/ask-again", { answer: said => { asked.push(said); return /capital/i.test(said) ? "Paris." : "About 330 metres."; } });
const { page, errors, shot, say, lastReply } = await app.open(DESKTOP);
await page.waitForTimeout(400);
const box = () => page.inputValue("#prompt"), key = name => page.press("#prompt", name);
// Nothing asked yet: the key does nothing.
await key("ArrowUp"); assert.equal(await box(), "");
await say("what is the capital of France"); await page.waitForFunction(() => /Paris/.test(document.querySelector("#messages").textContent));
await say("how tall is the Eifel tower"); await page.waitForFunction(() => /330 metres/.test(document.querySelector("#messages").textContent));
// Up: the last question, with the cursor at its end. Up again: the one before. At the oldest it stays.
await key("ArrowUp"); assert.equal(await box(), "how tall is the Eifel tower");
assert.equal(await page.$eval("#prompt", node => node.selectionStart), "how tall is the Eifel tower".length); await shot("again");
await key("ArrowUp"); assert.equal(await box(), "what is the capital of France");
await key("ArrowUp"); assert.equal(await box(), "what is the capital of France");
// Down comes forward, and ends at the empty box.
await key("ArrowDown"); assert.equal(await box(), "how tall is the Eifel tower");
await key("ArrowDown"); assert.equal(await box(), "");
// Brought back, a word put right, and asked again: it goes out as typed.
await key("ArrowUp"); await page.evaluate(() => { const node = document.querySelector("#prompt"); node.value = node.value.replace("Eifel", "Eiffel"); node.dispatchEvent(new Event("input", { bubbles: true })); });
const before = asked.length; await key("Enter"); await page.waitForFunction(count => document.querySelectorAll("#messages .message-user").length === count, 3);
assert.equal(asked.length, before + 1); assert.match(asked.at(-1), /Eiffel tower/); assert.equal(await box(), "");
// Words of one's own are never replaced, and the arrows move in them as always.
await page.fill("#prompt", "a thought\nof two lines"); await key("ArrowUp"); assert.equal(await box(), "a thought\nof two lines");
assert.ok(await page.$eval("#prompt", node => node.selectionStart) < 10, "the cursor went up a line");
await key("ArrowDown"); assert.equal(await box(), "a thought\nof two lines");
// The Ask button knows about words brought back, and a new chat has nothing to bring back.
await page.fill("#prompt", ""); await key("ArrowUp"); assert.equal(await box(), "how tall is the Eiffel tower"); assert.equal(await page.$eval("#send-button", node => node.disabled), false);
await page.fill("#prompt", ""); await page.click("#new-chat"); await page.waitForTimeout(300); await key("ArrowUp"); assert.equal(await box(), "");
assert.deepEqual(errors, []);
await app.close(); console.log("Ask again: every check passed.");
