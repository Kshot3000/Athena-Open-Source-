// PHOTO-SEE-1 browser proof: ask about a photo in chat.
// Usage: node tests/photo-ask-browser.mjs [output folder] [photo to use]
// Needs Playwright. The native layer and her answers are scripted: this proves
// the shared UI and what reaches the model, not Windows or how well the real
// model sees. Without a photo the script draws a made-up receipt.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url)), out = resolve(process.argv[2] ?? "photo-captures");
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const { csp } = JSON.parse(await readFile(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8")).app.security;

function scriptedNative() {
  const rig = window.rig = { replies: [], sent: [], vision: true };
  const commands = {
    qwen_status: () => ({ model: "Qwen3.5-4B", platform: "windows", state: "ready", local_only: true, description: "", context_tokens: 16384, vision: rig.vision }),
    shared_folders: () => [{ name: "Home", path: "Home" }], writable_folders: () => [],
    qwen_chat_stream: ({ request }) => { rig.sent.push(request); const reply = rig.replies.shift(); if (reply.fail) throw new Error(reply.fail); return reply; },
  };
  window.__TAURI__ = { core: { Channel: class {}, invoke: async (name, args) => {
    if (!commands[name]) throw new Error(`${name} is not scripted`);
    return commands[name](args);
  } } };
}

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
async function drawReceipt() {
  const page = await browser.newPage({ viewport: { width: 600, height: 820 }, deviceScaleFactor: 3 });
  await page.setContent(`<body style="margin:0;background:#574a3e;display:grid;place-items:center;height:100vh"><pre style="background:#fbf8ef;padding:40px 34px;font:22px/1.65 monospace;transform:rotate(-2deg);box-shadow:0 12px 40px #0008">CORNER GROCERY

Milk 2L          3.49
Brown bread      4.25
Eggs x12         5.10
Apples 1.2kg     3.86

Subtotal        16.70
Tax              0.84
TOTAL           17.54

Paid by card</pre>`);
  const buffer = await page.screenshot({ type: "jpeg", quality: 90 });
  await page.close();
  return buffer;
}
const picture = process.argv[3] ? await readFile(process.argv[3]) : await drawReceipt();
const file = (name, buffer = picture, mimeType = "image/jpeg") => ({ name, mimeType, buffer });

async function run(label, options) {
  const context = await browser.newContext({ deviceScaleFactor: 2, reducedMotion: "reduce", ...options });
  await context.route("**/*", async route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] ?? "application/octet-stream", headers: { "content-security-policy": csp } }); }
    catch { await route.fulfill({ status: 404, body: "" }); }
  });
  const page = await context.newPage(), errors = [];
  page.setDefaultTimeout(8000);
  page.on("pageerror", error => errors.push(String(error)));
  page.on("console", message => { if (/Content Security Policy/i.test(message.text()) && /img-src/.test(message.text())) errors.push(message.text()); });
  await page.addInitScript(scriptedNative);
  await page.goto("http://localhost/");
  await page.waitForFunction(() => document.querySelector("#sidebar-model")?.textContent.includes("Ready"));
  const chip = page.locator("#attached-document"), hint = page.locator("#composer-hint");
  const ask = async (question, reply, added = 2) => {
    const count = await page.locator("#messages .message").count();
    await page.evaluate(reply => rig.replies.push(reply), typeof reply === "string" ? { content: reply } : reply);
    await page.fill("#prompt", question);
    await page.press("#prompt", "Enter");
    await page.waitForFunction(want => document.querySelectorAll("#messages .message:not(.message-pending)").length === want && document.querySelector("#cancel-chat").hidden, count + added);
    return page.evaluate(() => rig.sent.at(-1));
  };
  const shot = async name => { await page.waitForTimeout(900); await page.screenshot({ path: join(out, `${label}-${name}.png`) }); };

  assert.equal(await page.locator("#attach-photo").evaluate(node => node.hidden), false);
  await page.setInputFiles("#attach-photo-file", file("receipt.jpg"));
  await chip.waitFor();
  assert.match(await chip.textContent(), /^receipt\.jpgShe answers from this photo(?:What is in this photo\?)?×$/);
  // ATTACHED-1: the whole name can be read, on a phone too.
  assert.equal(await chip.locator("strong").evaluate(node => [node, ...node.children].every(part => part.scrollWidth <= part.clientWidth + 1 || getComputedStyle(part).display === "inline")), true);
  await shot("attached");
  // A first try that fails keeps the photo and the question.
  await ask("What is this?", { fail: "Qwen did not answer" }, 0);
  assert.equal(await page.inputValue("#prompt"), "What is this?");
  await page.waitForFunction(() => document.querySelector("#composer-model")?.textContent.includes("ready"));
  let sent = await ask("What is this?", "A receipt from **Corner Grocery**. The total is **17.54**, paid by card.");
  assert.equal(sent.messages.at(-1).content, "What is this?");
  assert.match(sent.messages.at(-1).image, /^\/9j\//);
  assert.equal(!!(sent.tools || sent.web_tools || sent.views), false);
  writeFileSync(join(out, `${label}-request.json`), JSON.stringify(sent));
  assert.equal(await page.locator(".message-photo").count(), 1);
  assert.equal(await page.locator(".message-photo").evaluate(node => node.complete && node.naturalWidth > 0 && node.naturalWidth * node.naturalHeight <= 1024 * 1024), true);
  await page.locator(".message-photo").evaluate(node => node.scrollIntoView({ block: "center" }));
  await shot("answer");
  // A follow-up keeps the photo where it was, and shows it once.
  sent = await ask("How much was the tax?", "The tax was 0.84.");
  assert.deepEqual(sent.messages.map(m => !!m.image), [true, false, false]);
  assert.equal(await page.locator(".message-photo").count(), 1);
  if (label === "phone") await page.setViewportSize({ width: 360, height: 740 });
  // LISTS-5: what is on the receipt goes on the shopping list.
  sent = await ask("add the stuff from the receipt to my shopping list", "**Shopping list**\n- 2L milk\n- Brown bread\n- 12 eggs", 3);
  assert.match(sent.messages.at(-1).content, /^List every product on it, /); assert.ok(sent.messages.some(m => m.image));
  assert.match(await page.locator("#messages .message").last().textContent(), /I put 2L milk, Brown bread and 12 eggs on your shopping list/);
  // SECOND-WORD-1: what she did with it stands under her answer, in sight without scrolling, also on a small phone.
  const seen = await page.evaluate(() => { const [answer, second] = [...document.querySelectorAll("#messages .message")].slice(-2).map(node => node.getBoundingClientRect()), box = document.querySelector("#workspace-body").getBoundingClientRect(); return [answer.top - box.top, box.bottom - second.bottom]; });
  assert.ok(seen.every(room => room >= 0), String(seen));
  await shot("receipt-to-list");
  // Removing it brings her tools back.
  await chip.getByRole("button").click();
  // A question sent while the photo is still opening waits for the photo.
  await page.evaluate(() => { const slow = window.createImageBitmap; window.createImageBitmap = async (...args) => { await new Promise(done => setTimeout(done, 1200)); return slow(...args); }; });
  await page.setInputFiles("#attach-photo-file", file("receipt.jpg"));
  assert.equal(await chip.isVisible(), false, "not there yet");
  sent = await ask("And this one?", "The same receipt.");
  assert.match(sent.messages.at(-1).image, /^\/9j\//);
  await chip.getByRole("button").click();
  await page.evaluate(() => document.querySelector("#new-chat").click()); const calls = await page.evaluate(() => rig.sent.length);
  await page.fill("#prompt", "add the stuff from the receipt to my shopping list"); await page.press("#prompt", "Enter");
  await page.waitForFunction(() => /I don't see a receipt in this chat\. Press \+/.test(document.querySelector("#messages").textContent)); assert.equal(await page.evaluate(() => rig.sent.length), calls);
  sent = await ask("Thank you. Who invented the paper receipt?", "Nobody knows for sure.");
  assert.ok(sent.messages.every(m => !m.image) && sent.tools);

  // Pasted, from the Photos window, and refused.
  await page.locator("#prompt").evaluate((node, data) => {
    const clip = new DataTransfer();
    clip.items.add(new File([new Uint8Array(data)], "image.jpg", { type: "image/jpeg" }));
    node.dispatchEvent(new ClipboardEvent("paste", { clipboardData: clip, bubbles: true, cancelable: true }));
  }, [...picture]);
  await page.waitForFunction(() => document.querySelector("#attached-document").textContent.startsWith("image.jpg"));
  await page.evaluate(() => document.querySelector("#nav-photos").click());
  await page.setInputFiles("#photo-files", file("table.jpg"));
  await page.waitForFunction(() => !document.querySelector("#photo-actions").hidden || !document.querySelector("#photo-approve").hidden);
  if (await page.locator("#photo-approve").isVisible()) await page.click("#photo-approve");
  await page.click("#photo-ask");
  await page.waitForFunction(() => document.querySelector("#attached-document").textContent.startsWith("table.jpg"));
  assert.equal(await page.locator("#photo-dialog").isVisible(), false);
  await page.setInputFiles("#attach-photo-file", file("broken.jpg", Buffer.from("not a photo")));
  await page.waitForFunction(() => /This is not a picture/.test(document.querySelector("#composer-hint").textContent));
  assert.match(await chip.textContent(), /^table\.jpg/);

  // A model without the vision file says so and keeps the question.
  await page.evaluate(() => { rig.vision = false; document.dispatchEvent(new Event("visibilitychange")); });
  await page.waitForFunction(() => document.querySelector("#attach-photo").hidden);
  const before = await page.evaluate(() => rig.sent.length);
  await page.fill("#prompt", "What is on the table?");
  await page.press("#prompt", "Enter");
  await page.waitForFunction(() => /cannot see photos/.test(document.querySelector("#composer-hint").textContent));
  assert.equal(await page.evaluate(() => rig.sent.length), before);
  assert.equal(await page.inputValue("#prompt"), "What is on the table?");

  assert.doesNotMatch(await page.evaluate(() => JSON.stringify({ ...localStorage })), /\/9j\/|receipt\.jpg/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(errors, []);
  await context.close();
  console.log(`${label}: passed`);
}
try {
  await Promise.all([run("desktop", { viewport: { width: 1440, height: 900 } }), run("phone", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })]);
} finally { await browser.close(); }
