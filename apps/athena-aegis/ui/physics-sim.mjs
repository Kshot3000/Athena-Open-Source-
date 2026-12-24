/**
 * PHYSICS-1: the bodies of the Physics playground, with no drawing. The tower
 * and the dominoes run on cannon-es (MIT). The cradle, the pendulum wave and
 * the falling race follow their own equations, so they stay exact.
 *
 * Everything is drawn four times life size: one unit is a quarter of a metre.
 */
import { Body, Box, ContactMaterial, GSSolver, Material, Plane, NaiveBroadphase, Sphere, Vec3, World } from "./vendor/cannon/cannon-es.min.js";

export const UNITS = 4;
export const STEP = 1 / 120;
const EDGE = 15;   // pieces past this radius fall off, unless the plate is smaller

/** Where the pieces stand: { size (half), at, turn (radians about up), tint }. */
export function towerPieces(layers) {
  const list = [];
  for (let layer = 0; layer < layers; layer++) for (let i = -1; i <= 1; i++) {
    const across = layer % 2 === 1, x = i * 1.01;
    list.push({ size: [0.5, 0.3, 1.5], at: [across ? 0 : x, 0.3 + layer * 0.6, across ? x : 0], turn: across ? Math.PI / 2 : 0, tint: (layer * 3 + i + 1) % 7 === 3 ? 1 : (layer + i) % 2 === 0 ? 0 : 2 });
  }
  return list;
}
/** A spiral from the outside in, evenly spaced along the curve. */
export function dominoPieces(count) {
  const list = [], gap = 0.86, tighten = 0.29; let angle = 0;
  for (let i = 0; i < count; i++) {
    const r = 9.4 - tighten * angle, x = Math.cos(angle) * r, z = Math.sin(angle) * r, dx = -Math.sin(angle) * r - Math.cos(angle) * tighten, dz = Math.cos(angle) * r - Math.sin(angle) * tighten;
    list.push({ size: [0.52, 1, 0.13], at: [x, 1, z], turn: Math.atan2(dx, dz), tint: i % 9 === 8 ? 1 : 0 }); angle += gap / r;
  }
  return list;
}

/** A small temple: steps, twelve columns, beams, slabs and a gabled roof, laid
 *  on each other with nothing to hold them, as the real ones were. A golden
 *  ball lies inside. `shape` says what a piece looks like when it is no block. */
export function templePieces() {
  const list = [], put = (size, at, tint, more = {}) => list.push({ size, at, turn: 0, tint, ...more }), across = [-3.4, -2.04, -0.68, 0.68, 2.04, 3.4], step = 0.5, tall = 1.42, top = step + tall * 2;
  put([4.3, 0.15, 3.1], [0, 0.15, 0], 0); put([3.95, 0.10, 2.75], [0, 0.40, 0], 0);
  const column = (x, z) => put([0.34, tall, 0.34], [x, step + tall, z], 0, { shape: "column" }); for (const z of [-2.1, 2.1]) for (const x of across) column(x, z); for (const x of [-3.4, 3.4]) for (const z of [-0.7, 0.7]) column(x, z);
  // The beams meet over the middle of a column, and the outer ones reach the end of the row.
  for (const z of [-2.1, 2.1]) for (let i = 0; i < 5; i++) { const from = i ? across[i] : -3.74, to = i < 4 ? across[i + 1] : 3.74; put([(to - from) / 2 - 0.004, 0.22, 0.34], [(from + to) / 2, top + 0.22, z], 2); }
  for (const x of [-3.4, 3.4]) put([0.34, 0.22, 1.05], [x, top + 0.22, 0], 2);
  for (let i = -2; i <= 2; i++) put([0.752, 0.09, 2.55], [i * 1.51, top + 0.53, 0], 0);
  for (const z of [-1.72, 0, 1.72]) put([3.85, 0.68, 0.856], [0, top + 0.62 + 0.68, z], 0, { shape: "gable" });
  put([0.46, 0.46, 0.46], [0, step + 0.46, 0], 2); put([0.5, 0.5, 0.5], [0, step + 0.92 + 0.5, 0], 1, { shape: "ball" }); return list;
}

/** Where the button's ball goes: the capitals of the front row. Lower down it
 *  takes one or two columns and the roof stays up. */
export const TEMPLE_AIM = Object.freeze({ low: 2.95, high: 3.35, z: 2 });

/** What a piece is to the engine. A gable is three boxes, one on the other. */
function solid(body, { size: [x, y, z], shape }) {
  if (shape === "ball") return body.addShape(new Sphere(x)); if (shape !== "gable") return body.addShape(new Box(new Vec3(x, y, z)));
  for (const [low, high, wide] of [[-1, -0.6, 0.97], [-0.6, 0, 0.72], [0, 0.72, 0.36]]) body.addShape(new Box(new Vec3(x * wide, y * (high - low) / 2, z)), new Vec3(0, y * (low + high) / 2, 0)); return body;
}
const volume = ({ size: [x, y, z], shape }) => x * y * z * (shape === "gable" ? 0.55 : 1);
/** How long a pile can be turned back, in pictures. */
export const BACK = 60 * 45;

/**
 * One table of loose pieces. `hits` collects what struck what since it was
 * last emptied: { index, speed }. It remembers where everything was, so its
 * time can be run backward.
 */
export function createPile(pieces, { gravity, slip = 0.42, grip = 0.6, settle = false, edge = EDGE }) {
  const world = new World({ gravity: new Vec3(0, -gravity * UNITS, 0), allowSleep: true }), stone = new Material("stone"), ground = new Material("ground"), solver = new GSSolver();
  solver.iterations = 25; solver.tolerance = 0; world.solver = solver; world.broadphase = new NaiveBroadphase();
  for (const [other, friction] of [[stone, slip], [ground, grip]]) world.addContactMaterial(new ContactMaterial(stone, other, { friction, restitution: 0.08, contactEquationStiffness: 5e7, contactEquationRelaxation: 4, frictionEquationStiffness: 5e7 }));
  const floor = new Body({ mass: 0, material: ground, shape: new Plane() }); floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0); world.addBody(floor);
  const bodies = [], hits = [], up = new Vec3(0, 1, 0), top = new Vec3(), aim = new Vec3(); let held = null, bank = 0;

  function add(build, { mass, at, turn = 0, damping = 0.02 }) {
    const body = build(new Body({ mass, material: stone, linearDamping: damping, angularDamping: 0.06, sleepSpeedLimit: 0.35, sleepTimeLimit: 0.6 }));
    body.position.set(...at); body.quaternion.setFromAxisAngle(up, turn); body.allowSleep = true; const index = bodies.push(body) - 1; body.home = body.position.clone();
    body.addEventListener("collide", e => { const speed = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (speed > 1.2 && hits.length < 40) hits.push({ index, speed, floor: e.body === floor }); });
    world.addBody(body); return body;
  }
  for (const piece of pieces) add(body => solid(body, piece), { mass: volume(piece) * 3, at: piece.at, turn: piece.turn });
  for (const body of bodies) body.sleep();
  // --- Where everything was in each picture, for turning time back.
  const film = []; function keep() { const row = new Float32Array(bodies.length * 7); bodies.forEach(({ position: p, quaternion: q }, i) => row.set([p.x, p.y, p.z, q.x, q.y, q.z, q.w], i * 7)); film.push({ row, balls: bodies.slice(pieces.length) }); if (film.length > BACK) film.shift(); }
  const drop = ball => { world.removeBody(ball); bodies.splice(bodies.indexOf(ball), 1); };
  const wakeAll = () => { for (const body of bodies) body.wakeUp(); };

  function step() {
    if (held) {
      const { body, goal } = held; body.wakeUp(); goal.vsub(body.position, aim); aim.scale(14, aim); const fast = aim.length(); if (fast > 34) aim.scale(34 / fast, aim);
      body.velocity.copy(aim); body.angularVelocity.scale(0.9, body.angularVelocity);
    }
    world.step(STEP);
    // Pieces that lie flat come to rest instead of sliding on for ever.
    if (settle) for (const b of bodies) { const { x, z } = b.quaternion; if (!b.ball && 1 - 2 * (x * x + z * z) < 0.35) b.linearDamping = b.angularDamping = 0.7; }
    for (const body of bodies) { const far = Math.hypot(body.position.x, body.position.z); if (far > edge && body.collisionResponse && body.position.y < 3) body.collisionResponse = false; if (body.position.y < -40 || far > 90 || body.position.y > 90) { body.velocity.setZero(); body.position.set(body.position.x, -60, body.position.z); body.sleep(); body.gone = true; } }
  }
  return Object.freeze({
    bodies, hits, count: pieces.length,
    /** Move time on. Returns how many steps were run: a slow device gets
     * slow motion, never a jump. */
    run(seconds, most = 4) { bank = Math.min(bank + seconds, STEP * most); let n = 0; if (bank >= STEP) keep(); while (bank >= STEP) { step(); bank -= STEP; n++; } return n; },
    /** Turn time back by some pictures. False once it is back at the start. */
    back(pictures = 1) {
      held = null; let was = null; for (let i = 0; i < pictures && film.length; i++) was = film.pop(); if (!was) return false;
      for (const ball of bodies.slice(pieces.length)) if (!was.balls.includes(ball)) drop(ball);
      bodies.forEach((body, i) => { const at = was.balls.indexOf(body), k = (i < pieces.length ? i : pieces.length + at) * 7; body.position.set(was.row[k], was.row[k + 1], was.row[k + 2]); body.quaternion.set(was.row[k + 3], was.row[k + 4], was.row[k + 5], was.row[k + 6]); body.velocity.setZero(); body.angularVelocity.setZero(); body.gone = false; body.collisionResponse = Math.hypot(body.position.x, body.position.z) <= edge || body.position.y > 0; body.linearDamping = 0.02; body.angularDamping = 0.06; });
      hits.length = 0; bank = 0; if (film.length) { wakeAll(); return true; }
      for (const ball of bodies.slice(pieces.length)) drop(ball); for (const body of bodies) body.sleep(); return false;
    },
    get past() { return film.length; },
    get still() { return !held && bodies.every(b => b.sleepState === Body.SLEEPING); },
    setGravity(next) { world.gravity.set(0, -next * UNITS, 0); world.allowSleep = next > 0; if (!next || bodies.some(b => b.sleepState !== Body.SLEEPING)) wakeAll(); if (!next) for (const [i, b] of bodies.entries()) if (!b.gone) { b.velocity.y += 0.25 + (i * 7 % 5) * 0.11; b.angularVelocity.x += ((i * 5) % 7 - 3) * 0.02; } },
    throwBall(from, toward, speed = 38) { const at = new Vec3(...from), way = new Vec3(...toward).vsub(at), far = way.normalize(); const ball = add(body => body.addShape(new Sphere(0.62)), { mass: 4, at: from, damping: 0.01 }); ball.velocity.copy(way.scale(speed)); ball.velocity.y -= world.gravity.y * far / speed / 2; ball.ball = true; return bodies.length - 1; },
    /** Take the ball at this place out again, oldest first. */
    dropBall() { const at = bodies.findIndex(b => b.ball); if (at >= 0) drop(bodies[at]); return at; },
    push(index, x, z, strength) { const body = bodies[index]; body.wakeUp(); body.applyImpulse(new Vec3(x * strength * body.mass, 0, z * strength * body.mass), new Vec3(0, 0.8, 0)); },
    grab(index, at) { held = { body: bodies[index], goal: new Vec3(...at) }; }, drag(at) { held?.goal.set(at[0], Math.max(0.4, at[1]), at[2]); }, release() { held = null; }, get held() { return held ? bodies.indexOf(held.body) : -1; },
    /** How many of the pieces no longer stand where they were put. */
    fallen() { let n = 0; for (let i = 0; i < pieces.length; i++) { const body = bodies[i]; body.quaternion.vmult(up, top); if (top.y < 0.8 && pieces[i].shape !== "ball" || body.position.distanceTo(body.home) > 0.7) n++; } return n; },
  });
}

/** Newton's cradle: equal balls on strings. When two meet they trade speeds,
 * which is what equal steel balls do. */
export function createCradle({ gravity, balls = 5, length = 5 }) {
  const angle = new Float64Array(balls), speed = new Float64Array(balls), clicks = []; let g = gravity * UNITS;
  function step(dt, held) {
    for (let i = 0; i < balls; i++) { if (i === held) { speed[i] = 0; continue; } speed[i] -= g / length * Math.sin(angle[i]) * dt; speed[i] *= 1 - 0.012 * dt; angle[i] += speed[i] * dt; }
    for (let round = 0; round < balls; round++) for (let i = 0; i + 1 < balls; i++) {
      if (angle[i] < angle[i + 1] - 1e-9) continue;
      if (speed[i] > speed[i + 1]) { const hit = speed[i] - speed[i + 1]; if (hit * length > 0.6) clicks.push({ index: i, speed: hit * length }); [speed[i], speed[i + 1]] = [speed[i + 1], speed[i]]; if (i === held || i + 1 === held) speed[held] = 0; }
      const middle = i === held ? angle[i] : i + 1 === held ? angle[i + 1] : (angle[i] + angle[i + 1]) / 2; angle[i] = angle[i + 1] = middle;
    }
  }
  return Object.freeze({ angle, speed, clicks, length, balls, setGravity(next) { g = next * UNITS; }, lift(n, by) { angle.fill(0); speed.fill(0); for (let i = 0; i < n; i++) angle[i] = -by; }, hold(i, to) { angle[i] = to; speed[i] = 0; if (to < 0) for (let k = i - 1; k >= 0; k--) { if (angle[k] > to) { angle[k] = to; speed[k] = 0; } } else for (let k = i + 1; k < balls; k++) if (angle[k] < to) { angle[k] = to; speed[k] = 0; } }, run(seconds, held = -1) { let left = Math.min(seconds, 0.1); while (left > 1e-6) { const dt = Math.min(left, 1 / 480); step(dt, held); left -= dt; } } });
}

/** Pendulum wave: on Earth the longest swings 20 times in 40 seconds, the next 21
 * and so on, so the row drifts apart and comes back together. */
export const WAVE = Object.freeze({ count: 15, first: 20, seconds: 40, swing: 0.42 });
export const waveLength = i => 9.81 * (WAVE.seconds / (WAVE.first + i) / (2 * Math.PI)) ** 2 * UNITS;
/** `phase` is seconds of swinging as Earth would count them. */
export const waveAngle = (i, phase) => WAVE.swing * Math.cos(2 * Math.PI * (WAVE.first + i) / WAVE.seconds * phase);
/** How much faster or slower a pendulum swings than on Earth. */
export const swingRate = gravity => Math.sqrt(gravity / 9.81);

/** Seconds to fall some metres with no air. Never lands with no gravity. */
export const fallTime = (metres, gravity) => gravity > 0 ? Math.sqrt(2 * metres / gravity) : Infinity;
/** Height of a ball let go at a height, with a small bounce at the end. */
export function fallAt(metres, gravity, seconds) {
  const down = fallTime(metres, gravity); if (seconds <= down) return metres - gravity * seconds * seconds / 2;
  let left = seconds - down, speed = gravity * down * 0.45;
  for (let i = 0; i < 6; i++) { const air = 2 * speed / gravity; if (left < air) return speed * left - gravity * left * left / 2; left -= air; speed *= 0.45; }
  return 0;
}
