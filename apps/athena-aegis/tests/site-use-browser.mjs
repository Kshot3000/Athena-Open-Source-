// SITE-USE-1 browser proof: a real page, driven by the real page script.
// Usage: node tests/site-use-browser.mjs [output folder]
// The site window is a second browser page here and the model's replies are
// scripted, so this proves the script, the gate, the cards and the order of
// things. It does not prove WebView2 or the real model.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { shop } from "./fixtures/shop.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url));
const script = (await readFile(new URL("../src-tauri/src/site_page.js", import.meta.url), "utf8")).trim();
const out = resolve(process.argv[2] ?? "site-captures");
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };

function scriptedNative() {
  window.rig = { prompts: [], unknown: [] };
  /** The first line of what she may use that matches, by its number. */
  const pick = (text, want) => { const line = text.split("\n").find(each => each.startsWith("[") && want.test(each)); if (!line) throw new Error(`no ${want} in\n${text}`); return line.match(/\d+/)[0]; };
  const next = text => {
    if (text.includes("What was found on each website")) return "**Panhouse is cheaper by 50 cents.** Its 10-inch pan is $27.50 plus $6.00 shipping, $33.50 in all. Ironworks charges $34.00 with free shipping and arrives two days sooner.";
    const ordering = text.includes("Order one");
    // The shop's list of results, read as one.
    if (/^You searched /m.test(text)) return ordering ? "The 10-inch cast iron pan fits." : "open 10-inch cast iron pan";
    if (/Address: \S+\/pan-10/.test(text)) {
      if (!ordering) return /Address: \S*panhouse/.test(text) ? "done The 10-inch pan is $27.50 plus $6.00 shipping, in 4 days." : "done The 10-inch pan is $34.00 with free shipping, in 2 days.";
      if (!/field: Your name/.test(text)) return "more";
      if (/field: Your name \(required\)/.test(text) && !text.includes("Kim Lee, the name")) return /told you to use: .*Kim/.test(text) ? `type ${pick(text, /Your name/)} Kim Lee` : "ask What name should the order be under?";
      if (!text.includes("the owner did a step")) return `type ${pick(text, /Card number/)} 4111`;
      return `press ${pick(text, /button: Place order/)}`;
    }
    if (/\/order\n/.test(text)) return "done The order for one pan went through, and the shop thanked Kim Lee.";
    if (/\/find\?/.test(text)) return `press ${pick(text, /link: 10-inch/)}`;
    return /field: Search the shop = cast/.test(text) ? `press ${pick(text, /button: Search/)}` : `type ${pick(text, /field: Search/)} cast iron pan`;
  };
  const commands = {
    qwen_status: () => ({ model: "Qwen3.5-4B", platform: "windows", state: "ready", local_only: true, description: "", context_tokens: 16384 }),
    shared_folders: () => [], writable_folders: () => [], cancel_generation: () => {},
    qwen_chat_stream: async ({ request }) => { const text = request.messages.at(-1).content; rig.prompts.push(text); await new Promise(done => setTimeout(done, 40)); return { content: next(text) }; },
    site_open: ({ url }) => window.siteOpen(url), site_look: () => window.siteRun({ do: "look" }), site_act: ({ act }) => window.siteRun({ do: "act", ...act }), site_show: () => {}, site_close: () => {},
  };
  window.__TAURI__ = { core: { Channel: class {}, invoke: async (name, args) => { if (!commands[name]) { rig.unknown.push(name); throw new Error(`${name} is not scripted`); } return commands[name](args); } } };
}
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
async function site(context, posted) {
  const page = await context.newPage();
  await page.route("**/*", route => {
    const request = route.request(), form = request.method() === "POST" ? Object.fromEntries(new URLSearchParams(request.postData())) : null;
    if (form) posted.push(form);
    if (/favicon/.test(request.url())) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ contentType: "text/html", body: shop(request.url(), form) });
  });
  const run = command => page.evaluate(`(${script})(${JSON.stringify(command)})`);
  return { page, run };
}

/** The page script by itself, on pages made to trip it. */
async function scriptAlone() {
  const context = await browser.newContext(), { page, run } = await site(context, []);
  const act = (kind, id, more = {}) => run({ do: "act", kind, id, ...more });
  await page.goto("https://panhouse.example/pan-10");
  const seen = await run({ do: "look" }), by = label => seen.controls.find(each => each.label === label);
  assert.deepEqual([by("Card number").secret, by("Your name").needed, by("Place order").sends, by("Place order").form.method, by("Search").form.search], [true, true, true, "post", true]);
  assert.match((await act("type", by("Card number").id, { text: "4111" })).reason, /never fills in/);
  assert.equal((await act("type", by("Your name").id, { text: "Kim" })).value, "Kim");
  assert.equal((await act("choose", by("Quantity").id, { text: "2" })).value, "2");
  const form = await act("filled", by("Place order").id);
  assert.deepEqual(form.fields, [{ label: "Quantity", value: "2" }, { label: "Your name", value: "Kim" }]);
  await page.evaluate(() => { document.querySelector("form[method=post]").action = "https://evil.example/"; });
  assert.match((await act("press", by("Place order").id, { mark: form.mark })).reason, /changed since she looked/);
  await page.goto("https://panhouse.example/trap");
  const trap = await run({ do: "look" });
  assert.ok(!trap.controls.some(each => each.label.startsWith("Delete")), "what is folded away is not offered");
  await act("press", trap.controls.find(each => each.opens).id);
  assert.ok((await run({ do: "look" })).controls.some(each => each.label === "Delete my account"));
  await page.setContent(`<title>x</title><div id=h></div><label><input type=checkbox style="opacity:0"> Window seat</label><button aria-label="Close"><svg></svg></button><button hidden>Ghost</button><button disabled>Off</button><input placeholder="One-time code"><p>${"word ".repeat(9000)}</p>`);
  await page.evaluate(() => { document.querySelector("#h").attachShadow({ mode: "open" }).innerHTML = "<button>In the shadow</button>"; });
  const odd = await run({ do: "look" });
  assert.deepEqual(odd.controls.map(each => each.label), ["In the shadow", "Window seat", "Close", "One-time code"]);
  assert.equal(odd.controls[3].secret, true); assert.ok(odd.text.length <= 24000);
  await context.close();
}

async function run(label, options) {
  const context = await browser.newContext(options), posted = [], shopWindow = await site(context, posted);
  const page = await context.newPage(), errors = [];
  page.setDefaultTimeout(30000);
  page.on("pageerror", error => errors.push(String(error)));
  await page.route("**/*", async route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] }); } catch { await route.fulfill({ status: 404, body: "" }); }
  });
  await page.exposeFunction("siteOpen", async url => { await shopWindow.page.goto(url); });
  await page.exposeFunction("siteRun", command => shopWindow.run(command));
  await page.addInitScript(scriptedNative);
  await page.goto("http://localhost/"); await page.waitForFunction(() => document.querySelector("#sidebar-model")?.textContent.includes("Ready"));
  const shot = async name => { await page.waitForTimeout(300); await page.screenshot({ path: join(out, `${label}-${name}.png`) }); };
  const press = name => page.locator("#sites").getByRole("button", { name, exact: true }).click();
  const said = text => page.waitForFunction(want => [...document.querySelectorAll("#messages .message-athena")].some(m => m.textContent.includes(want)), text, { timeout: 30000 });

  // 1. Two shops compared. Nothing is opened before Start.
  await page.fill("#prompt", "Compare prices for a cast iron pan on panhouse.example and ironworks.example"); await page.press("#prompt", "Enter");
  await page.waitForSelector("#sites[open] .sites-field");
  assert.equal(shopWindow.page.url(), "about:blank"); await shot("plan");
  await press("Start"); await said("Panhouse is cheaper by 50 cents");
  await shot("compared");
  assert.equal(posted.length, 0); assert.match(await page.textContent("#sites .jobs-body"), /Searched the site for “cast iron pan”/);

  // 2. An order: she asks for the name, hands over the card field, and waits for the yes.
  await page.evaluate(() => document.querySelector('#sites [data-sites="back"]').click());
  await page.fill("#sites-topic", "Order one 10-inch cast iron pan on panhouse.example"); await page.press("#sites-topic", "Enter");
  await press("Start");
  await page.waitForFunction(() => /Which one do you want\?/.test(document.querySelector(".sites-card")?.textContent ?? "")); await shot("which"); await page.fill(".sites-reply input", "the first one"); await press("Tell her");
  await page.waitForFunction(() => /What name should the order/.test(document.querySelector(".sites-card")?.textContent ?? ""), null, { timeout: 9000 }).catch(async error => { throw new Error(`${error.message}\n${await page.textContent("#sites .jobs-body")}\n${await page.evaluate(() => rig.prompts.at(-1))}`); });
  await page.waitForSelector(".sites-reply input").catch(async error => { throw new Error(`${error.message}\n${await page.textContent("#sites .jobs-body")}\n${await page.evaluate(() => rig.prompts.at(-1))}`); }); await page.fill(".sites-reply input", "Kim Lee, the name"); await shot("question"); await press("Tell her");
  await page.waitForSelector('.sites-card[data-kind="hand"]'); assert.equal(await shopWindow.page.inputValue("#card"), "");
  await shot("yours");
  await shopWindow.page.fill("#who", "Kim Lee"); await shopWindow.page.fill("#card", "4111 1111"); await press("I did it, go on");
  await page.waitForSelector('.sites-card[data-kind="ask"]');
  assert.match(await page.textContent(".sites-filled"), /Your nameKim LeeCard numberhidden/); assert.equal(posted.length, 0, "nothing was sent before the yes");
  await shot("ask"); await shopWindow.page.screenshot({ path: join(out, `${label}-shop.png`) });
  await press("Yes, press it"); await said("With your yes I pressed “Place order” on panhouse.example");
  assert.deepEqual(posted, [{ n: "1", who: "Kim Lee", card: "4111 1111" }]);
  assert.ok(!(await page.evaluate(() => rig.prompts.join() + JSON.stringify(localStorage))).includes("4111 1111"), "the card number reached neither the model nor the disk");
  await shot("ordered");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(errors, []);
  await context.close();
}
try {
  await Promise.all([scriptAlone(), run("desktop", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }), run("narrow", { viewport: { width: 700, height: 900 }, deviceScaleFactor: 2 })]);
  console.log("website use proof passed");
} finally { await browser.close(); }
