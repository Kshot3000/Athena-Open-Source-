// ATHENA-MEANING-1 browser proof: something said in an earlier chat comes back
// for a question that uses other words, and "forget" stops it.
// Usage: node tests/meaning-browser.mjs <vectors.json> [output folder]
// vectors.json comes from the app's own engine (see eval/memory-meaning.mjs).
// Needs Playwright. The native layer and the chat model's words are scripted.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url));
const vectors = JSON.parse(await readFile(process.argv[2], "utf8"));
const out = resolve(process.argv[3] ?? "meaning-captures");
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const TOLD = "My sister Maya flies to Lisbon on the 14th of March.", ASK = "when is my sister's trip?", OTHER = "what is the capital of Mongolia?";
const zero = vectors[TOLD].map(() => 0);

function scriptedNative({ vectors, zero }) {
  const rig = window.rig = { asked: [], reply: "", meaning: true };
  const commands = {
    qwen_status: () => ({ model: "Qwen3.5-4B", platform: "windows", state: "ready", local_only: true, description: "" }),
    shared_folders: () => [], writable_folders: () => [],
    athena_meaning_status: () => ({ available: rig.meaning, reason: "" }),
    athena_meaning: ({ texts }) => texts.map(t => vectors[t] ?? zero),
    qwen_chat_stream: ({ request }) => { rig.asked.push(request); return { content: rig.reply }; },
  };
  if (!localStorage.getItem("athena.conversations.v1")) {
    localStorage.setItem("athena.keepConversations", "on");
    const ts = "2026-12-03T15:00:00.000Z";
    localStorage.setItem("athena.conversations.v1", JSON.stringify({ v: 1, savedAt: ts, threads: [{ id: "old", title: "Weekend plans", messages: [
      { role: "user", content: "My sister Maya flies to Lisbon on the 14th of March.", mode: "athena", ts },
      { role: "assistant", content: "A fine city to visit in spring.", mode: "athena", ts }] }] }));
  }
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
  await page.addInitScript(scriptedNative, { vectors, zero });
  const open = async () => {
    await page.goto("http://localhost/");
    await page.waitForFunction(() => document.querySelector("#sidebar-model")?.textContent.includes("Ready"));
    await page.waitForTimeout(5000); // the chats are read a few seconds after launch
  };
  const say = async (text, reply) => {
    await page.evaluate(r => { rig.reply = r; }, reply);
    await page.fill("#prompt", text); await page.press("#prompt", "Enter");
    await page.waitForFunction(want => [...document.querySelectorAll("#messages .message-athena")].at(-1)?.textContent.includes(want), reply);
  };
  const last = () => page.evaluate(() => rig.asked.at(-1).earlier ?? null);
  const shot = async name => { await page.waitForTimeout(500); await page.screenshot({ path: join(out, `${label}-${name}.png`) }); };
  await open();

  await say(ASK, "Maya flies to Lisbon on the 14th of March.");
  assert.deepEqual(await last(), [{ date: "3 December 2026", text: TOLD }]);
  const row = page.locator("#messages .recalled button");
  assert.match(await row.innerText(), /3 December 2026 · My sister Maya/);
  await shot("recalled");
  await say(OTHER, "Ulaanbaatar.");
  assert.equal(await last(), null, "an unrelated question brings nothing back");

  // The line opens the chat it came from.
  await row.first().evaluate(b => b.click());
  await page.waitForFunction(() => document.querySelector("#messages")?.textContent.includes("A fine city"));

  // She can be told to forget it, and that outlasts a restart.
  await say("forget Maya", "I will not bring anything up from there again.");
  await say(ASK, "I do not know. You have not told me.");
  assert.equal(await last(), null);
  await open();
  await say(ASK, "I do not know, still.");
  assert.equal(await last(), null, "still forgotten after a restart");
  await page.evaluate(() => document.querySelector("#nav-memory").click());
  await page.locator("#earlier-chats-hint").scrollIntoViewIfNeeded();
  assert.match(await page.locator("#earlier-chats-hint").innerText(), /^On: she finds things/);
  await shot("memory-panel");
  assert.deepEqual(errors, []);
  await context.close();
  console.log(`${label}: ok`);
}
try {
  await Promise.all([
    run("desktop", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }),
    run("phone", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }),
  ]);
} finally { await browser.close(); }
