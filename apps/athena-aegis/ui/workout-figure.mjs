/**
 * WORKOUT-1: a person made of light, drawn on a plain canvas so that it costs a
 * phone next to nothing. Knees and elbows are worked out from where the hips,
 * feet, shoulders and hands are (two-bone reach), so no limb ever stretches.
 */
import { inSteps } from "./pieces.mjs";
import { drawAthlete, drawSeat, readyAthlete } from "./athlete.mjs";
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
    const raised = hand.to ? !!hand.out : hand[0] > 100, arm = joint(shoulder, at, UPPER, FORE, front ? raised ? way : -way : -1);
    const seated = front && chair, leg = joint(hipbone, [foot[0] * way, foot[1]], seated ? .06 : THIGH, SHIN, front ? way : 1), shin = [leg.end[0] - leg.middle[0], leg.end[1] - leg.middle[1]], long = Math.hypot(...shin);
    const toe = front ? [leg.end[0] + .05 * way, Math.max(.015, leg.end[1] - .05)] : pose.tip ? [leg.end[0] + .11, .015] : [leg.end[0] - shin[1] / long * .15, Math.max(.015, leg.end[1] + shin[0] / long * .15)];
    out.limbs[name] = { shoulder, elbow: arm.middle, hand: arm.end, hip: hipbone, knee: leg.middle, foot: leg.end, toe };
  }
  return out;
}
/** Two poses that hold their hands the same way can turn the arm; others move the hand straight. */
function between(from, to, t) {
  const hand = name => { const a = from[name] ?? from.ha, b = to[name] ?? to.ha; return Array.isArray(a) && Array.isArray(b) ? point(a, b, t) : a.to && b.to ? { to: point(a.to, b.to, t), out: a.out } : null; };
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
const rooms = new WeakMap();
/** The room a move needs, on its way as well, so the whole of it stays in the picture. */
export function roomOf(move) {
  if (rooms.has(move)) return rooms.get(move);
  let left = 9, right = -9, top = 0; const long = roundOf(move) * (move.alt ? 2 : 1), steps = 48;
  for (const other of move.sides ? [false, true] : [false]) for (let i = 0; i < steps; i++) for (const [x, y] of spotsOf(figureAt(move, long * i / steps, { other }))) { left = Math.min(left, x); right = Math.max(right, x); top = Math.max(top, y); }
  const room = { middle: (left + right) / 2, wide: right - left + .5, top: top + .2 }; rooms.set(move, room); return room;
}

// ---- drawing ----
// WORKOUT-BODY-1. Every part of the body is a line of spots with its breadth on
// both sides, in metres: [how far along, front or outer side, back or inner side].
const SIDE = {
  thigh: [[0, .07, .092], [.12, .088, .104], [.3, .098, .094], [.5, .092, .08], [.7, .073, .066], [.88, .058, .053], [1, .055, .046]],
  shin: [[0, .054, .046], [.1, .05, .056], [.26, .046, .073], [.42, .042, .068], [.6, .037, .05], [.8, .032, .035], [1, .035, .036]],
  upper: [[0, .056, .056], [.14, .063, .062], [.32, .056, .056], [.52, .052, .052], [.74, .046, .044], [1, .036, .037]],
  fore: [[0, .036, .038], [.18, .045, .045], [.4, .041, .039], [.7, .029, .029], [1, .022, .023]],
  trunk: [[-.06, .066, .08], [.03, .084, .11], [.14, .09, .106], [.28, .084, .082], [.4, .084, .074], [.54, .096, .085], [.68, .112, .099], [.8, .108, .104], [.9, .082, .088], [1, .05, .06]],
};
const FRONT = {
  thigh: [[0, .072, .072], [.14, .083, .08], [.32, .086, .078], [.55, .074, .066], [.78, .056, .052], [1, .05, .046]],
  shin: [[0, .049, .045], [.12, .053, .048], [.28, .06, .056], [.45, .053, .049], [.7, .036, .034], [1, .032, .033]],
  upper: SIDE.upper, fore: SIDE.fore,
  trunk: [[-.08, .1, .1], [.02, .155, .155], [.14, .156, .156], [.3, .13, .13], [.42, .124, .124], [.58, .143, .143], [.72, .166, .166], [.82, .176, .176], [.9, .145, .145], [.97, .09, .09], [1.04, .058, .058]],
};
// The head in its own directions: [forward, up] from the side, [aside, up] from the front.
const FACE = [[-.005, .127], [.05, .113], [.084, .072], [.09, .034], [.094, .012], [.113, -.022], [.099, -.04], [.1, -.06], [.092, -.078], [.09, -.104], [.062, -.114], [.018, -.088], [-.03, -.09], [-.07, -.06], [-.103, -.005], [-.104, .05], [-.07, .104]];
const HEAD = [[0, .127], [.05, .112], [.081, .066], [.086, .01], [.076, -.045], [.052, -.092], [.02, -.117], [-.02, -.117], [-.052, -.092], [-.076, -.045], [-.086, .01], [-.081, .066], [-.05, .112]];
// WORKOUT-3D-1: a body of blue glass, lit from above on the left: from the outline inward a thin light round its edge, its dark side, and then ever lighter to the gleam.
const tones = (steps, stops) => Array.from({ length: steps }, (_, i) => {
  const t = i / (steps - 1) * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(t)), [f, one] = stops[k], [g, two] = stops[k + 1];
  return [mix(f, g, t - k), `rgb(${one.map((n, at) => Math.round(mix(n, two[at], t - k))).join(" ")})`];
});
const EDGE = [[1, [126, 205, 255]], [.95, [30, 92, 190]], [.86, [13, 52, 134]], [.72, [20, 77, 178]], [.55, [36, 110, 222]], [.38, [56, 136, 244]], [.22, [92, 168, 255]], [.1, [150, 206, 255]]];
// As many steps as the size shows: a small figure on a phone needs fewer, and costs less.
const FINE = tones(18, EDGE), PLAIN = tones(13, EDGE);
const FAR = tones(8, [[1, [66, 128, 196]], [.93, [18, 54, 118]], [.78, [14, 48, 112]], [.55, [22, 70, 146]], [.3, [38, 98, 182]]]);
const GOLD = [[1, "255 158 46/.2"], [.88, "255 164 52/.26"], [.74, "255 172 62/.32"], [.58, "255 186 82/.38"], [.42, "255 204 112/.42"], [.26, "255 224 156/.42"]];
/**
 * The muscles a word in `uses` lights up: [part, from, to along it, from, to
 * across it (-1 the back or inner edge, 1 the front or outer one)], from the side and from the front.
 */
const QUADS = [["thigh", .1, .94, .02, .94]], HAMS = [["thigh", .12, .92, -.94, -.06]], CALVES = [["shin", .03, .62, -.95, -.08]], SEAT = [["thigh", -.1, .24, -.98, .05]];
const MUSCLES = {
  legs: [[...QUADS, ...HAMS, ...CALVES], [["thigh", .08, .92, .06, .94], ["thigh", .16, .94, -.9, -.02], ["shin", .05, .6, .08, .95], ["shin", .05, .56, -.95, -.08]]],
  thighs: [QUADS, [["thigh", .08, .94, -.88, .9]]], hamstrings: [HAMS, []], calves: [CALVES, [["shin", .05, .6, -.95, .95]]], hips: [SEAT, [["thigh", 0, .3, 0, 1]]],
  arms: [[["upper", .3, .98, .04, .95], ["upper", .24, .96, -.95, -.08], ["fore", .03, .62, -.9, .9]]], shoulders: [[["upper", -.12, .36, -.95, .95]]],
  chest: [[["trunk", .56, .86, .12, .96]], [["trunk", .62, .87, .05, .84], ["trunk", .62, .87, -.84, -.05]]],
  core: [[["trunk", .1, .31, .3, .96], ["trunk", .29, .47, .3, .96], ["trunk", .45, .6, .34, .96]], [.12, .28, .44].flatMap(t => [["trunk", t, t + .17, .04, .46], ["trunk", t, t + .17, -.46, -.04]])],
  back: [[["trunk", .16, .9, -.97, -.2]]], side: [[["trunk", .14, .64, -.95, -.1]], [["trunk", .1, .66, .5, .97], ["trunk", .1, .66, -.97, -.5]]], neck: [[["neck", .02, .8, .1, .95], ["neck", .02, .8, -.95, -.1]]],
};
const NECK = [[-.1, .06, .066], [.2, .056, .06], [.5, .053, .057], [.85, .05, .054]], SOLE = .02;
/** How broad a part is at any place along it. */
const breadth = (rows, t) => { const i = Math.min(rows.length - 2, Math.max(0, rows.findIndex(row => row[0] > t) - 1)), one = rows[i], two = rows[i + 1], k = Math.min(1, Math.max(0, (t - one[0]) / (two[0] - one[0]))); return [t, mix(one[1], two[1], k), mix(one[2], two[2], k)]; };
/** ATHLETE-1: the body in athlete.mjs where it can be had, or else this flat one. `next` and `before` ({ joints, front, t }) are for it: two poses between which it goes by itself.
 * @param view { width, height, scale (dots for a metre), x and floor (dots) }  @param kneel the feet of a knee on the floor lie flat behind it */
export function drawFigure(c, joints, view, { uses = [], kneel = false, alpha = 1, next = null, before = null } = {}) {
  if (drawAthlete(c, next ?? joints, view, { uses, kneel, alpha, before })) return;
  const { scale, front } = view, at = ([x, y]) => [view.x + x * scale, view.floor - y * scale], shape = front ? FRONT : SIDE, near = scale > 300 ? FINE : PLAIN, { hip, neck, head, belly, limbs } = joints;
  const gold = uses.flatMap(word => MUSCLES[word]?.[front ? 1 : 0] ?? MUSCLES[word]?.[0] ?? []);
  // ---- outlines ----
  /** Spots along a part: where it is, which way it goes, which way its front looks, and its breadths. */
  const along = (spots, way, rows) => rows.map(([t, a, b]) => { const p = spots(t), q = spots(t + .02), o = spots(t - .02), long = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, d = [(q[0] - o[0]) / long, (q[1] - o[1]) / long]; return { t, p, d, n: [-d[1] * way, d[0] * way], a, b }; });
  const bone = (part, from, to, way = 1) => ({ part, spots: t => point(from, to, t), way, rows: along(t => point(from, to, t), way, shape[part]) });
  /** A closed soft line through the spots, always the same way round so that parts melt into one body. */
  const close = spots => {
    let area = 0; spots.forEach(([x, y], i) => { const [u, v] = spots[(i + 1) % spots.length]; area += x * v - u * y; }); if (area < 0) spots.reverse();
    const all = spots.map(at), last = all.length - 1; c.moveTo((all[last][0] + all[0][0]) / 2, (all[last][1] + all[0][1]) / 2);
    all.forEach((spot, i) => { const next = all[(i + 1) % all.length]; c.quadraticCurveTo(...spot, (spot[0] + next[0]) / 2, (spot[1] + next[1]) / 2); }); c.closePath();
  };
  // The light comes from above on the left, so the bright part of a body lies a little higher on the left, never past its edge: `r` is how broad it is there.
  const dim = (spot, f, r = .05) => [spot[0] - .46 * r * (1 - f), spot[1] + .3 * r * (1 - f)];
  /** `cut`: only from there on, the deep parts from a little higher up, so that the edge of light begins without a seam. */
  const limb = ({ part, spots, way, rows }, cut = null) => f => {
    const from = cut - (1 - f) * .36, own = cut === null ? rows : [...along(spots, way, [breadth(shape[part], Math.max(.02, from))]), ...rows.filter(row => row.t > Math.max(.02, from) + .02)], off = (row, side, on = 0) => dim([row.p[0] + row.n[0] * side * f + row.d[0] * on, row.p[1] + row.n[1] * side * f + row.d[1] * on], f, (row.a + row.b) / 2);
    const a = own.map(row => off(row, row.a)), b = own.map(row => off(row, -row.b)).reverse(), cap = (row, sign) => { const r = (row.a + row.b) / 2 * f * sign * .8; return [off(row, row.a * .62, r), off(row, -row.b * .62, r)]; };
    close([...a, ...cap(own.at(-1), 1), ...b, ...cut === null ? cap(own[0], -1).reverse() : [b.at(-1), a[0]]]);
  };
  const solid = (spots, middle, r) => f => close(spots.map(spot => dim(point(middle, spot, f), f, r)));
  const paint = (parts, light) => { for (const [f, tone] of light) { c.beginPath(); for (const part of parts) part(f); c.fillStyle = tone; c.fill(); } };
  /** A little night along a limb, so that it stands off from the body behind it. It falls on what is painted already, hardly beside it. */
  const shade = ({ rows }, from) => { c.lineCap = "butt"; c.lineJoin = "round"; c.strokeStyle = "rgb(4 18 50/.5)"; c.lineWidth = .026 * scale; for (const side of [1, -1]) { c.beginPath(); rows.filter(row => row.t >= from).forEach((row, i) => { const w = side > 0 ? row.a : -row.b, spot = at([row.p[0] + row.n[0] * w, row.p[1] + row.n[1] * w]); if (i) c.lineTo(...spot); else c.moveTo(...spot); }); c.stroke(); } };
  /** Gold on the muscles of a part: a spindle, brightest in its middle. */
  const work = ({ part, spots, way }, bright = true) => {
    for (const [name, from, to, s1, s2] of gold) if (name === part) for (const [f, tone] of GOLD) {
      const mid = (from + to) / 2, half = (to - from) / 2 * mix(.55, 1, f), a = [], b = [], rows = shape[part] ?? NECK, steps = 8;
      for (const row of along(spots, way, Array.from({ length: steps + 1 }, (_, i) => breadth(rows, mid + half * (i / steps * 2 - 1))))) {
        const open = Math.sqrt(Math.max(0, 1 - ((row.t - mid) / half) ** 2)) * f, center = (s1 + s2) / 2, reach = (s2 - s1) / 2 * open; for (const [list, s] of [[a, center + reach], [b, center - reach]]) { const w = s > 0 ? s * row.a : s * row.b; list.push([row.p[0] + row.n[0] * w, row.p[1] + row.n[1] * w]); }
      }
      c.beginPath(); close([...a, ...b.reverse()]); c.fillStyle = `rgb(${tone})`; c.globalAlpha = alpha * (bright ? 1 : .55); c.fill(); c.globalAlpha = alpha;
    }
  };
  c.save(); c.globalAlpha = alpha; c.lineCap = "round"; c.lineJoin = "round";

  // The glow round the body: wide faint lines over each other, so that it fades out softly.
  const lines = [[hip, belly, neck, head], ...["a", "b"].flatMap(name => { const l = limbs[name]; return [[l.shoulder, l.elbow, l.hand], [l.hip, l.knee, l.foot]]; })];
  for (const [wide, much] of [[.5, .014], [.44, .017], [.38, .02], [.33, .024], [.28, .028], [.24, .034], [.2, .04]]) { c.lineWidth = wide * scale; c.strokeStyle = `rgb(84 170 255/${much})`; for (const line of lines) { c.beginPath(); line.forEach((spot, i) => i ? c.lineTo(...at(spot)) : c.moveTo(...at(spot))); c.stroke(); } }

  const turn = ([x, y]) => [Math.hypot(x, y) || 1].map(long => [x / long, y / long])[0], minus = (p, q) => [p[0] - q[0], p[1] - q[1]], put = (from, d, n, spots) => spots.map(([u, v]) => [from[0] + d[0] * u + n[0] * v, from[1] + d[1] * u + n[1] * v]);
  /** A hand goes on where the arm points; on the floor it lies flat. */
  const handOf = (l, way) => {
    let d = turn(minus(l.hand, l.elbow)); if (l.hand[1] + d[1] * .15 < SOLE) d = turn([Math.sqrt(Math.max(.05, 1 - d[1] * d[1])) * (d[0] < -.2 ? -1 : 1), (SOLE - l.hand[1]) / .15]);
    const n = [-d[1] * way, d[0] * way], from = [l.hand[0], Math.max(l.hand[1], .028)];
    return solid(put(from, d, n, [[-.03, .02], [.01, .026], [.04, .044], [.075, .05], [.08, .034], [.115, .026], [.15, .012], [.152, -.008], [.12, -.026], [.06, -.033], [.01, -.025], [-.03, -.021]]), put(from, d, n, [[.06, 0]])[0]);
  };
  const footOf = (l, way) => {
    if (front) { const x = [way, 0], y = [0, -1], from = l.foot; return solid(put(from, x, y, [[-.034, -.06], [.034, -.06], [.05, -.005], [.082, .03], [.074, .05], [-.036, .05], [-.054, .034], [-.04, -.005]]), put(from, x, y, [[.006, .012]])[0]); }
    let d = turn(minus(l.toe, l.foot)); const deep = -Math.max(0, l.foot[1] - SOLE) / .18;
    // No toes through the floor: tucked under in a plank or a lunge, flat behind somebody who kneels.
    if (d[1] < deep) d = [Math.sqrt(1 - deep * deep) * (kneel && d[0] < .5 ? -1 : 1), deep]; const n = [d[1], -d[0]];
    return solid(put(l.foot, d, n, [[-.052, -.02], [-.03, -.055], [.03, -.058], [.075, -.022], [.13, -.006], [.178, .006], [.19, .022], [.17, .034], [.09, .034], [.03, .028], [-.03, .034], [-.058, .02]]), put(l.foot, d, n, [[.05, .006]])[0]);
  };
  const partsOf = (l, way) => ({ arm: { parts: [bone("upper", l.shoulder, l.elbow, way), bone("fore", l.elbow, l.hand, way)], end: handOf(l, way) }, leg: { parts: [bone("thigh", l.hip, l.knee, way), bone("shin", l.knee, l.foot, way)], end: footOf(l, way) } });
  const whole = ({ parts, end }) => [...parts.map(part => limb(part)), end];
  /** An arm or a leg that belongs to the body already, once more over it from a little further down. */
  const over = ({ parts: [one, two], end }, cut) => { c.globalCompositeOperation = "source-atop"; shade(one, cut); shade(two, 0); c.globalCompositeOperation = "source-over"; paint([limb(one, cut), limb(two), end], near); work(one); work(two); };
  // From the side the front of a hanging limb is on its right; from the front the outer side is.
  const wayOf = name => front && name === "b" ? -1 : 1;

  const nearer = partsOf(limbs.a, 1), other = partsOf(limbs.b, wayOf("b"));
  if (!front) for (const { parts, end } of [other.arm, other.leg]) { paint(whole({ parts, end }), FAR); for (const part of parts) work(part, false); }
  // Trunk, neck and head are one piece of light, bent where the back is.
  const spine = t => { if (t < 0) { const d = turn(minus(belly, hip)); return [hip[0] + d[0] * t * BACK, hip[1] + d[1] * t * BACK]; } if (t > 1) { const d = turn(minus(neck, belly)); return [neck[0] + d[0] * (t - 1) * BACK, neck[1] + d[1] * (t - 1) * BACK]; } return point(point(hip, belly, t), point(belly, neck, t), t); };
  const trunk = { part: "trunk", spots: spine, way: -1, rows: along(spine, -1, shape.trunk) }, throat = { part: "neck", spots: t => point(neck, head, t), way: -1, rows: along(t => point(neck, head, t), -1, NECK) };
  const up = turn(minus(head, neck)), on = [up[1], -up[0]], skull = put(head, on, up, front ? HEAD : FACE);
  // From the front the neck slopes down to both shoulders.
  const shoulders = front ? [["a", 1], ["b", -1]].map(([name, way]) => ({ rows: along(t => point(spine(1.06), limbs[name].shoulder, t), way, [[0, .034, .034], [.4, .036, .05], [.8, .046, .056], [1, .052, .056]]) })) : [];
  const body = front ? [nearer, other] : [nearer];
  paint([limb(trunk), limb(throat), ...shoulders.map(part => limb(part)), ...body.flatMap(each => [...whole(each.leg), ...whole(each.arm)])], near); work(trunk); work(throat); paint([solid(skull, head, .1)], near);
  for (const each of body) over(each.leg, .3); for (const each of body) over(each.arm, .3);
  c.restore();
}
/** A chair of light, under somebody who sits. */
export function drawChair(c, view, alpha = 1) {
  if (drawSeat(c, view, alpha)) return;
  const { scale } = view, at = (x, y) => [view.x + x * scale, view.floor - y * scale], line = (...spots) => { c.beginPath(); spots.forEach((spot, i) => i ? c.lineTo(...at(...spot)) : c.moveTo(...at(...spot))); c.stroke(); };
  c.save(); c.globalAlpha = alpha * .9; c.lineCap = c.lineJoin = "round";
  // Soft wide lines first, then the thin bright ones; the seat is a board.
  for (const [wide, tone] of [[.075, "rgb(84 160 240/.16)"], [.034, "#3b6fae"], [.012, "#a9d6ff"]]) {
    c.lineWidth = wide * scale; c.strokeStyle = tone;
    if (view.front) { line([-.25, .015], [-.23, .42]); line([.23, .42], [.25, .015]); line([-.23, .42], [-.23, .98], [.23, .98], [.23, .42]); line([-.23, .8], [.23, .8]); } else { line([-.36, .015], [-.32, .42], [-.38, 1]); line([.14, .42], [.17, .015]); }
    c.lineWidth = (wide + .022) * scale; if (view.front) line([-.24, .42], [.24, .42]); else line([-.33, .42], [.16, .42]);
  }
  c.restore();
}

/** What they stand on: marble on blue enamel with gold edges (release/abilities/scenes.py, `podium`). Its top is an ellipse of 409 x 66 round 449, 107 in a picture of 900 x 303. */
const STAND = { wide: 900, high: 303, x: 449, y: 107, rx: 409, ry: 66 }; let stand = null;
export const LOW = (STAND.high - STAND.y) / STAND.rx, FLAT = STAND.ry / STAND.rx;
/**
 * The podium under a figure, its top round `mid`, `y` and `rx` broad to each side.
 * @param ring { part, tone } how much of the ring in the marble is lit, or nothing for no ring
 */
export function drawPodium(c, mid, y, rx, ring = null) {
  const k = rx / STAND.rx, ry = rx * FLAT, round = Math.PI * 2;
  if (!stand && globalThis.Image) { stand = new globalThis.Image(); stand.src = "./assets/play/podium.webp"; }
  if (stand?.complete && stand.naturalWidth) c.drawImage(stand, mid - STAND.x * k, y - STAND.y * k, STAND.wide * k, STAND.high * k);
  // Their shadow, soft in the middle of the stone.
  c.save(); c.translate(mid, y); c.scale(1, FLAT); const dark = c.createRadialGradient(0, 0, 0, 0, 0, rx * .72); dark.addColorStop(0, "rgb(8 34 92/.62)"); dark.addColorStop(.55, "rgb(12 48 120/.26)"); dark.addColorStop(1, "rgb(12 48 120/0)"); c.fillStyle = dark; c.beginPath(); c.arc(0, 0, rx * .72, 0, round); c.fill(); c.restore();
  if (!ring) return; c.save(); c.lineCap = "round";
  for (const [wide, tone, part] of [[.05, "#0b2a66", 1], [.03, ring.tone, ring.part]]) if (part > 0) { c.lineWidth = Math.max(3, rx * wide); c.strokeStyle = tone; c.beginPath(); c.ellipse(mid, y, rx * .91, ry * .9, 0, Math.PI / 2, Math.PI / 2 + round * part); c.stroke(); }
  c.restore();
}

/** MOVE-3D-1: a move as a small picture for the button that stands for it: the same person, held where the move is easiest to know. */
export function movePicture(document, move, size = 44, soon = draw => draw()) {
  const canvas = document.createElement("canvas"), sharp = 3, c = canvas.getContext?.("2d"); canvas.className = "move-picture"; canvas.width = canvas.height = size * sharp; canvas.setAttribute("aria-hidden", "true"); if (!c?.setTransform) return canvas;
  const draw = () => soon(() => pictured(c, move, size, sharp)), window = document.defaultView;
  if (window?.WebGLRenderingContext) void readyAthlete(window).then(draw); else draw(); return canvas;
}
function pictured(c, move, size, sharp) {
  const joints = figureAt(move, move.even ? roundOf(move) * .25 : move.poses[0][1] / 2, { still: !move.even }), spots = spotsOf(joints), xs = spots.map(([x]) => x), high = Math.max(...spots.map(([, y]) => y)) + .16;
  const left = Math.min(...xs, ...move.chair ? [-.4] : []) - .16, right = Math.max(...xs, ...move.chair ? [.2] : []) + .16, scale = Math.min(size / Math.max(right - left, .6), size / high), view = { width: size, height: size, scale, x: size / 2 - (left + right) / 2 * scale, floor: Math.min(size - 1, size / 2 + high * scale / 2), front: !!move.front };
  c.setTransform(sharp, 0, 0, sharp, 0, 0); if (move.chair) drawChair(c, view); drawFigure(c, joints, view, { uses: move.uses, kneel: move.kneel });
}

/** PICTURES-AFTER-1: a page full of these pictures opens first and draws them after it, a few at a time. */
export function drawSoon(window) {
  const wait = []; let busy = false;
  const all = function* () { while (wait.length) { wait.shift()(); yield; } };
  return draw => { wait.push(draw); if (busy) return; busy = true; window.requestAnimationFrame(() => window.setTimeout(async () => { await inSteps(all()); busy = false; })); };
}
