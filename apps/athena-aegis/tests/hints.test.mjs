// HINTS-1: what a button does, said in her own small box.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { AREA, SIGN, hintWords, placeHint } from "../ui/hints.mjs";

const read = name => readFile(new URL(`../ui/${name}`, import.meta.url), "utf8");
const room = { width: 1396, height: 889 }, hint = { width: 120, height: 30 };

test("a hint says what the thing itself does not", () => {
  assert.equal(hintWords({ title: "Find a chat", label: "Find a chat", text: "", sign: true }), "Find a chat");
  assert.equal(hintWords({ title: "  Rename,\n print and more ", text: "…", sign: true }), "Rename, print and more");
  assert.equal(hintWords({ title: "https://en.wikipedia.org/wiki/Zoo", text: "the zoo" }), "https://en.wikipedia.org/wiki/Zoo");
});

test("words that can already be read get no hint, unless some of them are cut off", () => {
  assert.equal(hintWords({ title: "Dinner plan", text: " Dinner  plan " }), "");
  assert.equal(hintWords({ title: "Dinner plan", text: "Dinner plan", cut: () => true }), "Dinner plan");
  let measured = 0;
  hintWords({ title: "Undo", text: "", cut: () => { measured++; return true; } });
  assert.equal(measured, 0, "nothing is measured where the words differ anyway");
});

test("a small button that is only a sign says its name; others stay quiet", () => {
  assert.equal(hintWords({ label: "Close photos", text: "×", sign: true }), "Close photos");
  assert.equal(hintWords({ label: "Later", text: "", sign: true }), "Later");
  assert.equal(hintWords({ label: "Chat with Athena", text: "Chat", sign: true }), "");
  assert.equal(hintWords({ label: "Kshot3000 on GitHub", text: "Kshot3000", sign: true }), "");
  assert.equal(hintWords({ label: "Athena, main screen", text: "", sign: false }), "", "a large thing speaks for itself");
  assert.equal(hintWords({}), "");
  assert.ok(SIGN >= 44 && SIGN <= 96);
});

test("the hint stands under its thing, or above it at the bottom of the window", () => {
  const button = { left: 600, top: 300, width: 40, height: 40 };
  assert.deepEqual(placeHint(button, hint, room), { x: 560, y: 348, side: "below" });
  assert.deepEqual(placeHint({ ...button, top: 840 }, hint, room), { x: 560, y: 802, side: "above" });
});

test("the hint never leaves the window", () => {
  for (const left of [0, 4, 700, 1352, 1390]) for (const top of [0, 3, 400, 845, 880]) {
    const at = placeHint({ left, top, width: 40, height: 40 }, { width: 320, height: 72 }, room);
    assert.ok(at.x >= 8 && at.x + 320 <= room.width - 8, `${left}: ${at.x}`);
    assert.ok(at.y >= 8 && at.y + 72 <= room.height - 8, `${top}: ${at.y}`);
  }
});

test("over a large area the hint stands by the pointer, for the keyboard by the thing", () => {
  const area = { left: 100, top: 100, width: AREA.wide + 400, height: 500 };
  const at = placeHint(area, hint, room, { x: 300, y: 200 });
  assert.deepEqual([at.x, at.y], [240, 222]);
  assert.equal(placeHint(area, hint, room).y, 608);
  assert.equal(placeHint({ left: 600, top: 300, width: 40, height: 40 }, hint, room, { x: 602, y: 303 }).x, 560, "a button's hint does not follow the pointer");
});

test("the app sets the hints up once, in the chosen language, and they are never in the way", async () => {
  const [app, css] = await Promise.all([read("app.js"), read("olympus.css")]);
  assert.match(app, /import \{ createHints \} from "\.\/hints\.mjs";/u);
  assert.equal(app.match(/createHints\(document,\{say:inLanguage\}\)/gu)?.length, 1);
  assert.match(css, /\.hint\{[^}]*pointer-events:none/u);
  assert.match(css, /prefers-reduced-motion:reduce\)\{:is\([^)]*\.hint\)/u);
});
