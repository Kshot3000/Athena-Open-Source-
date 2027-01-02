// LONG-JOBS-1 browser proof: ask, edit the plan, approve, chat meanwhile, read.
// Usage: node tests/jobs-browser.mjs [output folder]
// The native layer, the web and the model's words are scripted: this proves the
// screen and the order of things, not a real search engine or the real model.
import { leaveView, openAbility } from "./open-ability.mjs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url));
const out = resolve(process.argv[2] ?? "jobs-captures");
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };

function scriptedNative() {
  const rig = window.rig = { web: [], asked: [], saved: null, hold: null, cancelled: 0, busy: false };
  const result = (url, title, text) => `<div class="result"><a class="result__a" href="//duckduckgo.com/l/?uddg=${encodeURIComponent(url)}">${title}</a><a class="result__snippet">${text}</a></div>`;
  const notes = [
    "On a loop with 600 meters of climbing, mid-drive bikes went **38 to 52 miles** on one charge [1]. Hub motors on the same loop stopped at 27 miles [2].\n\n- Cold weather cut every result by about a fifth [1].\n- Rider weight mattered more than tire choice [2].",
    "Good hill climbers start near $1,899 [3]. Two shops list the same model at $2,450 [1], and replacement batteries run $550 to $800 [3].",
    "Riders mostly report worn brake pads. On long descents pads lasted about 700 miles [2], and one tester measured 41 Nm less torque once the motor was hot [1].",
  ];
  const commands = {
    qwen_status: () => ({ model: "Qwen3.5-4B", platform: "windows", state: "ready", local_only: true, description: "", context_tokens: 16384 }),
    shared_folders: () => [], writable_folders: () => [{ name: "Reports", path: "Reports" }],
    tool_web_fetch: ({ url }) => { rig.web.push(url); if (rig.refuse) return { text: url.includes("wikipedia") ? "{}" : "<p>bots use DuckDuckGo too</p>" }; return { text: "<html><body>" + result("https://www.cycletest.example/hills", "Twelve e-bikes on one steep loop", "Mid-drive bikes went 38 to 52 miles") +
      result("https://rideforum.example/t/9", "Long-term owners on hills", "Hub motors, pads and heat") + result("https://prices.example/ebikes", "E-bike prices this winter", "From $1,899") + "</body></html>" }; },
    tool_read_page: ({ url }) => {
      rig.web.push(url);
      if (url.includes("prices")) throw new Error("The site answered HTTP 403");
      return { title: url.includes("cycletest") ? "Twelve e-bikes on one steep loop" : "Long-term owners on hills", url, withheld: 0,
        text: "Mid-drive bikes went 38 to 52 miles on a loop with 600 meters of climbing.\nHub motors stopped at 27 miles.\nPads lasted about 700 miles.\nThe same model is $2,450. Batteries cost $550 to $800." };
    },
    save_made_file: args => { rig.saved = args; return args.name; },
    job_ready_notice: () => false,
    cancel_generation: () => { rig.cancelled++; rig.stop?.(new Error("Generation cancelled")); },
    qwen_chat_stream: async ({ request }) => {
      if (rig.busy) throw new Error("Finish or cancel the current generation first");
      rig.busy = true;
      const text = request.messages.at(-1).content; rig.asked.push(text);
      try {
        await new Promise((done, fail) => { rig.stop = fail; if (rig.hold?.(text)) rig.go = done; else setTimeout(done, 60); });
        if (text.startsWith("I want a report")) return { content: "How far do they go on real hills? | e-bike hill range test\nWhat do good ones cost? | e-bike hill climbing price\nWhat wears out or fails first? | e-bike hills problems owners\nAre they legal on bike paths? | e-bike path rules" };
        if (text.startsWith("I am writing a report on this")) return { content: "How do mid-drive bikes hold up in cold weather? | mid-drive bikes cold weather range\nWho won the cup? | football cup winner" };
        if (text.startsWith("These are the findings")) return { content: "For steep hills, buy a mid-drive bike: they went 38 to 52 miles on a hard loop where hub motors stopped at 27 [1, 2]. Expect to pay from $1,899 [3], and budget for brake pads about every 700 miles [2]. Still open: how they hold up after a second winter." };
        if (text.startsWith("You check")) return { content: text.includes("What wears") && !text.includes("about 700 miles [2], and one") ? "all supported" : text.includes("What wears") ? "On long descents pads lasted about 700 miles [2], and one tester measured 41 Nm less torque once the motor was hot [1]." : "all supported" };
        if (text.startsWith("This is one part") && text.includes("A checker found")) return { content: "Riders mostly report worn brake pads. On long descents pads lasted about 700 miles [2], and one tester measured 41 Nm less torque [1]." };
        if (text.startsWith("This is one part")) return { content: notes[["How far", "What do good", "What wears"].findIndex(q => text.includes(`Question: ${q}`))] ?? "Owners pay about $550 a year [1]." };
        return { content: "Tomorrow looks clear, so yes." };
      } finally { rig.busy = false; }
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
  const open = async () => { await page.goto("http://localhost/"); await page.waitForFunction(() => document.querySelector("#sidebar-model")?.textContent.includes("Ready")); };
  const say = async text => { await page.fill("#prompt", text); await page.press("#prompt", "Enter"); };
  const answered = text => page.waitForFunction(want => [...document.querySelectorAll("#messages .message-athena")].some(m => m.textContent.includes(want)), text);
  const shot = async name => { await page.waitForTimeout(350); await page.screenshot({ path: join(out, `${label}-${name}.png`) }); };
  const press = name => page.locator("#jobs").getByRole("button", { name, exact: true }).click();
  await open();

  // 1. She plans; nothing has left the device. The owner changes the plan.
  await say("Research e-bikes for steep hills and have it ready tonight");
  await page.waitForSelector(".jobs-plan li:nth-child(4)");
  assert.deepEqual(await page.evaluate(() => rig.web), []);
  await page.getByRole("button", { name: "Remove question 4" }).click();
  await page.fill(".jobs-plan li:nth-child(2) .jobs-search input", "kim@example.com");
  await press("Start");
  assert.match(await page.textContent(".jobs-problem"), /plain words/);
  assert.deepEqual(await page.evaluate(() => rig.web), [], "a refused plan sends nothing");
  await page.fill(".jobs-plan li:nth-child(2) .jobs-search input", "e-bike hill climbing price");
  await shot("plan");

  // 2. She works. The owner asks something else and gets the model at once.
  await page.evaluate(() => { rig.hold = text => text.includes("Question: What do good"); });
  await press("Start");
  await page.waitForFunction(() => rig.asked.at(-1).includes("Question: What do good"));
  await shot("working");
  // The helpers take turns at the search engine, so the third is a moment behind.
  await page.waitForFunction(() => /ThaliaWaiting to write/.test(document.querySelector("#jobs").textContent), null, { timeout: 12000 });
  assert.match(await page.textContent(".team-helpers"), /ClioDone.*UraniaWriting.*ThaliaWaiting to write/s);
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll(".team .team-orb")].map(orb => orb.style.backgroundImage.match(/muses\/(\w+)\.webp/)?.[1])), ["clio", "urania", "thalia", "themis"], "each helper has her own medal (MUSES-3D-1)");
  assert.equal(await page.locator(".team-lines path.runs").count(), 1, "one line runs: from the helper who writes to the checker");
  assert.equal(await page.locator(".jobs-parts > li").count(), 1, "what is written stands below");
  await leaveView(page, "jobs");
  assert.equal(await page.locator('.oly-orb[data-group="day"]').getAttribute("data-working"), "true", "My day lights up while her helpers work");
  assert.match(await page.textContent("#oly-presence"), /team is working/);
  await shot("team");
  await openAbility(page, "nav-jobs");
  await page.waitForSelector("#jobs[open]");
  await leaveView(page, "jobs");
  // The page itself ends what an earlier page left running when it opens, so only what comes from here on counts.
  await page.evaluate(() => { rig.hold = null; rig.cancelled = 0; });
  await say("Should I ride to work tomorrow?");
  await answered("Tomorrow looks clear");
  assert.equal(await page.evaluate(() => rig.cancelled), 1);

  // 3. The step she gave up is done again and the report arrives.
  await answered("Your report on e-bikes for steep hills is ready");
  assert.deepEqual(await page.evaluate(() => rig.web.filter(url => url.includes("duckduckgo")).map(url => new URL(url).searchParams.get("q"))),
    ["e-bike hill range test", "e-bike hill climbing price", "e-bike hills problems owners"], "exactly the approved searches, once each");
  assert.equal(await page.evaluate(() => rig.web.filter(url => !/duckduckgo|cycletest|rideforum|prices/.test(url)).length), 0);
  assert.equal(await page.locator('.oly-orb[data-group="day"]').getAttribute("data-working"), "false", "the team goes home");
  await shot("told");
  await page.getByRole("button", { name: "Open the report" }).last().click();
  await page.waitForSelector("#jobs[open] .jobs-short");

  // 4. The report, after a restart: sources, and the figure that is in none of them.
  await open();
  await page.evaluate(() => document.querySelector("#nav-jobs").click());
  await page.waitForSelector(".jobs-short");
  const report = await page.textContent(".jobs-body");
  assert.match(report, /mid-drive bike/); assert.match(report, /Not found in the pages she read: 41/); assert.match(report, /prices\.example, search preview only/);
  assert.match(report, /Themis sent this back once/);
  await shot("report");
  await page.locator(".jobs-short .pulse-cite").first().click();
  assert.equal(await page.evaluate(() => document.activeElement.dataset.source), "1");
  await shot("sources");
  await press("Save as Word");
  await page.waitForFunction(() => rig.saved && /^Saved /.test(document.querySelector("[data-jobs=status]").textContent));
  assert.match(await page.evaluate(() => rig.saved.name), /^e-bikes-for-steep-hills-.*\.docx$/); assert.ok(await page.evaluate(() => atob(rig.saved.data).startsWith("PK")), "a real Word file");

  // 5. One more question for the same report: the owner sees the search first, and only that one leaves.
  await page.locator(".jobs-open").click(); assert.match(await page.inputValue(".jobs-more input"), /second winter/);
  await page.fill(".jobs-more input", "What do people pay for insurance?"); assert.equal(await page.inputValue(".jobs-more label:last-of-type input"), "e-bikes for steep hills people pay insurance");
  await page.evaluate(() => { rig.web = []; rig.hold = text => text.includes("insurance"); }); await press("Send a helper");
  await page.waitForFunction(() => /EratoWriting/.test(document.querySelector(".team-helpers")?.textContent)); await shot("more");
  await page.evaluate(() => { rig.hold = null; rig.go?.(); }); await page.waitForFunction(() => document.querySelectorAll(".jobs-report .jobs-parts > li").length === 4);
  assert.deepEqual(await page.evaluate(() => rig.web.filter(url => url.includes("duckduckgo")).map(url => new URL(url).searchParams.get("q"))), ["e-bikes for steep hills people pay insurance"]);
  await press("Ask about this");
  await page.waitForFunction(() => !document.querySelector("#jobs").open && /Report: e-bikes/.test(document.querySelector("#attached-document").textContent));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.evaluate(() => document.querySelector("#nav-jobs").click());
  await press("Delete"); await press("Yes, delete it");
  assert.equal(await page.locator(".jobs-pick").count(), 0);
  if (label === "desktop") await shot("empty");

  // 6. The search service wants to see a person: the report says what it lacks, first, and the owner can hand her a page.
  await page.evaluate(() => { rig.web = []; rig.refuse = true; }); await page.fill("#jobs-topic", "e-bikes for steep hills"); await page.press("#jobs-topic", "Enter"); await page.waitForSelector(".jobs-plan li:nth-child(4)"); await press("Start"); await page.waitForSelector(".jobs-gap", { timeout: 25000 });
  assert.match(await page.textContent(".jobs-gap"), /Nothing could be answered.*turned away 4 of her searches/s); assert.equal(await page.evaluate(() => rig.web.filter(url => url.includes("duckduckgo")).length), 1, "a refusal is not asked again");
  await page.locator(".jobs-find input").first().fill("a page"); await page.locator(".jobs-find button[type=submit]").first().click(); assert.match(await page.textContent(".jobs-find .jobs-problem"), /whole address/);
  await page.locator(".jobs-find input").first().fill("https://www.cycletest.example/hills"); await page.locator(".jobs-find button[type=submit]").first().click();
  await page.waitForFunction(() => /This report is not complete.*Only one of the 4/s.test(document.querySelector(".jobs-gap")?.textContent)); assert.match(await page.textContent("[data-jobs=line]"), /^Not complete: 1 of 4 answered, 1 page read\. Last worked on/); assert.match(await page.textContent(".jobs-short h4"), /so far/);
  await press("Try the missing ones later"); assert.match(await page.textContent(".jobs-gap"), /She tries the missing ones again: .*Keep the app open/); await shot("gap");

  // 7. Dig deeper: off until ticked; then one more search of her own, about the topic, that says it is hers.
  await page.evaluate(() => { rig.web = []; rig.refuse = false; }); await open(); await page.evaluate(() => document.querySelector("#nav-jobs").click()); await page.waitForSelector("#jobs[open]"); await page.evaluate(() => document.querySelector("[data-jobs=new]").click());
  await page.fill("#jobs-topic", "e-bikes for steep hills"); await page.press("#jobs-topic", "Enter"); await page.waitForSelector(".jobs-plan li:nth-child(4)");
  assert.equal(await page.isChecked("[data-jobs=deeper]"), false); await page.check("[data-jobs=deeper]"); await shot("dig-plan"); await press("Start");
  await page.waitForFunction(() => document.querySelectorAll(".jobs-report .jobs-parts > li").length === 5 && document.querySelector(".jobs-short"), null, { timeout: 25000 });
  const dug = await page.evaluate(() => rig.web.filter(url => url.includes("duckduckgo")).map(url => new URL(url).searchParams.get("q"))); assert.equal(dug.length, 5); assert.equal(dug.at(-1), "mid-drive bikes cold weather range");
  assert.match(await page.textContent(".jobs-report .jobs-parts > li:last-child"), /She added this question herself/); await page.locator(".jobs-report .jobs-parts > li:last-child").scrollIntoViewIfNeeded(); await shot("dig-report");
  assert.deepEqual(errors, []);
  await context.close();
}
try {
  await Promise.all([run("desktop", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }), run("phone", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true })]);
  console.log("long jobs proof passed");
} finally { await browser.close(); }
