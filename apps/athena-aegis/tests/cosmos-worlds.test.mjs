import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { REACH, createReach, gatherGalaxy } from "../ui/cosmos.mjs";
import { SPREAD, WORLD, worldOf } from "../ui/worlds.mjs";
import { OLYMPUS_TYPE_IDS } from "../ui/olympus-entities.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("the galaxy is the same on every launch and every star has a place", () => {
  const stars = gatherGalaxy(400, 100);
  assert.deepEqual(gatherGalaxy(400, 100), stars);
  assert.equal(stars.length, 500 * 6);
  assert.ok(stars.every(Number.isFinite));
  for (let i = 0; i < 400; i++) assert.ok(Math.hypot(stars[i * 6], stars[i * 6 + 2]) <= 2.01 && stars[i * 6 + 4] === 0);
  for (let i = 400; i < 500; i++) assert.ok(Math.abs(Math.hypot(...stars.slice(i * 6, i * 6 + 3)) - 1) < 1e-5 && stars[i * 6 + 4] === 1);
});

test("her voice travels outward and dies away; silence sends nothing", () => {
  const reach = createReach();
  for (let i = 0; i < 50; i++) reach.hear(0, .1);
  assert.ok(reach.heard.every(level => level === 0));
  reach.hear(.8, .01);
  assert.ok(Math.abs(reach.heard[0] - .8) < 1e-6);
  for (let i = 0; i < 10; i++) reach.hear(0, .1);
  const peak = reach.heard.indexOf(Math.max(...reach.heard));
  assert.ok(peak > 2 && peak < REACH - 1, `after a second it is ${peak} steps out`);
  for (let i = 0; i < 30; i++) reach.hear(0, .1);
  assert.ok(reach.heard.every(level => level === 0));
});

test("every orb is a world of its own kind, and stays the one it was", () => {
  for (const type of OLYMPUS_TYPE_IDS) assert.ok(WORLD[worldOf(type, "", "a").kind] !== undefined, type);
  assert.equal(worldOf("app", "world", "x").kind, "earth");
  assert.equal(worldOf("app", "a-view-added-later", "x").kind, "giant");
  assert.equal(worldOf("file", "world", "x").kind, "ice", "only an app is named after its mark");
  assert.deepEqual(worldOf("app", "sky", "one"), worldOf("app", "sky", "one"));
  assert.notEqual(worldOf("app", "sky", "one").seed, worldOf("app", "sky", "two").seed);
  assert.ok(SPREAD > 1);
});

test("a device that cannot draw them keeps the glass orbs and the still sky", () => {
  assert.match(read("../ui/cosmos.mjs"), /if \(!gl\) return null;/);
  assert.match(read("../ui/worlds.mjs"), /if \(!gl\) return null;/);
  const view = read("../ui/olympus.mjs");
  assert.match(view, /starry: !cosmos \|\| cosmos\.lost/);
  assert.match(view, /dataset\.worlds = String\(Boolean\(planets\) && !planets\.lost\)/);
  assert.match(read("../ui/olympus.css"), /\[data-worlds=true\] \.oly-glass\{background:none/);
});
