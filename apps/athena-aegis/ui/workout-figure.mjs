/**
 * WORKOUT-1: a person made of light, drawn on a plain canvas so that it costs a
 * phone next to nothing. Knees and elbows are worked out from where the hips,
 * feet, shoulders and hands are (two-bone reach), so no limb ever stretches.
 */
const BACK = .52, UPPER = .28, FORE = .27, THIGH = .43, SHIN = .43, TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t, point = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)], soft = t => t * t * (3 - 2 * t);
/** The joint between two bones, on the side `turn` says. */
function joint([x, y], [tx, ty], one, two, turn) {
  const dx = tx - x, dy = ty - y, far = Math.hypot(dx, dy) || 1e-6, d = Math.min(one + two - 1e-4, Math.max(Math.abs(one - two) + 1e-4, far)), ux = dx / far, uy = dy / far;
  const along = (one * one - two * two + d * d) / (2 * d), out = Math.sqrt(Math.max(0, one * one - along * along)) * turn;
  return { middle: [x + ux * along - uy * out, y + uy * along + ux * out], end: [x + ux * d, y + uy * d] };
}
/** Where every joint of a pose is. `side` -1 is the same pose with left and right changed. */
export function jointsOf(pose, { front = false, chair = false, hands = false } = {}, side = 1) {
  const lean = (pose.lean ?? 0) * (front ? side : 1) * Math.PI / 180, up = [Math.sin(lean), Math.cos(lean)], across = [up[1], -up[0]];
  const hip = [pose.hip[0] * (front ? side : 1), pose.hip[1]], neck = [hip[0] + up[0] * BACK, hip[1] + up[1] * BACK], nod = lean + (pose.nod ?? 0) * (front ? side : 1) * Math.PI / 180;
  const head = [neck[0] + up[0] * .055 + Math.sin(nod) * .135, neck[1] + up[1] * .055 + Math.cos(nod) * .135], arch = pose.arch ?? 0;
  const out = { hip, neck, head, belly: [(hip[0] + neck[0]) / 2 - across[0] * arch, (hip[1] + neck[1]) / 2 - across[1] * arch], limbs: {} };
  for (const name of ["a", "b"]) {
    // Seen from the front the limbs are right and left, from the side near and far.
    const own = side > 0 ? name : name === "a" ? "b" : "a", way = front ? name === "a" ? 1 : -1 : 1, wide = front ? .17 * way : 0;
    const hand = own === "a" ? pose.ha : pose.hb ?? pose.ha, foot = (hands ? name : own) === "a" ? pose.fa : pose.fb ?? pose.fa;
    const shoulder = [neck[0] + across[0] * wide - up[0] * .04, neck[1] + across[1] * wide - up[1] * .04], hipbone = [hip[0] + across[0] * wide * .55, hip[1] + across[1] * wide * .55];
    let at; if (hand.to) at = [hand.to[0] * way, hand.to[1]]; else { const angle = hand[0] * Math.PI / 180, reach = hand[1] * (UPPER + FORE); at = [shoulder[0] + Math.sin(angle) * reach * way, shoulder[1] - Math.cos(angle) * reach]; }
    // Elbows point back, or outward from the front; over the head they turn over.
    const raised = !hand.to && hand[0] > 100, arm = joint(shoulder, at, UPPER, FORE, front ? raised ? way : -way : -1);
    const seated = front && chair, leg = joint(hipbone, [foot[0] * way, foot[1]], seated ? .06 : THIGH, SHIN, front ? way : 1), shin = [leg.end[0] - leg.middle[0], leg.end[1] - leg.middle[1]], long = Math.hypot(...shin);
    const toe = front ? [leg.end[0] + .05 * way, Math.max(.015, leg.end[1] - .05)] : pose.tip ? [leg.end[0] + .11, .015] : [leg.end[0] - shin[1] / long * .15, Math.max(.015, leg.end[1] + shin[0] / long * .15)];
    out.limbs[name] = { shoulder, elbow: arm.middle, hand: arm.end, hip: hipbone, knee: leg.middle, foot: leg.end, toe };
  }
  return out;
}
/** Two poses that hold their hands the same way can turn the arm; others move the hand straight. */
function between(from, to, t) {
  const hand = name => { const a = from[name] ?? from.ha, b = to[name] ?? to.ha; return Array.isArray(a) && Array.isArray(b) ? point(a, b, t) : a.to && b.to ? { to: point(a.to, b.to, t) } : null; };
  const ha = hand("ha"), hb = hand("hb"); if (!ha || !hb) return null; const n = name => mix(from[name] ?? 0, to[name] ?? 0, t);
  return { hip: point(from.hip, to.hip, t), lean: n("lean"), nod: n("nod"), arch: n("arch"), ha, hb, fa: point(from.fa, to.fa, t), fb: point(from.fb ?? from.fa, to.fb ?? to.fa, t), tip: t < .5 ? from.tip : to.tip };
}
const spotsOf = joints => [joints.hip, joints.neck, joints.head, joints.belly, ...["a", "b"].flatMap(name => Object.values(joints.limbs[name]))];
/** Every joint on its way from one place to another. */
export function blend(from, to, t) {
  const limb = name => Object.fromEntries(Object.keys(to.limbs[name]).map(part => [part, point(from.limbs[name][part], to.limbs[name][part], t)]));
  return { hip: point(from.hip, to.hip, t), neck: point(from.neck, to.neck, t), head: point(from.head, to.head, t), belly: point(from.belly, to.belly, t), limbs: { a: limb("a"), b: limb("b") } };
}
/** One time through all poses of a move, in seconds; both sides when they take turns. */
export const roundOf = move => move.poses.reduce((sum, [, go, stay = 0]) => sum + go + stay, 0);
/** Where the joints are after some seconds. `other`: the second side of a move that has two. `still`: without the way between the poses. */
export function figureAt(move, seconds, { other = false, still = false } = {}) {
  const round = roundOf(move), nr = Math.floor(seconds / round), side = move.alt ? nr % 2 ? -1 : 1 : move.sides && other ? -1 : 1, whole = move.poses.map(([pose]) => pose); let into = seconds - nr * round;
  for (const [at, [pose, go, stay = 0]] of move.poses.entries()) {
    if (into < go + stay || at === whole.length - 1) {
      const from = move.from ?? (at ? whole[at - 1] : whole.at(-1)), part = still ? 1 : Math.min(1, into / go), t = move.even ? part : soft(part), one = between(from, pose, t);
      return one ? jointsOf(one, move, side) : blend(jointsOf(from, move, side), jointsOf(pose, move, side), t);
    }
    into -= go + stay;
  }
}
/** The room a move needs, so the whole of it stays in the picture. */
export function roomOf(move) {
  let left = 9, right = -9, top = 0; for (const side of move.alt || move.sides ? [1, -1] : [1]) for (const [pose] of move.poses) for (const [x, y] of spotsOf(jointsOf(pose, move, side))) { left = Math.min(left, x); right = Math.max(right, x); top = Math.max(top, y); }
  return { middle: (left + right) / 2, wide: right - left + .5, top: top + .2 };
}

// ---- drawing ----
const COLD = { far: ["#1c4f92", "#2f78c4"], near: ["#3a94fb", "#d6f5ff"] }, WARM = { far: ["#8a5a17", "#c78b34"], near: ["#ffb443", "#fff0c4"] };
// What a word in `uses` lights up: [part of the body].
const LIT = { legs: ["thigh", "shin"], thighs: ["thigh"], hamstrings: ["thigh"], calves: ["shin"], hips: ["thigh", "seat"], arms: ["upper", "fore"], shoulders: ["upper"], chest: ["trunk"], core: ["trunk"], back: ["trunk"], side: ["trunk"], neck: ["throat"] };
/** @param view { width, height, scale (dots for a metre), x and floor (dots) } */
export function drawFigure(c, joints, view, { uses = [], alpha = 1 } = {}) {
  const { scale } = view, lit = new Set(uses.flatMap(word => LIT[word] ?? [])), at = ([x, y]) => [view.x + x * scale, view.floor - y * scale];
  const bone = (from, to, r1, r2, part, near) => {
    const [x1, y1] = at(from), [x2, y2] = at(to), a = Math.atan2(y2 - y1, x2 - x1), s1 = r1 * scale, s2 = r2 * scale, [deep, light] = (lit.has(part) ? WARM : COLD)[near ? "near" : "far"];
    c.beginPath(); c.arc(x1, y1, s1, a + Math.PI / 2, a - Math.PI / 2); c.arc(x2, y2, s2, a - Math.PI / 2, a + Math.PI / 2); c.closePath();
    // Lit from above on the left: a soft edge of light along each limb.
    const nx = Math.sin(a) * Math.max(s1, s2), ny = -Math.cos(a) * Math.max(s1, s2), flip = ny > 0 || !ny && nx > 0 ? -1 : 1, mx = (x1 + x2) / 2, my = (y1 + y2) / 2, fill = c.createLinearGradient(mx + nx * flip, my + ny * flip, mx - nx * flip, my - ny * flip);
    fill.addColorStop(0, light); fill.addColorStop(.45, deep); fill.addColorStop(1, near ? lit.has(part) ? "#a8641a" : "#1f5fae" : lit.has(part) ? "#5a3a10" : "#12386c"); c.fillStyle = fill; c.fill(); c.strokeStyle = near ? "rgb(226 247 255/.4)" : "rgb(150 205 255/.22)"; c.lineWidth = .007 * scale; c.stroke();
  };
  c.save(); c.globalAlpha = alpha; c.lineCap = "round"; c.lineJoin = "round";
  const { hip, neck, head, belly, limbs } = joints;
  // The glow round the body: wide faint lines over each other, so that it fades out softly.
  const lines = [[hip, belly, neck, head], ...["a", "b"].flatMap(name => { const l = limbs[name]; return [[l.shoulder, l.elbow, l.hand], [l.hip, l.knee, l.foot]]; })];
  for (const [wide, much] of [[.5, .014], [.44, .017], [.38, .02], [.33, .024], [.28, .028], [.24, .034], [.2, .04]]) { c.lineWidth = wide * scale; c.strokeStyle = `rgb(84 170 255/${much})`; for (const line of lines) { c.beginPath(); line.forEach((spot, i) => i ? c.lineTo(...at(spot)) : c.moveTo(...at(spot))); c.stroke(); } }
  const arm = (l, near) => { bone(l.shoulder, l.elbow, .062, .046, "upper", near); bone(l.elbow, l.hand, .046, .03, "fore", near); const [x, y] = at(l.hand); c.beginPath(); c.arc(x, y, .042 * scale, 0, TAU); c.fillStyle = near ? "#bfe9ff" : "#2f78c4"; c.fill(); };
  const leg = (l, near) => { bone(l.foot, l.toe, .04, .03, "foot", near); bone(l.knee, l.foot, .062, .038, "shin", near); bone(l.hip, l.knee, .092, .064, "thigh", near); };
  if (!view.front) arm(limbs.b, false);
  leg(limbs.b, view.front); if (view.front) leg(limbs.a, true);
  // The trunk, bent where the back is.
  const spine = t => { const a = point(hip, belly, t), b = point(belly, neck, t); return point(a, b, t); }, steps = 7, wideAt = view.front ? [.125, .115, .108, .118, .14, .16, .17, .13] : [.108, .1, .096, .102, .112, .118, .108, .075];
  const edges = [[], []]; for (let i = 0; i <= steps; i++) { const t = i / steps, p = spine(t), q = spine(Math.min(1, t + .02)), o = spine(Math.max(0, t - .02)), a = Math.atan2(q[1] - o[1], q[0] - o[0]), w = wideAt[i]; edges[0].push([p[0] - Math.sin(a) * w, p[1] + Math.cos(a) * w]); edges[1].unshift([p[0] + Math.sin(a) * w, p[1] - Math.cos(a) * w]); }
  const [deep, light] = (lit.has("trunk") ? WARM : COLD).near, ends = view.front ? [at(limbs.a.shoulder), at(limbs.b.shoulder)] : [at(edges[0][3]), at(edges[1][4])], sorted = ends[0][1] <= ends[1][1] && !view.front ? ends : view.front ? ends.sort((p, q) => p[0] - q[0]) : [ends[1], ends[0]], fill = c.createLinearGradient(...sorted[0], ...sorted[1]); fill.addColorStop(0, light); fill.addColorStop(view.front ? .3 : .5, deep); fill.addColorStop(1, lit.has("trunk") ? "#a8641a" : "#1f5fae");
  // One light over hips, trunk and shoulders, so that no seam shows between them.
  const round = (spot, r) => { const [x, y] = at(spot); c.beginPath(); c.arc(x, y, r * scale, 0, TAU); c.fill(); }; c.fillStyle = c.strokeStyle = fill;
  round(hip, wideAt[0]); round(neck, wideAt[7]); if (view.front) { c.lineWidth = .15 * scale; c.beginPath(); c.moveTo(...at(limbs.a.shoulder)); c.lineTo(...at(limbs.b.shoulder)); c.stroke(); }
  c.beginPath(); [...edges[0], ...edges[1]].forEach((spot, i) => i ? c.lineTo(...at(spot)) : c.moveTo(...at(spot))); c.closePath(); c.fill();
  if (lit.has("seat")) bone(hip, hip, wideAt[0], wideAt[0], "seat", true);
  bone(neck, point(neck, head, .55), .058, .052, "throat", true);
  const [hx, hy] = at(head), r = .118 * scale, face = c.createRadialGradient(hx - r * .35, hy - r * .4, r * .1, hx, hy, r); face.addColorStop(0, "#f2fcff"); face.addColorStop(.45, "#8fd4ff"); face.addColorStop(1, "#2f7fd8"); c.beginPath(); c.arc(hx, hy, r, 0, TAU); c.fillStyle = face; c.fill();
  if (view.front) arm(limbs.b, true); else leg(limbs.a, true);
  arm(limbs.a, true); c.restore();
}
/** A chair of light, under somebody who sits. */
export function drawChair(c, view, alpha = 1) {
  const { scale } = view, at = (x, y) => [view.x + x * scale, view.floor - y * scale], line = (...spots) => { c.beginPath(); spots.forEach((spot, i) => i ? c.lineTo(...at(...spot)) : c.moveTo(...at(...spot))); c.stroke(); };
  c.save(); c.globalAlpha = alpha * .8; c.lineCap = c.lineJoin = "round"; c.strokeStyle = "#5f93cf"; c.lineWidth = .035 * scale;
  if (view.front) { line([-.25, .015], [-.23, .42], [.23, .42], [.25, .015]); line([-.23, .42], [-.23, .98], [.23, .98], [.23, .42]); } else { line([-.36, .015], [-.32, .42], [-.38, 1]); line([-.32, .42], [.14, .42], [.17, .015]); }
  c.restore();
}
