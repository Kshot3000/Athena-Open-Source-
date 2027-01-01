// AGREEMENT-1 browser proof: nobody gets past the user agreement without "I agree", and nobody is asked twice.
// Usage: NODE_PATH=$(npm root -g) node tests/agreement-browser.mjs [output folder]
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url)), out = resolve(process.argv[2] ?? "agreement-captures");
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const { csp } = JSON.parse(await readFile(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8")).app.security;
const browser = await chromium.launch();
const sizes = { pc: { viewport: { width: 1440, height: 860 } }, low: { viewport: { width: 844, height: 390 } },
  phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: "de-DE", userAgent: "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36" } };
await Promise.all(Object.entries(sizes).map(async ([name, options]) => {
  const context = await browser.newContext({ deviceScaleFactor: 2, reducedMotion: "reduce", ...options }), page = await context.newPage(), errors = [];
  page.setDefaultTimeout(15000);
  page.on("pageerror", error => errors.push(String(error)));
  await page.route("**/*", async route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"], headers: { "content-security-policy": csp } }); } catch { await route.fulfill({ status: 404, body: "" }); }
  });
  // The app does not ask a proof (webdriver); this one stands for a person.
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }));
  await page.goto("http://localhost/");
  const agree = page.locator("#agreement"), yes = page.locator("[data-agree=yes]");
  await agree.waitFor(); await page.waitForTimeout(1200);
  await page.screenshot({ path: join(out, `${name}.png`) });
  const box = await yes.boundingBox(), { width, height } = options.viewport;
  assert.ok(box.y >= 0 && box.y + box.height <= height && box.x >= 0 && box.x + box.width <= width, `${name}: the button is in sight`);
  assert.equal(await agree.evaluate(node => node.scrollWidth > node.clientWidth + 1), false, `${name}: nothing runs out at the side`);
  // Escape twice, a close from elsewhere, and a question from elsewhere: it stays.
  await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await page.waitForTimeout(150);
  assert.ok(await agree.evaluate(node => node.open), `${name}: Escape is no yes`);
  await agree.evaluate(node => node.close()); await page.waitForFunction(() => document.querySelector("#agreement").open);
  await page.evaluate(() => { const ask = document.querySelector("#prompt"); ask.value = "what is 2 plus 2"; ask.dispatchEvent(new Event("input", { bubbles: true })); ask.form?.requestSubmit(); });
  await page.waitForTimeout(500);
  assert.equal(await page.locator("#messages .message-content").count(), 0, `${name}: nothing is answered before`);
  if (await page.locator("[data-agree=read]").isVisible()) { await page.locator("[data-agree=read]").click(); await page.screenshot({ path: join(out, `${name}-read.png`) }); }
  // The end of the text can be read.
  await page.locator("[data-agree=whole] p").last().scrollIntoViewIfNeeded(); await page.screenshot({ path: join(out, `${name}-end.png`) });
  await yes.click(); await agree.waitFor({ state: "hidden" });
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("athena.agreement.v1")));
  await page.waitForTimeout(300);
  assert.match(kept.version, /^\d{4}-\d\d-\d\d$/); assert.ok(Math.abs(Date.parse(kept.at) - Date.now()) < 6e4);
  await page.reload(); await page.waitForTimeout(2500);
  assert.equal(await agree.evaluate(node => node.open), false, `${name}: asked once`);
  // It can be read again from About, and closed there.
  await page.evaluate(() => document.querySelector("#nav-about").click());
  await page.locator("[data-about=agreement]").click(); await agree.waitFor(); await page.screenshot({ path: join(out, `${name}-again.png`) });
  assert.equal(await yes.isVisible(), false); await page.locator("[data-agree=close]").click();
  assert.equal(await agree.evaluate(node => node.open), false, `${name}: read again and closed`);
  assert.deepEqual(errors, [], name);
  await context.close();
  console.log(`${name}: ok`);
}));
await browser.close();
