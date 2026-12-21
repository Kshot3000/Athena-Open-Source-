// Athena's working orbits. The plinth and its gold core stay on the
// water. Each working track is lifted and inclined in stage pixels.
// The same affine projection drives the SVG, hit tests and navigation.
// Rear and near arcs meet at the two side points of each ring.
// Seat assignment and periods follow goddessRingSeats.

import { ORBITS, orbitPoint, solarHalfHeight, solarOrbits } from "./athena-sphere.mjs";
import { GODDESS_RINGS } from "./goddess-presence.mjs";
import { orbRotationAngle, ORB_ROTATION_PERIOD_MS } from "./orb-rotate.mjs";

export const STAGE_RING_SQUASH = 0.34;
export const STAGE_CENTRE_Y_FRAC = 0.675;
// The composition cap (Kyle's still, corrected 2026-12-07
// 14:19): the outer track's radius never exceeds this fraction
// of the stage width, so the broad tracks spread across the
// water like the still's — about 72% of the stage width across
// at the cap — without ever reaching the columns or the rails.
// Zoom scale still applies after the fit.
export const STAGE_RADIUS_WIDTH_FRAC = 0.36;
// Her head zone on the stage, as fractions of the stage height:
// the approved figure (stage CSS .ob-stage-goddess top 5.5%,
// height 62%) puts her crown at ~5.6% and her shoulder line at
// ~21%; the zone's bottom carries margin past the shoulders.
export const STAGE_HEAD_ZONE = Object.freeze({
  topFrac: 0,
  bottomFrac: 0.26,
  clearancePx: 26,
});
// Track radii as fractions of the plan radius, innermost first —
// seat ring k rides track k. The gold core accent (drawn, still)
// sits inside the inner track at CORE_FRACTION.
export const STAGE_TRACK_FRACTIONS = Object.freeze([0.52, 0.76, 1.0]);
export const STAGE_CORE_FRACTION = 0.3;
const STAGE_DIRECTIONS = Object.freeze([1, -1, 1]);
const TAU = Math.PI * 2;

// At 240 seconds the middle ring has only done 1⅓ turns. Wrapping
// the base angle then teleports every middle seat by a third-turn.
// All three periods coincide after 720 seconds (6, 4 and 3 turns).
const CYCLE_TURNS = 3;
export function stageOrbitAngle({ angle, elapsedMs, stage }) {
  if (!stage.mapAnimated && !stage.staticLayout && Number.isFinite(angle)) return angle;
  return CYCLE_TURNS * orbRotationAngle({
    angle: angle / CYCLE_TURNS, elapsedMs, stage,
    periodMs: ORB_ROTATION_PERIOD_MS * CYCLE_TURNS,
  });
}

// SVG matrix(1 shear 0 stretch 0 offset) preserves horizontal
// reach. The vertical extent of a banked ellipse is hypot(ry, bank).
// Keep a full target clear of her shoulders and the bottom controls.
// On phones the field is tall, so use that space for finger separation.
function orbitPlane(index, radius, ry, centre, height, scale) {
  const axis = height * .565;
  const room = Math.min(axis - height * STAGE_HEAD_ZONE.bottomFrac - STAGE_HEAD_ZONE.clearancePx,
    height - 82 - axis);
  const extent = Math.max(12, Math.min(height * .26, room)) * scale;
  const bank = [.08, -.035, -.15][index] * extent;
  const depth = Math.sqrt((extent * STAGE_TRACK_FRACTIONS[index]) ** 2 - bank ** 2);
  const shear = bank / radius, stretch = depth / ry;
  const offset = axis - shear * centre.x - stretch * centre.y;
  return Object.freeze({ shear, stretch, offset, axis, depth, bank });
}

export function orbitTransform({ plane }) {
  return `matrix(1 ${plane.shear} 0 ${plane.stretch} 0 ${plane.offset})`;
}

const round2 = value => {
  const rounded = Math.round(value * 100) / 100;
  return rounded === 0 ? 0 : rounded;
};

function cleanSize(value, name) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0)
    throw new TypeError(`obelisk ring plan ${name} must be a finite number > 0, got ${String(value)}`);
  return value;
}

// The stage ring plan for one layout: the track stack geometry
// (in stage pixels) and every working id's seat on it.
export function obeliskRingPlan({ width, height, ids, scale = 1 } = {}) {
  cleanSize(width, "width");
  cleanSize(height, "height");
  if (!Array.isArray(ids)) throw new TypeError("obelisk ring plan needs the working id array");
  const seen = new Set();
  for (const id of ids) {
    if (typeof id !== "string" || !id) throw new TypeError("obelisk ring plan ids must be non-empty strings");
    if (seen.has(id)) throw new TypeError(`obelisk ring plan duplicate id ${id}`);
    seen.add(id);
  }
  if (typeof scale !== "number" || !Number.isFinite(scale) || scale <= 0)
    throw new TypeError(`obelisk ring plan scale must be a finite number > 0, got ${String(scale)}`);

  const centre = Object.freeze({ x: round2(width / 2), y: round2(height * STAGE_CENTRE_Y_FRAC) });
  // The composed radius: the largest the stage admits — bounded
  // by the side margins, the water below the tracks, and the head
  // guard above them — and then capped at the still's broad-track
  // composition bound. Zoom scale applies after the fit, exactly
  // like the strand-era layout's scaled offsets.
  const fit = Math.min(
    width / 2 - 28,
    (height - 20 - centre.y) / STAGE_RING_SQUASH,
    (centre.y - height * STAGE_HEAD_ZONE.bottomFrac - STAGE_HEAD_ZONE.clearancePx) / STAGE_RING_SQUASH,
    width * STAGE_RADIUS_WIDTH_FRAC,
  );
  const radius = round2(Math.max(40, fit) * scale);
  const rings = Object.freeze(STAGE_TRACK_FRACTIONS.map((fraction, index) => {
    const trackRadius = round2(radius * fraction);
    const ry = round2(trackRadius * STAGE_RING_SQUASH);
    return Object.freeze({
      index,
      radius: trackRadius,
      ry, plane: orbitPlane(index, trackRadius, ry, centre, height, scale),
      periodMs: GODDESS_RINGS[index].periodMs,
      direction: STAGE_DIRECTIONS[index],
    });
  }));

  const perRing = rings.map(() => []);
  ids.forEach((id, index) => perRing[index % rings.length].push(id));
  const seats = new Map();
  perRing.forEach((ringIds, ringIndex) => {
    // Stagger the three tracks instead of starting in radial rows.
    // In small workspaces give the rear seats a clear line past her
    // shoulders and the near seats room beside the pedestal.
    const count = ringIds.length;
    const start = count <= 2 ? [.24, Math.PI + .5, -.46][ringIndex]
      : count === 3 ? [0, .94, 1.89][ringIndex]
      : (count % 4 === 0 ? Math.PI : 0) / count + [0, -.45, .45][ringIndex] * 4 / count;
    ringIds.forEach((id, position) => {
      const ring = rings[ringIndex];
      seats.set(id, Object.freeze({
        id,
        ring: ringIndex,
        // Start sparse rings on alternating sides, clear of the figure.
        phase: start + (position / count) * TAU,
        periodMs: ring.periodMs,
        direction: ring.direction,
        radius: ring.radius,
        ry: ring.ry,
      }));
    });
  });

  return Object.freeze({
    width, height, centre,
    squash: STAGE_RING_SQUASH,
    radius,
    coreRadius: round2(radius * STAGE_CORE_FRACTION),
    coreRy: round2(radius * STAGE_CORE_FRACTION * STAGE_RING_SQUASH),
    rings,
    seats,
  });
}

// One seat's travelling angle at the renderer's base angle: the
// seat travels its track at its own period and direction while
// the base angle advances at ORB_ROTATION_PERIOD_MS per
// revolution. Point and depth both derive from this one angle so
// they can never disagree.
//
// Lifelike travel (APP-FACE-8-RINGS-ORB-REDESIGN-1, Kyle
// 2026-12-07 13:16: "Dont forget we need live like movements"):
// the raw angle is eased by a gentle twice-per-revolution swell
// — theta + EASE*sin(2*theta) — so an orb breathes faster and
// slower around its ellipse instead of marching like a bead on a
// wire. The swell is monotonic (its derivative stays in
// [1-2*EASE, 1+2*EASE], strictly positive), vanishes at all four
// cardinal points (so the depth split still flips exactly at the
// track extremes), and never moves the point off its track: it
// re-times the travel, it does not re-place it.
// Keep the established seat identities, clock and directions. Only the
// projection changes when the user chooses the spherical instrument.
// The orbs ride their own solar system (ORBITS), outside the gold
// Greek-key hoops, never on them (owner direction, 2026-12-12).
export function universePlan(plan, scale) {
  const { width, height } = plan;
  const orbits = solarOrbits(width, height);
  const radius = Math.max(20, Math.min(width / 2 - 34, (height - 156) / (2 * solarHalfHeight(orbits)))) * scale;
  const centre = Object.freeze({ x: width / 2, y: height / 2 });
  // At rest (especially with reduced motion) a ring crossing must
  // not stack the initial targets. Rotate each group as a unit, keeping
  // order, even spacing, periods and stable IDs intact. Use unit space
  // so zooming and resizing never reshuffle the constellation.
  const seats = new Map(), placed = [];
  // Phases are chosen on the canonical orbits, never the window's shaped
  // view of them, so resizing or rotating a phone keeps every orb's place.
  for (const [index, hoop] of ORBITS.entries()) {
    const group = [...plan.seats.values()].filter(seat => seat.ring === index);
    if (!group.length) continue;
    let phaseOffset = 0, best = -1;
    const samples = plan.seats.size <= 96 ? 48 : 0;
    for (let i=0; i<samples; i++) {
      const offset = TAU * i / (samples * group.length);
      let score = Infinity;
      const batch = [];
      for (const seat of group) {
        const p = orbitPoint(hoop, ringTheta({ ...seat, phase:seat.phase+offset }, 0));
        for (const q of placed) score = Math.min(score, (p.x-q.x)**2 + (p.y-q.y)**2);
        for (const q of batch) score = Math.min(score, (p.x-q.x)**2 + (p.y-q.y)**2);
        batch.push(p);
      }
      if (score > best) { best = score; phaseOffset = offset; }
    }
    for (const seat of group) {
      const next = Object.freeze({ ...seat, phase:seat.phase+phaseOffset,
        radius:radius * hoop.radius, ry:radius * hoop.radius * orbits[index].tilt });
      seats.set(seat.id, next);
      placed.push(orbitPoint(hoop, ringTheta(next, 0)));
    }
  }
  return Object.freeze({ ...plan, universe:true, centre, radius, seats, orbits });
}

export const STAGE_TRAVEL_EASE = 0.06;

function ringTheta(seat, angle) {
  const raw = seat.phase + seat.direction * angle * (ORB_ROTATION_PERIOD_MS / seat.periodMs);
  return raw + STAGE_TRAVEL_EASE * Math.sin(2 * raw);
}

// The seat's eased travelling angle, exported for the renderer:
// the map's float (bob/sway) and depth recede derive from the
// same angle the point and depth use, so the life layer can
// never disagree with the geometry.
export function obeliskRingTheta(plan, seat, angle) {
  checkPointArgs(plan, seat, angle, "theta");
  return ringTheta(seat, angle);
}

function checkPointArgs(plan, seat, angle, what) {
  if (!plan || typeof plan !== "object" || !plan.centre || !(plan.seats instanceof Map))
    throw new TypeError(`obelisk ring ${what} needs a ring plan`);
  if (!seat || typeof seat !== "object" || typeof seat.phase !== "number"
    || typeof seat.radius !== "number" || typeof seat.ry !== "number"
    || typeof seat.periodMs !== "number" || typeof seat.direction !== "number")
    throw new TypeError(`obelisk ring ${what} needs a ring seat`);
  if (typeof angle !== "number" || !Number.isFinite(angle))
    throw new TypeError(`obelisk ring ${what} angle must be a finite number, got ${String(angle)}`);
}

// One seat's point at the renderer's base angle.
export function obeliskRingPoint(plan, seat, angle) {
  checkPointArgs(plan, seat, angle, "point");
  const theta = ringTheta(seat, angle);
  if (plan.universe) {
    const p = orbitPoint(plan.orbits[seat.ring], theta);
    return Object.freeze({ x:plan.centre.x + plan.radius*p.x, y:plan.centre.y + plan.radius*p.y });
  }
  const { axis, bank, depth } = plan.rings[seat.ring].plane;
  const side = Math.cos(theta);
  return Object.freeze({
    x: round2(plan.centre.x + seat.radius * side),
    y: round2(axis + bank * side + depth * Math.sin(theta)),
  });
}

// APP-FACE-8-ORB-Z-1 (Kyle, 2026-12-07 12:43: "Make the orbs
// pass behind her"): which depth layer a seat renders in at the
// base angle. The far half of a track (the arc on the far side
// of the stage, above the inclined diameter) passes BEHIND
// the goddess; the near half rides in front of the pedestal. The
// split is the sign of the same sine that places the point, so
// an orb changes layer exactly at the track's left/right
// extremes — beside her, clear of her body. At the
// exact extreme the orb reads as front (it is beside her, not
// behind her).
export function obeliskRingDepth(plan, seat, angle) {
  checkPointArgs(plan, seat, angle, "depth");
  return Math.sin(ringTheta(seat, angle)) < 0 ? "back" : "front";
}

// The pulse contract for the split tracks
// (APP-FACE-8-RINGS-ORB-REDESIGN-1): the tracks themselves are
// CONTINUOUS now — the dash-fragment look is retired — and each
// ring's rotation reads through one travelling light pulse (a
// short bright comet segment) per ring. Each half arc's pulse
// path carries pathLength STAGE_PULSE_PATH_LENGTH (100), and the
// pulse dash pattern (STAGE_PULSE_SEGMENT on, the rest off) has
// period exactly TWICE that length (200): exactly one comet
// exists per ring, the back half's animation sweeps it across
// the far arc during the first half of the ring's period, and
// the front half — delayed by half a period — carries it across
// the near arc during the second half, so the comet hands off
// seamlessly at both extremes and wraps without a jump. The
// renderer stamps the length on its pulse paths; the
// goddess-rings pins hold the CSS side (dash pattern, keyframe
// travel of exactly one period, per-ring durations and the
// half-period front delays).
export const STAGE_PULSE_PATH_LENGTH = 100;
export const STAGE_PULSE_SEGMENT = 14;
export const STAGE_PULSE_PERIOD_UNITS = 200;

// One half of one track as an SVG path, in stage pixels. The far
// ("back") arc runs from the track's left extreme over the top
// to its right extreme; the near ("front") arc runs from the
// right extreme under the bottom to the left — so following the
// two paths in order walks the whole ellipse in one circulation,
// and the light pulse circulates with it. radius/ry default to the
// ring's own; the gold core passes its core radii instead.
export function obeliskRingArcPath(plan, ring, half, radius = ring?.radius, ry = ring?.ry) {
  if (!plan || typeof plan !== "object" || !plan.centre)
    throw new TypeError("obelisk ring arc needs a ring plan");
  if (!ring || typeof ring !== "object")
    throw new TypeError("obelisk ring arc needs a ring");
  if (half !== "back" && half !== "front")
    throw new TypeError(`obelisk ring arc half must be "back" or "front", got ${String(half)}`);
  for (const [name, value] of [["radius", radius], ["ry", ry]])
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0)
      throw new TypeError(`obelisk ring arc ${name} must be a finite number > 0, got ${String(value)}`);
  const { x, y } = plan.centre;
  const left = round2(x - radius), right = round2(x + radius);
  return half === "back"
    ? `M ${left} ${y} A ${radius} ${ry} 0 0 1 ${right} ${y}`
    : `M ${right} ${y} A ${radius} ${ry} 0 0 1 ${left} ${y}`;
}
