// PC-WORK-1 browser proof: find, tidy, undo and open from the real screen,
// against real files in a throwaway folder.
// Usage: node tests/pc-work-browser.mjs [output folder]
// Needs Playwright and cargo. The file code is the app's own Rust, reached
// through the pc_browser_proof_bridge test; the folder question, her model's
// answers and the final launch are scripted. It proves what the owner sees and
// what happens to the files, not the Windows dialog or how well the model
// picks a tool.
import { openAbility } from "./open-ability.mjs";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url)), out = resolve(process.argv[2] ?? "pc-work-captures");
mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const { csp } = JSON.parse(readFileSync(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8")).app.security;

const pc = mkdtempSync(join(tmpdir(), "athena-pc-proof-"));
const put = (path, body, when) => { mkdirSync(join(pc, path, ".."), { recursive: true }); writeFileSync(join(pc, path), body); if (when) utimesSync(join(pc, path), when, when); };
const year = new Date().getFullYear(), march = new Date(new Date().getMonth() > 2 ? year : year - 1, 2, 12, 9);
put("Desktop/todo.txt", "buy olives");
put("Documents/Home/Lease agreement.pdf", "pdf", march);
put("Documents/Home/Boiler letter.txt", "Dear landlord, the boiler is cold again.");
const loose = ["IMG_2041.jpg", "IMG_2042.jpg", "Screenshot 1.png", "Electric bill.pdf", "Lease scan.pdf", "budget.xlsx", "song.mp3", "setup.exe", "holiday clip.mp4", "photos.zip"];
for (const name of loose) put(`Downloads/${name}`, name);
put("Downloads/mystery.qqq", "?");
const at = name => existsSync(join(pc, "Downloads", name));

const rust = spawn("cargo", ["test", "--quiet", "--lib", "--", "--ignored", "--nocapture", "pc_browser_proof_bridge"],
  { cwd: fileURLToPath(new URL("../src-tauri/", import.meta.url)), env: { ...process.env, ATHENA_PC_PROOF: pc }, stdio: ["pipe", "pipe", "ignore"] });
const waiting = [];
createInterface({ input: rust.stdout }).on("line", line => { const cut = line.indexOf("BRIDGE "); if (cut >= 0) waiting.shift()?.(JSON.parse(line.slice(cut + 7))); });
const native = (name, args) => new Promise(done => { waiting.push(done); rust.stdin.write(JSON.stringify({ name, args }) + "\n"); });

function app({ allowed }) {
  const rig = window.rig = { replies: [], calls: [], requests: [], allow: true, folders: allowed ? ["Desktop", "Documents", "Downloads"] : [] };
  const list = () => rig.folders.map(name => ({ name, path: name }));
  const commands = {
    qwen_status: () => ({ model: "Qwen3.5-4B", platform: "windows", state: "ready", local_only: true, description: "", context_tokens: 16384 }),
    shared_folders: list, pc_folders: list, writable_folders: () => [],
    pc_allow: async () => { while (rig.asking) await new Promise(done => setTimeout(done, 50)); if (rig.allow) rig.folders = ["Desktop", "Documents", "Downloads"]; return list(); },
    qwen_chat_stream: ({ request }) => { rig.requests.push(request); return rig.replies.shift(); },
  };
  window.__TAURI__ = { core: { Channel: class {}, invoke: async (name, args) => {
    rig.calls.push(name);
    if (commands[name]) return commands[name](args);
    if (!/^(tool_find_files|pc_)/.test(name)) throw new Error(`${name} is not scripted`);
    const answer = await window.realFiles(name, args);
    if (answer.error) throw answer.error;
    return answer.ok;
  } } };
}

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
try {
  async function start(label, options, allowed) {
    const context = await browser.newContext({ deviceScaleFactor: 2, ...options });
    await context.route("**/*", async route => {
      const path = decodeURIComponent(new URL(route.request().url()).pathname);
      try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] ?? "application/octet-stream", headers: { "content-security-policy": csp } }); }
      catch { await route.fulfill({ status: 404, body: "" }); }
    });
    const page = await context.newPage(), errors = [];
    page.setDefaultTimeout(15000);
    page.on("pageerror", error => errors.push(String(error)));
    await page.exposeFunction("realFiles", native);
    await page.addInitScript(app, { allowed });
    await page.goto("http://localhost/");
    await page.waitForFunction(() => document.querySelector("#sidebar-model")?.textContent.includes("Ready"));
    const say = async text => { await page.fill("#prompt", text); await page.press("#prompt", "Enter"); };
    const settled = () => page.waitForFunction(() => !document.querySelector(".message-pending") && document.querySelector("#cancel-chat").hidden);
    const last = () => page.locator("#messages .message-content").last().textContent();
    // The question is on the guard's card, over the Ask bar.
    const card = page.locator("#oly-aegis .oly-actions");
    const preview = async () => page.locator("#oly-aegis-preview").textContent();
    const shot = async name => { await page.waitForTimeout(700); await page.screenshot({ path: join(out, `${label}-${name}.png`) }); };
    return { page, errors, say, settled, last, card, preview, shot, context };
  }

  const desk = await start("desktop", { viewport: { width: 1440, height: 900 } }, false);
  const { page, say, settled, last, card, preview, shot } = desk;

  // Turning the folder question down means nothing is looked at.
  await page.evaluate(() => { rig.allow = false; rig.asking = true; });
  await say("tidy my downloads");
  // Windows can put its question behind her window, so she says that it is there.
  await page.waitForFunction(() => /Windows is showing a question/.test(document.querySelector("#chat-progress-label")?.textContent)); await page.waitForTimeout(700);
  assert.match(await page.locator("#chat-progress-label").textContent(), /Answer it there/);
  await page.evaluate(() => { rig.asking = false; });
  await page.waitForFunction(() => /need your OK/.test(document.querySelector("#messages")?.textContent)); await settled();
  assert.equal(await page.evaluate(() => rig.calls.filter(c => c === "pc_plan_tidy").length), 0);

  // The full plan first. Saying no moves nothing.
  await page.evaluate(() => { rig.allow = true; });
  // One press asks the same again.
  const press = name => page.locator("#messages .message").last().getByRole("button", { name }).click();
  await press("Try again"); await card.waitFor();
  const plan = await preview();
  for (const name of loose) assert.ok(plan.includes(name), `${name} is on the card`);
  assert.ok(!plan.includes("mystery.qqq"));
  assert.ok(loose.every(at), "nothing moved while the card waits");
  await shot("tidy-card");
  await card.getByText("Don't allow").click(); await settled();
  assert.match(await last(), /I moved nothing/);
  assert.ok(loose.every(at));

  await say("tidy my downloads"); await card.waitFor();
  await card.getByText("Allow once").click(); await settled();
  assert.match(await last(), /I moved 10 files in Downloads/);
  assert.ok(at("Pictures/IMG_2041.jpg") && at("Documents/Lease scan.pdf") && at("Installers/setup.exe") && at("mystery.qqq") && !loose.some(at));
  await shot("tidy-done");
  await press("Undo that tidy"); await card.waitFor();
  await card.getByText("Allow once").click(); await settled();
  assert.equal(await page.getByRole("button", { name: "Undo that tidy" }).count(), 0, "it is undone, so the button is gone");
  assert.match(await last(), /10 files are back where they were/);
  assert.ok(loose.every(at) && !at("Pictures"));

  await say("put all the screenshots in my downloads into a Screenshots folder"); await card.waitFor();
  await card.getByText("Allow once").click(); await settled();
  assert.ok(at("Screenshots/Screenshot 1.png") && at("IMG_2041.jpg"));

  // Finding needs no card: it only looks.
  await say("where did I put the lease document from March"); await page.locator(".found-files").waitFor(); await settled();
  assert.deepEqual(await page.locator(".found-files strong").allTextContents(), ["Lease agreement.pdf"]);
  await say("find the letter I wrote about the boiler to my landlord"); await page.waitForFunction(() => document.querySelectorAll(".found-files").length === 2); await settled();
  assert.match(await page.locator(".found-files").last().textContent(), /Boiler letter\.txt.*words found inside/);
  await shot("found");
  await say("open it"); await card.waitFor();
  assert.match(await preview(), /Boiler letter\.txtIn Documents\/Home/);
  await shot("open-card");
  await card.getByText("Allow once").click(); await settled();
  assert.equal(await last(), "Opened Boiler letter.txt.");
  await page.locator(".found-files").first().getByText("Open", { exact: true }).click();
  await page.waitForFunction(() => /Opened Lease agreement\.pdf/.test(document.querySelector("#composer-hint").textContent));
  // FIND-WORDS-1: "where is it", its folder, and a listing of what came in.
  await say("find the letter about the boiler"); await page.waitForFunction(() => document.querySelectorAll(".found-files").length === 3); await settled();
  await say("where is it"); await settled(); assert.match(await last(), /“Boiler letter\.txt” is in Documents\/Home/);
  await say("open its folder"); await card.waitFor(); assert.match(await preview(), /^HomeIn Documents$/);
  await card.getByText("Allow once").click(); await settled(); assert.equal(await last(), "Opened Home.");
  await say("show my downloads"); await page.waitForFunction(() => document.querySelectorAll(".found-files").length === 4); await settled();
  assert.match(await last(), /I found 11 files, the newest first/); assert.equal(await page.locator(".found-files").last().locator("li").count(), 8);
  await shot("downloads");
  await say("show me the rest"); await page.waitForFunction(() => [...document.querySelectorAll(".found-files")].at(-1).children.length === 11);
  await page.locator(".found-files").last().getByText("Folder", { exact: true }).first().click();
  await page.waitForFunction(() => /Opened Downloads/.test(document.querySelector("#composer-hint").textContent));
  await say("what's taking up space on my computer"); await page.waitForFunction(() => document.querySelectorAll(".found-files").length === 5); await settled();
  assert.match(await last(), /the largest first\. The top 8 take up/);
  await say("open calculator"); await card.waitFor(); await card.getByText("Allow once").click(); await settled();
  assert.equal(await last(), "Opened Calculator.");
  // Several fit: she asks instead of guessing, and opens nothing.
  await say("open the lease"); await page.waitForFunction(() => document.querySelectorAll(".found-files").length === 6); await settled();
  assert.equal(await page.locator(".found-files").last().locator("li").count(), 2);
  await say("open setup.exe"); await page.waitForFunction(() => /can run code/.test(document.querySelector("#messages").textContent)); await settled();
  assert.equal(await card.isVisible(), false);

  // Words that only sound like a request still reach her.
  await page.evaluate(() => rig.replies.push({ content: "Fresh air helps." }));
  await say("open the window"); await page.waitForFunction(() => /Fresh air/.test(document.querySelector("#messages").textContent)); await settled();
  // And her model can ask for the same tools, behind the same card.
  await page.evaluate(() => rig.replies.push({ content: "", tool_call: { id: "m1", name: "tidy_folder", arguments: JSON.stringify({ folder: "Downloads", how: "type" }) } }, { content: "Your downloads are sorted." }));
  await say("my downloads are a mess, could you do something about it?"); await card.waitFor();
  assert.ok(at("budget.xlsx"));
  await card.getByText("Allow once").click();
  await page.waitForFunction(() => /are sorted/.test(document.querySelector("#messages").textContent)); await settled();
  assert.ok(at("Spreadsheets/budget.xlsx"));
  const sent = await page.evaluate(() => rig.requests.at(-1));
  assert.ok(sent.open_tools && /I moved 9 files/.test(sent.messages.at(-1).content));

  await openAbility(page, "nav-pc"); await shot("panel");
  await page.fill("#pc-open-text", "Spotify"); await page.click("#pc-open button"); await card.waitFor();
  await page.click("#cancel-chat"); await settled();
  assert.equal(await page.evaluate(() => rig.calls.filter(c => c === "pc_open").length), 5, "Stop opens nothing");
  assert.deepEqual(desk.errors, []);
  await desk.context.close();

  // A small window: the card and its buttons still fit.
  const small = await start("narrow", { viewport: { width: 390, height: 844 } }, true);
  await small.say("undo that tidy"); await small.card.waitFor();
  const box = await small.card.getByText("Allow once").boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 390 && box.y + box.height <= 844, JSON.stringify(box));
  await small.shot("undo-card");
  assert.deepEqual(small.errors, []);
  console.log("PC work browser proof passed. Captures in", out);
} finally {
  await browser.close(); rust.stdin.end(); rust.kill();
  rmSync(pc, { recursive: true, force: true });
}
