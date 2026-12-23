/**
 * GRAPH-2: famous shapes, and the paths of things that never repeat. Each shape
 * is a formula of two numbers, each path a rule for where to go next. What she
 * says about them is known mathematics. No drawing.
 */
const { sin, cos, PI, sqrt, exp, sinh, cosh } = Math, TURN = PI * 2;

/** `at(u, v, k)` is a point; u and v run over their ranges in `across` and `along` steps. */
export const SHAPES = Object.freeze([
  { id: "ring", name: "The ring", line: "One hole, like a mug", u: [0, TURN], v: [0, TURN], across: 160, along: 64, at: (u, v) => [(2 + 0.85 * cos(v)) * cos(u), 0.85 * sin(v), (2 + 0.85 * cos(v)) * sin(u)],
    facts: ["To a mathematician a ring and a mug with a handle are the same: both have exactly one hole.", "On a ball you cannot comb hair flat everywhere. On a ring you can."] },
  { id: "strip", name: "The strip with one side", line: "Möbius, 1858", u: [0, TURN], v: [-1, 1], across: 220, along: 20, thin: true, at: (u, v) => { const r = 2.3 + 0.85 * v * cos(u / 2); return [r * cos(u), 0.85 * v * sin(u / 2), r * sin(u)]; },
    facts: ["It has one side and one edge.", "Follow the golden ball once round: it comes back on the other face, without crossing the edge.", "Cut it along the middle and it stays in one piece."] },
  { id: "bottle", name: "The bottle without an inside", line: "Klein, 1882", u: [0, TURN], v: [0, TURN], across: 220, along: 56, glass: true, at(u, v) { const r = 4 * (1 - cos(u) / 2), x = u < PI ? 6 * cos(u) * (1 + sin(u)) + r * cos(u) * cos(v) : 6 * cos(u) * (1 + sin(u)) + r * cos(v + PI), y = u < PI ? 16 * sin(u) + r * sin(u) * cos(v) : 16 * sin(u); return [x * 0.15, y * 0.15, r * sin(v) * 0.15]; },
    facts: ["It has no inside and no outside: an ant could walk from one to the other.", "Here it has to pass through itself. With one more direction to turn in, it would not."] },
  { id: "knot", name: "The simplest knot", line: "The trefoil", u: [0, TURN], v: [0, TURN], across: 420, along: 36, at(u, v) { const c = t => [sin(t) + 2 * sin(2 * t), cos(t) - 2 * cos(2 * t), -sin(3 * t)], p = c(u), a = c(u + 1e-3), b = c(u - 1e-3); return tube(p, a, b, v, 0.46).map(x => x * 0.82); },
    facts: ["It is the simplest real knot: without cutting it, nobody can undo it.", "It crosses itself three times, and it cannot be drawn with fewer."] },
  { id: "shell", name: "The seashell", line: "Grows without changing shape", u: [-26, 3.2], v: [0, TURN], across: 520, along: 44, at(u, v) { const s = exp(0.135 * u), r = 1.02; return [s * (1.35 + r * cos(v)) * cos(u), s * (r * 1.12 * sin(v)) - s * 2.3 + 1.75, s * (1.35 + r * cos(v)) * sin(u)].map(x => x * 1.02); },
    facts: ["The animal only adds at the opening. Each turn is as much bigger as the last, so the shape never changes.", "This spiral was described by Descartes in 1638."] },
  { id: "film", name: "Soap film", line: "Bend it from a bell to a screw", u: [-PI, PI], v: [-1.35, 1.35], across: 180, along: 60, thin: true, bend: { id: "bend", name: "Bend", min: 0, max: 1, step: 0.01, value: 0 },
    at(u, v, k) { const a = k * PI / 2, c = cos(a), s = sin(a), f = 0.95; return [f * (c * cosh(v) * cos(u) + s * sinh(v) * sin(u)), f * (c * v + s * u), f * (c * cosh(v) * sin(u) - s * sinh(v) * cos(u))]; },
    facts: ["Soap film takes the shape with the least skin. These are two of them.", "One turns into the other without being stretched anywhere, like paper being bent."] },
].map(Object.freeze));
function tube(p, a, b, v, r) {
  const along = unit([a[0] - b[0], a[1] - b[1], a[2] - b[2]]), out = unit([p[0] - along[0] * dot(p, along), p[1] - along[1] * dot(p, along), p[2] - along[2] * dot(p, along)]), side = cross(along, out);
  return [0, 1, 2].map(i => p[i] + r * (cos(v) * out[i] + sin(v) * side[i]));
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** The way out of a shape at one place, for light and for the ball that walks on it. */
export function outOf(shape, u, v, k = 0) { const e = 1e-3, p = shape.at(u - e, v, k), q = shape.at(u + e, v, k), r = shape.at(u, v - e, k), s = shape.at(u, v + e, k); return unit(cross([s[0] - r[0], s[1] - r[1], s[2] - r[2]], [q[0] - p[0], q[1] - p[1], q[2] - p[2]])); }

/** Rules for where a point goes next. `size` and `middle` fit them into the same room. */
export const FLOWS = Object.freeze([
  { id: "butterfly", yaw: -0.62, name: "The butterfly", line: "Why weather is hard to foretell", from: [0.1, 0, 0], dt: 0.006, skip: 1600, size: 0.105, middle: [0, 25, 0], turn: true, go: (x, y, z) => [10 * (y - x), x * (28 - z) - y, x * y - 8 / 3 * z],
    facts: ["Edward Lorenz found it in 1963, in three small formulas about warm air rising.", "The path never crosses itself and never comes back to the same place."] },
  { id: "tangle", name: "The tangle", line: "Three waves that steer each other", from: [1.1, 1.1, -0.01], dt: 0.045, skip: 1200, size: 0.6, middle: [0, 0, 0], hair: 1e-2, rate: 330, go: (x, y, z) => [sin(y) - 0.18 * x, sin(z) - 0.18 * y, sin(x) - 0.18 * z],
    facts: ["Each of the three directions is steered by the next one, round in a ring.", "René Thomas described it. From the front, from the side and from above it looks the same."] },
  { id: "apple", hair: 1e-2, rate: 420, name: "The apple", line: "Round and round, then down the middle", from: [0.1, 0, 0], dt: 0.011, skip: 1200, size: 1.62, middle: [0, 0.62, 0], turn: true, go: (x, y, z) => [(z - 0.7) * x - 3.5 * y, 3.5 * x + (z - 0.7) * y, 0.6 + 0.95 * z - z ** 3 / 3 - (x * x + y * y) * (1 + 0.25 * z) + 0.1 * z * x ** 3],
    facts: ["The path winds up the outside like string on a ball and drops down the middle.", "It is named after Yoji Aizawa."] },
  { id: "claws", name: "The three claws", line: "One rule, turned three ways", from: [-1.48, -1.51, 2.04], dt: 0.0045, skip: 1600, size: 0.2, middle: [-2.6, -2.6, -2.6], go: (x, y, z) => [-1.4 * x - 4 * y - 4 * z - y * y, -1.4 * y - 4 * z - 4 * x - z * z, -1.4 * z - 4 * x - 4 * y - x * x],
    facts: ["The same rule holds in each of the three directions.", "It is named after Arne Dehli Halvorsen."] },
].map(Object.freeze));
/** One small step, worked out four times and averaged (Runge and Kutta). */
export function stepOn(flow, p, dt = flow.dt) {
  const { go } = flow, a = go(...p), b = go(p[0] + a[0] * dt / 2, p[1] + a[1] * dt / 2, p[2] + a[2] * dt / 2), c = go(p[0] + b[0] * dt / 2, p[1] + b[1] * dt / 2, p[2] + b[2] * dt / 2), d = go(p[0] + c[0] * dt, p[1] + c[1] * dt, p[2] + c[2] * dt);
  return [0, 1, 2].map(i => p[i] + dt / 6 * (a[i] + 2 * b[i] + 2 * c[i] + d[i]));
}
/** Into the room it is drawn in; `turn` stands its own z axis upright. */
export const placed = (flow, [x, y, z]) => (flow.turn ? [x, z, -y] : [x, y, z]).map((v, i) => (v - flow.middle[i]) * flow.size);
/** The way of one point as x, y, z and how fast it goes (0 to 1), four numbers each. */
export function flowPath(flow, many) {
  let p = flow.from; for (let i = 0; i < flow.skip; i++) p = stepOn(flow, p); const out = new Float32Array(many * 4); let most = 0;
  for (let i = 0; i < many; i++) { const at = placed(flow, p), speed = sqrt(dot(flow.go(...p), flow.go(...p))); out.set(at, i * 4); out[i * 4 + 3] = speed; most = Math.max(most, speed); p = stepOn(flow, p); } for (let i = 0; i < many; i++) out[i * 4 + 3] /= most; return out;
}
/** Two points that start a hair apart. `apart` is how far they are, in the rule's own numbers. */
export function createPair(flow, hair = 1e-5) {
  let a = flow.from; for (let i = 0; i < flow.skip; i++) a = stepOn(flow, a); let b = [a[0] + hair, a[1], a[2]], steps = 0;
  return Object.freeze({ step(n = 1) { for (let i = 0; i < n; i++) { a = stepOn(flow, a); b = stepOn(flow, b); steps++; } }, get a() { return placed(flow, a); }, get b() { return placed(flow, b); }, get apart() { return sqrt(dot(a.map((v, i) => v - b[i]), a.map((v, i) => v - b[i]))); }, get steps() { return steps; }, hair });
}
export const shapeById = id => SHAPES.find(s => s.id === id) ?? null;
export const flowById = id => FLOWS.find(s => s.id === id) ?? null;
