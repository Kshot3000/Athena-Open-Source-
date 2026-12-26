// BACKUP-1 browser proof: in the real page, over a stand-in for the native
// lock, a backup goes out and comes back, and closing the window cannot
// write the old data over it.
// Usage: NODE_PATH=$(npm root -g) node tests/locked-backup-browser.mjs
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2" };
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
await page.route("**/*", async route => {
  const path = decodeURIComponent(new URL(route.request().url()).pathname);
  try { await route.fulfill({ body: await readFile(join(ui, path === "/" ? "index.html" : path)), contentType: TYPES[extname(path) || ".html"] }); } catch { await route.fulfill({ status: 404, body: "" }); }
});
await page.addInitScript(() => {
  window.__TAURI__ = { core: { Channel: class {}, invoke: async (name, args) => {
    if (name === "backup_save") { sessionStorage.setItem("made", JSON.stringify(args)); return args.name; }
    if (name === "backup_open") {
      const made = JSON.parse(sessionStorage.getItem("made"));
      if (args.password !== made.password) throw "That password does not open this backup, or the file is damaged.";
      return { made_at: 1_797_900_000_000, app_version: "0.1.0", items: made.items };
    }
    throw "not in this test";
  } } };
});
const part = name => `#backup [data-backup=${name}]`, said = () => page.textContent(part("status")), notes = () => page.evaluate(() => localStorage.getItem("athena.memory.v1"));
await page.goto("http://localhost/");
const original = JSON.stringify({ v: 1, notes: [{ id: "n1", text: "My sister is called Ada", ts: 1_797_000_000_000 }] });
await page.evaluate(text => { localStorage.setItem("athena.memory.v1", text); localStorage.setItem("athena.tool.permissions.v1", "{}"); }, original);

await page.fill("#prompt", "make a backup"); await page.keyboard.press("Enter");
await page.waitForSelector("#backup[open]");
const verdict = () => page.textContent(part("verdict")), again = async () => { await page.click(part("done")); await page.evaluate(() => document.getElementById("nav-backup").click()); };
assert.equal(await verdict(), "You have no backup yet");
await page.fill(part("password"), "owl and olive"); await page.fill(part("again"), "owl and oliver");
await page.click(part("save")); assert.match(await said(), /not the same/);
assert.match(await page.textContent(part("inside")), /Things you asked her to remember1/, "it says what goes in");
await page.fill(part("again"), "owl and olive"); await page.click(part("save"));
await page.waitForFunction(() => /^Saved Athena/.test(document.querySelector("#backup [data-backup=status]").textContent));
assert.equal(await verdict(), "Your backup is saved"); assert.equal(await page.isVisible(part("save")), false, "nothing more to fill in");
assert.equal(await page.evaluate(() => document.activeElement.dataset.backup), "done");
assert.equal(await page.inputValue(part("password")), "", "the password does not stay on the screen");
const items = await page.evaluate(() => JSON.parse(sessionStorage.getItem("made")).items);
assert.equal(items["athena.memory.v1"], original); assert.ok(!("athena.tool.permissions.v1" in items));

// On a phone the answer to a press is in sight, though the button is far down the page.
const inSight = () => page.evaluate(() => { const box = document.querySelector("#backup [data-backup=status]").getBoundingClientRect(), around = document.getElementById("backup").getBoundingClientRect(); return box.height > 0 && box.top >= around.top && box.bottom <= around.bottom + 1; });
await page.setViewportSize({ width: 390, height: 700 });
await again(); assert.equal(await verdict(), "Backed up today");
await page.fill(part("password"), "short"); await page.click(part("save"));
assert.match(await said(), /at least 8/); assert.ok(await inSight(), "a problem is in sight");
await page.fill(part("password"), "owl and olive"); assert.equal(await said(), "", "and gone once it is being put right");
await page.fill(part("again"), "owl and olive"); assert.match(await page.textContent(part("hint")), /match/);
await page.click(part("save")); await page.waitForFunction(() => /^Saved Athena/.test(document.querySelector("#backup [data-backup=status]").textContent));
await page.waitForTimeout(100); assert.ok(await inSight(), "so is the good news");
await page.setViewportSize({ width: 1280, height: 800 }); await again();
await page.click("#backup .backup-which label:last-child"); assert.equal(await page.isVisible(part("save")), false, "one job at a time");

// Something else is there when it comes back.
await page.evaluate(() => localStorage.setItem("athena.memory.v1", '{"v":1,"notes":[]}'));
await page.setInputFiles(part("file"), { name: "Athena.athena-backup", mimeType: "application/octet-stream", buffer: Buffer.from("locked") });
assert.equal(await page.textContent(part("name")), "Athena.athena-backup"); await page.fill(part("key"), "wrong one"); await page.click(part("open"));
await page.waitForFunction(() => /does not open/.test(document.querySelector("#backup [data-backup=status]").textContent));
await page.fill(part("key"), "owl and olive"); await page.click(part("open"));
await page.waitForSelector(part("found")); assert.equal(await page.isVisible(part("key")), false, "the forms make room for what is inside");
assert.match(await page.textContent(part("list")), /Things you asked her to remember1/);
await page.click(part("restore")); assert.notEqual(await notes(), original, "one press only asks");
await page.evaluate(() => addEventListener("pagehide", () => localStorage.setItem("athena.memory.v1", "saved while closing")));
await Promise.all([page.waitForEvent("load"), page.click(part("restore"))]);
await page.waitForFunction(() => /Your backup is back/.test(document.body.textContent));
assert.equal(await notes(), original);
await page.click(part("done")); assert.equal(await page.isVisible("#backup"), false);
await page.evaluate(() => localStorage.setItem("probe", "1")); assert.equal(await page.evaluate(() => localStorage.getItem("probe")), "1", "saving works again");
await browser.close();
console.log("A backup went out and came back.");
