// ANYWHERE-1: the key, the words that ask about it, and what the bar is told.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FIRST_KEYS, createQuickAsk, keyOf, keyWords, parseAnywhereRequest, readQuick, snapshotOf } from "../ui/quick-ask.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8"), soon = () => new Promise(done => setTimeout(done, 90));
const press = (key, code, held = "") => keyOf({ key, code, ctrlKey: /c/.test(held), altKey: /a/.test(held), shiftKey: /s/.test(held), metaKey: /m/.test(held) });

test("a pressed key becomes the words Windows is given", () => {
  assert.equal(press(" ", "Space", "as"), "Alt+Shift+Space"); assert.equal(press("k", "KeyK", "ca"), "Ctrl+Alt+K"); assert.equal(press("K", "KeyK", "cs"), "Ctrl+Shift+K");
  assert.equal(press("F9", "F9", "c"), "Ctrl+F9"); assert.equal(press("Enter", "Enter", "ca"), "Ctrl+Alt+Enter"); assert.equal(press("7", "Digit7", "ca"), "Ctrl+Alt+7");
  // A Polish keyboard writes ą with AltGr, a French one has A where Q is.
  assert.equal(press("ą", "KeyA", "ca"), "Ctrl+Alt+A"); assert.equal(press("a", "KeyQ", "ca"), "Ctrl+Alt+A");
  for (const held of ["Control", "Alt", "Shift", "AltGraph", "Meta"]) assert.equal(press(held, "", "ca"), "");
  for (const [key, code, held] of [["a", "KeyA", ""], ["A", "KeyA", "s"], ["Escape", "Escape", "ca"], ["k", "KeyK", "cam"], ["ArrowUp", "ArrowUp", "ca"]]) assert.equal(press(key, code, held), null, key);
  assert.equal(keyWords("Ctrl+Alt+K"), "Ctrl + Alt + K");
});

test("only a key that could be one is read back from storage", () => {
  assert.deepEqual(readQuick(null), { on: true, key: "", used: false });
  assert.deepEqual(readQuick({ on: false, key: "Ctrl+Alt+K", used: true }), { on: false, key: "Ctrl+Alt+K", used: true });
  for (const key of ["<b>", "Alt+Ctrl+K", "Ctrl+Alt+Delete", 5, "x".repeat(99)]) assert.equal(readQuick({ key }).key, "");
});

test("people ask for it in their own words, and nothing else is caught", () => {
  for (const text of ["how do i ask you from another program", "How can I ask you from any program?", "can i use you in other apps", "how do I open you from anywhere?", "what's the hotkey", "what is the shortcut to open you", "change the hotkey", "Athena, change your shortcut please", "ask from anywhere", "show me the keyboard shortcut for you"])
    assert.deepEqual(parseAnywhereRequest(text), { do: "open" }, text);
  assert.deepEqual(parseAnywhereRequest("turn off the hotkey"), { do: "off" }); assert.deepEqual(parseAnywhereRequest("turn ask from anywhere on"), { do: "on" });
  for (const text of ["what's the shortcut for copy", "what's the keyboard shortcut for a screenshot", "how do i call you a cab from anywhere in town", "can i ask you a question", "how do i open a program", "change the key of this song", "shortcut to the airport", "turn off the lights", "how do i ask someone from another program at my school out"])
    assert.equal(parseAnywhereRequest(text), null, text);
});

test("the bar is told one plain thing at a time", () => {
  const q = { role: "user", content: "why" }, a = { role: "assistant", content: "Because." };
  assert.equal(snapshotOf().phase, "rest"); assert.equal(snapshotOf({ messages: [q], busy: true }).phase, "think");
  assert.deepEqual((({ phase, text }) => [phase, text])(snapshotOf({ messages: [q], busy: true, draft: "Bec" })), ["write", "Bec"]);
  assert.equal(snapshotOf({ messages: [q, a, { role: "assistant", content: "I put it on your list." }] }).text, "Because.\n\nI put it on your list.");
  assert.match(snapshotOf({ messages: [q], busy: true, approval: "Open Notepad" }).note, /OK first: Open Notepad/);
  const waits = snapshotOf({ messages: [q, a], waiting: "and then" }); assert.deepEqual([waits.phase, waits.you, waits.text], ["wait", "and then", ""]);
  assert.match(snapshotOf({ messages: [q], pending: true }).note, /waking up/);
});

function desk(over = {}) {
  const kept = new Map(), calls = [], threads = [{ messages: [], draft: "" }], s = { busy: false, pending: false, draft: "", approval: "", hint: "", ear: "", canTalk: true, still: false };
  let at = threads[0], hear, clock = 1e6, view = [], box = "", taken = [];
  const host = {
    now: () => clock + performance.now(), state: () => s, current: () => at, has: chat => threads.includes(chat), view: () => view, typed: () => box, clear: () => { box = ""; },
    fresh: () => { at = { messages: [], draft: "" }; threads.push(at); return at; }, select: chat => { at = chat; }, show: chat => { at = chat; calls.push(["show"]); },
    send: async words => { at.messages.push({ role: "user", content: words }, { role: "assistant", content: `Re: ${words}` }); },
    stop: () => calls.push(["stop"]), talk: () => { s.ear = "listening"; calls.push(["talk"]); }, quiet: () => { s.ear = ""; calls.push(["quiet"]); }, page: url => calls.push(["page", url]), focus: () => calls.push(["focus"]),
    storage: () => ({ getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) }), listen: async (_, then) => { hear = then; },
    invoke: async (name, args) => { calls.push([name, args]); return name === "quick_ask_keys" ? args.keys.find(key => !taken.includes(key)) ?? "" : null; }, ...over,
  };
  const quick = createQuickAsk(host);
  return { quick, host, s, calls, threads, kept, tell: (what, words) => hear({ payload: { do: what, words } }), shown: () => calls.filter(([name]) => name === "quick_ask_show").at(-1)?.[1].state,
    pass: ms => { clock += ms; }, set view(next) { view = next; }, set box(next) { box = next; }, set taken(next) { taken = next; }, get at() { return at; } };
}

test("a question from the bar goes into a chat of its own and on in it for ten minutes", async () => {
  const d = desk(); d.at.messages.push({ role: "user", content: "old" }); await d.quick.start();
  assert.equal(d.quick.key, FIRST_KEYS[0]);
  d.tell("ask", "one"); await soon(); assert.equal(d.shown(), undefined, "nothing is sent to a bar that is not open");
  d.tell("shown"); d.tell("ask", "two"); await soon();
  assert.equal(d.threads.length, 2); assert.equal(d.at.messages.length, 4); assert.deepEqual([d.shown().phase, d.shown().you, d.shown().text], ["done", "two", "Re: two"]);
  d.tell("hidden"); d.pass(11 * 60_000); d.tell("shown"); await soon(); assert.equal(d.shown().phase, "rest");
  d.tell("ask", "three"); await soon(); assert.equal(d.threads.length, 3);
  d.tell("fresh"); await soon(); d.tell("ask", "four"); await soon(); assert.equal(d.threads.length, 4);
  assert.equal(JSON.parse(d.kept.get("athena.quick-ask.v1")).used, true);
});

test("a question waits its turn, and one that was refused comes back", async () => {
  const d = desk(); await d.quick.start(); d.tell("shown");
  d.s.busy = true; d.tell("ask", "later"); await soon(); assert.equal(d.shown().phase, "wait"); assert.equal(d.quick.waits, true); assert.equal(d.at.messages.length, 0);
  d.s.busy = false; d.quick.sync(); await soon(); assert.equal(d.at.messages[0].content, "later"); assert.equal(d.quick.waits, false);
  d.s.busy = true; d.tell("ask", "never"); d.tell("stop"); d.s.busy = false; d.quick.sync(); await soon(); assert.equal(d.at.messages.length, 2);
  const r = desk({ send: async () => { r.box = "hm"; r.s.hint = "Load her brain first."; } }); await r.quick.start(); r.tell("shown"); r.tell("ask", "hm"); await soon();
  assert.deepEqual([r.shown().phase, r.shown().note, r.shown().refused], ["done", "Load her brain first.", true]); assert.equal(r.host.typed(), "");
});

test("what she opens brings the main window up, and what lay open before does not", async () => {
  const d = desk(); d.view = ["world"]; await d.quick.start(); d.tell("shown"); const opens = () => d.calls.filter(([name]) => name === "quick_ask_open").length;
  d.tell("ask", "hi"); await soon(); assert.equal(opens(), 0);
  d.view = ["world", "chess"]; d.quick.sync(); assert.equal(opens(), 1);
  d.view = []; d.tell("shown"); d.pass(60_000); d.view = ["settings"]; d.quick.sync(); assert.equal(opens(), 1, "opened by the owner, not by the question");
  d.tell("link", "https://example.org/"); assert.deepEqual(d.calls.at(-1), ["page", "https://example.org/"]);
});

test("talking ends with the bar", async () => {
  const d = desk(); await d.quick.start(); d.tell("shown"); d.tell("talk"); assert.equal(d.shown().ear, "listening");
  d.tell("hidden"); assert.deepEqual(d.calls.at(-1), ["quiet"]);
  d.tell("shown"); d.tell("ask", "x"); await soon(); d.tell("hidden"); assert.notDeepEqual(d.calls.at(-1), ["quiet"]);
});

test("a taken key is not kept, and the switch gives the key back", async () => {
  const d = desk(); d.taken = ["Alt+Shift+Space", "Ctrl+Alt+J"]; await d.quick.start(); assert.equal(d.quick.key, "Ctrl+Alt+Space");
  assert.equal(await d.quick.change("Ctrl+Alt+J"), false); assert.equal(d.quick.key, "Ctrl+Alt+Space");
  assert.equal(await d.quick.change("Ctrl+Alt+K"), true); assert.equal(JSON.parse(d.kept.get("athena.quick-ask.v1")).key, "Ctrl+Alt+K");
  await d.quick.turn(false); assert.deepEqual(d.calls.at(-1), ["quick_ask_keys", { keys: [], ready: false }]); assert.equal(d.quick.key, "");
  await d.quick.turn(true); assert.equal(d.quick.key, "Ctrl+Alt+K");
  d.taken = [...FIRST_KEYS, "Ctrl+Alt+K"]; await d.quick.again(); assert.equal(d.quick.failed, true);
});

test("the bar's page can listen and be dragged, and nothing more", () => {
  const may = JSON.parse(read("../src-tauri/capabilities/quick-ask.json"));
  assert.deepEqual(may.windows, ["quick-ask"]); assert.deepEqual(may.permissions, ["core:event:allow-listen", "core:window:allow-start-dragging"]);
  const page = read("../ui/quick-ask-bar.mjs"), rust = read("../src-tauri/src/quick_ask.rs"), app = read("../ui/app.js");
  const called = [...page.matchAll(/run\("(\w+)"/g)].map(hit => hit[1]); assert.ok(called.length > 4);
  for (const name of called) assert.match(name, /^(?:quick_ask_(?:tell|size|hide|open)|set_text_size)$/);
  for (const what of [...page.matchAll(/tell\("(\w+)"/g)].map(hit => hit[1])) assert.ok(rust.includes(`"${what}"`), what);
  for (const key of FIRST_KEYS) assert.ok(rust.includes(`read_key("${key}")`), `${key} is tested on the native side`);
  // A child's profile has no key, and it goes with the person who leaves.
  assert.match(app, /anywhere=onPc\(\)&&!childHere/); assert.match(read("../src-tauri/src/lib.rs"), /site_window::put_away\(app\);\s+#\[cfg\(target_os = "windows"\)\]\s+quick_ask::put_away\(app\);/);
});
