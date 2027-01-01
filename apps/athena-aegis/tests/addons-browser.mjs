// ADDON-1 browser proof: the real frame and policy with the real add-ons.
// Usage: node tests/addons-browser.mjs [output folder]
// The model's reply and the web answers are scripted, so this proves the box,
// the two helpers, the view and the way from the Workshop to a shared file.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { inReach } from "./fixtures/in-reach.mjs";
import { tipApp } from "./fixtures/tip-app.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url)), native = fileURLToPath(new URL("../src-tauri/", import.meta.url));
const out = resolve(process.argv[2] ?? "addon-captures"); mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const appPolicy = JSON.parse(readFileSync(join(native, "tauri.conf.json"), "utf8")).app.security.csp;
const boxPolicy = /POLICY: &str = "([^"]+)"/.exec(readFileSync(join(native, "src/workshop.rs"), "utf8"))[1], boxPage = readFileSync(join(native, "src/workshop_frame.html"));
const AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
const nosy = `<!doctype html><title>Nosy</title><script type="application/json" id="athena-addon">{"id":"nosy","name":"Nosy","version":"1.0.0","author":"Kim","license":"MIT","about":"Looks where it may not","uses":{"web":["api.good.example"]}}</script><p id="p">trying</p><script>(async()=>{const said=[];
for(const [name,act] of [["direct",()=>fetch("https://api.good.example/")],["other site",()=>athena.get("https://evil.example/")],["brain",()=>athena.ask("hi")],["app",()=>parent.parent.document.title],["allowed",()=>athena.get("https://api.good.example/x")]]){try{said.push(name+" "+(typeof await act()==="string"?"yes":"?"))}catch{said.push(name+" no")}}
document.getElementById("p").textContent=said.join(", ")})()</script>`;
const fetched = {
  "https://geocoding-api.open-meteo.com/v1/search?count=1&format=json&name=Denver": JSON.stringify({ results: [{ name: "Denver", latitude: 39.73915, longitude: -104.9847, admin1: "Colorado", country: "United States" }] }),
  forecast: JSON.stringify({ hourly: Object.fromEntries([["time", at => `2026-06-${at < 10 ? "03" : "04"}T${String((at + 14) % 24).padStart(2, "0")}:00`], ["apparent_temperature", at => 88 - Math.abs(at - 3) * -1 - (at > 5 && at < 20 ? 24 : 0)], ["precipitation_probability", at => at < 6 ? 40 : 5], ["wind_speed_10m", () => 6.2], ["uv_index", at => at < 5 ? 8 : 1], ["is_day", at => at < 7 || at > 15 ? 1 : 0]].map(([key, make]) => [key, Array.from({ length: 24 }, (_, at) => make(at))])) }),
  "https://api.good.example/x": "good", "https://kim.example/nosy.html": nosy, "https://raw.githubusercontent.com/Kshot3000/Athena-Open-Source-/main/apps/athena-aegis/ui/addons/focus-timer.html": nosy,
};
fetched["https://raw.githubusercontent.com/Kshot3000/Athena-Open-Source-/main/apps/athena-aegis/ui/addons/index.json"] = (() => { const list = JSON.parse(readFileSync(join(ui, "addons/index.json"), "utf8")); list.addons.find(each => each.id === "focus-timer").version = "1.1.0"; list.addons.find(each => each.id === "focus-timer").sha256 = "0".repeat(64); return JSON.stringify(list); })();

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
async function run(label, options) {
  const context = await browser.newContext(options), page = await context.newPage(), outside = [], errors = [];
  page.setDefaultTimeout(20000); page.on("pageerror", error => errors.push(String(error)));
  await context.route("**/*", async route => {
    const url = new URL(route.request().url()), path = decodeURIComponent(url.pathname);
    if (url.hostname === "workshop.localhost") return route.fulfill({ body: boxPage, contentType: "text/html", headers: { "content-security-policy": boxPolicy, "access-control-allow-origin": "*" } });
    if (url.hostname !== "localhost") { outside.push(url.href); return route.abort(); }
    try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] ?? "text/plain", headers: { "content-security-policy": appPolicy } }); } catch { await route.fulfill({ status: 404, body: "" }); }
  });
  await page.addInitScript(({ fetched, tipApp }) => {
    if (window !== window.top) return;
    window.rig = { prompts: [], fetched: [], saved: [] };
    const commands = {
      qwen_status: () => ({ model: "Qwen3.5-4B", platform: "windows", state: "ready", local_only: true, description: "", context_tokens: 16384 }),
      shared_folders: () => [], writable_folders: () => [], cancel_generation: () => {}, save_made_file: ({ name, data }) => { rig.saved.push([name, atob(data)]); return name; },
      addon_fetch: ({ url }) => { rig.fetched.push(url); const text = fetched[url] ?? (url.startsWith("https://api.open-meteo.com/v1/forecast?latitude=39.73915") ? fetched.forecast : null); if (text === null) throw new Error("The fetch failed or timed out."); return text; },
      qwen_chat_stream: async ({ request, onEvent }) => { const said = request.messages.at(-1).content; rig.prompts.push(said); const text = said.includes("flash cards") ? "Q: What is the capital of Peru?\nA: Lima\nQ: What is the capital of Chile?\nA: Santiago" : said.startsWith("Skill: Plain words") ? "You owe $40 by May 3." : `\`\`\`html\n${tipApp}\n\`\`\``; onEvent.onmessage({ kind: "delta", text }); return { content: text }; },
    };
    window.__TAURI__ = { core: { Channel: class {}, invoke: async (name, args) => { if (!commands[name]) throw new Error(`${name} is not scripted`); return commands[name](args); } } };
  }, { fetched, tipApp: tipApp() });
  await page.goto("http://localhost/"); await page.waitForFunction(() => document.querySelector("#sidebar-model")?.textContent.includes("Ready"));
  const shot = async name => { await page.waitForTimeout(450); await page.screenshot({ path: join(out, `${label}-${name}.png`) }); };
  const press = name => page.locator("#addons").getByRole("button", { name, exact: true }).click(), rig = () => page.evaluate(() => window.rig);
  const inside = () => page.frameLocator("#addons .workshop-frame").frameLocator("iframe"), back = () => page.evaluate(() => document.querySelector('#addons [data-addons="back"]').click());
  const say = async text => { await page.fill("#prompt", text); await page.press("#prompt", "Enter"); }, shut = () => page.evaluate(() => document.querySelector('#addons [data-addons="close"]').click());

  // 1. The list, what one can do, and a screen that needs nothing.
  await page.evaluate(() => document.querySelector("#nav-addons").click()); await page.waitForSelector("#addons .start-idea"); await shot("list");
  await page.locator(".start-idea", { hasText: "Focus timer" }).click(); assert.match(await page.textContent("#addons .addon-can"), /closed box.*Cannot go online/); await press("Add it");
  await inside().locator("#go").click(); await inside().locator("#time", { hasText: "24:5" }).waitFor(); await inside().locator("#skip").click(); await inside().locator("#what", { hasText: "Break" }).waitFor(); await shot("timer");
  assert.match(await page.evaluate(() => localStorage.getItem("athena.addons.v1")), /"data":\{"focus":/);
  assert.equal(await page.evaluate(() => document.querySelector("#nav-addon-focus-timer .ability-copy")?.firstElementChild.textContent.trim()), "Focus timer");

  // 2. One that asks her brain. The prompt says who asks, and holds nothing else.
  await back(); await page.locator(".start-idea", { hasText: "Quick flash cards" }).click(); assert.match(await page.textContent("#addons .addon-can"), /own brain/); await shot("offer"); await press("Add it");
  await inside().locator("#topic").fill("Capitals of South America"); await inside().locator("#make").click(); await inside().locator("#card", { hasText: "capital of Peru" }).click(); await inside().locator("#card", { hasText: "Lima" }).waitFor(); await shot("cards");
  await inside().locator("#knew").click(); await inside().locator("#card", { hasText: "Chile" }).waitFor();

  // 3. One that reads two named sites, and one that tries for more.
  await back(); await page.locator(".start-idea", { hasText: "Best hour outside" }).click(); assert.match(await page.textContent("#addons .addon-can"), /api\.open-meteo\.com, and what you type/); await press("Add it");
  await inside().locator("#town").fill("Denver"); await inside().locator("button").click(); await inside().locator("#why", { hasText: "Feels like" }).waitFor(); await shot("hour");
  await back(); await page.fill("#addons-topic", "https://kim.example/nosy.html"); await page.press("#addons-topic", "Enter"); await page.locator("#addons .jobs-flag", { hasText: "Nobody has reviewed" }).waitFor(); await shot("stranger");
  // ADDON-LOOK-1: a card in the middle with a sign for each thing it can do, and signs in the list where rings stood.
  assert.deepEqual(await page.$$eval("#addons .addon-can .start-glyph", signs => signs.map(each => /signs\/([a-z]+)\.webp/.exec(each.style.getPropertyValue("--icon"))[1])), ["privacy", "language"]);
  assert.deepEqual(await page.evaluate(() => { const body = document.querySelector("#addons .jobs-body").getBoundingClientRect(), card = document.querySelector("#addons .addon-sheet").getBoundingClientRect(); return [Math.abs(card.left - body.left - (body.right - card.right)) < 20, document.querySelectorAll("#addons .jobs-dial").length, document.querySelectorAll("#addons .jobs-pick .start-glyph").length]; }), [true, 0, 3]);
  await press("Add it");
  await inside().locator("#p", { hasText: "allowed" }).waitFor(); assert.equal(await inside().locator("#p").textContent(), "direct no, other site no, brain no, app no, allowed yes");
  assert.deepEqual(outside, [], "nothing left except through the app");

  // 4. The public list, and an update that is not the reviewed file.
  await back(); await shot("store"); await press("Look for new ones online"); await page.locator(".start-idea em", { hasText: "Update to 1.1.0" }).waitFor();
  await page.locator(".start-idea", { hasText: "Focus timer" }).click(); await page.waitForFunction(() => document.querySelector('[data-addons="status"]').dataset.tone === "error");
  await shut();

  // 5. By name in the chat, and a skill in full view.
  await say("Open the focus timer"); await inside().locator("#time").waitFor(); assert.equal(await page.evaluate(() => document.querySelector("#addons").open), true); await back();
  // ADDON-NAME-1: its own name goes before the tool whose words are in it.
  await shut(); await say("open quick flash cards"); await page.waitForFunction(() => document.querySelector("#addons").open); assert.equal(await page.evaluate(() => !!document.querySelector("#flash[open]")), false); await back();
  await page.locator(".start-idea", { hasText: "Plain words" }).click(); assert.match(await page.textContent("#addons .links-command"), /12-year-old/); await press("Add it"); await shot("skill"); await shut();
  await say("Use plain words on: Remittance of $40 is due May 3."); await page.waitForFunction(() => [...document.querySelectorAll("#messages .message-athena")].some(each => each.textContent.includes("You owe $40")));
  assert.match((await rig()).prompts.at(-1), /^Skill: Plain words\n[\s\S]*Remittance of \$40 is due May 3\.$/);

  // 6. Built in the Workshop, shared as a file, and added back.
  await say("Make me a tip calculator app"); await page.waitForSelector("#workshop[open]"); const shop = page.locator("#workshop");
  await shop.getByRole("button", { name: "Share as an add-on", exact: true }).click(); await shop.locator(".shop-share input").nth(0).fill("Table tip"); await shop.locator(".shop-share input").nth(1).fill("Splits a bill with a tip"); await shop.locator(".shop-share input").nth(2).fill("Kim"); await shot("share");
  await shop.getByRole("button", { name: "Save the add-on", exact: true }).click(); await page.waitForFunction(() => window.rig.saved.length === 1);
  const [name, file] = (await rig()).saved[0]; assert.equal(name, "table-tip.html"); await page.evaluate(() => { document.querySelector('#workshop [data-shop="close"]').click(); document.querySelector("#nav-addons").click(); });
  await page.setInputFiles('#addons [data-addons="file"]', { name, mimeType: "text/html", buffer: Buffer.from(file, "latin1") }); await press("Add it"); await inside().locator("input").first().waitFor();

  // 7. Still there after a restart, and gone when removed.
  await page.reload(); await page.waitForFunction(() => document.querySelector("#nav-addon-table-tip")); await page.evaluate(() => document.querySelector("#nav-addon-table-tip").click()); await inside().locator("input").first().waitFor();
  await press("Remove"); await press("Remove it and what it saved?"); await page.waitForFunction(() => !document.querySelector("#nav-addon-table-tip"));
  await inReach(page); assert.deepEqual(errors, []); assert.deepEqual(outside, []);
  await context.close();
}
try {
  await Promise.all([run("desktop", { userAgent: AGENT, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }), run("phone", { userAgent: AGENT.replace("Windows NT 10.0; Win64; x64", "Linux; Android 15"), viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })]);
  console.log("add-ons proof passed");
} finally { await browser.close(); }
