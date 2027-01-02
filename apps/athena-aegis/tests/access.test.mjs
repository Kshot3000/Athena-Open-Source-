import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { ACCESS_KEY, TEXT_SIZES, admitAccess, loadAccess, nextSize, parseAccessRequest, saveAccess, sizeKey, wordsScale } from "../ui/access.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("settings are read strictly and kept", () => {
  assert.deepEqual(admitAccess({ text: 500, captions: "yes", contrast: 1 }), { text: 100, captions: false, contrast: false });
  const kept = new Map(), storage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
  assert.equal(saveAccess({ text: 150, captions: true, contrast: false }, storage), true);
  assert.deepEqual(loadAccess(storage), { text: 150, captions: true, contrast: false });
  kept.set(ACCESS_KEY, "{broken"); assert.equal(loadAccess(storage).text, 100);
  assert.equal(loadAccess(null).text, 100); assert.equal(saveAccess({}, null), false);
});

test("text size steps stop at both ends", () => {
  assert.deepEqual([nextSize(100, -1), nextSize(100, 1), nextSize(200, 1)], [100, 115, 200]);
  assert.equal(TEXT_SIZES.at(-1), 200);
  const key = (key, more = {}) => sizeKey({ key, ctrlKey: true, ...more });
  assert.deepEqual([key("+"), key("="), key("-"), key("0"), key("a"), key("+", { ctrlKey: false }), key("+", { altKey: true })], [1, 1, -1, 0, null, null, null]);
});

test("plain requests work and ordinary talk does not trip them", () => {
  for (const [text, want] of [["Make the text bigger", { action: "text", step: 1 }], ["Athena, can you make the font a little smaller?", { action: "text", step: -1 }], ["bigger text please", { action: "text", step: 1 }], ["reset the text size", { action: "text", step: 0 }],
    ["turn on captions", { action: "captions", on: true }], ["turn the subtitles off", { action: "captions", on: false }], ["switch on high contrast", { action: "contrast", on: true }], ["show me the keyboard shortcuts", { action: "open", page: "keys" }], ["open accessibility", { action: "open" }]])
    assert.deepEqual(parseAccessRequest(text), want, text);
  for (const text of ["make the text bigger in my document", "what are captions", "write captions for my photo", "make the logo bigger", "", "turn on the light"]) assert.equal(parseAccessRequest(text), null, text);
});

test("the window offers every size, and names every key it draws", () => {
  const html = read("../ui/index.html"), page = html.slice(html.indexOf('<dialog id="access"'), html.indexOf('<div id="tour"'));
  assert.deepEqual([...page.matchAll(/name="access-text" value="(\d+)"/g)].map(m => Number(m[1])), [...TEXT_SIZES]);
  // A sign such as an arrow or a comma is drawn for the eye and said in words.
  const keys = [...page.matchAll(/<kbd>(.*?)<\/kbd>/g)].map(m => m[1]);
  assert.ok(keys.length > 20);
  for (const key of keys) assert.match(key, /^(?:\w+|<span aria-hidden="true">[^<]+<\/span><span class="sr-only">[\w ]+<\/span>)$/, key);
});

test("no screen has text under 12 pixels", () => {
  for (const file of readdirSync(new URL("../ui/", import.meta.url)).filter(f => f.endsWith(".css") && f !== "obelisk-launcher.css"))
    for (const [rule, size] of read(`../ui/${file}`).matchAll(/font(?:-size)?:[^;}]*?\b(\d+(?:\.\d+)?)px/g)) assert.ok(Number(size) >= 12, `${file}: ${rule}`);
});

test("captions follow the words being spoken, and the page is wired in", () => {
  const app = read("../ui/app.js"), html = read("../ui/index.html"), view = read("../ui/access.mjs");
  assert.match(app, /access\.caption\(chunk\.text\);\s+const owner=state\.speechPlan;/);
  assert.match(app, /access\.captionDone\(\)/);
  for (const [, name] of view.matchAll(/\bui\.([a-zA-Z]+)/g)) assert.ok(html.includes(`data-access="${name}"`), name);
  // A screen reader already reads the answer; captions would say it twice.
  assert.match(html, /id="access-caption"[^>]*aria-hidden="true"/);
  assert.match(read("../src-tauri/src/lib.rs"), /set_text_size,/);
});

test("LARGE-TEXT-1: how much larger a phone makes the words is read off a line of 100 pixels", () => {
  assert.equal(wordsScale(100), 1); assert.equal(wordsScale(130.4), 1.3); assert.equal(wordsScale(200), 2); assert.equal(wordsScale(900), 3);
});
