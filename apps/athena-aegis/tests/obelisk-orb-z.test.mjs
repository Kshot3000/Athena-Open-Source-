// APP-FACE-8-ORB-Z-1 (Kyle, 2026-12-07 12:43: "Make the orbs
// pass behind her"; 12:45: premium orbs/rings + the A carved
// into the pedestal), carried into APP-FACE-8-RINGS-ORB-REDESIGN-1
// (13:14 "The rings and orbs need to be better"; 13:16 "live like
// movements"). The depth contract: an orb renders in the back
// layer exactly while its orbit is on its track's far half
// — the same half the point math puts above the track centre —
// and in the front layer on the near half, so it passes behind
// the goddess and returns in front of the pedestal, flipping
// layer only at the track extremes beside her base. The tracks
// split the same way (far arc behind her, near arc in front of
// the pedestal) and are drawn three deep — glow, gradient core,
// travelling pulse. The recede is no longer a binary back-layer
// dim: the map stamps --orb-recede from the sine of the seat's
// eased travelling angle and the orb dims/shrinks continuously
// as it rounds the far arc.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ORB_ROTATION_PERIOD_MS } from "../ui/orb-rotate.mjs";
import {
  STAGE_TRAVEL_EASE,
  obeliskRingPlan, obeliskRingPoint, obeliskRingDepth, obeliskRingArcPath,
  obeliskRingTheta,
} from "../ui/obelisk-rings.mjs";

const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../ui/obelisk.css", import.meta.url), "utf8");
const map = readFileSync(new URL("../ui/obelisk-map.mjs", import.meta.url), "utf8");
const orrery = readFileSync(new URL("../ui/obelisk-orrery.mjs", import.meta.url), "utf8");

const ids = (count) => Array.from({ length: count }, (_, i) => `orb:${i}`);
const plan = obeliskRingPlan({ width: 1166, height: 900, ids: ids(23) });
const seatAt = (phase, extra = {}) => ({
  id: "probe", ring: 0, phase, periodMs: ORB_ROTATION_PERIOD_MS,
  direction: 1, radius: 200, ry: 84, ...extra,
});

test("depth is the far half of the orbit: behind above the centre, in front below it", () => {
  // Cardinal phases at angle 0 (period matched to the base
  // angle, so the seat sits exactly at its phase).
  assert.equal(obeliskRingDepth(plan, seatAt(Math.PI * 1.5), 0), "back",
    "the top of the track is the far arc — the orb must pass behind her");
  assert.equal(obeliskRingDepth(plan, seatAt(Math.PI * 0.5), 0), "front",
    "the bottom of the track is the near arc — the orb rides in front");
  assert.equal(obeliskRingDepth(plan, seatAt(0), 0), "front",
    "the right extreme is beside her base, never behind her");
  assert.equal(obeliskRingDepth(plan, seatAt(Math.PI), 0), "front",
    "the left extreme is beside her base, never behind her");
  // Travel: a front seat carried half a turn lands on the far half.
  assert.equal(obeliskRingDepth(plan, seatAt(Math.PI * 0.25), Math.PI), "back",
    "an orb carried to the far half does not change layer");
  // Counter-rotating seats travel the other way to the same rule.
  assert.equal(obeliskRingDepth(plan, seatAt(Math.PI * 0.25, { direction: -1 }), Math.PI), "back",
    "a counter-rotating orb breaks the depth rule");
});

function diameterAt(seat, point) {
  const { axis, shear } = plan.rings[seat.ring].plane;
  return axis + (point.x - plan.centre.x) * shear;
}

test("depth agrees with the rendered point at every angle", () => {
  for (const angle of [0, 0.3, 1.1, 2.2, 3.3, 4.4, 5.5]) {
    for (const seat of plan.seats.values()) {
      const point = obeliskRingPoint(plan, seat, angle);
      if (Math.abs(point.y - diameterAt(seat, point)) <= 1) continue; // at an extreme: either layer is honest
      const expected = point.y < diameterAt(seat, point) ? "back" : "front";
      assert.equal(obeliskRingDepth(plan, seat, angle), expected,
        `${seat.id} at angle ${angle}: point y=${point.y} vs diameter ${diameterAt(seat, point)} disagrees with its layer`);
    }
  }
});

test("in the designed still (angle 0) the far seats already sit behind her", () => {
  let back = 0, front = 0;
  for (const seat of plan.seats.values()) {
    const depth = obeliskRingDepth(plan, seat, 0);
    if (depth === "back") back++; else front++;
    const point = obeliskRingPoint(plan, seat, 0);
    if (point.y < diameterAt(seat, point) - 1) assert.equal(depth, "back",
      `${seat.id} starts above the centre but renders in front in the still`);
  }
  assert.ok(back > 0 && front > 0, "the still frame shows no depth split at all");
});

test("the split arcs walk the whole ellipse in one circulation", () => {
  const arcPattern = /^M (-?[\d.]+) (-?[\d.]+) A ([\d.]+) ([\d.]+) 0 0 1 (-?[\d.]+) (-?[\d.]+)$/;
  for (const ring of plan.rings) {
    const back = obeliskRingArcPath(plan, ring, "back").match(arcPattern);
    const front = obeliskRingArcPath(plan, ring, "front").match(arcPattern);
    assert.ok(back && front, `track ${ring.index} arc path is malformed`);
    const [, bx1, by, brx, bry, bx2] = back.map(Number);
    const [, fx1, fy, frx, fry, fx2] = front.map(Number);
    assert.equal(by, plan.centre.y, "the far arc does not start at the track's left extreme");
    assert.ok(Math.abs(bx1 - (plan.centre.x - ring.radius)) < 0.011,
      "the far arc does not start at the left extreme");
    assert.ok(Math.abs(bx2 - (plan.centre.x + ring.radius)) < 0.011,
      "the far arc does not end at the right extreme");
    assert.equal(fx1, bx2, "the near arc does not begin where the far arc ends (right extreme)");
    assert.equal(fx2, bx1, "the near arc does not end where the far arc begins (left extreme)");
    assert.equal(fy, by, "the two arcs are not on the same track centre line");
    assert.deepEqual([brx, bry], [frx, fry], "the two arcs are not halves of the same ellipse");
    assert.deepEqual([brx, bry], [ring.radius, ring.ry], "the arcs are not the ring's own ellipse");
  }
  // The gold core splits by the same builder, on its own radii.
  const core = { radius: plan.coreRadius, ry: plan.coreRy };
  assert.ok(obeliskRingArcPath(plan, core, "back")
    .includes(`A ${plan.coreRadius} ${plan.coreRy}`), "the core ring does not split on its own radii");
});

test("the dial draws every track three deep: glow, gradient core, pulse", () => {
  // The redesign's drawing contract (the pulse timing contract
  // itself is pinned in goddess-rings.test.mjs): each track half
  // is a glow underlay, a core line stroked with the dial's own
  // light gradient, and a pulse path — in that paint order.
  assert.ok(/class: `ob-track-glow ob-track-\$\{ring\.index\} \$\{depth\}`/.test(orrery),
    "the dial does not draw a glow underlay per track");
  assert.ok(/class: `ob-track ob-track-\$\{ring\.index\} \$\{depth\}`/.test(orrery),
    "the dial does not draw a core line per track");
  assert.ok(/stroke: `url\(#ob-grad-\$\{half\}\)`/.test(orrery),
    "the core line does not carry its dial's light gradient");
  assert.ok(/trackGradient\("ob-grad-back"/.test(orrery) && /trackGradient\("ob-grad-front"/.test(orrery),
    "the dials do not define their light gradients");
  const glowAt = orrery.indexOf("ob-track-glow");
  const coreAt = orrery.indexOf("ob-track ob-track-");
  const pulseAt = orrery.indexOf("ob-pulse ob-pulse-");
  assert.ok(glowAt > -1 && coreAt > glowAt && pulseAt > coreAt,
    "the track layers do not paint glow under core under pulse");
});

test("travel is eased, and the depth rule rides the same eased angle", () => {
  assert.ok(STAGE_TRAVEL_EASE > 0 && STAGE_TRAVEL_EASE < 0.5,
    "the travel ease must be gentle and keep the travel monotonic");
  // The eased angle vanishes at the cardinal points, so the
  // depth split still flips exactly at the track extremes.
  for (const phase of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    const theta = obeliskRingTheta(plan, seatAt(phase), 0);
    assert.ok(Math.abs(theta - phase) < 1e-9,
      `the eased angle moved the cardinal point ${phase}`);
  }
  // And it genuinely re-times the travel between cardinals.
  const mid = obeliskRingTheta(plan, seatAt(Math.PI / 4), 0);
  assert.ok(Math.abs(mid - Math.PI / 4) > 0.01,
    "the eased angle is the raw angle — the travel is still mechanical");
});

test("malformed depth and arc requests are refused, never guessed", () => {
  assert.throws(() => obeliskRingDepth(plan, seatAt(0), Number.NaN), TypeError);
  assert.throws(() => obeliskRingDepth(null, seatAt(0), 0), TypeError);
  assert.throws(() => obeliskRingArcPath(plan, plan.rings[0], "sideways"), TypeError);
  assert.throws(() => obeliskRingArcPath(plan, null, "back"), TypeError);
});

test("the stage layers stack in depth order", () => {
  const stage = html.match(/<div id="ob-map"[\s\S]*?<div id="ob-list"/);
  assert.ok(stage, "no #ob-map block found");
  const at = (needle) => stage[0].indexOf(needle);
  for (const layer of ["ob-orrery-reflect", "ob-orrery\"", "ob-nodes-back",
    "ob-stage-goddess", "ob-pedestal-wrap", "ob-orrery-front", "ob-projection"]) {
    assert.ok(at(layer) > -1, `the stage lost its ${layer} layer`);
  }
  assert.ok(at("ob-orrery-reflect") < at("ob-orrery\""), "the water mirror is not beneath the back dial");
  assert.ok(at("ob-nodes-back") < at("ob-stage-goddess"),
    "the back orb layer does not paint below the goddess");
  assert.ok(at("ob-stage-goddess") < at("ob-pedestal-wrap"),
    "the pedestal no longer stands in front of her hem");
  assert.ok(at("ob-pedestal-wrap") < at("ob-orrery-front"),
    "the near arcs do not paint in front of the pedestal");
  assert.ok(at("ob-orrery-front") < at("ob-projection"),
    "the front orbs no longer ride above the near arcs");
});

test("the map re-layers each orb by its plan depth, one element per orb", () => {
  assert.ok(/obeliskRingDepth\(layout\.rings, position\.ringSeat, angle\)/.test(map),
    "the map does not derive an orb's layer from the ring plan");
  assert.ok(/depth === "back" \? nodesBack : nodes\)\.appendChild\(button\)/.test(map),
    "the map does not move the orb's own button between the layers");
  assert.ok(/button\.dataset\.depth !== depth/.test(map),
    "the map re-layers on every frame instead of only at crossings");
  assert.ok(/createOrrery\(\s*field\.querySelector\("\.ob-orrery"\),\s*field\.querySelector\("\.ob-orrery-front"\),\s*field\.querySelector\("\.ob-orrery-reflect"\),?\s*\)/.test(map),
    "the dial is not wired to its three depth hosts");
});

test("the finish: near arcs out-light far arcs, orbs recede smoothly, orbs are jewels", () => {
  const width = (cls) => Number(css.match(new RegExp(`\\.ob-track\\.ob-arc-${cls}\\{[^}]*stroke-width:([\\d.]+)`))?.[1]);
  assert.ok(width("front") > width("back"),
    "the near arc is not crisper than the far arc");
  // Brightness now lives in the dials' light gradients: compare
  // the crown (50%) stop of each gradient in the renderer.
  const crown = (name) => {
    const stops = orrery.match(new RegExp(`${name} = \\[([\\s\\S]*?)\\];`))?.[1];
    assert.ok(stops, `no ${name} gradient stops`);
    const hex = stops.match(/\["50%", "#([0-9a-f]{6})"/)?.[1];
    assert.ok(hex, `the ${name} gradient has no crown stop`);
    return [0, 2, 4].reduce((sum, i) => sum + parseInt(hex.slice(i, i + 2), 16), 0);
  };
  assert.ok(crown("FRONT_GRADIENT") > crown("BACK_GRADIENT"),
    "the near arc's gradient crown is not brighter than the far arc's");
  // The recede is continuous, driven by the plan angle: the map
  // stamps --orb-recede from the eased theta's sine, and the orb
  // consumes it as dim + shrink. No binary back-layer filter.
  assert.ok(/obeliskRingTheta\(layout\.rings, position\.ringSeat, angle\)/.test(map),
    "the map does not derive the recede from the ring plan's angle");
  assert.ok(/--orb-recede/.test(map),
    "the map does not stamp the recede on its orbs");
  assert.ok(/\.obelisk \.ob-orb\{[^}]*filter:brightness\(calc\(1 - var\(--orb-recede/.test(css),
    "the orbs do not dim continuously as they recede");
  assert.ok(/\.obelisk \.ob-orb\{[^}]*scale:calc\(1 - var\(--orb-recede/.test(css),
    "the orbs do not shrink slightly as they recede");
  assert.ok(!/\.ob-nodes-back \.ob-orb\{filter/.test(css),
    "the binary back-layer dim is back — the recede must be continuous");
  // The jewel paint: a specular dome over a saturated body with
  // a dark polished edge, the glass layer inside, and a legible
  // glyph that scales with the jewel.
  assert.ok(/\.ob-orb\{[^}]*radial-gradient\(circle at 31% 22%,#ffffff 0%/.test(css),
    "the orbs lost their specular dome");
  assert.ok(/\.ob-orb\{[^}]*color-mix\(in srgb,var\(--orb-color\) 52%,#02060f\) 80%,#02060f 100%\)/.test(css),
    "the orbs lost their deep saturated body and dark edge");
  assert.ok(/\.ob-orb\{[^}]*font-size:calc\(var\(--orb-size,34px\) \* \.44\)/.test(css),
    "the kind glyph does not scale with the jewel");
  assert.ok(/\.ob-orb::before\{[^}]*radial-gradient\(circle at 34% 22%/.test(css),
    "the orbs lost their specular glass layer");
  assert.ok(/\.ob-orb::before\{[^}]*inset 0 0 7px/.test(css),
    "the orbs lost their kind-coloured inner glow");
  // Grounding: contact shadow + vertical water reflection, and
  // the reflection fades as the orb recedes.
  assert.ok(/\.obelisk \.ob-node::before\{[^}]*radial-gradient\(ellipse at center/.test(css),
    "the orbs cast no contact shadow on the water beneath them");
  assert.ok(/\.obelisk \.ob-node::before\{[^}]*linear-gradient\(180deg,color-mix\(in srgb,var\(--orb-color\) 36%/.test(css),
    "the orbs cast no vertical reflection on the water");
  assert.ok(/\.obelisk \.ob-node::before\{[^}]*opacity:calc\(\.6 - var\(--orb-recede/.test(css),
    "the reflection does not fade as its orb recedes");
  assert.ok(/\.ob-node\[data-kind=obelisk\]::before\{display:none\}/.test(css),
    "the invisible hub gained a water reflection");
  assert.ok(/\.ob-reflect-track\{/.test(css) && /\.ob-orrery-reflect \.ob-dial\{filter:blur/.test(css),
    "the track light does not reflect in the water");
  // Breathing is per-orb: the map stamps the offset, the halo
  // and glass cycles consume it.
  assert.ok(/--orb-breath-delay/.test(map),
    "the map does not stamp a per-orb breath offset");
  assert.ok(/\.ob-orb::after\{[^}]*animation-delay:var\(--orb-breath-delay/.test(css)
    || /animation:sol-orb-breath[^}]*animation-delay:var\(--orb-breath-delay/.test(css),
    "the halo breath does not consume the per-orb offset");
});
