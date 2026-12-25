// TAB-KEYS-1: the tabs at the left by keyboard.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { tabForKey } from "../ui/tab-keys.mjs";

const names = ["chat", "explore", "files", "world", "create", "learn", "play", "day", "settings"];
const tabs = (more = {}) => names.map(group => ({ dataset: { group }, hidden: false, disabled: false, ...more[group] }));
const open = (event, more) => tabForKey(event, tabs(more))?.dataset.group ?? null;

test("Ctrl+1 to 8 are the tabs in their order, Ctrl+comma is Settings", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map(n => open({ key: String(n), code: `Digit${n}` })), names.slice(0, 8));
  assert.equal(open({ key: "3", code: "Numpad3" }), "files");
  assert.equal(open({ key: ",", code: "Comma" }), "settings");
  assert.equal(open({ key: "&", code: "Digit1" }), "chat", "the first key of a French keyboard");
});

test("other keys keep their own meaning", () => {
  for (const event of [{ key: "0", code: "Digit0" }, { key: "9", code: "Digit9" }, { key: "n", code: "KeyN" }, { key: "Tab", code: "Tab" }, { key: "1" }]) assert.equal(open(event), null);
});

test("a tab that is not there for this person is not opened by its number", () => {
  assert.equal(open({ key: "4", code: "Digit4" }, { world: { hidden: true } }), null);
  assert.equal(open({ key: "5", code: "Digit5" }, { world: { hidden: true } }), "create", "and the others keep their numbers");
});

test("every tab says its key, on the button and in the list of keys", async () => {
  const html = await readFile(new URL("../ui/index.html", import.meta.url), "utf8");
  names.slice(0, 8).forEach((group, i) => assert.match(html, new RegExp(`data-group="${group}" aria-keyshortcuts="Control\\+${i + 1} Meta\\+${i + 1}">.*<kbd aria-hidden="true">Ctrl ${i + 1}</kbd></button>`, "u")));
  assert.match(html, /data-group="settings" aria-keyshortcuts="Control\+Comma Meta\+Comma">/u);
  assert.match(html, /<dt><kbd>Ctrl<\/kbd><kbd>1<\/kbd><span>–<\/span><kbd>8<\/kbd><\/dt><dd>The tabs at the left<\/dd>/u); assert.match(html, /<dt><kbd>Ctrl<\/kbd><kbd><span aria-hidden="true">,<\/span><span class="sr-only">comma<\/span><\/kbd><\/dt><dd>Settings<\/dd>/u);
});
