// Athena Obelisk — constellation rotation (APP-ORB-1, step 15 of
// council/reviews/design_orb_files.md, pure-logic layer; the motion
// decision under APP-ORB-3's rotating-constellation skin). No DOM, no
// clock: the caller owns time and passes elapsed milliseconds in, and
// this module produces the ONE angle and the ONE rotated layout both
// platforms render — so the constellation turns identically on
// Windows and Android, or holds identically still.
//
// Design rules pinned here (APP-ORB-3 + orb-stage.mjs):
// - "Rotation is driven by orb-stage motion rules": the angle
//   advances only while the stage says the map animates (app visible
//   and focused, motion allowed, map surface holding focus). Under
//   inspector/reading/review focus the angle FREEZES — it never snaps
//   back — so the map the user returns to is the map they left.
// - Reduced motion is the static layout: the angle is pinned to 0,
//   the canonical unrotated layout, whatever angle was accumulated.
// - The turn is slow: one full revolution per ORB_ROTATION_PERIOD_MS
//   (4 minutes) by default — a living backdrop, not a carousel.
// - Positions rotate about the view's centre; a node sitting on the
//   centre (the obelisk) does not move. Rotation changes positions
//   only: node identity, order, and every other field are preserved,
//   and coordinates round to 2 dp exactly like orb-view's layout, so
//   a full turn reproduces the unrotated layout bit-for-bit.
// - Malformed angles, elapsed times, stages, or nodes throw: a
//   silently wrong angle is worse than a loud bug.

export const ORB_ROTATION_PERIOD_MS = 240_000;
const TAU = Math.PI * 2;

function cleanAngle(value, name) {
  if (typeof value !== "number" || !Number.isFinite(value))
    throw new TypeError(`orb rotate ${name} must be a finite number, got ${String(value)}`);
  return ((value % TAU) + TAU) % TAU;
}

function cleanStage(stage) {
  if (!stage || typeof stage !== "object")
    throw new TypeError("orb rotate needs an orb stage state");
  if (typeof stage.mapAnimated !== "boolean" || typeof stage.staticLayout !== "boolean")
    throw new TypeError("orb rotate stage must carry boolean mapAnimated and staticLayout");
  return stage;
}

// The next constellation angle: advance `angle` by the share of a
// revolution that `elapsedMs` represents, but only when the stage
// animates the map. Static layout pins the angle to 0; a held or
// paused map keeps its angle exactly.
export function orbRotationAngle({ angle = 0, elapsedMs = 0, stage, periodMs = ORB_ROTATION_PERIOD_MS } = {}) {
  const current = cleanAngle(angle, "angle");
  cleanStage(stage);
  if (typeof elapsedMs !== "number" || !Number.isFinite(elapsedMs) || elapsedMs < 0)
    throw new TypeError(`orb rotate elapsedMs must be a finite number >= 0, got ${String(elapsedMs)}`);
  if (typeof periodMs !== "number" || !Number.isFinite(periodMs) || periodMs <= 0)
    throw new TypeError(`orb rotate periodMs must be a finite number > 0, got ${String(periodMs)}`);
  if (stage.staticLayout) return 0;
  if (!stage.mapAnimated) return current;
  return cleanAngle(current + (elapsedMs / periodMs) * TAU, "angle");
}

function cleanNode(node, index) {
  if (!node || typeof node !== "object") throw new TypeError(`orb rotate node ${index} is not an object`);
  if (typeof node.id !== "string" || !node.id.trim()) throw new TypeError(`orb rotate node ${index} has no usable id`);
  for (const key of ["x", "y"]) {
    if (typeof node[key] !== "number" || !Number.isFinite(node[key]))
      throw new TypeError(`orb rotate node ${node.id}.${key} is not a finite number`);
  }
  return node;
}

function cleanCentre(centre) {
  if (!centre || typeof centre !== "object")
    throw new TypeError("orb rotate centre must be an {x, y} point");
  for (const key of ["x", "y"]) {
    if (typeof centre[key] !== "number" || !Number.isFinite(centre[key]))
      throw new TypeError(`orb rotate centre.${key} is not a finite number`);
  }
  return centre;
}

// Round to 2 dp like orb-view's layout, canonicalising -0 to 0 so a
// rotated coordinate never differs from the layout's by a signed zero.
const round2 = value => {
  const rounded = Math.round(value * 100) / 100;
  return rounded === 0 ? 0 : rounded;
};

// The view plan's map nodes rotated by `angle` about `centre`
// (default the layout origin, where the obelisk sits). Returns a new
// frozen array of frozen nodes in the caller's order; the input plan
// is never mutated.
export function orbRotatedNodes(view, { angle = 0, centre = { x: 0, y: 0 } } = {}) {
  if (!view || !Array.isArray(view.mapNodes)) throw new TypeError("orb rotate needs a view plan with mapNodes");
  const theta = cleanAngle(angle, "angle");
  const pivot = cleanCentre(centre);
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  return Object.freeze(view.mapNodes.map((node, index) => {
    cleanNode(node, index);
    const dx = node.x - pivot.x;
    const dy = node.y - pivot.y;
    return Object.freeze({
      ...node,
      x: round2(pivot.x + dx * cos - dy * sin),
      y: round2(pivot.y + dx * sin + dy * cos),
    });
  }));
}
