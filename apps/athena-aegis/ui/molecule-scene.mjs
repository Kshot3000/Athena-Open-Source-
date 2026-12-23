/**
 * MOLECULE-1: draws one molecule. Atoms and bonds are lit glass-like
 * solids at their true relative places; colours are the usual ones for
 * each element. Drawing only: it is handed a molecule and reports taps.
 * Uses three.js (MIT).
 */
import { ELEMENTS } from "./molecule-source.mjs";
import { pixelsFor } from "./light.mjs";
import { createViewPace } from "./pace.mjs";

const EMPTY = Object.freeze([]);
/** Which way a double bond opens: in the plane of its neighbours. */
export function bondSide(molecule, bond) {
  const a = molecule.atoms[bond.a].at, b = molecule.atoms[bond.b].at, along = b.map((n, k) => (n - a[k]) / bond.length), sum = [0, 0, 0];
  for (const [end, at] of [[bond.a, a], [bond.b, b]]) for (const other of molecule.atoms[end].near) {
    if (other === bond) continue;
    const to = molecule.atoms[other.a === end ? other.b : other.a].at.map((n, k) => n - at[k]), dot = to.reduce((s, n, k) => s + n * along[k], 0);
    to.forEach((n, k) => { sum[k] += n - along[k] * dot; });
  }
  let size = Math.hypot(...sum);
  if (size < 0.3) { // Balanced or bare: any steady direction in the plane will do.
    const end = molecule.atoms[bond.a].near.length > 1 ? bond.a : bond.b, other = molecule.atoms[end].near.find(o => o !== bond), base = molecule.atoms[end].at;
    const to = other ? molecule.atoms[other.a === end ? other.b : other.a].at.map((n, k) => n - base[k]) : [0, 0, 1], dot = to.reduce((s, n, k) => s + n * along[k], 0);
    to.forEach((n, k) => { sum[k] = n - along[k] * dot; }); size = Math.hypot(...sum);
    if (size < 0.05) { sum[0] = -along[1]; sum[1] = along[0]; sum[2] = 0; size = Math.hypot(...sum) || 1; }
  }
  return sum.map(n => n / size);
}

export async function createMoleculeScene(canvas, { labels, phone, onPick }) {
  const T = await import("./vendor/three/three-pulse.min.js");
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.setClearColor(0, 0);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, 0.1, 2000), body = new T.Group();
  const studio = new T.PMREMGenerator(renderer); scene.environment = studio.fromScene(new T.RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55; studio.dispose();
  const key = new T.DirectionalLight("#fff2dc", 2.4), rim = new T.DirectionalLight("#62e5ff", 3.2); key.position.set(4, 6, 8); rim.position.set(-7, 2, -6);
  scene.add(new T.AmbientLight("#8fb8d8", 0.35), key, rim, body);

  const ball = new T.SphereGeometry(1, phone ? 24 : 36, phone ? 16 : 24), rod = new T.CylinderGeometry(1, 1, 1, phone ? 10 : 16, 1, true);
  const solid = () => new T.MeshPhysicalMaterial({ roughness: 0.28, metalness: 0.05, clearcoat: phone ? 0 : 0.8, clearcoatRoughness: 0.2 });
  const shellMaterial = new T.ShaderMaterial({ transparent: true, depthWrite: false,
    vertexShader: "varying vec3 vN; varying vec3 vE; varying vec3 vC; void main(){ vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.0); vN=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*normal); vE=normalize(-p.xyz); vC=instanceColor; gl_Position=projectionMatrix*p; }",
    fragmentShader: "varying vec3 vN; varying vec3 vE; varying vec3 vC; void main(){ float f=pow(1.0-abs(dot(vN,vE)),2.2); gl_FragColor=vec4(mix(vC,vec3(0.38,0.9,1.0),0.55),f*0.42); }" });
  let molecule = null, atoms = null, shells = null, rods = null, pieces = EMPTY, starts = EMPTY, reach = 1;
  let look = "sticks", full = 0, cloud = 0, arrive = 1, lit = null, glow = EMPTY, picked = EMPTY, live = false, frame = 0, last = 0, dirty = true;
  let turn = new T.Quaternion(), spin = { x: 0, y: 0 }, idle = 0, zoom = 1, near = 1, panel = { left: 0, right: 0 };
  const m4 = new T.Matrix4(), v = new T.Vector3(), w = new T.Vector3(), up = new T.Vector3(0, 1, 0), q = new T.Quaternion(), size = new T.Vector3(), tint = new T.Color(), dark = new T.Color("#0b1a28"), gold = new T.Color("#ffd98f");

  function clear() { for (const mesh of [atoms, shells, rods]) if (mesh) { body.remove(mesh); mesh.dispose(); if (mesh !== shells) mesh.material.dispose(); } atoms = shells = rods = null; }
  function show(next, { arriving = true } = {}) {
    clear(); molecule = next; lit = null; picked = EMPTY; glow = next.atoms.map(() => 1);
    pieces = next.bonds.flatMap(bond => {
      const lines = bond.order === 2 ? [[-0.13, 0.07], [0.13, 0.07]] : bond.order === 3 ? [[-0.18, 0.06], [0, 0.06], [0.18, 0.06]] : bond.order === 4 ? [[0, 0.1], [0.22, 0.045]] : [[0, 0.11]];
      const side = lines.length > 1 ? bondSide(next, bond) : [0, 0, 0];
      return lines.flatMap(([shift, width]) => [[bond.a, bond.b], [bond.b, bond.a]].map(([from, to]) => ({ from, to, off: side.map(n => n * shift), width, short: bond.order === 4 && shift ? 0.8 : 1 })));
    });
    atoms = new T.InstancedMesh(ball, solid(), next.atoms.length); shells = new T.InstancedMesh(ball, shellMaterial, next.atoms.length); rods = new T.InstancedMesh(rod, solid(), pieces.length);
    // The gold angle spreads the starting places evenly around the outside.
    reach = Math.max(...next.atoms.map(a => Math.hypot(...a.at))) + 1.4;
    starts = next.atoms.map((a, i) => { const y = 1 - 2 * (i + 0.5) / next.atoms.length, r = Math.sqrt(1 - y * y), t = i * 2.39996; return [Math.cos(t) * r, y, Math.sin(t) * r].map(n => n * reach * 2.4); });
    for (const mesh of [atoms, shells, rods]) { mesh.frustumCulled = false; body.add(mesh); }
    shells.setColorAt(0, tint); next.atoms.forEach((a, i) => shells.setColorAt(i, tint.set(ELEMENTS[a.symbol][1])));
    arrive = arriving ? 0 : 1; zoom = 1; near = 1; spin = { x: 0, y: 0 }; idle = 0;
    turn.identity(); if (next.atoms.length > 8) turn.setFromAxisAngle(v.set(1, 0, 0), next.repeats ? 0.45 : 0.25);
    if (next.repeats) turn.multiply(q.setFromAxisAngle(up, 0.55));
    // Long shapes lie across a wide window and stand up in a tall one.
    if (camera.aspect < 0.9 && next.atoms.length > 3) turn.premultiply(q.setFromAxisAngle(v.set(0, 0, 1), Math.PI / 2));
    frameUp(); layout(); dirty = true;
  }
  function frameUp() {
    if (!molecule) return;
    // Fit the shape as it is turned now, into the part of the canvas the panels leave free.
    let wide = 1, tall = 1, deep = 0; for (const a of molecule.atoms) { v.set(...a.at).applyQuaternion(turn); const r = Math.hypot(v.x, v.z); wide = Math.max(wide, Math.abs(v.x), r * 0.82); tall = Math.max(tall, Math.abs(v.y)); deep = Math.max(deep, r); }
    const half = Math.tan(camera.fov * Math.PI / 360), free = Math.max(0.3, 1 - (panel.left + panel.right) / Math.max(1, canvas.clientWidth));
    near = Math.max((tall + 1.5) / half, (wide + 1.5) / half / camera.aspect / free) + deep * 0.7; // the near side looks bigger
  }
  const at = i => { const a = molecule.atoms[i].at; if (arrive >= 1) return v.set(...a); const late = i / molecule.atoms.length * 0.35, t = Math.max(0, Math.min(1, (arrive - late) / 0.6)), e = 1 - (1 - t) ** 3; return v.set(...a.map((n, k) => starts[i][k] + (n - starts[i][k]) * e)); };
  function layout() {
    const grow = Math.max(0, Math.min(1, (arrive - 0.75) / 0.25));
    molecule.atoms.forEach((a, i) => {
      const [, colour, small, large] = ELEMENTS[a.symbol], g = glow[i], r = (small + (large - small) * full) * (picked.includes(i) ? 1.18 : 1);
      at(i); atoms.setMatrixAt(i, m4.makeScale(r, r, r).setPosition(v)); atoms.setColorAt(i, picked.includes(i) ? gold : tint.set(colour).lerp(dark, (1 - g) * 0.86));
      const c = cloud * large * g + 0.0001; shells.setMatrixAt(i, m4.makeScale(c, c, c).setPosition(v));
    });
    pieces.forEach((p, i) => {
      at(p.from); w.copy(v); at(p.to); v.sub(w); const far = v.length() || 1; q.setFromUnitVectors(up, v.multiplyScalar(1 / far));
      // Each half of a bond takes the colour of the atom it leaves.
      w.addScaledVector(v, far * (0.5 - 0.25 * p.short)); w.x += p.off[0]; w.y += p.off[1]; w.z += p.off[2];
      const wide = p.width * grow + 0.0001; rods.setMatrixAt(i, m4.compose(w, q, size.set(wide, far * 0.5 * p.short, wide)));
      rods.setColorAt(i, tint.set(ELEMENTS[molecule.atoms[p.from].symbol][1]).lerp(dark, (1 - Math.min(glow[p.from], glow[p.to])) * 0.86));
    });
    shells.visible = cloud > 0.01;
    for (const mesh of [atoms, shells, rods]) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
    atoms.computeBoundingSphere();
  }
  // --- Labels are HTML so they stay sharp.
  const tag = document.createElement("span"); tag.className = "mol-tag"; tag.hidden = true; labels.append(tag);
  let tagAt = null;
  function screen(point) { w.set(...point).applyQuaternion(turn).project(camera); return { x: (w.x + 1) / 2 * canvas.clientWidth, y: (1 - w.y) / 2 * canvas.clientHeight }; }
  function placeTag() { if (!tagAt || arrive < 1) { tag.hidden = true; return; } const p = screen(tagAt.at); tag.hidden = false; tag.textContent = tagAt.text; tag.style.transform = `translate(${Math.max(90, Math.min(canvas.clientWidth - 90, p.x)).toFixed(1)}px,${Math.max(100, p.y - 30).toFixed(1)}px) translate(-50%,-100%)`; }

  let motion = () => true, voice = () => 0;
  const pace = createViewPace(() => resize());
  function loop(now) {
    if (!live) return; frame = requestAnimationFrame(loop); if (!pace.due(now)) return; if (!molecule) return;
    const moving = motion(), gone = (now - last) / 1000 || 0.016, dt = Math.min(0.05, gone); last = now;
    const ease = moving ? 1 - Math.exp(-dt * 6) : 1; let shape = false;
    if (arrive < 1) { arrive = moving ? Math.min(1, arrive + Math.min(0.5, gone) / 2) : 1; shape = true; }
    const wantFull = look === "full" ? 1 : 0, wantCloud = look === "cloud" ? 1 : 0;
    if (Math.abs(full - wantFull) + Math.abs(cloud - wantCloud) > 0.001) { full += (wantFull - full) * ease; cloud += (wantCloud - cloud) * ease; shape = true; }
    glow.forEach((g, i) => { const want = !lit || lit.has(i) ? 1 : 0; if (Math.abs(g - want) > 0.004) { glow[i] = g + (want - g) * ease; shape = true; } });
    if (moving && !fingers.size && !(phone && Math.abs(spin.x) + Math.abs(spin.y) < 0.004)) {
      idle += dt; const drift = Math.min(1, Math.max(0, idle - 1.5)) * (phone ? 0 : 0.22);
      turn.premultiply(q.setFromAxisAngle(up, (spin.x + drift) * dt)).premultiply(q.setFromAxisAngle(v.set(1, 0, 0), spin.y * dt)).normalize();
      spin.x *= Math.exp(-dt * 2.5); spin.y *= Math.exp(-dt * 2.5);
    } else if (!dirty && !shape) return;
    if (shape || dirty) layout();
    dirty = false; draw(voice());
  }
  function draw(level) {
    const far = near / zoom; camera.position.set(0, 0, far); camera.near = Math.max(0.1, far - reach * 3); camera.far = far + reach * 4;
    camera.setViewOffset(canvas.clientWidth, canvas.clientHeight, (panel.right - panel.left) / 2, 0, canvas.clientWidth, canvas.clientHeight);
    camera.updateMatrixWorld(); body.quaternion.copy(turn); rim.intensity = 3.2 + level * 7; renderer.render(scene, camera); placeTag();
  }
  function resize() {
    const { clientWidth: x, clientHeight: y } = canvas; if (!x || !y) return;
    renderer.setPixelRatio(pace.sharpness * pixelsFor(phone, 2)); renderer.setSize(x, y, false); camera.aspect = x / y; camera.updateProjectionMatrix(); frameUp(); dirty = true;
  }
  /** The atom in front under a point, measured on screen. */
  function hit(x, y) {
    const half = Math.tan(camera.fov * Math.PI / 360), h = canvas.clientHeight; let best = null;
    molecule.atoms.forEach((a, i) => {
      const p = screen(a.at); v.set(...a.at).applyQuaternion(turn); const depth = camera.position.z - v.z, [, , small, large] = ELEMENTS[a.symbol];
      const r = Math.max(phone ? 16 : 9, (small + (large - small) * full) / depth / half * h / 2), d = Math.hypot(p.x - x, p.y - y);
      if (d < r && (!best || depth < best.depth)) best = { i, depth };
    });
    return best?.i ?? null;
  }
  const stop = new AbortController(), on = { signal: stop.signal }, fingers = new Map(); let moved = 0, pinch = 0;
  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const zoomBy = by => { zoom = Math.max(0.5, Math.min(6, zoom * by)); idle = 0; dirty = true; };
  function swing(dx, dy) { turn.premultiply(q.setFromAxisAngle(up, dx)).premultiply(q.setFromAxisAngle(v.set(1, 0, 0), dy)).normalize(); idle = 0; dirty = true; }
  canvas.addEventListener("pointerdown", e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); spin = { x: 0, y: 0 }; idle = 0; if (fingers.size === 1) moved = 0; else { pinch = spread(); moved = 99; } }, on);
  canvas.addEventListener("pointermove", e => {
    const was = fingers.get(e.pointerId); if (!was) return;
    const dx = e.clientX - was.x, dy = e.clientY - was.y; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) { const now = spread(); if (pinch && now) zoomBy(now / pinch); pinch = now; return; }
    moved += Math.abs(dx) + Math.abs(dy); if (moved < 6) return; swing(dx * 0.009, dy * 0.009); spin = { x: Math.max(-4, Math.min(4, dx * 0.4)), y: Math.max(-4, Math.min(4, dy * 0.4)) };
  }, on);
  const lift = e => { const one = fingers.size === 1; if (!fingers.delete(e.pointerId)) return; dirty = true; if (one && moved < 6 && e.type === "pointerup" && molecule) { const box = canvas.getBoundingClientRect(); onPick(hit(e.clientX - box.left, e.clientY - box.top)); } };
  canvas.addEventListener("pointerup", lift, on); canvas.addEventListener("pointercancel", lift, on);
  canvas.addEventListener("wheel", e => { e.preventDefault(); zoomBy(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.003)); }, { signal: stop.signal, passive: false });
  const watcher = new ResizeObserver(resize); watcher.observe(canvas); resize();
  return Object.freeze({
    show, zoomBy, swing, screenOf: i => screen(molecule.atoms[i].at),
    setLook(next) { look = next; dirty = true; },
    /** Light these atoms and dim the rest; null lights everything. */
    light(list, text = "") { lit = list ? new Set(list) : null; tagAt = list && text ? { text, at: list.reduce((s, i) => s.map((n, k) => n + molecule.atoms[i].at[k] / list.length), [0, 0, 0]) } : null; dirty = true; },
    mark(list) { picked = list; dirty = true; },
    setPanels(next) { panel = next; frameUp(); dirty = true; },
    start(options) { ({ motion, voice } = options); if (live) return; live = true; dirty = true; last = performance.now(); frame = requestAnimationFrame(loop); },
    stop() { live = false; cancelAnimationFrame(frame); },
    get arrived() { return arrive >= 1; },
    dispose() { live = false; cancelAnimationFrame(frame); stop.abort(); watcher.disconnect(); clear(); tag.remove(); renderer.dispose(); },
  });
}
