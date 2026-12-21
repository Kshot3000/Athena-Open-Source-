import test from "node:test";
import assert from "node:assert/strict";
import { obeliskRingPlan, obeliskRingPoint, obeliskRingTheta, orbitTransform, stageOrbitAngle,
  STAGE_HEAD_ZONE } from "../ui/obelisk-rings.mjs";
import { createLivingMotion, LIVING_LIMITS } from "../ui/goddess-living.mjs";
import { orbStageState } from "../ui/orb-stage.mjs";
import { orbHitTargets, orbHitTest } from "../ui/orb-hit.mjs";
import { stageNodePoint } from "../ui/obelisk-layout.mjs";

const ids = Array.from({ length: 12 }, (_, i) => "file:" + i);

test("inclined SVG tracks, painted positions and taps agree through a complete cycle", () => {
  for (const [width, height] of [[320, 440], [390, 600], [720, 680], [1100, 720], [1600, 900]]) {
    const rings = obeliskRingPlan({ width, height, ids });
    const view = { tx: 32, ty: -18 };
    const nodes = [...rings.seats.values()].map(ringSeat => ({ id: ringSeat.id, ringSeat }));
    for (let frame = 0; frame <= 180; frame++) {
      const angle = frame / 180 * Math.PI * 6;
      const mapNodes = nodes.map(node => stageNodePoint({ rings }, node, angle, view));
      const targets = orbHitTargets({ mapNodes });
      for (const node of mapNodes) {
        const seat = node.ringSeat;
        const theta = obeliskRingTheta(rings, seat, angle);
        const matrix = orbitTransform(rings.rings[seat.ring]).slice(7, -1).split(" ").map(Number);
        const x = rings.centre.x + Math.cos(theta) * seat.radius;
        const y = rings.centre.y + Math.sin(theta) * seat.ry;
        const projected = matrix[1] * x + matrix[3] * y + matrix[5];
        assert.ok(Math.abs(node.x - view.tx - x) < .006);
        assert.ok(Math.abs(node.y - view.ty - projected) < .006);
        assert.ok(projected >= height * STAGE_HEAD_ZONE.bottomFrac + STAGE_HEAD_ZONE.clearancePx - .01);
        assert.ok(projected <= height - 82 + .01);
        assert.equal(orbHitTest(targets, node.x, node.y), node.id);
      }
    }
    assert.ok(rings.rings.every(r => r.plane.axis + Math.abs(r.plane.bank) < rings.centre.y));
  }
});

test("no jump on the 4, 8 or 12 minute boundary, including counter-rotation", () => {
  const stage = orbStageState();
  const plan = obeliskRingPlan({ width: 1200, height: 800, ids });
  for (const elapsedMs of [240000, 480000, 720000]) {
    const angle = stageOrbitAngle({ angle: 0, elapsedMs: elapsedMs - 8, stage });
    const next = stageOrbitAngle({ angle, elapsedMs: 16, stage });
    for (const seat of plan.seats.values()) {
      const a = obeliskRingPoint(plan, seat, angle);
      const b = obeliskRingPoint(plan, seat, next);
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < .5);
    }
    assert.equal(stageOrbitAngle({ angle, elapsedMs, stage: orbStageState({ reducedMotion: true }) }), 0);
    assert.equal(stageOrbitAngle({ angle, elapsedMs, stage: orbStageState({ focusSurface: "inspector" }) }), angle);
  }
});

test("the owl leads Athena toward a focused orb, then both relax without drift", () => {
  const active = createLivingMotion(11), idle = createLivingMotion(11);
  for (let ms = 0; ms <= 10000; ms += 16) {
    const side = ms < 2000 ? 1 : ms < 4000 ? -1 : 0;
    const a = active.sample(ms, "idle", 0, side);
    const b = idle.sample(ms);
    assert.ok(Math.abs(a.head) <= LIVING_LIMITS.headTiltRad);
    assert.ok(Math.abs(a.owl) <= LIVING_LIMITS.owlTurnRad);
    if (ms === 160) assert.ok(a.owl / LIVING_LIMITS.owlTurnRad > a.head / LIVING_LIMITS.headTiltRad);
    if (ms === 1904 || ms === 3904) assert.ok(a.head * side > 0 && a.owl * side > 0);
    if (ms === 10000) assert.ok(Math.abs(a.head - b.head) < .0001 && Math.abs(a.owl - b.owl) < .0001);
  }
  active.pause();
  idle.pause();
  assert.deepEqual(active.sample(300000, "blocked", 0, 1), idle.sample(300000, "blocked"));
});
