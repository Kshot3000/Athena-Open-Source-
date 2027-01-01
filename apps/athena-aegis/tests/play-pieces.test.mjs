// PLAY-3D-1: the games are played with real 3D pieces. Each is there, small, used, and can be drawn again.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import test from "node:test";

const at = path => new URL(`../${path}`, import.meta.url), read = path => readFileSync(at(path), "utf8"), files = readdirSync(at("ui/assets/play"));
const used = ["ui/guess.css", "ui/solitaire.css", "ui/index.html", "ui/solitaire-view.mjs"].map(read).join("\n");

test("every piece a game asks for is there, small, and has its scene", () => {
  const asked = [...used.matchAll(/assets\/play\/([a-z]+)\.webp/g)].map(([, name]) => name).concat("jack", "queen", "king"), scenes = read("release/abilities/pieces.py");
  assert.deepEqual([...new Set(asked)].sort(), files.map(file => file.replace(".webp", "")).sort());
  for (const name of asked) assert.match(scenes, new RegExp(`@piece\\([^)]*\\)\\ndef ${name}\\(`), name);
  for (const file of files) assert.ok(statSync(at(`ui/assets/play/${file}`)).size < 60_000, file);
  assert.ok(files.reduce((all, file) => all + statSync(at(`ui/assets/play/${file}`)).size, 0) < 200_000);
});

test("the three marks differ by more than color: each has a marble of its own, and so has a letter not yet tried", () => {
  const css = read("ui/guess.css"); for (const [mark, piece] of [["right", "gold"], ["near", "blue"], ["no", "dark"]]) assert.match(css, new RegExp(`\\[data-mark=${mark}\\] \\{background-image:url\\("\\./assets/play/${piece}\\.webp"\\)`), mark);
  assert.match(css, /data-typed\] \{background-image:url\("\.\/assets\/play\/glass/);
});

test("the wheel's gold rim lies over the slices and does not turn with them", () => {
  const svg = read("ui/index.html").match(/<svg data-wh="stage"[\s\S]*?<\/svg>/)[0]; assert.ok(svg.indexOf("rim.webp") > svg.indexOf('data-wh="face"')); assert.ok(svg.includes('id="wh-marble"'));
});
