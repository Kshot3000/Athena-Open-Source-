/**
 * PHYSICS-2: the newer things of the Physics playground, with no drawing: two
 * pendulums that part, worlds round a star, a sheet of silk, and falling
 * through air. As in physics-sim.mjs one unit is a quarter of a metre.
 */
import { UNITS, fallTime } from "./physics-sim.mjs";

/**
 * Double pendulums that start a hair apart. Each one is an arm on an arm, both
 * equally long and equally heavy, with no friction. Their exact equations are
 * followed in steps of 1/600 of a second (Runge-Kutta, fourth order).
 */
export const CHAOS = Object.freeze({ count: 5, arm: 2.15, apart: 0.01 * Math.PI / 180, first: 2.25, second: 2.6, parted: 1 });
export function createChaos({ gravity, count = CHAOS.count, arm = CHAOS.arm, apart = CHAOS.apart }) {
  const state = new Float64Array(count * 4), k = [0, 1, 2, 3].map(() => new Float64Array(4)), now = new Float64Array(4); let g = gravity * UNITS, time = 0, split = 0, bank = 0, pinned = false; const STEP = 1 / 600;
  const rate = (s, out) => { const [a, b, u, v] = s, d = a - b, sin = Math.sin(d), cos = Math.cos(d), under = arm * (3 - Math.cos(2 * d)); out[0] = u; out[1] = v;
    out[2] = (-3 * g * Math.sin(a) - g * Math.sin(a - 2 * b) - 2 * sin * (v * v * arm + u * u * arm * cos)) / under; out[3] = 2 * sin * (2 * u * u * arm + 2 * g * Math.cos(a) + v * v * arm * cos) / under; };
  function advance(i) {
    const s = state.subarray(i * 4, i * 4 + 4); rate(s, k[0]);
    for (const [n, part] of [[1, 0.5], [2, 0.5], [3, 1]]) { for (let j = 0; j < 4; j++) now[j] = s[j] + k[n - 1][j] * STEP * part; rate(now, k[n]); }
    for (let j = 0; j < 4; j++) s[j] += (k[0][j] + 2 * k[1][j] + 2 * k[2][j] + k[3][j]) * STEP / 6;
  }
  function set(a, b) { for (let i = 0; i < count; i++) state.set([a + i * apart, b, 0, 0], i * 4); time = split = bank = 0; }
  /** Where the joint and the end of one hang, below and beside the pivot. */
  const place = i => { const a = state[i * 4], b = state[i * 4 + 1], x = Math.sin(a) * arm, y = -Math.cos(a) * arm; return [x, y, x + Math.sin(b) * arm, y - Math.cos(b) * arm]; };
  const spread = () => { let far = 0; const [, , x, y] = place(0); for (let i = 1; i < count; i++) { const [, , p, q] = place(i); far = Math.max(far, Math.hypot(p - x, q - y)); } return far; };
  set(CHAOS.first, CHAOS.second);
  return Object.freeze({
    count, arm, place, spread, set, get time() { return time; }, /** Seconds until they were a quarter of a metre apart, or 0. */ get split() { return split; }, setGravity(next) { g = next * UNITS; },
    /** Speed and height together, which never change by themselves. */
    energy(i) { const [a, b, u, v] = state.subarray(i * 4, i * 4 + 4); return arm * arm * (u * u + v * v / 2 + u * v * Math.cos(a - b)) - g * arm * (2 * Math.cos(a) + Math.cos(b)); },
    /** Hold the end at a point, as far as the arms reach. */
    hold(x, y) { const far = Math.min(arm * 1.999, Math.max(0.05, Math.hypot(x, y))), way = Math.atan2(x, -y), bend = Math.acos(Math.min(1, far / 2 / arm)), side = Math.sin(state[1] - state[0]) >= 0 ? 1 : -1; set(way - bend * side, way + bend * side); pinned = true; }, release() { pinned = false; },
    run(seconds) { if (pinned) return; bank = Math.min(0.05, bank + seconds); while (bank >= STEP) { for (let i = 0; i < count; i++) advance(i); bank -= STEP; time += STEP; } if (!split && spread() > CHAOS.parted) split = time; },
  });
}

/**
 * Worlds round a star, seen from above: every world pulls on every other one,
 * and on a ring of dust that pulls on nothing. The worlds are far heavier
 * against their star than real ones, so that one can watch them pull.
 */
export const ORBITS = Object.freeze({ star: 62, sun: 0.95, most: 12, edge: 34, inner: 5.6, outer: 9.2 });
export const ringSpeed = r => Math.sqrt(ORBITS.star / r);
export const worldSize = mass => 0.30 * Math.cbrt(mass / 0.4);
export function createOrbits({ dust = 2400, seed = 7 } = {}) {
  const chance = () => (seed = seed * 48271 % 2147483647) / 2147483647, bodies = [], events = [], grain = new Float32Array(dust * 4); let id = 0, bank = 0, swallowed = 0, lost = 0; const STEP = 1 / 240;
  const add = (x, z, u, w, mass) => { const body = { id: id++, x, z, u, w, mass, r: worldSize(mass), age: 0 }; bodies.push(body); if (bodies.length > ORBITS.most) bodies.shift(); return body; };
  const round = (r, angle, mass) => add(Math.cos(angle) * r, Math.sin(angle) * r, -Math.sin(angle) * ringSpeed(r), Math.cos(angle) * ringSpeed(r), mass);
  function reset() {
    bodies.length = events.length = 0; swallowed = lost = 0; for (const [r, angle, mass] of [[2.7, 0.4, 0.3], [4.3, 2.6, 0.5], [11.2, 4.4, 1.5]]) round(r, angle, mass);
    for (let i = 0; i < dust; i++) { const r = Math.sqrt(ORBITS.inner ** 2 + chance() * (ORBITS.outer ** 2 - ORBITS.inner ** 2)), a = chance() * Math.PI * 2, v = ringSpeed(r) * (0.99 + chance() * 0.02); grain.set([Math.cos(a) * r, Math.sin(a) * r, -Math.sin(a) * v, Math.cos(a) * v], i * 4); }
  }
  /** Pull at a place, from the star and every world but one. */
  function pull(x, z, but, out) { let far = x * x + z * z + 0.02, k = -ORBITS.star / (far * Math.sqrt(far)); out[0] = x * k; out[1] = z * k; for (const b of bodies) { if (b === but) continue; const dx = b.x - x, dz = b.z - z; far = dx * dx + dz * dz + 0.03; k = b.mass / (far * Math.sqrt(far)); out[0] += dx * k; out[1] += dz * k; } }
  const force = [0, 0];
  function step() {
    for (const b of bodies) { b.x += b.u * STEP / 2; b.z += b.w * STEP / 2; }
    const kicks = bodies.map(b => { pull(b.x, b.z, b, force); return [force[0], force[1]]; }); bodies.forEach((b, i) => { b.u += kicks[i][0] * STEP; b.w += kicks[i][1] * STEP; b.x += b.u * STEP / 2; b.z += b.w * STEP / 2; b.age += STEP; });
    for (let i = bodies.length - 1; i >= 0; i--) {
      const b = bodies[i]; if (!b) continue; const far = Math.hypot(b.x, b.z); if (far < ORBITS.sun * 0.9) { bodies.splice(i, 1); swallowed++; events.push({ kind: "star", x: b.x, z: b.z, mass: b.mass }); continue; } if (far > ORBITS.edge) { bodies.splice(i, 1); lost++; events.push({ kind: "gone" }); continue; }
      for (let j = i - 1; j >= 0; j--) { const c = bodies[j]; if (Math.hypot(b.x - c.x, b.z - c.z) > (b.r + c.r) * 0.85) continue; const [big, small] = b.mass > c.mass ? [b, c] : [c, b], all = big.mass + small.mass; big.u = (big.u * big.mass + small.u * small.mass) / all; big.w = (big.w * big.mass + small.w * small.mass) / all; big.x = (big.x * big.mass + small.x * small.mass) / all; big.z = (big.z * big.mass + small.z * small.mass) / all; big.mass = all; big.r = worldSize(all); bodies.splice(bodies.indexOf(small), 1); events.push({ kind: "joined", x: big.x, z: big.z, mass: small.mass }); break; }
    }
  }
  /** The dust takes one step a picture: it is only looked at. */
  function sweep(dt) { for (let i = 0; i < dust; i++) { const at = i * 4; let x = grain[at] + grain[at + 2] * dt / 2, z = grain[at + 1] + grain[at + 3] * dt / 2; pull(x, z, null, force); grain[at + 2] += force[0] * dt; grain[at + 3] += force[1] * dt; grain[at] = x + grain[at + 2] * dt / 2; grain[at + 1] = z + grain[at + 3] * dt / 2; } }
  reset();
  return Object.freeze({
    bodies, events, grain, dust, reset, add, get swallowed() { return swallowed; }, get lost() { return lost; },
    /** Put one down at a place so that it goes round. */
    circle(x, z, mass) { const r = Math.max(1.6, Math.hypot(x, z)), a = Math.atan2(z, x); return round(r, a, mass); },
    /** Where one thrown from here would go: x and z, one after the other. */
    path(x, z, u, w, seconds = 7, points = 90) { const out = new Float32Array(points * 2), dt = seconds / points / 6; let n = 0; for (; n < points; n++) { for (let k = 0; k < 6; k++) { pull(x + u * dt / 2, z + w * dt / 2, null, force); x += u * dt / 2; z += w * dt / 2; u += force[0] * dt; w += force[1] * dt; x += u * dt / 2; z += w * dt / 2; } if (Math.hypot(x, z) < ORBITS.sun || Math.hypot(x, z) > ORBITS.edge) break; out[n * 2] = x; out[n * 2 + 1] = z; } return out.subarray(0, n * 2); },
    run(seconds) { bank = Math.min(bank + seconds, 0.05); let gone = 0; while (bank >= STEP) { step(); bank -= STEP; gone += STEP; } if (gone) sweep(gone); },
  });
}

/**
 * A sheet of silk: points held at their distance from their neighbours. It
 * falls on a ball and on the floor, billows where there is air, and slides off
 * the edge of the plate. Small steps keep it from stretching.
 */
export const SILK = Object.freeze({ side: 8.4, ball: 1.75, at: [0, 1.75, 0], from: 6.4 });
export function createSilk({ gravity, air = 0, many = 61, side = SILK.side, edge = 8.5 }) {
  const n = many * many, at = new Float32Array(n * 3), was = new Float32Array(n * 3), speed = new Float32Array(n * 3), facing = new Float32Array(n * 3), gap = side / (many - 1), links = []; let g = gravity * UNITS, thick = air, wind = 0, time = 0, bank = 0, held = null, calm = 0;
  const join = (a, b, far, give) => links.push(a, b, far, give);
  // The ones that share no point come one after the other, so no side is favoured.
  for (const [dx, dy, give] of [[1, 0, 0], [0, 1, 0], [1, 1, 1], [-1, 1, 1], [2, 0, 2], [0, 2, 2]]) for (let odd = 0; odd < 2; odd++) for (let y = 0; y + dy < many; y++) for (let x = Math.max(0, -dx); x + Math.max(0, dx) < many; x++) if ((dx ? Math.floor(x / Math.abs(dx)) : Math.floor(y / dy)) % 2 === odd) join(y * many + x, (y + dy) * many + x + dx, Math.hypot(dx, dy) * gap, give);
  const pair = new Uint16Array(links.length / 2), length = new Float32Array(links.length / 4), give = new Float32Array(links.length / 4); for (let i = 0; i < length.length; i++) { pair[i * 2] = links[i * 4]; pair[i * 2 + 1] = links[i * 4 + 1]; length[i] = links[i * 4 + 2]; give[i] = [1, 0.55, 0.10][links[i * 4 + 3]]; }
  function reset() {
    for (let y = 0; y < many; y++) for (let x = 0; x < many; x++) { const i = (y * many + x) * 3, u = (x / (many - 1) - 0.5) * side, v = (y / (many - 1) - 0.5) * side, turn = 0.5; at[i] = u * Math.cos(turn) - v * Math.sin(turn) + 0.35; at[i + 1] = SILK.from + 0.10 * Math.sin(u * 1.1 + 0.4) * Math.cos(v * 0.8); at[i + 2] = u * Math.sin(turn) + v * Math.cos(turn); }
    was.set(at); speed.fill(0); time = bank = calm = 0; held = null; face();
  }
  function face() {
    for (let y = 0; y < many; y++) for (let x = 0; x < many; x++) {
      const l = (y * many + Math.max(0, x - 1)) * 3, r = (y * many + Math.min(many - 1, x + 1)) * 3, d = (Math.max(0, y - 1) * many + x) * 3, u = (Math.min(many - 1, y + 1) * many + x) * 3, ax = at[r] - at[l], ay = at[r + 1] - at[l + 1], az = at[r + 2] - at[l + 2], bx = at[u] - at[d], by = at[u + 1] - at[d + 1], bz = at[u + 2] - at[d + 2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, far = Math.hypot(nx, ny, nz) || 1, i = (y * many + x) * 3; facing[i] = -nx / far; facing[i + 1] = -ny / far; facing[i + 2] = -nz / far;
    }
  }
  const SMALL = 1 / 720, [bx, by, bz] = SILK.at, R = SILK.ball + 0.05;
  function step(dt) {
    // Air pushes on a sheet only where it moves through it face first.
    const push = thick * 3.2, blow = wind ? wind * (0.75 + 0.45 * Math.sin(time * 1.9) + 0.25 * Math.sin(time * 5.3)) : 0; time += dt;
    for (let i = 0; i < n * 3; i += 3) {
      let vx = speed[i], vy = speed[i + 1] - g * dt, vz = speed[i + 2]; if (push) { const nx = facing[i], ny = facing[i + 1], nz = facing[i + 2], through = (vx - blow) * nx + vy * ny + (vz - blow * 0.35) * nz, back = Math.max(-0.5, Math.min(0.5, through * push * dt)) ; vx -= nx * back; vy -= ny * back; vz -= nz * back; }
      was[i] = at[i]; was[i + 1] = at[i + 1]; was[i + 2] = at[i + 2]; at[i] += vx * dt; at[i + 1] += vy * dt; at[i + 2] += vz * dt;
    }
    for (let k = 0; k < length.length; k++) { const a = pair[k * 2] * 3, b = pair[k * 2 + 1] * 3, dx = at[b] - at[a], dy = at[b + 1] - at[a + 1], dz = at[b + 2] - at[a + 2], far = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, move = (far - length[k]) / far * 0.5 * give[k]; at[a] += dx * move; at[a + 1] += dy * move; at[a + 2] += dz * move; at[b] -= dx * move; at[b + 1] -= dy * move; at[b + 2] -= dz * move; }
    if (held) for (const { i, off } of held.points) { at[i] += (held.to[0] + off[0] - at[i]) * 0.35; at[i + 1] += (held.to[1] + off[1] - at[i + 1]) * 0.35; at[i + 2] += (held.to[2] + off[2] - at[i + 2]) * 0.35; }
    const grip = 0.06; for (let i = 0; i < n * 3; i += 3) {
      const dx = at[i] - bx, dy = at[i + 1] - by, dz = at[i + 2] - bz, far = dx * dx + dy * dy + dz * dz; if (far < R * R) { const d = Math.sqrt(far) || 1e-6, k = R / d; at[i] = bx + dx * k; at[i + 1] = by + dy * k; at[i + 2] = bz + dz * k; const rx = at[i] - was[i], ry = at[i + 1] - was[i + 1], rz = at[i + 2] - was[i + 2]; at[i] -= rx * grip; at[i + 1] -= ry * grip; at[i + 2] -= rz * grip; }
      // Two sheets on the floor lie a hair apart, or they would flicker.
      if (at[i + 1] < 0.05 && at[i + 1] > -0.6 && at[i] * at[i] + at[i + 2] * at[i + 2] < edge * edge) { at[i + 1] = 0.05; at[i] += (was[i] - at[i]) * 0.25; at[i + 2] += (was[i + 2] - at[i + 2]) * 0.25; }
      const keep = (1 - 0.35 * dt) / dt; speed[i] = (at[i] - was[i]) * keep; speed[i + 1] = (at[i + 1] - was[i + 1]) * keep; speed[i + 2] = (at[i + 2] - was[i + 2]) * keep;
    }
  }
  reset();
  return Object.freeze({
    many, at, facing, reset, setGravity(next, air) { g = next * UNITS; thick = air; calm = 0; }, setWind(next) { wind = next; calm = 0; },
    /** Nothing has moved to speak of for a second. */
    get still() { return !held && !wind && calm > 1; }, get stretch() { let worst = 0; for (let k = 0; k < length.length; k++) if (give[k] === 1) { const a = pair[k * 2] * 3, b = pair[k * 2 + 1] * 3; worst = Math.max(worst, Math.hypot(at[a] - at[b], at[a + 1] - at[b + 1], at[a + 2] - at[b + 2]) / length[k]); } return worst; },
    /** The point of the sheet nearest to a ray, or null: { index, at }. */
    under(from, way, reach) { let best = Infinity, index = -1; for (let i = 0; i < n; i++) { const x = at[i * 3] - from[0], y = at[i * 3 + 1] - from[1], z = at[i * 3 + 2] - from[2], t = x * way[0] + y * way[1] + z * way[2]; if (t < 0) continue; const off = Math.hypot(x - way[0] * t, y - way[1] * t, z - way[2] * t); if (off < reach && t + off * 2 < best) { best = t + off * 2; index = i; } } return index < 0 ? null : { index, at: [at[index * 3], at[index * 3 + 1], at[index * 3 + 2]] }; },
    grab(index) { const to = [at[index * 3], at[index * 3 + 1], at[index * 3 + 2]], points = []; for (let i = 0; i < n * 3; i += 3) { const off = [at[i] - to[0], at[i + 1] - to[1], at[i + 2] - to[2]]; if (Math.hypot(...off) < gap * 1.6) points.push({ i, off }); } held = { to, points }; calm = 0; }, drag(to) { if (held) held.to = [to[0], Math.max(0.1, to[1]), to[2]]; }, release() { held = null; calm = 0; },
    run(seconds) { bank = Math.min(bank + seconds, 1 / 40); let steps = 0; while (bank >= SMALL) { step(SMALL); bank -= SMALL; if (++steps % 6 === 0) face(); } face(); let fast = 0; for (let i = 0; i < n * 3; i += 9) fast = Math.max(fast, Math.abs(speed[i]) + Math.abs(speed[i + 1]) + Math.abs(speed[i + 2])); calm = fast < 0.25 ? calm + seconds : 0; },
  });
}

/** What falls: a stone ball and a feather, with what the air can push on. */
export const FALLERS = Object.freeze({ ball: { mass: 7, face: 0.47 * 0.0366 }, feather: { mass: 0.0002, face: 1.2 * 0.002 } });
/** The speed at which air carries a thing's whole weight, in metres a second. */
export const topSpeed = ({ mass, face }, gravity, air) => air > 0 ? Math.sqrt(2 * mass * gravity / (air * face)) : Infinity;
/** Metres fallen after some seconds, through still air (the exact answer). */
export function fallenInAir(thing, gravity, air, seconds) {
  const top = topSpeed(thing, gravity, air); if (!Number.isFinite(top) || top > 1e4) return gravity * seconds * seconds / 2;
  const x = gravity * seconds / top; return top * top / gravity * (x > 20 ? x - Math.LN2 : Math.log(Math.cosh(x)));
}
/** Seconds to fall some metres through air. */
export function fallTimeInAir(thing, metres, gravity, air) {
  const top = topSpeed(thing, gravity, air); if (!Number.isFinite(top) || !(gravity > 0)) return fallTime(metres, gravity);
  const x = gravity * metres / top ** 2; return top / gravity * (x > 20 ? x + Math.LN2 : Math.acosh(Math.exp(x)));
}
