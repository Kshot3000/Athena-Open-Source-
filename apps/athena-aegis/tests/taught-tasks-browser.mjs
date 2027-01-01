// TEACH-ONCE-APP-1 browser proof, from the Constellation: ask, teach, run.
// Usage: node tests/taught-tasks-browser.mjs [output folder]
// Needs Playwright. The native layer and the model's words are scripted: this
// proves the shared UI, the approval card and the order things run in, not
// Windows, the live weather service or how well the real model answers.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url));
const out = resolve(process.argv[2] ?? "taught-task-captures");
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };

function scriptedNative() {
  const rig = window.rig = { replies: [], ran: [], asked: [], fileGone: false };
  const commands = {
    qwen_status: () => ({ model: "Qwen3.5-4B", platform: "windows", state: "ready", local_only: true, description: "" }),
    shared_folders: () => [{ name: "Notes", path: "Notes" }],
    writable_folders: () => [],
    tool_get_weather: ({ place }) => ({ text: `Forecast for ${place}: 31F, light snow after 3 PM.`, summary: "Read the forecast" }),
    tool_read_file: ({ path }) => {
      if (rig.fileGone) throw new Error("That file is not in the shared folder");
      return { text: "L1 | 10:00 Design review\nL2 | 15:30 Dentist", summary: `Read ${path}`, target: path };
    },
    qwen_chat_stream: ({ request }) => { rig.asked.push(request); return rig.replies.shift(); },
  };
  window.__TAURI__ = { core: { Channel: class {}, invoke: async (name, args) => {
    if (name.startsWith("tool_")) rig.ran.push(name);
    if (!commands[name]) throw new Error(`${name} is not scripted`);
    return commands[name](args);
  } } };
}

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
async function run(label, options) {
  const context = await browser.newContext(options);
  await context.route("**/*", async route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] }); }
    catch { await route.fulfill({ status: 404, body: "" }); }
  });
  const page = await context.newPage(), errors = [];
  page.setDefaultTimeout(8000);
  page.on("pageerror", error => errors.push(String(error)));
  await page.addInitScript(scriptedNative);
  const open = async () => {
    await page.goto("http://localhost/");
    await page.waitForFunction(() => document.querySelector("#sidebar-model")?.textContent.includes("Ready"));
    await page.waitForSelector("#prompt");
  };
  const say = async text => { await page.fill("#prompt", text); await page.press("#prompt", "Enter"); };
  const answered = text => page.waitForFunction(want => [...document.querySelectorAll("#messages .message-athena")].at(-1)?.textContent.includes(want), text);
  const shot = async name => { await page.waitForTimeout(500); await page.screenshot({ path: join(out, `${label}-${name}.png`) }); };
  const reply = (...replies) => page.evaluate(list => rig.replies.push(...list), replies);
  const ran = () => page.evaluate(() => rig.ran.splice(0));
  const step = (id, name, args) => ({ content: "", tool_call: { id, name, arguments: JSON.stringify(args) } });
  // On his card beside the stage, or in the conversation on a phone.
  const allow = page.locator("button:visible", { hasText: /^Allow once$/ });
  const row = '.oly-row[data-entity="tool:task:morning check"]';
  // FIND-RESTS-1: the list of Find is made when Find opens.
  const find = () => page.evaluate(() => document.getElementById("oly-find").click());
  const listed = async () => { await find(); const many = await page.locator(row).count(); await find(); return many; };
  await open();

  // 1. She does it once, asking as she always does.
  await reply(step("a", "get_weather", { place: "Denver, CO", latitude: 39.74, longitude: -104.99 }), step("b", "read_file", { path: "today.md" }),
    { content: "Light snow after 3 PM, and your dentist is at 15:30. Leave early." });
  await say("Check the weather in Denver and my file today.md, and tell me when to leave.");
  await allow.click();
  // Reading files asks too on a fresh install.
  await page.waitForFunction(() => /today\.md/.test(document.querySelector("#oly-aegis").textContent) || rig.ran.includes("tool_read_file"));
  if (await allow.count()) await allow.click();
  await answered("Leave early");
  assert.deepEqual(await ran(), ["tool_get_weather", "tool_read_file"]);

  // 2. The owner teaches it. No model is asked, and it becomes an orb.
  const before = await page.evaluate(() => rig.asked.length);
  await say("Learn that as morning check");
  await answered("Learned “morning check”, version 1");
  assert.equal(await page.evaluate(() => rig.asked.length), before);
  assert.equal(await listed(), 1, "the task is a real item in the constellation");
  await shot("taught");

  // 3. After a restart she still knows it. One card, every step, nothing before the yes.
  await open();
  assert.equal(await listed(), 1);
  await say("run morning check");
  await allow.waitFor();
  const card = await page.textContent("#oly-aegis");
  assert.match(card, /Run “morning check”, version 1\? One approval covers these 2 steps/);
  assert.match(card, /1\. Weather for Denver, CO \(39\.74, -104\.99\)\s*2\. Read today\.md/);
  assert.deepEqual(await ran(), [], "nothing runs before the yes");
  await shot("approval");
  await reply({ content: "Snow from 3 PM again. Design review at 10, dentist at 15:30." });
  await allow.click();
  await answered("Snow from 3 PM again");
  assert.deepEqual(await ran(), ["tool_get_weather", "tool_read_file"]);
  const sent = await page.evaluate(() => rig.asked.at(-1));
  assert.equal(sent.tools, undefined, "she is offered no further step");
  assert.deepEqual(sent.messages.map(m => m.role), ["user", "assistant", "tool", "assistant", "tool"]);
  assert.equal(sent.messages[0].content, "Check the weather in Denver and my file today.md, and tell me when to leave.");
  await shot("answer");

  // 4. From its orb, with an unsent draft kept. A "no" runs nothing.
  await page.fill("#prompt", "half a thought");
  await find(); await page.evaluate(selector => document.querySelector(selector).click(), row);
  await allow.waitFor();
  assert.equal(await page.isVisible("#oly-card"), false, "nothing covers the run");
  await page.locator("button:visible", { hasText: /^(Don.t allow|Deny)/ }).click();
  await answered("Nothing ran");
  assert.deepEqual(await ran(), []);
  assert.equal(await page.inputValue("#prompt"), "half a thought");
  await page.fill("#prompt", "");

  // 5. A step that goes differently ends the run, in her own words.
  await page.evaluate(() => { rig.fileGone = true; });
  const asked = await page.evaluate(() => rig.asked.length);
  await say("morning check");
  await allow.click();
  await answered("I stopped “morning check” at step 2 of 2");
  assert.match(await page.locator("#messages .message-athena").last().textContent(), /That file is not in the shared folder/);
  assert.equal(await page.evaluate(() => rig.asked.length), asked, "the model is not asked to paper over it");
  await shot("stopped");

  await say("forget the task morning check");
  await answered("Forgotten");
  assert.equal(await listed(), 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "no sideways scrolling");
  assert.deepEqual(errors, []);
  await context.close();
}
try {
  await run("desktop", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await run("phone", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  console.log("taught task proof passed");
} finally { await browser.close(); }
