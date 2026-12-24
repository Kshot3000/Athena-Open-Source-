// OFFLINE-2 browser proof: with no internet World, Last 30 days and Maps say so
// once and in plain words, offer what works without it, and go on by
// themselves when it is back.
// Usage: NODE_PATH=$(npm root -g) node tests/offline-views-browser.mjs [folder]
// The native layer is a stand-in that fails with the words the real one uses.
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const NO_NAME = "Athena could not resolve that host.", day = new Date().toISOString().slice(0, 10);
let mode = "none", quakes = 0;
const app = await launch(process.argv[2] ?? "/tmp/offline-views", { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  native(command, { id, source, kind } = {}) {
    if (command === "map_areas") return [];
    if (!/^(?:world_|now_feed|research_feed)/.test(command)) throw new Error("Not in this stand-in");
    if (id === "quakes") quakes++;
    if (mode === "stay") throw new Error("Athena is set to stay offline. Turn that off in Privacy to use the internet.");
    if (mode === "none" || (mode === "saved" || mode === "one") && id !== "quakes") throw new Error(NO_NAME);
    if (command === "research_feed") return { source, withheld: 0, from: day, to: day, items: source === "hackernews" ? [{ id: "a", title: "Tram opens in Oslo", url: "https://news.ycombinator.com/item?id=1", date: day, created: day, engagement: { points: 9, comments: 1 }, text: "" }] : [] };
    if (id === "quakes") return { text: JSON.stringify({ features: [{ id: "q1", properties: { mag: 6.1, place: "12 km S of Oslo, Norway", time: Date.now() - 9e6, url: "https://earthquake.usgs.gov/earthquakes/eventpage/q1", type: "earthquake" }, geometry: { coordinates: [10.7, 59.9, 10] } }] }), fetched_at: Date.now() - 3 * 3_600_000, stale: mode === "saved", note: mode === "saved" ? NO_NAME : "" };
    throw new Error(`${kind ?? id} did not answer. Check the internet connection.`);
  } });
const allowed = { "athena.tool.permissions.v1": JSON.stringify({ "web-fetch": "allow" }) };
try {
  for (const [name, options] of [["pc", { viewport: { width: 1396, height: 889 } }], ["phone", { ...PHONE, deviceScaleFactor: 1 }]]) {
    mode = "none";
    const { page, errors, shot, context } = await app.open(options, { storage: allowed });
    const press = words => page.evaluate(words => [...document.querySelectorAll("#world button")].find(button => button.textContent === words).click(), words), world = selector => page.locator(`#world ${selector}`);
    const go = id => page.evaluate(id => document.getElementById(id).click(), id), online = () => page.evaluate(() => dispatchEvent(new Event("online")));

    await go("nav-world"); await page.waitForSelector("#world [data-w=offline]:not([hidden])", { timeout: 60_000 });
    assert.match(await world("[data-w=offline]").textContent(), /^No internet right now The globe still works\. I look again every minute\.$/);
    await page.waitForTimeout(3000); await shot(`${name}-world`);
    await press("Layers"); await page.waitForTimeout(300); await shot(`${name}-world-layers`);
    assert.equal(await world("[data-w=layers] small").filter({ visible: true }).count(), 0, "the layers do not each say it again");
    assert.doesNotMatch(await world("[data-w=layers]").textContent(), /resolve that host/);
    const line = await world("[data-w=offline]").boundingBox();
    for (const other of ["[data-w=events-tab]", ".w-layers", "[data-w=mute]"]) { const box = await world(other).boundingBox(); assert.ok(line.x >= box.x + box.width || box.x >= line.x + line.width || line.y >= box.y + box.height || box.y >= line.y + line.height, `the line keeps clear of ${other}`); }
    assert.ok(line.x >= 0 && line.x + line.width <= options.viewport.width);
    await press("Layers"); await press("Events"); assert.equal(await world("[data-w=empty]").textContent(), "No internet right now, so there is nothing to list."); await press("Events");
    await press("Brief me"); await page.waitForFunction(() => /so I can't tell you what's happening in the world\.$/.test(document.querySelector("#world [data-w=caption]").textContent)); await shot(`${name}-world-brief`);
    // A question looked up beside the chat ends with its answer, not with "Looking that up…".
    await page.waitForFunction(() => document.querySelector("#world").dataset.briefing === "false"); await page.fill("#world-input", "what is the weather in Tokyo"); await page.press("#world-input", "Enter");
    await page.waitForFunction(() => /can't reach the internet/.test(document.querySelector("#world [data-w=caption]").textContent) && !/what's happening/.test(document.querySelector("#world [data-w=caption]").textContent)); await shot(`${name}-world-question`);
    // Only one source answers: the others say why in one short line each.
    mode = "one"; await page.waitForTimeout(5200); const before = quakes; await online(); await page.waitForSelector("#world [data-w=offline]", { state: "hidden" }); assert.ok(quakes > before);
    assert.equal(await world("[data-w=layer-disasters] small").textContent(), "This source can't be reached right now."); await press("Layers"); await page.waitForTimeout(300); await shot(`${name}-world-one`); await press("Layers");
    // What was saved earlier is said to be saved.
    mode = "saved"; await page.evaluate(() => document.getElementById("world").close()); await page.waitForTimeout(5200); await go("nav-world"); await page.waitForSelector("#world [data-w=offline]:not([hidden])");
    assert.match(await world("[data-w=offline-more]").textContent(), /^This is what I last saved\./); await page.waitForTimeout(1500); await shot(`${name}-world-saved`);
    mode = "stay"; await page.evaluate(() => document.getElementById("world").close()); await page.waitForTimeout(5200); await go("nav-world"); await page.waitForFunction(() => /^I'm staying offline/.test(document.querySelector("#world [data-w=offline]").textContent)); await shot(`${name}-world-stay`);
    await page.evaluate(() => document.getElementById("world").close());

    mode = "none"; await go("nav-pulse"); await page.waitForSelector("#pulse[open]"); await page.waitForTimeout(500); await page.fill("#pulse [data-pulse=topic]", "tram"); await page.click("#pulse [data-pulse=go]"); await page.waitForSelector("#pulse[data-gap]");
    assert.match(await page.textContent("#pulse [data-pulse=status]"), /^No internet right now\./); await page.waitForTimeout(1500); await shot(`${name}-month`);
    assert.equal(await page.isVisible("#pulse .pulse-sources"), false); assert.equal(await page.isVisible("#pulse [data-pulse=start]"), false); assert.equal(await page.locator("#pulse [data-pulse=without] button:visible").count(), 3);
    assert.deepEqual(await tooWide(page, "#pulse *, #world *"), []);
    mode = "back"; await online(); await page.waitForSelector("#pulse[data-state=ready]"); assert.equal(await page.locator("#pulse .pulse-story").count(), 1); assert.equal(await page.isVisible("#pulse [data-pulse=without]"), false); await page.waitForTimeout(800); await shot(`${name}-month-back`);
    mode = "none"; await page.click("#pulse [data-pulse=go]"); await page.waitForSelector("#pulse[data-gap]"); await page.locator("#pulse [data-pulse=without] button", { hasText: "Dictionary" }).click(); await page.waitForSelector("#words[open]"); assert.equal(await page.isVisible("#pulse"), false);
    await page.evaluate(() => document.getElementById("words").close()); await page.waitForTimeout(1500);

    await go("nav-map"); await page.waitForSelector("#map[open]"); await page.fill("#map .start input", "Oslo"); await page.press("#map .start input", "Enter"); await page.waitForFunction(() => /I can't reach the internet right now\./.test(document.getElementById("map").textContent)); await page.waitForTimeout(1200); await shot(`${name}-map`);
    assert.deepEqual(errors, []); await context.close(); console.log(name, "passed");
  }
  console.log("Offline views: all passed.");
} finally { await app.close(); }
