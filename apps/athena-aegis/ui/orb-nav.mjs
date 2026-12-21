// Athena Obelisk — arrow-key spatial navigation (APP-ORB-1, step 10 of
// council/reviews/design_orb_files.md, pure-logic layer). No DOM: given
// the deterministic layout positions (orb-graph.mjs layoutOrbGraph) and
// the shared visible set (visibleOrbIds), this module decides which
// visible orb an arrow key moves focus to — so Windows and Android
// render the SAME focus walk over the SAME map.
//
// Design rules pinned here:
// - Design: "Use arrow keys to move among nearby visible items, Enter
//   to inspect, and Escape to dismiss" — this module owns only the
//   arrow-key decision; Enter/inspect is orb-view/orb-actions and
//   Escape is orb-dismiss.mjs.
// - Movement is spatial, not list order: the target is the nearest
//   visible orb inside a 45-degree cone around the pressed direction
//   (screen coordinates: y grows downward, so "up" is negative dy).
//   An orb behind the focus or far off-axis is never chosen.
// - Only VISIBLE orbs are targets: a kind/search filter or a collapsed
//   cluster can hide an orb from the Map, and focus must never land
//   on something the user cannot see.
// - Scoring is deterministic: lowest (primary-axis distance +
//   perpendicular offset) wins, then lowest straight-line distance,
//   then lowest id — same layout in, same target out, every platform.
// - No candidate in the cone means focus STAYS (no wrap-around, no
//   jump across the map): the result reports moved=false with the
//   current id as the target.
//
// The orrery presence (APP-ORB-4) gets its arrow-key decision
// through orbOrreryNavTarget below: the same cone walk over the
// orrery plan's travelling positions — the core at the centre and
// every orbiter where its elliptical track currently puts it — so
// an orbiter in front of the core (front half of its track, lower
// on screen) is "down" from the core exactly as the renderer draws
// it. The orrery plan omits denied orbs by construction, so every
// part in the plan is a legitimate target and nothing hidden can
// receive focus; the decision itself is orbNavTarget unchanged.

export const ORB_DIRECTIONS = Object.freeze(["up", "down", "left", "right"]);

const AXIS = Object.freeze({
  right: Object.freeze({ primary: p => p.x, perpendicular: p => p.y, sign: 1 }),
  left: Object.freeze({ primary: p => p.x, perpendicular: p => p.y, sign: -1 }),
  down: Object.freeze({ primary: p => p.y, perpendicular: p => p.x, sign: 1 }),
  up: Object.freeze({ primary: p => p.y, perpendicular: p => p.x, sign: -1 }),
});

// positions: Map<id, {x, y}> from layoutOrbGraph. visibleIds: a Set (or
// array) of ids from visibleOrbIds, or null for "every positioned orb".
export function orbNavTarget(positions, visibleIds, currentId, direction) {
  if (!ORB_DIRECTIONS.includes(direction)) {
    throw new TypeError(`orb nav: unknown direction ${String(direction)}`);
  }
  const stay = Object.freeze({ from: currentId ?? null, to: currentId ?? null, direction, moved: false });
  const current = positions.get(currentId);
  if (!current) return stay;
  const visible = visibleIds === null || visibleIds === undefined ? null : new Set(visibleIds);
  if (visible && !visible.has(currentId)) return stay;
  const axis = AXIS[direction];
  let best = null;
  for (const [id, point] of positions) {
    if (id === currentId) continue;
    if (visible && !visible.has(id)) continue;
    const primary = (axis.primary(point) - axis.primary(current)) * axis.sign;
    if (primary <= 0) continue; // behind the focus on this axis
    const perpendicular = Math.abs(axis.perpendicular(point) - axis.perpendicular(current));
    if (perpendicular > primary) continue; // outside the 45-degree cone
    const score = primary + perpendicular;
    const distance = Math.hypot(point.x - current.x, point.y - current.y);
    if (
      best === null ||
      score < best.score ||
      (score === best.score && (distance < best.distance || (distance === best.distance && id < best.id)))
    ) {
      best = { id, score, distance };
    }
  }
  if (best === null) return stay;
  return Object.freeze({ from: currentId, to: best.id, direction, moved: true });
}

function cleanOrreryPoint(part, index, field, seen) {
  if (!part || typeof part !== "object") throw new TypeError(`orb orrery nav ${field} ${index} is not an object`);
  if (typeof part.id !== "string" || !part.id.trim()) throw new TypeError(`orb orrery nav ${field} ${index} has no usable id`);
  for (const key of ["x", "y"]) {
    if (typeof part[key] !== "number" || !Number.isFinite(part[key]))
      throw new TypeError(`orb orrery nav ${field} ${part.id}.${key} is not a finite number`);
  }
  if (seen.has(part.id)) throw new TypeError(`orb orrery nav ${field} ${part.id} is duplicated`);
  seen.add(part.id);
  return part;
}

// The arrow-key decision for one orrery frame (orb-orrery's plan):
// positions are the core (when the plan has one) at the centre and
// every orbiter at its travelling position, and the walk is
// orbNavTarget over exactly those positions — 45-degree cone,
// nearest wins, no candidate means focus stays, an unknown current
// id stays put. Duplicate orbiter ids, a core id colliding with an
// orbiter, and malformed positions throw.
export function orbOrreryNavTarget(orrery, currentId, direction) {
  if (!orrery || typeof orrery !== "object" || Array.isArray(orrery))
    throw new TypeError("orb orrery nav needs an orrery plan");
  if (!Array.isArray(orrery.orbs)) throw new TypeError("orb orrery nav needs the plan's orbs array");
  if (orrery.core !== null && (typeof orrery.core !== "object" || Array.isArray(orrery.core)))
    throw new TypeError("orb orrery nav needs the orrery core to be an object or null");
  const seen = new Set();
  const positions = new Map();
  if (orrery.core !== null) {
    const core = cleanOrreryPoint(orrery.core, 0, "core", seen);
    positions.set(core.id, { x: core.x, y: core.y });
  }
  orrery.orbs.forEach((orb, index) => {
    const part = cleanOrreryPoint(orb, index, "orbiter", seen);
    positions.set(part.id, { x: part.x, y: part.y });
  });
  return orbNavTarget(positions, null, currentId, direction);
}
