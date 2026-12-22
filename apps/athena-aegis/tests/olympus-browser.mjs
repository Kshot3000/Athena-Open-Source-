// OLYMPUS-APP-1 browser proof: drives the real app page and files captures.
// Usage: node tests/olympus-browser.mjs [output folder]
// Needs Playwright. This is the browser preview of the shared UI, so it says
// nothing about Windows, Android, the model, the microphone or Kokoro.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url));
const out = resolve(process.argv[2] ?? "olympus-captures");
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
export async function launch({ init, ...options }) {
  const context = await browser.newContext(options);
  await context.route("**/*", async route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] }); }
    catch { await route.fulfill({ status: 404, body: "" }); }
  });
  const page = await context.newPage(), errors = [];
  page.on("pageerror", error => errors.push(String(error)));
  if (init) await page.addInitScript(init);
  await page.goto("http://athena.test/");
  return { context, page, errors };
}
const text = name => ({ name, mimeType: "text/plain", buffer: Buffer.from("First line\nSecond line\n".repeat(60)) });
const pressed = (page, area) => page.$$eval(`${area} [aria-pressed=true]`, nodes => nodes.map(node => node.dataset.entity));
const openView = async (page, phone) => {
  if (phone) { await page.click("#mobile-menu"); await page.waitForTimeout(300); }
  await page.click("#nav-constellation");
  await page.waitForTimeout(700);
};
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

async function constellation(label, options, phone) {
  const { context, page, errors } = await launch(options);
  const shot = name => page.screenshot({ path: join(out, `${label}-${name}.png`) });
  await openView(page, phone);
  await page.click('.oly-filter[data-type="file"]');
  assert.match(await page.textContent("#oly-empty"), /No files yet/);
  assert.equal(await page.locator(".oly-orb").count(), 0, "an empty kind draws no orbs");
  await shot("empty-files");
  await page.click('.oly-filter[data-type="all"]');
  await page.waitForTimeout(500);
  await shot("fresh-install");
  await page.click("#oly-close");

  // Real entries through the app's own paths: notes and the chat they create.
  for (const note of ["remember that I like short updates", "remember that the garden plan is due in May"]) {
    await page.fill("#prompt", note);
    await page.press("#prompt", "Enter");
  }
  await openView(page, phone);
  await page.setInputFiles("#oly-file-input", [".env", "Launch plan.md", "Budget.csv", "Research notes.txt"].map(text));
  assert.match(await page.textContent("#oly-withheld"), /withheld 1 chosen file/);
  assert.ok(!(await page.textContent("#olympus")).includes(".env"), "a withheld name is never shown");
  assert.ok(await page.isVisible("#oly-aegis"));
  await page.waitForTimeout(500);
  await shot("aegis-refusal");
  await page.click("#oly-aegis-dismiss");
  await page.setInputFiles("#oly-photo-input", { name: "Harbour.png", mimeType: "image/png", buffer: PNG });
  await page.waitForTimeout(500);
  await shot("everything");

  // Orb and list always agree, whichever one is used.
  const id = "file:Launch plan.md";
  await page.click(`.oly-row[data-entity="${id}"]`);
  await page.waitForSelector("#oly-card pre");
  assert.deepEqual([await pressed(page, "#oly-nodes"), await pressed(page, "#oly-matches")], [[id], [id]]);
  assert.match(await page.textContent("#oly-card"), /First line/);
  await page.waitForTimeout(400);
  await shot("file-open");
  await page.locator('.oly-orb[data-entity="file:Budget.csv"]').dispatchEvent("click");
  await page.waitForFunction(() => document.querySelector("#oly-card h3")?.textContent === "Budget.csv");
  assert.deepEqual(await pressed(page, "#oly-matches"), ["file:Budget.csv"]);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
    document.querySelector("#olympus").scrollWidth <= innerWidth), true, "no sideways scrolling");

  await page.fill("#oly-search", "no such thing");
  assert.match(await page.textContent("#oly-empty"), /Nothing matches/);
  assert.equal(await page.isVisible("#oly-card"), false, "a hidden item is not left selected");
  await page.fill("#oly-search", "");
  await page.click('.oly-row[data-type="photo"]');
  assert.ok(await page.isVisible("#photo-dialog"));
  await page.click("#photo-close");
  assert.ok(await page.isVisible("#olympus"), "closing the photo returns to the constellation");
  await page.click('.oly-row[data-type="session"]');
  assert.equal(await page.isVisible("#olympus"), false);
  assert.ok((await page.textContent("#messages")).includes("short updates"), "a session orb opens the real chat");
  assert.deepEqual(errors, []);
  await context.close();
}

async function stillness() {
  const { context, page } = await launch({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" });
  await openView(page);
  const place = () => page.$eval(".oly-orb", orb => orb.style.transform);
  const before = await place();
  await page.waitForTimeout(400);
  assert.equal(await place(), before, "reduced motion holds every orb still");
  await page.focus(".oly-orb[tabindex='0']");
  await page.keyboard.press("ArrowRight");
  assert.equal(await page.evaluate(() => [...document.querySelectorAll(".oly-orb")].indexOf(document.activeElement)), 1);
  await context.close();
}

await Promise.all([
  constellation("desktop", { viewport: { width: 1440, height: 810 } }, false),
  constellation("phone", { viewport: { width: 390, height: 844 }, hasTouch: true }, true),
  stillness(),
]);
await browser.close();
console.log(`Constellation proof passed. Captures: ${out}`);
