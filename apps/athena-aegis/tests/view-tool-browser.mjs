// SHOW-VIEW-1 browser proof: she opens the right view for a plain question.
// Usage: node tests/view-tool-browser.mjs [output folder]
// Needs Playwright. The native layer and the model's choice are a scripted
// stand-in: this proves the shared UI and its wiring, not Windows, and not how
// often the real model picks the right view.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url));
const out = resolve(process.argv[2] ?? "view-captures");
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };

function scriptedNative() {
  const rig = window.rig = { replies: [], calls: [], requests: [] };
  const commands = {
    qwen_status: () => ({ model: "Qwen3.5-4B", platform: "windows", state: "ready", local_only: true, description: "" }),
    shared_folders: () => [],
    writable_folders: () => [],
    qwen_chat_stream: ({ request }) => { rig.requests.push(request); return rig.replies.shift(); },
  };
  window.__TAURI__ = { core: { Channel: class {}, invoke: async (name, args) => {
    rig.calls.push([name, args]);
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
  await page.goto("http://localhost/");
  await page.waitForFunction(() => document.querySelector("#sidebar-model")?.textContent.includes("Ready"));
  const ask = async (question, args, ...answers) => {
    await page.evaluate(([args, answers]) => rig.replies.push({ content: "", tool_call: { id: "c1", name: "show_view", arguments: JSON.stringify(args) } }, ...answers.map(content => ({ content }))), [args, answers]);
    await page.fill("#prompt", question);
    await page.press("#prompt", "Enter");
  };
  const last = page.locator("#messages .message").last();
  const shot = async (name, wait = 2500) => { await page.waitForTimeout(wait); await page.screenshot({ path: join(out, `${label}-${name}.png`) }); };
  const reply = text => page.waitForFunction(text => document.querySelector("#messages .message:last-child")?.textContent.includes(text), text);
  await shot("start", 1200);

  // No word of the question names a view or a molecule.
  await ask("What is it in coffee that keeps me awake?", { view: "molecule", subject: "caffeine" }, "That is caffeine. It fits the same docking points as adenosine, the signal that makes you sleepy, so the signal cannot land.");
  await page.waitForSelector("#molecules[open]");
  await reply("That is caffeine");
  const [first, second] = await page.evaluate(() => rig.requests);
  assert.equal(first.tools, true); assert.equal(first.views, true);
  assert.match(second.messages.at(-1).content, /Molecules is open on the owner's screen[\s\S]*Caffeine/);
  await shot("coffee");
  await page.evaluate(() => document.querySelector("#molecules").close());
  assert.match(await last.textContent(), /Open Molecules on/);
  await shot("coffee-chat", 900);

  await ask("What path does a ball take when I throw it?", { view: "graph", subject: "4x - x^2" }, "It follows a parabola: up more and more slowly, then down along the mirror image of the way it rose.");
  await page.waitForSelector("#graphs[open]");
  await reply("It follows a parabola");
  await shot("ball");
  await page.evaluate(() => document.querySelector("#graphs").close());

  // VIEW-FITS-1: the real small model opened Music over a birthday plan. A view the
  // owner's words have nothing to do with stays shut, and nothing is said about it.
  const plan = "Here is a plan for Saturday. At two the children arrive and make paper crowns. At three there is cake, then a treasure hunt in the garden, and at five everyone goes home.";
  await page.evaluate(plan => rig.replies.push({ content: plan, tool_call: { id: "c1", name: "show_view", arguments: "{\"view\":\"music\",\"subject\":\"happy birthday\"}" } }), plan);
  await page.fill("#prompt", "help me plan a birthday party for my daughter on saturday, 8 kids"); await page.press("#prompt", "Enter");
  await reply("a treasure hunt in the garden"); assert.equal(await page.evaluate(() => document.querySelectorAll("dialog[open]").length), 0);
  assert.doesNotMatch(await last.textContent(), /used \d+ step|Music/);
  await ask("i want to paint the kids room before new year, help me plan it", { view: "real_place", subject: "plant nursery" }, "Clear the room on the first day, fill the holes and sand them. Paint two thin coats on the next two days.");
  await reply("Paint two thin coats"); assert.equal(await page.evaluate(() => document.querySelectorAll("dialog[open]").length), 0);
  assert.match(await page.evaluate(() => rig.requests.at(-1).messages.at(-1).content), /Nothing was opened: the owner's message is not about Real places/);
  await shot("party", 600);

  // FILE-WINDOW-2: a second press while the file window is open opens no other one.
  let windows = 0; const chosen = []; page.on("filechooser", chooser => { windows++; chosen.push(chooser); });
  const press = () => page.evaluate(() => document.querySelector("#attach-file").click()), hint = () => page.locator("#composer-hint").textContent();
  await press(); await page.waitForTimeout(300); await press(); await page.waitForTimeout(300);
  assert.equal(windows, 1); assert.match(await hint(), /A file window is already open/);
  await page.evaluate(() => document.querySelector("#attach-file").dispatchEvent(new Event("cancel"))); await press(); await page.waitForTimeout(300); assert.equal(windows, 2);
  await page.evaluate(() => document.querySelector("#attach-file").dispatchEvent(new Event("cancel")));

  // Something the view does not hold: nothing opens, and she can say so.
  await ask("What does kryptonite look like inside?", { view: "molecule", subject: "kryptonite" }, "Kryptonite is made up, so I have no shape to show you.");
  await reply("made up");
  assert.equal(await page.evaluate(() => document.querySelector("#molecules").open), false);

  // A topic that leaves the device waits for the owner.
  await ask("Are those new batteries going anywhere?", { view: "last_30_days", subject: "solid state batteries" });
  await page.waitForFunction(() => document.querySelector("#messages .agent-step-ask"));
  assert.match(await page.locator("#messages .agent-step-preview").textContent(), /^solid state batteries$/);
  assert.equal(await page.evaluate(() => document.querySelector("#pulse").open), false);
  await shot("approval", 900);
  await page.evaluate(() => document.querySelector("#messages .agent-allow").click());
  await page.waitForSelector("#pulse[open]");
  await page.waitForFunction(() => !document.querySelector("#messages .message:last-child").textContent.includes("Looking up"));
  assert.ok(await page.evaluate(() => rig.calls.some(([name, args]) => JSON.stringify(args ?? "").includes("solid state batteries") && !name.startsWith("qwen"))));
  assert.equal(await page.evaluate(() => rig.replies.length), 0);
  await page.evaluate(() => document.querySelector("#pulse").close());
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "no sideways scrolling");
  assert.deepEqual(errors, []);
  await context.close();
}
try {
  await run("desktop", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await run("phone", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  console.log("view proof passed");
} finally { await browser.close(); }
