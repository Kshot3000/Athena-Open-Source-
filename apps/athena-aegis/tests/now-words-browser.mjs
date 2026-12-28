// NOW-WORDS-1 browser proof: asks the real app page about games and prices.
// Usage: node tests/now-words-browser.mjs [output folder]
// Needs Playwright. The native layer is a stand-in with small made-up samples,
// so this proves the wiring and the page, not the sources or a real device.
// NOW_ANSWERS can name a module whose default export (kind, query) answers instead.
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
const CITY = { Lakers: ["13", "Los Angeles Lakers", "552583"], Celtics: ["2", "Boston Celtics", "008348"], Knicks: ["18", "New York Knicks", "1d428a"] };
const side = (name, home, score, won) => ({ homeAway: home, winner: won, score, team: { id: CITY[name][0], displayName: CITY[name][1], shortDisplayName: name, name, abbreviation: name.slice(0, 3).toUpperCase(), color: CITY[name][2] } });
const game = (id, days, away, home, a, h, tv = []) => ({ id, date: new Date(F.NOW + days * 86_400_000).toISOString(), status: { type: { state: a ? "post" : "pre", completed: Boolean(a), shortDetail: a ? "Final" : "" } }, competitions: [{ broadcasts: tv.length ? [{ market: "national", names: tv }] : [], competitors: [side(home, "home", h, a < h && Boolean(a)), side(away, "away", a, a > h)] }] });
const events = [game("1", -20, "Lakers", "Celtics", 101, 110), game("2", -1, "Knicks", "Lakers", 98, 110), game("3", 1, "Lakers", "Knicks", undefined, undefined, ["NBC"])];
const sample = { teams: { sports: [{ leagues: [{ teams: Object.entries(CITY).map(([name, [id, displayName, color]]) => ({ team: { id, displayName, shortDisplayName: name, name, color } })) }] }] }, schedule: { team: { recordSummary: "24-8", standingSummary: "1st in Pacific Division", seasonSummary: "2026-27" }, events }, scores: { events: [] }, day: { events: [events[2]] }, search: F.news(["Sample headline about the team", "Another sample headline"]), news: F.news(["Sample sports headline"]) };
async function answer(kind, query) {
  try { const value = live ? await live(kind, query) : kind === "quote" ? F.quote(query) : sample[kind] ?? { events: [] }; return { text: typeof value === "string" ? value : JSON.stringify(value), fetched_at: Date.now(), stale: false, note: "" }; }
  catch (error) { return { error: String(error.message ?? error) }; }
}

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
for (const [label, options] of [["desktop", { viewport: { width: 1396, height: 889 } }], ["phone", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]]) {
  const context = await browser.newContext({ timezoneId: "America/Chicago", deviceScaleFactor: Number(process.env.NOW_SCALE ?? 1), ...options });
  await context.route("**/*", async route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] }); } catch { await route.fulfill({ status: 404, body: "" }); }
  });
  const page = await context.newPage(), errors = []; page.setDefaultTimeout(20000); page.on("pageerror", error => errors.push(String(error)));
  await page.exposeFunction("athenaNow", answer); if (!live) await page.clock.setFixedTime(F.NOW);
  await page.addInitScript(() => {
    globalThis.__TAURI__ = { core: { invoke: async (command, args) => {
      if (command === "qwen_status") return { model: "Qwen3.5-4B", platform: "windows", state: "ready", local_only: true, description: "" };
      if (command !== "now_feed") throw new Error("Not in this stand-in");
      const got = await globalThis.athenaNow(args.kind, args.query); if (got.error) throw got.error; return got;
    } } };
  });
  await page.goto("http://localhost/"); await page.waitForTimeout(1500);
  for (const [name, words, want, large] of [
    ["beat", "did the Lakers beat the Celtics", /^No, the Celtics beat the Lakers 110–101/, /Last game.*101.*110/s],
    ["channel", "what channel is the Lakers game on", /^It's on NBC in the US: the Lakers at the Knicks, tomorrow/, /Next game/],
    // The next question goes with that game.
    ["record", "what's their record", /^The Lakers have 24 wins and 8 losses in the 2026-27 season, 1st in the Pacific Division\./, /Lakers/],
    ["day", "what NBA games are on Wednesday", /^NBA tomorrow: The Lakers at the Knicks at 12:00 PM\.$/, null],
  ]) {
    await page.fill("#prompt", words); await page.press("#prompt", "Enter"); await page.waitForSelector("#now[open]");
    await page.waitForFunction(() => { const cards = [...document.querySelectorAll("#now .now-card")]; return cards.length && cards.every(card => card.dataset.state !== "loading"); }); await page.waitForTimeout(300);
    const said = await page.textContent("[data-now=line]"); if (!live) { assert.match(said, want, words); if (large) assert.match(await page.textContent("#now .now-match"), large, `${words}: the game that is meant stands large`); }
    const wide = await page.evaluate(() => [...document.querySelectorAll("#now, .now-grid, .now-card, [data-now=line]")].filter(node => node.scrollWidth > node.clientWidth + 1).map(node => node.className)); assert.deepEqual(wide, [], `${label} ${name} fits its width`);
    await page.screenshot({ path: join(out, `${label}-${name}.png`) }); await page.click("[data-now=close]");
    if (!live) assert.match(await page.evaluate(() => [...document.querySelectorAll("#messages .message")].at(-1).textContent), /Source: ESPN|from ESPN/);
  }
  if (!live) {
    await page.fill("#prompt", "is Tesla up today"); await page.press("#prompt", "Enter"); await page.waitForSelector("#oly-scene:not([hidden])"); await page.waitForTimeout(600);
    assert.match(await page.evaluate(() => [...document.querySelectorAll("#messages .message")].at(-1).textContent), /Yes\. TSLA Test Co \(TSLA\) is at \$210\.00, up 5\.00%/);
    assert.match(await page.innerText("#oly-scene .scene-said"), /^Yes\. /, "the answer stands on the picture too");
    await page.screenshot({ path: join(out, `${label}-tesla.png`) });
  }
  assert.deepEqual(errors, []); await context.close();
}
await browser.close(); console.log(`Right now, asked in ordinary words: all good. Captures in ${out}`);
