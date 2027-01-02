/**
 * UNIVERSE-1: from the Sun's front door out to the edge of what can be seen.
 *
 * The eye always stands one step from what it looks at, and the universe is
 * drawn smaller or larger around it. So one flight goes from a star to all the
 * galaxies and no number gets too large. Places come from two real catalogs
 * (vendor/universe); how the far things look is painted by rule.
 * Drawing only: solar-scene.mjs owns the canvas, the fingers and the frames.
 */
import { CENTER, EDGE_LY, GALAXY, PLACES, SUN_LY, facing, placeById, scaleById } from "./universe-source.mjs";
import { BALL, CLOUD_AT, DUST_POINTS, FLAT, GALAXY_PAINT, GALAXY_POINTS, GALAXY_SHOW, HALO, HALO_AT, SHEET, SHELL, SOFT, STAR_FACE, STAR_POINTS, cloud, hole } from "./universe-shaders.mjs";
import { MILKY, milkyMap, milkyWay, starfield } from "./stage-kit.mjs";

/** The solar system's own picture takes over nearer than this, in light years. */
export const DOOR = 0.012;
const ENTRY = 16, AU_LY = 1.5813e-5, mix = (a, b, t) => a + (b - a) * t, HOME = [0, 0, 0];
const BETWEEN = placeById("andromeda").at.map(n => n / 2);
const near3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** From 0 to 1 while `far` goes from one distance to another, each step being a multiple. */
const rise = (far, from, to) => { const t = Math.min(1, Math.max(0, Math.log(far / from) / Math.log(to / from))); return t * t * (3 - 2 * t); };

/** One flight: out, across and in, so that the ground passes evenly (van Wijk and Nuij, 2003). `far` in, `far` and the part of the way out. */
export function flight(way, from, to, curve = 1.25) {
  const k = curve * curve;
  if (way < Math.min(from, to) * 1e-6) { const long = Math.abs(Math.log(to / from)) / curve; return { long, at: t => ({ part: t >= 1 ? 1 : t, far: from * (to / from) ** t }) }; }
  const b0 = (to * to - from * from + k * k * way * way) / (2 * from * k * way), b1 = (to * to - from * from - k * k * way * way) / (2 * to * k * way), turn = b => -Math.asinh(b), r0 = turn(b0), r1 = turn(b1), long = (r1 - r0) / curve;
  return { long: Math.abs(long), at(t) { if (t >= 1) return { part: 1, far: to }; if (t <= 0) return { part: 0, far: from }; const s = t * long, far = from * Math.cosh(r0) / Math.cosh(curve * s + r0), part = from / k * (Math.cosh(r0) * Math.tanh(curve * s + r0) - Math.sinh(r0)) / way; return { part: Math.min(1, Math.max(0, part)), far }; } };
}
/** The two lists, unpacked. */
export function readEntries(buffer) {
  const many = Math.floor(buffer.byteLength / ENTRY), view = new DataView(buffer), at = new Float32Array(many * 3), look = new Float32Array(many * 2);
  for (let i = 0; i < many; i++) { for (let k = 0; k < 3; k++) at[i * 3 + k] = view.getFloat32(i * ENTRY + k * 4, true); look[i * 2] = view.getInt16(i * ENTRY + 12, true) / 1000; look[i * 2 + 1] = view.getInt16(i * ENTRY + 14, true); }
  return { many, at, look };
}
/** The three spots next to one of them, the nearest first. Each list was sorted whole for this, and the first look out of the solar system stood still for half a second. */
function nearest(spots, i) {
  const [x, y, z] = spots[i], far = [Infinity, Infinity, Infinity], who = [-1, -1, -1];
  for (let j = 0; j < spots.length; j++) {
    if (j === i) continue; const q = spots[j], a = q[0] - x, b = q[1] - y, c = q[2] - z, d = a * a + b * b + c * c; if (d >= far[2]) continue;
    let at = 2; while (at && d < far[at - 1]) { far[at] = far[at - 1]; who[at] = who[at - 1]; at--; } far[at] = d; who[at] = j;
  }
  return who.filter(j => j >= 0);
}
/** Threads and knots with empty rooms between, for the scales no list reaches. The same every time. */
export function webPoints(many, knots = 1500) {
  let seed = 20261224; const any = () => (seed = seed * 48271 % 2147483647) / 2147483647, soft = () => (any() + any() + any() - 1.5) / 1.5, spots = [], at = new Float32Array(many * 3), look = new Float32Array(many * 4);
  while (spots.length < knots) { const p = [any() * 2 - 1, any() * 2 - 1, any() * 2 - 1]; if (Math.hypot(...p) < 1) spots.push(p); }
  const threads = spots.flatMap((p, i) => nearest(spots, i).map(j => [near3(p, spots[j]), j]).filter(([, j]) => j > i || any() > 0.4).map(([long, j]) => ({ p, q: spots[j], long, bow: [soft(), soft(), soft()].map(n => n * long * 0.34) })));
  for (let i = 0; i < many; i++) {
    const knot = any() < 0.2, one = threads[Math.floor(any() * threads.length)], t = any(), wide = knot ? 0.016 * any() ** 0.8 : 0.003 + 0.022 * any() ** 2.5; let warm = 1;
    const base = knot ? spots[Math.floor(any() ** 1.4 * knots)] : (warm = Math.abs(t - 0.5) * 1.3, one.p.map((n, k) => mix(n, one.q[k], t) + one.bow[k] * Math.sin(Math.PI * t)));
    base.forEach((n, k) => { at[i * 3 + k] = n + soft() * wide; }); const lit = (knot ? 0.34 : 0.2 + warm * 0.2) * (0.5 + any() * 0.7);
    look.set([mix(0.30, 1.0, warm) * lit, mix(0.24, 0.62, warm) * lit, mix(1.0, 0.28, warm) * lit, knot ? 1.3 : 1.0], i * 4);
  }
  return { at, look };
}
/** Stars of a galaxy in the round, thick in the middle and along the arms. Radius 1, flat in x and y. */
export function galaxyPoints(many, { arms = 4, wound = 0.23, thick = 0.012, gold = 1 } = {}) {
  let seed = 7001 + arms; const any = () => (seed = seed * 48271 % 2147483647) / 2147483647, soft = () => (any() + any() + any() - 1.5) / 1.5, at = new Float32Array(many * 3), look = new Float32Array(many * 4);
  for (let i = 0; i < many; i++) {
    const inner = any() < 0.24 * gold; if (inner) { const r = 0.16 * any() ** 1.6; const u = any() * 2 - 1, a = any() * 6.2832, s = Math.sqrt(1 - u * u); at.set([Math.cos(a) * s * r * 1.25, Math.sin(a) * s * r, u * r * 0.62], i * 3); const lit = 0.16 + any() ** 5 * 0.5; look.set([lit, lit * 0.76, lit * 0.48, 0.9], i * 4); continue; }
    const r = Math.min(1, -Math.log(1 - any() * 0.955) / 3.1), on = arms && any() < 0.72, a = on ? (Math.floor(any() * arms) * 6.2832 + soft() * 1.15) / arms + Math.log(Math.max(r, 0.02)) / wound : any() * 6.2832, lit = 0.10 + any() ** 7 * 1.1, pink = on && any() < 0.05;
    at.set([Math.cos(a) * r + soft() * 0.012, Math.sin(a) * r + soft() * 0.012, soft() * thick * (1 + (1 - r) * 1.4)], i * 3); look.set(pink ? [lit * 1.4, lit * 0.5, lit * 0.75, 1.5] : on ? [lit * 0.62, lit * 0.8, lit * 1.15, 1] : [lit, lit * 0.86, lit * 0.68, 0.85], i * 4);
  }
  return { at, look };
}

/** The young stars inside a cloud. */
function sparksIn(many) {
  let seed = 77; const any = () => (seed = seed * 48271 % 2147483647) / 2147483647, at = new Float32Array(many * 3), look = new Float32Array(many * 4);
  for (let i = 0; i < many; i++) { const r = 0.8 * any() ** 0.8, u = any() * 2 - 1, a = any() * 6.2832, s = Math.sqrt(1 - u * u), lit = 0.5 + any() ** 4 * 2.4; at.set([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], i * 3); look.set([lit * 0.8, lit * 0.92, lit * 1.1, 1.2 + any() ** 5 * 2.6], i * 4); }
  return { at, look };
}

export async function createUniverse(T, { renderer, camera, canvas, labels, phone, equator, changed, free, tall, panel }) {
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), color = hex => { const c = new T.Color(hex); return V(c.r, c.g, c.b); };
  const root = new T.Group(); root.visible = false; const time = { value: 0 }, pixel = { value: 1 }, voice = { value: 0 }, half = () => Math.tan(camera.fov * Math.PI / 360);
  const lists = await Promise.all(["stars", "galaxies"].map(name => fetch(new URL(`./vendor/universe/${name}.bin`, import.meta.url)).then(answer => { if (!answer.ok) throw new Error(`Missing ${name}`); return answer.arrayBuffer(); }).then(readEntries)));
  const add = (thing, order = 0) => { thing.frustumCulled = false; thing.renderOrder = order; root.add(thing); return thing; };
  const shader = more => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, ...more });
  /** Points that stand around one spot, in units of `unit` light years. */
  function points({ at, look, wide = 2, unit, from, vertex, more = {}, turn = null }) {
    const shape = new T.BufferGeometry(); shape.setAttribute("position", new T.BufferAttribute(at, 3)); shape.setAttribute("look", new T.BufferAttribute(look, wide));
    const it = add(new T.Points(shape, shader({ uniforms: { uPixel: pixel, uOn: { value: 1 }, uSize: { value: 1 }, uFar: { value: 1 }, ...more }, vertexShader: vertex, fragmentShader: SOFT })), 1); if (turn) it.quaternion.copy(turn); return Object.assign(it, { unit, from });
  }
  // The catalogs are kept as the sky's own directions; the scene's are turned.
  const turned = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().setFromMatrix3(equator));
  const stars = points({ ...lists[0], unit: 1, from: HOME, vertex: STAR_POINTS, turn: turned }); { const bv = stars.geometry.attributes.look.array; for (let i = 1; i < bv.length; i += 2) bv[i] /= 1000; }
  const mapped = points({ ...lists[1], unit: 1, from: HOME, vertex: GALAXY_POINTS, turn: turned });
  const web = points({ ...webPoints(phone ? 26000 : 120000), wide: 4, unit: EDGE_LY, from: HOME, vertex: DUST_POINTS });
  const band = milkyWay(T, { equator, strength: 0.34, changed }); root.add(band);
  // Deep blue and not black out to where the map ends. A thing in the scene and no clear color:
  // the passes that make light glow turn a clear color into another one.
  const night = add(new T.Mesh(new T.SphereGeometry(5, 16, 12), shader({ side: T.BackSide, depthTest: false, uniforms: { uOn: { value: 1 } }, vertexShader: "void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }", fragmentShader: "uniform float uOn; void main(){ gl_FragColor=vec4(vec3(0.0011,0.0029,0.0092)*uOn,1.0);\n#include <colorspace_fragment>\n}" })), -5);
  const behind = add(starfield(T, { phone, pixel }), -3);

  // ---- Galaxies: a painted disc, stars in the round, and a soft middle. ----
  const eye = new T.PerspectiveCamera(), sheet = new T.Mesh(new T.PlaneGeometry(2, 2)), easel = new T.Scene(); sheet.frustumCulled = false; easel.add(sheet);
  const kept = [];
  function paint(size, { arms = 0, wound = 0.25, gold = 0.5, dust = 1, bar = 0, seed = 1 }) {
    const into = new T.WebGLRenderTarget(size, size, { depthBuffer: false, type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }); into.texture.anisotropy = 8;
    sheet.material = new T.ShaderMaterial({ depthTest: false, uniforms: { uArms: { value: arms }, uWound: { value: wound }, uGold: { value: gold }, uDust: { value: dust }, uBar: { value: bar }, uSeed: { value: seed } }, vertexShader: SHEET, fragmentShader: GALAXY_PAINT });
    const was = renderer.getRenderTarget(); renderer.setRenderTarget(into); renderer.render(easel, eye); renderer.setRenderTarget(was); sheet.material.dispose(); kept.push(into); return into.texture;
  }
  const soft = new T.CanvasTexture((() => { const c = document.createElement("canvas"); c.width = c.height = 128; const pen = c.getContext("2d"), g = pen.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, `rgba(255,255,255,${((1 - i / 12) ** 3).toFixed(4)})`); pen.fillStyle = g; pen.fillRect(0, 0, 128, 128); return c; })());
  const glow = (tint, order = 2) => add(new T.Sprite(new T.SpriteMaterial({ map: soft, color: tint, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending })), order);
  const flat = new T.PlaneGeometry(2, 2), least = 0.045;
  function galaxy({ id, at, radius, north, toward, look, big = false }) {
    const z = V(...north).normalize(), x = toward ? V(...toward) : V(0, 1, 0.3); x.addScaledVector(z, -x.dot(z)).normalize(); const turn = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, z.clone().cross(x), z));
    const disc = add(new T.Mesh(flat, shader({ side: 2, uniforms: { uPaint: { value: null }, uOn: { value: 1 } }, vertexShader: FLAT, fragmentShader: GALAXY_SHOW }))); disc.quaternion.copy(turn);
    const dots = points({ ...galaxyPoints(big ? (phone ? 14000 : 60000) : phone ? 1600 : 9000, look), wide: 4, unit: radius, from: at, vertex: DUST_POINTS, turn }), heart = glow("#ffcf95");
    return { id, at, radius, look, big, disc, dots, heart, painted: false };
  }
  const MILKY_LOOK = { arms: 4, wound: 0.235, gold: 0.85, dust: 1.15, bar: 1, seed: 4 };
  const galaxies = [galaxy({ id: "milky-way", at: CENTER, radius: GALAXY.radius, north: GALAXY.north, toward: CENTER.map(n => -n), look: MILKY_LOOK, big: true }), ...PLACES.filter(p => p.look.tilt !== undefined).map((p, i) => galaxy({ id: p.id, at: p.at, radius: p.size, north: facing(p), look: { ...p.look, seed: 11 + i * 7 } }))];

  // ---- Things to stand in front of. ----
  const suns = new Map(), ball = new T.SphereGeometry(1, phone ? 48 : 96, phone ? 32 : 64);
  const face = add(new T.Mesh(ball, new T.ShaderMaterial({ uniforms: { uTint: { value: V(1, 1, 1) }, uTime: time, uRough: { value: 0 }, uOn: { value: 1 } }, vertexShader: BALL, fragmentShader: STAR_FACE })));
  const halo = add(new T.Mesh(flat, shader({ uniforms: { uTint: { value: V(1, 1, 1) }, uTime: time, uSize: { value: 1 }, uOn: { value: 1 } }, vertexShader: HALO_AT, fragmentShader: HALO })), 2);
  const circle = new T.BufferGeometry(); circle.setAttribute("position", new T.BufferAttribute(new Float32Array(Array.from({ length: 160 }, (_, i) => [Math.cos(i / 80 * Math.PI), 0, Math.sin(i / 80 * Math.PI)]).flat()), 3));
  const worlds = placeById("trappist").look.planets.map((out, i) => { const path = add(new T.LineLoop(circle, new T.LineBasicMaterial({ color: "#ff9a78", transparent: true, opacity: 0.35, depthWrite: false })), 1), dot = glow(i < 3 ? "#ffc7a8" : i < 6 ? "#a9dcff" : "#e4f2ff", 3); return { out: out * 1e-3 * AU_LY, path, dot, pace: 5 / out ** 1.5 * 8, start: i * 2.1 }; });
  const gas = add(new T.Mesh(new T.SphereGeometry(1, 32, 20), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: 5, blendSrc: 201, blendDst: 205, uniforms: { uEye: { value: V() }, uNear: { value: V() }, uDeep: { value: V() }, uForm: { value: 0 }, uThin: { value: 0 }, uOn: { value: 1 }, uTime: time }, vertexShader: CLOUD_AT, fragmentShader: cloud(phone ? 20 : 44) })), 0);
  const sparks = points({ ...sparksIn(70), wide: 4, unit: 1, from: HOME, vertex: DUST_POINTS });
  // Rings around home, to measure by.
  const rings = [10, 25].map(far => ({ far, line: add(new T.LineLoop(circle, new T.LineBasicMaterial({ color: "#62b8ff", transparent: true, opacity: 0.3, depthWrite: false })), 1) }));
  const map = milkyMap(T, changed), bent = add(new T.Mesh(flat, new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, premultipliedAlpha: true, blending: 5, blendSrc: 201, blendDst: 205, uniforms: { uEye: { value: V() }, uRight: { value: V() }, uUp: { value: V() }, uAhead: { value: V() }, uUpright: { value: V(0.13, 1, 0.05).normalize() }, uView: { value: new T.Vector2() }, uShift: { value: new T.Vector2() }, uTime: time, uOn: { value: 1 }, uVoice: voice, uMilky: { value: map }, uEquator: { value: equator } }, vertexShader: SHEET, fragmentShader: hole(phone ? 90 : 190).replace("MILKY", MILKY) })), 5);
  const shell = add(new T.Mesh(ball, shader({ side: 2, uniforms: { uOn: { value: 1 } }, vertexShader: BALL, fragmentShader: SHELL })), 3);
  const home = glow("#ffd9a0", 4), lights = PLACES.filter(p => p.scale === "stars" || p.look.form !== undefined || p.look.hole).map(p => ({ p, dot: glow(p.look.tint ?? p.look.deep ?? "#ffb070", 3) }));

  // ---- Where the eye is. ----
  const look = { yaw: 0.6, pitch: 0.4, far: DOOR, at: [...HOME] }; let focus = "home", scale = "stars", trip = null; const spin = { x: 0, y: 0 };
  const fit = part => Math.min(camera.aspect * free(), tall()) * half() * part;
  const spotOf = id => id === "home" ? HOME : id === "center" ? CENTER : id === "between" ? BETWEEN : placeById(id).at;
  function farFor(id) { const s = scaleById(id), p = placeById(id); if (s) return s.span / fit(0.88); return p.look.swarm ?? (p.look.hole ? p.size * Math.max(27, 13 / fit(0.9)) : p.look.planets ? p.look.planets.at(-1) * 1e-3 * AU_LY / fit(0.8) : p.size / fit(p.look.form !== undefined ? 0.88 : p.look.tilt !== undefined ? 0.92 : 0.5)); }
  /** From above a flat thing, leaning `lean` away from straight down. */
  function over(north, lean) { const up = V(...north), side = V(0, 1, 0).cross(up).normalize(), to = up.multiplyScalar(Math.cos(lean)).addScaledVector(side, Math.sin(lean)); return { yaw: Math.atan2(to.x, to.z), pitch: Math.asin(to.y) }; }
  function stand(id) { // where to look from
    const s = scaleById(id), p = placeById(id); if (s) return id === "galaxy" ? over(GALAXY.north, 0.62) : id === "galaxies" ? over(V(...BETWEEN).cross(V(0.2, 1, 0.1)).normalize(), 0) : { yaw: look.yaw + 0.5, pitch: s.pitch };
    if (p.look.hole) return { yaw: 0.35, pitch: 0.21 }; if (p.look.tilt !== undefined && p.ly) return over(facing(p).map(n => -n), p.look.tilt > 80 ? 1.42 : 0.7);
    if (p.look.form === 2) return { yaw: 0.2, pitch: 0.03 }; return { yaw: look.yaw + 0.7, pitch: p.look.planets ? 0.42 : 0.16 };
  }
  function go(id, { moving = true, quick = false } = {}) {
    const to = id === "door" ? HOME : [...(scaleById(id) ? spotOf(scaleById(id).at) : spotOf(id))], far = id === "door" ? DOOR : farFor(id), way = flight(near3(look.at, to), look.far, far), turn = id === "door" ? { yaw: look.yaw, pitch: 0.5 } : stand(id); let by = (turn.yaw - look.yaw) % (Math.PI * 2); if (by > Math.PI) by -= Math.PI * 2; if (by < -Math.PI) by += Math.PI * 2;
    if (id !== "door") { focus = id; scale = scaleById(id) ? id : placeById(id).scale; } spin.x = spin.y = 0;
    trip = { t: 0, time: moving ? Math.min(quick ? 2.6 : 7, 1.8 + way.long * 0.16) : 0, way, from: [...look.at], to, yaw: look.yaw, pitch: look.pitch, by, tip: turn.pitch - look.pitch };
  }
  /** One step on. True while something still moves. */
  function step(gone, moving) {
    if (trip) { trip.t = trip.time ? Math.min(1, trip.t + gone / trip.time) : 1; const t = trip.t, e = t * t * (3 - 2 * t), { part, far } = trip.way.at(e); look.far = far; look.at = part >= 1 ? [...trip.to] : trip.from.map((n, k) => n + (trip.to[k] - n) * part); look.yaw = trip.yaw + trip.by * e; look.pitch = trip.pitch + trip.tip * e; if (t >= 1) trip = null; return true; }
    if (Math.abs(spin.x) + Math.abs(spin.y) > 0.002) { look.yaw += spin.x * gone; tilt(spin.y * gone); spin.x *= Math.exp(-gone * 3); spin.y *= Math.exp(-gone * 3); return true; }
    if (moving && !phone) { look.yaw += gone * 0.018; return true; } return false;
  }
  const tilt = by => { look.pitch = Math.max(-1.5, Math.min(1.5, look.pitch + by)); };
  /** Nearer or farther. "in" and "out" say that a door was passed: back to the planets, or on to the next scale. */
  function zoomBy(more) {
    trip = null; const p = placeById(focus), nearest = p && !p.look.swarm ? p.look.hole ? p.size * 4 : p.size * (p.look.planets ? 6 : p.look.form !== undefined ? 0.55 : p.look.tilt !== undefined ? 0.12 : 1.5) : DOOR; look.far = Math.max(nearest, Math.min(1.9e11, look.far / more));
    if (!p && look.far <= DOOR * 1.01 && more > 1 && near3(look.at, HOME) < DOOR) return "in";
    // Far enough out, a place becomes a part of what is around it, and the names change with it.
    const now = look.far < 900 ? "stars" : look.far < 4e5 ? "galaxy" : look.far < 2e7 ? "galaxies" : "universe"; if (scale !== now) { scale = now; return "scale"; } return null;
  }
  const v = V(), w = V(), m = new T.Matrix4(), q = new T.Quaternion();
  const put = (thing, from, unit) => { const f = look.far; thing.position.set((from[0] - look.at[0]) / f, (from[1] - look.at[1]) / f, (from[2] - look.at[2]) / f); if (unit !== undefined) thing.scale.setScalar(Math.max(unit / f, 1e-9)); return thing.position; };
  const on = (thing, much) => { thing.visible = much > 0.004; if (thing.visible && thing.material.uniforms?.uOn) thing.material.uniforms.uOn.value = much; return thing.visible; };
  function draw(level) {
    const far = look.far, px = renderer.getPixelRatio(); night.material.uniforms.uOn.value = 1 - rise(far, 2e7, 1.5e9); night.position.copy(camera.position); night.visible = far < 1.5e9; const out = near3(look.at, HOME), c = Math.cos(look.pitch); pixel.value = px; voice.value = level;
    camera.position.set(Math.sin(look.yaw) * c, Math.sin(look.pitch), Math.cos(look.yaw) * c); camera.lookAt(0, 0, 0); camera.near = 0.002; camera.setViewOffset(canvas.clientWidth, canvas.clientHeight, (panel().right - panel().left) / 2, (panel().bottom - panel().top) / 2, canvas.clientWidth, canvas.clientHeight); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    const p = placeById(focus), inMilky = 1 - rise(near3(look.at, CENTER) + far, 4e4, 9e4), holeOn = p?.look.hole ? 1 - rise(far, p.size * 120, p.size * 2200) : 0;
    put(stars, HOME, 1); stars.material.uniforms.uFar.value = far; on(stars, (1 - rise(far, 1800, 16000)) * (1 - rise(near3(look.at, HOME), 1500, 4500)) * (1 - holeOn));
    band.visible = far < 2.2e4 && inMilky > 0.01 && holeOn < 1; band.material.uniforms.uStrength.value = 0.34 * (1 - rise(far, 2500, 22000)) * inMilky * (0.35 + 0.65 * (1 - rise(far, 4, 300)));
    behind.position.copy(camera.position); behind.visible = holeOn < 1 && far < 6000 && inMilky > 0.5 && out > 1500;
    // Galaxies
    for (const g of galaxies) {
      const near = near3(look.at, g.at), at = put(g.dots, g.at, 1), dist = Math.max(0.2, at.distanceTo(camera.position)), size = Math.max(g.radius / far, least * dist * (far > 3e8 || g.id === "lmc" ? 0 : g.big ? rise(far, 6e5, 2e6) * 1.2 : 1)); g.dots.scale.setScalar(size);
      const seen = g.big ? rise(far, 5000, 45000) * (1 - rise(far, 6e7, 5e8)) : rise(far, g.id === "lmc" ? 6e4 : 3e5, g.id === focus ? 3.1e5 : 1.2e6) * (g.id === focus || near < g.radius * 4 ? 1 : 1 - rise(far, 2e8, 6e8)), show = g.id === focus ? Math.max(seen, 1 - rise(far, g.radius * 40, g.radius * 400)) : seen;
      if (on(g.disc, show) && size > 0) { if (!g.painted) { g.painted = true; g.disc.material.uniforms.uPaint.value = paint(g.big ? (phone ? 1024 : 2048) : phone ? 512 : 1024, g.look); } g.disc.position.copy(at); g.disc.scale.setScalar(size); }
      // Seen small, its points pile up on each other, so they shine less.
      on(g.dots, size / dist > 0.03 ? show * 0.8 * Math.min(1, Math.max(g.big ? 0.07 : 0.3, (size / dist * 1.6) ** 2)) : 0); g.dots.material.uniforms.uSize.value = 1.5 * Math.min(2.4, Math.max(0.7, size)); g.heart.position.copy(at); const round = (g.look.gold ?? 0.5) * (g.big ? 0.42 : 0.5); g.heart.scale.set(size * round * 1.5, size * round * 1.5, 1); g.heart.material.opacity = show * (g.look.gold > 0.6 ? 0.5 : 0.16) * (g.id === focus ? 1 : 1 - 0.6 * rise(far, 4e5, 3e6)); g.heart.visible = show > 0.01;
    }
    put(mapped, HOME, 1); mapped.material.uniforms.uSize.value = 1.5; on(mapped, rise(far, 4e5, 4e7) * (1 - rise(far, 6e9, 4e10)));
    put(web, HOME, EDGE_LY); web.material.uniforms.uSize.value = 1.5; on(web, rise(far, 1.5e9, 2.2e10)); shell.position.copy(web.position); shell.scale.setScalar(EDGE_LY / far); on(shell, rise(far, 2.5e10, 1e11));
    // A place close up
    const star = p?.look.tint && !p.look.swarm ? p : null, size = star ? star.size / far : 0, lit = star ? rise(size, 0.0015, 0.02) : 0;
    if (on(face, lit)) { put(face, star.at, star.size); face.material.uniforms.uTint.value.copy(color(star.look.tint)); face.material.uniforms.uRough.value = star.look.rough ?? 0; face.material.uniforms.uOn.value = 1; }
    if (on(halo, lit)) { put(halo, star.at); halo.material.uniforms.uSize.value = size; halo.material.uniforms.uTint.value.copy(color(star.look.tint)); halo.material.uniforms.uOn.value = lit * (0.85 + level * 0.6); }
    const family = star?.look.planets ? 1 - rise(far, worlds.at(-1).out * 30, worlds.at(-1).out * 300) : 0; for (const o of worlds) { o.path.visible = o.dot.visible = family > 0.01; if (!o.path.visible) continue; put(o.path, star.at, o.out); o.path.material.opacity = 0.35 * family; const a = o.start + time.value * o.pace * 0.3; o.dot.position.copy(o.path.position).add(v.set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(o.out / far)); o.dot.scale.setScalar(0.022); o.dot.material.opacity = family; }
    const mist = p?.look.form !== undefined ? 1 - rise(far, p.size * 25, p.size * 160) : 0; if (on(gas, mist)) { put(gas, p.at, p.size); const u = gas.material.uniforms; u.uEye.value.copy(camera.position).sub(gas.position).divideScalar(gas.scale.x); u.uNear.value.copy(color(p.look.near)); u.uDeep.value.copy(color(p.look.deep)); u.uForm.value = p.look.form; u.uThin.value = p.look.thin ?? 0; put(sparks, p.at, p.size); sparks.material.uniforms.uSize.value = 2.4; } on(sparks, mist * 0.9);
    for (const r of rings) { const much = 0.34 * rise(far, 3, 14) * (1 - rise(far, 120, 700)); r.line.visible = much > 0.01 && focus === "stars"; put(r.line, HOME, r.far); r.line.material.opacity = much; }
    if (on(bent, holeOn)) { const u = bent.material.uniforms, tan = half(); u.uEye.value.copy(camera.position).multiplyScalar(far / p.size); m.copy(camera.matrixWorld); u.uRight.value.setFromMatrixColumn(m, 0); u.uUp.value.setFromMatrixColumn(m, 1); u.uAhead.value.setFromMatrixColumn(m, 2).negate(); u.uView.value.set(tan * camera.aspect, tan); u.uShift.value.set((panel().right - panel().left) / canvas.clientHeight * tan, -(panel().bottom - panel().top) / canvas.clientHeight * tan); }
    // The Sun and the other places as lights, of one size on the screen.
    put(home, HOME); home.scale.setScalar(0.03 * home.position.distanceTo(camera.position) * (1 + (1 - rise(far, DOOR, 3)) * 1.6)); home.material.opacity = (1 - rise(far, 2e5, 9e5)) * (1 - holeOn); home.visible = home.material.opacity > 0.01;
    for (const { p: one, dot } of lights) { put(dot, one.at); const mine = one.id === focus, away = one.scale === "stars" ? 1 - rise(far, 900, 4000) : rise(far, 60, 1500) * (1 - rise(far, 1e5, 4e5)); dot.material.opacity = (mine ? 1 - Math.max(lit, mist, holeOn) : away * 0.85) * (1 - holeOn); dot.visible = dot.material.opacity > 0.01; dot.scale.setScalar((mine ? 0.06 : 0.022) * Math.max(0.05, dot.position.distanceTo(camera.position))); }
  }

  // ---- Names. ----
  const tags = [{ id: "home", name: "The Sun", at: HOME, kind: "home" }, { id: "milky-way", name: "Milky Way", at: CENTER, kind: "home" }, ...[10, 25].map(far => ({ id: `ring-${far}`, name: `${far} light years`, at: [0, 0, far], kind: "ring" })), ...PLACES.filter(p => p.ly)].map(p => { const node = document.createElement("span"); node.className = "solar-tag"; node.dataset.kind = p.kind === "home" ? "star" : p.kind === "ring" ? "ring" : "far"; node.textContent = p.name; node.hidden = true; labels.append(node); return { p, node }; });
  const spots = [], SHOWS = () => ({ stars: focus === "stars" ? ["stars", "home", "ring-10", "ring-25"] : ["stars", "home"], galaxy: ["galaxy", "home"], galaxies: ["galaxies", "milky-way"], universe: ["universe", "milky-way"] });
  function names() {
    spots.length = 0; const shown = SHOWS()[scale], wide = canvas.clientWidth, high = canvas.clientHeight, taken = [], own = placeById(focus), close = own && !own.look.swarm && look.far < farFor(focus) * 12, ahead = camera.getWorldDirection(w).clone();
    for (const { p, node } of tags) {
      let x = 0, y = 0, ok = shown.includes(p.scale ?? p.id) && !trip && !(close && p.id !== focus) && !(p.id === focus && close) && !(scale === "universe" && look.far > 3e8);
      if (ok) { v.set(...p.at.map((n, k) => (n - look.at[k]) / look.far)); const deep = v.clone().sub(camera.position).dot(ahead); v.project(camera); x = (v.x + 1) / 2 * wide; y = (1 - v.y) / 2 * high; ok = deep > 0.02 && x > panel().left + 20 && x < wide - panel().right - 20 && y > 70 && y < high - panel().bottom - 26; if (ok && p.scale) spots.push({ id: p.id, x, y }); }
      const w2 = p.name.length * 8 + 14; if (ok) { y += 12; if (taken.some(t => Math.abs(t.x - x) < (t.w + w2) / 2 && Math.abs(t.y - y) < 21)) ok = false; } node.hidden = !ok; if (ok) { taken.push({ x, y, w: w2 }); node.toggleAttribute("data-on", p.id === focus); node.style.transform = `translate(${Math.min(wide - w2 / 2 - 6, Math.max(w2 / 2 + 6, x)).toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,0)`; }
    }
  }
  const hide = () => { for (const { node } of tags) node.hidden = true; root.visible = false; trip = null; };
  const hit = (x, y) => spots.map(s => ({ ...s, d: Math.hypot(s.x - x, s.y - y) })).filter(s => s.d < (phone ? 30 : 20)).sort((a, b) => a.d - b.d)[0]?.id ?? null;
  /** Where the eye is from home, for the counter. */
  const away = () => { const c = Math.cos(look.pitch), at = [Math.sin(look.yaw) * c, Math.sin(look.pitch), Math.cos(look.yaw) * c].map((n, k) => look.at[k] + n * look.far); return Math.hypot(...at); };
  return { root, go, step, draw, names, hide, hit, zoomBy, away, swing(dx, dy) { trip = null; look.yaw -= dx; tilt(dy); }, spin, look, time, get focus() { return focus; }, get scale() { return scale; }, get flying() { return Boolean(trip); }, resize() { if (!trip && focus !== "home") look.far = farFor(focus); },
    enter({ yaw, pitch }) { Object.assign(look, { yaw, pitch, far: DOOR, at: [...HOME] }); focus = "home"; scale = "stars"; trip = null; root.visible = true; },
    dispose() { map.letGo?.(); band.letGo(); kept.forEach(k => k.dispose()); soft.dispose(); root.traverse(o => { o.geometry?.dispose(); [o.material].flat().forEach(k => k?.dispose()); }); tags.forEach(t => t.node.remove()); } };
}
