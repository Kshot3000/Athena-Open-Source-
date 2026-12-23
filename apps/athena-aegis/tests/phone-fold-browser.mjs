// PHONE-FOLD-1 browser proof: folded, unfolded, with the keyboard up, and back.
// Usage: NODE_PATH=$(npm root -g) node tests/phone-fold-browser.mjs [output folder]
// Chromium with a phone's sizes and a stand-in for the native side. It proves
// the layout and the wiring, not a real phone, its speed or its keyboard.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url)), out = resolve(process.argv[2] ?? "phone-fold-captures");
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const { csp } = JSON.parse(await readFile(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8")).app.security;

function standIn() {
  const status = { model: "Qwen3.5-4B", platform: "android", state: "ready", local_only: true, description: "", vision: false };
  globalThis.__TAURI__ = { core: { Channel: class {}, invoke: async command => {
    if (command === "qwen_status" || command === "start_qwen") return status;
    if (command === "pack_list") return [];
    throw new Error("Not in this stand-in");
  } } };
}

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const context = await browser.newContext({ viewport: { width: 411, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce", hasTouch: true, isMobile: true, userAgent: "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36" });
const page = await context.newPage(), errors = [];
page.setDefaultTimeout(8000);
page.on("pageerror", error => errors.push(String(error)));
await page.route("**/*", async route => {
  const path = decodeURIComponent(new URL(route.request().url()).pathname);
  try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"], headers: { "content-security-policy": csp } }); } catch { await route.fulfill({ status: 404, body: "" }); }
});
await page.addInitScript(standIn);
await page.goto("http://localhost/");
await page.waitForFunction(() => typeof globalThis.athenaBack === "function");

const back = () => page.evaluate(() => globalThis.athenaBack());
async function fits(name) {
  const seen = await page.evaluate(() => {
    const box = document.querySelector("#prompt").getBoundingClientRect(), wide = document.scrollingElement;
    return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, w: innerWidth, h: innerHeight, wide: wide.scrollWidth, tall: wide.scrollHeight };
  });
  assert.ok(seen.top >= 0 && seen.bottom <= seen.h && seen.left >= 0 && seen.right <= seen.w, `${name}: the message box is in view ${JSON.stringify(seen)}`);
  assert.ok(seen.wide <= seen.w && seen.tall <= seen.h, `${name}: the page does not slide about ${JSON.stringify(seen)}`);
  await page.screenshot({ path: join(out, `${name}.png`) });
}

const shapes = { folded: [411, 900], "folded-keyboard": [411, 520], unfolded: [750, 790], "unfolded-keyboard": [750, 430], "folded-again": [411, 900] };
for (const [name, [width, height]] of Object.entries(shapes)) {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(400);
  await fits(name);
}

// Back: one thing at a time, and only then out of the app.
while (await back());
await page.locator("#mobile-menu").click();
await page.locator("#oly-find").click();
assert.equal(await back(), true);
assert.equal(await page.locator("#oly-panel").isHidden(), true, "back closes Find");
await page.locator("#mobile-menu").click();
assert.equal(await back(), true);
assert.equal(await page.evaluate(() => document.body.classList.contains("menu-open")), false, "back closes the menu");
await page.evaluate(() => document.querySelector("#about-dialog").showModal());
assert.equal(await back(), true);
assert.equal(await page.locator("dialog[open]").count(), 0, "back closes a window");
assert.equal(await back(), false, "with nothing open, Android puts Athena in the background");
await page.locator("#prompt").fill("still here");
await fits("ready");
assert.deepEqual(errors, []);
await browser.close();
console.log("Phone fold proof passed:", out);
