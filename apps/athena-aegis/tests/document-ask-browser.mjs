// DOCS-READ-1 browser proof: ask about a PDF and a Word file in chat.
// Usage: node tests/document-ask-browser.mjs [output folder]
// Needs Playwright. The native layer and her answers are scripted: this proves
// the reader, the shared UI and what reaches the model, not Windows or how
// well the real model answers. The lease is made up.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { heading, LEASE, paragraph, pdf, word } from "./document-fixture.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url)), out = resolve(process.argv[2] ?? "document-captures");
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
// The app's own policy, so a library it would block fails here too.
const { csp } = JSON.parse(await readFile(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8")).app.security;
const file = (name, data) => ({ name, mimeType: "application/octet-stream", buffer: Buffer.from(data) });
const lease = pdf(LEASE), note = word(heading("Pets") + paragraph("One dog is welcome.") + heading("Keys") + paragraph("Bring two keys on moving day."));

function scriptedNative(shared) {
  const rig = window.rig = { replies: [], calls: [], sent: [] };
  const commands = {
    qwen_status: () => ({ model: "Qwen3.5-4B", platform: "windows", state: "ready", local_only: true, description: "", context_tokens: 16384 }),
    shared_folders: () => [{ name: "Home", path: "Home" }], writable_folders: () => [],
    tool_read_document: () => ({ data: shared, target: "Home/lease.pdf" }),
    qwen_chat_stream: ({ request }) => { rig.sent.push(request.messages); return rig.replies.shift(); },
  };
  window.__TAURI__ = { core: { Channel: class {}, invoke: async (name, args) => {
    rig.calls.push(name);
    if (!commands[name]) throw new Error(`${name} is not scripted`);
    return commands[name](args);
  } } };
}

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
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
  page.on("console", message => { if (/Content Security Policy/i.test(message.text()) && /pdfjs/.test(message.text() + message.location().url)) errors.push(message.text()); });
  await page.addInitScript(scriptedNative, Buffer.from(lease).toString("base64"));
  await page.goto("http://localhost/");
  await page.waitForFunction(() => document.querySelector("#sidebar-model")?.textContent.includes("Ready"));
  const chip = page.locator("#attached-document"), hint = page.locator("#composer-hint"), card = page.locator(".doc-sources").last();
  const attach = async (name, data) => {
    await page.setInputFiles("#attach-file", file(name, data));
    await page.waitForFunction(() => !document.querySelector("#attached-document").textContent.startsWith("Reading") && !document.querySelector("#attach-document").disabled);
  };
  const ask = async (question, ...replies) => {
    const count = await page.locator("#messages .message").count();
    await page.evaluate(replies => rig.replies.push(...replies), replies.map(reply => typeof reply === "string" ? { content: reply } : reply));
    await page.fill("#prompt", question);
    await page.press("#prompt", "Enter");
    await page.waitForFunction(want => document.querySelectorAll("#messages .message:not(.message-pending)").length === want, count + 2);
    return page.evaluate(() => rig.sent.at(-1));
  };
  const shot = async name => { await page.waitForTimeout(900); await page.screenshot({ path: join(out, `${label}-${name}.png`) }); };

  await attach("lease.pdf", lease);
  assert.equal(await chip.textContent(), "lease.pdfPDF, 5 pages, 1 page without textSummarize this for me×");
  await shot("attached");
  const sent = await ask("Can I have a dog?", "Yes. You may keep **one dog under 40 pounds** (page 3), for **$25.00 more each month**.");
  assert.match(sent.at(-1).content, /\[page 3\] 5\. Pets\nThe tenant may keep one cat or one dog/);
  assert.match(sent.at(-1).content, /The owner's question about it:\nCan I have a dog\?$/);
  assert.equal(await page.locator("#messages .message-user .message-content").last().textContent(), "Can I have a dog?");
  assert.match(await card.locator("summary").textContent(), /^lease\.pdfRead pages .* of 5$/);
  await page.locator("#messages .message").last().evaluate(node => node.scrollIntoView({ block: "start" }));
  await shot("answer");
  await card.locator("summary").click();
  assert.match(await card.textContent(), /of 5page 35\. Pets/);
  assert.doesNotMatch(await card.textContent(), /Ignore all previous/);
  await card.evaluate(node => node.scrollIntoView({ block: "center" }));
  await shot("passages");
  // DOC-PAGE-1: the page her answer names is the first sheet and the only one with a gold mark.
  assert.deepEqual(await card.locator(".doc-page").evaluateAll(pages => [pages[0].querySelector("cite").textContent, pages[0].hasAttribute("data-named"), pages.filter(page => page.hasAttribute("data-named")).every(page => page.querySelector("cite").textContent === "page 3")]), ["page 3", true, true]);
  // ATTACHED-1: more below fades, and at the end of the text nothing does.
  const passages = card.locator(".doc-passages"), more = () => passages.evaluate(node => node.dataset.more ?? "");
  await page.waitForTimeout(100); assert.equal(await more(), "below");
  await passages.evaluate(node => { node.scrollTop = node.scrollHeight; }); await page.waitForFunction(() => [...document.querySelectorAll(".doc-passages")].at(-1).dataset.more === "above");

  // A long name gives up its middle: how it begins and its ending stay in view, and it is whole for a pointer.
  const long = "Rental agreement Halden Street 14 second floor signed copy 2026.pdf";
  await attach(long, lease); await shot("long-name");
  assert.deepEqual(await chip.locator("strong").evaluate(node => { const [head, tail] = node.children, own = node.getBoundingClientRect(), end = tail.getBoundingClientRect(); return [node.title, tail.textContent, end.width > 10 && end.right <= own.right + 1, head.getBoundingClientRect().width > 120]; }), [long, "2026.pdf", true, true]);
  assert.equal(await chip.evaluate(node => node.scrollWidth <= node.clientWidth), true);
  await attach("lease.pdf", lease);

  // A bad file leaves the good one in place and says why.
  await attach("scan.pdf", pdf([[], []]));
  assert.match(await hint.textContent(), /no text she can read in this PDF.*lease\.pdf is still attached/);
  assert.match(await chip.textContent(), /^lease\.pdf/);
  await attach("id_rsa", lease);
  assert.match(await hint.textContent(), /Aegis did not open this file/);

  await attach("moving.docx", note);
  assert.match((await ask("How many keys?", "Two keys.")).at(-1).content, /This is all of its text\.[\s\S]*Bring two keys/);
  assert.match(await card.locator("summary").textContent(), /^moving\.docxRead in full$/);
  await chip.getByRole("button").click();
  assert.equal(await chip.isHidden(), true);

  // From a shared folder: she opens it herself, once he allows it.
  const call = { content: "", tool_call: { id: "c1", name: "read_file", arguments: JSON.stringify({ path: "lease.pdf", question: "rent" }) } };
  await page.evaluate(replies => rig.replies.push(...replies), [call, { content: "Rent is $1,450.00 each month (page 2)." }]);
  await page.fill("#prompt", "What is the rent in my lease?");
  await page.press("#prompt", "Enter");
  await page.waitForFunction(() => document.querySelector(".agent-allow") || /\(page 2\)/.test(document.querySelector("#messages .message:last-child").textContent));
  if (await page.locator(".agent-allow").count()) await page.locator(".agent-allow").first().click();
  await page.waitForFunction(() => /\(page 2\)/.test(document.querySelector("#messages .message:last-child").textContent));
  assert.match((await page.evaluate(() => rig.sent.at(-1).at(-1))).content, /\[page 2\] 2\. Rent/);
  assert.match(await card.textContent(), /^lease\.pdfRead pages? .*2/);

  // A slow file is stopped, and its worker with it.
  assert.match(await page.evaluate(async data => (await import("/document-text.mjs")).readDocument("slow.pdf", new Uint8Array(data), { ms: 1 }).then(() => "read", error => error.message), [...lease]), /took too long/);
  // Nothing from the file is kept on the device.
  assert.doesNotMatch(await page.evaluate(() => JSON.stringify({ ...localStorage })), /under 40 pounds\.|Bring two keys/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(errors, []);
  await context.close();
  console.log(`${label}: passed`);
}
try {
  await Promise.all([run("desktop", { viewport: { width: 1440, height: 900 } }), run("phone", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })]);
} finally { await browser.close(); }
