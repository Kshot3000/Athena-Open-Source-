// OWN-WINDOW-1: her window is an app, not a page in a browser (owner,
// 2026-12-22: "top tier professional grade"; 2026-12-23: "improving User
// experience and interface"). The right mouse button shows her own short
// list, the browser's keys do not load her again, and the words on her
// buttons are not text to mark.
// Run: node --test tests/own-window.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { browsersKey, placeAt, waysAt } from "../ui/own-window.mjs";

const read = file => readFileSync(new URL(`../ui/${file}`, import.meta.url), "utf8");
const names = ways => ways?.map(way => way.name);

test("the right mouse button offers what can be done at that place, and nothing where there is nothing", () => {
  // The sky, the orb, a star, a card of Settings: no list. Before, the browser's "Back, Refresh, Save as" stood here.
  assert.deepEqual(waysAt({}), []);
  assert.deepEqual(names(waysAt({ marked: "the sea" })), ["Copy"]);
  assert.deepEqual(names(waysAt({ link: "https://example.org/a", opens: true })), ["Open link", "Copy link"]);
  assert.deepEqual(names(waysAt({ message: "answer" })), ["Copy answer"]);
  assert.deepEqual(names(waysAt({ message: "own" })), ["Copy message"]);
  // Marked words come first: they are what the pointer is on.
  assert.deepEqual(names(waysAt({ marked: "tide", link: "https://example.org", opens: true, message: "answer" })), ["Copy"]);
  assert.deepEqual(names(waysAt({ marked: "  \n", message: "answer" })), ["Copy answer"], "blanks are not marked words");
});

test("a field for typing and a picture in a chat keep the system's own list", () => {
  // Paste needs the system: a page may not read the clipboard without asking.
  assert.equal(waysAt({ field: true }), null);
  assert.equal(waysAt({ field: true, marked: "words", message: "own" }), null);
  // "Save picture as" and "Copy picture" stay as they were.
  assert.equal(waysAt({ picture: true, message: "own" }), null);
});

test("a link that may not be opened here is only copied", () => {
  // A child reads the address; pages on the internet stay closed there (markdown.mjs gives such a link no role).
  assert.deepEqual(names(waysAt({ link: "https://example.org", opens: false })), ["Copy link"]);
});

test("the browser's keys that would load her again or leave her do nothing", () => {
  const key = (name, more = {}) => ({ key: name, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...more });
  // F5 and Ctrl+R load the page again: a chat that is not kept was gone.
  for (const pressed of [key("F5"), key("F5", { ctrlKey: true }), key("r", { ctrlKey: true }), key("R", { ctrlKey: true, shiftKey: true }), key("r", { metaKey: true }), key("BrowserRefresh")]) assert.equal(browsersKey(pressed), true, JSON.stringify(pressed));
  // Save the page as a file, open a file in her place, show the page's source, "caret browsing".
  for (const pressed of [key("s", { ctrlKey: true }), key("o", { ctrlKey: true }), key("u", { ctrlKey: true }), key("F7")]) assert.equal(browsersKey(pressed), true, JSON.stringify(pressed));
});

test("keys that are hers or the system's are left alone", () => {
  const key = (name, more = {}) => ({ key: name, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...more });
  for (const letter of "acvxzyfknp") assert.equal(browsersKey(key(letter, { ctrlKey: true })), false, `Ctrl+${letter}`);
  for (const letter of "rsou") assert.equal(browsersKey(key(letter)), false, `typing ${letter}`);
  // AltGr is Ctrl+Alt on Windows: it types letters on many keyboards.
  for (const letter of "rsou") assert.equal(browsersKey(key(letter, { ctrlKey: true, altKey: true })), false, `AltGr+${letter}`);
  for (const name of ["F1", "F2", "F6", "F11", "F12", "Escape", "Enter", "Tab", "Delete", "ArrowLeft"]) assert.equal(browsersKey(key(name)), false, name);
  assert.equal(browsersKey(key("S", { ctrlKey: true, shiftKey: true })), false, "Ctrl+Shift+S is free for a view");
  assert.equal(browsersKey({}), false);
});

test("the list opens at the pointer and stays whole in the window", () => {
  const room = { width: 1396, height: 889 }, list = { width: 180, height: 96 };
  assert.deepEqual(placeAt({ x: 400, y: 300 }, list, room), { x: 400, y: 300 });
  // At the right edge it opens to the left of the pointer, at the bottom above it.
  assert.deepEqual(placeAt({ x: 1380, y: 300 }, list, room), { x: 1200, y: 300 });
  assert.deepEqual(placeAt({ x: 400, y: 880 }, list, room), { x: 400, y: 784 });
  for (const point of [{ x: 0, y: 0 }, { x: 1396, y: 889 }, { x: 3, y: 886 }, { x: 1393, y: 2 }]) {
    const at = placeAt(point, list, room);
    assert.ok(at.x >= 8 && at.y >= 8 && at.x + list.width <= room.width - 8 && at.y + list.height <= room.height - 8, JSON.stringify([point, at]));
  }
});

test("the app wires it once, and Ctrl+P prints the open chat", () => {
  const app = read("app.js"), page = read("index.html");
  assert.match(page, /<div id="own-ways" class="answer-ways" popover="auto" role="menu" aria-label="What you can do here"><\/div>/);
  assert.equal(app.split("createOwnWindow($(\"own-ways\")").length, 2);
  // An answer is copied the way its own Copy button does it, with its formatting.
  assert.match(app, /void\(m\.role==="user"\?copyText\(m\.content\):copyFrom\(m\)\)/);
  // The browser's printing shows the print sheet, which is empty until something is printed.
  assert.match(app, /if\(event\.key\.toLowerCase\(\)==="p"&&!event\.shiftKey\)\{\s*event\.preventDefault\(\);const open=\$\("olympus"\)\.dataset\.view==="chat"&&current\(\);if\(open\)useChat\("print",open\);/);
  assert.match(read("print.css"), /body > :not\(#print-sheet\) \{ display: none !important; \}/);
});

test("phones keep their own bar for marked words, and a part with its own list keeps it", () => {
  const own = read("own-window.mjs");
  assert.match(own, /if \(event\.defaultPrevented \|\| !mouse\.matches \|\| event\.pointerType === "touch" \|\| event\.pointerType === "pen"\) return;/);
  assert.match(own, /matchMedia\("\(hover:hover\) and \(pointer:fine\)"\)/);
  // The keys are looked at last, on the window, so a view that uses one itself has had it.
  assert.match(own, /win\.addEventListener\("keydown", event => \{ if \(!event\.defaultPrevented && browsersKey\(event\)\) event\.preventDefault\(\); \}\);/);
});

test("the words on her buttons, her menu and her headings are not text to mark", () => {
  const rule = /\nbutton,summary,\[role=button\],\[role=tab\],\[role=menuitem\],\[role=switch\],#workspace-menu,#oly-stage,#oly-her,\.oly-note,\.oly-pages :is\(h2,h3,\.oly-page-line\)\{-webkit-user-select:none;user-select:none\}/;
  assert.match(read("olympus.css"), rule);
  // What she says can be marked: nothing takes that from a message.
  assert.doesNotMatch(read("olympus.css"), /\.message[^{}]*\{[^{}]*user-select:none/);
});
