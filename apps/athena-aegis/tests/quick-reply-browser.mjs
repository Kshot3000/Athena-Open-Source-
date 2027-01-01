// QUICK-REPLY-1 browser proof: which lane each message takes, on screen.
// Usage: node tests/quick-reply-browser.mjs [output folder]
// Needs Playwright. The native layer and the model's words are scripted: this
// proves the shared UI, not the real model's speed or Windows. The real model
// is covered by live_quick_reply_and_warm_up in src-tauri/src/lib.rs.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openAbility } from "./open-ability.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url));
const out = resolve(process.argv[2] ?? "quick-reply-captures");
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };

function scriptedNative() {
  const rig = window.rig = { asked: [], prepared: [], replies: [] };
  const commands = {
    qwen_status: () => ({ model: "Qwen3.8-27B", platform: "windows", state: "ready", local_only: true, description: "" }),
    qwen_prepare: ({ request }) => { rig.prepared.push(request); return { quick: request.quick ? "beside" : "off", read: !rig.interrupted }; },
    shared_folders: () => [], writable_folders: () => [], pc_model_list: () => [],
    qwen_chat_stream: ({ request }) => {
      rig.asked.push(request);
      const next = rig.replies.shift();
      if (next.error) throw new Error(next.error);
      return { model: request.quick ? "Qwen3.5-4B" : "Qwen3.8-27B", mode: "athena", ...(request.quick ? { quick: true } : {}), ...next };
    },
  };
  window.__TAURI__ = { core: { Channel: class {}, invoke: async (name, args) => {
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
  const say = async text => { await page.fill("#prompt", text); await page.press("#prompt", "Enter"); };
  const last = '#messages .message-athena >> nth=-1';
  const answered = text => page.waitForFunction(want => [...document.querySelectorAll("#messages .message-athena")].at(-1)?.textContent.includes(want), text);
  const script = (...replies) => page.evaluate(list => rig.replies.push(...list), replies);
  const asked = () => page.evaluate(() => rig.asked.splice(0));
  const prepared = () => page.evaluate(() => rig.prepared.splice(0));

  // Ready once, with the request a first message would make.
  await page.waitForFunction(() => rig.prepared.length === 1);
  const [first] = await prepared();
  assert.equal(first.quick, true);
  assert.equal(first.web_tools, true);

  // 1. A simple fact: one short ask to the small model, labelled.
  await script({ content: "The capital of Peru is Lima." });
  await say("What's the capital of Peru?");
  await answered("Lima");
  let sent = await asked();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].quick, true);
  assert.equal(sent[0].tools, undefined);
  assert.equal(sent[0].reasoning, "off");
  assert.match(await page.locator(last).textContent(), /Quick reply · Qwen3\.5-4B/);
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(out, `${label}-quick.png`) });

  // 2. Regenerate asks the full brain, and the label goes.
  await script({ content: "Lima, on the Pacific coast." });
  // "Try again" offers its ways first (ANOTHER-WAY-1); "Ask again" is the plain new answer.
  await page.locator(last).getByRole("button", { name: /new answer/ }).click();
  if (await page.locator("#again-ways:popover-open").count()) await page.click("#again-ways [data-way=again]");
  await answered("Pacific");
  sent = await asked();
  assert.deepEqual(sent.map(r => [r.quick, r.tools]), [[undefined, true]]);
  assert.doesNotMatch(await page.locator(last).textContent(), /Quick reply/);

  // 3. A real question never touches the small model.
  await script({ content: "Begin with the harbour." });
  await say("Plan three days in Lima for my family");
  await answered("harbour");
  sent = await asked();
  assert.deepEqual(sent.map(r => r.quick), [undefined]);
  assert.equal(sent[0].reasoning, "low");

  // 4. A quick reply that fails is answered by the full brain.
  await script({ error: "The quick reply ran long" }, { content: "You are welcome." });
  await say("hey there");
  await answered("You are welcome.");
  sent = await asked();
  assert.deepEqual(sent.map(r => r.quick), [true, undefined]);
  assert.doesNotMatch(await page.locator(last).textContent(), /Quick reply/);

  // 5. Aegis refusing a quick reply is final: nothing is asked again.
  await script({ error: "Aegis withheld this reply" });
  await say("hello");
  await page.waitForFunction(() => rig.replies.length === 0 && document.querySelector("#prompt").value === "hello");
  assert.equal((await asked()).length, 1);

  // 6. The switch: off stops the small model and sends everything to the full brain.
  await prepared();
  await page.evaluate(() => { const box = document.querySelector("#quick-replies"); box.checked = false; box.dispatchEvent(new Event("change", { bubbles: true })); });
  await page.waitForFunction(() => rig.prepared.length === 1);
  assert.equal((await prepared())[0].quick, undefined);
  assert.match(await page.locator("#quick-replies-hint").textContent(), /^Off\./);
  await script({ content: "Good evening." });
  await say("hello");
  await answered("Good evening.");
  assert.deepEqual((await asked()).map(r => r.quick), [undefined]);
  await page.evaluate(() => { const box = document.querySelector("#quick-replies"); box.checked = true; box.dispatchEvent(new Event("change", { bubbles: true })); });
  await page.waitForFunction(() => /Qwen3\.5-4B is loaded beside Qwen3\.8-27B/.test(document.querySelector("#quick-replies-hint").textContent));

  // 7. READ-ON-1: a greeting that stopped her reading her instructions does not leave it for the next real question.
  await page.evaluate(() => { rig.prepared.length = 0; rig.interrupted = true; const box = document.querySelector("#quick-replies"); for (const on of [false, true]) { box.checked = on; box.dispatchEvent(new Event("change", { bubbles: true })); } });
  await page.waitForFunction(() => rig.prepared.length >= 1);
  await page.waitForTimeout(100);
  await page.evaluate(() => { rig.prepared.length = 0; rig.interrupted = false; });
  await script({ content: "Hello again." });
  await say("hey");
  await answered("Hello again.");
  await page.waitForFunction(() => rig.prepared.some(one => one.messages.some(m => m.content === "Hello again."))); await prepared();
  await script({ content: "The old town first." });
  await say("Plan three days in Cusco for my family");
  await answered("old town");
  await page.waitForTimeout(500);
  assert.equal((await prepared()).length, 0);

  // The switch as the owner sees it.
  await openAbility(page, "nav-model");
  const row = page.locator("#quick-replies-row");
  await row.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(out, `${label}-switch.png`) });
  assert.deepEqual(errors, []);
  await context.close();
  console.log(`${label}: passed`);
}
try {
  await run("desktop", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await run("narrow", { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
} finally { await browser.close(); }
