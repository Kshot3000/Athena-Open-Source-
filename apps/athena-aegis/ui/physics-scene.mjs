/**
 * PHYSICS-1: draws the Physics playground with three.js (MIT). A plate floats
 * over the world whose gravity is on. It reports what a pointer touches and
 * drags; the view decides what that does.
 */
import { pixelsFor, plainSurfaces } from "./light.mjs";
import { createViewPace } from "./pace.mjs";
import { earthExtras, planetMap } from "./planet-maps.mjs";
import { carve, finishing, hall, mirror, mirrored, starfield } from "./stage-kit.mjs";
const GOLD = "#e0b265", GROUND = 60;   // GROUND: how wide the world below is drawn
// `plate` is the radius of the floor; a piece past it falls off (physics-sim.mjs).
export const VIEWS = Object.freeze({ tower: { at: [0, 3.3, 0], far: 21, pitch: 0.24, yaw: 0.55, wide: 9, plate: 8.5 }, dominoes: { at: [0, 0.2, 0], far: 29, pitch: 0.66, yaw: 0.5, wide: 20, plate: 11.5 }, cradle: { at: [0, 3.2, 0], far: 19, pitch: 0.14, yaw: 0.35, wide: 11, plate: 8.5 }, wave: { at: [0, 3.5, 0], far: 21, pitch: 0.2, yaw: 0.62, wide: 14, plate: 9.5 }, race: { at: [0, 5.2, 0], far: 23, pitch: 0.1, yaw: 0, wide: 13, plate: 9 } });
export const RACE = Object.freeze({ tall: 8.6, gap: 3.1 });
export const CRADLE = Object.freeze({ r: 0.62, top: 6.4 });
export const ROW = Object.freeze({ top: 6.6, gap: 0.86, r: 0.3 });

export async function createPhysicsScene(canvas, { phone }) {
  const T = await import("./vendor/three/three-pulse.min.js");
  const renderer = new T.WebGLRenderer({ canvas, antialias: phone, powerPreference: "high-performance" }); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, 0.1, 900); scene.background = new T.Color("#02050b"); scene.environment = hall(T, renderer); scene.environmentIntensity = 0.5;
  const key = new T.DirectionalLight("#fff0d6", 2.6), rim = new T.DirectionalLight("#62c8ff", 0.8); key.position.set(9, 18, 8); key.castShadow = true; key.shadow.mapSize.setScalar(phone ? 512 : 2048); Object.assign(key.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 50 }); key.shadow.radius = 4; key.shadow.normalBias = 0.04; rim.position.set(-9, 5, -11); scene.add(new T.AmbientLight("#8fb8d8", 0.18), key, rim);
  const finish = finishing(T, { renderer, scene, camera, phone, glow: [0.32, 0.55, 1.1] });

  // --- The sky and the world below. They turn with the camera, so a drag
  // turns the plate and the horizon always stands behind it.
  const sky = new T.Group(), pixel = { value: 1 }; scene.add(sky); sky.add(starfield(T, { phone, pixel }));
  const maps = new Map(), face = id => { if (!maps.has(id)) maps.set(id, planetMap(T, id, { fine: !phone, changed: () => { dirty = true; } })); return maps.get(id); };
  const ground = { uMap: { value: null }, uClouds: { value: null }, uNight: { value: null }, uEarth: { value: 0 }, uAir: { value: new T.Color() }, uThick: { value: 1 }, uGain: { value: 1 }, uSun: { value: new T.Vector3(0.72, 0.62, 0.32).normalize() }, uAt: { value: new T.Vector3() }, uDrift: { value: 0 }, uGrain: { value: 0 } };
  const solid = "varying vec2 vUv; varying vec3 vN,vP; void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 p=modelMatrix*vec4(position,1.0); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }";
  const planet = new T.Mesh(new T.SphereGeometry(GROUND, phone ? 64 : 160, phone ? 48 : 110), new T.ShaderMaterial({ uniforms: ground, vertexShader: solid, fragmentShader: `varying vec2 vUv; varying vec3 vN,vP; uniform sampler2D uMap,uClouds,uNight; uniform vec3 uAir,uSun; uniform float uEarth,uThick,uGain,uDrift,uGrain;
      float h(vec3 p){ p=fract(p*0.3183+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); } float n(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){ vec3 g=normalize(vN), v=normalize(cameraPosition-vP); float d=dot(g,uSun), day=smoothstep(-0.10,0.42,d); vec3 c=texture2D(uMap,vUv).rgb*uGain;
        if(uGrain>0.0){ vec3 q=vP*3.2; c*=1.0+uGrain*((n(q)+n(q*2.3)*0.6+n(q*5.1)*0.4)-1.0); }
        vec3 o=c*(day*(0.35+1.05*max(d,0.0))+0.006);
        if(uEarth>0.5){ vec2 at=vUv+vec2(uDrift,0.0); float cloud=smoothstep(0.10,0.85,texture2D(uClouds,at).r), under=smoothstep(0.10,0.85,texture2D(uClouds,at+vec2(0.0016,-0.0010)).r); vec3 q=vP*1.9; cloud=clamp(cloud*(0.72+0.62*(n(q)*0.5+n(q*2.7)*0.32+n(q*6.1)*0.22)),0.0,1.0);
          float sea=smoothstep(0.01,0.08,c.b-c.r*1.15)*(1.0-cloud); o*=1.0-0.45*under*(1.0-cloud); o+=vec3(1.0,0.86,0.62)*sea*pow(max(dot(g,normalize(uSun+v)),0.0),60.0)*0.55*day; o=mix(o,vec3(0.86,0.91,0.97)*(day*(0.30+0.95*max(d,0.0))+0.008),cloud*0.94); o+=texture2D(uNight,vUv).rgb*vec3(1.35,0.98,0.6)*(1.0-smoothstep(-0.12,0.10,d))*(1.0-cloud*0.75)*1.6; }
        float edge=1.0-max(dot(g,v),0.0); o=mix(o,uAir*day*1.05,uThick*(pow(edge,3.0)*0.85+0.05)); gl_FragColor=vec4(o,1.0); }` }));
  const air = new T.Mesh(new T.SphereGeometry(GROUND * 1.16, 128, 80), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: ground, vertexShader: solid, fragmentShader: `varying vec3 vP; uniform vec3 uAir,uSun,uAt; uniform float uThick; void main(){ vec3 v=normalize(vP-cameraPosition), o=cameraPosition-uAt; vec3 near=o-v*dot(o,v); float up=length(near)/${GROUND.toFixed(1)}-1.0, day=smoothstep(-0.30,0.45,dot(normalize(near),uSun)); up=max(up,0.0); float k=exp(-up/0.010)*1.15+exp(-up/0.040)*0.42; gl_FragColor=vec4(mix(uAir,vec3(0.85,0.95,1.0),exp(-up/0.006)*0.45)*k*day*uThick*smoothstep(0.16,0.08,up),1.0); }` }));
  planet.position.set(0, -65, -76); air.position.copy(planet.position); planet.rotation.set(0.35, 1.2, 0.18); planet.visible = air.visible = false; planet.renderOrder = -2; air.renderOrder = -1; sky.add(planet, air);
  // What each world looks like from here: air, how much of it, how bright, how rough.
  // The last two turn its best side this way: the Mediterranean, Valles Marineris.
  const LOOK = { moon: ["#000000", 0, 1.05, 0.10, -1.7, -0.2], mars: ["#e0a278", 0.62, 1.15, 0.14, -0.35, -0.62], earth: ["#4f9dff", 1, 1.1, 0, -1.75, 0.02], jupiter: ["#e3c39b", 0.42, 0.95, 0.10, 0.6, -0.4] };
  let world = "", extras = null; function setWorld(id) {
    world = id; dirty = true; const look = LOOK[id]; planet.visible = Boolean(look); air.visible = Boolean(look?.[1]); if (!look) return;
    if (id === "earth" && !phone) { extras ??= earthExtras(T, () => { dirty = true; }); ground.uClouds.value = extras.clouds; ground.uNight.value = extras.night; }
    ground.uMap.value = face(id); ground.uAir.value.set(look[0]); ground.uThick.value = look[1]; ground.uGain.value = look[2]; ground.uGrain.value = phone ? 0 : look[3]; ground.uEarth.value = id === "earth" && !phone ? 1 : 0; planet.rotation.set(look[5], look[4], 0.18);
  }

  // --- The plate: polished night stone that mirrors what stands on it, with
  // two thin rings of gold let into it and a gold rim.
  function paintPlate() {
    const size = phone ? 1024 : 2048, c = document.createElement("canvas"); c.width = c.height = size; const pen = c.getContext("2d"), half = size / 2, base = pen.createRadialGradient(half, half, 0, half, half, half); let seed = 5; const chance = () => (seed = seed * 48271 % 2147483647) / 2147483647;
    base.addColorStop(0, "#142a44"); base.addColorStop(0.55, "#0b1a2d"); base.addColorStop(1, "#060f1c"); pen.fillStyle = base; pen.fillRect(0, 0, size, size);
    for (let i = 0; i < 46; i++) { let x = chance() * size, y = chance() * size, turn = chance() * 6.3; pen.strokeStyle = `rgba(${i % 4 ? "120,170,215" : "214,176,104"},${0.03 + chance() * 0.09})`; pen.lineWidth = size / 2048 * (0.8 + chance() * 2.6); pen.beginPath(); pen.moveTo(x, y); for (let k = 0; k < 60; k++) { turn += (chance() - 0.5) * 0.7; x += Math.cos(turn) * size * 0.012; y += Math.sin(turn) * size * 0.012; pen.lineTo(x, y); } pen.stroke(); }
    for (const [r, wide, tint] of [[0.945, 5.5, "#c99a4a"], [0.915, 1.8, "#a98445"], [0.46, 1.4, "rgba(201,154,74,.55)"]]) { pen.strokeStyle = tint; pen.lineWidth = wide * size / 2048; pen.beginPath(); pen.arc(half, half, half * r, 0, 7); pen.stroke(); }
    return c;
  }
  const lathe = (r, w) => { const points = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI * 2; points.push(new T.Vector2(r + Math.cos(a) * w, Math.sin(a) * w)); } return new T.LatheGeometry(points, 200); }, metal = new T.MeshPhysicalMaterial({ color: GOLD, roughness: 0.2, metalness: 1, envMapIntensity: 1.5 });
  const top = new T.CanvasTexture(paintPlate()); top.colorSpace = T.SRGBColorSpace; top.anisotropy = 8; const slab = new T.MeshPhysicalMaterial({ color: "#081420", roughness: 0.35, metalness: 0.2, envMapIntensity: 0.6 }), floorSkin = new T.MeshPhysicalMaterial({ map: top, roughness: 0.42, metalness: 0, specularIntensity: 0.5, envMapIntensity: 0.28 }), plate = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 8), [slab, floorSkin, slab]), edge = new T.Mesh(lathe(1, 0.05), metal), foot = new T.Mesh(lathe(1, 0.05), metal); plate.receiveShadow = true; scene.add(plate, edge, foot);
  const glass = phone ? null : mirror(T, { renderer, scene, camera, hide: [sky, plate, edge, foot] }); if (glass) mirrored(floorSkin, glass, { strength: 0.62, blur: 1.4 });
  let wideAs = 0; function setPlate(r) { if (r === wideAs) return; wideAs = r; for (const [mesh, shape, y] of [[plate, new T.CylinderGeometry(r, r * 0.965, 0.5, 200), -0.25], [edge, lathe(r, 0.075), -0.035], [foot, lathe(r * 0.965, 0.05), -0.5]]) { mesh.geometry.dispose(); mesh.geometry = shape; mesh.position.y = y; } }

  // --- Loose pieces: one shape, drawn many times, each with its own light.
  const stage = new T.Group(), balls = new T.Group(); scene.add(stage, balls); const m = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), one = new T.Vector3(1, 1, 1), ray = new T.Vector3(), from = new T.Vector3(), spot = new T.Vector3();
  const glowing = (material, key) => { const before = material.onBeforeCompile, was = material.customProgramCacheKey?.bind(material); material.onBeforeCompile = (s, r) => { before?.call(material, s, r); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aGlow; varying float vGlow;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow=aGlow;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vGlow;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=mix(vec3(0.05,0.55,0.8),vec3(0.75,1.1,1.2),vGlow)*vGlow*0.55;"); }; material.customProgramCacheKey = () => `${was?.() ?? ""}${key}`; return material; };
  function brick([x, y, z]) { const r = Math.min(x, y, z) * 0.18, w = x - r, h = y - r, shape = new T.Shape([[-w, -h], [w, -h], [w, h], [-w, h]].map(([a, b]) => new T.Vector2(a, b))), g = new T.ExtrudeGeometry(shape, { depth: z * 2 - r * 2, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: phone ? 1 : 3 }); g.translate(0, 0, -z + r); return g; }
  let pile = null, orbs = [], glow = null, hang = null, kind = "";
  function clear() { for (const group of [stage, balls]) { for (const child of [...group.children]) { group.remove(child); child.geometry?.dispose?.(); } } pile = null; orbs = []; glow = null; hang = null; }
  function showPile(sim, pieces) {
    clear(); const mesh = new T.InstancedMesh(brick(pieces[0].size), glowing(carve(new T.MeshPhysicalMaterial({ clearcoat: 0.55, clearcoatRoughness: 0.12, envMapIntensity: 1.25 }), { phone }), "piece"), pieces.length), rock = new Float32Array(pieces.length * 4); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; pieces.forEach((piece, i) => rock.set([i * 3.7 % 41, i * 7.3 % 37, i * 5.9 % 43, piece.tint], i * 4));
    glow = new Float32Array(pieces.length); mesh.geometry.setAttribute("aRock", new T.InstancedBufferAttribute(rock, 4)); mesh.geometry.setAttribute("aGlow", new T.InstancedBufferAttribute(glow, 1)); stage.add(mesh); pile = { sim, mesh, n: pieces.length, sizes: pieces.map(x => x.size) }; dirty = true;
  }
  const light = (i, much) => { if (glow && i < glow.length) glow[i] = Math.max(glow[i], Math.min(1, much)); };
  // A thrown ball is a small sun of blue light that shines on the stone it passes.
  const orbShape = new T.SphereGeometry(0.62, 48, 32), orbSkin = new T.ShaderMaterial({ vertexShader: "varying vec3 n,e,q; void main(){ vec4 p=modelViewMatrix*vec4(position,1.0); n=normalize(normalMatrix*normal); e=normalize(-p.xyz); q=position; gl_Position=projectionMatrix*p; }", fragmentShader: "varying vec3 n,e,q; void main(){ float f=max(dot(normalize(n),normalize(e)),0.0); float w=0.5+0.5*sin(q.x*7.0+sin(q.y*9.0+q.z*5.0)*1.6); vec3 c=mix(vec3(0.05,0.35,0.95),vec3(0.55,1.15,1.6),pow(f,1.6)); c+=vec3(1.5,1.05,0.45)*pow(w,9.0)*0.55*f; c+=vec3(0.7,1.1,1.5)*pow(1.0-f,2.6); gl_FragColor=vec4(c,1.0); }" }), beam = phone ? null : new T.PointLight("#6fd0ff", 0, 11, 1.6); if (beam) scene.add(beam);
  function syncPile() {
    const { sim, mesh, n } = pile; for (let i = 0; i < n; i++) { const b = sim.bodies[i]; m.compose(p.copy(b.position), q.copy(b.quaternion), one); mesh.setMatrixAt(i, m); } mesh.instanceMatrix.needsUpdate = true; mesh.geometry.attributes.aGlow.needsUpdate = true;
    const thrown = sim.bodies.length - n; while (orbs.length < thrown) { const orb = new T.Mesh(orbShape, orbSkin); orb.castShadow = true; balls.add(orb); orbs.push(orb); } while (orbs.length > thrown) balls.remove(orbs.pop()); orbs.forEach((orb, i) => { orb.position.copy(sim.bodies[n + i].position); orb.quaternion.copy(sim.bodies[n + i].quaternion); });
    if (beam) { const last = orbs.at(-1); if (last) beam.position.copy(last.position); beam.intensity = last && last.position.y > -6 ? 9 : 0; }
  }

  // --- Gold dust where stone hits stone.
  const GRAINS = phone ? 0 : 420, dust = { at: new Float32Array(GRAINS * 3), way: new Float32Array(GRAINS * 3), left: new Float32Array(GRAINS), next: 0, any: 0 }, dustShape = new T.BufferGeometry(); dustShape.setAttribute("position", new T.BufferAttribute(dust.at, 3)); dustShape.setAttribute("left", new T.BufferAttribute(dust.left, 1));
  const grains = new T.Points(dustShape, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uPixel: pixel }, vertexShader: "attribute float left; varying float a; uniform float uPixel; void main(){ a=clamp(left*1.6,0.0,1.0); vec4 p=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*p; gl_PointSize=left>0.0?uPixel*70.0/-p.z:0.0; }", fragmentShader: "varying float a; void main(){ float d=length(gl_PointCoord-0.5)*2.0; if(d>1.0)discard; gl_FragColor=vec4(vec3(1.25,0.86,0.40)*a*exp(-d*d*5.0),1.0); }" })); grains.frustumCulled = false; grains.visible = false; scene.add(grains);
  function puff({ x, y, z }, much) { if (!GRAINS || !motion()) return; for (let k = 0; k < much; k++) { const i = dust.next = (dust.next + 1) % GRAINS, a = Math.random() * 6.283, v = 0.6 + Math.random() * 2.6; dust.at.set([x + Math.cos(a) * 0.4, y, z + Math.sin(a) * 0.4], i * 3); dust.way.set([Math.cos(a) * v, 0.6 + Math.random() * 2.4, Math.sin(a) * v], i * 3); dust.left[i] = 0.35 + Math.random() * 0.7; } dust.any = 1.1; grains.visible = true; dirty = true; }
  function drift(gone) { dust.any -= gone; grains.visible = dust.any > 0; for (let i = 0; i < GRAINS; i++) { if (dust.left[i] <= 0) continue; dust.left[i] -= gone; dust.way[i * 3 + 1] -= gone * 3.2; for (let k = 0; k < 3; k++) dust.at[i * 3 + k] += dust.way[i * 3 + k] * gone; if (dust.at[i * 3 + 1] < 0.03 && Math.hypot(dust.at[i * 3], dust.at[i * 3 + 2]) < wideAs) { dust.at[i * 3 + 1] = 0.03; dust.way[i * 3 + 1] *= -0.3; } } dustShape.attributes.position.needsUpdate = dustShape.attributes.left.needsUpdate = true; dirty = true; }

  // --- Hanging balls: the cradle and the pendulum wave.
  const rod = (a, b, r, material = metal) => { const way = new T.Vector3().subVectors(b, a), mesh = new T.Mesh(new T.CylinderGeometry(r, r, way.length(), 20), material); mesh.position.copy(a).addScaledVector(way, 0.5); mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), way.normalize()); mesh.castShadow = true; stage.add(mesh); return mesh; }, v = (x, y, z) => new T.Vector3(x, y, z);
  function strings(count) { const g = new T.BufferGeometry(), at = new T.BufferAttribute(new Float32Array(count * 6), 3); g.setAttribute("position", at); const lines = new T.LineSegments(g, new T.LineBasicMaterial({ color: "#9fc6d6", transparent: true, opacity: 0.55 })); lines.frustumCulled = false; stage.add(lines); return at; }
  function showCradle(count) {
    clear(); const w = count * CRADLE.r + 1.1, z = 1.7; for (const s of [-1, 1]) { rod(v(-w, CRADLE.top, s * z), v(w, CRADLE.top, s * z), 0.09); for (const e of [-1, 1]) { rod(v(e * w, 0, s * z), v(e * w, CRADLE.top, s * z), 0.09); const cap = new T.Mesh(new T.SphereGeometry(0.15, 20, 14), metal); cap.position.set(e * w, CRADLE.top, s * z); stage.add(cap); } }
    const steel = new T.MeshPhysicalMaterial({ color: "#e6edf2", roughness: 0.05, metalness: 1, envMapIntensity: 2 }), beads = Array.from({ length: count }, () => { const b = new T.Mesh(new T.SphereGeometry(CRADLE.r, 48, 32), steel); b.castShadow = true; stage.add(b); return b; }); hang = { beads, lines: strings(count * 2), r: CRADLE.r }; dirty = true;
  }
  function setCradle(angle, length) { angle.forEach((a, i) => { const x0 = (i - (angle.length - 1) / 2) * CRADLE.r * 2.004, x = x0 + Math.sin(a) * length, y = CRADLE.top - Math.cos(a) * length; hang.beads[i].position.set(x, y, 0); [-1.7, 1.7].forEach((z, s) => { hang.lines.setXYZ(i * 4 + s * 2, x0, CRADLE.top, z); hang.lines.setXYZ(i * 4 + s * 2 + 1, x, y, 0); }); }); hang.lines.needsUpdate = true; }
  function showWave(count) {
    clear(); const w = count * ROW.gap / 2 + 0.5; rod(v(-w, ROW.top, 0), v(w, ROW.top, 0), 0.1); for (const e of [-1, 1]) { rod(v(e * w, ROW.top, 0), v(e * w, 0, 1.8), 0.08); rod(v(e * w, ROW.top, 0), v(e * w, 0, -1.8), 0.08); }
    const low = new T.Color("#62e5ff"), mid = new T.Color("#dce8f0"), high = new T.Color("#e9b14f"), beads = Array.from({ length: count }, (_, i) => { const k = i / (count - 1), c = (k < 0.5 ? low.clone().lerp(mid, k * 2) : mid.clone().lerp(high, k * 2 - 1)), b = new T.Mesh(new T.SphereGeometry(ROW.r, 32, 22), new T.MeshPhysicalMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, roughness: 0.25, clearcoat: 1 })); b.castShadow = true; stage.add(b); return b; }); hang = { beads, lines: strings(count), r: ROW.r }; dirty = true;
  }
  function setWave(angles, lengths) { angles.forEach((a, i) => { const x = (i - (angles.length - 1) / 2) * ROW.gap, y = ROW.top - Math.cos(a) * lengths[i], z = Math.sin(a) * lengths[i]; hang.beads[i].position.set(x, y, z); hang.lines.setXYZ(i * 2, x, ROW.top, 0); hang.lines.setXYZ(i * 2 + 1, x, y, z); }); hang.lines.needsUpdate = true; }
  /** Four lanes, each with a ball that wears its own world. */
  function showRace(ids) {
    clear(); const beads = ids.map((id, i) => { const x = (i - (ids.length - 1) / 2) * RACE.gap, skin = new T.MeshPhysicalMaterial({ map: face(id), roughness: 0.7, clearcoat: 0.3 }), b = new T.Mesh(new T.SphereGeometry(0.72, 48, 32), skin); b.castShadow = true; b.position.x = x; b.rotation.z = 0.2; stage.add(b);
      const lane = new T.Mesh(new T.PlaneGeometry(0.05, RACE.tall), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: "varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }", fragmentShader: "varying vec2 q; void main(){ gl_FragColor=vec4(vec3(0.16,0.5,0.62)*(0.35+0.65*q.y),1.0); }" })); lane.position.set(x, RACE.tall / 2, -0.9); stage.add(lane); for (const y of [0, 0.5, 1]) { const mark = new T.Mesh(new T.PlaneGeometry(y % 1 ? 0.5 : 0.9, 0.035), lane.material); mark.position.set(x, y * RACE.tall + 0.02, -0.9); stage.add(mark); } const ring = new T.Mesh(lathe(1.05, 0.035), metal); ring.position.set(x, 0.02, 0); stage.add(ring); return b; }); hang = { beads, r: 0.72 }; dirty = true;
  }
  function setRace(heights, spin) { heights.forEach((h, i) => { const b = hang.beads[i]; b.position.y = 0.72 + h * (RACE.tall - 0.72); b.rotation.y = spin; }); }

  // --- Camera and frame.
  let live = false, dirty = true, frame = 0, last = 0, view = VIEWS.tower, yaw = 0, pitch = 0.3, wantYaw = 0, wantPitch = 0.3, zoom = 1, free = { top: 0, bottom: 0, right: 0 }, tick = () => false, motion = () => true, voice = () => 0;
  function look(id, instant = false) { kind = id; view = VIEWS[id]; setPlate(view.plate); wantYaw = view.yaw; wantPitch = view.pitch; zoom = 1; if (instant || !motion()) { yaw = wantYaw; pitch = wantPitch; } dirty = true; }
  function place() {
    const wide = canvas.clientWidth, tall = canvas.clientHeight, half = Math.tan(camera.fov * Math.PI / 360), h = Math.max(0.35, (tall - free.top - free.bottom) / tall), w = Math.max(0.5, 1 - free.right / wide), far = Math.max(view.far * 0.72 / h, view.wide / 2 / half / camera.aspect / w + 3) / zoom; const [x, y, z] = view.at;
    camera.position.set(x + Math.sin(yaw) * Math.cos(pitch) * far, Math.max(0.5, y + Math.sin(pitch) * far), z + Math.cos(yaw) * Math.cos(pitch) * far); camera.lookAt(x, y, z); camera.setViewOffset(wide, tall, free.right / 2, (free.bottom - free.top) / 2, wide, tall); camera.updateMatrixWorld();
  }
  const pace = createViewPace(() => resize());
  function loop(now) {
    if (!live) return; frame = requestAnimationFrame(loop); if (!pace.due(now)) return; const gone = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; if (tick(gone)) dirty = true;
    if (Math.abs(wantYaw - yaw) + Math.abs(wantPitch - pitch) > 0.0004) { const ease = motion() ? 1 - Math.exp(-gone * 8) : 1; yaw += (wantYaw - yaw) * ease; pitch += (wantPitch - pitch) * ease; dirty = true; }
    if (glow) for (let i = 0; i < glow.length; i++) if (glow[i]) { glow[i] = glow[i] < 0.01 ? 0 : glow[i] * Math.exp(-gone * 2.1); dirty = true; }
    if (dust.any > 0) drift(gone); if (planet.visible && !phone && motion()) { planet.rotation.y += gone * 0.004; ground.uDrift.value += gone * 0.00012; dirty = true; } if (voice() > 0.02) dirty = true; if (!dirty) return; dirty = false; draw();
  }
  function draw() { if (phone) plainSurfaces(scene); if (pile) syncPile(); place(); sky.rotation.y = yaw; sky.updateMatrixWorld(); ground.uAt.value.setFromMatrixPosition(air.matrixWorld); ground.uSun.value.set(0.62, 0.70, 0.36).normalize().applyQuaternion(sky.quaternion); rim.intensity = 0.8 + voice() * 5; glass?.draw(pace.sharpness > 0.5); finish.render(); }
  function resize() { const { clientWidth: x, clientHeight: y } = canvas; if (!x || !y) return; const ratio = pace.sharpness * pixelsFor(phone, 2); pixel.value = ratio; finish.size(x, y, ratio); glass?.size(x, y, ratio); camera.aspect = x / y; camera.updateProjectionMatrix(); dirty = true; }
  const watcher = new ResizeObserver(resize); watcher.observe(canvas);

  // --- What is under a point.
  function aim(px, py) { place(); from.copy(camera.position); ray.set(px / canvas.clientWidth * 2 - 1, 1 - py / canvas.clientHeight * 2, 0.5).unproject(camera).sub(from).normalize(); }
  const round = (at, r) => { spot.copy(from).sub(at); const b = spot.dot(ray), c = spot.dot(spot) - r * r, d = b * b - c; return d < 0 ? Infinity : -b - Math.sqrt(d) > 0 ? -b - Math.sqrt(d) : Infinity; }, back = new T.Quaternion(), o = new T.Vector3(), d = new T.Vector3();
  function boxed(body, size) { back.copy(body.quaternion).invert(); o.copy(from).sub(body.position).applyQuaternion(back); d.copy(ray).applyQuaternion(back); let near = 0, far = Infinity; for (const [i, axis] of ["x", "y", "z"].entries()) { const s = size[i] * 1.06, a = (-s - o[axis]) / d[axis], b = (s - o[axis]) / d[axis]; near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b)); } return near > 0 && near <= far ? near : Infinity; }
  /** { index, at, piece } nearest under a point; index -1 is the plate; null is the sky. */
  function pick(px, py, reach = 1) {
    aim(px, py); let best = Infinity, index = -1; const test = (t, i) => { if (t < best) { best = t; index = i; } };
    if (pile) pile.sim.bodies.forEach((b, i) => test(i < pile.n ? boxed(b, pile.sizes[i]) : round(b.position, 0.62), i)); else if (hang) hang.beads.forEach((b, i) => test(round(b.position, hang.r * reach), i));
    if (best === Infinity) { const t = ray.y < 0 ? -from.y / ray.y : Infinity; if (t === Infinity) return null; const at = [from.x + ray.x * t, 0, from.z + ray.z * t]; return Math.hypot(at[0], at[2]) < wideAs ? { index: -1, at } : null; } return { index, at: from.clone().addScaledVector(ray, best).toArray() };
  }
  /** Where the pointer is on the sheet that faces the camera through a point. */
  function across(px, py, through) { aim(px, py); camera.getWorldDirection(d); const t = o.set(...through).sub(from).dot(d) / ray.dot(d); return from.clone().addScaledVector(ray, t).toArray(); }
  return Object.freeze({
    ready: finish.ready, showPile, light, puff, showCradle, setCradle, showWave, setWave, showRace, setRace, setWorld, look, pick, across, get kind() { return kind; }, touch() { dirty = true; },
    ahead(px, py) { aim(px, py); return from.clone().addScaledVector(ray, 24).toArray(); }, hand() { place(); return camera.position.clone().addScaledVector(camera.getWorldDirection(d), 3).add(o.set(0, -1.1, 0)).toArray(); },
    swing(dx, dy) { wantYaw += dx; wantPitch = Math.max(0.02, Math.min(1.45, wantPitch + dy)); dirty = true; }, scale(by) { zoom = Math.max(0.6, Math.min(2.4, zoom * by)); dirty = true; }, setFree(next) { free = next; dirty = true; },
    screenOf(x, y, z) { place(); p.set(x, y, z).project(camera); return { x: (p.x + 1) / 2 * canvas.clientWidth, y: (1 - p.y) / 2 * canvas.clientHeight }; },
    start(options) { ({ tick, motion, voice } = options); if (live) return; live = true; dirty = true; resize(); last = performance.now(); frame = requestAnimationFrame(loop); }, stop() { live = false; cancelAnimationFrame(frame); },
    dispose() { live = false; cancelAnimationFrame(frame); watcher.disconnect(); clear(); for (const map of maps.values()) map.letGo(); extras?.clouds.letGo(); extras?.night.letGo(); glass?.dispose(); finish.dispose(); renderer.dispose(); },
  });
}
