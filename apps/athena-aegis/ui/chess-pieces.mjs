/** CHESS-1: the shapes of the pieces, made from outlines here. One board
 * square is 1 wide. Each is { stone, gold }: two geometries. */
const curve = (points, steps = 5) => { // a smooth line through the points; a repeated point keeps a corner
  const out = []; for (let i = 0; i < points.length - 1; i++) { const p = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]]; if (p[1][0] === p[2][0] && p[1][1] === p[2][1]) continue; for (let s = 0; s < steps; s++) { const t = s / steps; out.push([0, 1].map(k => 0.5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * t + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t * t + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t ** 3))); } } out.push(points.at(-1)); return out;
};
const foot = r => [[0, 0], [r, 0], [r, 0], [r, 0.07], [r * 0.97, 0.1], [r * 0.97, 0.1], [r * 0.86, 0.13], [r * 0.9, 0.17], [r * 0.78, 0.24]];
const TURNED = {
  p: { line: [...foot(0.31), [0.15, 0.36], [0.105, 0.52], [0.105, 0.52], [0.18, 0.55], [0.18, 0.58], [0.11, 0.61], [0.165, 0.68], [0.185, 0.76], [0.16, 0.85], [0.09, 0.91], [0, 0.93]], band: [0.182, 0.565] },
  r: { line: [...foot(0.35), [0.22, 0.38], [0.19, 0.66], [0.19, 0.66], [0.26, 0.72], [0.27, 0.77], [0.27, 0.77], [0.27, 0.82], [0.27, 0.82], [0.17, 0.82], [0.17, 0.82], [0.16, 0.78], [0, 0.78]], band: [0.262, 0.72] },
  b: { line: [...foot(0.34), [0.17, 0.4], [0.115, 0.7], [0.115, 0.7], [0.2, 0.74], [0.2, 0.77], [0.115, 0.81], [0.17, 0.9], [0.185, 1.0], [0.14, 1.12], [0.055, 1.22], [0.055, 1.22], [0.06, 1.27], [0.035, 1.31], [0, 1.32]], band: [0.203, 0.755] },
  q: { line: [...foot(0.38), [0.19, 0.44], [0.125, 0.88], [0.125, 0.88], [0.225, 0.92], [0.225, 0.96], [0.135, 1.0], [0.16, 1.1], [0.235, 1.28], [0.235, 1.28], [0.2, 1.3], [0.17, 1.27], [0.1, 1.36], [0, 1.38]], band: [0.228, 0.94] },
  k: { line: [...foot(0.4), [0.2, 0.46], [0.14, 0.96], [0.14, 0.96], [0.24, 1.0], [0.24, 1.05], [0.15, 1.09], [0.165, 1.2], [0.225, 1.38], [0.225, 1.38], [0.19, 1.42], [0.08, 1.48], [0, 1.49]], band: [0.243, 1.025] },
};
export const TALL = Object.freeze({ p: 0.93, r: 0.98, n: 1.16, b: 1.32, q: 1.47, k: 1.74 });

function join(T, parts) { // several geometries into one, without their textures
  const size = parts.reduce((s, g) => s + (g.index ? g.index.count : g.attributes.position.count), 0), at = new Float32Array(size * 3), normal = new Float32Array(size * 3); let k = 0;
  for (const g of parts) { const n = g.index ? g.index.count : g.attributes.position.count; for (let i = 0; i < n; i++, k++) { const v = g.index ? g.index.array[i] : i; for (let c = 0; c < 3; c++) { at[k * 3 + c] = g.attributes.position.array[v * 3 + c]; normal[k * 3 + c] = g.attributes.normal.array[v * 3 + c]; } } g.dispose(); }
  const out = new T.BufferGeometry(); out.setAttribute("position", new T.BufferAttribute(at, 3)); out.setAttribute("normal", new T.BufferAttribute(normal, 3)); return out;
}
const lathe = (T, points, sides) => new T.LatheGeometry(points.map(([x, y]) => new T.Vector2(Math.max(0, x), y)), sides);
const ring = (T, [r, y], sides, thick = 0.02) => { const points = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI * 2; points.push(new T.Vector2(r + Math.cos(a) * thick, y + Math.sin(a) * thick)); } return new T.LatheGeometry(points, sides); };
const block = (T, w, h, d, x, y, z, turn = 0) => { const g = new T.ExtrudeGeometry(box(T, w, h), { depth: d, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }); g.translate(0, 0, -d / 2); g.translate(x, y, z); if (turn) g.rotateY(turn); return g; };
/** One tooth of a round tower: a piece of a ring with soft edges. */
const merlon = (T, inner, outer, half, low, tall, turn, steps) => { const soft = 0.012, points = []; for (let i = 0; i <= steps; i++) { const a = -half + 2 * half * i / steps; points.push(new T.Vector2(Math.cos(a) * (outer - soft), Math.sin(a) * (outer - soft))); } for (let i = steps; i >= 0; i--) { const a = -half + 2 * half * i / steps; points.push(new T.Vector2(Math.cos(a) * (inner + soft), Math.sin(a) * (inner + soft))); } const g = new T.ExtrudeGeometry(new T.Shape(points), { depth: tall - soft * 2, bevelEnabled: true, bevelSize: soft, bevelThickness: soft, bevelSegments: 2 }); g.rotateX(-Math.PI / 2); g.translate(0, low + soft, 0); g.rotateY(turn); return g; };
const box = (T, w, h) => new T.Shape([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => new T.Vector2(x, y)));

// A horse's head from the side, facing +x: chest, throat, jaw, muzzle, brow, ears, mane.
const HORSE = [[0.2, 0.2], [0.23, 0.32], [0.17, 0.46], [0.1, 0.58], [0.1, 0.66], [0.17, 0.665], [0.25, 0.62], [0.33, 0.6], [0.385, 0.635], [0.4, 0.7], [0.36, 0.77], [0.27, 0.86], [0.19, 0.96], [0.13, 1.04], [0.115, 1.15], [0.115, 1.15], [0.05, 1.07], [0.05, 1.07], [-0.03, 1.05], [-0.13, 0.98], [-0.21, 0.84], [-0.245, 0.66], [-0.245, 0.48], [-0.22, 0.32], [-0.2, 0.2]];
function horse(T, fine) {
  const outline = curve(HORSE, fine ? 5 : 3), shape = new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y))), g = new T.ExtrudeGeometry(shape, { depth: 0.12, steps: 1, bevelEnabled: true, bevelThickness: 0.085, bevelSize: 0.055, bevelOffset: -0.05, bevelSegments: fine ? 7 : 4 }); g.translate(0, 0, -0.06);
  const at = g.attributes.position; for (let i = 0; i < at.count; i++) { const x = at.array[i * 3], y = at.array[i * 3 + 1]; // Slim at the muzzle and the ears, full at the neck and cheek.
    const muzzle = Math.max(0, Math.min(1, (x - 0.12) / 0.26)), top = Math.max(0, Math.min(1, (y - 0.92) / 0.2)), low = Math.max(0, Math.min(1, (0.5 - y) / 0.3)); at.array[i * 3 + 2] *= (1 - muzzle * 0.42) * (1 - top * 0.45) * (1 + low * 0.35); }
  g.computeVertexNormals(); return g;
}
/** Smooth the flat shading an extrusion leaves, except across real edges. */
function soften(g, limit = 0.45) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, near = new Map(); for (let i = 0; i < p.length; i += 3) { const key = `${Math.round(p[i] * 2e3)},${Math.round(p[i + 1] * 2e3)},${Math.round(p[i + 2] * 2e3)}`; if (!near.has(key)) near.set(key, []); near.get(key).push(i); }
  const out = new Float32Array(n.length); for (const group of near.values()) for (const i of group) { let x = 0, y = 0, z = 0; for (const j of group) if (n[i] * n[j] + n[i + 1] * n[j + 1] + n[i + 2] * n[j + 2] > limit) { x += n[j]; y += n[j + 1]; z += n[j + 2]; } const l = Math.hypot(x, y, z) || 1; out[i] = x / l; out[i + 1] = y / l; out[i + 2] = z / l; } g.attributes.normal.array.set(out); return g;
}
export function makePieces(T, phone) {
  const sides = phone ? 28 : 48, made = {}; for (const [type, { line, band }] of Object.entries(TURNED)) {
    const stone = [lathe(T, curve(line, phone ? 3 : 5), sides)], gold = [ring(T, band, sides), ring(T, [line[1][0] * 0.97, 0.085], sides, 0.014)];
    if (type === "r") for (let i = 0; i < 6; i++) stone.push(merlon(T, 0.172, 0.268, 0.30, 0.8, 0.125, i * Math.PI / 3, phone ? 3 : 6)); // battlements
    if (type === "q") { for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, bead = new T.SphereGeometry(0.036, 12, 8); bead.translate(Math.cos(a) * 0.222, 1.3, Math.sin(a) * 0.222); gold.push(bead); } const orb = new T.SphereGeometry(0.062, 18, 12); orb.translate(0, 1.41, 0); gold.push(orb); }
    if (type === "k") gold.push(block(T, 0.05, 0.24, 0.045, 0, 1.61, 0), block(T, 0.17, 0.05, 0.045, 0, 1.635, 0));
    if (type === "b") { const tip = new T.SphereGeometry(0.045, 14, 10); tip.translate(0, 1.29, 0); gold.push(tip); }
    made[type] = { stone: join(T, stone), gold: join(T, gold) };
  }
  const head = soften(horse(T, !phone)), eyes = [-1, 1].map(s => { const e = new T.SphereGeometry(0.022, 10, 8); e.translate(0.15, 0.875, s * 0.105); return e; });
  made.n = { stone: join(T, [lathe(T, curve([...foot(0.35), [0.25, 0.27], [0, 0.29]], phone ? 3 : 5), sides), head]), gold: join(T, [ring(T, [0.265, 0.245], sides, 0.018), ring(T, [0.34, 0.085], sides, 0.014), ...eyes]) }; return made;
}
