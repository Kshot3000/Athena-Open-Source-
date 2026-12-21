// Athena Obelisk — holographic orrery presence (APP-ORB-4, step 1,
// pure-logic layer; council/board.json APP-ORB-4). No DOM, no clock:
// given the stage state and the workspace nodes, this module
// produces the ONE orrery plan both platforms render — the floating
// presence/launcher in its resting form, per Kyle's 2026-11-30
// reference: "concentric glowing rings (gold core, pale water-cyan
// outer rings) with small category orbs travelling elliptical orbit
// tracks, hovering over a white marble Greek pedestal with gold
// meander trim, dark water with golden light beneath."
//
// Design rules pinned here (APP-ORB-4):
// - Orbit tracks are the elliptical variant of orb-rotate: the
//   travelling angle is orbRotationAngle itself, so the orrery obeys
//   orb-stage exactly like the constellation and the presence ring —
//   it advances only while the stage animates, freezes (never snaps
//   back) under inspector/reading/review focus, blur, or hidden, and
//   pins to 0 under reduced motion.
// - An ellipse, not a circle: every track's vertical radius is
//   ORRERY_SQUASH of its horizontal radius, so orbs pass in front of
//   and behind the core (the `front` flag tells the renderer which
//   half of the track an orb is on) instead of circling flatly.
// - Orbiting orbs use orb-palette kinds ONLY: each orbiter carries
//   its kind's palette style verbatim. The reference video's red
//   planets are decoration there — in Athena red is Aegis-only and
//   never a kind colour, so no ring and no orbiter is ever red.
// - Gold stays dominant: the core ring is Athena gold and the core
//   itself is the obelisk (Athena's medallion anchor). The outer
//   rings are BRIGHT CYAN (#5FE8FF) — Kyle's approved launch stills
//   (APP-FACE-8-FIGURE-1, 2026-12-07) carry vivid cyan rings around
//   the pedestal base, superseding the earlier pale-blue family for
//   the orrery tracks specifically; the selection outline keeps its
//   own pale-blue twin in orb-palette.
// - The obelisk never orbits: it is the core the tracks surround.
//   A denied orb never appears at all — no position, no count, and
//   its name is nowhere in the plan (construction, not filtering),
//   matching orb-links / orb-labels denial discipline.
// - The pedestal is the launcher's resting form factor: white
//   marble, gold meander trim, over dark water. It is a descriptor
//   the renderer draws, never a node, and it carries no state.
// - Malformed stages, nodes, kinds, or centres throw: an orrery
//   that guesses would misplace or miscolour what it shows.

import { ORB_ATHENA_GOLD, orbKindStyle } from "./orb-palette.mjs";
import { orbRotationAngle } from "./orb-rotate.mjs";

export const ORRERY_WATER_HEX = "#5FE8FF";
export const ORRERY_SQUASH = 0.42;

const round2 = value => {
  const rounded = Math.round(value * 100) / 100;
  return rounded === 0 ? 0 : rounded;
};

// Concentric rings, innermost first: the gold core ring, then the
// bright-cyan outer rings at falling opacity. Radii are in the
// same layout units as orb-view; ry is always rx * ORRERY_SQUASH.
export const ORRERY_RINGS = Object.freeze([
  Object.freeze({ id: "core", role: "core", rx: 36, ry: round2(36 * ORRERY_SQUASH), hex: ORB_ATHENA_GOLD, opacity: 1 }),
  Object.freeze({ id: "inner", role: "orbit", rx: 72, ry: round2(72 * ORRERY_SQUASH), hex: ORRERY_WATER_HEX, opacity: 0.75 }),
  Object.freeze({ id: "outer", role: "orbit", rx: 108, ry: round2(108 * ORRERY_SQUASH), hex: ORRERY_WATER_HEX, opacity: 0.5 }),
]);

const ORBIT_RINGS = Object.freeze(ORRERY_RINGS.filter(ring => ring.role === "orbit"));

// The pedestal the orrery hovers over in its resting (launcher)
// form: white marble, gold meander trim, dark water beneath.
export const ORRERY_PEDESTAL = Object.freeze({
  form: "pedestal",
  material: "white-marble",
  trim: "gold-meander",
  trimHex: ORB_ATHENA_GOLD,
  surface: "dark-water",
});

const TAU = Math.PI * 2;

function cleanStage(stage) {
  if (!stage || typeof stage !== "object")
    throw new TypeError("orb orrery needs an orb stage state");
  if (typeof stage.mapAnimated !== "boolean" || typeof stage.staticLayout !== "boolean")
    throw new TypeError("orb orrery stage must carry boolean mapAnimated and staticLayout");
  return stage;
}

function cleanCentre(centre) {
  if (!centre || typeof centre !== "object")
    throw new TypeError("orb orrery centre must be an {x, y} point");
  for (const key of ["x", "y"]) {
    if (typeof centre[key] !== "number" || !Number.isFinite(centre[key]))
      throw new TypeError(`orb orrery centre.${key} is not a finite number`);
  }
  return centre;
}

function cleanNodes(nodes) {
  if (!Array.isArray(nodes)) throw new TypeError("orb orrery needs an array of nodes");
  const seen = new Set();
  for (const [index, node] of nodes.entries()) {
    if (!node || typeof node !== "object") throw new TypeError(`orb orrery node ${index} is not an object`);
    if (typeof node.id !== "string" || !node.id.trim()) throw new TypeError(`orb orrery node ${index} has no usable id`);
    if (seen.has(node.id)) throw new TypeError(`orb orrery duplicate node id ${node.id}`);
    seen.add(node.id);
    orbKindStyle(node.kind);
    if (node.denied !== undefined && typeof node.denied !== "boolean")
      throw new TypeError(`orb orrery node ${node.id}.denied must be a boolean`);
  }
  return nodes;
}

// A point on one ring's elliptical track at travelling angle theta.
export function orbOrreryPoint(ring, theta, centre = { x: 0, y: 0 }) {
  if (!ring || !ORRERY_RINGS.includes(ring))
    throw new TypeError("orb orrery point needs one of the ORRERY_RINGS");
  if (typeof theta !== "number" || !Number.isFinite(theta))
    throw new TypeError(`orb orrery theta must be a finite number, got ${String(theta)}`);
  const pivot = cleanCentre(centre);
  return Object.freeze({
    x: round2(pivot.x + ring.rx * Math.cos(theta)),
    y: round2(pivot.y + ring.ry * Math.sin(theta)),
    front: Math.sin(theta) >= 0,
  });
}

// The orrery plan: the rings, the core (the obelisk node, styled by
// the palette, or null when no obelisk is in the node set), the
// orbiting category orbs on their elliptical tracks, and the
// pedestal descriptor. Orbiters keep caller order, alternate the
// orbit rings in that order, and are spread evenly in phase over
// the full circle so no two share a starting point. The travelling
// angle is orb-rotate's, advanced from the caller's accumulated
// angle by the caller's elapsed time under stage rules. Returns a
// frozen object; inputs are never mutated.
export function orbOrreryState({ nodes, stage, angle = 0, elapsedMs = 0, centre = { x: 0, y: 0 } } = {}) {
  cleanStage(stage);
  const pivot = cleanCentre(centre);
  const list = cleanNodes(nodes);
  const travelling = orbRotationAngle({ angle, elapsedMs, stage });

  const coreNode = list.find(node => node.kind === "obelisk") ?? null;
  const core = coreNode
    ? Object.freeze({ id: coreNode.id, ...orbKindStyle("obelisk"), x: pivot.x, y: pivot.y })
    : null;

  const orbiters = list.filter(node => node.kind !== "obelisk" && node.denied !== true);
  const orbs = orbiters.map((node, index) => {
    const ring = ORBIT_RINGS[index % ORBIT_RINGS.length];
    const phase = orbiters.length ? (index / orbiters.length) * TAU : 0;
    const theta = travelling + phase;
    const point = orbOrreryPoint(ring, theta, pivot);
    const style = orbKindStyle(node.kind);
    return Object.freeze({
      id: node.id,
      kind: style.kind,
      colorName: style.colorName,
      hex: style.hex,
      icon: style.icon,
      label: style.label,
      ringId: ring.id,
      phase,
      x: point.x,
      y: point.y,
      front: point.front,
    });
  });

  return Object.freeze({
    angle: travelling,
    rotating: stage.mapAnimated === true && !stage.staticLayout,
    rings: ORRERY_RINGS,
    core,
    orbs: Object.freeze(orbs),
    pedestal: ORRERY_PEDESTAL,
  });
}
