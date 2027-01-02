// PRIVACY-1 browser proof: the Privacy page in the real app page.
// Usage: NODE_PATH=$(npm root -g) node tests/privacy-browser.mjs [output folder]
// The native list is a stand-in; `cargo test went_online` covers the real one.
import { openAbility } from "./open-ability.mjs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url)), out = resolve(process.argv[2] ?? "privacy-captures");
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };

const browser = await chromium.launch();
for (const [label, options] of [["desktop", { viewport: { width: 1440, height: 860 } }], ["phone", { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true }]]) {
  const page = await browser.newPage(options), errors = [];
  page.on("pageerror", error => errors.push(String(error)));
  await page.route("**/*", async route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] }); } catch { await route.fulfill({ status: 404, body: "" }); }
  });
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("seeded")) {
      sessionStorage.setItem("seeded", "1");
      const ts = new Date().toISOString();
      localStorage.setItem("athena.memory.v1", JSON.stringify({ v: 1, notes: [{ id: "a", text: "My sister's birthday is in June", ts }, { id: "b", text: "I like short answers", ts }] }));
      localStorage.setItem("athena.sky.place.v1", JSON.stringify({ name: "Oslo", lat: 59.9, lon: 10.7, zone: "Europe/Oslo" }));
      localStorage.setItem("athena.voice.settings.v1", "{}");
    }
    const now = Date.now(), visit = (minutes, host, address, times = 1) => ({ first: now - minutes * 60e3, last: now - minutes * 60e3, host, address, times });
    let offline = false, visits = [
      visit(2, "html.duckduckgo.com", "https://html.duckduckgo.com/html/?q=quiet+family+tents"), visit(4, "api.open-meteo.com", "https://api.open-meteo.com/v1/forecast?latitude=39.7392&longitude=-104.9903&hourly=temperature_2m"),
      visit(9, "tiles.maps.eox.at", "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/7/48/26.jpg", 64), visit(1500, "huggingface.co", "https://huggingface.co/hexgrad/Kokoro-82M/resolve/main/model.onnx"), visit(1510, "www.example.org", "https://www.example.org/a-page-she-read")];
    const report = () => structuredClone({ offline, visits, keep_days: 30 });
    globalThis.athenaCalls = [];
    globalThis.__TAURI__ = { core: { Channel: class {}, invoke: async (command, args) => {
      athenaCalls.push(command);
      if (command === "online_visits") return report();
      if (command === "online_clear") { visits = []; return report(); }
      if (command === "stay_offline") { offline = args.offline; return report(); }
      if (command === "site_close" || command === "music_forget") return null;
      if (command === "forget_native") { visits = []; return null; }
      throw new Error("Not in this stand-in");
    } } };
  });
  await page.goto("http://localhost/");
  await openAbility(page, "nav-privacy");
  await page.waitForSelector(".privacy-online summary", { state: "attached" });
  // PRIVACY-LOOK-1: on a phone the two lists are two pages, turned by two buttons that carry the figures. A PC shows both.
  const phone = label === "phone", tab = name => page.locator(`[data-privacy=${name}Tab]`), turn = async name => { if (phone) await tab(name).click(); };
  assert.deepEqual([await tab("kept").isVisible(), await page.locator(".privacy-kept").isVisible(), await page.locator(".privacy-online").isVisible()], [phone, true, !phone]);
  if (phone) assert.deepEqual([await tab("kept").textContent(), await tab("online").textContent()].map(words => words.trim().replace(/\s+/g, " ")), ["3What she remembers", "5What went online"]);
  assert.equal(await page.locator(".privacy-words h3").textContent(), "She thinks on this device");
  // Every line has a mark that is really there, and every button is large enough for a finger.
  const marks = await page.locator(".privacy-list .oly-glyph").evaluateAll(all => [...new Set(all.map(node => /[\w-]+\.webp/.exec(node.style.getPropertyValue("--icon"))[0]))]);
  for (const mark of marks) await readFile(join(ui, "assets/signs", mark));
  assert.ok(marks.includes("search.webp") && marks.includes("skies.webp") && marks.includes("memory.webp"), marks.join());
  assert.deepEqual(await page.locator("#privacy button").evaluateAll(all => all.filter(node => node.checkVisibility()).map(node => node.getBoundingClientRect()).filter(box => box.width < 43.5 || box.height < 43.5).length), 0);
  assert.match(await page.locator(".privacy-online").textContent(), /DuckDuckGoWeb search: “quiet family tents”/);
  assert.match(await page.locator(".privacy-online").textContent(), /64 times/);
  const row = name => page.locator(".privacy-kept li", { hasText: name });
  assert.match(await row("asked her to remember").textContent(), /2 notes/);
  assert.match(await row("Chats").textContent(), /Not kept/);
  assert.equal(await page.evaluate(() => document.querySelector("#privacy").scrollWidth <= innerWidth), true, "nothing runs off the side");
  // PRIVACY-GLANCE-1: the answer first, as a figure. Three kinds hold something, and five sites were contacted.
  assert.equal((await page.locator("[data-privacy=keptSum]").textContent()).trim(), "3kinds of things kept");
  assert.equal((await page.locator("[data-privacy=onlineSum]").textContent()).trim(), "5sites contacted in the last 30 days");
  assert.equal(await page.evaluate(() => Math.round(parseFloat(getComputedStyle(document.querySelector("[data-privacy=keptSum] strong")).fontSize)) >= 36), true, "the figure is large");
  // What is empty is one line that opens to the names, each on its own.
  const quiet = page.locator("[data-privacy=empty]"); assert.match(await quiet.locator("summary").textContent(), /^Nothing kept in \d+ other places$/); assert.equal(await quiet.evaluate(node => node.open), false);
  assert.equal(await page.locator("[data-privacy=emptyList] li").first().isVisible(), false); await quiet.locator("summary").click();
  await page.waitForFunction(() => [...document.querySelectorAll("[data-privacy=emptyList] li")].every(li => li.checkVisibility()), null, { timeout: 2000 });
  assert.deepEqual(await page.locator("[data-privacy=emptyList] li").evaluateAll(all => [all.length, all[0].textContent, all.every(li => li.checkVisibility())]), [Number(/\d+/.exec(await quiet.locator("summary").textContent())[0]), "Reminders", true]);
  assert.equal(await page.evaluate(() => document.querySelector("#privacy").scrollWidth <= innerWidth), true, "the names stay inside");
  await page.screenshot({ path: join(out, `${label}-kept.png`) });
  await turn("online"); await page.locator(".privacy-online summary").first().click(); assert.equal(await page.locator(".privacy-online code").first().isVisible(), true);
  await page.screenshot({ path: join(out, `${label}-privacy.png`) });
  await page.getByRole("switch", { name: "Stay offline" }).click();
  await page.waitForSelector("#privacy[data-offline=true]");
  assert.equal(await page.locator("#privacy-state").textContent(), "Offline");
  await page.screenshot({ path: join(out, `${label}-offline.png`) });
  await turn("kept");
  // One press asks, the second deletes, and only that kind goes.
  await row("asked her to remember").getByRole("button", { name: /^Delete/ }).click();
  assert.match(await row("asked her to remember").textContent(), /2 notes/);
  await row("asked her to remember").getByRole("button", { name: /for good/ }).click();
  await page.waitForFunction(() => /Things you asked her to remember/.test(document.querySelector("[data-privacy=emptyList]").textContent));
  assert.equal(await page.locator("#memory-count").textContent(), "0");
  assert.ok(await page.evaluate(() => localStorage.getItem("athena.sky.place.v1")));
  await page.click("#privacy [data-privacy=close]");
  // The same from the Ask bar.
  await page.locator("#menu-backdrop").click({ force: true }).catch(() => {});
  await page.fill("#prompt", "go back online"); await page.press("#prompt", "Enter");
  await page.waitForFunction(() => /I am back online/.test(document.body.textContent));
  assert.equal(await page.locator("#privacy-state").textContent(), "");
  await page.fill("#prompt", "what went online?"); await page.press("#prompt", "Enter");
  await page.waitForSelector("#privacy[open][data-page=online] .privacy-online summary"); await turn("kept");
  const everything = page.locator("[data-privacy=everything] button");
  await everything.click();
  await Promise.all([page.waitForEvent("load"), everything.click()]);
  await page.waitForTimeout(600);
  const left = await page.evaluate(() => Object.keys(localStorage));
  assert.ok(left.includes("athena.voice.settings.v1") && !left.some(k => /memory\.v1|place|conversations\.v1/.test(k)), left.join());
  assert.deepEqual(errors, []);
  console.log(`${label}: ok`);
  await page.close();
}
await browser.close();
