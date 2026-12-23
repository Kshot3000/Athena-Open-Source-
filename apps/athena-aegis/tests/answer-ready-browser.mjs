// ANSWER-READY-1 and KEYS-SHOWN-1, in a browser: the taskbar is asked to glow
// when an answer is ready while the owner is in another window, and only
// then; and the menu names its two keys.
// node tests/answer-ready-browser.mjs <folder for pictures>
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

const calls = [];
const app = await launch(process.argv[2] ?? "/tmp/answer-ready", { native: command => { if (command === "window_attention") { calls.push(command); return null; } throw new Error("Not in this stand-in"); }, answer: () => "The sea keeps its own slow time.\nIt gives the shore back every wave." });
const storage = { "athena.keepConversations": "on" };
const { page, errors, shot, say } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, { storage });
await page.waitForTimeout(2500);
const answers = count => page.waitForFunction(wanted => document.querySelectorAll("#messages .message:not(.message-user,.message-pending)").length === wanted && !document.querySelector(".message-pending"), count);
const away = gone => page.evaluate(gone => { document.hasFocus = () => !gone; }, gone);

// The owner is here and reads along: nothing calls them.
await say("write two lines about the sea"); await answers(1); await page.waitForTimeout(500);
assert.deepEqual(calls, []);

// They ask, and go to another window while she writes: one call when the answer stands there.
await away(true);
await say("write two more lines about the sea"); await answers(2); await page.waitForTimeout(500);
assert.deepEqual(calls, ["window_attention"]);

// An answer the app gives at once, with nothing to wait for, calls nobody. Neither does looking at another chat or coming back to this one.
await say("what time is it"); await answers(3); await page.waitForTimeout(500);
assert.deepEqual(calls, ["window_attention"], "an answer at once");
await page.click("#new-chat"); await page.waitForTimeout(600); await page.click("#threads .thread:visible"); await answers(3); await page.waitForTimeout(600);
assert.deepEqual(calls, ["window_attention"], "a chat opened again");

// Back at her window nothing more is asked of the taskbar: Windows ends the glow itself.
await away(false);
await say("and two lines about the shore"); await answers(4); await page.waitForTimeout(500);
assert.deepEqual(calls, ["window_attention"]);

// The menu names the keys while the mouse is in it, and is calm when it is not.
const shown = () => page.evaluate(() => [...document.querySelectorAll("#workspace-menu .oly-tab kbd")].map(key => [key.textContent, getComputedStyle(key).opacity, key.getBoundingClientRect().right <= key.closest("button").getBoundingClientRect().right]));
await page.mouse.move(700, 500); await page.waitForTimeout(500);
assert.deepEqual(await shown(), [["Ctrl N", "0", true], ["Ctrl K", "0", true]]);
await page.mouse.move(120, 620); await page.waitForTimeout(500);
assert.deepEqual(await shown(), [["Ctrl N", "1", true], ["Ctrl K", "1", true]]);
await shot("menu-keys");
// The words of a row are never pushed out by its key.
assert.equal(await page.evaluate(() => [...document.querySelectorAll("#workspace-menu .oly-tab")].every(row => row.scrollWidth <= row.clientWidth + 1)), true);
// The keys do what they say.
await page.keyboard.press("Control+k"); await page.waitForSelector("#oly-panel:not([hidden])"); await page.keyboard.press("Escape"); await page.waitForTimeout(300);
await page.keyboard.press("Control+n"); await page.waitForTimeout(500); assert.equal(await page.evaluate(() => document.querySelectorAll("#messages .message").length), 0);

assert.deepEqual(errors ?? [], []);
await page.context().close();

// In German the key is called Strg, and a phone shows no keys at all.
const german = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce", locale: "de-DE" });
await german.page.waitForTimeout(2500); await german.page.mouse.move(120, 620); await german.page.waitForTimeout(400);
const keys = await german.page.evaluate(() => [...document.querySelectorAll("#workspace-menu .oly-tab kbd")].map(key => key.textContent));
assert.deepEqual(keys, ["Strg N", "Strg K"]);
await german.page.context().close();
const phone = await app.open({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
await phone.page.waitForTimeout(1500);
assert.equal(await phone.page.evaluate(() => [...document.querySelectorAll(".oly-tab kbd")].every(key => getComputedStyle(key).display === "none")), true);
assert.deepEqual(phone.errors ?? [], []);
await phone.page.context().close();
await app.close();
console.log("answer-ready: ok");
