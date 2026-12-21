// APP-FACE-8 stage remodel (Kyle, 2026-12-07): "The Orbs should
// Orbit the rings around Athena not on lines sticking out from
// her" — and the rings EXPAND so the orbs spread out and stay
// easy to click. These pins hold the geometry contract of
// obelisk-rings.mjs: every working orb sits exactly ON one of
// the three inclined tracks around her, the tracks are fitted
// as wide as the stage allows, the head guard holds by
// construction (no track ever reaches her head zone, at any
// stage size), and the periods/directions are the goddess
// plan's own (GODDESS_RINGS).
import { test } from "node:test";
import assert from "node:assert/strict";
import { GODDESS_RINGS } from "../ui/goddess-presence.mjs";
import {
  STAGE_CENTRE_Y_FRAC, STAGE_HEAD_ZONE, STAGE_RADIUS_WIDTH_FRAC,
  STAGE_TRACK_FRACTIONS,
  obeliskRingPlan, obeliskRingPoint,
} from "../ui/obelisk-rings.mjs";
import { buildOrbGraph } from "../ui/orb-graph.mjs";
import { createOrbSession } from "../ui/orb-session.mjs";
import { admittedPickedFiles } from "../ui/obelisk-scope.mjs";
import { obeliskLayout, stageNodePoint } from "../ui/obelisk-layout.mjs";

const ids = (count) => Array.from({ length: count }, (_, i) => `orb:${i}`);
const onEllipse = (plan, ring, point) => {
  const dx = (point.x - plan.centre.x) / ring.radius;
  // Undo the exact SVG transform before testing the original ellipse.
  const { shear, stretch, offset } = ring.plane;
  const dy = ((point.y - shear * point.x - offset) / stretch - plan.centre.y) / ring.ry;
  return dx * dx + dy * dy;
};

test("the plan seats every orb on a track, round-robin like the goddess seats", () => {
  const plan = obeliskRingPlan({ width: 1166, height: 900, ids: ids(23) });
  assert.equal(plan.seats.size, 23);
  for (const [index, id] of ids(23).entries()) {
    assert.equal(plan.seats.get(id)?.ring, index % 3,
      `${id} is not seated round-robin across the ring stack`);
  }
  assert.deepEqual(obeliskRingPlan({ width: 1166, height: 900, ids: ids(23) }), plan,
    "the plan must be deterministic");
});

test("track periods and directions are the goddess plan's own", () => {
  const plan = obeliskRingPlan({ width: 1166, height: 900, ids: ids(3) });
  assert.deepEqual(plan.rings.map((ring) => ring.periodMs),
    GODDESS_RINGS.map((ring) => ring.periodMs));
  assert.deepEqual(plan.rings.map((ring) => ring.direction), [1, -1, 1],
    "neighbours counter-rotate, as the RINGS-1 composition set");
  for (const [index, ring] of plan.rings.entries()) {
    // Track radii are the staged fraction of the plan radius,
    // rounded to the plan's own 2-decimal grid (round2) — the
    // tolerance is that rounding bound (0.01 / radius), not a
    // licence to drift: at the old expanded radius the product
    // happened to land exact, at the still's tighter radius it
    // quantises by half a cent.
    assert.ok(Math.abs(ring.radius / plan.radius - STAGE_TRACK_FRACTIONS[index]) < 0.01 / plan.radius + 1e-9,
      `track ${index} is not at its staged fraction of the outer radius`);
  }
});

test("every seated point lies exactly on its track, at any angle", () => {
  const plan = obeliskRingPlan({ width: 1166, height: 900, ids: ids(23) });
  for (const angle of [0, 0.37, 1.9, Math.PI, 5.8]) {
    for (const seat of plan.seats.values()) {
      const point = obeliskRingPoint(plan, seat, angle);
      const value = onEllipse(plan, plan.rings[seat.ring], point);
      assert.ok(Math.abs(value - 1) < 0.01,
        `${seat.id} at angle ${angle} is off its track (${value})`);
    }
  }
});

test("the tracks run broad across the water, per the gold-standard still", () => {
  // APP-UI-OVERALL-2 (Kyle, 2026-12-07 14:19): this pin REPLACES
  // OVERALL-1's tight-around-the-plinth reading at Kyle's direct
  // verdict ("It still doesnt look like this image exactly") —
  // in his still the rings are BROAD luminous ellipses spreading
  // across the water, the outer track ≈ 70% of the stage width
  // across. The outer radius is capped at
  // STAGE_RADIUS_WIDTH_FRAC of the width, still inside every
  // fit bound and still wide enough to click.
  const plan = obeliskRingPlan({ width: 1166, height: 900, ids: ids(23) });
  assert.ok(plan.radius <= 1166 * STAGE_RADIUS_WIDTH_FRAC + 0.01,
    `the outer track spills past the plinth composition cap (radius ${plan.radius})`);
  assert.ok(plan.radius > 300,
    `the outer track collapsed below a clickable size (radius ${plan.radius})`);
  assert.ok(plan.centre.x + plan.radius <= 1166 - 20,
    "the outer track must stay inside the stage with margin");
  assert.ok(plan.centre.y + plan.rings[2].ry <= 900 - 12,
    "the outer track must stay above the stage floor");
});

test("the head guard holds by construction at every stage size", () => {
  for (const [width, height] of [[1440, 900], [1166, 900], [1024, 768], [800, 600], [412, 620]]) {
    const plan = obeliskRingPlan({ width, height, ids: ids(23) });
    const headFloor = STAGE_HEAD_ZONE.bottomFrac * height;
    for (const ring of plan.rings) {
      assert.ok(plan.centre.y - ring.ry > headFloor,
        `${width}x${height}: track ${ring.index} top ${plan.centre.y - ring.ry} enters the head zone (${headFloor})`);
    }
    // And no seated orb can ever ride above the shoulder line:
    // the highest point of the outermost track is its top.
    assert.ok(plan.centre.y - plan.rings[2].ry >= headFloor + STAGE_HEAD_ZONE.clearancePx - 1,
      `${width}x${height}: the outer track does not clear the head zone by the margin`);
  }
});

test("the track centre sits at her base, and zoom scales the tracks", () => {
  const plan = obeliskRingPlan({ width: 1000, height: 800, ids: ids(4) });
  assert.equal(plan.centre.y, Math.round(STAGE_CENTRE_Y_FRAC * 800));
  const zoomed = obeliskRingPlan({ width: 1000, height: 800, ids: ids(4), scale: 1.5 });
  assert.ok(Math.abs(zoomed.radius - plan.radius * 1.5) < 1.01,
    "zoom must scale the tracks around her base");
});

test("malformed plans are refused, never guessed", () => {
  assert.throws(() => obeliskRingPlan({ width: 0, height: 800, ids: ids(2) }), TypeError);
  assert.throws(() => obeliskRingPlan({ width: 800, height: 800, ids: "nope" }), TypeError);
  assert.throws(() => obeliskRingPlan({ width: 800, height: 800, ids: ["a", 7] }), TypeError);
});

test("the layout seats working nodes on the tracks and the hub at the centre", () => {
  const picked = Array.from({ length: 20 }, (_, i) => ({
    name: `Tide ${i}.txt`, webkitRelativePath: `Studio/Atlas/Tide ${i}.txt`,
  }));
  const graph = buildOrbGraph(admittedPickedFiles(picked, {}).items);
  const view = obeliskLayout(graph, createOrbSession(), { width: 1166, height: 900 });
  assert.ok(view.rings, "the layout carries no ring plan");
  const hub = view.nodes.find((node) => node.kind === "obelisk");
  assert.deepEqual({ x: hub.x, y: hub.y }, view.rings.centre,
    "the hub sits at the track centre (its invisible hit area)");
  for (const node of view.nodes) {
    if (node.kind === "obelisk") continue;
    assert.ok(node.ringSeat, `${node.id} has no ring seat`);
    const value = onEllipse(view.rings, view.rings.rings[node.ringSeat.ring], node);
    assert.ok(Math.abs(value - 1) < 0.01, `${node.id} is not on its track (${value})`);
    for (const angle of [0.5, 2.4]) {
      const moved = stageNodePoint(view, node, angle);
      const along = onEllipse(view.rings, view.rings.rings[node.ringSeat.ring], moved);
      assert.ok(Math.abs(along - 1) < 0.01,
        `${node.id} leaves its track while orbiting (${along})`);
    }
  }
});
