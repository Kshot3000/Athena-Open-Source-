// LIVE-NOW-1 browser proof: drives the real app page and files captures.
// Usage: node tests/now-browser.mjs [output folder]
// Needs Playwright. The native layer is a stand-in that answers with the
// small samples in now-fixtures.mjs, so the captures prove the view and its
// wiring, not the live sources, Windows or Android. NOW_ANSWERS can name a
// module whose default export (kind, query, lat, lon) answers instead.
import { openAbility } from "./open-ability.mjs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as F from "./now-fixtures.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url)), out = resolve(process.argv[2] ?? "now-captures");
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const live = process.env.NOW_ANSWERS ? (await import(pathToFileURL(resolve(process.env.NOW_ANSWERS)))).default : null;
const down = new Set(); let cable = "", pollen = {};
const sample = { place: F.place, weather: F.weather(), scores: F.scores, yesterday: F.scores, teams: F.teams, schedule: F.schedule, crypto: F.crypto, coin: { data: { amount: "5", currency: "USD" } }, company: { quotes: [] }, rates: { data: { currency: "USD", rates: { USD: "1", EUR: "0.8", MXN: "20" } } },
  news: F.news(["Sample headline one, long enough to wrap on to a second line in a narrow card", "Sample headline two", "Sample headline three", "Sample headline four", "Sample headline five"]), search: F.news(["Sample search result", "Another sample result"]) };
async function answer(kind, query, lat, lon) {
  if (cable) return { error: cable };
  if (down.has(kind)) return { error: `${kind} did not answer.` };
  if (live) { try { return { text: await live(kind, query, lat, lon), fetched_at: Date.now(), stale: false, note: "" }; } catch (error) { return { error: String(error.message ?? error) }; } }
  const value = kind === "quote" ? (/^[A-Z]{6}=X$/.test(query) ? F.quote(query, { USDMXN: 20, USDJPY: 160, EURUSD: 1.25 }[query.slice(0, 6)], 19, { instrumentType: "CURRENCY", currency: query.slice(3, 6) }) : F.quote(query)) : kind === "air" ? F.air({ pollen }) : sample[kind];
  return { text: typeof value === "string" ? value : JSON.stringify(value), fetched_at: Date.now(), stale: false, note: "" };
}

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
async function open(options, permission, language) {
  const context = await browser.newContext({ timezoneId: "America/Denver", ...options });
  await context.route("**/*", async route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] }); } catch { await route.fulfill({ status: 404, body: "" }); }
  });
  const page = await context.newPage(), errors = [];
  page.setDefaultTimeout(20000);
  page.on("pageerror", error => errors.push(String(error)));
  await page.exposeFunction("athenaNow", answer);
  if (!live) await page.clock.setFixedTime(F.NOW);
  await page.addInitScript(permission => {
    if (permission) localStorage.setItem("athena.tool.permissions.v1", JSON.stringify({ "web-fetch": permission }));
    globalThis.__TAURI__ = { core: { invoke: async (command, args) => {
      if (command === "qwen_status") return { model: "Qwen3.5-4B", platform: "windows", state: "ready", local_only: true, description: "" };
      if (command !== "now_feed") throw new Error("Not in this stand-in");
      const got = await globalThis.athenaNow(args.kind, args.query, args.latitude, args.longitude);
      if (got.error) throw got.error;
      return got;
    } } };
  }, permission);
  if (language) await page.addInitScript(language => localStorage.setItem("athena.language.v1", language), language);
  await page.goto("http://localhost/");
  await page.waitForTimeout(1500);
  return { context, page, errors, shot: async name => page.screenshot({ path: join(out, `${name}.png`) }) };
}
const say = async (page, words) => { await page.fill("#prompt", words); await page.press("#prompt", "Enter"); };
const ask = async (page, words) => { await say(page, words); await page.waitForSelector("#now[open]"); };
// ANSWER-SCENES-1: weather and prices are answered beside her; "More" opens the view.
const SCENES = ["tomorrow", "weather", "coin", "stock"];
async function scene(page, name, words) {
  await say(page, words);
  await page.waitForSelector("#oly-scene:not([hidden])");
  assert.equal(await page.locator("dialog[open]").count(), 0, "nothing opens over her");
  assert.equal(await page.isVisible("#oly-talk"), false, "the conversation makes room");
  // The place for it stands a moment before its picture is in it.
  if (!live) await page.waitForFunction(() => /\d/.test(document.querySelector("#oly-scene").textContent)).catch(() => {}); await page.waitForTimeout(400);
  if (!live) assert.match(await page.textContent("#oly-scene"), { tomorrow: /Denver, Colorado.*39°.*Tomorrow: cloudy.*Low.*21°.*Right now.*28°/s, weather: /Denver, Colorado.*28°.*Light snow.*Open-Meteo/s, coin: /Bitcoin.*\$100,000\.00.*2\.50%.*CoinGecko/s, stock: /AAPL Test Co.*previous close/s }[name]);
  // WEATHER-3D-1: on a PC Olympus itself has the weather, so the flat sky stays away.
  const deep = await page.evaluate(() => innerWidth > 1120 && document.querySelector(".olympus").dataset.night === "alive");
  await page.waitForFunction(on => document.querySelector("#oly-weather").dataset.on === on, String(["weather", "tomorrow"].includes(name) && !deep), { timeout: 5000 });
  await page.waitForTimeout(live ? 3200 : 1000);
  await roomy(page, name);
}
// ANSWER-ROOM-1: on a phone the source has a line of its own, also on a small one, and her sentence keeps off the big number.
async function roomy(page, name, small) {
  const big = page.viewportSize(), sizes = big.width < 760 ? [big, { width: 360, height: 640 }] : [big];
  for (const size of sizes) {
    await page.setViewportSize(size); await page.waitForTimeout(150);
    const at = await page.evaluate(() => {
      const box = what => document.querySelector(`#oly-scene ${what}`)?.getBoundingClientRect(), said = box(".scene-said"), number = box(".scene-big");
      return { source: box("footer small").width, all: box("footer").width, gap: said ? number.top - said.bottom : 99,
        cut: [...document.querySelectorAll("#oly-scene, #oly-scene *")].filter(node => node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).display !== "inline" && !node.closest(".sr-only,.now-chart")).map(node => node.className || node.tagName) };
    });
    assert.deepEqual(at.cut, [], `${name} fits ${size.width} px`);
    assert.ok(at.gap >= 8, `${name}: her sentence is ${at.gap} px from the number`);
    if (size.width < 760) assert.ok(at.source > at.all - 1, `${name}: the source has the whole line at ${size.width} px`);
    if (size !== big && small) await small();
  }
  await page.setViewportSize(big); await page.waitForTimeout(150);
}
const settled = page => page.waitForFunction(() => { const cards = [...document.querySelectorAll("#now .now-card")]; return cards.length && cards.every(card => card.dataset.state !== "loading"); });
const line = page => page.textContent("[data-now=line]");
const lastReply = page => page.evaluate(() => [...document.querySelectorAll("#messages .message")].at(-1)?.textContent ?? "");

for (const [label, options] of [["desktop", { viewport: { width: 1440, height: 860 } }], ["phone", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]].filter(([label]) => !process.env.ONLY || process.env.ONLY === label)) {
  const { context, page, errors, shot } = await open({ deviceScaleFactor: process.env.NOW_SCALE ? Number(process.env.NOW_SCALE) : 1, ...options });
  await openAbility(page, "nav-now"); await settled(page); await page.waitForTimeout(300);
  assert.equal(await page.locator("#now .now-card").count(), 7);
  await shot(`${label}-everything`);
  for (const [name, words] of [["tomorrow", "whats the weather in Denver, CO tomorrow and what should i wear"], ["weather", "what's the weather in Denver, CO"], ["team", "did the Lakers win?"], ["coin", "bitcoin price"], ["stock", "Apple stock"], ["war", "war news"], ["scores", "nba scores"]]) {
    await page.click("[data-now=close]");
    if (SCENES.includes(name)) {
      await scene(page, name, words); await shot(`${label}-scene-${name}`); if (label === "phone") await roomy(page, name, () => shot(`small-scene-${name}`));
      if (name === "weather") { await page.keyboard.press("Escape"); assert.equal(await page.isVisible("#oly-scene"), false); await scene(page, name, words); }
      if (name === "coin") { await page.click("#oly-scene >> text=Back to the chat"); assert.deepEqual([await page.isVisible("#oly-scene"), await page.isVisible("#oly-talk")], [false, true]); assert.match(await lastReply(page), /Source: CoinGecko/); await scene(page, name, words); }
      await page.click("#oly-scene >> text=More"); await page.waitForSelector("#now[open]");
    } else await ask(page, words);
    await settled(page); await page.waitForTimeout(250);
    const said = await line(page);
    if (!live) assert.match(said, { tomorrow: /^Tomorrow in Denver, Colorado: cloudy, high 39°.*Wear a warm coat/, weather: /^It's 28° in Denver, Colorado/, team: /^The Lakers beat the Suns/, coin: /^Bitcoin \(BTC\) is \$100,000/, stock: /^AAPL Test Co/, war: /^War\. From Test Paper/, scores: /^NBA\. Live now/ }[name]);
    const wide = await page.evaluate(() => [...document.querySelectorAll("#now, .now-grid, .now-card")].filter(node => node.scrollWidth > node.clientWidth + 1).map(node => node.className));
    assert.deepEqual(wide, [], `${label} ${name} fits its width`);
    // NOW-GAMES-1: the next game stands large, the last one under it, and nobody is said to have lost a game they won.
    if (name === "team") {
      assert.equal(await page.locator("#now .now-match .now-badge").count(), 2);
      if (!live) { assert.match(await page.textContent("#now .now-match"), /Next game.*(?:Tomorrow|Today)/s); assert.doesNotMatch(await page.textContent("#now .now-day"), /Lost/); }
      assert.ok(await page.evaluate(() => [...document.querySelectorAll("#now .now-badge")].every(node => node.scrollWidth <= node.clientWidth + 1)), "letters fit their badge");
    }
    // SCORES-ROOM-1: days with one game each stand side by side on a PC; on a phone the time stands beside the teams, also on a small one.
    if (name === "scores") {
      const games = () => page.evaluate(() => { const box = node => node.getBoundingClientRect(), days = [...document.querySelectorAll("#now .now-day")].map(box), row = document.querySelector("#now .now-games li"), [when, team] = [row.querySelector("p"), row.querySelector("div")].map(box);
        return { together: days[0].top === days[1].top && days[1].left > days[0].right, beside: when.left >= team.right, cut: [...document.querySelectorAll("#now .now-games :is(li,p,strong)")].filter(node => node.scrollWidth > node.clientWidth + 1).length }; });
      if (!live) assert.deepEqual(await games(), { together: label === "desktop", beside: label === "phone", cut: 0 }, `${label}: games use the room`);
      if (label === "phone") { await page.setViewportSize({ width: 360, height: 640 }); await page.waitForTimeout(150); if (!live) assert.deepEqual(await games(), { together: false, beside: true, cut: 0 }, "a small phone"); await shot("small-scores"); await page.setViewportSize(options.viewport); await page.waitForTimeout(150); }
    }
    // The wide forecast and the large lead story are really drawn on a PC.
    if (label === "desktop" && ["weather", "war"].includes(name)) assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("#now :is(.now-weather, .now-card[data-big] .now-stories)")).display), "grid", `${name} uses the width`);
    await shot(`${label}-${name}`);
    if (name === "weather") { await page.click("[data-now=close]"); assert.match(await lastReply(page), /Source: Open-Meteo/); assert.equal(await page.isVisible("#oly-scene"), true, "the picture is still there"); await page.click("#oly-scene >> text=More"); await page.waitForSelector("#now[open]"); }
    if (name === "stock") { await page.focus("#now .now-hero .now-chart"); await page.keyboard.press("ArrowLeft"); assert.equal(await page.isVisible("#now .now-tip"), true); }
  }
  // NOW-TILES-1: a page of prices is tiles with a chart each on a PC, and rows on a phone, all names in one size.
  await page.click("[data-now=close]"); await say(page, "crypto prices"); await page.waitForSelector("#now[open] .now-prices"); await settled(page); await page.waitForTimeout(250);
  const tiles = await page.evaluate(() => { const list = document.querySelector("#now [data-big] .now-prices"), names = [...list.querySelectorAll("#now .now-name strong")]; return { columns: getComputedStyle(list).display === "grid" ? getComputedStyle(list).gridTemplateColumns.split(" ").length : 1, sizes: new Set(names.map(n => getComputedStyle(n).fontSize)).size, key: document.querySelector("#now .now-key").checkVisibility(), wide: [...list.querySelectorAll("#now .now-price")].filter(n => n.scrollWidth > n.clientWidth + 1).length }; });
  assert.deepEqual(tiles, label === "desktop" ? { columns: 3, sizes: 1, key: true, wide: 0 } : { columns: 1, sizes: 1, key: false, wide: 0 }); await shot(`${label}-tiles`);
  // WEATHER-ASK-1: the thing asked about, a day by its name, then only the day or the place changed.
  await page.click("[data-now=close]"); let count = await page.locator("#messages .message").count();
  for (const [name, words, want] of [["snow", "when will the snow stop in Denver, CO", /light snow in Denver, Colorado right now/], ["friday", "weather in Denver, CO on Friday", /Friday in Denver, Colorado: partly cloudy, high 52°/], ["follow", "what about Saturday?", /Saturday in Denver, Colorado: light rain, high 43°/], ["wind", "how windy is it in Denver, CO", /wind in Denver, Colorado is 10 mph right now/]]) {
    await say(page, words); count += 2;
    await page.waitForFunction(n => { const all = document.querySelectorAll("#messages .message"); return all.length >= n && !/Looking that up/.test(all[all.length - 1].textContent); }, count);
    if (!live) assert.match(await lastReply(page), want); await page.waitForTimeout(1000); await shot(`${label}-ask-${name}`);
    // With her voice off the sentence is the only answer to these, so it is on the screen.
    if (["snow", "wind"].includes(name)) { const words = page.locator("#oly-scene .scene-said"); assert.ok(await words.isVisible()); if (!live) assert.match(await words.textContent(), want); }
  }
  // AIR-POLLEN-1: beside her, then in Right now, with a door from one to the other.
  await say(page, "how's the air quality in Denver, CO"); count += 2; await page.waitForFunction(() => /US index/.test(document.querySelector("#oly-scene:not([hidden])")?.textContent ?? "")); await page.waitForTimeout(1000); await shot(`${label}-scene-air`); await roomy(page, "air", () => shot("small-scene-air"));
  if (!live) { assert.match(await lastReply(page), /moderate right now, 72 on the US index.*Source: Open-Meteo, CAMS/s); assert.match(await page.textContent("#oly-scene"), /Denver, Colorado.*Air quality.*72.*Moderate/s); }
  await page.click("#oly-scene >> text=More"); await page.waitForSelector("#now[open] .now-air .now-chart"); await settled(page); await page.waitForTimeout(1200); await shot(`${label}-air`);
  assert.ok(await page.evaluate(() => { const card = document.querySelector("#now .now-air"); return card.scrollWidth <= card.clientWidth + 1; }), "nothing runs over the side");
  pollen = { grass: [45, 12, 3, 210], birch: [22, 4, 0, 0], mugwort: [0, 0, 0, 0] }; await page.click("#now .now-doors >> text=Pollen"); await settled(page); await page.waitForSelector("#now .now-air .now-word"); await page.waitForTimeout(250); await shot(`${label}-pollen`);
  if (!live) assert.match(await page.textContent("#now .now-air"), /High.*Grass pollen, today.*Denver, Colorado.*Moderate.*Fri210Very high/s);
  await page.click("#now .now-doors >> text=Weather"); await page.waitForSelector("#now .now-sky"); await settled(page); await page.click("[data-now=close]"); pollen = {};
  await openAbility(page, "nav-now"); await settled(page);
  // MONEY-ABROAD-1: an amount in other money, the question after it, and the boxes to change it.
  await page.click("[data-now=close]"); await say(page, "how much is 50 dollars in pesos");
  await page.waitForFunction(() => /Mexican pesos/.test(document.querySelector("#oly-scene:not([hidden])")?.textContent ?? "")); await page.waitForTimeout(live ? 3200 : 1000);
  if (!live) assert.match(await page.textContent("#oly-scene"), /50 US dollars.*1,000.*Mexican pesos.*0\.05 US dollars.*Yahoo Finance.*I took pesos/s);
  await shot(`${label}-scene-money`); await roomy(page, "money", () => shot("small-scene-money"));
  await say(page, "and in yen?"); await page.waitForFunction(() => /Japanese yen/.test(document.querySelector("#oly-scene:not([hidden])")?.textContent ?? ""));
  if (!live) assert.match(await lastReply(page), /50 US dollars is 8,000 Japanese yen, at 160 to the US dollar, as of .*Source: Yahoo Finance/);
  await page.click("#oly-scene >> text=More"); await page.waitForSelector("#now[open] .now-convert"); await settled(page); await page.waitForTimeout(label === "desktop" ? 1500 : 250); await shot(`${label}-money`);
  await page.fill("#now .now-convert input", "1,200"); await page.selectOption("#now .now-convert select >> nth=1", "EUR"); await page.click("#now .now-convert >> text=Convert"); await settled(page);
  if (!live) assert.match(await line(page), /^1,200 US dollars is 960 euros, at 1\.25 to the euro/);
  await page.click("#now .now-convert >> text=Swap"); await page.waitForFunction(() => /^1,200 euros/.test(document.querySelector("[data-now=line]").textContent)); await settled(page);
  await page.fill("#now .now-convert input", "70"); await page.click("#now .now-convert >> text=Swap"); await page.waitForFunction(() => /^70 US dollars/.test(document.querySelector("[data-now=line]").textContent)); await settled(page);
  await page.fill("#now .now-convert input", "lots"); await page.click("#now .now-convert >> text=Convert"); assert.match(await line(page), /amount above zero/);
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#now, .now-grid, .now-card, .now-convert")].filter(node => node.scrollWidth > node.clientWidth + 1).map(node => node.className)), [], `${label} money fits its width`);
  if (!live) {
    // Yahoo has nothing for the pair, then nobody has.
    down.add("quote"); await page.click("[data-now=close]"); await say(page, "30 euros in dollars"); await page.waitForFunction(() => /37\.50/.test(document.querySelector("#oly-scene:not([hidden])")?.textContent ?? "")); assert.match(await lastReply(page), /is about 37\.50 US dollars.*Source: Coinbase/);
    down.add("rates"); await say(page, "30 euros in pesos"); await page.waitForFunction(() => /couldn't get that/.test([...document.querySelectorAll("#messages .message")].at(-1)?.textContent ?? "")); await shot(`${label}-money-down`); down.clear();
    await openAbility(page, "nav-now"); await settled(page);
    // One source down: its card says so and the rest still answer.
    down.add("crypto"); down.add("coin"); await page.click('[data-topic=all]'); await settled(page);
    assert.match(await page.textContent('.now-card[aria-label=Crypto]'), /did not answer/);
    assert.equal(await page.locator('.now-card[data-state=ready]').count(), 6);
    await shot(`${label}-source-down`); down.clear();
    await page.click("[data-now=brief]"); await page.waitForSelector("#now .now-card[data-on]"); await shot(`${label}-briefing`);
    await page.keyboard.press("Escape"); assert.equal(await page.locator("#now .now-card[data-on]").count(), 0); assert.equal(await page.isVisible("#now"), true);
  }
  if (!live) {
    // NOW-OFFLINE-1: the cable is out. One page says so once, and the way back needs nobody.
    cable = "Athena could not resolve that host."; await page.click("[data-topic=all]"); await page.waitForSelector("#now[data-gap] .start");
    assert.equal(await page.locator("#now .now-card").count(), 0); assert.equal(await page.textContent("#now .start h3"), "No internet right now"); assert.match(await line(page), /can't reach the internet/);
    assert.equal(await page.isVisible("[data-now=brief]"), false, "there is nothing to read out");
    const fits = () => page.evaluate(() => { const grid = document.querySelector("#now .now-grid"), box = grid.getBoundingClientRect(), art = grid.querySelector(".start-art").getBoundingClientRect(), last = [...grid.querySelectorAll(".start-idea")].at(-1).getBoundingClientRect(); return art.top >= box.top - 8 && last.bottom <= box.bottom + 1 && grid.scrollWidth <= grid.clientWidth + 1; });
    await page.waitForTimeout(400); assert.equal(await fits(), true, `${label}: all of it is in sight`); await shot(`${label}-no-internet`);
    await page.click("[data-now=refresh]"); await page.waitForFunction(() => /^Still nothing/.test(document.querySelector("[data-now=line]").textContent));
    cable = ""; await page.evaluate(() => dispatchEvent(new Event("online"))); await page.waitForSelector("#now:not([data-gap]) .now-card[data-state=ready]"); await settled(page);
    assert.equal(await page.locator("#now .now-card[data-state=ready]").count(), 7); assert.match(await line(page), /what's happening/); assert.equal(await page.isVisible("[data-now=brief]"), true);
    cable = "Athena is set to stay offline. Turn that off in Privacy to use the internet."; await page.click("[data-topic=weather]"); await page.waitForSelector("#now[data-gap] .start"); await page.waitForTimeout(300); await shot(`${label}-stay-offline`);
    await page.click("#now .start >> text=Open Privacy"); await page.waitForSelector("#privacy[open]"); assert.equal(await page.isVisible("#now"), false); cable = "";
  }
  assert.deepEqual(errors, []); await context.close();
}
if (!live) for (const permission of ["ask", "deny"]) {
  const { context, page, shot } = await open({ viewport: { width: 1440, height: 860 }, reducedMotion: "reduce" }, permission);
  await ask(page, "bitcoin price");
  assert.equal(await page.locator("#now .now-card").count(), 0, "nothing is looked up first");
  await shot(`permission-${permission}`);
  if (permission === "ask") { await page.click("[data-now=agree]"); await settled(page); assert.match(await line(page), /^Bitcoin/); } else assert.match(await line(page), /set to Deny/);
  await context.close();
}
if (!live && (process.env.ONLY ?? "phone") === "phone") {
  // Longer words: the same answers in German.
  const { context, page, errors, shot } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, undefined, "de");
  for (const [name, words, there] of [["weather", "what's the weather in Denver, CO", "28°"], ["stock", "Apple stock", "$210.00"], ["money", "how much is 50 dollars in pesos", "1.000"]]) {
    await say(page, words); await page.waitForFunction(there => document.querySelector("#oly-scene:not([hidden]) .scene-big")?.textContent === there, there); await page.waitForTimeout(1000);
    if (name === "weather") assert.deepEqual(await page.locator("#oly-scene .scene-days li > span:first-child").allTextContents(), ["Heute", "Mi", "Do", "Fr", "Sa", "So", "Mo"]);
    await shot(`german-scene-${name}`); await roomy(page, name, () => shot(`german-small-${name}`));
  }
  await page.click("#oly-scene footer button:last-child"); await page.waitForSelector("#now[open] .now-convert"); await settled(page); await page.waitForTimeout(300); await shot("german-money");
  assert.deepEqual(errors, []); await context.close();
}
await browser.close();
console.log(`Right now: every check passed. Captures in ${out}`);
