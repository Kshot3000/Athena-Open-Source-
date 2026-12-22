// CONNECT-1 browser proof: adding connections and working through them.
// Usage: node tests/connections-browser.mjs [output folder]
// The native side and the model's replies are scripted, so this proves the
// screen, the rules and the cards. The protocol itself is proved in Rust.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { inReach } from "./fixtures/in-reach.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url)), out = resolve(process.argv[2] ?? "connection-captures");
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };

function scriptedNative(platform) {
  window.rig = { prompts: [], calls: [], added: [] };
  const list = JSON.parse(sessionStorage.links ?? "[]"), keep = () => { sessionStorage.links = JSON.stringify(list); };
  const text = name => ({ type: "string", description: name });
  const tools = [
    { name: "search_pages", title: "Search pages", about: "Find pages by the words in them", reads: true, destroys: false, schema: { type: "object", properties: { query: text("Words to look for") }, required: ["query"] } },
    { name: "create_page", title: "Create a page", about: "Make a new page with a title and text", reads: false, destroys: false, schema: { type: "object", properties: { title: text("Title"), text: text("Text") }, required: ["title"] } },
    { name: "delete_page", title: "Delete a page", about: "Delete a page for good", reads: false, destroys: true, schema: { type: "object", properties: { id: text("Id") }, required: ["id"] } },
  ];
  const next = prompt => prompt.includes("Page made") ? "done I made the page **Lease summary**. The lease ends on May 31, 2027 and the rent is $900."
    : prompt.includes("ends May 31") ? 'call create_page {"title": "Lease summary", "text": "Ends May 31, 2027. Rent $900 a month."}' : 'call search_pages {"query": "lease"}';
  const commands = {
    qwen_status: () => ({ model: "Qwen3.5-4B", platform, state: "ready", local_only: true, description: "", context_tokens: 16384 }),
    shared_folders: () => [], writable_folders: () => [], cancel_generation: () => {},
    qwen_chat_stream: async ({ request }) => { const said = request.messages.at(-1).content; rig.prompts.push(said); await new Promise(done => setTimeout(done, 40)); return { content: next(said) }; },
    connection_list: () => list,
    connection_add: ({ wanted }) => { rig.added.push(wanted); const made = { id: `c${list.length}`, name: wanted.name, kind: wanted.url ? "web" : "program", place: wanted.url ?? [wanted.command, ...wanted.args].join(" "), secrets: Object.keys(wanted.headers ?? wanted.env ?? {}), signed_in: false }; list.push(made); keep(); return made; },
    connection_remove: ({ id }) => { list.splice(list.findIndex(each => each.id === id), 1); keep(); },
    connection_tools: ({ id }) => { if (list.find(each => each.id === id).name === "Notion" && platform !== "android" && !sessionStorage.signedIn) throw new Error("SIGN_IN"); return tools; },
    connection_sign_in: ({ id }) => { sessionStorage.signedIn = 1; const each = list.find(one => one.id === id); each.signed_in = true; keep(); return each; },
    connection_call: ({ tool, args }) => { rig.calls.push([tool, args]); return { text: tool === "search_pages" ? "Lease, Elm Street\nIt ends May 31, 2027. Rent $900 a month." : "Page made", failed: false, withheld: false }; },
  };
  window.__TAURI__ = { core: { Channel: class {}, invoke: async (name, args) => { if (!commands[name]) throw new Error(`${name} is not scripted`); return commands[name](args); } } };
}
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
async function run(label, platform, options) {
  const context = await browser.newContext(options), page = await context.newPage(), errors = [];
  page.setDefaultTimeout(30000); page.on("pageerror", error => errors.push(String(error)));
  await page.route("**/*", async route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] }); } catch { await route.fulfill({ status: 404, body: "" }); }
  });
  await page.addInitScript(scriptedNative, platform);
  await page.goto("http://localhost/"); await page.waitForFunction(() => document.querySelector("#sidebar-model")?.textContent.includes("Ready"));
  const shot = async name => { await page.waitForTimeout(400); await page.screenshot({ path: join(out, `${label}-${name}.png`) }); };
  const press = name => page.locator("#links").getByRole("button", { name, exact: true }).click(), rig = () => page.evaluate(() => window.rig);
  const back = () => page.evaluate(() => document.querySelector('#links [data-links="back"]').click());

  // 1. From the start page, a service with its own sign-in.
  await page.evaluate(() => document.querySelector("#nav-links").click()); await page.waitForSelector("#links[open] .links-starter"); await shot("start");
  assert.equal(await page.locator(".links-starter", { hasText: "folder" }).count(), platform === "android" ? 0 : 1);
  if (platform === "android") { await page.fill("#links-topic", "https://mcp.notion.com/mcp"); await page.press("#links-topic", "Enter"); await press("Add it"); }
  else { await page.locator(".links-starter", { hasText: "Notion" }).click(); await press("Add it"); await press("Sign in"); }
  await page.waitForSelector(".links-tools li"); await shot("tools");
  assert.deepEqual(await page.$$eval(".links-tools select", all => all.map(each => `${each.selectedOptions[0].textContent}/${each.options.length}`)), ["Goes ahead/3", "Asks you first/3", "Asks you first/2"]);

  // 2. A pasted block with a key to fill in, kept away from the page's storage.
  await back();
  if (platform !== "android") {
    await page.fill("#links-topic", '{"mcpServers":{"tracker":{"command":"npx","args":["-y","tracker-mcp"],"env":{"TRACKER_KEY":"<YOUR_KEY>"}}}}'); await page.press("#links-topic", "Enter");
    await press("Add it"); assert.match(await page.textContent("#links .jobs-problem"), /TRACKER_KEY is still empty/);
    await page.fill('#links input[type="password"]', "k-123456"); await shot("add"); await press("Add it"); await page.waitForSelector(".links-tools li");
    assert.deepEqual((await rig()).added[1], { name: "Tracker", command: "npx", args: ["-y", "tracker-mcp"], env: { TRACKER_KEY: "k-123456" } });
    assert.ok(!(await page.evaluate(() => JSON.stringify(localStorage) + document.querySelector("#links").textContent)).includes("k-123456"));
  } else {
    await page.fill("#links-topic", "npx -y tracker"); await page.press("#links-topic", "Enter"); assert.match(await page.textContent('[data-links="status"]'), /Windows and Linux/);
  }
  await page.evaluate(() => document.querySelector('#links [data-links="close"]').click());

  // 3. Asked in the chat: she looks up alone and stops before she writes.
  await page.fill("#prompt", "Find my lease in Notion and make a summary page"); await page.press("#prompt", "Enter");
  await page.waitForSelector("#links[open] .sites-card");
  assert.deepEqual((await rig()).calls, [["search_pages", { query: "lease" }]]);
  assert.match(await page.textContent(".sites-filled"), /titleLease summarytextEnds May 31, 2027\. Rent \$900 a month\./); await shot("ask");
  await press("Yes, do it");
  await page.waitForFunction(() => [...document.querySelectorAll("#messages .message-athena")].some(each => each.textContent.includes("Changed in Notion: Create a page")));
  assert.equal((await rig()).calls.length, 2); await shot("done");
  assert.ok(!(await rig()).prompts.join().includes("k-123456"));

  // 4. It is all still there after a restart, and one can be taken away.
  await page.reload(); await page.waitForFunction(() => document.querySelector("#sidebar-model")?.textContent.includes("Ready"));
  await page.evaluate(() => document.querySelector("#nav-links").click()); await page.locator("#links .jobs-pick", { hasText: "Notion" }).click();
  await press("Remove"); await press("Remove it and its keys?"); await page.waitForFunction(() => !document.querySelector("#links .jobs-list").textContent.includes("Notion"));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); await inReach(page);
  assert.deepEqual(errors, []); await context.close();
}
try {
  await Promise.all([run("desktop", "windows", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }), run("phone", "android", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, userAgent: "Mozilla/5.0 (Linux; Android 15) Chrome/140 Mobile", hasTouch: true, isMobile: true })]);
  console.log("connections proof passed");
} finally { await browser.close(); }
