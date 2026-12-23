// ANSWER-READY-1 and KEYS-SHOWN-1 (owner, 2026-12-23: "improving User
// experience and interface"): her taskbar button glows when an answer is
// ready while the owner is in another window, and the menu names the keys for
// New chat and Find.
// Run: node --test tests/answer-ready.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { readChanges } from "../ui/answer-ready.mjs";

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
// A message as the list holds it: her answer, the owner's words, or what she is writing just now.
const node = kind => ({ nodeType: 1, matches: what => ({ answer: what.startsWith(".message:not("), own: false, writing: what === ".message-pending" })[kind] });
const [answer, own, writing, words] = [node("answer"), node("own"), node("writing"), { nodeType: 3 }];
const step = (added = [], removed = []) => ({ added, removed });

test("an answer that takes the place of what she was writing is ready", () => {
  // The question goes up, she begins to write.
  let now = readChanges([step([own]), step([writing])], false);
  assert.deepEqual(now, { ready: false, writing: true });
  // While she writes the list is drawn again and again: still writing, nothing ready.
  now = readChanges([step([], [writing]), step([writing])], now.writing);
  assert.deepEqual(now, { ready: false, writing: true });
  // The answer stands there: what she was writing goes, the answer comes.
  now = readChanges([step([], [writing]), step([answer])], now.writing);
  assert.deepEqual(now, { ready: true, writing: false });
});

test("a chat that is only drawn again calls nobody", () => {
  // Opened from the list, or restored at the start: answers appear, but she wrote none of them just now.
  assert.deepEqual(readChanges([step([own, answer, own, answer])], false), { ready: false, writing: false });
  // An answer the app gives at once, with nothing written before it.
  assert.deepEqual(readChanges([step([own]), step([answer])], false), { ready: false, writing: false });
  assert.deepEqual(readChanges([step([words])], false), { ready: false, writing: false });
  assert.deepEqual(readChanges([], false), { ready: false, writing: false });
});

test("stopped, or the chat left: what she was writing goes and nothing is ready", () => {
  const left = readChanges([step([], [writing])], true);
  assert.deepEqual(left, { ready: false, writing: "left" });
  // The owner's next question, a moment later, is not her answer.
  assert.deepEqual(readChanges([step([own]), step([writing])], false), { ready: false, writing: true });
});

test("a second answer in a row counts again, and she goes on writing after it", () => {
  // A long job: one part is done and she writes the next.
  const now = readChanges([step([], [writing]), step([answer, writing])], true);
  assert.deepEqual(now, { ready: true, writing: true });
});

test("the page asks only while the owner is somewhere else, and the app answers on the taskbar", () => {
  const app = read("ui/app.js"), lib = read("src-tauri/src/lib.rs"), own = read("ui/answer-ready.mjs");
  assert.match(app, /createAnswerReady\(el\.messages,\{away:\(\)=>!document\.hasFocus\(\),call:\(\)=>\{if\(nativeAvailable\(\)\)void nativeInvoke\("window_attention"\)\.catch\(\(\)=>\{\}\);\}\}\);/);
  assert.match(own, /if \(read\.ready && host\.away\(\)\) host\.call\(\);/);
  // The gentle kind: the button glows, the window does not jump to the front. Windows ends it when she is looked at.
  assert.match(lib, /fn window_attention\(window: tauri::WebviewWindow\) -> Result<\(\), String> \{\s+#\[cfg\(desktop\)\]\s+window\.request_user_attention\(Some\(tauri::UserAttentionType::Informational\)\)/);
  assert.match(lib, /set_text_size, window_attention,/);
  // A child asks her questions too.
  assert.match(/const CHILD_MAY[\s\S]*?\];/.exec(read("src-tauri/src/profiles.rs"))[0], /"window_attention"/);
});

test("the menu names the keys for New chat and Find, while the mouse or the keyboard is in it", () => {
  const page = read("ui/index.html"), look = read("ui/olympus.css");
  assert.match(page, /<button id="new-chat"[^>]*aria-keyshortcuts="Control\+N Meta\+N">.*?<span>New chat<\/span><kbd aria-hidden="true">Ctrl N<\/kbd><\/button>/);
  assert.match(page, /id="oly-find"[^>]*aria-keyshortcuts="Control\+K Meta\+K">.*?<span>Find<\/span><kbd aria-hidden="true">Ctrl K<\/kbd><\/button>/);
  // Hidden until the menu is used, so the column stays calm; never on a phone, which has no such keys.
  assert.match(look, /\.oly-tab kbd\{display:none;[^}]*font-size:max\(12px,[^}]*opacity:0;/);
  assert.match(look, /@media \(min-width:821px\) and \(hover:hover\)\{\.oly-tab kbd\{display:inline\}#workspace-menu:is\(:hover,:focus-within\) :is\(#new-chat,#oly-find\) kbd\{opacity:1\}/);
  // The keys do what the hints say.
  assert.match(read("ui/app.js"), /if\(event\.key\.toLowerCase\(\)==="n"\)\{\s*event\.preventDefault\(\);toChat\(\);newConversation\(\);/);
  assert.match(read("ui/olympus.mjs"), /event\.key\.toLowerCase\(\) !== "k"/);
  // German keyboards say Strg.
  assert.match(read("ui/lang/de.mjs"), /"Ctrl N": "Strg N",\n  "Ctrl K": "Strg K",/);
});
