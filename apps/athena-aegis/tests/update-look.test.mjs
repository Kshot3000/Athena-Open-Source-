import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LANGUAGES } from "../ui/language.mjs";
// UPDATES-LOOK-1: a real count of a download, when she last looked, and words
// in every language.
const read = path => readFileSync(new URL(`../ui/${path}`, import.meta.url), "utf8");
const nodes = new Map(), $ = id => { if (!nodes.has(id)) nodes.set(id, { attributes: {}, listeners: {}, setAttribute(k, v) { this.attributes[k] = v; }, addEventListener(k, fn) { this.listeners[k] = fn; }, showModal() { this.open = true; }, close() { this.open = false; } }); return nodes.get(id); };
const settle = async () => { for (let i = 0; i < 8; i++) await new Promise(resolve => setImmediate(resolve)); };

test("a quiet download is counted as it comes, and a phone never starts one", async () => {
  const keep = Object.fromEntries(["localStorage", "document", "setInterval", "__TAURI__"].map(k => [k, globalThis[k]])), storage = new Map(), calls = [];
  let platform = "android", timer, coming, finish;
  try {
    globalThis.document = { getElementById: $ };
    globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) };
    globalThis.setInterval = fn => { timer = fn; return 0; };
    globalThis.__TAURI__ = { core: { Channel: class {}, invoke: async (command, args) => {
      calls.push(command);
      if (command === "app_update_capability") return { current_version: "0.1.5", platform, enabled: true, automatic_install: platform === "windows", message: "Ready" };
      if (command === "check_app_update") return { current_version: "0.1.5", available: true, version: "0.1.6", message: "Found", notes: "Faster 10.5 GB downloads. New pages." };
      if (command === "download_app_update") { coming = args.onEvent.onmessage; return new Promise(resolve => { finish = () => resolve("0.1.6"); }); }
    } } };
    const { lookedWords } = await import("../ui/update-center.js"); await settle();
    assert.deepEqual(calls, ["app_update_capability", "check_app_update"], "a phone is only told");
    platform = "windows"; timer(); await settle();
    $("nav-updates").listeners.click(); await settle();
    const state = () => $("update-dialog").attributes["data-state"];
    assert.equal(state(), "coming"); assert.equal($("update-progress").hidden, true, "nothing counted yet, no bar");
    coming({ event: "started", total_bytes: 200 }); coming({ event: "progress", bytes: 50 });
    assert.deepEqual([$("update-progress").hidden, $("update-progress").value, $("update-portion").textContent], [false, 25, "25%"]);
    finish(); await settle();
    assert.equal(state(), "ready"); assert.equal($("update-progress").hidden, true);
    assert.equal($("update-notes").textContent, "Faster 10.5 GB downloads.\n\nNew pages."); assert.equal($("update-news").hidden, false);
    // When she last looked.
    const now = new Date(2026, 11, 26, 15, 30).getTime(), at = (...when) => lookedWords(new Date(2026, 11, ...when).getTime(), now, "en-US").replace(/\s/g, " ");
    assert.equal(at(26, 9, 5), "Last looked today at 9:05 AM."); assert.equal(at(25, 23, 59), "Last looked yesterday at 11:59 PM."); assert.equal(at(20, 8), "Last looked on December 20.");
    assert.equal(lookedWords(null, now), ""); assert.equal(lookedWords(now + 1, now), "", "a clock that was set back says nothing");
  } finally { for (const [k, v] of Object.entries(keep)) if (v === undefined) delete globalThis[k]; else globalThis[k] = v; }
});

test("every line of the window has its words in every language", async () => {
  const code = read("update-center.js"), page = read("index.html"), at = page.indexOf('<dialog id="update-dialog"'), window = page.slice(at, page.indexOf("</dialog>", at));
  const texts = new Set(["Last looked today at {}.", "Last looked yesterday at {}.", "Last looked on {}.", "Version {} is downloading. You can go on using Athena."]);
  for (const [, words] of window.matchAll(/>([A-Z][^<>]+)</g)) if (!/Checking installed/.test(words)) texts.add(words.trim());
  for (const [, words] of code.slice(code.indexOf("const VERDICTS"), code.indexOf("function stateNow")).matchAll(/"([^"]+)"/g)) texts.add(words);
  // The question before a restart is the system's own box, which no pack reaches.
  for (const [, words] of code.replace(/globalThis\.confirm\([\s\S]*?\);/, "").matchAll(/"([A-Z][^"]+[.?…])"/g)) if (!words.includes("\\")) texts.add(words);
  assert.ok(texts.size > 30, String(texts.size));
  for (const { code } of LANGUAGES) if (code !== "en") { const pack = (await import(`../ui/lang/${code}.mjs`)).default; assert.deepEqual([...texts].filter(words => !pack[words]), [], code); }
});
