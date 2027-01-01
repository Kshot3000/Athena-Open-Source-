// PLAY-3D-1: the games are played with real 3D pieces. Each is there, small, used, and can be drawn again.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import test from "node:test";
import { TUNINGS } from "../ui/tuner-source.mjs";

const at = path => new URL(`../${path}`, import.meta.url), read = path => readFileSync(at(path), "utf8"), files = readdirSync(at("ui/assets/play"));
const used = ["ui/guess.css", "ui/solitaire.css", "ui/crossword.css", "ui/sudoku.css", "ui/kids.css", "ui/tuner.css", "ui/metronome.css", "ui/metronome-view.mjs", "ui/index.html", "ui/solitaire-view.mjs"].map(read).join("\n");

test("every piece a game asks for is there, small, and has its scene", () => {
  const asked = [...used.matchAll(/assets\/play\/([a-z]+)\.webp/g)].map(([, name]) => name).concat("jack", "queen", "king"), scenes = read("release/abilities/pieces.py");
  assert.deepEqual([...new Set(asked)].sort(), files.map(file => file.replace(".webp", "")).sort());
  for (const name of asked) assert.match(scenes, new RegExp(`@piece\\([^)]*\\)\\ndef ${name}\\(`), name);
  for (const file of files) assert.ok(statSync(at(`ui/assets/play/${file}`)).size < 60_000, file);
  assert.ok(files.reduce((all, file) => all + statSync(at(`ui/assets/play/${file}`)).size, 0) < 260_000);
});

test("the three marks differ by more than color: each has a marble of its own, and so has a letter not yet tried", () => {
  const css = read("ui/guess.css"); for (const [mark, piece] of [["right", "gold"], ["near", "blue"], ["no", "dark"]]) assert.match(css, new RegExp(`\\[data-mark=${mark}\\] \\{background-image:url\\("\\./assets/play/${piece}\\.webp"\\)`), mark);
  assert.match(css, /data-typed\] \{background-image:url\("\.\/assets\/play\/glass/);
});

test("the wheel's gold rim lies over the slices and does not turn with them", () => {
  const svg = read("ui/index.html").match(/<svg data-wh="stage"[\s\S]*?<\/svg>/)[0]; assert.ok(svg.indexOf("rim.webp") > svg.indexOf('data-wh="face"')); assert.ok(svg.includes('id="wh-marble"'));
});

test("a square to fill is a well and not a tile, in the crossword and in Sudoku", () => {
  const cw = read("ui/crossword.css"), sudoku = read("ui/sudoku.css");
  assert.match(cw, /\.cw-cell \{[^}]*play\/well\.webp/); assert.match(cw, /\.cw-cell:has\(b:not\(:empty\)\) \{[^}]*play\/tile\.webp/);
  assert.match(sudoku, /\.sudoku-cell \{[^}]*play\/well\.webp/); assert.match(sudoku, /\.sudoku-cell\[data-given\] \{[^}]*play\/tile\.webp/);
  for (const css of [cw, sudoku]) assert.match(css, /\[data-done\][^{]*\{[^}]*play\/brass\.webp/);
});

test("the dark letters on Kids' blocks can be read on every color", () => {
  const light = hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((all, v, at) => all + v * [.2126, .7152, .0722][at], 0);
  const paints = read("ui/kids-view.mjs").match(/PAINTS = \[([^\]]+)\]/)[1].match(/#[0-9a-f]{6}/g), ink = read("ui/kids.css").match(/multiply;color:(#[0-9a-f]{6})/)[1]; assert.equal(paints.length, 7);
  // The block under it takes at most a tenth of the light away.
  for (const paint of paints) assert.ok((light(paint) * .8 + .05) / (light(ink) + .05) > 4.5, paint);
});

test("the strings of a violin, a viola and a cello run over a board without frets", () => {
  assert.match(read("ui/tuner.css"), /\.tuner\[data-bowed\] \.tuner-wires \{[^}]*ebony\.webp/); const named = read("ui/tuner-view.mjs").match(/"data-bowed", \[([^\]]+)\]/)[1].match(/[a-z]+/g);
  assert.deepEqual(named, ["violin", "viola", "cello"]); for (const id of named) assert.ok(TUNINGS.some(each => each.id === id), id);
});
