import assert from "node:assert/strict";
import test from "node:test";
import { buildOrbGraph } from "../ui/orb-graph.mjs";
import { orbRotatedNodes, orbRotationAngle, ORB_ROTATION_PERIOD_MS } from "../ui/orb-rotate.mjs";
import { orbStageState } from "../ui/orb-stage.mjs";
import { buildOrbView } from "../ui/orb-view.mjs";

const LIVE = orbStageState({}); // visible, focused, map focus, motion allowed
const HELD = orbStageState({ focusSurface: "inspector" });
const HIDDEN = orbStageState({ visibility: "hidden" });
const REDUCED = orbStageState({ reducedMotion: true });

const VIEW = {
  mapNodes: [
    { id: "obelisk", x: 0, y: 0 },
    { id: "east", x: 120, y: 0 },
    { id: "north", x: 0, y: -120 },
  ],
};

test("the angle advances by the elapsed share of one slow revolution", () => {
  assert.equal(ORB_ROTATION_PERIOD_MS, 240_000);
  const quarter = orbRotationAngle({ elapsedMs: ORB_ROTATION_PERIOD_MS / 4, stage: LIVE });
  assert.ok(Math.abs(quarter - Math.PI / 2) < 1e-12);
  const fromOffset = orbRotationAngle({ angle: Math.PI / 2, elapsedMs: ORB_ROTATION_PERIOD_MS / 4, stage: LIVE });
  assert.ok(Math.abs(fromOffset - Math.PI) < 1e-12);
});

test("a full period wraps back to the starting angle", () => {
  const wrapped = orbRotationAngle({ angle: 1, elapsedMs: ORB_ROTATION_PERIOD_MS, stage: LIVE });
  assert.ok(Math.abs(wrapped - 1) < 1e-12);
  const negative = orbRotationAngle({ angle: -Math.PI / 2, elapsedMs: 0, stage: HELD });
  assert.ok(Math.abs(negative - (Math.PI * 3) / 2) < 1e-12);
});

test("a held or hidden map freezes its angle — it never snaps back", () => {
  for (const stage of [HELD, HIDDEN, orbStageState({ windowFocused: false })]) {
    assert.equal(stage.mapAnimated, false);
    assert.equal(orbRotationAngle({ angle: 2.5, elapsedMs: 60_000, stage }), 2.5);
  }
});

test("reduced motion pins the angle to the static layout's zero", () => {
  assert.equal(REDUCED.staticLayout, true);
  assert.equal(orbRotationAngle({ angle: 2.5, elapsedMs: 60_000, stage: REDUCED }), 0);
  assert.equal(orbRotationAngle({ angle: 2.5, elapsedMs: 0, stage: REDUCED }), 0);
});

test("angle zero is the identity rotation and node fields survive", () => {
  const nodes = orbRotatedNodes(VIEW, { angle: 0 });
  assert.deepEqual(nodes, VIEW.mapNodes);
  const tagged = orbRotatedNodes({ mapNodes: [{ id: "a", x: 10, y: 0, kind: "file" }] }, { angle: 0 });
  assert.equal(tagged[0].kind, "file");
});

test("a quarter turn rotates positions about the centre; the centre node stays", () => {
  const nodes = orbRotatedNodes(VIEW, { angle: Math.PI / 2 });
  assert.deepEqual(nodes.map(n => [n.id, n.x, n.y]), [
    ["obelisk", 0, 0],
    ["east", 0, 120],
    ["north", 120, 0],
  ]);
});

test("rotation about a non-origin centre pivots there", () => {
  const nodes = orbRotatedNodes(
    { mapNodes: [{ id: "p", x: 130, y: 20 }] },
    { angle: Math.PI, centre: { x: 120, y: 20 } },
  );
  assert.deepEqual([nodes[0].x, nodes[0].y], [110, 20]);
});

test("a full turn reproduces the unrotated layout exactly", () => {
  const nodes = orbRotatedNodes(VIEW, { angle: Math.PI * 2 });
  assert.deepEqual(nodes, VIEW.mapNodes);
});

test("rotation composes with a real view plan and preserves node order", () => {
  const graph = buildOrbGraph([
    { id: "docs", kind: "folder", name: "Docs" },
    { id: "a.txt", kind: "file", name: "a.txt", parentId: "docs" },
    { id: "qwen", kind: "system", name: "Qwen" },
  ]);
  const view = buildOrbView(graph, { width: 800, height: 600 });
  const angle = orbRotationAngle({ elapsedMs: ORB_ROTATION_PERIOD_MS / 2, stage: LIVE });
  const nodes = orbRotatedNodes(view, { angle });
  assert.deepEqual(nodes.map(n => n.id), view.mapNodes.map(n => n.id));
  const before = new Map(view.mapNodes.map(n => [n.id, n]));
  for (const node of nodes) {
    const src = before.get(node.id);
    // A half turn negates every offset from the origin.
    assert.equal(node.x, Math.round(-src.x * 100) / 100);
    assert.equal(node.y, Math.round(-src.y * 100) / 100);
  }
});

test("malformed angles, stages, elapsed times, and nodes throw", () => {
  assert.throws(() => orbRotationAngle({ stage: LIVE, elapsedMs: -1 }), TypeError);
  assert.throws(() => orbRotationAngle({ stage: LIVE, angle: Number.NaN }), TypeError);
  assert.throws(() => orbRotationAngle({ elapsedMs: 1 }), TypeError);
  assert.throws(() => orbRotationAngle({ stage: { mapAnimated: true }, elapsedMs: 1 }), TypeError);
  assert.throws(() => orbRotationAngle({ stage: LIVE, elapsedMs: 1, periodMs: 0 }), TypeError);
  assert.throws(() => orbRotatedNodes(null), TypeError);
  assert.throws(() => orbRotatedNodes({ mapNodes: [{ id: "x", x: "1", y: 0 }] }), TypeError);
  assert.throws(() => orbRotatedNodes(VIEW, { centre: { x: 0 } }), TypeError);
});
