/**
 * PLACES-1: draws one captured place and moves the eye through it. The
 * drawing of 3D Gaussian splats is Spark (MIT) on three.js (MIT).
 * It is handed a file and reports nothing but trouble.
 */
import { clearView, floorOf, frameScan, startsUpsideDown } from "./places-source.mjs";
import { createViewPace } from "./pace.mjs";

const WALK = 1.5, LEAP = 2.6, clamp = (n, a, b) => Math.max(a, Math.min(b, n)), ease = t => t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;

export async function createPlacesScene(canvas, { phone }) {
  const S = await import("./vendor/spark/spark.min.js"), V = (...at) => new S.Vector3(...at);
  const renderer = new S.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" }); renderer.setClearColor("#050b14", 1);
  const scene = new S.Scene(), camera = new S.PerspectiveCamera(58, 1, 0.03, 400); let spark = null;
  // --- The place builds itself outward from the middle, each point swelling into its patch of colour.
  const wave = S.dyno.dynoFloat(0);
  const reveal = S.dyno.dynoBlock({ gsplat: S.dyno.Gsplat }, { gsplat: S.dyno.Gsplat }, ({ gsplat }) => {
    const grow = new S.dyno.Dyno({ inTypes: { gsplat: S.dyno.Gsplat, wave: "float" }, outTypes: { gsplat: S.dyno.Gsplat }, statements: ({ inputs, outputs }) => S.dyno.unindentLines(`
      ${outputs.gsplat} = ${inputs.gsplat};
      vec3 at = ${inputs.gsplat}.center; float far = length(at) + 0.35 * fract(sin(dot(at.xz, vec2(12.99, 78.23))) * 43758.5);
      float on = smoothstep(0.0, 1.0, (${inputs.wave} - far) / (0.8 + far * 0.35)), edge = on * (1.0 - on) * 4.0;
      ${outputs.gsplat}.scales = mix(min(${inputs.gsplat}.scales, vec3(0.004)), ${inputs.gsplat}.scales, on);
      ${outputs.gsplat}.center.y += (1.0 - on) * 0.22;
      ${outputs.gsplat}.rgba = vec4(mix(${inputs.gsplat}.rgba.rgb, vec3(0.38, 0.9, 1.0), edge * 0.55), ${inputs.gsplat}.rgba.a * smoothstep(0.0, 0.35, on));
    `) }); return { gsplat: grow.apply({ gsplat, wave }).gsplat };
  });

  let mesh = null, info = null, ticket = 0, learning = null, live = false, last = 0, still = 0, revealing = false, curve = null;
  let motion = () => true; const eye = V(0, 0.8, 3), aim = V(), spin = { x: 0, y: 0 }, held = new Set(), a = V(), b = V();
  let walk = null, glide = null, reach = 3;
  const wake = () => { still = 0; };
  // A fresh one for each place: kept, it could go on showing the last place under the new one's name.
  function clear() { if (mesh) { scene.remove(mesh); mesh.dispose(); mesh = null; } if (spark) { scene.remove(spark); spark.dispose(); } spark = new S.SparkRenderer({ renderer, maxStdDev: Math.sqrt(phone ? 5 : 8) }); scene.add(spark); }
  /** Show a place that came with Athena, or a scan of the owner's. */
  async function show(next) {
    const mine = ++ticket; walk = glide = null; const made = new S.SplatMesh(next.bytes ? { fileBytes: next.bytes, fileName: next.name } : { url: new URL(`./vendor/places/${next.id}.spz`, import.meta.url).href });
    try { await made.initialized; } catch (error) { made.dispose(); if (mine === ticket) throw error; return null; }
    if (mine !== ticket) { made.dispose(); return null; }
    const count = made.packedSplats?.numSplats ?? made.numSplats; if (!count) { made.dispose(); throw new Error("There is nothing in that scan."); }
    clear(); mesh = made; info = { ...next, count }; reach = 3;
    if (next.path) { info.ground = next.ground; curve = new S.CatmullRomCurve3(next.path.map(p => V(...p))); }
    else { curve = null; info.flips = startsUpsideDown(next.name) ? 2 : 0; settle(); }
    mesh.objectModifier = reveal; mesh.updateGenerator(); scene.add(mesh);
    // The graphics card learns to draw it beside the page; asked for with the first picture, the whole app would stand still meanwhile.
    learning = made; try { await Promise.race([renderer.compileAsync(scene, camera), new Promise(done => setTimeout(done, 4000))]); } finally { if (learning === made) learning = null; }
    if (mesh !== made) return null; revealing = motion(); wave.value = revealing ? 0 : 1e4;
    home({ moving: motion(), arriving: true }); wake(); return info;
  }
  /** Stand an owner's scan up, in the middle, at a size to walk round. */
  function settle() {
    const over = new S.Quaternion().setFromAxisAngle(V(1, 0, 0), info.flips * Math.PI / 2), every = Math.max(1, Math.floor(info.count / 20000)); let points = [], i = 0; const all = [];
    mesh.packedSplats?.forEachSplat((_, center, size, turned, solid) => { if (i++ % every === 0 && solid > 0.4) all.push([a.copy(center).applyQuaternion(over).toArray(), size.x + size.y + size.z]); });
    // The finest detail is where the camera was close: that is what was being captured.
    points = all.slice().sort((p, r) => p[1] - r[1]).slice(0, Math.ceil(all.length * 0.35)).map(([at]) => at);
    const floor = floorOf(points), level = new S.Quaternion().setFromUnitVectors(V(...floor.up), V(0, 1, 0)); mesh.quaternion.copy(level).multiply(over); points = points.map(p => a.set(...p).applyQuaternion(level).toArray());
    let { middle, scale, ground } = frameScan(points); if (floor.height !== null) { ground = -0.7; middle[1] = floor.height + 0.7 / scale; } // look at what stands on the floor
    mesh.scale.setScalar(scale); mesh.position.set(...middle).multiplyScalar(-scale); info.ground = ground;
    info.start = clearView(all.map(([p, size]) => [...a.set(...p).applyQuaternion(level).multiplyScalar(scale).add(mesh.position).toArray(), size / 3 * scale]), ground + 2);
  }
  function turnOver() { if (!mesh || info.path) return; info.flips = (info.flips + 1) % 4; settle(); home({ moving: false }); }
  function home({ moving = true, arriving = false } = {}) {
    if (!info) return; walk = null; spin.x = spin.y = 0; const to = curve ? curve.getPoint(0) : V(...info.start);
    if (!moving) { eye.copy(to); aim.set(0, 0, 0); glide = null; } else { if (arriving) { eye.copy(to).multiplyScalar(1.7); eye.y += 0.8; aim.set(0, 0, 0); } glide = { t: 0, from: eye.clone(), look: aim.clone(), to }; } wake();
  }
  /** Follow the steps of whoever captured it, there and back. */
  function setWalk(on) { if (on && mesh) { glide = null; let best = 0; if (curve) for (let i = 0; i <= 80; i++) if (curve.getPoint(i / 80).distanceTo(eye) < curve.getPoint(best).distanceTo(eye)) best = i / 80; walk = { t: best, way: best > 0.98 ? -1 : 1, blend: 0, from: eye.clone(), look: aim.clone(), turn: Math.atan2(eye.x, eye.z) }; } else walk = null; wake(); }

  const limit = () => { const out = curve ? 5.2 : 9, flat = Math.hypot(eye.x, eye.z); if (flat > out) { eye.x *= out / flat; eye.z *= out / flat; } eye.y = clamp(eye.y, info.ground + 0.25, curve ? 3.6 : 8); };
  /** Turn round what is being looked at. */
  function swing(dx, dy) {
    if (!mesh) return; walk = glide = null; a.copy(eye).sub(aim); const far = a.length(), yaw = Math.atan2(a.x, a.z) - dx, pitch = clamp(Math.asin(clamp(a.y / far, -1, 1)) + dy, -0.35, 1.35), flat = Math.cos(pitch) * far; eye.set(aim.x + Math.sin(yaw) * flat, aim.y + Math.sin(pitch) * far, aim.z + Math.cos(yaw) * flat); limit(); wake();
  }
  function step(x, z, dt) { a.copy(aim).sub(eye).setY(0); if (a.lengthSq() < 1e-4) a.set(0, 0, -1); a.normalize(); b.set(-a.z, 0, a.x); a.multiplyScalar(z * WALK * dt).addScaledVector(b, x * WALK * dt); const was = eye.clone(); eye.add(a); limit(); aim.add(eye).sub(was); if (Math.hypot(aim.x, aim.z) > 6) aim.multiplyScalar(6 / Math.hypot(aim.x, aim.z)); wake(); }
  function zoomBy(by) { if (!mesh) return; walk = glide = null; a.copy(eye).sub(aim); const far = clamp(a.length() / by, 0.7, curve ? 5 : 9); eye.copy(aim).add(a.setLength(far)); limit(); wake(); }
  const HOLD = { forward: [0, 1], back: [0, -1], left: [-1, 0], right: [1, 0] };
  function hold(way, on) { if (!mesh) return; if (on) { walk = glide = null; held.add(way); wake(); } else held.delete(way); }

  const pace = createViewPace(() => resize());
  function loop(now) {
    if (!live) return; pace.next(loop); if (!pace.due(now)) return; const gone = Math.min(0.25, (now - last) / 1000 || 0.016), dt = Math.min(0.1, gone); last = now; if (learning) return; if (!mesh) { if (still++ < 2) renderer.render(scene, camera); return; }
    if (revealing) { wave.value += gone * (1.6 + wave.value * 1.1); if (wave.value > 260) { revealing = false; wave.value = 1e4; } mesh.updateVersion(); wake(); }
    if (glide) { glide.t = Math.min(1, glide.t + gone / LEAP); const e = ease(glide.t); eye.lerpVectors(glide.from, glide.to, e); aim.lerpVectors(glide.look, a.set(0, 0, 0), e); if (glide.t >= 1) glide = null; wake(); }
    if (walk) {
      walk.blend = Math.min(1, walk.blend + gone / 2); const e = ease(walk.blend);
      if (curve) { walk.t += walk.way * gone / 46; if (walk.t >= 1 || walk.t <= 0) { walk.way *= -1; walk.t = clamp(walk.t, 0, 1); } curve.getPoint(ease(walk.t), a); } else { walk.turn += gone * 0.16; a.set(Math.sin(walk.turn) * reach, Math.max(0.5, info.ground + 1.6), Math.cos(walk.turn) * reach); }
      eye.lerpVectors(walk.from, a, e); aim.lerpVectors(walk.look, b.set(0, 0, 0), e); wake();
    }
    if (held.size) { let x = 0, z = 0; for (const way of held) { x += HOLD[way][0]; z += HOLD[way][1]; } step(x, z, dt); }
    if (!fingers.size && Math.abs(spin.x) + Math.abs(spin.y) > 0.01) { const { x, y } = spin; swing(x * dt, y * dt); spin.x = x * Math.exp(-dt * 4); spin.y = y * Math.exp(-dt * 4); }
    if (still++ > 40) return; // nothing has moved; the sorting has caught up
    camera.position.copy(eye); camera.lookAt(aim); renderer.render(scene, camera);
  }
  function resize() { const { clientWidth: x, clientHeight: y } = canvas; if (!x || !y) return; renderer.setPixelRatio(pace.sharpness * Math.min(devicePixelRatio || 1, phone ? 1.25 : 1.5)); renderer.setSize(x, y, false); camera.aspect = x / y; camera.fov = x < y * 1.1 ? 66 : 58; const left = panel.left, right = panel.right; camera.setViewOffset(x, y, (right - left) / 2, 0, x, y); camera.updateProjectionMatrix(); wake(); }
  let panel = { left: 0, right: 0 };
  const stop = new AbortController(), on = { signal: stop.signal }, fingers = new Map(); let pinch = 0;
  const spread = () => { const [p, q] = [...fingers.values()]; return Math.hypot(p.x - q.x, p.y - q.y); };
  canvas.addEventListener("pointerdown", e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); spin.x = spin.y = 0; if (fingers.size === 2) pinch = spread(); }, on);
  canvas.addEventListener("pointermove", e => { const was = fingers.get(e.pointerId); if (!was) return; const dx = e.clientX - was.x, dy = e.clientY - was.y; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 2) { const now = spread(); if (pinch && now) zoomBy(now / pinch); pinch = now; return; } if (Math.abs(dx) + Math.abs(dy) < 0.5) return; swing(dx * 0.005, dy * 0.005); spin.x = clamp(dx * 0.2, -2, 2); spin.y = clamp(dy * 0.2, -2, 2); }, on);
  const lift = e => fingers.delete(e.pointerId); canvas.addEventListener("pointerup", lift, on); canvas.addEventListener("pointercancel", lift, on);
  canvas.addEventListener("wheel", e => { e.preventDefault(); zoomBy(Math.exp(-clamp(e.deltaY, -60, 60) * 0.003)); }, { signal: stop.signal, passive: false });
  const watcher = new ResizeObserver(resize); watcher.observe(canvas); resize();
  return Object.freeze({ show, turnOver, home, setWalk, swing, zoomBy, hold, get walking() { return Boolean(walk); }, get eye() { return eye.toArray(); }, get revealing() { return revealing; },
    setPanels(next) { panel = next; resize(); }, start(given) { motion = given.motion; if (live) return; live = true; last = performance.now(); wake(); pace.next(loop); }, stop() { live = false; held.clear(); pace.stop(); },
    dispose() { live = false; ticket++; pace.stop(); stop.abort(); watcher.disconnect(); mesh?.dispose(); spark?.dispose(); renderer.dispose(); } });
}
