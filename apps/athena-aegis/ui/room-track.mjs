/**
 * AR-1: where the phone is, worked out from its motion sensor and from marks
 * on the floor. Pure maths on numbers and small grey pictures: no camera, no
 * page, nothing kept.
 *
 * The motion sensor says which way the phone points. The floor is taken as
 * flat and level, `height` below the camera, so a mark on it seen from a
 * known direction has a known place. As the phone moves, the same marks move
 * in the picture, and the one spot that explains all of them is where the
 * phone is now. On a bare floor there is nothing to follow, and only the
 * sensor is used.
 *
 * World: x right, y up, z toward the owner, metres. Camera: x right, y up,
 * looking along -z. A pose is { turn (3x3, rows), at }.
 */
const RAD = Math.PI / 180;

/** The camera's turn from a deviceorientation event and the screen's angle. */
export function turnOf(alpha, beta, gamma, screen = 0) {
  const [a, b, g, s] = [alpha, beta, gamma, -screen].map(n => (n || 0) * RAD), [ca, sa, cb, sb, cg, sg, cs, ss] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(g), Math.sin(g), Math.cos(s), Math.sin(s)];
  // Z-X-Y turns, as the W3C defines them: x east, y north, z up.
  const m = [ca * cg - sa * sb * sg, -sa * cb, ca * sg + sa * sb * cg, sa * cg + ca * sb * sg, ca * cb, sa * sg - ca * sb * cg, -cb * sg, sb, cb * cg];
  const row = i => [m[i] * cs + m[i + 1] * ss, -m[i] * ss + m[i + 1] * cs, m[i + 2]], [east, north, up] = [row(0), row(3), row(6)];
  return [...east, ...up, ...north.map(n => -n)];
}
/** Level, facing away from the owner, tipped down by some degrees. */
export const levelTurn = (down = 0) => { const c = Math.cos(down * RAD), s = Math.sin(down * RAD); return [1, 0, 0, 0, c, s, 0, -s, c]; };
export const toWorld = (m, [x, y, z]) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
const toCamera = (m, [x, y, z]) => [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z];
/** How far apart two turns are, in radians. */
export const between = (a, b) => { let sum = 0; for (let i = 0; i < 9; i++) sum += a[i] * b[i]; return Math.acos(Math.max(-1, Math.min(1, (sum - 1) / 2))); };

/** A lens: picture size and how many pixels one unit of slope covers. */
export const lensOf = (width, height, angle = 65) => ({ width, height, focal: Math.max(width, height) / 2 / Math.tan(angle * RAD / 2) });
/** Where a point in the room is in the picture, or null when it is behind. */
export function project(lens, pose, point) {
  const c = toCamera(pose.turn, [point[0] - pose.at[0], point[1] - pose.at[1], point[2] - pose.at[2]]); if (c[2] > -0.05) return null;
  return { x: lens.width / 2 - c[0] / c[2] * lens.focal, y: lens.height / 2 + c[1] / c[2] * lens.focal, far: -c[2] };
}
export const rayThrough = (lens, pose, x, y) => { const v = toWorld(pose.turn, [(x - lens.width / 2) / lens.focal, (lens.height / 2 - y) / lens.focal, -1]), long = Math.hypot(...v); return v.map(n => n / long); };
/** The floor under a point of the picture, or null at or above the horizon. */
export function floorAt(lens, pose, x, y, most = 12) {
  const v = rayThrough(lens, pose, x, y); if (v[1] > -0.04) return null; const t = -pose.at[1] / v[1]; if (t > most || t <= 0) return null;
  return [pose.at[0] + v[0] * t, 0, pose.at[2] + v[2] * t];
}

/** The turn at a moment, from the readings either side of it. */
export function createTurns(keep = 40) {
  const list = [];
  return Object.freeze({
    add(turn, when) { list.push({ turn, when }); if (list.length > keep) list.shift(); }, get last() { return list.at(-1)?.turn ?? null; }, clear() { list.length = 0; },
    at(when) {
      if (!list.length) return null; const next = list.findIndex(r => r.when >= when); if (next < 0) return list.at(-1).turn; if (!next) return list[0].turn;
      const a = list[next - 1], b = list[next], k = (when - a.when) / (b.when - a.when || 1); return square(a.turn.map((n, i) => n + (b.turn[i] - n) * k));
    },
    /** Radians a second around a moment. */
    speed(when, span = 80) { const a = this.at(when - span / 2), b = this.at(when + span / 2); return a ? between(a, b) / span * 1000 : 0; },
  });
}
function square(m) {
  const x = m.slice(0, 3), y = m.slice(3, 6), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = v => { const n = Math.hypot(...v); return v.map(c => c / n); }, a = unit(x), k = dot(a, y), b = unit(y.map((c, i) => c - k * a[i]));
  return [...a, ...b, a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

// --- Small grey pictures: { width, height, data } in three sizes.
export function pyramid(grey, width, height, levels = 3) {
  const list = [{ data: grey, width, height }];
  while (list.length < levels) { const from = list.at(-1), w = from.width >> 1, h = from.height >> 1, data = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = 2 * y * from.width + 2 * x; data[y * w + x] = (from.data[i] + from.data[i + 1] + from.data[i + from.width] + from.data[i + from.width + 1]) / 4; } list.push({ data, width: w, height: h }); }
  return list;
}
const sample = ({ data, width }, x, y) => { const ix = x | 0, iy = y | 0, fx = x - ix, fy = y - iy, i = iy * width + ix; return (data[i] * (1 - fx) + data[i + 1] * fx) * (1 - fy) + (data[i + width] * (1 - fx) + data[i + width + 1] * fx) * fy; };
const inside = (p, x, y, edge) => x >= edge && y >= edge && x < p.width - edge - 1 && y < p.height - edge - 1;
const R = 5, SIDE = 2 * R + 1, N = SIDE * SIDE;

/**
 * Find a patch of `from` in `to`. `warp` [a,b,c,d] is how the picture around
 * the mark stretches and turns between the two. Returns where it is and how
 * alike they look (1 is the same), or null.
 */
export function follow(from, to, x, y, warp, guessX, guessY) {
  const det = warp[0] * warp[3] - warp[1] * warp[2]; if (!(det > 0.05 && det < 20)) return null; const [a, b, c, d] = warp; let gx = guessX, gy = guessY, like = 0;
  for (let level = from.length - 1; level >= 0; level--) {
    const f = from[level], t = to[level], scale = 1 / (1 << level), cx = (x + 0.5) * scale - 0.5, cy = (y + 0.5) * scale - 0.5; let px = (gx + 0.5) * scale - 0.5, py = (gy + 0.5) * scale - 0.5; if (!inside(f, cx, cy, R + 1)) { if (level) continue; return null; }
    const base = patch, sx = slopeX, sy = slopeY; let mean = 0, i = 0;
    for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++, i++) { base[i] = sample(f, cx + u, cy + v); mean += base[i]; const du = (sample(f, cx + u + 1, cy + v) - sample(f, cx + u - 1, cy + v)) / 2, dv = (sample(f, cx + u, cy + v + 1) - sample(f, cx + u, cy + v - 1)) / 2; sx[i] = (d * du - c * dv) / det; sy[i] = (a * dv - b * du) / det; }
    mean /= N; let spread = 0; for (i = 0; i < N; i++) { base[i] -= mean; spread += base[i] * base[i]; } spread = Math.sqrt(spread / N); if (spread < 1.2) { if (level) continue; return null; }
    let xx = 0, xy = 0, yy = 0; for (i = 0; i < N; i++) { xx += sx[i] * sx[i]; xy += sx[i] * sy[i]; yy += sy[i] * sy[i]; } const whole = xx * yy - xy * xy; if (whole < 1e-3 * (xx + yy) ** 2 || !whole) { if (level) continue; return null; }
    const edge = 1 + R * Math.max(Math.abs(a) + Math.abs(b), Math.abs(c) + Math.abs(d));
    for (let round = 0; round < 10; round++) {
      if (!inside(t, px, py, edge)) return null; let m = 0; i = 0; for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++, i++) { seen[i] = sample(t, px + a * u + b * v, py + c * u + d * v); m += seen[i]; } m /= N; let s = 0; for (i = 0; i < N; i++) { seen[i] -= m; s += seen[i] * seen[i]; } s = Math.sqrt(s / N) || 1e-6;
      let ex = 0, ey = 0, match = 0; const gain = spread / s; for (i = 0; i < N; i++) { const off = base[i] - seen[i] * gain; ex += off * sx[i]; ey += off * sy[i]; match += base[i] * seen[i]; } like = match / N / spread / s;
      const mx = (yy * ex - xy * ey) / whole, my = (xx * ey - xy * ex) / whole; if (Math.hypot(mx, my) > 6) return null; px += mx; py += my; if (mx * mx + my * my < 4e-4) break;
    }
    gx = (px + 0.5) / scale - 0.5; gy = (py + 0.5) / scale - 0.5;
  }
  return like ? { x: gx, y: gy, like } : null;
}
const patch = new Float32Array(N), slopeX = new Float32Array(N), slopeY = new Float32Array(N), seen = new Float32Array(N);

/** The clearest marks of a picture, spread out: at most one in each cell. */
export function marksIn({ data, width, height }, wanted, cell = 18, least = 26) {
  const found = [];
  for (let cy = R + 2; cy < height - R - 3; cy += cell) for (let cx = R + 2; cx < width - R - 3; cx += cell) {
    let best = least, at = null;
    for (let y = cy; y < Math.min(cy + cell, height - R - 3); y += 2) for (let x = cx; x < Math.min(cx + cell, width - R - 3); x += 2) { if (!wanted(x, y)) continue; let xx = 0, xy = 0, yy = 0; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const i = (y + v) * width + x + u, dx = data[i + 1] - data[i - 1], dy = data[i + width] - data[i - width]; xx += dx * dx; xy += dx * dy; yy += dy * dy; } const weak = (xx + yy - Math.sqrt((xx - yy) ** 2 + 4 * xy * xy)) / 50; if (weak > best) { best = weak; at = { x, y, clear: weak }; } }
    if (at) found.push(at);
  }
  return found.sort((a, b) => b.clear - a.clear);
}

/** The place that best explains where the marks are seen, given the turn.
 * Marks that disagree with the rest (things that are not on the floor) lose
 * their say. */
export function placeFrom(marks, start) {
  let at = [...start], off = [];
  for (let round = 0; round < 8; round++) {
    const m = [1e-3, 0, 0, 1e-3, 0, 1e-3], v = start.map(n => n * 1e-3); let weights = 0;
    off = marks.map(({ point, ray }) => { const x = point[0] - at[0], y = point[1] - at[1], z = point[2] - at[2], along = x * ray[0] + y * ray[1] + z * ray[2], far = Math.hypot(x, y, z); return along <= 0 ? Infinity : Math.sqrt(Math.max(0, far * far - along * along)) / far; });
    const middle = [...off].sort((a, b) => a - b)[off.length >> 1] ?? 0, wide = Math.max(0.004, middle * 2.5);
    marks.forEach(({ point: p, ray: r }, i) => { const k = off[i] / wide; if (k >= 1 && round > 1 || off[i] === Infinity) return; const far = Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2]), w = (round > 1 ? (1 - k * k) ** 2 : 1 / (1 + k)) / (far * far); weights += w; const xx = w * (1 - r[0] * r[0]), xy = -w * r[0] * r[1], xz = -w * r[0] * r[2], yy = w * (1 - r[1] * r[1]), yz = -w * r[1] * r[2], zz = w * (1 - r[2] * r[2]); m[0] += xx; m[1] += xy; m[2] += xz; m[3] += yy; m[4] += yz; m[5] += zz; v[0] += xx * p[0] + xy * p[1] + xz * p[2]; v[1] += xy * p[0] + yy * p[1] + yz * p[2]; v[2] += xz * p[0] + yz * p[1] + zz * p[2]; });
    if (!weights) return null; const [a, b, c, d, e, f] = m, A = d * f - e * e, B = c * e - b * f, C = b * e - c * d, whole = a * A + b * B + c * C; if (Math.abs(whole) < 1e-12) return null;
    at = [(A * v[0] + B * v[1] + C * v[2]) / whole, (B * v[0] + (a * f - c * c) * v[1] + (b * c - a * e) * v[2]) / whole, (C * v[0] + (b * c - a * e) * v[1] + (a * d - b * b) * v[2]) / whole];
  }
  const wide = Math.max(0.006, ([...off].sort((a, b) => a - b)[off.length >> 1] ?? 0) * 2.5); return { at, good: off.map(o => o < wide) };
}

/**
 * Follows the phone. Give it each small picture with the turn it was taken
 * at; it returns the pose. `near` is the spot on the floor to watch around.
 */
export function createTracker(lens, { height = 1.4, reach = 2.2, most = 44 } = {}) {
  let at = [0, height, 0], key = null, held = 0, count = 0;
  function pick(images, pose, near, keep) {
    const marks = keep, taken = keep.map(k => [k.x, k.y]);
    const wanted = (x, y) => { const p = floorAt(lens, pose, x, y, 6); return p !== null && (!near || Math.hypot(p[0] - near[0], p[2] - near[2]) < reach); };
    for (const { x, y } of marksIn(images[0], wanted)) { if (marks.length >= most) break; if (taken.some(([a, b]) => Math.hypot(a - x, b - y) < 12)) continue; const point = floorAt(lens, pose, x, y, 6); if (point) marks.push({ x, y, point, bad: 0 }); }
    key = marks.length >= 8 ? { images, pose: { turn: pose.turn, at: [...pose.at] }, marks, first: marks.length } : null;
  }
  /** How the picture round a mark changes from the key picture to a new pose. */
  function change(mark, pose) {
    const to = (x, y) => { const p = floorAt(lens, key.pose, x, y, 40); return p && project(lens, pose, p); }, mid = project(lens, pose, mark.point), o = to(mark.x, mark.y), u = to(mark.x + 4, mark.y), v = to(mark.x, mark.y + 4); if (!mid || !o || !u || !v) return null;
    return { x: mid.x, y: mid.y, warp: [(u.x - o.x) / 4, (v.x - o.x) / 4, (u.y - o.y) / 4, (v.y - o.y) / 4] };
  }
  return Object.freeze({
    get at() { return at; }, get marks() { return count; }, get steady() { return held === 0 && count >= 8; },
    reset(next = height) { at = [0, next, 0]; key = null; count = 0; held = 0; },
    see(images, turn, { speed = 0, near = null } = {}) {
      const pose = { turn, at }; count = 0;
      if (speed > 1.6) { held++; return pose; }   // blurred, and the sensor and the picture disagree
      if (key) {
        const found = []; let area = 0;
        for (const mark of key.marks) { const guess = change(mark, pose), hit = guess && follow(key.images, images, mark.x, mark.y, guess.warp, guess.x, guess.y); if (!hit || hit.like < 0.8) { mark.bad++; continue; } area += guess.warp[0] * guess.warp[3] - guess.warp[1] * guess.warp[2]; found.push({ mark, point: mark.point, ray: rayThrough(lens, pose, hit.x, hit.y), hit }); }
        const solved = found.length >= 8 ? placeFrom(found, at) : null, good = solved?.good.filter(Boolean).length ?? 0;
        if (solved && good >= 8 && good > found.length * 0.5 && Math.hypot(...solved.at.map((n, i) => n - at[i])) < 0.4 + held * 0.05 && solved.at[1] > 0.1) {
          at = solved.at; held = 0; count = good; found.forEach((f, i) => { f.mark.bad = solved.good[i] ? 0 : f.mark.bad + 1; }); area /= found.length;
          if (good < 14 && good < key.first * 0.6 || area > 2.6 || area < 0.4) pick(images, { turn, at }, near, found.filter((_, i) => solved.good[i]).map(f => ({ x: f.hit.x, y: f.hit.y, point: f.point, bad: 0 }))); else key.marks = key.marks.filter(m => m.bad < 12);
          return { turn, at };
        }
        if (++held > 12) key = null; return pose;
      }
      pick(images, pose, near, []); held = key ? 0 : held + 1; count = key ? key.marks.length : 0; return pose;
    },
  });
}
