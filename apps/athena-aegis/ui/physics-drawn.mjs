/**
 * PHYSICS-2: the things on the plate of the Physics playground, as shapes and
 * light: stone pieces, trails, a star with its worlds, and silk. The scene
 * (physics-scene.mjs) places them. Drawing only. three.js (MIT).
 */
import { ORBITS, SILK } from "./physics-toys.mjs";
import { carve } from "./stage-kit.mjs";

const OUT = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";
/** One shape out of several, without sharing corners. */
function joined(T, parts) {
  const flat = parts.map(g => g.index ? g.toNonIndexed() : g), many = flat.reduce((n, g) => n + g.attributes.position.count, 0), all = new T.BufferGeometry();
  for (const name of ["position", "normal"]) { const list = new Float32Array(many * 3); let at = 0; for (const g of flat) { list.set(g.attributes[name].array, at); at += g.attributes[name].array.length; } all.setAttribute(name, new T.BufferAttribute(list, 3)); }
  for (const g of [...parts, ...flat]) g.dispose(); return all;
}
function prism(T, corners, z, r, phone) { const g = new T.ExtrudeGeometry(new T.Shape(corners.map(([a, b]) => new T.Vector2(a, b))), { depth: z * 2 - r * 2, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: phone ? 1 : 3 }); g.translate(0, 0, -z + r); return g; }
export function brick(T, [x, y, z], { phone, round = 0.18 }) { const r = Math.min(x, y, z) * round, w = x - r, h = y - r; return prism(T, [[-w, -h], [w, -h], [w, h], [-w, h]], z, r, phone); }
/** A Doric column: twenty hollows, a slight swelling, a round cushion and a square slab. */
function column(T, [x, y], phone) {
  const plinth = y * 0.055, rows = [[-1, 0.97, 0], [-0.965, 0.97, 0], [-0.955, 0.86, 0], [-0.94, 0.84, 1]]; for (let i = 0; i <= 10; i++) { const t = i / 10; rows.push([-0.92 + t * 1.70, 0.84 - 0.16 * t + 0.03 * Math.sin(t * Math.PI), 1]); } rows.push([0.80, 0.68, 0], [0.83, 0.72, 0], [0.88, 0.90, 0], [0.925, 0.985, 0]);
  const around = phone ? 40 : 100, at = [], index = [], low = -y + plinth, high = y; for (const [h, r, flute] of rows) for (let k = 0; k <= around; k++) { const a = k / around * Math.PI * 2, far = x * (r - flute * 0.055 * Math.abs(Math.sin(a * 10))); at.push(Math.cos(a) * far, low + (h + 1) / 2 * (high - low) * 0.99, Math.sin(a) * far); }
  for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < around; k++) { const a = i * (around + 1) + k, b = a + around + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  const shaft = new T.BufferGeometry(); shaft.setAttribute("position", new T.BufferAttribute(new Float32Array(at), 3)); shaft.setIndex(index); shaft.computeVertexNormals(); const slab = brick(T, [x, y * 0.05, x], { phone, round: 0.25 }), base = slab.clone(); slab.translate(0, y * 0.95, 0); base.translate(0, -y * 0.95, 0); return joined(T, [shaft, slab, base]);
}
/** The shape of one piece from physics-sim.mjs. */
export function shapeOf(T, { size, shape }, phone) {
  if (shape === "ball") return new T.SphereGeometry(size[0], 40, 28); if (shape === "column") return column(T, size, phone); if (shape !== "gable") return brick(T, size, { phone });
  const [x, y, z] = size, r = 0.05; return prism(T, [[-x + r, -y + r], [x - r, -y + r], [x - r, -y + r + 0.14], [0, y - r], [-x + r, -y + r + 0.14]], z, r, phone);
}

/** A thrown ball: deep blue light with white and gold waves turning in it. */
export const orbMaterial = T => new T.ShaderMaterial({ vertexShader: "varying vec3 n,e,q; void main(){ vec4 p=modelViewMatrix*vec4(position,1.0); n=normalize(normalMatrix*normal); e=normalize(-p.xyz); q=position; gl_Position=projectionMatrix*p; }",
  fragmentShader: `varying vec3 n,e,q; void main(){ float f=max(dot(normalize(n),normalize(e)),0.0); vec3 p=q*2.6; p+=0.8*sin(p.yzx*1.7+vec3(0.0,1.3,2.1)); p+=0.5*sin(p.zxy*2.3+vec3(4.0,0.7,1.9)); float w=0.5+0.5*sin(p.x*2.2+p.y*1.3), g=0.5+0.5*sin(p.z*2.6-p.x*1.4+2.0);
    vec3 c=mix(vec3(0.010,0.05,0.20),vec3(0.05,0.30,0.72),w*w); c+=vec3(0.65,0.95,1.15)*pow(w,14.0)*0.9; c+=vec3(1.5,0.95,0.36)*pow(g,18.0)*0.9; c*=0.55+0.75*f; c+=vec3(0.18,0.62,1.05)*pow(1.0-f,2.4)*1.1; gl_FragColor=vec4(c,1.0); ${OUT} }` });

/**
 * Lines of light that fade behind what drew them. All of them are one drawing:
 * their points lie in one small picture, a row for each line. `lift` is shader
 * code that may move a point p, with the uniforms it needs.
 */
export function createTrails(T, { colours, long, wide, uniforms = {}, lift = "", head = "" }) {
  const many = colours.length, at = new Float32Array(long * many * 4), map = new T.DataTexture(at, long, many, undefined, T.FloatType), heads = new Array(many).fill(0), filled = new Array(many).fill(0); map.needsUpdate = true;
  const seat = new Float32Array((long - 1) * 4 * 3), index = []; for (let k = 0; k < long - 1; k++) { for (const [n, step, side] of [[0, 0, -1], [1, 0, 1], [2, 1, -1], [3, 1, 1]]) seat.set([k + step, side, 0], (k * 4 + n) * 3); const b = k * 4; index.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(seat, 3)); g.setIndex(index); const own = { uTrail: { value: map }, uHead: { value: heads }, uFill: { value: filled }, uTint: { value: colours.map(c => new T.Color(c)) }, uView: { value: new T.Vector2(1, 1) }, uWide: { value: wide }, uGain: { value: 1 }, ...uniforms };
  const mesh = new T.InstancedMesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: T.AdditiveBlending, uniforms: own,
    vertexShader: `uniform sampler2D uTrail; uniform float uHead[${many}]; uniform float uFill[${many}]; uniform vec3 uTint[${many}]; uniform vec2 uView; uniform float uWide; varying vec4 vC; varying float vSide; ${head}
      vec3 spot(int k){ int n=int(uHead[gl_InstanceID]+0.5); vec3 p=texelFetch(uTrail,ivec2((n-k+${long * 2})%${long},gl_InstanceID),0).xyz; ${lift} return p; }
      void main(){ int k=int(position.x+0.5), last=int(uFill[gl_InstanceID]+0.5)-1; vSide=position.y; vC=vec4(0.0); if(last<1||k>last){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; }
        int a=max(k-1,0), b=min(k+1,last); vec4 p=projectionMatrix*viewMatrix*vec4(spot(k),1.0), q=projectionMatrix*viewMatrix*vec4(spot(a),1.0), r=projectionMatrix*viewMatrix*vec4(spot(b),1.0); vec2 way=(r.xy/r.w-q.xy/q.w)*uView; float far=length(way); way=far>1e-4?way/far:vec2(1.0,0.0);
        float t=float(k)/${(long - 1).toFixed(1)}, fade=pow(1.0-t,1.7); p.xy+=vec2(-way.y,way.x)*position.y*uWide*(0.45+0.55*fade)/uView*p.w; vC=vec4(uTint[gl_InstanceID],fade); gl_Position=p; }`,
    fragmentShader: `varying vec4 vC; varying float vSide; uniform float uGain; void main(){ float d=abs(vSide); gl_FragColor=vec4(vC.rgb*vC.a*uGain*(exp(-d*d*5.0)+0.6*exp(-d*d*60.0)),1.0); ${OUT} }` }), many);
  mesh.frustumCulled = false; mesh.renderOrder = 4;
  return Object.freeze({ mesh, uniforms: own, tint(row, c) { own.uTint.value[row].set(c); }, size(x, y, ratio) { own.uView.value.set(x * ratio, y * ratio); own.uWide.value = wide * ratio * 2; }, clear(row) { for (let i = row ?? 0; i < (row === undefined ? many : row + 1); i++) filled[i] = 0; },
    add(row, x, y, z) { heads[row] = filled[row] ? (heads[row] + 1) % long : 0; filled[row] = Math.min(long, filled[row] + 1); at.set([x, y, z, 1], (row * long + heads[row]) * 4); map.needsUpdate = true; }, dispose() { g.dispose(); mesh.material.dispose(); mesh.dispose(); map.dispose(); } });
}

/** The colours of the pendulums, from cool to warm. */
export const PENDULUMS = Object.freeze(["#2fc4ff", "#7fe0ff", "#f4f7ff", "#ffd98a", "#ff9d3c"]);

// --- The star and its worlds. Space is drawn as a sheet that every heavy thing
// dents, and all of it lies on that sheet.
const SEATS = ORBITS.most + 1, DENT = { star: [4.6, 1.75], world: [0.95, 0.75] };
const dentOf = b => [DENT.world[0] * Math.cbrt(b.mass), DENT.world[1] + b.r * 0.5];
const HOLLOW = `uniform vec4 uHeavy[${SEATS}]; float hollow(vec2 p){ float y=0.0; for(int i=0;i<${SEATS};i++){ vec4 b=uHeavy[i]; if(b.z<=0.0) continue; vec2 d=p-b.xy; y-=b.z/sqrt(1.0+dot(d,d)/(b.w*b.w)); } return y; }`;
const SKINS = Object.freeze([["mercury", "moon", "io", "europa", "mars"], ["venus", "earth", "ganymede", "callisto"], ["neptune", "uranus", "jupiter", "saturn"]]);
export function drawOrbits(T, sim, { phone, pixel, face }) {
  const group = new T.Group(), heavy = Array.from({ length: SEATS }, () => new T.Vector4()), shared = { uHeavy: { value: heavy }, uTime: { value: 0 }, uPixel: pixel }; heavy[0].set(0, 0, ...DENT.star);
  const cut = phone ? 90 : 260, sheet = new T.Mesh(new T.PlaneGeometry(76, 76, cut, cut), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: shared, vertexShader: `varying vec2 vP; varying float vY; ${HOLLOW} void main(){ vP=vec2(position.x,-position.y); vY=hollow(vP); gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy,vY,1.0); }`,
    fragmentShader: `varying vec2 vP; varying float vY; float lines(vec2 p,float wide){ vec2 w=fwidth(p)*wide, g=abs(fract(p-0.5)-0.5); vec2 l=smoothstep(w*1.6,w*0.4,g)*clamp(0.16/max(fwidth(p),vec2(1e-4)),0.0,1.0); return max(l.x,l.y); }
      void main(){ float far=length(vP), out_=smoothstep(34.0,9.0,far), deep=clamp(-vY/3.4,0.0,1.0); vec3 c=mix(vec3(0.016,0.085,0.16),vec3(0.05,0.34,0.62),smoothstep(0.08,0.55,deep)); c=mix(c,vec3(1.15,0.66,0.22),smoothstep(0.45,1.15,deep));
        float l=lines(vP,0.62)*(0.34+1.0*deep)+lines(vP/5.0,0.8)*0.26; gl_FragColor=vec4(c*(l+0.035+0.10*deep)*out_,1.0); ${OUT} }` })); sheet.rotation.x = -Math.PI / 2; sheet.frustumCulled = false; sheet.renderOrder = 1;
  const grains = new T.BufferGeometry(), at = new T.BufferAttribute(sim.grain, 4), tone = new Float32Array(sim.dust); for (let i = 0; i < sim.dust; i++) tone[i] = (i * 0.754877) % 1; grains.setAttribute("position", new T.BufferAttribute(new Float32Array(sim.dust * 3), 3)); grains.setAttribute("aAt", at); grains.setAttribute("aTone", new T.BufferAttribute(tone, 1));
  const dust = new T.Points(grains, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: shared, vertexShader: `attribute vec4 aAt; attribute float aTone; uniform float uPixel; varying vec3 vC; ${HOLLOW} void main(){ float far=length(aAt.xy); vec4 p=viewMatrix*vec4(aAt.x,hollow(aAt.xy)+0.10+aTone*0.16,aAt.y,1.0); gl_Position=projectionMatrix*p; float s=0.5+aTone*aTone*1.6; gl_PointSize=max(1.0,uPixel*s*62.0/-p.z); vC=mix(vec3(0.95,0.66,0.34),vec3(0.50,0.78,1.0),fract(aTone*7.3))*(0.35+0.65*aTone)*smoothstep(30.0,14.0,far); }`,
    fragmentShader: `varying vec3 vC; void main(){ float d=length(gl_PointCoord-0.5)*2.0; if(d>1.0)discard; gl_FragColor=vec4(vC*exp(-d*d*3.2),1.0); ${OUT} }` })); dust.frustumCulled = false; dust.renderOrder = 3;
  // The star: grains of hot gas on a ball, and a halo turned to the eye.
  const sun = new T.Mesh(new T.SphereGeometry(ORBITS.sun, 64, 44), new T.ShaderMaterial({ uniforms: shared, vertexShader: "varying vec3 n,e,q; void main(){ vec4 p=modelViewMatrix*vec4(position,1.0); n=normalize(normalMatrix*normal); e=normalize(-p.xyz); q=position; gl_Position=projectionMatrix*p; }", fragmentShader: `varying vec3 n,e,q; uniform float uTime;
      float h(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); } float o(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){ float f=max(dot(normalize(n),normalize(e)),0.0); vec3 p=q*3.4+vec3(0.0,uTime*0.10,uTime*0.06); float a=o(p)*0.5+o(p*2.3+o(p)*2.0)*0.32+o(p*5.7)*0.2; vec3 c=mix(vec3(1.0,0.34,0.06),vec3(1.75,1.28,0.66),smoothstep(0.28,0.72,a)); c*=mix(0.72,1.25,f); gl_FragColor=vec4(c*1.35,1.0); ${OUT} }` }));
  const halo = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: "varying vec2 q; void main(){ q=uv*2.0-1.0; vec4 p=modelViewMatrix*vec4(0.0,0.0,0.0,1.0); p.xy+=position.xy*9.0; p.z+=0.9; gl_Position=projectionMatrix*p; }", fragmentShader: `varying vec2 q; void main(){ float d=length(q); gl_FragColor=vec4(vec3(1.0,0.56,0.20)*(0.30*exp(-d*7.5)+0.05*exp(-d*2.5))*smoothstep(1.0,0.6,d),1.0); ${OUT} }` })); halo.renderOrder = 5; halo.frustumCulled = false;
  const lamp = new T.PointLight("#ffdca8", 17, 0, 1.1); lamp.position.y = 1.2; sun.position.y = halo.position.y = -DENT.star[0] + ORBITS.sun + 0.75;
  const trails = createTrails(T, { colours: Array.from({ length: ORBITS.most }, () => "#5bbcff"), long: phone ? 120 : 420, wide: 1.5, uniforms: { uHeavy: shared.uHeavy }, head: HOLLOW, lift: "p.y=hollow(p.xz)+0.12;" });
  const aimed = createTrails(T, { colours: ["#ffe2a8"], long: 90, wide: 1.6, uniforms: { uHeavy: shared.uHeavy }, head: HOLLOW, lift: "p.y=hollow(p.xz)+0.14;" });
  group.add(sheet, dust, sun, halo, lamp, trails.mesh, aimed.mesh);
  const ball = new T.SphereGeometry(1, 40, 28), seen = new Map(), rows = []; let owed = 0;
  const height = (x, z, but) => { let y = -DENT.star[0] / Math.sqrt(1 + (x * x + z * z) / DENT.star[1] ** 2); for (const b of sim.bodies) if (b !== but) { const [deep, wide] = dentOf(b); y -= deep / Math.sqrt(1 + ((x - b.x) ** 2 + (z - b.z) ** 2) / wide ** 2); } return y; };
  function skin(b) { const kinds = SKINS[b.mass < 0.6 ? 0 : b.mass < 1.2 ? 1 : 2], id = kinds[b.id % kinds.length], mesh = new T.Mesh(ball, new T.MeshPhysicalMaterial({ map: face(id), roughness: 0.75, envMapIntensity: 0.35 })); mesh.rotation.z = 0.3; group.add(mesh); let row = 0; while (rows.includes(row)) row++; rows.push(row); trails.clear(row); trails.tint(row, { mercury: "#c9b8a4", moon: "#cfd8e0", io: "#ffe07a", europa: "#e6d6bc", mars: "#ff9560", venus: "#ffd9a0", earth: "#5fb8ff", ganymede: "#d0c0a8", callisto: "#b8a890", neptune: "#5a8cff", uranus: "#9fe8f0", jupiter: "#ffc48a", saturn: "#f2d79a" }[id]); return { mesh, row, id }; }
  return {
    group, height, trails, aimed, /** Everything in its place. `gone` is how much time went by. */
    sync(gone = 0) {
      shared.uTime.value += gone; at.needsUpdate = true; for (const [b, own] of seen) if (!sim.bodies.includes(b)) { group.remove(own.mesh); own.mesh.material.dispose(); trails.clear(own.row); rows.splice(rows.indexOf(own.row), 1); seen.delete(b); }
      for (let i = 1; i < SEATS; i++) { const b = sim.bodies[i - 1]; if (b) heavy[i].set(b.x, b.z, ...dentOf(b)); else heavy[i].set(0, 0, 0, 1); }
      owed = Math.min(owed + gone, 0.05); const mark = owed >= 1 / 60; if (mark) owed -= 1 / 60;
      for (const b of sim.bodies) { let own = seen.get(b); if (!own) seen.set(b, own = skin(b)); const deep = height(b.x, b.z, null); own.mesh.position.set(b.x, deep + b.r * 0.92 + 0.05, b.z); own.mesh.scale.setScalar(b.r * Math.min(1, 0.2 + b.age * 3)); own.mesh.rotation.y = b.age * 0.9; if (mark) trails.add(own.row, b.x, 0, b.z); }
    },
    aim(points) { aimed.clear(); for (let i = points ? points.length / 2 - 1 : -1; i >= 0; i--) aimed.add(0, points[i * 2], 0, points[i * 2 + 1]); },
    place(mesh, x, z, r) { mesh.position.set(x, height(x, z) + r, z); }, dispose() { trails.dispose(); aimed.dispose(); ball.dispose(); for (const { mesh } of seen.values()) mesh.material.dispose(); for (const thing of [sheet, dust, sun, halo]) { thing.geometry.dispose(); thing.material.dispose(); } },
  };
}

/** Silk: deep blue with a woven border of gold thread, on a ball of marble. */
export function drawSilk(T, silk, { phone }) {
  const group = new T.Group(), { many } = silk, g = new T.BufferGeometry(), at = new T.BufferAttribute(silk.at, 3), facing = new T.BufferAttribute(silk.facing, 3), uv = new Float32Array(many * many * 2), index = []; at.setUsage(35048); facing.setUsage(35048);
  for (let y = 0; y < many; y++) for (let x = 0; x < many; x++) { uv.set([x / (many - 1), y / (many - 1)], (y * many + x) * 2); if (x + 1 < many && y + 1 < many) { const a = y * many + x, b = a + many; if ((x + y) % 2) index.push(a, b, a + 1, a + 1, b, b + 1); else index.push(a, b, b + 1, a, b + 1, a + 1); } }
  g.setAttribute("position", at); g.setAttribute("normal", facing); g.setAttribute("uv", new T.BufferAttribute(uv, 2)); g.setIndex(index);
  const cloth = new T.MeshPhysicalMaterial({ side: 2, roughness: 0.42, metalness: 0, envMapIntensity: 0.9, ...phone ? {} : { sheen: 1, sheenRoughness: 0.34, sheenColor: new T.Color("#5fa8ff") } }); cloth.defines = { ...cloth.defines, USE_UV: "" };
  cloth.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      vec2 sA=vUv, sE=min(sA,1.0-sA)*30.0; float sIn=min(sE.x,sE.y), sSoft=fwidth(sIn), sGold=0.0; sGold=max(sGold,smoothstep(0.5,0.4,abs(sIn-1.15)-0.0)); sGold=max(sGold,1.0-smoothstep(0.07,0.07+sSoft,abs(sIn-2.1)));
      vec2 sG=fract(sA*15.0)-0.5; float sDot=length(sG), sStar=smoothstep(0.075+fwidth(sDot),0.075,sDot*(1.0+0.55*cos(atan(sG.y,sG.x)*4.0)))*step(3.0,sIn); sGold=max(sGold*(0.78+0.22*sin((sE.x+sE.y)*9.0)),sStar);
      diffuseColor.rgb=mix(vec3(0.010,0.045,0.235),vec3(0.80,0.52,0.18),clamp(sGold,0.0,1.0));`)
    .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,0.30,clamp(sGold,0.0,1.0));").replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor=clamp(sGold,0.0,1.0)*0.85;"); }; cloth.customProgramCacheKey = () => `silk${phone}`;
  const sheet = new T.Mesh(g, cloth); sheet.castShadow = sheet.receiveShadow = !phone; sheet.frustumCulled = false;
  const ball = new T.Mesh(new T.SphereGeometry(SILK.ball, 72, 48), carve(T, new T.MeshPhysicalMaterial({ clearcoat: phone ? 0 : 0.6, clearcoatRoughness: 0.1 }), { phone, kind: 0, grain: 0.7 })); ball.position.set(...SILK.at); ball.castShadow = ball.receiveShadow = true;
  group.add(ball, sheet); return { group, sync() { at.needsUpdate = facing.needsUpdate = true; }, dispose() { for (const mesh of [ball, sheet]) { mesh.geometry.dispose(); mesh.material.dispose(); } } };
}

/** A feather: a bent leaf with a shaft and barbs. */
export function feather(T) {
  const g = new T.PlaneGeometry(0.5, 1.5, 8, 20), at = g.attributes.position; for (let i = 0; i < at.count; i++) { const x = at.getX(i), y = at.getY(i); at.setZ(i, y * y * 0.16 - Math.abs(x) * 0.35 + x * y * 0.12); } g.computeVertexNormals();
  return new T.Mesh(g, new T.ShaderMaterial({ side: 2, alphaToCoverage: true, vertexShader: "varying vec2 q; varying vec3 n; void main(){ q=uv*2.0-1.0; n=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: `varying vec2 q; varying vec3 n; void main(){ float t=(q.y+1.0)*0.5, leaf=0.92*pow(sin(3.14159*clamp((t-0.10)/0.90,0.0,1.0)*0.93+0.10),0.62)*step(0.10,t), x=abs(q.x), barb=sin((q.y-x*0.75)*74.0), edge=leaf-x+barb*0.018*smoothstep(0.3,1.0,x/max(leaf,0.01)), shaft=0.028*(1.2-t); float a=max(smoothstep(-0.01,0.03,edge),smoothstep(shaft+0.02,shaft,x)); if(a<0.05) discard;
      float lit=0.55+0.45*abs(dot(normalize(n),normalize(vec3(0.5,0.6,0.6)))); vec3 c=mix(vec3(0.62,0.72,0.84),vec3(0.98,0.97,0.94),0.5+0.5*barb)*lit; c=mix(c,vec3(0.95,0.74,0.38),smoothstep(0.72,1.0,t)*0.55); c=mix(c,vec3(1.0,0.86,0.56),smoothstep(shaft+0.02,shaft,x)); gl_FragColor=vec4(c*0.95,a); ${OUT} }` }));
}
