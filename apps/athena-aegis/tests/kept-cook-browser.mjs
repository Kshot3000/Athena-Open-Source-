// KEEP-WORK-1: the recipe that is being cooked, its step and its timer, after the phone has closed the app.
// node tests/kept-cook-browser.mjs <folder for pictures>
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

const SOUP = "## Tomato soup\n\nServes 2\n\n**Ingredients**\n- 2 cups canned tomatoes\n- 1 cup water\n- 1 tsp salt\n\n**Instructions**\n1. Pour the tomatoes and the water into a pot.\n2. Bring it to a boil and simmer for 20 minutes.\n3. Stir in the salt and serve.";
const app = await launch(process.argv[2] ?? "/tmp/kept-cook", { answer: () => SOUP });
const { page, shot, errors, say } = await app.open({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, reducedMotion: "reduce", userAgent: "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36" }, { init: () => { const real = Date.now.bind(Date); Date.now = () => real() + Number(sessionStorage.getItem("later") ?? 0); } });
const open = async () => { await page.evaluate(() => document.getElementById("nav-cook").click()); await page.waitForSelector("#cook[open]"); await page.waitForTimeout(300); }, stands = () => page.evaluate(() => ({ page: document.querySelector("#cook").dataset.page, step: document.querySelector("#cook [data-cook=step]").innerText, timers: document.querySelectorAll("#cook .cook-timer").length }));
const again = async () => { await page.reload(); await page.waitForTimeout(1300); };

await say("give me a recipe for tomato soup"); await page.locator("#messages").getByRole("button", { name: /^Cook/ }).first().click(); await page.waitForSelector("#cook[open]");
await page.click("#cook .cook-need"); await page.click("#cook [data-cook=next]"); await page.click("#cook [data-cook=next]"); await page.getByRole("button", { name: /Start timer, 20 min/ }).click(); await page.waitForSelector("#cook .cook-timer"); await page.waitForTimeout(700);
const was = await stands(); assert.equal(was.page, "step"); assert.match(was.step, /simmer for 20 minutes/); assert.equal(was.timers, 1);

await again(); await open(); assert.deepEqual(await stands(), was, "the same step, and its timer runs"); await shot("step"); assert.match(await page.textContent("#cook"), /Tomato soup/);
await page.click("#cook [data-cook=back]"); await page.click("#cook [data-cook=back]"); assert.equal(await page.getAttribute("#cook .cook-need", "aria-checked"), "true", "what was ready is still ticked");

// Another day it is over, and so is a meal that is eaten.
await page.click("#cook [data-cook=next]"); await page.waitForTimeout(700); await page.evaluate(() => sessionStorage.setItem("later", String(13 * 3_600_000))); await again(); await open(); assert.equal((await stands()).page, "none"); assert.equal(await page.evaluate(() => localStorage.getItem("athena.cook.v1")), null);
assert.deepEqual(errors, []);
await app.close();
console.log("kept-cook: ok");
