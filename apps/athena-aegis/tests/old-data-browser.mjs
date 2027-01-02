// OLD-DATA-1: somebody updates from an early version. What her tools stored then (collected from 47 tools of 0.1.0 and
// 66 of 0.1.8, in tests/fixtures/old-data) is opened in today's app, every page once, and nothing of it may be missing.
// Usage: NODE_PATH=$(npm root -g) node tests/old-data-browser.mjs <folder for pictures>
// A new version: run its proofs, keep localStorage of each, and take the longest value of every key.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { launch, DESKTOP, PHONE } from "./view-harness.mjs";

const folder = new URL("./fixtures/old-data/", import.meta.url), html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
const ids = [...new Set([...html.matchAll(/id="(nav-[\w-]+)"/g)].map(m => m[1]))];
// What is over by itself: a timer rings, a job that was cut off waits, a routine has a new last day, and pictures are kept elsewhere.
const PASSES = [/^athena\.cook\.v1\.work\.timers/, /^athena\.jobs\.v1.*\.(?:state|note|finished|again)$/, /^athena\.routines\.v1.*\.last$/, /^athena\.conversations\.v1\.savedAt$/, /\.photo$/];
const parse = text => { try { return JSON.parse(text); } catch { return text; } };
const leaves = (value, path, out = []) => {
  if (typeof value === "string") { if (value.length > 1) out.push([path, value]); }
  else if (value && typeof value === "object") for (const [key, each] of Object.entries(value)) { if (!Array.isArray(value) && !/^\w{1,12}$/.test(key)) out.push([`${path} (name)`, key]); leaves(each, Array.isArray(value) ? path : `${path}.${key}`, out); }
  return out;
};
const app = await launch(process.argv[2] ?? "/tmp/old-data", { answer: () => "Sure." });
await Promise.all(readdirSync(folder).map(async (file, at) => {
  const version = file.replace(".json", ""), storage = JSON.parse(readFileSync(new URL(file, folder), "utf8"));
  const { page, errors, shot, context } = await app.open({ ...(at ? PHONE : DESKTOP), reducedMotion: "reduce" }, { storage });
  await page.waitForTimeout(1500); await shot(`${version}-start`);
  // Chats are only stored where their owner keeps them, so what she tells at the start is read from the page.
  const told = (await page.evaluate(() => [...document.querySelectorAll(".message")].map(each => each.textContent).join("\n"))).toLowerCase();
  for (const id of ids) { await page.evaluate(id => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); document.getElementById(id)?.click(); }, id); await page.waitForTimeout(180); if (/lists|calendar|memory|flash|sheet/.test(id)) { await page.waitForTimeout(500); await shot(`${version}-${id}`); } }
  const now = await page.evaluate(() => Object.fromEntries(Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).map(key => [key, localStorage.getItem(key)])));
  const here = new Set(Object.values(now).flatMap(value => leaves(parse(value), "").map(([, text]) => text))), said = now["athena.conversations.v1"]?.toLowerCase() ?? "", lost = [];
  for (const [key, value] of Object.entries(storage)) {
    const old = parse(value); if (key === "athena.reminders.v1") {
      // A reminder that came due while she was closed is told in the chat and then over.
      for (const { text } of old.reminders) if (!here.has(text) && !said.includes(JSON.stringify(text).slice(1, -1).toLowerCase()) && !told.includes(text.toLowerCase())) lost.push(`${key}: ${text}`); continue;
    }
    for (const [path, text] of leaves(old, key)) if (!here.has(text) && !PASSES.some(pass => pass.test(path))) lost.push(`${path}: ${text.slice(0, 60)}`);
  }
  assert.deepEqual(lost, [], `${version}: nothing may be missing`); assert.deepEqual(errors, [], version); await context.close();
}));
await app.close(); console.log(`Old data, ${ids.length} pages: passes`);
