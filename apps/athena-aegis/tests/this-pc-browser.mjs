// THIS-PC-1, PRINT-1 and PC-HOWTO-1 browser proof: the file window, the page for
// paper, the volume, how the computer is doing, and "how do I" about Windows with
// the button that opens its page of Settings, all without her model.
// Usage: NODE_PATH=$(npm root -g) node tests/this-pc-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const GB = 1024 ** 3, asked = [], sent = [], pages = []; let loud = { percent: 30, muted: false };
const recipe = "Here is the recipe:\n\n## Pancakes\n\n| What | How much |\n| --- | --- |\n| Flour | 200 g |\n| Milk | 300 ml |\n\n1. Stir it all together.\n2. Bake each side for **two minutes**.";
const app = await launch(process.argv[2] ?? "/tmp/this-pc", { answer: prompt => { asked.push(prompt); return recipe; }, native: (command, args) => {
  if (command === "pc_volume") { sent.push(args); if (args.mute !== null) loud.muted = args.mute; if (args.to !== null) loud = { percent: args.to, muted: false }; if (args.by !== null) loud = { percent: loud.percent + args.by, muted: false }; return loud; }
  if (command === "pc_state") return { memory_bytes: 32 * GB, memory_free_bytes: 2 * GB, disk_bytes: 931 * GB, disk_free_bytes: 400 * GB, up_seconds: 86400 * 12, battery_percent: null, plugged_in: null, address: "192.168.1.20" };
  if (command === "pc_settings") { if (args.page === "wifi" && pages.includes("wifi")) throw "Windows could not open that."; pages.push(args.page); return null; }
  return null;
} });
const { page, errors, shot, say, lastReply } = await app.open({ ...DESKTOP, locale: "en-US" });
const told = async words => { for (let tries = 60; tries--; await page.waitForTimeout(100)) if (words.test(await lastReply())) return; assert.match(await lastReply(), words); };
await page.evaluate(() => { window.printed = []; window.print = () => window.printed.push(document.querySelector("#print-sheet")?.innerText ?? document.querySelector("#print-sheet")?.textContent); });

await say("print this"); await told(/There is nothing here to print yet/);
await say("set volume to 50"); await told(/The volume is at 50%/); await say("turn the volume down"); await told(/at 34%/); await say("mute the computer"); await told(/The sound is off/);
assert.deepEqual(sent.map(({ to, by, mute }) => [to, by, mute]), [[50, null, null], [null, -16, null], [null, null, true]]);
await say("why is my computer so slow"); await told(/It has not been restarted for 12 days/); await shot("slow");
await say("whats my ip address"); await told(/192\.168\.1\.20/);
const button = page.locator(".message-action-next", { hasText: "Windows Settings" });
await say("whats my wifi password"); await told(/Wi-Fi network password/); await shot("howto");
await button.click(); await page.waitForTimeout(200); assert.deepEqual(pages, ["wifi"]); assert.equal(await button.count(), 1);
await button.click(); await told(/could not open that/); assert.equal(await button.count(), 0);
await say("how do i uninstall a program"); await told(/Installed apps/); await say("open it"); await told(/Windows Settings is open at Installed apps/); assert.equal(await button.count(), 0);
await say("open display settings"); await told(/open at Display/); assert.deepEqual(pages, ["wifi", "apps", "display"]);
await say("how do i take a screenshot"); await told(/Windows \+ Shift \+ S/); assert.equal(await button.count(), 0);
assert.equal(asked.length, 0);

await say("give me a pancake recipe"); await told(/Stir it all together/); await say("print that"); await told(/print window is open/);
await page.waitForFunction(() => window.printed.length === 1);
const words = await page.evaluate(() => document.querySelector("#print-sheet").textContent); assert.match(words, /Pancakes/); assert.doesNotMatch(words, /Here is the recipe|Copy|Listen/);
await page.emulateMedia({ media: "print" });
assert.deepEqual(await page.evaluate(() => [...document.body.children].filter(node => node.checkVisibility()).map(node => node.id)), ["print-sheet"]); await shot("paper");
await page.emulateMedia({ media: null }); await page.evaluate(() => dispatchEvent(new Event("afterprint"))); assert.equal(await page.locator("#print-sheet").count(), 0);

await say("add milk, eggs and bread to my shopping list"); await say("print my shopping list"); await page.waitForFunction(() => window.printed.length === 2);
await page.emulateMedia({ media: "print" }); await shot("list"); assert.equal(await page.locator("#print-sheet li").count(), 3); await page.emulateMedia({ media: null }); await page.evaluate(() => dispatchEvent(new Event("afterprint")));

const window_ = page.waitForEvent("filechooser"); await say("read this pdf"); await window_; await told(/Choose the file/);
assert.equal(asked.length, 1); assert.deepEqual(errors, []); await page.close(); await app.close();
console.log("This PC: every check passed.");
