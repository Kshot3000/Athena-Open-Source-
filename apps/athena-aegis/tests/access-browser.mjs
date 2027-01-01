// ACCESS-1 browser proof: every screen checked with axe-core, by keyboard and
// at the largest text size.
// Usage: npm i --prefix /tmp/axe axe-core
//        NODE_PATH=$(npm root -g) node tests/access-browser.mjs /tmp/axe/node_modules/axe-core/axe.min.js
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url)), axe = await readFile(process.argv[2], "utf8");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
// Every menu button that opens a screen of its own.
const views = ["", ...[...(await readFile(join(ui, "index.html"), "utf8")).matchAll(/id="([\w-]+)" class="ability" aria-haspopup="dialog"/g)].map(m => m[1])];
const browser = await chromium.launch(), problems = [];

async function page(options) {
  const page = await browser.newPage({ reducedMotion: "reduce", ...options });
  page.on("pageerror", error => problems.push(String(error)));
  await page.route("**/*", async route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] }); } catch { await route.fulfill({ status: 404, body: "" }); }
  });
  // Names, focus and colours do not need the moving pictures, and drawing them without a graphics chip takes minutes.
  await page.addInitScript(() => { for (const kind of [WebGLRenderingContext, WebGL2RenderingContext]) for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) if (kind.prototype[name]) kind.prototype[name] = () => {}; });
  await page.goto("http://localhost/"); await page.waitForTimeout(800); await page.evaluate(axe);
  return page;
}
const show = (page, view) => page.evaluate(view => { document.querySelectorAll("dialog[open]").forEach(d => d.close()); if (view) document.getElementById(view).click(); }, view).then(() => page.waitForTimeout(500));

// Blockly says itself what its blocks are to a screen reader, and axe does not know that way of saying it.
let audit = async function (name, options, prepare) {
  const at = await page(options); await prepare?.(at);
  for (const view of views) {
    await show(at, view);
    for (const line of await at.evaluate(async () => (await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] })).violations.filter(v => !(v.id === "aria-required-children" && v.nodes.every(n => n.html.includes("blocklyBlockCanvas")))).map(v => `${v.impact} ${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(" ")).join(" | ")}`))) problems.push(`${name} ${view || "main"}: ${line}`);
    // A control outside the window that nothing scrolls to is out of reach.
    const lost = await at.evaluate(() => [...(document.querySelector("dialog[open]") ?? document.body).querySelectorAll("button,input,select,textarea,a")].filter(e => {
      if (!e.checkVisibility({ visibilityProperty: true }) || e.classList.contains("skip-link")) return false;
      const box = e.getBoundingClientRect(); if (box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1 && box.left >= -1 && box.top >= -1) return false;
      for (let up = e.parentElement; up; up = up.parentElement) { const s = getComputedStyle(up); if (/auto|scroll/.test(s.overflowY + s.overflowX) && (up.scrollHeight > up.clientHeight + 1 || up.scrollWidth > up.clientWidth + 1)) return false; }
      return e.textContent.trim() !== "Skip to Ask Athena";
    }).map(e => e.id || e.textContent.trim()));
    if (lost.length) problems.push(`${name} ${view || "main"}: out of reach: ${lost.join(", ")}`);
  }
  await at.close();
  console.log(`${name}: ${views.length} screens looked at`);
};

async function captions() {
  const at = await page({ viewport: { width: 1280, height: 800 } });
  await at.keyboard.press("F1"); await at.waitForSelector("#access[open]");
  await at.click("[data-access=captions]");
  assert.equal(await at.getAttribute("[data-access=captions]", "aria-checked"), "true");
  await at.keyboard.press("Escape");
  const same = await at.evaluate(async () => {
    const { createAccess } = await import("./access.mjs"), box = document.getElementById("access-caption");
    const access = createAccess(document.getElementById("access"), { storage: () => localStorage, captionBox: box, notify() {}, motionHeld: () => false });
    access.caption("Hello from Athena."); document.getElementById("nav-now").click(); access.caption("Above every view.");
    const middle = box.getBoundingClientRect(), shown = box.matches(":popover-open") && box.textContent;
    access.caption(""); return [shown, middle.bottom <= innerHeight, box.matches(":popover-open")];
  });
  assert.deepEqual(same, ["Above every view.", true, false]);
  await at.close();
}
// "Save or send" stands under an answer, and this page has none: the real list, opened from another button.
async function ways() {
  const at = await page({ viewport: { width: 1280, height: 800 } });
  const found = await at.evaluate(async () => {
    const { createWays, waysFor } = await import("./answer-keep.mjs");
    createWays(document.getElementById("answer-ways")).show(document.getElementById("new-chat"), waysFor(`${"Words. ".repeat(20)}\n\n| A | B |\n|---|---|\n| 1 | 2 |`, { pc: true }), () => {});
    return [document.querySelectorAll("#answer-ways:popover-open button").length, (await axe.run("#answer-ways")).violations.map(v => v.id)];
  });
  assert.deepEqual(found, [4, []]);
  await at.close();
}
// The menu of a narrow window: every tab can be reached, however low the window.
async function menu() {
  const at = await page({ viewport: { width: 690, height: 430 } });
  await at.click("#mobile-menu");
  for (const tab of await at.locator("#workspace-menu .oly-tab:visible").all()) { await tab.scrollIntoViewIfNeeded(); const box = await tab.boundingBox(); assert.ok(box.y >= 0 && box.y + box.height <= 431, await tab.textContent()); }
  await at.close();
}
// ONLY=normal,phone runs just those ways.
const only = process.env.ONLY?.split(","), all = audit;
audit = async (name, ...rest) => !only || only.includes(name) ? all(name, ...rest) : null;
// 1380 by 860 is the window she opens in; at 200% that is 690 by 430.
await Promise.all([
  audit("normal", { viewport: { width: 1380, height: 860 } }),
  audit("200% text", { viewport: { width: 690, height: 430 } }),
  audit("high contrast", { viewport: { width: 1380, height: 860 }, contrast: "more" }),
  audit("phone", { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true }),
  captions(), ways(),
  menu(),
]);
await browser.close();
assert.deepEqual(problems, []);
console.log(`${views.length} screens, four ways: nothing found`);
