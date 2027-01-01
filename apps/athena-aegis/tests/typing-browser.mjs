// TYPING-1: a phone with its keyboard open. The end of the chat stays in sight, and a question of
// several lines has the width of the Ask box to itself.
// node tests/typing-browser.mjs <folder for pictures>
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

const line = n => `Line ${n}: a boiled egg needs about eight minutes, and it keeps well in the fridge for a week.`;
const app = await launch(process.argv[2] ?? "/tmp/typing", { answer: asked => Array.from({ length: /short/.test(asked) ? 4 : 14 }, (_, i) => line(i + 1)).join("\n\n") });
const open = { width: 390, height: 844 }, typing = { width: 390, height: 480 };
const { page, shot, errors } = await app.open({ viewport: open, hasTouch: true, isMobile: true, reducedMotion: "reduce", userAgent: "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36" });
const size = async to => { await page.setViewportSize(to); await page.waitForTimeout(400); };
const ask = async words => { const before = await page.locator(".message-athena,.message-assistant").count(); await page.fill("#prompt", words); await page.keyboard.press("Enter"); await page.waitForFunction(n => document.querySelectorAll(".message").length > n && !document.querySelector(".message-streaming") && document.querySelector("#cancel-chat").hidden, before, { timeout: 20000 }); await page.waitForTimeout(600); };
/** How far the last line of her answer lies under the Ask box. */
const under = () => page.evaluate(() => { const lines = [...document.querySelectorAll(".message:last-child p")].filter(node => node.textContent.startsWith("Line")); return Math.round(lines.at(-1).getBoundingClientRect().bottom - document.querySelector("#workspace-body").getBoundingClientRect().bottom); });
const top = () => page.evaluate(() => document.querySelector("#workspace-body").scrollTop);

await page.waitForTimeout(1000);
await ask("Tell me about eggs please"); await ask("And what about duck eggs, tell me more");
await page.evaluate(() => { document.querySelector("#workspace-body").scrollTop = 1e6; }); await page.waitForTimeout(200);
assert.ok(await under() <= 0); await page.focus("#prompt"); await size(typing);
assert.ok(await under() <= 0, "the keyboard opens and her last line is still in sight"); await shot("typing-end");

await page.keyboard.type("A question of several words, long enough that it goes over three lines of the field on a phone"); await page.waitForTimeout(300);
const box = await page.evaluate(() => { const own = node => document.querySelector(node).getBoundingClientRect(); return { all: own("#composer").width, field: own("#prompt").width, below: own("#send-button").top >= own("#prompt").bottom - 1 }; });
assert.ok(box.field > box.all * .85 && box.below, JSON.stringify(box)); assert.ok(await under() <= 0, "nor does the growing Ask box cover it"); await shot("typing-long");
await page.fill("#prompt", "Short one"); await page.waitForTimeout(300);
assert.ok(await page.evaluate(() => document.querySelector("#composer").getBoundingClientRect().height < 80), "a short question is one line again");
await page.fill("#prompt", ""); await page.evaluate(() => document.activeElement.blur()); await size(open);

await page.evaluate(() => { document.querySelector("#workspace-body").scrollTop = 300; }); await page.waitForTimeout(200);
await page.focus("#prompt"); await size(typing); assert.equal(await top(), 300, "who reads further up keeps the line that is read");
await size(open);
await ask("Now a short one"); await page.focus("#prompt"); assert.ok(await under() <= 0); await size(typing);
assert.ok(await under() <= 0, "the end of a short answer too"); await shot("typing-short-answer");
assert.deepEqual(errors, []); await app.close(); console.log("typing: the end of the chat stays, a long question has the width");
