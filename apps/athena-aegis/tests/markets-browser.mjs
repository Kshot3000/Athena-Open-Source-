// MARKETS-1 browser proof: drives the real app page and files captures.
// Usage: node tests/markets-browser.mjs [output folder]
// Needs Playwright. The native layer is a stand-in that answers with made-up
// prices (markets-fixtures.mjs), so the captures prove the page and its wiring,
// not the live sources, Windows or Android. MARKETS_ANSWERS can name a module
// whose default export (kind, query) answers instead. ONLY=desktop or phone.
import { openAbility } from "./open-ability.mjs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as F from "./markets-fixtures.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url)), out = resolve(process.argv[2] ?? "markets-captures"), only = process.env.ONLY ?? "";
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const live = process.env.MARKETS_ANSWERS ? (await import(pathToFileURL(resolve(process.env.MARKETS_ANSWERS)))).default : null;
let cable = "";
async function answer(kind, query) {
  if (cable) return { error: cable };
  try { return { text: live ? await live(kind, query) : F.answer(kind, query), fetched_at: live ? Date.now() : F.NOW, stale: false, note: "" }; } catch (error) { return { error: String(error.message ?? error) }; }
}
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
async function open(name, options, permission) {
  const context = await browser.newContext({ timezoneId: "America/Chicago", reducedMotion: "reduce", ...options });
  await context.route("**/*", async route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] }); } catch { await route.fulfill({ status: 404, body: "" }); }
  });
  const page = await context.newPage(), errors = []; page.setDefaultTimeout(20000); page.on("pageerror", error => errors.push(String(error)));
  await page.exposeFunction("athenaMarkets", answer);
  if (!live) await page.clock.setFixedTime(F.NOW);
  await page.addInitScript(permission => {
    if (permission) localStorage.setItem("athena.tool.permissions.v1", JSON.stringify({ "web-fetch": permission }));
    globalThis.__TAURI__ = { core: { invoke: async (command, args) => {
      if (command === "qwen_status") return { model: "Qwen3.5-4B", platform: "windows", state: "ready", local_only: true, description: "" };
      if (command !== "now_feed") throw new Error("Not in this stand-in");
      const got = await globalThis.athenaMarkets(args.kind, args.query); if (got.error) throw got.error; return got;
    } } };
  }, permission);
  await page.goto("http://localhost/"); await page.waitForTimeout(1200);
  return { context, page, errors, shot: async id => page.screenshot({ path: join(out, `${name}-${id}.png`) }) };
}
const ready = page => page.waitForFunction(() => document.querySelector("#markets [data-markets=main]").dataset.state === "ready" && document.querySelectorAll("#markets details").length && document.querySelector("#markets .now-story") && document.querySelector("#markets .markets-list .now-price"));
const text = (page, name) => page.textContent(`#markets [data-markets="${name}"]`);
const press = (page, name) => page.click(`#markets [data-markets="${name}"]`);
/** Lit pixels of the chart: a chart that is black passes every other look. */
const drawn = page => page.evaluate(() => [...document.querySelectorAll("#markets .markets-chart canvas")].reduce((sum, canvas) => { if (!canvas.width || !canvas.height) return sum; const data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data; let n = 0; for (let i = 3; i < data.length; i += 16) if (data[i] > 60) n++; return sum + n; }, 0));
const fits = async page => assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#markets *")].filter(node => node.clientWidth && node.scrollWidth > node.clientWidth + 1 && !["inline", "contents"].includes(getComputedStyle(node).display) && !node.closest(".sr-only,.pulse-bar,.now-chart,.markets-chart,.now-rail,.markets-list,strong,svg")).map(node => node.className || node.dataset.markets || node.tagName)), [], "nothing is wider than its place");
const say = async (page, words) => { await page.fill("#prompt", words); await page.press("#prompt", "Enter"); };

async function round(name, options) {
  const { context, page, errors, shot } = await open(name, options), phone = name === "phone";
  await openAbility(page, "nav-markets"); await ready(page); await page.waitForTimeout(500);
  await shot("1-open"); assert.ok(await drawn(page) > 500, "the chart is drawn"); await fits(page);
  if (phone) { await page.evaluate(() => document.querySelector("#markets .markets-pages").scrollIntoView()); await shot("1b-below"); await page.evaluate(() => document.querySelector("#markets .markets-tools").scrollIntoView({ block: "center" })); await shot("1c-tools"); await page.evaluate(() => document.querySelector("#markets .markets-body").scrollTo(0, 0)); }
  // Another range, and every drawing.
  await page.click("#markets [data-range='6m']"); await page.waitForTimeout(600); assert.equal(await page.getAttribute("#markets [data-range='6m']", "aria-pressed"), "true");
  await press(page, "drawings"); await shot("2-indicators"); for (const id of ["bands", "levels", "rsi", "macd"]) await page.check(`#markets [data-look=${id}]`);
  await page.waitForTimeout(400); await page.keyboard.press("Escape"); assert.equal(await page.isVisible("#markets [data-markets=menu]"), false); assert.ok(await page.isVisible("#markets"), "Escape closes the menu first");
  assert.equal(await page.locator("#markets .markets-pane").count(), 2);
  const [rsi, macd, whole] = await page.evaluate(() => [...document.querySelectorAll("#markets .markets-pane"), document.querySelector("#markets .markets-chart")].map(node => { const box = node.getBoundingClientRect(); return { top: box.top, foot: box.bottom }; }));
  assert.ok(macd.top > rsi.foot + 30 && macd.foot < whole.foot - 60, "RSI and MACD are each named in their own pane, clear of the dates"); await shot("3-everything"); await fits(page);
  // The keyboard reads the chart.
  await page.mouse.move(2, 2); await page.focus("#markets [data-markets=chart]"); const last = await text(page, "readout"); await page.keyboard.press("ArrowLeft"); await page.keyboard.press("ArrowLeft"); assert.notEqual(await text(page, "readout"), last, "an arrow reads another bar"); assert.match(await text(page, "status"), /close/);
  // The owner's own price.
  await press(page, "mark"); await page.locator("#markets [data-markets=chart]").evaluate(node => node.scrollIntoView({ block: "center" })); const box = await page.locator("#markets [data-markets=chart]").boundingBox(); await page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.25); await page.waitForTimeout(300);
  assert.match(await text(page, "line"), /Marked/); assert.equal(await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem("athena.markets.v1")).marks).flat().length), 1);
  await press(page, "unmark"); assert.equal(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("athena.markets.v1")).marks).length), 0);
  // Two at once.
  await press(page, "compare"); await page.fill("#markets-other", "bitcoin"); await page.keyboard.press("Enter"); await page.waitForFunction(() => document.querySelector("#markets [data-markets=compare]").textContent === "Stop comparing"); await page.waitForTimeout(400);
  assert.match(await text(page, "line"), /Bitcoin is (?:up|down) [\d.]+%/); await shot("4-compare"); await fits(page); await press(page, "compare"); await page.waitForTimeout(500);
  // A name while it is typed, then the list.
  await page.fill("#markets-input", "nvidia"); await page.waitForSelector("#markets .markets-found:not([hidden]) button"); await shot("5-found"); await page.locator("#markets .markets-found button").first().click(); await page.waitForFunction(() => /NVIDIA/.test(document.querySelector("#markets [data-markets=name]").textContent)); await ready(page);
  const had = await page.getAttribute("#markets [data-markets=watch]", "aria-pressed"); await press(page, "watch"); assert.notEqual(await page.getAttribute("#markets [data-markets=watch]", "aria-pressed"), had);
  await page.click("#markets [data-list=gainers]"); await page.waitForFunction(() => document.querySelectorAll("#markets .markets-list .now-price").length > 3); await page.locator("#markets details summary").first().click(); await page.waitForTimeout(300); await shot("6-movers"); await fits(page);
  await press(page, "close"); assert.equal(await page.locator("dialog[open]").count(), 0);
  // Asked in the chat.
  await say(page, "show me a chart of ethereum over the last 5 years"); await page.waitForSelector("#markets[open]"); await page.waitForFunction(() => /Ethereum/.test(document.querySelector("#markets [data-markets=name]").textContent)); await ready(page); await page.waitForTimeout(400); await shot("7-asked"); await press(page, "close");
  assert.match(await page.evaluate(() => [...document.querySelectorAll("#messages .message")].at(-1).textContent), /Ethereum.*signs.*not a forecast.*Yahoo Finance/s);
  await say(page, "what are the top gainers today"); await page.waitForSelector("#markets[open]"); await page.waitForFunction(() => /Up most right now/.test(document.querySelector("#markets [data-markets=line]").textContent)); await press(page, "close");
  assert.deepEqual(errors, []); await context.close();
}
if (!only || only === "desktop") await round("desktop", { viewport: { width: 1396, height: 889 } });
if (!only || only === "wide") if (!live || only) await round("wide", { viewport: { width: 2560, height: 1369 } });
if (!only || only === "phone") await round("phone", { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
if (!only || only === "states") {
  // Asked first, turned off, and without a connection.
  { const { context, page, shot } = await open("ask", { viewport: { width: 1396, height: 889 } }, "ask"); await openAbility(page, "nav-markets"); await page.waitForSelector("#markets [data-markets=consent]:not([hidden])"); await shot("1"); assert.equal(await page.locator("#markets .markets-list .now-price").count(), 0, "nothing was sent"); await press(page, "agree"); await ready(page); await context.close(); }
  { const { context, page } = await open("deny", { viewport: { width: 1396, height: 889 } }, "deny"); await openAbility(page, "nav-markets"); await page.waitForTimeout(400); assert.match(await text(page, "line"), /Deny/); await context.close(); }
  { cable = "Athena could not resolve that host."; const { context, page, shot } = await open("offline", { viewport: { width: 1396, height: 889 } }); await openAbility(page, "nav-markets"); await page.waitForSelector("#markets [data-markets=gap]:not([hidden])"); await shot("1"); cable = ""; await press(page, "refresh"); await ready(page); await context.close(); }
}
await browser.close(); console.log(`Markets: all passed, captures in ${out}`);
