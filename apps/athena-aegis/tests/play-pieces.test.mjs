// PLAY-3D-1: the games are played with real 3D pieces. Each is there, small, used, and can be drawn again.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import test from "node:test";
import { AISLES } from "../ui/list-aisles.mjs";
import { TUNINGS } from "../ui/tuner-source.mjs";

const at = path => new URL(`../${path}`, import.meta.url), read = path => readFileSync(at(path), "utf8"), files = readdirSync(at("ui/assets/play"));
const used = ["ui/guess.css", "ui/solitaire.css", "ui/crossword.css", "ui/sudoku.css", "ui/kids.css", "ui/tuner.css", "ui/books.css", "ui/songbook.css", "ui/beats.css", "ui/jigsaw.css", "ui/words.css", "ui/habits.css", "ui/bills.css", "ui/cook.css", "ui/index.html", "ui/metronome.css", "ui/metronome-view.mjs", "ui/index.html", "ui/solitaire-view.mjs", "ui/workout-figure.mjs"].map(read).join("\n");

test("every piece a game asks for is there, small, and has its scene", () => {
  const asked = [...used.matchAll(/assets\/play\/([a-z]+)\.webp/g)].map(([, name]) => name).concat("jack", "queen", "king", "first", "second", "third"), scenes = read("release/abilities/pieces.py"), things = read("release/abilities/scenes.py");
  assert.deepEqual([...new Set(asked)].sort(), files.map(file => file.replace(".webp", "")).sort());
  for (const name of asked) assert.match(name === "podium" ? things : scenes, new RegExp(name === "podium" ? "\\ndef podium\\(" : `@piece\\([^)]*\\)\\ndef ${name}\\(`), name);
  for (const file of files) assert.ok(statSync(at(`ui/assets/play/${file}`)).size < (/^bo(ok|und)\./.test(file) ? 100_000 : 60_000), file);
  assert.ok(files.reduce((all, file) => all + statSync(at(`ui/assets/play/${file}`)).size, 0) < 520_000);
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

test("a book's picture lies over the cover just as far as it was drawn past it", () => {
  const css = read("ui/books.css"), scene = read("release/abilities/pieces.py"), [left, bottom] = scene.match(/the cover at \.(\d+) from the left and \.(\d+) from the bottom/).slice(1).map(v => Number(`.${v}`)), wide = 2.2, tall = 3.24;
  const [top_, right_, bottom_, left_] = css.match(/\.book-cover::after \{[^}]*inset:(\S+) (\S+) (\S+) (\S+?);/).slice(1).map(v => -parseFloat(v) / 100);
  for (const [name, is, was] of [["left", left_, left / 2], ["right", right_, (wide - 2 - left) / 2], ["bottom", bottom_, bottom / 3], ["top", top_, (tall - 3 - bottom) / 3]]) assert.ok(Math.abs(is - was) < .001, `${name}: ${is}, drawn ${was}`);
  assert.match(css, /\.book-drawn::after \{background-image:url\("\.\/assets\/play\/bound\.webp"\)/);
});

test("ink on the sheet on the music stand is dark enough to read", () => {
  const css = read("ui/songbook.css"), light = code => { const [r, g, b] = [1, 3, 5].map(at => parseInt(code.slice(at, at + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const inks = [/\.sb-scroll \{[^}]*[;{]color:(#\w{6})/, /\.sb-head h3 \{[^}]*color:(#\w{6})/, /\.sb-head p \{color:(#\w{6})/, /\.abcjs-chord \{fill:(#\w{6})/, /\.abcjs-lyric \{fill:(#\w{6})/, /\.sb-letter \{[^}]*fill:(#\w{6})/, /\.sb-now :is\(path,text\) \{fill:(#\w{6})/].map(rule => css.match(rule)[1]);
  for (const ink of inks) assert.ok((light("#dccaa2") + .05) / (light(ink) + .05) >= 3.9 && (light("#f8f0de") + .05) / (light(ink) + .05) >= 4.5, ink);
});

test("a saved family tree needs no paint from the page", () => {
  const chart = read("ui/family-chart.mjs"), css = read("ui/family.css"); for (const name of ["NIGHT", "PAPER"]) assert.doesNotMatch(chart.match(new RegExp(`export const ${name} = [^\\n]+`))[0], /url\(/, name);
  for (const [, id] of css.matchAll(/fill:url\(#([\w-]+)\)/g)) assert.match(chart, new RegExp(`"${id}"`), id);
});

test("everything that Keep track writes down has its own small 3D thing", async () => {
  const { TRACKED } = await import("../ui/track.mjs"), scenes = read("release/abilities/scenes.py"); assert.deepEqual(readdirSync(at("ui/assets/track")).sort(), TRACKED.map(kind => `${kind}.webp`).sort());
  for (const kind of TRACKED) { assert.ok(statSync(at(`ui/assets/track/${kind}.webp`)).size < 28_000, kind); assert.match(scenes, new RegExp(`def track_${kind}\\(`), kind); }
});

test("every shelf of a shopping list has a 3D thing of its own, Reminders a bell and two more, Memory an owl and three, and the locks are there", () => {
  const view = read("ui/lists-view.mjs"), names = view.match(/THINGS = \[([^\]]+)\]/)[1].match(/[a-z]+/g).concat("other"), css = read("ui/lists.css"), scenes = read("release/abilities/scenes.py"), there = readdirSync(at("ui/assets/shelves")), windows = ["remind-bell", "remind-break", "remind-call", "memory-owl", "memory-name", "memory-answers", "memory-place", "lock-weak", "lock-fair", "lock-strong", "lock-best", "lock-shield", "lock-offline"], styles = ["ui/dialogs.css", "ui/password.css", "ui/privacy.css"].map(read).join("\n");
  assert.equal(names.length, AISLES.length + 1); assert.deepEqual(there.map(file => file.replace(".webp", "")).sort(), [...names, ...windows].sort());
  for (const name of names) { assert.ok(css.includes(`[data-thing=${name}] {--thing:url("./assets/shelves/${name}.webp")}`), name); assert.match(scenes, new RegExp(`\\ndef shelf_${name}\\(`), name); }
  for (const name of windows) { assert.ok(styles.includes(`./assets/shelves/${name}.webp`), name); assert.match(scenes, new RegExp(`\\ndef ${name.replace("-", "_")}\\(`), name); }
  for (const file of there) assert.ok(statSync(at(`ui/assets/shelves/${file}`)).size < (file === "memory-owl.webp" ? 34_000 : 15_000), file);
});

test("the figure of Workouts and the Rep counter stands on the one marble podium, whole, and the ring runs in its stone", () => {
  const figure = read("ui/workout-figure.mjs"); assert.match(figure, /export function drawPodium\(/); assert.match(figure, /assets\/play\/podium\.webp/);
  for (const view of ["ui/workout-view.mjs", "ui/reps-view.mjs"]) { assert.match(read(view), /drawPodium\(c, /, view); assert.match(read(view), /\/ LOW \* \.97/, `${view}: its lower edge stays on the picture`); }
});

test("every row of Settings has a small 3D thing of its own, and no other one lies about", () => {
  const html = read("ui/index.html"), rows = html.slice(html.indexOf('id="settings-all"'), html.indexOf('id="page-search"') > 0 ? html.indexOf('id="page-search"') : undefined), scenes = read("release/abilities/scenes.py"), pack = read("release/abilities/pack.py");
  const signs = [...rows.matchAll(/class="oly-sign" style="--icon:url\(\.\/assets\/signs\/([a-z]+)\.webp\)" aria-hidden="true"/g)].map(found => found[1]), buttons = [...rows.matchAll(/id="[\w-]+" class="ability"/g)].length;
  assert.equal(new Set(signs).size, signs.length, "no two rows share one"); assert.ok(signs.length >= 27 && signs.length <= buttons);
  assert.deepEqual(readdirSync(at("ui/assets/signs")).sort(), signs.map(name => `${name}.webp`).sort());
  for (const name of signs) { assert.ok(scenes.includes(`\ndef set_${name}(`) || pack.includes(`"${name}": "`), name); assert.ok(statSync(at(`ui/assets/signs/${name}.webp`)).size < 9_000, name); }
});
