/**
 * PHYSICS-1: draws the Physics playground with three.js (MIT). A plate floats
 * over the world whose gravity is on. It reports what a pointer touches and
 * drags; the view decides what that does.
 */
import { pixelsFor } from "./light.mjs";
import { createViewPace } from "./pace.mjs";
import { earthExtras, planetMap } from "./planet-maps.mjs";
import { PENDULUMS, createTrails, drawOrbits, drawSilk, feather, orbMaterial, shapeOf } from "./physics-drawn.mjs";
import { carve, finishing, hall, mirror, mirrored, starfield } from "./stage-kit.mjs";
const GOLD = "#e0b265", GROUND = 60;   // GROUND: how wide the world below is drawn
// `plate` is the radius of the floor; a piece past it falls off (physics-sim.mjs).
export const VIEWS = Object.freeze({ tower: { at: [0, 3.3, 0], far: 21, pitch: 0.24, yaw: 0.55, wide: 9, plate: 8.5 }, dominoes: { at: [0, 0.2, 0], far: 29, pitch: 0.66, yaw: 0.5, wide: 20, plate: 11.5 }, cradle: { at: [0, 3.2, 0], far: 19, pitch: 0.14, yaw: 0.35, wide: 11, plate: 8.5 }, wave: { at: [0, 3.5, 0], far: 21, pitch: 0.2, yaw: 0.62, wide: 14, plate: 9.5 }, race: { at: [0, 5.0, 0], far: 23, pitch: 0.1, yaw: 0, wide: 13.5, plate: 9 },
  temple: { at: [0, 2.5, 0], far: 19, pitch: 0.24, yaw: 0.52, wide: 11, plate: 9 }, chaos: { at: [0, 5.1, 0], far: 22, pitch: 0.07, yaw: 0.12, wide: 10, plate: 8 }, orbits: { at: [0, -1.4, 0], far: 27, pitch: 0.66, yaw: 0.3, wide: 25, plate: 0 }, silk: { at: [0, 2.0, 0], far: 18, pitch: 0.34, yaw: 0.45, wide: 11, plate: 8.5 } });
export const PIVOT = 5.35;   // how high the two-armed pendulums hang
export const RACE = Object.freeze({ tall: 8.6, gap: 3.2, r: 0.62, apart: 0.58 });
export const CRADLE = Object.freeze({ r: 0.62, top: 6.4 });
export const ROW = Object.freeze({ top: 6.6, gap: 0.86, r: 0.3 });

export async function createPhysicsScene(canvas, { phone }) {
  const T = await import("./vendor/three/three-pulse.min.js");
  const renderer = new T.WebGLRenderer({ canvas, antialias: phone, powerPreference: "high-performance" }); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, 0.1, 900); scene.background = new T.Color("#010308"); scene.environment = await hall(T, renderer); scene.environmentIntensity = 0.5;
  const key = new T.DirectionalLight("#fff0d6", 2.25), rim = new T.DirectionalLight("#62c8ff", 0.35); key.position.set(9, 18, 8); key.castShadow = true; key.shadow.mapSize.setScalar(phone ? 512 : 2048); Object.assign(key.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 50 }); key.shadow.radius = 4; key.shadow.normalBias = 0.04; rim.position.set(-12, 9, -9); scene.add(new T.AmbientLight("#8fb8d8", 0.18), key, rim);
  const finish = finishing(T, { renderer, scene, camera, phone, glow: [0.30, 0.55, 1.1], close: { reach: 0.75, strength: 0.72, tint: [0.010, 0.022, 0.050] } });

  // --- The sky and the world below. They turn with the camera, so a drag
  // turns the plate and the horizon always stands behind it.
  const sky = new T.Group(), pixel = { value: 1 }; scene.add(sky); sky.add(starfield(T, { phone, pixel, many: phone ? 900 : 4200 }));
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
  let extras = null; function setWorld(id) {
    dirty = true; const look = LOOK[id]; planet.visible = Boolean(look); air.visible = Boolean(look?.[1]); if (!look) return;
    if (id === "earth" && !phone) { extras ??= earthExtras(T, () => { dirty = true; }); ground.uClouds.value = extras.clouds; ground.uNight.value = extras.night; }
    ground.uMap.value = face(id); ground.uAir.value.set(look[0]); ground.uThick.value = look[1]; ground.uGain.value = look[2]; ground.uGrain.value = phone ? 0 : look[3]; ground.uEarth.value = id === "earth" && !phone ? 1 : 0; planet.rotation.set(look[5], look[4], 0.18);
  }

  // --- The plate: polished night stone that mirrors what stands on it, with
  // two thin rings of gold let into it and a gold rim.
  const across_ = { value: 9 }, inlaid = material => {
    const before = material.onBeforeCompile; material.onBeforeCompile = (x, r) => { before.call(material, x, r); x.uniforms.uAcross = across_; x.vertexShader = x.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vFlat;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFlat=position.xz;");
      x.fragmentShader = x.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vFlat; uniform float uAcross; float ring(float r,float at,float wide){ float soft=fwidth(r)*0.75+1e-5; return smoothstep(wide+soft,wide-soft,abs(r-at)); }").replace("diffuseColor.rgb=rockColour;", "float rFlat=length(vFlat), rGold=max(max(ring(rFlat,uAcross*0.945,0.030),ring(rFlat,uAcross*0.915,0.011)),0.55*ring(rFlat,uAcross*0.46,0.010)); rockColour=mix(min(rockColour,vec3(0.030,0.044,0.062))*0.85+vec3(0.003,0.010,0.020)*smoothstep(uAcross,0.0,rFlat),vec3(0.80,0.54,0.21),rGold); rockRough=mix(max(rockRough,0.34),0.25,rGold); rockMetal=rGold; diffuseColor.rgb=rockColour;"); };
    const key = material.customProgramCacheKey.bind(material); material.customProgramCacheKey = () => `${key()}inlaid`; return material;
  };
  const lathe = (r, w) => { const points = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI * 2; points.push(new T.Vector2(r + Math.cos(a) * w, Math.sin(a) * w)); } return new T.LatheGeometry(points, 200); }, metal = new T.MeshPhysicalMaterial({ color: GOLD, roughness: 0.2, metalness: 1, envMapIntensity: 1.5 });
  // PLAIN-FIRST-1: a phone's surfaces have no coat from the beginning. Taken off in the first picture, each was made twice, the second time with the screen standing still.
  const coat = much => phone ? 0 : much;
  const slab = new T.MeshPhysicalMaterial({ color: "#081420", roughness: 0.35, metalness: 0.2, envMapIntensity: 0.6 }), floorSkin = inlaid(carve(T, new T.MeshPhysicalMaterial({ specularIntensity: 0.12, envMapIntensity: 0.30 }), { phone, kind: 3, grain: 0.3 })), plate = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 8), [slab, floorSkin, slab]), edge = new T.Mesh(lathe(1, 0.05), metal), foot = new T.Mesh(lathe(1, 0.05), metal); plate.receiveShadow = true; scene.add(plate, edge, foot);
  const glass = phone ? null : mirror(T, { renderer, scene, camera, hide: [sky, plate, edge, foot] }); if (glass) mirrored(floorSkin, glass, { strength: 0.66, blur: 1.2 });
  let wideAs = -1; function setPlate(r) { if (r === wideAs) return; wideAs = r; plate.visible = edge.visible = foot.visible = r > 0; if (!r) return; across_.value = r; for (const [mesh, shape, y] of [[plate, new T.CylinderGeometry(r, r * 0.965, 0.5, 200), -0.25], [edge, lathe(r, 0.075), -0.035], [foot, lathe(r * 0.965, 0.05), -0.5]]) { mesh.geometry.dispose(); mesh.geometry = shape; mesh.position.y = y; } }

  // --- Loose pieces: one shape, drawn many times, each with its own light.
  const stage = new T.Group(), balls = new T.Group(); scene.add(stage, balls); const m = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), one = new T.Vector3(1, 1, 1), ray = new T.Vector3(), from = new T.Vector3(), spot = new T.Vector3();
  const glowing = (material, key) => { const before = material.onBeforeCompile, was = material.customProgramCacheKey?.bind(material); material.onBeforeCompile = (s, r) => { before?.call(material, s, r); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aGlow; varying float vGlow;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow=aGlow;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vGlow;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=mix(vec3(0.05,0.55,0.8),vec3(1.2,0.83,0.38),smoothstep(0.48,0.98,vGlow))*vGlow*0.55;").replace("#include <opaque_fragment>", "outgoingLight=min(outgoingLight,vec3(1.12+vGlow+rockMetal*0.8)); // a lamp on a polished step is a shine, not a flare\n#include <opaque_fragment>"); }; material.customProgramCacheKey = () => `${was?.() ?? ""}${key}`; return material; };
  // Something new on the plate is drawn when the graphics card has its programs.
  // Until then the last picture stays, and nothing moves.
  let waits = 0, waited = null; const fresh = () => { dirty = true; if (!live) return; const mine = ++waits; void finish.ready().then(took => { if (mine === waits) { waits = 0; waited = took ?? null; dirty = true; last = performance.now(); } }); };
  let pile = null, orbs = [], glow = null, hang = null, orbits = null, silk = null, trails = null, kind = "";
  function clear() { for (const made of [orbits, silk, trails]) made?.dispose(); for (const group of [stage, balls]) { for (const child of [...group.children]) { group.remove(child); if (child.geometry !== orbShape) child.geometry?.dispose?.(); child.dispose?.(); } } pile = null; orbs = []; glow = null; hang = null; orbits = silk = trails = null; }
  // Pieces of one size and shape are one drawing.
  const stone = glowing(carve(T, new T.MeshPhysicalMaterial({ clearcoat: coat(0.5), clearcoatRoughness: 0.16, envMapIntensity: 1.05 }), { phone }), "piece");
  function showPile(sim, pieces) {
    clear(); const kinds = new Map(); pieces.forEach((piece, i) => { const name = `${piece.shape ?? ""}${piece.size}`; kinds.set(name, [...kinds.get(name) ?? [], i]); }); glow = new Float32Array(pieces.length);
    const parts = [...kinds.values()].map(which => { const mesh = new T.InstancedMesh(shapeOf(T, pieces[which[0]], phone), stone, which.length), rock = new Float32Array(which.length * 4), shine = new Float32Array(which.length); which.forEach((i, k) => rock.set([i * 3.7 % 41, i * 7.3 % 37, i * 5.9 % 43, pieces[i].tint], k * 4)); mesh.geometry.setAttribute("aRock", new T.InstancedBufferAttribute(rock, 4)); mesh.geometry.setAttribute("aGlow", new T.InstancedBufferAttribute(shine, 1)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; stage.add(mesh); return { mesh, which, shine }; });
    pile = { sim, parts, n: pieces.length, sizes: pieces.map(x => x.size) }; fresh();
  }
  const light = (i, much) => { if (glow && i < glow.length) glow[i] = Math.max(glow[i], Math.min(1, much)); };
  // A thrown ball is a small sun of blue light that shines on the stone it passes.
  const orbShape = new T.SphereGeometry(0.62, 48, 32), orbSkin = orbMaterial(T), beam = phone ? null : new T.PointLight("#6fd0ff", 0, 11, 1.6); if (beam) scene.add(beam);
  function syncPile() {
    const { sim, parts, n } = pile; for (const { mesh, which, shine } of parts) { which.forEach((i, k) => { const b = sim.bodies[i]; m.compose(p.copy(b.position), q.copy(b.quaternion), one); mesh.setMatrixAt(k, m); shine[k] = glow[i]; }); mesh.instanceMatrix.needsUpdate = true; mesh.geometry.attributes.aGlow.needsUpdate = true; }
    const thrown = sim.bodies.length - n; while (orbs.length < thrown) { const orb = new T.Mesh(orbShape, orbSkin); orb.castShadow = true; balls.add(orb); orbs.push(orb); } while (orbs.length > thrown) balls.remove(orbs.pop()); orbs.forEach((orb, i) => { orb.position.copy(sim.bodies[n + i].position); orb.quaternion.copy(sim.bodies[n + i].quaternion); });
    if (beam) {
      const last = thrown ? sim.bodies.at(-1) : null;
      if (last) beam.position.copy(last.position);
      // A fast throw lights the nearby stone, then settles with the ball.
      const energy = last && motion() ? Math.min(1, last.velocity.length() / 20) : 0;
      beam.intensity = last && last.position.y > -6 ? 9 + 4 * energy : 0;
    }
  }

  // --- Gold dust where stone hits stone.
  const GRAINS = phone ? 0 : 420, dust = { at: new Float32Array(GRAINS * 3), way: new Float32Array(GRAINS * 3), left: new Float32Array(GRAINS), next: 0, any: 0 }, dustShape = new T.BufferGeometry(); dustShape.setAttribute("position", new T.BufferAttribute(dust.at, 3)); dustShape.setAttribute("left", new T.BufferAttribute(dust.left, 1));
  const grains = new T.Points(dustShape, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uPixel: pixel }, vertexShader: "attribute float left; varying float a; uniform float uPixel; void main(){ a=clamp(left*1.6,0.0,1.0); vec4 p=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*p; gl_PointSize=left>0.0?uPixel*70.0/-p.z:0.0; }", fragmentShader: "varying float a; void main(){ float d=length(gl_PointCoord-0.5)*2.0; if(d>1.0)discard; gl_FragColor=vec4(vec3(1.25,0.86,0.40)*a*exp(-d*d*5.0),1.0); }" })); grains.frustumCulled = false; grains.visible = false; scene.add(grains);
  function puff({ x, y, z }, much) { if (!GRAINS || !motion()) return; for (let k = 0; k < much; k++) { const i = dust.next = (dust.next + 1) % GRAINS, a = Math.random() * 6.283, v = 0.6 + Math.random() * 2.6; dust.at.set([x + Math.cos(a) * 0.4, y, z + Math.sin(a) * 0.4], i * 3); dust.way.set([Math.cos(a) * v, 0.6 + Math.random() * 2.4, Math.sin(a) * v], i * 3); dust.left[i] = 0.35 + Math.random() * 0.7; } dust.any = 1.1; grains.visible = true; dirty = true; }
  function drift(gone) { dust.any -= gone; grains.visible = dust.any > 0; for (let i = 0; i < GRAINS; i++) { if (dust.left[i] <= 0) continue; dust.left[i] -= gone; dust.way[i * 3 + 1] -= gone * 3.2; for (let k = 0; k < 3; k++) dust.at[i * 3 + k] += dust.way[i * 3 + k] * gone; if (dust.at[i * 3 + 1] < 0.03 && Math.hypot(dust.at[i * 3], dust.at[i * 3 + 2]) < wideAs) { dust.at[i * 3 + 1] = 0.03; dust.way[i * 3 + 1] *= -0.3; } } dustShape.attributes.position.needsUpdate = dustShape.attributes.left.needsUpdate = true; dirty = true; }

  // --- Hanging balls: the cradle and the pendulum wave.
  const rod = (a, b, r, material = metal) => { const way = new T.Vector3().subVectors(b, a), mesh = new T.Mesh(new T.CylinderGeometry(r, r, way.length(), 20), material); mesh.position.copy(a).addScaledVector(way, 0.5); mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), way.normalize()); mesh.castShadow = true; stage.add(mesh); return mesh; }, v = (x, y, z) => new T.Vector3(x, y, z);
  // What the things are made of. warm() below makes the same, so each is said once.
  const steelSkin = () => new T.MeshPhysicalMaterial({ color: "#e6edf2", roughness: 0.05, metalness: 1, envMapIntensity: 2 }), beadSkin = (c, shine) => new T.MeshPhysicalMaterial({ color: c, emissive: c, emissiveIntensity: shine, roughness: 0.25, clearcoat: coat(1) }), raceSkin = map => new T.MeshPhysicalMaterial({ map, roughness: 0.7, clearcoat: coat(0.3) }), stringSkin = () => new T.LineBasicMaterial({ color: "#9fc6d6", transparent: true, opacity: 0.55 });
  const dotSkin = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uPixel: pixel }, vertexShader: "uniform float uPixel; varying float a; void main(){ a=step(-1.0,position.y); vec4 p=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*p; gl_PointSize=a*uPixel*120.0/-p.z; }", fragmentShader: "varying float a; void main(){ float d=length(gl_PointCoord-0.5)*2.0; if(a<0.5||d>1.0)discard; gl_FragColor=vec4(vec3(1.0,0.78,0.40)*(exp(-d*d*9.0)*0.9+exp(-d*d*2.5)*0.12),1.0); }" });
  const TRAIL = { long: phone ? 160 : 620, wide: 2.1 };
  function strings(count) { const g = new T.BufferGeometry(), at = new T.BufferAttribute(new Float32Array(count * 6), 3); g.setAttribute("position", at); const lines = new T.LineSegments(g, stringSkin()); lines.frustumCulled = false; stage.add(lines); return at; }
  function showCradle(count) {
    clear(); const w = count * CRADLE.r + 1.1, z = 1.7; for (const s of [-1, 1]) { rod(v(-w, CRADLE.top, s * z), v(w, CRADLE.top, s * z), 0.09); for (const e of [-1, 1]) { rod(v(e * w, 0, s * z), v(e * w, CRADLE.top, s * z), 0.09); const cap = new T.Mesh(new T.SphereGeometry(0.15, 20, 14), metal); cap.position.set(e * w, CRADLE.top, s * z); stage.add(cap); } }
    const steel = steelSkin(), beads = Array.from({ length: count }, () => { const b = new T.Mesh(new T.SphereGeometry(CRADLE.r, 48, 32), steel); b.castShadow = true; stage.add(b); return b; }); hang = { beads, lines: strings(count * 2), r: CRADLE.r }; fresh();
  }
  function setCradle(angle, length) { angle.forEach((a, i) => { const x0 = (i - (angle.length - 1) / 2) * CRADLE.r * 2.004, x = x0 + Math.sin(a) * length, y = CRADLE.top - Math.cos(a) * length; hang.beads[i].position.set(x, y, 0); [-1.7, 1.7].forEach((z, s) => { hang.lines.setXYZ(i * 4 + s * 2, x0, CRADLE.top, z); hang.lines.setXYZ(i * 4 + s * 2 + 1, x, y, 0); }); }); hang.lines.needsUpdate = true; }
  function showWave(count) {
    clear(); const w = count * ROW.gap / 2 + 0.5; rod(v(-w, ROW.top, 0), v(w, ROW.top, 0), 0.1); for (const e of [-1, 1]) { rod(v(e * w, ROW.top, 0), v(e * w, 0, 1.8), 0.08); rod(v(e * w, ROW.top, 0), v(e * w, 0, -1.8), 0.08); }
    const low = new T.Color("#62e5ff"), mid = new T.Color("#dce8f0"), high = new T.Color("#e9b14f"), beads = Array.from({ length: count }, (_, i) => { const k = i / (count - 1), c = (k < 0.5 ? low.clone().lerp(mid, k * 2) : mid.clone().lerp(high, k * 2 - 1)), b = new T.Mesh(new T.SphereGeometry(ROW.r, 32, 22), beadSkin(c, 0.35)); b.castShadow = true; stage.add(b); return b; }); hang = { beads, lines: strings(count), r: ROW.r }; fresh();
  }
  function setWave(angles, lengths) { angles.forEach((a, i) => { const x = (i - (angles.length - 1) / 2) * ROW.gap, y = ROW.top - Math.cos(a) * lengths[i], z = Math.sin(a) * lengths[i]; hang.beads[i].position.set(x, y, z); hang.lines.setXYZ(i * 2, x, ROW.top, 0); hang.lines.setXYZ(i * 2 + 1, x, y, z); }); hang.lines.needsUpdate = true; }
  /** Four lanes, each with a ball that wears its own world, and a feather. A dot
   *  is left behind every fifth of a second, so one sees them gather speed. */
  const DOTS = 60, tickShape = new T.PlaneGeometry(1, 1), laneSkin = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: "varying float up; void main(){ vec4 p=modelMatrix*vec4(position,1.0); up=p.y; gl_Position=projectionMatrix*viewMatrix*p; }", fragmentShader: "varying float up; void main(){ gl_FragColor=vec4(vec3(0.13,0.40,0.52)*(0.45+0.06*up),1.0); }" });
  function showRace(ids) {
    clear(); const bar = (x, y, wide, tall, z = -0.9) => { const mesh = new T.Mesh(tickShape.clone(), laneSkin); mesh.position.set(x, y, z); mesh.scale.set(wide, tall, 1); stage.add(mesh); }, feathers = [], at = new Float32Array(ids.length * DOTS * 2 * 3), g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(at, 3));
    const beads = ids.map((id, i) => { const x = (i - (ids.length - 1) / 2) * RACE.gap, b = new T.Mesh(new T.SphereGeometry(RACE.r, 48, 32), raceSkin(face(id))); b.castShadow = true; b.position.x = x - RACE.apart; b.rotation.z = 0.2; stage.add(b); const f = feather(T); f.position.x = x + RACE.apart * 1.25; f.scale.setScalar(0.85); f.castShadow = false; stage.add(f); feathers.push(f);
      bar(x + 0.12, RACE.tall / 2, 0.028, RACE.tall); for (let y = 0; y <= 10; y++) bar(x + 0.12, y / 10 * RACE.tall + 0.015, y % 5 ? 0.22 : 0.62, y % 5 ? 0.018 : 0.034);
      const ring = new T.Mesh(lathe(1.18, 0.03), metal); ring.position.set(x + 0.06, 0.02, 0); stage.add(ring); return b; });
    const dots = new T.Points(g, dotSkin()); dots.frustumCulled = false; stage.add(dots); hang = { beads, feathers, dots, at, r: RACE.r }; fresh();
  }
  /** Heights run from 1 at the top to 0 on the floor. `trail` gives them at each fifth of a second. */
  function setRace(heights, floats, seconds, trail) {
    const y = h => RACE.r + h * (RACE.tall - RACE.r); heights.forEach((h, i) => { const b = hang.beads[i], f = hang.feathers[i], { h: way, sway } = floats[i]; b.position.y = y(h); b.rotation.y = seconds * 0.4; f.position.y = y(way) - RACE.r + 0.12 + way * RACE.r + (way > 0 ? 0.5 : 0); f.rotation.set(way > 0 ? sway * Math.sin(seconds * 2.3 + i) * 0.7 : -1.45, 0.4 + sway * Math.sin(seconds * 1.1 + i) * 0.9, sway * Math.sin(seconds * 2.9 + i * 2) * 0.6 + 0.12); f.position.x = (i - (heights.length - 1) / 2) * RACE.gap + RACE.apart * 1.25 + sway * Math.sin(seconds * 2.3 + i) * 0.16;
      for (let k = 0; k < DOTS; k++) for (const [n, side] of [[0, -RACE.apart], [1, RACE.apart * 1.25]]) { const at = trail(i, n, k); hang.at.set([(i - (heights.length - 1) / 2) * RACE.gap + side, at === null ? -99 : y(at) + (n ? 0.3 : 0), -0.75], (i * DOTS * 2 + k * 2 + n) * 3); } }); hang.dots.geometry.attributes.position.needsUpdate = true;
  }

  // --- Two-armed pendulums, all on one axle, each drawing its own line of light.
  function showChaos(sim) {
    clear(); const n = sim.count, post = rod(v(0, 0, -1.1), v(0, PIVOT + 0.02, -1.1), 0.13); post.castShadow = !phone; rod(v(0, PIVOT, -1.25), v(0, PIVOT, 0.16 + n * 0.05), 0.07); const foot = new T.Mesh(lathe(0.55, 0.09), metal); foot.position.set(0, 0.05, -1.1); stage.add(foot);
    const arms = new T.InstancedMesh(new T.CylinderGeometry(0.045, 0.045, 1, 14), metal, n * 2), joints = new T.InstancedMesh(new T.SphereGeometry(0.13, 24, 16), metal, n), ends = PENDULUMS.slice(0, n).map(c => { const b = new T.Mesh(new T.SphereGeometry(0.24, 32, 22), beadSkin(c, 0.75)); b.castShadow = !phone; stage.add(b); return b; }); for (const mesh of [arms, joints]) { mesh.castShadow = !phone; mesh.frustumCulled = false; stage.add(mesh); }
    trails = createTrails(T, { colours: PENDULUMS.slice(0, n), ...TRAIL }); stage.add(trails.mesh); trails.size(...frameSize); hang = { arms, joints, beads: ends, r: 0.34 }; fresh();
  }
  const upward = new T.Vector3(0, 1, 0), way = new T.Vector3(), scaled = new T.Vector3();
  function setChaos(sim, mark) { for (let i = 0; i < sim.count; i++) { const [x, y, u, w] = sim.place(i), z = 0.05 * i; [[0, 0, x, y], [x, y, u, w]].forEach(([a, b, c, d], k) => { way.set(c - a, d - b, 0); const far = way.length(); q.setFromUnitVectors(upward, way.multiplyScalar(1 / far)); hang.arms.setMatrixAt(i * 2 + k, m.compose(p.set((a + c) / 2, PIVOT + (b + d) / 2, z), q, scaled.set(1, far, 1))); }); hang.joints.setMatrixAt(i, m.compose(p.set(x, PIVOT + y, z), q.identity(), one)); hang.beads[i].position.set(u, PIVOT + w, z); if (mark) trails.add(i, u, PIVOT + w, z); } hang.arms.instanceMatrix.needsUpdate = hang.joints.instanceMatrix.needsUpdate = true; }

  function showOrbits(sim) { clear(); orbits = drawOrbits(T, sim, { phone, pixel, face }); stage.add(orbits.group); orbits.trails.size(...frameSize); orbits.aimed.size(...frameSize); orbits.sync(); fresh(); }
  function showSilk(sim) { clear(); silk = drawSilk(T, sim, { phone }); stage.add(silk.group); fresh(); }

  // --- The other things. The graphics card builds their programs while the
  // first one stands, or the first choice of each waits seconds for it (the
  // silk: 3 to 4 on a fast PC). Their materials are kept, because a program
  // that nothing uses is thrown away again.
  let kept = null;
  async function warm(sims) {
    if (phone || kept) return; const mine = kept = [], blank = new T.DataTexture(new Uint8Array(4), 1, 1), round = new T.SphereGeometry(1, 8, 6), ball = skin => { const mesh = new T.Mesh(round, skin); mesh.castShadow = true; return mesh; }, bare = () => new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(new Float32Array(6), 3)), inside = thing => { for (let above = thing.parent; above; above = above.parent) if (above === stage || above === balls) return true; return false; };
    // One program in a moment the page has to spare, then a breath, so the picture never stops for it. The card works on several at once.
    const breath = () => new Promise(done => setTimeout(() => globalThis.requestIdleCallback ? requestIdleCallback(() => done(), { timeout: 250 }) : done(), 70));
    const makers = [
      () => drawSilk(T, sims.silk, { phone }).group.children,
      // The star brings a lamp of its own, and with one lamp more everything that stays in the picture needs another program.
      () => { const made = drawOrbits(T, sims.orbits, { phone, pixel, face: () => blank }), stays = []; made.sync(); scene.traverse(thing => { if (!thing.geometry || !thing.material || inside(thing)) return; stays.push(thing.isInstancedMesh ? new T.InstancedMesh(thing.geometry, thing.material, 1) : new thing.constructor(thing.geometry, thing.material)); }); return [...made.group.children, ...stays]; },
      () => { const arms = new T.InstancedMesh(round, metal, 1); arms.castShadow = true; return [arms, ball(beadSkin("#ffffff", 0.75)), createTrails(T, { colours: PENDULUMS.slice(0, sims.chaos.count), ...TRAIL }).mesh]; },
      () => [ball(raceSkin(blank)), feather(T), new T.Mesh(tickShape, laneSkin), new T.Points(bare(), dotSkin())],
      () => [ball(steelSkin()), new T.LineSegments(bare(), stringSkin()), ball(orbSkin)],
    ];
    mine.push(blank);
    for (const make of makers) {
      const things = [...make()], lamps = things.filter(thing => thing.isLight), seen = new Set();
      for (const thing of things) {
        // The same material on the same kind of shape is the same program.
        const name = `${[thing.material ?? []].flat().map(skin => skin.uuid)}${thing.type}${Object.keys(thing.geometry?.attributes ?? {})}${thing.castShadow}`; if (thing.isLight || seen.has(name)) continue; seen.add(name); for (const skin of [thing.material ?? []].flat()) mine.push(skin); if (kept !== mine) return;
        const one = new T.Group(); one.add(thing, ...lamps); void finish.warm([one]); await breath();
      }
    }
  }

  // --- Camera and frame.
  let live = false, dirty = true, last = 0, view = VIEWS.tower, yaw = 0, pitch = 0.3, wantYaw = 0, wantPitch = 0.3, zoom = 1, free = { top: 0, bottom: 0, left: 0, right: 0 }, frameSize = [1, 1, 1], tick = () => false, motion = () => true, voice = () => 0;
  function look(id, instant = false) { kind = id; view = VIEWS[id]; setPlate(view.plate); wantYaw = view.yaw; wantPitch = view.pitch; zoom = 1; if (instant || !motion()) { yaw = wantYaw; pitch = wantPitch; } dirty = true; }
  function place() {
    const wide = canvas.clientWidth, tall = canvas.clientHeight, half = Math.tan(camera.fov * Math.PI / 360), h = Math.max(0.35, (tall - free.top - free.bottom) / tall), w = Math.max(0.5, 1 - (free.left + free.right) / wide), far = Math.max(view.far * 0.72 / h, view.wide / 2 / half / camera.aspect / w + 3) / zoom; const [x, y, z] = view.at;
    camera.position.set(x + Math.sin(yaw) * Math.cos(pitch) * far, Math.max(0.5, y + Math.sin(pitch) * far), z + Math.cos(yaw) * Math.cos(pitch) * far); camera.lookAt(x, y, z); camera.setViewOffset(wide, tall, (free.right - free.left) / 2, (free.bottom - free.top) / 2, wide, tall); camera.updateMatrixWorld();
  }
  const pace = createViewPace(() => resize());
  function loop(now) {
    if (!live) return; pace.next(loop); if (!pace.due(now)) return; const gone = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; if (waits) return; if (tick(gone)) dirty = true;
    if (Math.abs(wantYaw - yaw) + Math.abs(wantPitch - pitch) > 0.0004) { const ease = motion() ? 1 - Math.exp(-gone * 8) : 1; yaw += (wantYaw - yaw) * ease; pitch += (wantPitch - pitch) * ease; dirty = true; }
    if (glow) for (let i = 0; i < glow.length; i++) if (glow[i]) { glow[i] = glow[i] < 0.01 ? 0 : glow[i] * Math.exp(-gone * 2.1); dirty = true; }
    if (dust.any > 0) drift(gone); if (planet.visible && !phone && motion()) { planet.rotation.y += gone * 0.004; ground.uDrift.value += gone * 0.00012; dirty = true; } if (voice() > 0.02) dirty = true; if (!dirty) return; dirty = false; draw();
  }
  function draw() { if (pile) syncPile(); place(); sky.rotation.y = yaw; sky.updateMatrixWorld(); ground.uAt.value.setFromMatrixPosition(air.matrixWorld); ground.uSun.value.set(0.62, 0.70, 0.36).normalize().applyQuaternion(sky.quaternion); rim.intensity = 0.35 + voice() * 4; glass?.draw(pace.sharpness > 0.5 && wideAs > 0); if (finish.shade) finish.shade.enabled = pace.sharpness > 0.5 && !orbits; finish.render(); }
  function resize() { const { clientWidth: x, clientHeight: y } = canvas; if (!x || !y) return; const ratio = pace.sharpness * pixelsFor(phone, 2); pixel.value = ratio; frameSize = [x, y, ratio]; trails?.size(x, y, ratio); orbits?.trails.size(x, y, ratio); orbits?.aimed.size(x, y, ratio); finish.size(x, y, ratio); glass?.size(x, y, ratio); camera.aspect = x / y; camera.updateProjectionMatrix(); dirty = true; }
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
    ready: finish.ready, warm, /** Something was chosen and the graphics card is not ready for it yet. */ get waiting() { return waits > 0; }, /** What the last thing chosen waited for: milliseconds for its programs and for their first use. */ get waited() { return waited; }, showPile, light, puff, showCradle, setCradle, showWave, setWave, showRace, setRace, showChaos, setChaos, showOrbits, showSilk, setWorld, look, pick, across,
    syncOrbits(gone) { orbits?.sync(gone); }, aimOrbit(points) { orbits?.aim(points); dirty = true; }, syncSilk() { silk?.sync(); }, fade() { trails?.clear(); dirty = true; },
    /** The line of sight through a point of the picture. */
    sight(px, py) { aim(px, py); return { from: from.toArray(), way: ray.toArray() }; }, /** Where it meets a level sheet. */ level(px, py, y = 0) { aim(px, py); const t = (y - from.y) / ray.y; return ray.y < 0 && t > 0 ? [from.x + ray.x * t, from.z + ray.z * t] : null; }, get kind() { return kind; }, touch() { dirty = true; }, /** One picture now, for the small ones in the list. */ still() { resize(); draw(); return canvas; },
    ahead(px, py) { aim(px, py); return from.clone().addScaledVector(ray, 24).toArray(); }, hand() { place(); return camera.position.clone().addScaledVector(camera.getWorldDirection(d), 3).add(o.set(0, -1.1, 0)).toArray(); },
    swing(dx, dy) { wantYaw += dx; wantPitch = Math.max(0.02, Math.min(1.45, wantPitch + dy)); dirty = true; }, scale(by) { zoom = Math.max(0.6, Math.min(2.4, zoom * by)); dirty = true; }, setFree(next) { free = next; dirty = true; },
    screenOf(x, y, z) { place(); p.set(x, y, z).project(camera); return { x: (p.x + 1) / 2 * canvas.clientWidth, y: (1 - p.y) / 2 * canvas.clientHeight }; },
    start(options) { ({ tick, motion, voice } = options); if (live) return; live = true; dirty = true; resize(); last = performance.now(); pace.next(loop); }, stop() { live = false; waits = 0; pace.stop(); },
    dispose() { live = false; pace.stop(); watcher.disconnect(); clear(); for (const skin of new Set(kept ?? [])) skin.dispose(); kept = null; for (const map of maps.values()) map.letGo(); extras?.clouds.letGo(); extras?.night.letGo(); glass?.dispose(); finish.dispose(); renderer.dispose(); },
  });
}
