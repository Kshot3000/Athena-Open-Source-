// WORLD-LOOK-1 browser proof: a city at night is no white screen where no close-up comes, what is open or chosen
// is lit, and on a phone nothing of World is cut off or lies over the timeline.
// Usage: NODE_PATH=$(npm root -g) node tests/world-look-browser.mjs [folder]
// The news is a stand-in and no close-up answers. Drawn in software, so this says nothing about speed.
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const now = Date.now(), item = (title, n) => `<item><title>${title}</title><link>https://www.aljazeera.com/${n}</link><description>One sentence that says what happened there today, in plain words.</description><pubDate>${new Date(now - n * 3_600_000).toUTCString()}</pubDate></item>`;
const news = `<rss><channel>${["Japan opens a new railway", "Brazil counts its trees", "Kenya plants a forest", "Norway builds a bridge", "Peru finds an old road", "India sends up a satellite", "Canada opens a park", "Egypt cleans a canal", "Chile maps its glaciers"].map((title, n) => item(title, n + 1)).join("")}</channel></rss>`;
const native = (command, { id } = {}) => { if (command === "world_feed" && id === "news-aljazeera") return { text: news, fetched_at: now, stale: false, note: "" }; throw new Error("Not in this stand-in"); };
const app = await launch(process.argv[2] ?? "/tmp/world-look", { native, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
async function look(size, options) {
  const { page, shot, errors } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.world.sources.v6": "allowed" } });
  const box = which => page.$eval(`#world ${which}`, node => { const { left, top, right, bottom, width } = node.getBoundingClientRect(); return { left, top, right, bottom, width }; });
  const paint = which => page.$eval(`#world ${which}`, node => getComputedStyle(node).backgroundColor);
  await page.evaluate(() => document.getElementById("nav-world").click()); await page.waitForSelector("#world .w-globe canvas");
  const foot = await box(".w-time"), wide = page.viewportSize().width;
  for (const name of ["layers", "events"]) {
    const rest = await paint(`[data-w=${name}-tab]`);
    await page.click(`#world [data-w=${name}-tab]`); await page.waitForSelector(`#world .w-${name}`, { state: "visible" });
    if (name === "events") await page.waitForFunction(() => document.querySelectorAll("#world .w-list button").length > 5);
    await page.waitForTimeout(400); await shot(`${size}-${name}`);
    assert.notEqual(await paint(`[data-w=${name}-tab]`), rest, `${size}: the button of the open list is lit`);
    assert.ok((await box(`.w-${name}`)).bottom <= foot.top + 1, `${size} ${name}: the list ends above the timeline`);
  }
  assert.notEqual(await paint(".w-look [aria-pressed=true]"), await paint(".w-look [aria-pressed=false]"), `${size}: the chosen look is lit`);
  for (const each of await page.$$eval("#world .w-look button", all => all.map(node => [node.textContent, node.getBoundingClientRect().right, node.scrollWidth - node.clientWidth]))) assert.ok(each[1] <= wide && each[2] <= 1, `${size}: ${each[0]} is whole`);
  assert.ok(await page.$eval("#world-input", field => { const c = document.createElement("canvas").getContext("2d"), s = getComputedStyle(field); c.font = s.font; return c.measureText(field.placeholder).width <= field.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); }), `${size}: the hint is read whole`);
  await page.click("#world .w-list button"); await page.waitForSelector("#world .w-card", { state: "visible" }); await page.waitForTimeout(500);
  const card = await box(".w-card"), ask = await box("[data-w=card-ask]"), open = await box("[data-w=card-url]");
  assert.ok(ask.bottom <= card.bottom && open.bottom <= card.bottom, `${size}: both buttons of a card are seen without scrolling`);
  if (size === "phone") assert.ok(Math.abs(ask.top - open.top) < 2 && ask.left > open.right, "phone: they stand side by side");
  await shot(`${size}-card`);
  if (size === "phone") {
    const line = async () => Math.round((await box("#world-time")).top), live = await line();
    await page.evaluate(() => { const slider = document.querySelector("#world-time"); slider.value = "-40"; slider.dispatchEvent(new Event("input", { bubbles: true })); }); await page.waitForTimeout(300);
    assert.ok(await page.isVisible("#world [data-w=now]")); assert.equal(await line(), live, "phone: the timeline stays under the finger"); await shot("phone-past");
    await page.click("#world [data-w=play]"); await page.waitForTimeout(300); assert.ok(await page.isVisible("#world-speed")); assert.equal(await line(), live, "phone: and while it plays");
  }
  if (size === "pc") {
    // Midnight in Tokyo, whatever the hour of this run is.
    await page.evaluate(() => { const slider = document.querySelector("#world-time"), hours = (new Date().getUTCHours() - 15 + 24) % 24 + new Date().getUTCMinutes() / 60; slider.value = String(-hours); slider.dispatchEvent(new Event("input", { bubbles: true })); });
    await page.fill("#world-input", "fly to Tokyo"); await page.press("#world-input", "Enter"); await page.waitForTimeout(9000);
    const light = await page.evaluate(async data => {
      const image = await createImageBitmap(new Blob([Uint8Array.from(atob(data), letter => letter.charCodeAt(0))])), pad = new OffscreenCanvas(image.width, image.height), c = pad.getContext("2d"); c.drawImage(image, 0, 0);
      const { data: all } = c.getImageData(image.width * 0.3, image.height * 0.2, image.width * 0.35, image.height * 0.35); let sum = 0; for (let i = 0; i < all.length; i += 4) sum += (all[i] + all[i + 1] + all[i + 2]) / 3; return sum / (all.length / 4);
    }, (await shot("pc-tokyo-at-night")).toString("base64"));
    assert.ok(light > 4 && light < 90, `Tokyo at night is dark and not empty (${light.toFixed(0)} of 255)`); console.log(`Tokyo at night: ${light.toFixed(0)} of 255`);
  }
  assert.deepEqual(errors, [], size); console.log(`${size}: passed`);
}
try { await Promise.all([look("pc", DESKTOP), look("phone", PHONE)]); } finally { await app.close(); }
