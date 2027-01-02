// OLD-DATA-1: somebody updates from an early version. What her tools stored then (collected from 47 tools of 0.1.0 and
// 66 of 0.1.8, in tests/fixtures/old-data) is opened in today's app, every page once, and nothing of it may be missing.
// Usage: NODE_PATH=$(npm root -g) node tests/old-data-browser.mjs <folder for pictures>
// DAMAGED=types (numbers where words belong, words where numbers belong), holes (nothing, and strangers, in every list) or
// cut (every value ends in the middle): every page has to open without a fault; what is readable is not compared then.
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
const damage = process.env.DAMAGED, spoil = value => Array.isArray(value) ? (damage === "holes" ? [null, {}, ...value.map(spoil), "x", 7] : value.map(spoil)) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, each]) => [key, key === "v" || damage === "types" && key === "id" ? each : spoil(each)]))
  : damage === "holes" ? value : typeof value === "boolean" ? "yes" : typeof value === "number" ? `${value}x` : typeof value === "string" ? 12345 : value;
const spoiled = text => { if (damage === "cut") return text.slice(0, text.length / 2); const value = parse(text); return value && typeof value === "object" ? JSON.stringify(spoil(value)) : text; };
const app = await launch(process.argv[2] ?? "/tmp/old-data", { answer: () => "Sure." });
await Promise.all(readdirSync(folder).map(async (file, at) => {
  const version = file.replace(".json", ""), kept = JSON.parse(readFileSync(new URL(file, folder), "utf8")), storage = damage ? Object.fromEntries(Object.entries(kept).map(([key, text]) => [key, spoiled(text)])) : kept;
  const { page, errors, shot, context } = await app.open({ ...(at ? PHONE : DESKTOP), reducedMotion: "reduce" }, { storage });
  await page.waitForTimeout(1500); await shot(`${version}-start`); const told = (await page.evaluate(() => document.querySelector("#messages").textContent)).toLowerCase();
  for (const id of ids) { await page.evaluate(id => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); document.getElementById(id)?.click(); }, id); await page.waitForTimeout(180); if (/lists|calendar|memory|flash|sheet/.test(id)) { await page.waitForTimeout(500); await shot(`${version}-${id}`); } }
  const now = await page.evaluate(() => Object.fromEntries(Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).map(key => [key, localStorage.getItem(key)])));
  const here = new Set(Object.values(now).flatMap(value => leaves(parse(value), "").map(([, text]) => text))), said = told + (now["athena.conversations.v1"]?.toLowerCase() ?? ""), lost = [];
  if (!damage) for (const [key, value] of Object.entries(storage)) {
    const old = parse(value); if (key === "athena.reminders.v1") {
      // A reminder that came due while she was closed is told in the chat and then over.
      for (const { text } of old.reminders) if (!here.has(text) && !said.includes(text.toLowerCase()) && !said.includes(JSON.stringify(text).slice(1, -1).toLowerCase())) lost.push(`${key}: ${text}`); continue;
    }
    for (const [path, text] of leaves(old, key)) if (!here.has(text) && !PASSES.some(pass => pass.test(path))) lost.push(`${path}: ${text.slice(0, 60)}`);
  }
  assert.deepEqual(lost, [], `${version}: nothing may be missing`); assert.deepEqual(errors, [], version); await context.close();
}));
await app.close(); console.log(`Old data, ${ids.length} pages: passes`);
