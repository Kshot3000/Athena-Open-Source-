// PROFILE-1 browser proof: in the real page, over a stand-in for the native
// book of people, a child's profile hides what it should, notes stay apart,
// and a locked window loads nothing before the PIN.
// Usage: NODE_PATH=$(npm root -g) node tests/profiles-browser.mjs [folder for pictures]
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url)), out = process.argv[2];
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" }), errors = [];
page.on("pageerror", error => errors.push(String(error)));
await page.route("**/*", async route => {
  const path = decodeURIComponent(new URL(route.request().url()).pathname);
  try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] }); } catch { await route.fulfill({ status: 404, body: "" }); }
});
await page.addInitScript(() => {
  const MIA = "0123456789ab", read = () => JSON.parse(sessionStorage.getItem("book") ?? '{"active":"owner","locked":false,"pin":"","people":[{"id":"owner","name":"Me","kind":"adult"}]}');
  const view = b => ({ active: b.active, locked: b.locked, people: b.people.map(p => ({ ...p, has_pin: p.id === "owner" && !!b.pin, asks: p.id === "owner" && b.pin && (b.locked || b.active !== "owner") ? "Me" : null })) });
  window.asked = [];
  window.__TAURI__ = { event: { listen: async () => () => {} }, core: { Channel: class {}, invoke: async (name, args) => {
    const b = read(), keep = () => { sessionStorage.setItem("book", JSON.stringify(b)); return view(b); };
    window.asked.push(name);
    if (name === "profile_list") return view(b);
    if (name === "profile_pin") { b.pin = args.pin; return keep(); }
    if (name === "profile_add") { if (args.kind === "child" && !b.pin) throw "Set your own PIN first."; b.people.push({ id: MIA, name: args.name, kind: args.kind }); return keep(); }
    if (name === "profile_remove") { b.people = b.people.filter(p => p.id !== args.id); return keep(); }
    if (name === "profile_switch") { if (args.id === "owner" && b.pin && args.pin !== b.pin) throw "That is not the PIN of Me."; b.active = args.id; b.locked = false; return keep(); }
    throw "not in this test";
  } } };
});
const part = name => `#profiles [data-profiles=${name}]`, picture = async name => { if (out) await page.screenshot({ path: join(out, `${name}.png`) }); };
const shown = id => page.evaluate(id => !document.getElementById(id).hidden, id), say = async text => { await page.fill("#prompt", text); await page.keyboard.press("Enter"); await page.waitForTimeout(150); };
const last = () => page.evaluate(() => document.querySelector("#conversation, #messages, main").textContent);

await page.goto("http://localhost/"); await page.waitForTimeout(500);
await page.evaluate(() => localStorage.setItem("athena.memory.v1", '{"v":1,"notes":[{"id":"a","text":"Kim plans a surprise","ts":1797000000000}]}'));
await say("add a profile for my daughter");
await page.waitForSelector("#profiles[open]");
await page.fill(part("name"), "Mia"); await page.check(part("child")); assert.ok(await page.isVisible(part("needpin")));
await page.fill(part("firstpin"), "2468"); await page.fill(part("firstagain"), "2468"); await page.click("#profiles [data-profiles=add] [type=submit]"); await page.waitForSelector("#profiles .who-person:nth-child(3)");
await page.waitForFunction(() => /Mia has a profile now\. Your PIN is set/.test(document.querySelector("#profiles [data-profiles=status]").textContent));
await picture("profiles");
await Promise.all([page.waitForEvent("load"), page.click("#profiles .who-person:nth-child(2) button")]); await page.waitForTimeout(600);

// Mia's Athena.
for (const id of ["nav-now", "nav-world", "nav-sites", "nav-files", "nav-privacy", "nav-backup", "nav-model", "attach-document", "attach-photo"]) assert.equal(await shown(id), false, id);
for (const id of ["nav-chess", "nav-sky", "nav-lessons", "nav-lists", "nav-profiles"]) assert.equal(await shown(id), true, id);
assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll(".oly-tab[data-group]")].filter(tab => !tab.checkVisibility()).map(tab => tab.dataset.group)), ["files"], "no empty pages");
assert.ok(!(await page.evaluate(() => document.body.textContent)).includes("surprise"), "nobody else's notes are in the page");
for (const text of ["what's going on in the world?", "look at my screen", "take meeting notes", "make a backup", "open wikipedia", "look up volcanoes on wikipedia", "open the map", "use Glimmer", "download a bigger brain", "draw a picture of a dragon"]) { await say(text); assert.equal(await page.evaluate(() => document.querySelector("dialog[open]")?.id ?? null), null, text); }
assert.match(await page.evaluate(() => localStorage.getItem("profile.0123456789ab.athena.conversations.v1") ?? document.body.textContent), /grown-ups/);
await page.evaluate(() => document.getElementById("privacy").showModal()); assert.equal(await page.evaluate(() => document.getElementById("privacy").open), false);
const quiet = await page.evaluate(() => window.asked.filter(n => /memory_share|app_update|pack_|site_|world|now_|online/.test(n))); console.log("a child's window still asked for:", quiet.join(", ") || "nothing closed");
await picture("child");
await page.evaluate(() => document.getElementById("nav-chess").click()); assert.equal(await page.evaluate(() => document.getElementById("chess").open), true);
await page.evaluate(() => { document.getElementById("chess").close(); document.getElementById("nav-profiles").click(); });
assert.equal(await page.isVisible(part("manage")), false); for (const name of ["pinrow", "leaverow", "mypin"]) assert.equal(await page.isVisible(part(name)), false, name);
await page.click("#profiles .who-person:nth-child(1) button"); await page.fill("#profiles .who-pin input", "1111"); await page.keyboard.press("Enter");
await page.waitForFunction(() => /not the PIN/.test(document.querySelector("#profiles .who-trouble").textContent));
await page.fill("#profiles .who-pin input", "2468"); await Promise.all([page.waitForEvent("load"), page.keyboard.press("Enter")]); await page.waitForTimeout(500);
assert.equal(await shown("nav-world"), true); assert.ok((await page.evaluate(() => localStorage.getItem("athena.memory.v1"))).includes("surprise"));

// Closed and opened again: the door comes before anything is read.
await page.evaluate(() => { const b = JSON.parse(sessionStorage.getItem("book")); b.locked = true; sessionStorage.setItem("book", JSON.stringify(b)); });
await page.reload(); await page.waitForSelector(".who-door[open]");
await page.keyboard.press("Escape"); await page.keyboard.press("Escape");
// Chrome shuts it on the second Escape; it stands there again at once, and nothing else was drawn meanwhile.
await page.waitForSelector(".who-door[open]", { timeout: 2000 }); assert.equal(await page.locator("dialog[open]").count(), 1);
assert.ok(!(await page.evaluate(() => document.body.textContent)).includes("surprise"));
await page.click(".who-door .who-person:nth-child(1) button"); await picture("door");
await page.fill(".who-door input", "2468"); await page.keyboard.press("Enter"); await page.waitForSelector(".who-door", { state: "detached" }); await page.waitForTimeout(500);
await page.evaluate(() => document.getElementById("nav-profiles").click());
await page.click(part("leaverow")); await page.click("#profiles .who-remove");
await page.waitForFunction(() => /are gone/.test(document.querySelector("#profiles [data-profiles=status]").textContent));
assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("profile."))), []);
assert.deepEqual(errors, []);
await browser.close();
console.log("Each person kept their own, and the child's profile held.");
