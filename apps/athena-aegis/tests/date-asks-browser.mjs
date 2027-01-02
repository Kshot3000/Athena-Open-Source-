// DATE-ASKS-2 browser proof: dates and the clocks of two places are answered
// on screen by the app, and her model is never asked.
// Usage: NODE_PATH=$(npm root -g) node tests/date-asks-browser.mjs [output folder]
// Needs Playwright. The native layer is scripted and the browser is set to
// Chicago: this proves the shared UI and the browser's time zone data, not
// Windows or a phone.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url));
const out = resolve(process.argv[2] ?? "date-asks-captures");
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };

function scriptedNative() {
  const rig = window.rig = { asked: [] };
  const commands = {
    qwen_status: () => ({ model: "Qwen3.5-4B", platform: "windows", state: "ready", local_only: true, description: "" }),
    qwen_prepare: () => ({ quick: "off" }), shared_folders: () => [], writable_folders: () => [], pc_model_list: () => [],
    qwen_chat_stream: ({ request }) => { rig.asked.push(request); throw new Error("her model must not be asked"); },
  };
  window.__TAURI__ = { core: { Channel: class {}, invoke: async (name, args) => {
    if (!commands[name]) throw new Error(`${name} is not scripted`);
    return commands[name](args);
  } } };
}

// Wednesday, December 23, 2026, 9:30 in the morning in Chicago.
const NOW = Date.UTC(2026, 11, 23, 15, 30);
const ASKS = [
  ["When it's 3pm in New York, what time is it in London?", "3:00 PM in New York is 8:00 PM in London. London is 5 hours ahead of New York."],
  ["What's 3pm EST in my time?", "3:00 PM Eastern time is 2:00 PM here. You are 1 hour behind Eastern time."],
  ["What's the date next Friday?", "Friday, December 25, 2026, 2 days from now. If you mean the Friday of the week after, that is Friday, January 1, 2027."],
  ["How many business days until January 4?", "6 working days after today, up to and including Monday, January 4, 2027. That leaves out weekends and Christmas Day and New Year's Day."],
  ["When do the clocks change?", "The clocks go forward one hour on Sunday, March 14, 2027, at 2:00 AM, 81 days from now. That is for your time zone, America/Chicago."],
  // WORLD-TIMES-1
  ["What time is it in Florida?", "It is 10:30 AM on Wednesday in Florida. The western Panhandle of Florida, around Pensacola, is an hour behind that."],
  ["Is it too late to call my mom in London?", "It is 3:30 PM on Wednesday in London, so this is a fine time to call."],
  ["And in Tokyo?", "It is 12:30 AM on Thursday in Tokyo, so it is the middle of the night there. Better not call now."],
  ["What day is it there?", "It is Thursday, December 24, 2026 in Tokyo, a day ahead of you. The time there is 12:30 AM."],
];

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
for (const [label, options] of [["desktop", { viewport: { width: 1396, height: 889 } }], ["phone", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]]) {
  const context = await browser.newContext({ ...options, timezoneId: "America/Chicago", locale: "en-US" });
  await context.route("**/*", async route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] }); }
    catch { await route.fulfill({ status: 404, body: "" }); }
  });
  const page = await context.newPage(), errors = [];
  page.setDefaultTimeout(10000);
  page.on("pageerror", error => errors.push(String(error)));
  await page.clock.install({ time: NOW });
  await page.addInitScript(scriptedNative);
  await page.goto("http://localhost/");
  await page.waitForFunction(() => document.querySelector("#sidebar-model")?.textContent.includes("Ready"));
  for (const [ask, want] of ASKS) {
    await page.fill("#prompt", ask); await page.press("#prompt", "Enter");
    await page.waitForFunction(text => [...document.querySelectorAll("#messages .message-athena")].at(-1)?.textContent.includes(text.slice(0, 24)), want);
    const shown = await page.locator("#messages .message-athena >> nth=-1").locator(".message-text, .message-body p").first().innerText();
    // An answer shown as a card has its parts in lines of their own.
    assert.equal(shown.replace(/\s+/g, " ").replace(/ (?=[,.])/g, "").trim(), want, `${label}: ${ask}`);
  }
  assert.deepEqual(await page.evaluate(() => rig.asked), [], `${label}: her model was asked`);
  assert.deepEqual(errors, [], `${label}: page errors`);
  await page.clock.runFor(1500);
  await page.screenshot({ path: join(out, `${label}-dates.png`) });
  console.log(`${label}: ${ASKS.length} questions answered by the app`);
  await context.close();
}
await browser.close();
