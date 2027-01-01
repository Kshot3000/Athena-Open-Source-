import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { pathOf, winRain } from "../ui/win.mjs";

const at = path => new URL(`../${path}`, import.meta.url), read = path => readFileSync(at(path), "utf8");

test("WIN-3D-1: a piece goes up first, falls past the page, and stays near its sides", () => {
  for (const [wide, high, x, y] of [[1190, 860, 500, 380], [390, 844, 195, 300], [844, 390, 260, 200]]) for (let k = 0; k < 46; k++) {
    const way = pathOf(k, { x, y, wide, high }); assert.ok(way[0].x === x && way[0].y === y && way[0].turn === 0); assert.ok(Math.min(...way.map(p => p.y)) < y - 20, `${k} goes up`); assert.ok(way.at(-1).y > high, `${k} falls past the foot`);
    assert.ok(way.every(p => p.size <= 1 && Number.isFinite(p.x) && Math.abs(p.x - x) < Math.max(wide, 520)));
  }
});
test("nothing rains without a place, without animation, or when less motion is wanted", () => {
  const root = { querySelector: () => null, ownerDocument: { createElement: () => ({ animate() {} }) }, append() { assert.fail("nothing is added"); }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 900, height: 600 }) }, box = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 50, height: 50 }) };
  assert.equal(winRain(root, null), null); assert.equal(winRain(root, { getBoundingClientRect: () => ({ width: 0 }) }), null); assert.equal(winRain({ ...root, ownerDocument: { createElement: () => ({}) } }, box), null);
  globalThis.matchMedia = () => ({ matches: true }); try { assert.equal(winRain(root, box), null); } finally { delete globalThis.matchMedia; }
});
test("every picture is made, used and light, and six games end with it", () => {
  const made = read("release/abilities/pieces.py"), used = read("ui/win.css") + read("ui/win.mjs"); let whole = 0;
  for (const file of readdirSync(at("ui/assets/win"))) { const name = file.replace(".webp", ""); assert.ok(made.includes(`def win_${name}()`) && new RegExp(`\\b${name}\\b`).test(used), name); whole += statSync(at(`ui/assets/win/${file}`)).size; } assert.ok(whole < 40_000, `${whole}`);
  for (const name of ["leaf", "star", "blue", "coral", "wreath"]) assert.ok(existsSync(at(`ui/assets/win/${name}.webp`)), name);
  for (const view of ["solitaire", "sudoku", "crossword", "jigsaw", "guess", "scores"]) assert.match(read(`ui/${view}-view.mjs`), /winRain\(root, /, view);
  assert.match(used, /\.win-rain \{[^}]*pointer-events:none/);
});
