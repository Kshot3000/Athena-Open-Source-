import assert from "node:assert/strict";
import test from "node:test";

import { projectObeliskNodes, stageNodePoint } from "../ui/obelisk-layout.mjs";
import { obeliskRingPlan, obeliskRingPoint } from "../ui/obelisk-rings.mjs";

// obelisk-layout is the stage's position authority: buttons, the
// pointer hit test and keyboard navigation all read node positions
// through stageNodePoint / projectObeliskNodes so they can never
// disagree. The integration and rings suites exercise these helpers
// on happy paths through a full layout; these pins cover the
// helpers directly — their argument guards, the non-seat fallback,
// and the projection arithmetic itself.

test("stageNodePoint refuses a missing or non-object layout", () => {
  const node = { id: "a", x: 10, y: 20 };
  for (const bad of [null, undefined, "layout", 42]) {
    assert.throws(() => stageNodePoint(bad, node, 0), TypeError, String(bad));
  }
});

test("stageNodePoint refuses a missing or non-object node", () => {
  const layout = { rings: null };
  for (const bad of [null, undefined, "node", 42]) {
    assert.throws(() => stageNodePoint(layout, bad, 0), TypeError, String(bad));
  }
});

test("an unseated node keeps its resting position, translated by the viewport", () => {
  const layout = { rings: null };
  const node = { id: "hub", kind: "obelisk", x: 100, y: 50 };
  const moved = stageNodePoint(layout, node, 0.9, { tx: 12, ty: -7 });
  assert.deepEqual({ x: moved.x, y: moved.y }, { x: 112, y: 43 });
  assert.equal(moved.id, "hub");
  assert.equal(moved.kind, "obelisk");
});

test("stageNodePoint defaults to a zero viewport and never mutates its node", () => {
  const node = { id: "a", x: 30, y: 40 };
  const out = stageNodePoint({ rings: null }, node, 0);
  assert.deepEqual({ x: out.x, y: out.y }, { x: 30, y: 40 });
  assert.notEqual(out, node);
  assert.deepEqual(node, { id: "a", x: 30, y: 40 });
});

test("a seat without a ring plan falls back to the resting position", () => {
  const node = { id: "a", x: 5, y: 6, ringSeat: { ring: 0 } };
  const out = stageNodePoint({ rings: null }, node, 1.2, { tx: 1, ty: 2 });
  assert.deepEqual({ x: out.x, y: out.y }, { x: 6, y: 8 });
});

test("a seated node rides exactly its ring point, plus the viewport", () => {
  const plan = obeliskRingPlan({ width: 1000, height: 800, ids: ["a", "b"] });
  const seat = plan.seats.get("a");
  const node = { id: "a", x: 0, y: 0, ringSeat: seat };
  for (const angle of [0, 0.7, 2.9]) {
    const point = obeliskRingPoint(plan, seat, angle);
    const out = stageNodePoint({ rings: plan }, node, angle, { tx: 3, ty: -4 });
    assert.deepEqual({ x: out.x, y: out.y }, { x: point.x + 3, y: point.y - 4 });
  }
  const start = stageNodePoint({ rings: plan }, node, 0);
  const later = stageNodePoint({ rings: plan }, node, 0.7);
  assert.notDeepEqual({ x: start.x, y: start.y }, { x: later.x, y: later.y },
    "a seated node must actually travel its track as the angle advances");
});

test("projectObeliskNodes at angle 0 only squashes Y toward the centre", () => {
  const centre = { x: 200, y: 100 };
  const [out] = projectObeliskNodes([{ id: "a", x: 300, y: 200 }], centre, { tx: 0, ty: 0 }, 0);
  assert.equal(out.x, 300);
  assert.ok(Math.abs(out.y - (100 + 100 * 0.86)) < 1e-9, `y squash wrong: ${out.y}`);
});

test("projectObeliskNodes applies the viewport after the projection", () => {
  const centre = { x: 200, y: 100 };
  const [out] = projectObeliskNodes([{ id: "a", x: 300, y: 200 }], centre, { tx: 10, ty: -5 }, 0);
  assert.equal(out.x, 310);
  assert.ok(Math.abs(out.y - (100 - 5 + 100 * 0.86)) < 1e-9, `y wrong: ${out.y}`);
});

test("the centre node is a fixed point of the projection at any angle", () => {
  const centre = { x: 200, y: 100 };
  for (const angle of [0, 1.1, Math.PI, -2.3]) {
    const [out] = projectObeliskNodes([{ id: "c", x: 200, y: 100 }], centre, { tx: 4, ty: 6 }, angle);
    assert.deepEqual({ x: out.x, y: out.y }, { x: 204, y: 106 }, `angle ${angle}`);
  }
});

test("a quarter turn moves a right-of-centre point below centre, Y-squashed", () => {
  const centre = { x: 200, y: 100 };
  const [out] = projectObeliskNodes([{ id: "a", x: 300, y: 100 }], centre, { tx: 0, ty: 0 }, Math.PI / 2);
  assert.ok(Math.abs(out.x - 200) < 1e-9, `x wrong: ${out.x}`);
  assert.ok(Math.abs(out.y - (100 + 100 * 0.86)) < 1e-9, `y wrong: ${out.y}`);
});

test("projectObeliskNodes returns new objects, leaves inputs untouched, and maps empty to empty", () => {
  const nodes = [{ id: "a", x: 1, y: 2 }, { id: "b", x: 3, y: 4 }];
  const out = projectObeliskNodes(nodes, { x: 0, y: 0 }, { tx: 0, ty: 0 }, 0.5);
  assert.notEqual(out[0], nodes[0]);
  assert.deepEqual(nodes, [{ id: "a", x: 1, y: 2 }, { id: "b", x: 3, y: 4 }]);
  assert.deepEqual(projectObeliskNodes([], { x: 0, y: 0 }, { tx: 0, ty: 0 }, 0.5), []);
});
