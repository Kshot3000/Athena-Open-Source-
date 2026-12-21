// Athena Obelisk — touch hit targets (APP-ORB-1, step 13 of
// council/reviews/design_orb_files.md, pure-logic layer). No DOM: given
// the view plan's map nodes (screen positions, viewport already
// applied), this module produces the ONE hit-target plan both
// platforms render — so a tap lands on the same orb on Windows and
// Android, at every zoom.
//
// Design rules pinned here:
// - Android: "Use a 48 dp hit target for each reachable orb" — every
//   visible orb gets a square hit area of at least 48 dp centred on
//   its screen position, however small the orb is drawn or how far
//   out the map is zoomed. The hit area is a floor, not the drawing:
//   zooming out shrinks orbs, never their targets.
// - Accessibility: "Visually group nodes to make focus targets
//   reachable at each scale" — when two hit squares overlap, both
//   targets are flagged crowded, so the renderer can group or cluster
//   them (orb-cluster.mjs) instead of leaving an ambiguous tap zone
//   silent. Overlap never removes a target: every visible orb stays
//   reachable.
// - A tap resolves deterministically: among the targets containing
//   the point, the nearest centre wins; an exact distance tie breaks
//   by lowest id. Same plan + same point = same orb, every platform.
// - Only the view's visible nodes get targets — a filtered-out or
//   cluster-hidden orb has no target and can never be tapped into
//   existence. Malformed nodes or points throw: a silent miss is
//   worse than a loud bug.
// - The orrery presence (APP-ORB-4) gets the same targets through
//   orbOrreryHitTargets below: its core and travelling orbiters are
//   tappable exactly like map orbs — same 48 dp floor, same crowded
//   flags, same orbHitTest resolution — because a presence orb the
//   owner cannot tap is decoration, not a launcher.

export const MIN_HIT_DP = 48;

function cleanNode(node, index) {
  if (!node || typeof node !== "object") throw new TypeError(`orb hit node ${index} is not an object`);
  if (typeof node.id !== "string" || !node.id.trim()) throw new TypeError(`orb hit node ${index} has no usable id`);
  for (const key of ["x", "y"]) {
    if (typeof node[key] !== "number" || !Number.isFinite(node[key]))
      throw new TypeError(`orb hit node ${node.id}.${key} is not a finite number`);
  }
  return node;
}

function cleanMinSize(minSize) {
  if (typeof minSize !== "number" || !Number.isFinite(minSize) || minSize <= 0)
    throw new TypeError("orb hit minSize is not a positive finite number");
  return minSize;
}

// The ONE target builder: a square of at least minSize centred on
// each point, crowded wherever two squares overlap. Both the map
// view and the orrery presence feed their points through here, so
// the floor and the crowding rule can never drift apart.
function buildTargets(points, minSize) {
  const half = minSize / 2;
  const targets = points.map((node, index) => {
    cleanNode(node, index);
    return {
      id: node.id, cx: node.x, cy: node.y, size: minSize,
      x: node.x - half, y: node.y - half, crowded: false,
    };
  });
  for (let i = 0; i < targets.length; i++) {
    for (let j = i + 1; j < targets.length; j++) {
      const a = targets[i], b = targets[j];
      if (Math.abs(a.cx - b.cx) < minSize && Math.abs(a.cy - b.cy) < minSize) {
        a.crowded = true; b.crowded = true;
      }
    }
  }
  return Object.freeze(targets.map(t => Object.freeze(t)));
}

export function orbHitTargets(view, { minSize = MIN_HIT_DP } = {}) {
  if (!view || !Array.isArray(view.mapNodes)) throw new TypeError("orb hit targets need a view plan with mapNodes");
  return buildTargets(view.mapNodes, cleanMinSize(minSize));
}

// Hit targets for an orrery plan (orb-orrery.mjs): the core first
// (when the plan has one — a coreless orrery yields orbiter targets
// only), then every orbiter in plan order, each centred on its
// current travelling position. The orrery plan already omits denied
// orbs by construction, so every point here is reachable; a plan
// with duplicate ids or malformed points throws instead of handing
// the renderer an ambiguous tap zone.
export function orbOrreryHitTargets(orrery, { minSize = MIN_HIT_DP } = {}) {
  if (!orrery || typeof orrery !== "object" || !Array.isArray(orrery.orbs))
    throw new TypeError("orb orrery hit targets need an orrery plan with orbs");
  if (orrery.core !== null && (typeof orrery.core !== "object" || Array.isArray(orrery.core)))
    throw new TypeError("orb orrery hit targets need the orrery core to be a point or null");
  const points = orrery.core === null ? [...orrery.orbs] : [orrery.core, ...orrery.orbs];
  const seen = new Set();
  for (const point of points) {
    if (point && typeof point.id === "string") {
      if (seen.has(point.id)) throw new TypeError(`orb orrery hit duplicate id ${point.id}`);
      seen.add(point.id);
    }
  }
  return buildTargets(points, cleanMinSize(minSize));
}

export function orbHitTest(targets, x, y) {
  if (!Array.isArray(targets)) throw new TypeError("orb hit test needs a target list");
  for (const [key, value] of Object.entries({ x, y })) {
    if (typeof value !== "number" || !Number.isFinite(value))
      throw new TypeError(`orb hit point.${key} is not a finite number`);
  }
  let best = null;
  for (const t of targets) {
    const dx = x - t.cx, dy = y - t.cy;
    if (Math.abs(dx) > t.size / 2 || Math.abs(dy) > t.size / 2) continue;
    const dist = dx * dx + dy * dy;
    if (!best || dist < best.dist || (dist === best.dist && t.id < best.id)) {
      best = { id: t.id, dist };
    }
  }
  return best ? best.id : null;
}
