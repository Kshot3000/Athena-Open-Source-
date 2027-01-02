// PACKS-1 browser proof: the Downloads list in the real app page, and her brain
// on the page above it. Choosing between brains has its own proof
// (models-page-browser.mjs).
// Usage: NODE_PATH=$(npm root -g) node tests/packs-browser.mjs [output folder]
// The native downloader is a stand-in, so this proves the list and its
// wiring, not a real download on Windows (cargo test packs covers the engine).
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openAbility } from "./open-ability.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url)), out = resolve(process.argv[2] ?? "packs-captures");
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const list = JSON.parse(await readFile(new URL("../src-tauri/packs.json", import.meta.url), "utf8")).packs
  .map(p => ({ id: p.id, kind: p.kind, title: p.title, model: p.model ?? null, starter: p.starter, license: p.license, state: "missing", bytes_done: 0, bytes_total: p.files.reduce((n, f) => n + f.bytes, 0), active: false }));

const browser = await chromium.launch();
for (const [label, options] of [["desktop", { viewport: { width: 1440, height: 860 } }], ["narrow", { viewport: { width: 860, height: 700 } }]]) {
  const page = await browser.newPage(options), errors = [];
  page.on("pageerror", error => errors.push(String(error)));
  await page.route("**/*", async route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] }); } catch { await route.fulfill({ status: 404, body: "" }); }
  });
  await page.addInitScript(list => {
    const calls = globalThis.athenaCalls = [];
    let pause = null;
    globalThis.__TAURI__ = { core: { Channel: class {}, invoke: async (command, args) => {
      calls.push(command);
      const pack = list.find(p => p.id === args?.id);
      if (command === "pack_list") return structuredClone(list);
      if (command === "pc_model_list") return [{ id: "glimmer-30b", model: "Muse Glimmer 1.5 30B", bundled: false, active: false,
        source: list.find(p => p.id === "glimmer-30b").state === "ready" ? "owner_file" : "missing", expected_file: "Muse-Glimmer-1.5-30B-INT4-Q4_K.gguf" }];
      if (command === "pack_pause") { pause?.(); return null; }
      if (command === "pack_remove") { Object.assign(pack, { state: "missing", bytes_done: 0 }); return { ...pack }; }
      if (command === "pack_download") {
        if (pack.id === "hearing-whisper") throw "This device has 0.4 GB free and Athena needs 1.2 GB. Free some space and start again.";
        const say = (phase, part) => args.onProgress.onmessage({ id: pack.id, phase, bytes_done: Math.ceil(pack.bytes_total * part), bytes_total: pack.bytes_total });
        say("downloading", .4);
        if (pack.id === "qwen3.5-4b" && pack.state === "missing") {
          await new Promise(done => { pause = done; });
          Object.assign(pack, { state: "partial", bytes_done: Math.ceil(pack.bytes_total * .4) });
        } else { say("checking", 1); Object.assign(pack, { state: "ready", bytes_done: pack.bytes_total }); }
        return { ...pack };
      }
      throw new Error("Not in this stand-in");
    } } };
  }, list);
  await page.goto("http://localhost/");
  await page.waitForSelector("#pack-list .pack-row", { state: "attached" });
  assert.equal(await page.locator("#pack-settings").getAttribute("hidden"), null);
  await page.locator('#first-run [data-first="later"]').click(); // The set-up window has its own proof.
  await openAbility(page, "nav-model");
  const row = title => page.locator(".pack-row", { hasText: title }), brain = id => page.locator(`[data-brain="${id}"]`);
  assert.equal(await page.locator(".pack-row", { hasText: /Qwen|Glimmer|Gemma/ }).count(), 0, "her brains stand on the page above");
  await brain("qwen3.5-4b").getByRole("button", { name: /^Download/ }).click();
  assert.match(await brain("qwen3.5-4b").locator(".brain-way small").textContent(), /^40% · 1\.1 GB of 2\.7 GB/);
  await page.locator("#pack-settings").scrollIntoViewIfNeeded();
  assert.equal(await row("Athena's voice").getByRole("button").isDisabled(), true, "one at a time");
  await page.screenshot({ path: join(out, `${label}-downloading.png`) });
  await brain("qwen3.5-4b").getByRole("button", { name: /Pause/ }).click();
  await page.waitForFunction(() => /Paused at 32%/.test(document.querySelector("#model-catalog").textContent));
  await row("Athena's voice").getByRole("button").click();
  await page.waitForFunction(() => /On this PC · 366 MB/.test(document.querySelector("#pack-list").textContent));
  assert.ok(await page.evaluate(() => athenaCalls.filter(c => c === "athena_voice_status").length >= 2), "her voice is looked for again");
  await row("Hearing, so you can").getByRole("button").click();
  assert.match(await row("Hearing, so you can").getByRole("alert").textContent(), /Free some space/);
  await brain("qwen3.5-4b").getByRole("button", { name: /Carry on/ }).click();
  await page.waitForFunction(() => document.querySelector('[data-brain="qwen3.5-4b"]').closest(".brain-group").querySelector("h3").textContent === "On this PC");
  assert.ok(await page.evaluate(() => athenaCalls.includes("start_qwen")), "she wakes when her brain arrives");
  // GLIMMER-APP-1: the big brain is fetched from its own card, with one press.
  const glimmer = brain("glimmer-30b");
  assert.match(await glimmer.textContent(), /not for anyone under 18/);
  await glimmer.getByRole("button", { name: /^Download/ }).click();
  await glimmer.getByRole("button", { name: /^Use/ }).waitFor();
  assert.equal(await glimmer.getByRole("button", { name: /^Download/ }).count(), 0);
  await page.locator("#pack-settings").scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(out, `${label}-done.png`) });
  assert.deepEqual(errors, []);
  await page.close();
}
await browser.close();
console.log(`Downloads list proved. Captures in ${out}`);
