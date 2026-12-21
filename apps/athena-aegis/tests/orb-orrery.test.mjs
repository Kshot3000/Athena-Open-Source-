import assert from "node:assert/strict";
import test from "node:test";
import { ORB_AEGIS_RED, ORB_ATHENA_GOLD, orbKindStyle } from "../ui/orb-palette.mjs";
import {
  ORRERY_PEDESTAL, ORRERY_RINGS, ORRERY_SQUASH, ORRERY_WATER_HEX,
  orbOrreryPoint, orbOrreryState,
} from "../ui/orb-orrery.mjs";
import { ORB_ROTATION_PERIOD_MS } from "../ui/orb-rotate.mjs";
import { orbStageState } from "../ui/orb-stage.mjs";

const LIVE = orbStageState({});
const HELD = orbStageState({ focusSurface: "inspector" });
const REDUCED = orbStageState({ reducedMotion: true });

const NODES = [
  { id: "obelisk", kind: "obelisk", name: "Athena" },
  { id: "a.txt", kind: "file", name: "a.txt" },
  { id: "docs", kind: "folder", name: "Docs" },
  { id: "qwen", kind: "system", name: "Qwen" },
  { id: "notes", kind: "note", name: "Notes" },
];

test("rings are concentric: gold core first, pale water-cyan outer rings, never red", () => {
  assert.equal(ORRERY_RINGS[0].hex, ORB_ATHENA_GOLD);
  assert.equal(ORRERY_RINGS[0].role, "core");
  for (const ring of ORRERY_RINGS.slice(1)) {
    assert.equal(ring.hex, ORRERY_WATER_HEX);
    assert.equal(ring.role, "orbit");
  }
  assert.ok(ORRERY_RINGS.every(ring => ring.hex !== ORB_AEGIS_RED));
  const radii = ORRERY_RINGS.map(r => r.rx);
  assert.deepEqual(radii, [...radii].sort((a, b) => a - b));
});

test("every track is an ellipse squashed by ORRERY_SQUASH and points lie on it", () => {
  for (const ring of ORRERY_RINGS) assert.equal(ring.ry, Math.round(ring.rx * ORRERY_SQUASH * 100) / 100);
  assert.ok(ORRERY_SQUASH > 0 && ORRERY_SQUASH < 1);
  const ring = ORRERY_RINGS[2];
  for (const theta of [0, 0.7, Math.PI / 2, 2.4, Math.PI, 5.1]) {
    const p = orbOrreryPoint(ring, theta, { x: 10, y: 20 });
    const v = ((p.x - 10) / ring.rx) ** 2 + ((p.y - 20) / ring.ry) ** 2;
    assert.ok(Math.abs(v - 1) < 0.02, `theta ${theta}: ${v}`);
    assert.equal(p.front, Math.sin(theta) >= 0);
  }
});

test("the obelisk is the core at the centre and never orbits", () => {
  const state = orbOrreryState({ nodes: NODES, stage: LIVE });
  assert.equal(state.core.id, "obelisk");
  assert.equal(state.core.hex, ORB_ATHENA_GOLD);
  assert.deepEqual([state.core.x, state.core.y], [0, 0]);
  assert.ok(!state.orbs.some(o => o.id === "obelisk"));
  assert.deepEqual(state.orbs.map(o => o.id), ["a.txt", "docs", "qwen", "notes"]);
});

test("orbiters carry their palette style verbatim and alternate the orbit rings", () => {
  const state = orbOrreryState({ nodes: NODES, stage: LIVE });
  for (const orb of state.orbs) {
    const style = orbKindStyle(orb.kind);
    assert.equal(orb.hex, style.hex);
    assert.equal(orb.icon, style.icon);
    assert.equal(orb.label, style.label);
    assert.notEqual(orb.hex, ORB_AEGIS_RED);
  }
  assert.deepEqual(state.orbs.map(o => o.ringId), ["inner", "outer", "inner", "outer"]);
  // Phases spread evenly over the full circle, in caller order.
  assert.deepEqual(state.orbs.map(o => o.phase), [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]);
});

test("orbs travel under stage rules: advance live, freeze held, pin to zero reduced", () => {
  const quarter = ORB_ROTATION_PERIOD_MS / 4;
  const moved = orbOrreryState({ nodes: NODES, stage: LIVE, elapsedMs: quarter });
  assert.ok(Math.abs(moved.angle - Math.PI / 2) < 1e-12);
  assert.equal(moved.rotating, true);
  // Phase-0 orb started at (rx, 0) on the inner ring; a quarter turn
  // takes it to the front of the ellipse at (0, ry).
  assert.deepEqual([moved.orbs[0].x, moved.orbs[0].y], [0, ORRERY_RINGS[1].ry]);
  assert.equal(moved.orbs[0].front, true);

  const held = orbOrreryState({ nodes: NODES, stage: HELD, angle: 1.25, elapsedMs: quarter });
  assert.equal(held.angle, 1.25);
  assert.equal(held.rotating, false);

  const reduced = orbOrreryState({ nodes: NODES, stage: REDUCED, angle: 1.25, elapsedMs: quarter });
  assert.equal(reduced.angle, 0);
  assert.equal(reduced.rotating, false);
  const still = orbOrreryState({ nodes: NODES, stage: LIVE });
  assert.deepEqual(reduced.orbs, still.orbs);
});

test("a full period reproduces the starting plan exactly", () => {
  const start = orbOrreryState({ nodes: NODES, stage: LIVE });
  const turned = orbOrreryState({ nodes: NODES, stage: LIVE, elapsedMs: ORB_ROTATION_PERIOD_MS });
  assert.deepEqual(turned.orbs, start.orbs);
});

test("a denied orb appears nowhere in the plan — no position, no name", () => {
  const nodes = [...NODES, { id: "secret.txt", kind: "file", name: "secret.txt", denied: true }];
  const state = orbOrreryState({ nodes, stage: LIVE });
  assert.equal(state.orbs.length, 4);
  assert.ok(!JSON.stringify(state).includes("secret.txt"));
});

test("the pedestal is the resting form: white marble, gold meander, dark water", () => {
  const state = orbOrreryState({ nodes: NODES, stage: LIVE });
  assert.deepEqual(state.pedestal, ORRERY_PEDESTAL);
  assert.equal(state.pedestal.material, "white-marble");
  assert.equal(state.pedestal.trim, "gold-meander");
  assert.equal(state.pedestal.trimHex, ORB_ATHENA_GOLD);
  assert.equal(state.pedestal.surface, "dark-water");
});

test("no obelisk in the set means a null core, and the plan is frozen end to end", () => {
  const state = orbOrreryState({ nodes: NODES.slice(1), stage: LIVE, centre: { x: 5, y: 6 } });
  assert.equal(state.core, null);
  assert.ok(Object.isFrozen(state) && Object.isFrozen(state.orbs) && Object.isFrozen(state.orbs[0]));
  assert.ok(state.orbs.every(o => Number.isFinite(o.x) && Number.isFinite(o.y)));
});

test("malformed nodes, kinds, stages, and centres throw; inputs are not mutated", () => {
  const snapshot = JSON.stringify(NODES);
  assert.throws(() => orbOrreryState({ nodes: NODES }), TypeError);
  assert.throws(() => orbOrreryState({ nodes: "nope", stage: LIVE }), TypeError);
  assert.throws(() => orbOrreryState({ nodes: [{ id: "x", kind: "planet" }], stage: LIVE }), TypeError);
  assert.throws(() => orbOrreryState({ nodes: [...NODES, NODES[1]], stage: LIVE }), TypeError);
  assert.throws(() => orbOrreryState({ nodes: NODES, stage: LIVE, centre: { x: 0 } }), TypeError);
  assert.throws(() => orbOrreryPoint({ rx: 1, ry: 1 }, 0), TypeError);
  orbOrreryState({ nodes: NODES, stage: LIVE, elapsedMs: 1000 });
  assert.equal(JSON.stringify(NODES), snapshot);
});
