// HOME-1 browser proof: linking a home and working it by hand and by chat.
// Usage: node tests/home-browser.mjs [output folder]
// The native side is a pretend home, so this proves the screen, the sentences
// and the cards. The link itself is proved by live_home in src-tauri/src/home.rs.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { inReach } from "./fixtures/in-reach.mjs";
import { homeThings } from "./fixtures/home.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url)), out = resolve(process.argv[2] ?? "home-captures");
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };

function scriptedNative([platform, made]) {
  window.rig = { done: [], links: [], prompts: 0 };
  const kept = JSON.parse(sessionStorage.home ?? "null"), things = kept?.things ?? made; let status = kept?.status ?? { linked: false, address: "", at_home: false };
  const keep = () => { sessionStorage.home = JSON.stringify({ things, status }); }, states = { unlock: "unlocked", lock: "locked", open: "open", close: "closed" };
  const commands = {
    qwen_status: () => ({ model: "Qwen3.5-4B", platform, state: "ready", local_only: true, description: "", context_tokens: 16384 }),
    shared_folders: () => [], writable_folders: () => [], cancel_generation: () => {}, connection_list: () => [],
    qwen_chat_stream: async () => { rig.prompts++; return { content: "Hello." }; },
    home_status: () => status, home_things: () => structuredClone(things),
    home_link: ({ address, token }) => { rig.links.push([address, token]); if (token !== "good-token") throw "Home Assistant did not accept that token."; status = { linked: true, address: `http://${address}/`, at_home: true }; keep(); return status; },
    home_unlink: () => { status = { linked: false, address: "", at_home: false }; keep(); },
    home_do: ({ ids, action, value }) => { rig.done.push([action, ...(value === null ? [] : [value]), ...ids]); for (const thing of things) if (ids.includes(thing.id)) { if (action === "level") Object.assign(thing, { level: value, state: "on" }); else if (action === "target") thing.target = value; else thing.state = states[action] ?? action; } keep(); },
  };
  window.__TAURI__ = { core: { Channel: class {}, invoke: async (name, args) => { if (!commands[name]) throw new Error(`${name} is not scripted`); return commands[name](args); } } };
}
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
async function run(label, platform, options) {
  const context = await browser.newContext(options), page = await context.newPage(), errors = [];
  page.setDefaultTimeout(30000); page.on("pageerror", error => errors.push(String(error)));
  await page.route("**/*", async route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] }); } catch { await route.fulfill({ status: 404, body: "" }); }
  });
  await page.addInitScript(scriptedNative, [platform, homeThings()]);
  await page.goto("http://localhost/"); await page.waitForFunction(() => document.querySelector("#sidebar-model")?.textContent.includes("Ready"));
  const shot = async name => { await page.waitForTimeout(400); await page.screenshot({ path: join(out, `${label}-${name}.png`) }); };
  const press = name => page.locator("#home").getByRole("button", { name, exact: true }).click(), rig = () => page.evaluate(() => window.rig);
  const said = async (text, answer) => { await page.fill("#prompt", text); await page.press("#prompt", "Enter"); await page.waitForFunction(want => [...document.querySelectorAll("#messages .message-athena")].at(-1)?.textContent.includes(want), answer); };
  const close = () => page.evaluate(() => document.querySelector('#home [data-home="close"]').click()), tile = name => page.locator(".home-tile", { hasText: name });

  // 1. Not linked yet: she says so and shows how. A wrong token is refused.
  await said("turn on the kitchen lights", "I am not linked to your home yet"); await page.waitForSelector("#home[open] .home-link"); await shot("link");
  await page.fill('#home input[name="address"]', "homeassistant.local:8123"); await page.fill('#home input[name="token"]', "bad"); await press("Link my home"); await page.waitForFunction(() => document.querySelector("#home .jobs-problem").textContent.includes("did not accept"));
  await page.fill('#home input[name="token"]', "good-token"); await press("Link my home"); await page.waitForSelector(".home-tile"); assert.equal(await page.evaluate(() => document.querySelector('[data-home="body"]').scrollTop), 0); await shot("rooms");
  assert.equal(await page.evaluate(() => [...document.querySelectorAll(".home-mark")].filter(mark => mark.children.length && [...mark.children].every(image => image.naturalWidth)).length), await page.locator(".home-tile").count());
  if (label === "phone") { await page.evaluate(() => { document.querySelector('[data-home="body"]').scrollTop = 560; }); await shot("rooms-below"); }
  assert.ok(!(await page.evaluate(() => JSON.stringify(localStorage) + document.querySelector("#home").innerHTML)).includes("good-token"));

  // 2. By hand: a switch, a slider, a thermostat.
  await tile("Bedroom light").getByRole("switch").click(); await page.waitForFunction(() => document.querySelector('[data-home="status"]').textContent.includes("Bedroom light is on."));
  await page.getByRole("slider", { name: "Sofa lamp, level" }).press("ArrowRight"); await page.waitForFunction(() => document.querySelector('[data-home="status"]').textContent.includes("Sofa lamp is at 51%."));
  await page.getByRole("button", { name: "Main thermostat, warmer" }).click(); await page.waitForFunction(() => document.querySelector('[data-home="status"]').textContent.includes("71"));
  assert.deepEqual((await rig()).done, [["on", "light.bed"], ["level", 51, "light.sofa"], ["target", 71, "climate.main"]]);
  assert.equal(await tile("Bedroom fan").getByRole("switch").count(), 0);
  await close();

  // 3. By chat, without waking her model. The door waits for a yes.
  await said("turn off the bedroom light", "Bedroom light is off."); await said("which lights are on?", "Sofa lamp is on.");
  await page.fill("#prompt", "Unlock the front door"); await page.press("#prompt", "Enter"); await page.waitForSelector("#home[open] .sites-card"); assert.equal((await rig()).done.length, 4); await shot("ask");
  await press("No"); await page.waitForFunction(() => [...document.querySelectorAll("#messages .message-athena")].at(-1).textContent.includes("I left it as it is")); assert.equal((await rig()).done.length, 4);
  await tile("Front door").getByRole("button", { name: "Unlock" }).click(); await press("Yes, do it"); await page.waitForFunction(() => document.querySelector('[data-home="status"]').textContent.includes("Front door is unlocked."));
  await close(); await shot("chat"); assert.equal((await rig()).prompts, 0);

  // 4. Still linked after a restart, and unlinked in two presses.
  await page.reload(); await page.waitForFunction(() => document.querySelector("#sidebar-model")?.textContent.includes("Ready"));
  await page.evaluate(() => document.querySelector("#nav-home").click()); await page.waitForSelector(".home-tile");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); await inReach(page);
  await press("Unlink"); await press("Unlink and forget the token?"); await page.waitForSelector("#home .home-link");
  assert.deepEqual(errors, []); await context.close();
}
try {
  await Promise.all([run("desktop", "windows", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }), run("phone", "android", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, userAgent: "Mozilla/5.0 (Linux; Android 15) Chrome/140 Mobile", hasTouch: true, isMobile: true })]);
  console.log("home proof passed");
} finally { await browser.close(); }
