/**
 * PHYSICS-1: draws the Physics playground with three.js (MIT). A plate floats
 * over the world whose gravity is on. It reports what a pointer touches and
 * drags; the view decides what that does.
 */
import { pixelsFor, plainSurfaces } from "./light.mjs";
import { createViewPace } from "./pace.mjs";
const AEGEAN = "#2f86a8", MARBLE = "#a3b4c0", GOLD = "#d3a95c";
const VIEWS = { tower: { at: [0, 3.4, 0], far: 22, pitch: 0.24, yaw: 0.55, wide: 9 }, dominoes: { at: [0, 0.2, 0], far: 30, pitch: 0.72, yaw: 0.5, wide: 20 }, cradle: { at: [0, 3.2, 0], far: 19, pitch: 0.12, yaw: 0.35, wide: 11 }, wave: { at: [0, 3.5, 0], far: 21, pitch: 0.2, yaw: 0.62, wide: 14 }, race: { at: [0, 5.2, 0], far: 23, pitch: 0.1, yaw: 0, wide: 13 } };
export const RACE = Object.freeze({ tall: 8.6, gap: 3.1 });
export const CRADLE = Object.freeze({ r: 0.62, top: 6.4 });
export const ROW = Object.freeze({ top: 6.6, gap: 0.86, r: 0.3 });

export async function createPhysicsScene(canvas, { phone, pictures = "./vendor/planets/" }) {
  const T = await import("./vendor/three/three-pulse.min.js");
  const renderer = new T.WebGLRenderer({ canvas, antialias: phone, powerPreference: "high-performance" }); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95; renderer.shadowMap.enabled = true;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, 0.1, 900), studio = new T.PMREMGenerator(renderer); scene.background = new T.Color("#03070e"); scene.environment = studio.fromScene(new T.RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.32; studio.dispose();
  const key = new T.DirectionalLight("#fff0d6", 2.2), rim = new T.DirectionalLight("#62e5ff", 0.9); key.position.set(9, 18, 8); key.castShadow = true; key.shadow.mapSize.setScalar(phone ? 512 : 2048); Object.assign(key.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 50 }); key.shadow.radius = 4; key.shadow.normalBias = 0.04; rim.position.set(-9, 5, -11); scene.add(new T.AmbientLight("#8fb8d8", 0.3), key, rim);
  let composer = null, bloom = null; if (!phone) { composer = new T.EffectComposer(renderer); composer.addPass(new T.RenderPass(scene, camera)); bloom = new T.UnrealBloomPass(new T.Vector2(256, 256), 0.4, 0.5, 1.05); composer.addPass(bloom); composer.addPass(new T.OutputPass()); }

  // --- Sky: stars, and the world below the plate.
  { const n = 1400, at = new Float32Array(n * 3), tint = new Float32Array(n * 3); let seed = 11; const chance = () => (seed = seed * 48271 % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const a = chance() * Math.PI * 2, u = chance() * 2 - 1, r = Math.sqrt(1 - u * u), bright = 0.25 + chance() ** 3 * 0.9; at.set([Math.cos(a) * r * 420, u * 420, Math.sin(a) * r * 420], i * 3); tint.set([bright, bright * (0.88 + chance() * 0.12), bright * (0.8 + chance() * 0.3)], i * 3); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(at, 3)); g.setAttribute("color", new T.BufferAttribute(tint, 3)); scene.add(new T.Points(g, new T.ShaderMaterial({ depthWrite: false, transparent: true, blending: T.AdditiveBlending, vertexShader: `attribute vec3 color; varying vec3 vC; void main(){ vC=color; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_PointSize=${phone ? "3.4" : "2.6"}; }`, fragmentShader: "varying vec3 vC; void main(){ float d=length(gl_PointCoord-0.5)*2.0; gl_FragColor=vec4(vC*smoothstep(1.0,0.1,d),1.0); }" }))); }
  const faces = new Map(), face = id => { if (!faces.has(id)) faces.set(id, new Promise((done, fail) => { const image = new Image(); image.onload = () => { const map = new T.CanvasTexture(image); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; map.wrapS = 1000; done(map); }; image.onerror = fail; image.src = `${pictures}${id}.webp`; })); return faces.get(id); };
  const planet = new T.Mesh(new T.SphereGeometry(70, 96, 64), new T.MeshPhysicalMaterial({ roughness: 1, envMapIntensity: 0.2 })), air = new T.Mesh(new T.SphereGeometry(72, 96, 64), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color() } }, vertexShader: "varying vec3 n; varying vec3 e; void main(){ vec4 p=modelViewMatrix*vec4(position,1.0); n=normalize(normalMatrix*normal); e=normalize(-p.xyz); gl_Position=projectionMatrix*p; }", fragmentShader: "varying vec3 n; varying vec3 e; uniform vec3 c; void main(){ float k=clamp(-dot(n,e),0.0,1.0); gl_FragColor=vec4(c*pow(k*4.2,1.6)*0.55,1.0); }" })); planet.position.set(0, -88, -34); air.position.copy(planet.position); planet.rotation.set(0.5, 1.2, 0.2); planet.visible = air.visible = false; scene.add(planet, air);
  let world = ""; function setWorld(id) { world = id; planet.visible = air.visible = false; dirty = true; if (id === "space") return; void face(id).then(map => { if (world !== id) return; planet.material.map = map; planet.material.color.set({ moon: "#8d8d8d", mars: "#c79a80", earth: "#ffffff", jupiter: "#b3a696" }[id]); planet.material.needsUpdate = true; planet.visible = true; air.visible = id !== "moon"; air.material.uniforms.c.value.set({ earth: "#4aa8ff", mars: "#c98660", jupiter: "#b99a72", moon: "#000" }[id]); dirty = true; }, () => {}); }

  // --- The plate: dark stone with fine rings and one gold rim.
  function paintPlate() { const size = phone ? 1024 : 2048, c = document.createElement("canvas"); c.width = c.height = size; const pen = c.getContext("2d"), half = size / 2, base = pen.createRadialGradient(half, half, 0, half, half, half); base.addColorStop(0, "#12283a"); base.addColorStop(0.6, "#0a1724"); base.addColorStop(1, "#050c15"); pen.fillStyle = base; pen.fillRect(0, 0, size, size); for (let i = 1; i <= 15; i++) { pen.strokeStyle = i % 5 ? "rgba(98,229,255,.09)" : "rgba(98,229,255,.26)"; pen.lineWidth = size / (i % 5 ? 1400 : 900); pen.beginPath(); pen.arc(half, half, half * i / 15 * 0.985, 0, 7); pen.stroke(); } for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; pen.strokeStyle = "rgba(98,229,255,.06)"; pen.lineWidth = size / 1400; pen.beginPath(); pen.moveTo(half + Math.cos(a) * half * 0.066, half + Math.sin(a) * half * 0.066); pen.lineTo(half + Math.cos(a) * half * 0.985, half + Math.sin(a) * half * 0.985); pen.stroke(); } return c; }
  const top = new T.CanvasTexture(paintPlate()); top.colorSpace = T.SRGBColorSpace; top.anisotropy = 8;
  const plate = new T.Mesh(new T.CylinderGeometry(15, 14.4, 0.5, 128), [0, 1, 2].map(i => new T.MeshPhysicalMaterial({ color: i === 1 ? "#ffffff" : "#081420", map: i === 1 ? top : null, roughness: 0.62, metalness: 0.1, specularIntensity: 0.35, envMapIntensity: 0.5 }))); plate.position.y = -0.25; plate.receiveShadow = true; scene.add(plate);
  const metal = new T.MeshPhysicalMaterial({ color: GOLD, roughness: 0.24, metalness: 1, envMapIntensity: 1.6 }), lathe = (r, w) => { const points = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2; points.push(new T.Vector2(r + Math.cos(a) * w, Math.sin(a) * w)); } return new T.LatheGeometry(points, 160); };
  scene.add(new T.Mesh(lathe(15, 0.09), metal));

  // --- Loose pieces: one shape, drawn many times, each with its own light.
  const stage = new T.Group(), balls = new T.Group(); scene.add(stage, balls); const m = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), one = new T.Vector3(1, 1, 1), ray = new T.Vector3(), from = new T.Vector3(), spot = new T.Vector3();
  const glowing = (material, key) => { material.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aGlow; varying float vGlow;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow=aGlow;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vGlow;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=mix(vec3(0.05,0.55,0.8),vec3(0.75,1.1,1.2),vGlow)*vGlow*1.5;"); }; material.customProgramCacheKey = () => key; return material; };
  function brick([x, y, z]) { const r = Math.min(x, y, z) * 0.18, w = x - r, h = y - r, shape = new T.Shape([[-w, -h], [w, -h], [w, h], [-w, h]].map(([a, b]) => new T.Vector2(a, b))), g = new T.ExtrudeGeometry(shape, { depth: z * 2 - r * 2, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: phone ? 1 : 3 }); g.translate(0, 0, -z + r); return g; }
  let pile = null, orbs = [], glow = null, hang = null, kind = "";
  function clear() { for (const group of [stage, balls]) { for (const child of [...group.children]) { group.remove(child); child.geometry?.dispose?.(); } } pile = null; orbs = []; glow = null; hang = null; }
  function showPile(sim, pieces) {
    clear(); const mesh = new T.InstancedMesh(brick(pieces[0].size), glowing(new T.MeshPhysicalMaterial({ roughness: 0.32, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.2 }), "piece"), pieces.length); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; const colour = new T.Color(); pieces.forEach((piece, i) => mesh.setColorAt(i, colour.set([MARBLE, GOLD, AEGEAN][piece.tint])));
    glow = new Float32Array(pieces.length); mesh.geometry.setAttribute("aGlow", new T.InstancedBufferAttribute(glow, 1)); stage.add(mesh); pile = { sim, mesh, n: pieces.length, sizes: pieces.map(x => x.size) }; dirty = true;
  }
  const light = (i, much) => { if (glow && i < glow.length) glow[i] = Math.max(glow[i], Math.min(1, much)); };
  const orbShape = new T.SphereGeometry(0.62, 40, 28), orbSkin = new T.MeshPhysicalMaterial({ color: "#0c3a4e", emissive: "#37c8ee", emissiveIntensity: 1.1, roughness: 0.2, clearcoat: 1 });
  function syncPile() {
    const { sim, mesh, n } = pile; for (let i = 0; i < n; i++) { const b = sim.bodies[i]; m.compose(p.copy(b.position), q.copy(b.quaternion), one); mesh.setMatrixAt(i, m); } mesh.instanceMatrix.needsUpdate = true; mesh.geometry.attributes.aGlow.needsUpdate = true;
    const thrown = sim.bodies.length - n; while (orbs.length < thrown) { const orb = new T.Mesh(orbShape, orbSkin); orb.castShadow = true; balls.add(orb); orbs.push(orb); } while (orbs.length > thrown) balls.remove(orbs.pop()); orbs.forEach((orb, i) => { orb.position.copy(sim.bodies[n + i].position); orb.quaternion.copy(sim.bodies[n + i].quaternion); });
  }

  // --- Hanging balls: the cradle and the pendulum wave.
  const rod = (a, b, r, material = metal) => { const way = new T.Vector3().subVectors(b, a), mesh = new T.Mesh(new T.CylinderGeometry(r, r, way.length(), 20), material); mesh.position.copy(a).addScaledVector(way, 0.5); mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), way.normalize()); mesh.castShadow = true; stage.add(mesh); return mesh; }, v = (x, y, z) => new T.Vector3(x, y, z);
  function strings(count) { const g = new T.BufferGeometry(), at = new T.BufferAttribute(new Float32Array(count * 6), 3); g.setAttribute("position", at); const lines = new T.LineSegments(g, new T.LineBasicMaterial({ color: "#9fc6d6", transparent: true, opacity: 0.55 })); lines.frustumCulled = false; stage.add(lines); return at; }
  function showCradle(count) {
    clear(); const w = count * CRADLE.r + 1.1, z = 1.7; for (const s of [-1, 1]) { rod(v(-w, CRADLE.top, s * z), v(w, CRADLE.top, s * z), 0.09); for (const e of [-1, 1]) { rod(v(e * w, 0, s * z), v(e * w, CRADLE.top, s * z), 0.09); const cap = new T.Mesh(new T.SphereGeometry(0.15, 20, 14), metal); cap.position.set(e * w, CRADLE.top, s * z); stage.add(cap); } }
    const steel = new T.MeshPhysicalMaterial({ color: "#dfe9f0", roughness: 0.07, metalness: 1, envMapIntensity: 2.2 }), beads = Array.from({ length: count }, () => { const b = new T.Mesh(new T.SphereGeometry(CRADLE.r, 48, 32), steel); b.castShadow = true; stage.add(b); return b; }); hang = { beads, lines: strings(count * 2), r: CRADLE.r }; dirty = true;
  }
  function setCradle(angle, length) { angle.forEach((a, i) => { const x0 = (i - (angle.length - 1) / 2) * CRADLE.r * 2.004, x = x0 + Math.sin(a) * length, y = CRADLE.top - Math.cos(a) * length; hang.beads[i].position.set(x, y, 0); [-1.7, 1.7].forEach((z, s) => { hang.lines.setXYZ(i * 4 + s * 2, x0, CRADLE.top, z); hang.lines.setXYZ(i * 4 + s * 2 + 1, x, y, 0); }); }); hang.lines.needsUpdate = true; }
  function showWave(count) {
    clear(); const w = count * ROW.gap / 2 + 0.5; rod(v(-w, ROW.top, 0), v(w, ROW.top, 0), 0.1); for (const e of [-1, 1]) { rod(v(e * w, ROW.top, 0), v(e * w, 0, 1.8), 0.08); rod(v(e * w, ROW.top, 0), v(e * w, 0, -1.8), 0.08); }
    const low = new T.Color("#62e5ff"), mid = new T.Color("#dce8f0"), high = new T.Color("#e9b14f"), beads = Array.from({ length: count }, (_, i) => { const k = i / (count - 1), c = (k < 0.5 ? low.clone().lerp(mid, k * 2) : mid.clone().lerp(high, k * 2 - 1)), b = new T.Mesh(new T.SphereGeometry(ROW.r, 32, 22), new T.MeshPhysicalMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, roughness: 0.25, clearcoat: 1 })); b.castShadow = true; stage.add(b); return b; }); hang = { beads, lines: strings(count), r: ROW.r }; dirty = true;
  }
  function setWave(angles, lengths) { angles.forEach((a, i) => { const x = (i - (angles.length - 1) / 2) * ROW.gap, y = ROW.top - Math.cos(a) * lengths[i], z = Math.sin(a) * lengths[i]; hang.beads[i].position.set(x, y, z); hang.lines.setXYZ(i * 2, x, ROW.top, 0); hang.lines.setXYZ(i * 2 + 1, x, y, z); }); hang.lines.needsUpdate = true; }
  /** Four lanes, each with a ball that wears its own world. */
  function showRace(ids) {
    clear(); const beads = ids.map((id, i) => { const x = (i - (ids.length - 1) / 2) * RACE.gap, skin = new T.MeshPhysicalMaterial({ roughness: 0.7, clearcoat: 0.3 }), b = new T.Mesh(new T.SphereGeometry(0.72, 48, 32), skin); void face(id).then(map => { skin.map = map; skin.needsUpdate = true; dirty = true; }, () => {}); b.castShadow = true; b.position.x = x; b.rotation.z = 0.2; stage.add(b);
      const lane = new T.Mesh(new T.PlaneGeometry(0.05, RACE.tall), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: "varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }", fragmentShader: "varying vec2 q; void main(){ gl_FragColor=vec4(vec3(0.16,0.5,0.62)*(0.35+0.65*q.y),1.0); }" })); lane.position.set(x, RACE.tall / 2, -0.9); stage.add(lane); for (const y of [0, 0.5, 1]) { const mark = new T.Mesh(new T.PlaneGeometry(y % 1 ? 0.5 : 0.9, 0.035), lane.material); mark.position.set(x, y * RACE.tall + 0.02, -0.9); stage.add(mark); } const ring = new T.Mesh(lathe(1.05, 0.035), metal); ring.position.set(x, 0.02, 0); stage.add(ring); return b; }); hang = { beads, r: 0.72 }; dirty = true;
  }
  function setRace(heights, spin) { heights.forEach((h, i) => { const b = hang.beads[i]; b.position.y = 0.72 + h * (RACE.tall - 0.72); b.rotation.y = spin; }); }

  // --- Camera and frame.
  let live = false, dirty = true, frame = 0, last = 0, view = VIEWS.tower, yaw = 0, pitch = 0.3, wantYaw = 0, wantPitch = 0.3, zoom = 1, free = { top: 0, bottom: 0 }, tick = () => false, motion = () => true, voice = () => 0;
  function look(id, instant = false) { kind = id; view = VIEWS[id]; wantYaw = view.yaw; wantPitch = view.pitch; zoom = 1; if (instant || !motion()) { yaw = wantYaw; pitch = wantPitch; } dirty = true; }
  function place() {
    const wide = canvas.clientWidth, tall = canvas.clientHeight, half = Math.tan(camera.fov * Math.PI / 360), h = Math.max(0.35, (tall - free.top - free.bottom) / tall), far = Math.max(view.far * 0.72 / h, view.wide / 2 / half / camera.aspect + 3) / zoom; const [x, y, z] = view.at;
    camera.position.set(x + Math.sin(yaw) * Math.cos(pitch) * far, Math.max(0.5, y + Math.sin(pitch) * far), z + Math.cos(yaw) * Math.cos(pitch) * far); camera.lookAt(x, y, z); camera.setViewOffset(wide, tall, 0, (free.bottom - free.top) / 2, wide, tall); camera.updateMatrixWorld();
  }
  const pace = createViewPace(() => resize());
  function loop(now) {
    if (!live) return; frame = requestAnimationFrame(loop); if (!pace.due(now)) return; const gone = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; if (tick(gone)) dirty = true;
    if (Math.abs(wantYaw - yaw) + Math.abs(wantPitch - pitch) > 0.0004) { const ease = motion() ? 1 - Math.exp(-gone * 8) : 1; yaw += (wantYaw - yaw) * ease; pitch += (wantPitch - pitch) * ease; dirty = true; }
    if (glow) for (let i = 0; i < glow.length; i++) if (glow[i]) { glow[i] = glow[i] < 0.01 ? 0 : glow[i] * Math.exp(-gone * 2.1); dirty = true; }
    if (planet.visible && !phone && motion()) { planet.rotation.y += gone * 0.006; dirty = true; } if (voice() > 0.02) dirty = true; if (!dirty) return; dirty = false; draw();
  }
  function draw() { if (phone) plainSurfaces(scene); if (pile) syncPile(); place(); rim.intensity = 0.9 + voice() * 5; if (composer) composer.render(); else renderer.render(scene, camera); }
  function resize() { const { clientWidth: x, clientHeight: y } = canvas; if (!x || !y) return; const ratio = pace.sharpness * pixelsFor(phone, 2); renderer.setPixelRatio(ratio); renderer.setSize(x, y, false); if (composer) { composer.setPixelRatio(ratio); composer.setSize(x, y); } camera.aspect = x / y; camera.updateProjectionMatrix(); dirty = true; }
  const watcher = new ResizeObserver(resize); watcher.observe(canvas);

  // --- What is under a point.
  function aim(px, py) { place(); from.copy(camera.position); ray.set(px / canvas.clientWidth * 2 - 1, 1 - py / canvas.clientHeight * 2, 0.5).unproject(camera).sub(from).normalize(); }
  const round = (at, r) => { spot.copy(from).sub(at); const b = spot.dot(ray), c = spot.dot(spot) - r * r, d = b * b - c; return d < 0 ? Infinity : -b - Math.sqrt(d) > 0 ? -b - Math.sqrt(d) : Infinity; }, back = new T.Quaternion(), o = new T.Vector3(), d = new T.Vector3();
  function boxed(body, size) { back.copy(body.quaternion).invert(); o.copy(from).sub(body.position).applyQuaternion(back); d.copy(ray).applyQuaternion(back); let near = 0, far = Infinity; for (const [i, axis] of ["x", "y", "z"].entries()) { const s = size[i] * 1.06, a = (-s - o[axis]) / d[axis], b = (s - o[axis]) / d[axis]; near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b)); } return near > 0 && near <= far ? near : Infinity; }
  /** { index, at, piece } nearest under a point; index -1 is the plate; null is the sky. */
  function pick(px, py, reach = 1) {
    aim(px, py); let best = Infinity, index = -1; const test = (t, i) => { if (t < best) { best = t; index = i; } };
    if (pile) pile.sim.bodies.forEach((b, i) => test(i < pile.n ? boxed(b, pile.sizes[i]) : round(b.position, 0.62), i)); else if (hang) hang.beads.forEach((b, i) => test(round(b.position, hang.r * reach), i));
    if (best === Infinity) { const t = ray.y < 0 ? -from.y / ray.y : Infinity; if (t === Infinity) return null; const at = [from.x + ray.x * t, 0, from.z + ray.z * t]; return Math.hypot(at[0], at[2]) < 15 ? { index: -1, at } : null; } return { index, at: from.clone().addScaledVector(ray, best).toArray() };
  }
  /** Where the pointer is on the sheet that faces the camera through a point. */
  function across(px, py, through) { aim(px, py); camera.getWorldDirection(d); const t = o.set(...through).sub(from).dot(d) / ray.dot(d); return from.clone().addScaledVector(ray, t).toArray(); }
  return Object.freeze({
    showPile, light, showCradle, setCradle, showWave, setWave, showRace, setRace, setWorld, look, pick, across, get kind() { return kind; }, touch() { dirty = true; },
    ahead(px, py) { aim(px, py); return from.clone().addScaledVector(ray, 24).toArray(); }, hand() { place(); return camera.position.clone().addScaledVector(camera.getWorldDirection(d), 3).add(o.set(0, -1.1, 0)).toArray(); },
    swing(dx, dy) { wantYaw += dx; wantPitch = Math.max(0.02, Math.min(1.45, wantPitch + dy)); dirty = true; }, scale(by) { zoom = Math.max(0.6, Math.min(2.4, zoom * by)); dirty = true; }, setFree(next) { free = next; dirty = true; },
    screenOf(x, y, z) { place(); p.set(x, y, z).project(camera); return { x: (p.x + 1) / 2 * canvas.clientWidth, y: (1 - p.y) / 2 * canvas.clientHeight }; },
    start(options) { ({ tick, motion, voice } = options); if (live) return; live = true; dirty = true; resize(); last = performance.now(); frame = requestAnimationFrame(loop); }, stop() { live = false; cancelAnimationFrame(frame); },
    dispose() { live = false; cancelAnimationFrame(frame); watcher.disconnect(); clear(); renderer.dispose(); },
  });
}
