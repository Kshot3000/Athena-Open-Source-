// FIRST-RUN-1 browser proof: a new PC from the set-up window to a first question.
// Usage: NODE_PATH=$(npm root -g) node tests/first-run-browser.mjs [output folder]
// The native side is a stand-in: this proves the window and its wiring, not a
// real download or a real PC check on Windows.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url)), out = resolve(process.argv[2] ?? "first-run-captures");
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const { csp } = JSON.parse(await readFile(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8")).app.security;
const list = JSON.parse(await readFile(new URL("../src-tauri/packs.json", import.meta.url), "utf8")).packs
  .map(p => ({ id: p.id, kind: p.kind, title: p.title, model: p.model ?? null, starter: p.starter, license: p.license, state: "missing", bytes_done: 0, bytes_total: p.files.reduce((n, f) => n + f.bytes, 0), active: false }));

function standIn({ list, facts, ready, brain }) {
  const rig = globalThis.rig = { calls: [], facts, model: ready ? "ready" : "not_installed", why: "", step: null, fail: "" };
  if (ready) for (const p of list) if (p.starter) Object.assign(p, { state: "ready", bytes_done: p.bytes_total });
  // Only her brain is here, and it loads when the test says so (rig.wake).
  if (brain) { const p = list.find(p => p.kind === "model"); Object.assign(p, { state: "ready", bytes_done: p.bytes_total }); }
  const status = () => ({ model: "Qwen3.5-4B", platform: "windows", state: rig.model, local_only: true, description: rig.why || "Athena's brain is not on this PC yet. Download it first.", vision: false });
  globalThis.__TAURI__ = { core: { Channel: class {}, invoke: async (command, args) => {
    rig.calls.push(args?.id ? `${command} ${args.id}` : command);
    const pack = list.find(p => p.id === args?.id);
    if (command === "pc_check") return rig.facts;
    if (command === "qwen_status") return status();
    if (command === "start_qwen") { if (list.find(p => p.kind === "model").state !== "ready") throw "Athena's brain is not on this PC yet. Download it first."; if (brain) await new Promise(done => { rig.wake = done; }); rig.model = "ready"; return status(); }
    if (command === "stop_qwen") { rig.model = "not_installed"; return null; }
    if (command === "pack_list") return structuredClone(list);
    if (command === "pack_pause") { rig.step("pause"); return null; }
    if (command === "pack_download") {
      if (rig.fail) { const text = rig.fail; rig.fail = ""; throw text; }
      args.onProgress.onmessage({ id: pack.id, phase: "downloading", bytes_done: Math.ceil(pack.bytes_total * .4), bytes_total: pack.bytes_total });
      const how = await new Promise(done => { rig.step = done; });
      Object.assign(pack, how === "pause" ? { state: "partial", bytes_done: Math.ceil(pack.bytes_total * .4) } : { state: "ready", bytes_done: pack.bytes_total });
      return { ...pack };
    }
    if (command === "qwen_chat_stream" && rig.answer) { (rig.asked ??= []).push(args.request.messages.at(-1).content); return { content: rig.answer }; }
    throw new Error("Not in this stand-in");
  } } };
}

const GIB = 1024 ** 3;
const strong = { memory_bytes: Math.round(31.8 * GIB), free_bytes: 412e9, cards: [{ name: "NVIDIA GeForce RTX 4090", bytes: Math.round(23.99 * GIB), dedicated: true }] };
const small = { memory_bytes: Math.round(15.8 * GIB), free_bytes: 2e9, cards: [] };
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
async function open(options, given) {
  const context = await browser.newContext({ deviceScaleFactor: 2, reducedMotion: "reduce", ...options }), page = await context.newPage(), errors = [];
  page.setDefaultTimeout(8000);
  page.on("pageerror", error => errors.push(String(error)));
  await page.route("**/*", async route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"], headers: { "content-security-policy": csp } }); } catch { await route.fulfill({ status: 404, body: "" }); }
  });
  await page.addInitScript(standIn, { list: list.filter(p => p.id !== "qwen3.5-0.8b"), ...given });
  await page.goto("http://localhost/");
  return { context, page, errors };
}
// The phone apps: one brain each, no graphics card, and words that fit a phone.
async function askedEarly(label, options, given) {
  // WHILE-ARRIVING-1: spoken to while her brain is downloaded, she answers, and keeps what needs it.
  const early = await open(options, given), say = async text => { await early.page.fill("#prompt", text); await early.page.press("#prompt", "Enter"); };
  const lines = () => early.page.locator("#messages .message-content").allTextContents(), last = async form => { await early.page.waitForFunction(form => new RegExp(form).test([...document.querySelectorAll("#messages .message-content")].at(-1)?.textContent), form); };
  await early.page.locator('[data-first="go"]').click(); await early.page.locator('[data-first="later"]').click();
  await say("hello"); await last("^Hello! I am Athena\\. .*40% has arrived");
  // FIRST-WORDS-2: what a newcomer asks meanwhile has its answer, and "this" is her.
  await say("what is this"); await last("^I am Athena, an assistant who lives on this device"); await say("what should i do first"); await last("^You need none of the buttons to begin");
  await say("Write a line about the sea"); await last("^I will answer that\\..*the answer comes by itself");
  await say("and one about the wind"); await last("^I will answer that\\.");
  await say("what's 15% of 80"); await last("^15% of 80 is 12");
  assert.equal(await early.page.locator("#first-run").isVisible(), false, "the window does not come back");
  await early.page.screenshot({ path: join(out, `${label}-asked-early.png`) });
  await early.page.fill("#prompt", "half a thought");
  await early.page.evaluate(() => { rig.answer = "Silver on the water."; rig.step("done"); });
  await early.page.waitForFunction(() => rig.asked?.length === 2 && [...document.querySelectorAll("#messages .message-content")].filter(n => /Silver on the water/.test(n.textContent)).length === 2);
  assert.deepEqual(await early.page.evaluate(() => rig.asked), ["Write a line about the sea", "and one about the wind"]);
  const said = await lines(); assert.equal(said.filter(line => /I will answer that/.test(line)).length, 0, "the promise makes room for the answer"); assert.equal(said.filter(line => line === "Write a line about the sea").length, 1);
  assert.equal(await early.page.inputValue("#prompt"), "half a thought"); assert.deepEqual(early.errors, []);
  await early.context.close();
}

async function phoneApp(label, brain, memory, words) {
  const given = { list: list.filter(p => [brain, "voice-kokoro", "hearing-whisper", "meaning-minilm"].includes(p.id)).map(p => ({ ...p, starter: true })), facts: { memory_bytes: Math.round(memory * GIB), free_bytes: 90e9, cards: null } };
  const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, userAgent: "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36" }, { context, page, errors } = await open(phone, given);
  const dialog = page.locator("#first-run"), part = id => dialog.locator(`[data-first="${id}"]`);
  await dialog.waitFor();
  await page.waitForFunction(() => /Free space90/.test(document.querySelector('[data-first="facts"]').textContent));
  assert.doesNotMatch(await dialog.textContent(), /\bPC\b|Graphics/);
  assert.match(await part("advice").textContent(), words);
  assert.match(await part("intro").textContent(), /this phone.*Wi-Fi/);
  assert.equal(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth), true, "nothing is cut off sideways");
  assert.equal(await page.evaluate(() => document.activeElement.id), "first-title", "the first thing met is her name, not the cross that closes");
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(out, `${label}-start.png`) });
  await part("go").click();
  await part("pause").waitFor();
  assert.match(await part("intro").textContent(), /Keep Athena on the screen/);
  await page.screenshot({ path: join(out, `${label}-loading.png`) });
  for (const id of [brain, "voice-kokoro", "hearing-whisper", "meaning-minilm"]) {
    await page.waitForFunction(id => rig.calls.includes(`pack_download ${id}`) && rig.step, id);
    await page.evaluate(() => { const step = rig.step; rig.step = null; step("done"); });
  }
  await part("asks").waitFor();
  await page.waitForFunction(() => document.querySelector('[data-first="title"]').textContent === "Athena is awake");
  await page.waitForTimeout(400);
  // With motion switched off she lights up too: a still picture is drawn again when she wakes. Asleep she is
  // grey (0 dots of clear blue); how much gold is seen depends on which way the orb is turned.
  const sheet = await browser.newPage(), blue = async () => sheet.evaluate(async url => { const picture = await createImageBitmap(await (await fetch(url)).blob()), sheet = new OffscreenCanvas(picture.width, picture.height).getContext("2d"); sheet.drawImage(picture, 0, 0); const dots = sheet.getImageData(0, 0, picture.width, picture.height * .45).data; let n = 0; for (let i = 0; i < dots.length; i += 4) if (dots[i + 2] > 150 && dots[i + 2] > dots[i] + 110) n++; return n; }, `data:image/png;base64,${(await page.screenshot({ path: join(out, `${label}-done.png`) })).toString("base64")}`);
  const lit = await blue(); assert.ok(lit > 40000, `her orb is lit when she is awake (${lit})`); await sheet.close();
  assert.deepEqual(errors, []);
  await context.close();
  await askedEarly(label, phone, given);
}

async function run(label, options) {
  const { context, page, errors } = await open(options, { facts: strong });
  const dialog = page.locator("#first-run"), part = id => dialog.locator(`[data-first="${id}"]`);
  const shot = async name => { await page.waitForTimeout(500); await page.screenshot({ path: join(out, `${label}-${name}.png`) }); };
  const fits = async () => assert.equal(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth), true, "nothing is cut off sideways");
  const finish = async id => { await page.waitForFunction(id => rig.calls.at(-1) === `pack_download ${id}` || rig.calls.includes(`pack_download ${id}`) && rig.step, id); await page.evaluate(() => { const step = rig.step; rig.step = null; step("done"); }); };

  await dialog.waitFor();
  assert.match(await part("facts").textContent(), /Memory \(RAM\)32 GBGraphics cardNVIDIA GeForce RTX 4090, 24 GBFree space412 GB/);
  assert.match(await part("go").textContent(), /^Download 4\.\d GB and wake her$/);
  assert.equal(await page.evaluate(() => rig.calls.some(c => c.startsWith("pack_download"))), false, "nothing downloads by itself");
  await dialog.locator("label", { hasText: "Glimmer" }).click();
  assert.match(await part("go").textContent(), /^Download 21\.\d GB and wake her$/);
  await dialog.locator("label", { hasText: "Glimmer" }).click();
  await fits();
  await shot("start");
  // WELCOME-1: nothing but the orb, the world, Athena and these words under the orb. The rest comes when the window goes.
  const scene = () => page.evaluate(() => { const box = node => document.querySelector(node).getBoundingClientRect(), seen = node => getComputedStyle(document.querySelector(node)).opacity; return { on: document.querySelector("#first-run").dataset.scene, under: Math.round(box("#first-run").top - box("#oly-touch").bottom), aside: Math.abs(box("#first-run").left + box("#first-run").width / 2 - box("#oly-touch").left - box("#oly-touch").width / 2) < 2, hidden: [".sidebar", ".oly-console", ".oly-under"].map(seen).join() }; });
  const first = await scene(); assert.equal(first.on, "on"); assert.ok(first.under > 0 && first.under < 40, `${first.under} pixels under the orb`); assert.equal(first.aside, true); assert.equal(first.hidden, "0,0,0");

  // Not now, and a question brings the window back.
  await part("later").click();
  await page.waitForFunction(() => [".sidebar", ".oly-console"].every(node => getComputedStyle(document.querySelector(node)).opacity === "1"));
  await page.waitForFunction(() => /One download wakes me/.test(document.querySelector("#athena-greeting-detail").textContent));
  await page.getByRole("button", { name: "Set up Athena" }).first().click();
  await dialog.waitFor();
  await part("later").click();
  await shot("not-now");
  await page.fill("#prompt", "Hello there");
  await page.press("#prompt", "Enter");
  await dialog.waitFor();
  assert.equal(await page.inputValue("#prompt"), "Hello there");

  // Pause, carry on, and a failure that can be tried again.
  await part("go").click();
  await part("pause").waitFor();
  await page.waitForTimeout(700); assert.equal(await page.evaluate(() => document.activeElement.id), "first-title", "the keyboard is on what happens now, not on a frame around all buttons");
  assert.match(await part("line").textContent(), /^27% · 1\.1 GB of 4\.0 GB/);
  // ONE-BAR-1: the bar is for everything, and the row tells its own part.
  assert.match(await page.locator("#first-run [data-state=loading] .first-size").textContent(), /^40% of 2\.7 GB$/);
  await shot("loading");
  // The way around needs no brain, so it fills the wait.
  await page.click("#first-run [data-first=tour]"); await page.waitForSelector("#tour:popover-open");
  assert.equal(await page.isVisible("#first-run"), false); await page.keyboard.press("Escape"); assert.equal(await page.isVisible("#tour"), false);
  await page.evaluate(() => document.querySelector("#first-run-open").click()); await page.waitForSelector("#first-run[open]");
  // The home screen says the same, and her light comes with her brain.
  await part("later").click();
  const card = page.locator("#oly-fault"), carry = card.getByRole("button", { name: "Carry on" });
  assert.match(await card.textContent(), /^On her way40% of her brain is here\..*Show downloads$/);
  assert.equal(await card.evaluate(node => node.style.getPropertyValue("--share")), "0.4");
  assert.match(await page.locator("#athena-greeting-detail").textContent(), /My brain is on its way/);
  await shot("on-her-way");
  await page.evaluate(() => rig.step("pause"));
  await carry.waitFor();
  assert.match(await card.textContent(), /Her download is paused40% of her brain is here/);
  await shot("paused");
  await carry.click();
  await card.getByRole("button", { name: "Show downloads" }).click();
  await part("pause").waitFor();
  await part("pause").click();
  await page.waitForFunction(() => /^Carry on, \d\.\d GB left$/.test(document.querySelector('[data-first="go"]').textContent));
  await page.evaluate(() => { rig.fail = "The connection was lost. What has arrived is kept."; });
  await part("go").click();
  await part("trouble").waitFor();
  assert.match(await part("trouble").textContent(), /connection was lost/);
  assert.equal(await part("go").textContent(), "Try again");
  await part("go").click();
  await finish("qwen3.5-4b");
  // She wakes as soon as her brain is here, while the rest arrives.
  await page.waitForFunction(() => /She is awake/.test(document.querySelector('[data-first="intro"]').textContent));
  await shot("awake-while-loading");
  await part("later").click();
  assert.equal(await dialog.isVisible(), false);
  await finish("voice-kokoro");
  await finish("hearing-whisper");
  await finish("vision-qwen3.5-4b");
  await finish("meaning-minilm");
  await page.waitForFunction(() => rig.calls.includes("stop_qwen") && rig.calls.filter(c => c === "start_qwen").length >= 3);
  await page.evaluate(() => document.querySelector("#first-run-open").click());
  await dialog.waitFor();
  assert.equal(await part("title").textContent(), "Athena is awake");
  assert.equal(await part("asks").isVisible(), false, "a typed question is not replaced");
  assert.match(await part("intro").textContent(), /still in the message box/);
  await part("later").click();
  await page.fill("#prompt", "");
  await page.evaluate(() => document.querySelector("#first-run-open").click());
  await part("asks").waitFor();
  await fits();
  await shot("done");
  // Her brain ends by itself: she is started again without being asked (WAKE-SELF-1).
  const starts = await page.evaluate(() => { rig.model = "error"; rig.why = "Athena's brain stopped by itself. Start it again."; return rig.calls.filter(c => c === "start_qwen").length; });
  await page.waitForFunction(starts => rig.calls.filter(c => c === "start_qwen").length === starts + 1, starts, { timeout: 20000 });
  await page.waitForFunction(() => /is awake/.test(document.querySelector('[data-first="title"]').textContent));
  // It cannot run at all: the window says why and offers to try, instead of waiting for ever.
  await page.evaluate(() => { rig.model = "error"; rig.why = "Her model file could not be read."; });
  await page.waitForFunction(() => /did not wake up/.test(document.querySelector('[data-first="title"]').textContent), null, { timeout: 20000 });
  assert.match(await part("intro").textContent(), /could not be read/);
  await fits();
  await shot("stopped");
  await part("go").click();
  await page.waitForFunction(() => /is awake/.test(document.querySelector('[data-first="title"]').textContent));
  await part("asks").getByRole("button").nth(1).click();
  assert.equal(await page.inputValue("#prompt"), "What's going on in the world?");

  // A larger brain by asking, with its photo file behind it.
  await page.fill("#prompt", "Athena, download Glimmer");
  await page.press("#prompt", "Enter");
  await page.waitForFunction(() => /I am downloading Muse Glimmer.*17\.4 GB/s.test(document.querySelector("#messages").textContent));
  await finish("glimmer-30b");
  await finish("vision-glimmer-30b");
  await page.waitForFunction(() => /Muse Glimmer.*is here\./.test(document.body.textContent));
  await page.fill("#prompt", "download glimmer");
  await page.press("#prompt", "Enter");
  await page.waitForFunction(() => /already here/.test(document.querySelector("#messages").textContent));
  await shot("asked");
  assert.deepEqual(errors, []);
  await context.close();

  // A small, nearly full PC is told so, and gets no larger brain.
  const low = await open(options, { facts: small });
  await low.page.locator("#first-run").waitFor();
  await low.page.waitForFunction(() => /more free space/.test(document.querySelector('[data-first="trouble"]').textContent));
  const again = low.page.locator('[data-first="go"]');
  assert.match(await again.textContent(), /check again/);
  await again.click();
  await low.page.waitForFunction(() => rig.calls.filter(c => c === "pc_check").length === 2);
  assert.equal(await low.page.evaluate(() => rig.calls.some(c => c.startsWith("pack_download"))), false);
  await low.page.evaluate(() => { rig.facts = { ...rig.facts, free_bytes: 90e9 }; });
  await again.click();
  await low.page.waitForFunction(() => /^Download/.test(document.querySelector('[data-first="go"]').textContent));
  assert.equal(await low.page.locator("#first-run input").count(), 0);
  assert.match(await low.page.locator('[data-first="advice"]').textContent(), /on the processor/);
  await low.page.screenshot({ path: join(out, `${label}-small-pc.png`) });
  assert.deepEqual(low.errors, []);
  await low.context.close();

  // The full download has everything: the first launch only says hello.
  const full = await open(options, { facts: strong, ready: true }), hello = full.page.locator("#first-run");
  await hello.waitFor();
  await full.page.waitForFunction(() => document.querySelector('[data-first="title"]').textContent === "Athena is awake" && /4090/.test(document.querySelector('[data-first="facts"]').textContent));
  assert.equal(await hello.locator('[data-first="go"]').isVisible(), false, "there is nothing to download");
  assert.equal(await hello.locator(".first-pack").count(), 1, "only the larger brain is offered");
  await full.page.waitForTimeout(500);
  await full.page.screenshot({ path: join(out, `${label}-hello.png`) });
  await hello.locator("label").click();
  assert.equal(await hello.locator('[data-first="go"]').textContent(), "Download 17.4 GB");
  await hello.locator('[data-first="asks"] button').first().click();
  assert.equal(await full.page.inputValue("#prompt"), "What can you do?");
  assert.equal(await full.page.evaluate(() => rig.calls.some(c => c.startsWith("pack_download"))), false);
  // The next launch leaves the owner alone.
  await full.page.reload();
  await full.page.waitForFunction(() => document.querySelector("#sidebar-model")?.textContent.includes("Ready"));
  await full.page.waitForTimeout(600);
  assert.equal(await hello.isVisible(), false);
  assert.deepEqual(full.errors, []);
  await full.context.close();
  if (label !== "desktop") return console.log(`${label}: passed`);

  // Her brain is here on a first launch and something else is not (FIRST-RUN-2): she loads it, the
  // window opens, and nothing in it speaks of waking her.
  const here = { facts: strong, brain: true }, loads = page => page.waitForFunction(() => rig.wake).then(() => page.evaluate(() => rig.wake()));
  const calm = await open(options, here), rest = calm.page.locator("#first-run");
  await loads(calm.page);
  await rest.waitFor();
  await calm.page.waitForFunction(() => document.querySelector('[data-first="title"]').textContent === "Finish setting up Athena");
  assert.match(await rest.locator('[data-first="intro"]').textContent(), /^She is awake and answers already\. What is still missing is downloaded once\.$/);
  assert.match(await rest.locator('[data-first="go"]').textContent(), /^Download \d[\d.]* [MG]B$/);
  assert.equal(await rest.evaluate(node => node.scrollWidth <= node.clientWidth), true, "nothing is cut off sideways");
  await calm.page.waitForTimeout(500);
  await calm.page.screenshot({ path: join(out, `${label}-the-rest.png`) });
  assert.deepEqual(calm.errors, []);
  await calm.context.close();
  // The home screen says "You can ask already". A question typed while she loaded is not covered by the window.
  const typing = await open(options, here);
  await typing.page.fill("#prompt", "What should I cook tonight?");
  await loads(typing.page);
  await typing.page.waitForFunction(() => document.querySelector("#sidebar-model")?.textContent.includes("Ready"));
  await typing.page.waitForTimeout(900);
  assert.equal(await typing.page.locator("#first-run").isVisible(), false, "the welcome stays away from a question being typed");
  assert.equal(await typing.page.inputValue("#prompt"), "What should I cook tonight?");
  assert.deepEqual(typing.errors, []);
  await typing.context.close();
  // The same with the question already sent: it waits for her, and the window does not open over the chat.
  const asked = await open(options, here);
  await asked.page.fill("#prompt", "What should I cook tonight?");
  await asked.page.press("#prompt", "Enter");
  await loads(asked.page);
  await asked.page.waitForFunction(() => document.querySelector("#sidebar-model")?.textContent.includes("Ready"));
  await asked.page.waitForTimeout(900);
  assert.equal(await asked.page.locator("#first-run").isVisible(), false, "the welcome stays away from a chat that has begun");
  await asked.context.close();
  await askedEarly(label, options, { facts: strong });
  console.log(`${label}: passed`);
}
const parts = {
  phone: () => phoneApp("phone", "qwen3.5-4b", 11.2, /thinks on this phone/),
  "phone-lite": () => phoneApp("phone-lite", "qwen3.5-0.8b", 5.6, /gets more facts wrong/),
  desktop: () => run("desktop", { viewport: { width: 1440, height: 900 } }),
  narrow: () => run("narrow", { viewport: { width: 480, height: 760 } }),
};
// Two at a time: four moving orbs at once starve each other. ONLY=phone,phone-lite runs just those.
const only = process.env.ONLY?.split(",") ?? Object.keys(parts), queue = only.map(name => parts[name]);
try { await Promise.all([0, 1].map(async () => { for (let part; (part = queue.shift());) await part(); })); }
finally { await browser.close(); }
