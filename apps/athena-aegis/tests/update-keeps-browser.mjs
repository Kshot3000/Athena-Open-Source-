// RELEASE-BOTH-1 browser proof: what the owner had in a public version is still
// there after the update. The same browser profile opens the old window, makes
// things in it, and then opens this one.
// Usage: NODE_PATH=$(npm root -g) node tests/update-keeps-browser.mjs v0.1.0 v0.1.1
// Needs the tags of those releases. A stand-in answers for the native side, so
// it proves the window's own storage, not the installer.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdtempSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const now = fileURLToPath(new URL("../ui/", import.meta.url));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const ASKS = ["remind me tomorrow at 9 am to call the bank", "add oat milk to my shopping list", "my sister's birthday is June 4"];
const SEEN = [["what are my reminders", /call the bank/i], ["what's on my shopping list", /oat milk/i]];

function standIn(platform) {
  const status = { model: "Qwen3.5-4B", platform, state: "ready", local_only: true, description: "", vision: false };
  globalThis.__TAURI__ = { core: { Channel: class {}, invoke: async command => {
    if (command === "qwen_status" || command === "start_qwen") return status;
    if (command === "pack_list") return [];
    throw new Error("Not in this stand-in");
  } } };
}
const kept = page => page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
for (const tag of process.argv.slice(2)) {
  const old = join(mkdtempSync(join(tmpdir(), "athena-old-")), "ui");
  execFileSync("sh", ["-c", 'mkdir -p "$2" && git archive "$1" ui | tar x --strip-components=1 -C "$2"', "sh", tag, old], { cwd: join(now, "..") });
  let ui = old;
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" }), errors = [];
  await context.addInitScript(standIn, tag === "v0.1.1" ? "android" : "windows");
  const open = async () => {
    const page = await context.newPage();
    page.on("pageerror", error => errors.push(String(error)));
    await page.route("**/*", async route => {
      const path = decodeURIComponent(new URL(route.request().url()).pathname);
      try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] }); } catch { await route.fulfill({ status: 404, body: "" }); }
    });
    await page.goto("http://localhost/");
    await page.locator("#prompt").waitFor();
    await page.waitForTimeout(1500);
    return page;
  };
  const ask = async (page, words) => {
    await page.locator("#prompt").fill(words);
    await page.locator("#prompt").press("Enter");
    await page.waitForTimeout(1500);
    return page.evaluate(() => document.body.innerText);
  };
  const before = await open();
  await before.evaluate(() => { const box = document.querySelector("#keep-conversations"); if (!box.checked) box.click(); });
  for (const words of ASKS) await ask(before, words);
  const had = await kept(before);
  assert.ok(Object.keys(had).length, `${tag} kept something`);
  await before.close();
  ui = now;
  const after = await open(), has = await kept(after);
  for (const key of Object.keys(had)) assert.ok(key in has, `${tag}: ${key} is still there`);
  assert.ok(has["athena.conversations.v1"].includes(ASKS[0]), `${tag}: the chat is still there`);
  console.log(tag, Object.keys(had).map(key => `${key}${had[key] === has[key] ? "" : " (changed)"}`).join(", "));
  for (const [words, answer] of SEEN) assert.match((await ask(after, words)).split(words).at(-1), answer, `${tag}: ${words}`);
  assert.deepEqual(errors, [], tag);
  await context.close();
}
await browser.close();
console.log("What people had comes through the update");
