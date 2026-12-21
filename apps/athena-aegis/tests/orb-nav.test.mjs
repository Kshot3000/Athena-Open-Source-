import { test } from "node:test";
import assert from "node:assert/strict";
import { ORB_DIRECTIONS, orbNavTarget, orbOrreryNavTarget } from "../ui/orb-nav.mjs";
import { buildOrbGraph, layoutOrbGraph, visibleOrbIds } from "../ui/orb-graph.mjs";
import { orbOrreryState } from "../ui/orb-orrery.mjs";
import { orbStageState } from "../ui/orb-stage.mjs";

// A plus-shaped layout around a centre orb at the origin.
const plus = () => new Map([
  ["c", { x: 0, y: 0 }],
  ["n", { x: 0, y: -100 }],
  ["s", { x: 0, y: 100 }],
  ["e", { x: 100, y: 0 }],
  ["w", { x: -100, y: 0 }],
]);

test("each arrow key moves to the orb in that direction", () => {
  const positions = plus();
  assert.equal(orbNavTarget(positions, null, "c", "up").to, "n");
  assert.equal(orbNavTarget(positions, null, "c", "down").to, "s");
  assert.equal(orbNavTarget(positions, null, "c", "right").to, "e");
  assert.equal(orbNavTarget(positions, null, "c", "left").to, "w");
  assert.deepEqual([...ORB_DIRECTIONS], ["up", "down", "left", "right"]);
});

test("the nearest orb in the cone wins over a farther aligned one", () => {
  const positions = plus();
  positions.set("e2", { x: 260, y: 10 });
  const step = orbNavTarget(positions, null, "c", "right");
  assert.equal(step.to, "e");
  assert.equal(step.moved, true);
  assert.equal(orbNavTarget(positions, null, "e", "right").to, "e2");
});

test("an orb outside the 45-degree cone is not chosen", () => {
  const positions = new Map([
    ["c", { x: 0, y: 0 }],
    ["diag", { x: 40, y: -100 }], // mostly above, barely right of centre
  ]);
  const step = orbNavTarget(positions, null, "c", "right");
  assert.equal(step.moved, false);
  assert.equal(step.to, "c"); // focus stays rather than jumping off-axis
  assert.equal(orbNavTarget(positions, null, "c", "up").to, "diag");
});

test("an orb behind the focus is never chosen", () => {
  const positions = plus();
  assert.equal(orbNavTarget(positions, null, "e", "right").moved, false);
  assert.equal(orbNavTarget(positions, null, "e", "left").to, "c");
});

test("hidden orbs are skipped: focus lands on the next visible one", () => {
  const positions = plus();
  positions.set("e2", { x: 260, y: 0 });
  const visible = new Set(["c", "e2"]); // "e" filtered out of the Map
  const step = orbNavTarget(positions, visible, "c", "right");
  assert.equal(step.to, "e2");
});

test("ties break deterministically by score, distance, then id", () => {
  const positions = new Map([
    ["c", { x: 0, y: 0 }],
    ["b-orb", { x: 100, y: -30 }],
    ["a-orb", { x: 100, y: 30 }],
  ]);
  // Both score 130 at the same distance: the lower id wins, every run.
  assert.equal(orbNavTarget(positions, null, "c", "right").to, "a-orb");
});

test("no candidate and unknown current both keep focus where it is", () => {
  const positions = plus();
  const edge = orbNavTarget(positions, null, "n", "up");
  assert.equal(edge.moved, false);
  assert.equal(edge.to, "n");
  const lost = orbNavTarget(positions, null, "ghost", "down");
  assert.equal(lost.moved, false);
  assert.equal(lost.to, "ghost");
});

test("an unknown direction is a programming error, not a stay", () => {
  assert.throws(() => orbNavTarget(plus(), null, "c", "north"), TypeError);
});

test("integration: navigation walks the real deterministic layout", () => {
  const graph = buildOrbGraph([
    { id: "alpha", kind: "folder", name: "Alpha" },
    { id: "bravo", kind: "file", name: "Bravo" },
    { id: "charlie", kind: "file", name: "Charlie" },
    { id: "delta", kind: "system", name: "Delta" },
  ]);
  const positions = layoutOrbGraph(graph);
  const visible = visibleOrbIds(graph);
  // Four depth-1 orbs sit at up / right / down / left of the obelisk.
  assert.equal(orbNavTarget(positions, visible, "obelisk", "up").to, "alpha");
  assert.equal(orbNavTarget(positions, visible, "obelisk", "right").to, "bravo");
  assert.equal(orbNavTarget(positions, visible, "obelisk", "down").to, "charlie");
  assert.equal(orbNavTarget(positions, visible, "obelisk", "left").to, "delta");
  // And back: from the rightmost orb, Left returns to the obelisk.
  assert.equal(orbNavTarget(positions, visible, "bravo", "left").to, "obelisk");
});

test("integration: a kind filter removes filtered orbs from the walk", () => {
  const graph = buildOrbGraph([
    { id: "alpha", kind: "folder", name: "Alpha" },
    { id: "bravo", kind: "file", name: "Bravo" },
    { id: "charlie", kind: "file", name: "Charlie" },
    { id: "delta", kind: "system", name: "Delta" },
  ]);
  const positions = layoutOrbGraph(graph);
  const filesOnly = visibleOrbIds(graph, { kinds: ["file"] });
  // Right of the obelisk among files only: bravo (right) beats charlie
  // (down-right, on the cone edge) on perpendicular offset.
  assert.equal(orbNavTarget(positions, filesOnly, "obelisk", "right").to, "bravo");
  // Up among files only: nothing visible in that cone, focus stays.
  assert.equal(orbNavTarget(positions, filesOnly, "obelisk", "up").moved, false);
});

// --- APP-ORB-4 step 9: the orrery fold ---------------------------------

const ORRERY = {
  core: { id: "obelisk", x: 0, y: 0 },
  orbs: [
    { id: "e1", x: 72, y: 0 },
    { id: "w1", x: -108, y: 0 },
    { id: "f1", x: 0, y: 30.24 },
    { id: "b1", x: 0, y: -45.36 },
  ],
};

test("orrery nav: each arrow key leaves the core for the orbiter in that direction", () => {
  assert.deepEqual(orbOrreryNavTarget(ORRERY, "obelisk", "right"), { from: "obelisk", to: "e1", direction: "right", moved: true });
  assert.equal(orbOrreryNavTarget(ORRERY, "obelisk", "left").to, "w1");
  assert.equal(orbOrreryNavTarget(ORRERY, "obelisk", "down").to, "f1");
  assert.equal(orbOrreryNavTarget(ORRERY, "obelisk", "up").to, "b1");
});

test("orrery nav: elliptical depth reads spatially — the front orbiter is down, the core is its nearest up", () => {
  // f1 rides the front half of its track (below the core on screen);
  // from it, Up reaches the core before the back orbiter beyond it.
  assert.equal(orbOrreryNavTarget(ORRERY, "f1", "up").to, "obelisk");
  assert.equal(orbOrreryNavTarget(ORRERY, "b1", "down").to, "obelisk");
  assert.equal(orbOrreryNavTarget(ORRERY, "e1", "left").to, "obelisk");
});

test("orrery nav: no candidate and unknown current both keep focus where it is", () => {
  const edge = orbOrreryNavTarget(ORRERY, "e1", "right");
  assert.equal(edge.moved, false);
  assert.equal(edge.to, "e1");
  const lost = orbOrreryNavTarget(ORRERY, "ghost", "down");
  assert.equal(lost.moved, false);
  assert.equal(lost.to, "ghost");
  assert.throws(() => orbOrreryNavTarget(ORRERY, "obelisk", "north"), TypeError);
});

test("orrery nav: a coreless orrery walks its orbiters only", () => {
  const plan = { core: null, orbs: ORRERY.orbs };
  // Right from the leftmost orbiter: f1 (score 138.24) beats e1 (180).
  assert.equal(orbOrreryNavTarget(plan, "w1", "right").to, "f1");
  assert.equal(orbOrreryNavTarget({ core: null, orbs: [] }, "w1", "right").moved, false);
});

test("orrery nav: a real plan walks its travelling positions — a denied orb is never a target", () => {
  const plan = orbOrreryState({ nodes: [
    { id: "obelisk", kind: "obelisk", name: "Obelisk" },
    { id: "f1", kind: "file", name: "quarterly.txt" },
    { id: "d1", kind: "folder", name: "docs" },
    { id: "x1", kind: "file", name: "secret-plans.txt", denied: true },
  ], stage: orbStageState({}) });
  // At angle 0 the orbiters sit at phase 0 (inner ring, right of the
  // core) and phase pi (outer ring, left of the core), in plan order.
  assert.equal(orbOrreryNavTarget(plan, "obelisk", "right").to, "f1");
  assert.equal(orbOrreryNavTarget(plan, "obelisk", "left").to, "d1");
  assert.equal(orbOrreryNavTarget(plan, "x1", "right").moved, false);
});

test("orrery nav: duplicates, collisions and malformed positions throw", () => {
  assert.throws(() => orbOrreryNavTarget(null, "obelisk", "right"), TypeError);
  assert.throws(() => orbOrreryNavTarget({ core: null, orbs: [{ id: "a", x: 0, y: 0 }, { id: "a", x: 9, y: 9 }] }, "a", "right"), TypeError);
  assert.throws(() => orbOrreryNavTarget({ core: { id: "a", x: 0, y: 0 }, orbs: [{ id: "a", x: 9, y: 9 }] }, "a", "right"), TypeError);
  assert.throws(() => orbOrreryNavTarget({ core: null, orbs: [{ id: "a", x: Number.NaN, y: 0 }] }, "a", "right"), TypeError);
  assert.throws(() => orbOrreryNavTarget({ core: null, orbs: [{ id: " ", x: 0, y: 0 }] }, "a", "right"), TypeError);
});
