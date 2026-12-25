// ANYWHERE-1: the key, the words that ask about it, and what the bar is told.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FIRST_KEYS, createQuickAsk, keyOf, keysDown, keyWords, parseAnywhereRequest, readQuick, snapshotOf } from "../ui/quick-ask.mjs";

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
  for (const text of ["how do i ask about text i selected", "how can i ask you about text I've selected in word?", "how do i use you on selected text", "can you rewrite text in another program", "how do i fix an email in other apps", "can i translate text in any program"]) assert.deepEqual(parseAnywhereRequest(text), { do: "open" }, text);
  for (const text of ["can you rewrite the text", "how do i select text in excel", "translate this text into german", "how do i highlight text in pdf", "fix the email i sent"]) assert.equal(parseAnywhereRequest(text), null, text);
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

test("a question about the selected text takes the text along, and her version goes in its place", async () => {
  const clip = { how: "none", words: "" }, placed = [], attached = []; let fits = true, reply = "Nice.";
  const d = desk({
    language: () => "en", about: (chat, what) => { if (what) chat.about = what; else delete chat.about; }, attach: async text => { attached.push(text); },
    send: async words => { const { about } = d.at; d.at.messages.push({ role: "user", content: words, ...(about ? { about } : {}) }, { role: "assistant", content: reply, ...(about?.change || about?.reply ? { plain: true } : {}) }); delete d.at.about; },
    invoke: async (name, args) => { d.calls.push([name, args]); if (name === "quick_ask_copy") return { ...clip }; if (name === "quick_ask_put") { if (fits) placed.push(args.words); return fits; } return name === "quick_ask_keys" ? args.keys[0] : null; },
  });
  const user = () => d.at.messages.findLast(m => m.role === "user"), copies = () => d.calls.filter(([name]) => name === "quick_ask_copy").length;
  await d.quick.start(); d.tell("shown"); d.tell("selected", "come  here\nnow"); await soon(); assert.equal(d.shown().picked, "come here now"); assert.equal(d.shown().phase, "rest");
  d.tell("change", "Friendlier"); await soon(); assert.deepEqual(user().about, { text: "come  here\nnow", change: true }); assert.deepEqual([d.shown().put, d.shown().plain, d.shown().picked], [true, true, undefined]);
  // Once more, from her version.
  reply = "Nicer."; d.tell("ask", "a bit shorter"); await soon(); assert.equal(user().about.text, "Nice."); d.tell("put"); await soon(); assert.deepEqual(placed, ["Nicer."]); assert.equal(copies(), 0);
  // It came out the same: nothing to put.
  d.tell("shown"); d.tell("selected", "Fine."); reply = "Fine."; d.tell("change", "Correct it"); await soon(); assert.equal(d.shown().put, undefined); assert.match(d.shown().note, /same as before/);
  // Something else in between, and "it" is that answer. "This" is still the text.
  d.tell("ask", "who was Ann Lee"); await soon(); assert.equal(user().about, undefined); assert.equal(d.shown().put, undefined);
  d.tell("ask", "make it shorter"); await soon(); assert.equal(user().about, undefined); d.tell("ask", "make this shorter"); await soon(); assert.equal(user().about.text, "Fine.");
  // It can't be put there.
  fits = false; reply = "Good."; d.tell("ask", "make this friendlier"); await soon(); d.tell("ask", "ok put it there"); await soon(); assert.match(d.shown().note, /press Ctrl \+ V/); assert.equal(user().content, "make this friendlier");
  // Nothing was seen: she copies once, and only when "this" is meant.
  d.tell("fresh"); d.tell("shown"); d.tell("ask", "how old is Rome"); await soon(); assert.equal(copies(), 0); d.tell("fresh"); d.tell("shown"); d.tell("ask", "make this friendlier"); await soon(); assert.equal(copies(), 1); assert.equal(d.shown().refused, true, "the bar puts the words back"); assert.match(d.shown().note, /can't see any selected text/); assert.equal(user().content, "how old is Rome", "nothing was sent");
  clip.how = "terminal"; d.tell("shown"); d.tell("ask", "fix the spelling"); await soon(); assert.match(d.shown().note, /Copy the text and paste it here/);
  // Too long to be written again, but not to be asked about.
  const long = "word ".repeat(1700); d.tell("shown"); d.tell("selected", long); d.tell("ask", "make this friendlier"); await soon(); assert.match(d.shown().note, /too long/); d.tell("ask", "summarize this"); await soon(); assert.deepEqual(attached, [long]); assert.equal(user().about, undefined);
  // Left out by the owner, and gone with the next key press.
  d.tell("shown"); d.tell("selected", "abc"); d.tell("unselect"); await soon(); assert.equal(d.shown().picked, undefined); d.tell("ask", "explain this"); await soon(); assert.equal(user().about, undefined); assert.equal(copies(), 2);
});

test("spoken words about the selected text take it along too", async () => {
  const d = desk({ about: (chat, what) => { chat.about = what; } }); await d.quick.start();
  assert.equal(d.quick.spoken("make this friendlier"), "make this friendlier"); d.tell("shown"); d.tell("selected", "oat milk"); assert.equal(d.quick.spoken("make this friendlier"), "make this friendlier"); assert.equal(d.at.about, undefined, "typed, not spoken");
  d.tell("talk"); assert.equal(d.quick.spoken("add this to my shopping list"), "add to my shopping list: \n- oat milk");
  d.tell("shown"); d.tell("selected", "come here"); d.tell("talk"); assert.equal(d.quick.spoken("make this friendlier"), "make this friendlier"); assert.deepEqual(d.quick.chat?.about ?? d.host.current().about, { text: "come here", change: true });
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

test("ANYWHERE-LOOK-1: the drawn keys follow the ones that are held, and typing moves none", () => {
  const press = (type, key, code, ctrlKey, altKey, shiftKey) => keysDown({ type, key, code, ctrlKey, altKey, shiftKey, metaKey: false });
  assert.deepEqual(press("keydown", "Alt", "AltLeft", false, true, false), ["Alt"]);
  assert.deepEqual(press("keydown", "D", "KeyD", false, true, true), ["Alt", "Shift", "D"]);
  assert.deepEqual(press("keydown", " ", "Space", false, true, true), ["Alt", "Shift", "Space"]);
  assert.deepEqual(press("keyup", "D", "KeyD", false, true, true), ["Alt", "Shift"]);
  assert.deepEqual(press("keyup", "Alt", "AltLeft", false, false, true), []);
  assert.deepEqual(press("keydown", "D", "KeyD", false, false, true), []);
});
