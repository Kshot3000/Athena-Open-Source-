// CURVE-1: the line in an answer and on the pages of Right now.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { peaksOf, softLine, warmth } from "../ui/now-draw.mjs";

test("a temperature has one colour, cold is blue and heat is red", () => {
  const parts = c => warmth(c).match(/\d+/g).map(Number), [frost, hot] = [parts(-10), parts(35)];
  assert.ok(frost[2] > frost[0] && hot[0] > hot[2]);
  assert.equal(warmth(-60), warmth(-18)); assert.equal(warmth(50), warmth(37));
  assert.equal(warmth(4), "rgb(122 214 255)");
});

test("the line names its highest and lowest point, and nothing twice", () => {
  const round = v => `${Math.round(v)}°`;
  assert.deepEqual(peaksOf([5, 2, 9, 4], round, 0), [2, 1]);
  assert.deepEqual(peaksOf([9, 2, 5], round, 0), [1], "the highest is the value of now");
  assert.deepEqual(peaksOf([5, 5.2, 4.9], round, 0), [], "a level line has no peaks");
});

test("the colours of the air are the same on the line and on the scale", () => {
  const read = file => readFileSync(new URL(`../ui/${file}`, import.meta.url), "utf8"), css = read("now.css"), list = read("air.mjs").match(/STEP_COLOURS = \[([^\]]+)\]/)[1].match(/#\w{6}/g);
  list.forEach((colour, i) => assert.ok(css.includes(`--tone-${i}:${colour}`), colour));
});

test("a soft line goes through every point and never beyond its neighbours", () => {
  const points = [[0, 40], [25, 10], [50, 12], [75, 90], [100, 88]], parts = softLine(points).split("C");
  assert.equal(parts.length, points.length);
  parts.slice(1).forEach((part, i) => { const n = part.trim().split(/\s+/).map(Number), [low, high] = [points[i][1], points[i + 1][1]].sort((a, b) => a - b); assert.deepEqual(n.slice(4), points[i + 1]); for (const y of [n[1], n[3]]) assert.ok(y >= low - .05 && y <= high + .05, `${y} between ${low} and ${high}`); });
  assert.equal(softLine([[0, 1], [100, 2]]), "M0.0 1.0L100.0 2.0");
});
