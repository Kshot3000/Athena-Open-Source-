/**
 * MOLECULES-2: draws one molecule or one protein, floating over a dark mirror.
 * Atoms are true balls worked out for every dot of the picture, so they stay
 * round however close one comes, and ten thousand of them cost little.
 * Drawing only: it is handed a shape and reports what is touched. three.js (MIT).
 */
import { pixelsFor } from "./light.mjs";
import { createSprings } from "./molecule-springs.mjs";
import { createViewPace } from "./pace.mjs";
import { ribbons, skinOf } from "./protein-shape.mjs";
import { finishing, hall, mirror, starfield } from "./stage-kit.mjs";

const EMPTY = Object.freeze([]), WIDE = 128;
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
/** The points that stick out furthest, all the way round: enough to frame by. */
export function outline(at, many = 160) {
  const kept = new Set(), n = at.length / 3;
  for (let d = 0; d < many; d++) { const y = 1 - 2 * (d + 0.5) / many, r = Math.sqrt(1 - y * y), t = d * 2.39996, x = Math.cos(t) * r, z = Math.sin(t) * r; let best = 0, far = -Infinity; for (let i = 0; i < n; i++) { const s = at[i * 3] * x + at[i * 3 + 1] * y + at[i * 3 + 2] * z; if (s > far) { far = s; best = i; } } kept.add(best); }
  return [...kept].map(i => [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]]);
}

/** Every link or atom has its own colour and light in one small picture. The
 *  part of a protein that turns is moved here too. */
const LOOK = "uniform sampler2D uLook; uniform vec2 uMove; uniform mat4 uSpin; varying vec4 vLook; vec4 lookOf(float i){ int n=int(i+0.5); return texelFetch(uLook,ivec2(n%128,n/128),0); }";
const COLOUR = "#include <color_fragment>\ndiffuseColor.rgb*=vLook.rgb*mix(0.13,1.0,min(vLook.a,1.0)); float mSeen=mix(0.42,1.0,min(vLook.a,1.0));";
const SHINE = "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vLook.rgb*max(0.0,vLook.a-1.0)*1.6;";
// Held below blinding, so that a lamp on a gloss edge is a spark and not a flare.
const DIM = "outgoingLight=min(outgoingLight*mSeen,vec3(1.9));\n#include <opaque_fragment>";
/** Ribbons and rods. `each` is how many links one copy of the whole has. It is
 *  no part of the program, so one program does for every molecule. */
function painted(material, shared, { each = 0 } = {}) {
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, { uEach: { value: each } });
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nattribute float aPiece; uniform float uEach;\n${LOOK}`)
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nbool turns=aPiece>=uMove.x&&aPiece<uMove.y; if(turns) objectNormal=mat3(uSpin)*objectNormal;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nif(turns) transformed=(uSpin*vec4(transformed,1.0)).xyz; vLook=lookOf(aPiece+float(gl_InstanceID)*uEach);`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vLook;").replace("#include <color_fragment>", COLOUR).replace("#include <emissivemap_fragment>", SHINE).replace("#include <opaque_fragment>", DIM);
  };
  material.customProgramCacheKey = () => "mol-painted"; return material;
}
/** Balls: one square each, turned to the eye, and the ball is worked out in it. */
function balled(material, shared) {
  material.alphaToCoverage = true;
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nattribute vec4 aAt; attribute float aPiece; attribute float aTone; varying vec4 vBall; varying vec3 vOn; varying float vTone;\n${LOOK}`)
      .replace("#include <project_vertex>", `vec3 mAt=aAt.xyz; if(aPiece>=uMove.x&&aPiece<uMove.y) mAt=(uSpin*vec4(mAt,1.0)).xyz;
        vec4 mvPosition=modelViewMatrix*vec4(mAt,1.0); float mR=aAt.w*length(modelViewMatrix[0].xyz); vec3 mC=mvPosition.xyz; float mD=dot(mC,mC), mK=mR*sqrt(mD/max(mD-mR*mR,1e-5))*2.12; vec3 mF=normalize(-mC), mX=normalize(cross(vec3(0.0,1.0,0.0),mF));
        mvPosition.xyz=mC+(mX*position.x+cross(mF,mX)*position.y)*mK; if(mR<=1e-6) mvPosition.xyz=vec3(0.0,0.0,1.0); vBall=vec4(mC,mR); vOn=mvPosition.xyz; vTone=aTone; vLook=lookOf(aPiece); gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace("varying vec3 vViewPosition;", "varying vec3 vViewPosition;\nvec3 mHit, mFace;\n#define vViewPosition mHit")
      .replace("#include <common>", "#include <common>\nuniform mat4 projectionMatrix; varying vec4 vLook; varying vec4 vBall; varying vec3 vOn; varying float vTone;")
      .replace("#include <clipping_planes_fragment>", `vec3 mRay=normalize(vOn); float mB=dot(mRay,vBall.xyz), mH=mB*mB-dot(vBall.xyz,vBall.xyz)+vBall.w*vBall.w, mCover=clamp(mH/max(fwidth(mH),1e-9)+0.5,0.0,1.0); if(mCover<=0.0) discard;
        vec3 mAt=mRay*(mB-sqrt(max(mH,0.0))); mHit=-mAt; mFace=normalize(mAt-vBall.xyz); vec4 mDeep=projectionMatrix*vec4(mAt,1.0); gl_FragDepth=clamp(mDeep.z/mDeep.w*0.5+0.5,0.0,1.0);\n#include <clipping_planes_fragment>`)
      .replace("#include <color_fragment>", `${COLOUR} diffuseColor.rgb*=vTone; diffuseColor.a=mCover;`).replace("#include <emissivemap_fragment>", SHINE).replace("#include <opaque_fragment>", DIM)
      .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal=mFace; nonPerturbedNormal=mFace;");
  };
  material.customProgramCacheKey = () => "mol-balls"; return material;
}

export async function createMoleculeScene(canvas, { labels, phone, onPick, onHover = () => {}, colourOf }) {
  const T = await import("./vendor/three/three-pulse.min.js");
  const renderer = new T.WebGLRenderer({ canvas, antialias: phone, alpha: false, powerPreference: "high-performance" });
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 0.1, 60), body = new T.Group(); scene.background = new T.Color("#030812");
  const lamps = await hall(T, renderer, { warm: 0.9, cool: 1.25 }); scene.environment = lamps; scene.environmentIntensity = 0.85;
  const key = new T.DirectionalLight("#fff0d8", 2.1), rim = new T.DirectionalLight("#6fd8ff", 2.0), low = new T.DirectionalLight("#4a78ff", 0.7); key.position.set(3, 5, 4); rim.position.set(-4, 2, -5); low.position.set(-3, -2, 3);
  if (!phone) { key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: 1, far: 14 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; key.shadow.radius = 5; renderer.shadowMap.enabled = true; }
  scene.add(new T.AmbientLight("#86aede", 0.22), key, rim, low, body);

  // --- Where it floats: a deep blue glow, a few stars and a floor like still water.
  const pixel = { value: 1 }, stars = starfield(T, { phone, many: phone ? 260 : 700, far: 40, seed: 23, pixel });
  const dusk = new T.Mesh(new T.SphereGeometry(30, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { uWarm: { value: 0 } }, vertexShader: "varying vec3 vWay; void main(){ vWay=position; gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.0); }",
    fragmentShader: `varying vec3 vWay; uniform float uWarm; void main(){ vec3 d=normalize(vWay); float up=d.y, far=1.0-smoothstep(-0.25,1.25,length(vec2(d.x*0.8,(up-0.02)*1.5))); vec3 c=mix(vec3(0.0025,0.007,0.017),vec3(0.012,0.055,0.115),pow(far,1.6)*step(0.0,-d.z)); c*=mix(0.55,1.0,smoothstep(-0.35,0.05,up)); c*=1.0+uWarm*0.5; c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-0.5)/600.0; gl_FragColor=vec4(max(c,0.0),1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); dusk.renderOrder = -5; dusk.frustumCulled = false; scene.add(dusk, stars);
  const left = [stars, dusk], glass = phone ? null : mirror(T, { renderer, scene, camera, hide: left, share: 0.5 });
  // Still water: dark, mirrors what floats over it more softly the further out, and carries one thin gold ring.
  const still = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...glass?.uniforms ?? { uMirror: { value: null }, uScreen: { value: new T.Vector2(1, 1) }, uShine: { value: 0 } } }, vertexShader: "varying vec2 vFlat; varying vec3 vEye; void main(){ vFlat=position.xy; vec4 p=modelViewMatrix*vec4(position,1.0); vEye=normalize(-(p.xyz*mat3(viewMatrix))); gl_Position=projectionMatrix*p; }",
    fragmentShader: `varying vec2 vFlat; varying vec3 vEye; uniform sampler2D uMirror; uniform vec2 uScreen; uniform float uShine;
      void main(){ float away=length(vFlat), graze=pow(1.0-clamp(vEye.y,0.0,1.0),3.0), soft=1.6+away*1.3; vec2 at=gl_FragCoord.xy/uScreen; at.x=1.0-at.x; vec2 d=(1.5+away*3.0)/uScreen; vec3 seen=vec3(0.0);
        if(uShine>0.0) seen=(textureLod(uMirror,at,soft).rgb*2.0+textureLod(uMirror,at+d*vec2(1.7,0.6),soft).rgb+textureLod(uMirror,at-d*vec2(1.7,0.6),soft).rgb+textureLod(uMirror,at+d*vec2(-0.6,1.7),soft).rgb+textureLod(uMirror,at-d*vec2(-0.6,1.7),soft).rgb)/6.0;
        float line=smoothstep(fwidth(away)*1.2+0.0035,0.0015,abs(away-0.86)), pool=exp(-away*away*1.5); vec3 c=vec3(0.0015,0.005,0.012)+vec3(0.006,0.034,0.062)*pool+seen*mix(0.30,0.75,graze)+vec3(0.80,0.52,0.20)*line*0.30;
        gl_FragColor=vec4(c,smoothstep(2.6,0.9,away)*0.94);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const floor = new T.Mesh(new T.CircleGeometry(2.6, 96), still); floor.rotation.x = -Math.PI / 2; scene.add(floor); left.push(floor);
  const finish = finishing(T, { renderer, scene, camera, phone, glow: [0.16, 0.55, 1.25], close: { reach: 0.13, strength: 0.88, tint: [0.012, 0.03, 0.07] } });

  // --- What every part of a shape shares.
  let paint = new Float32Array(WIDE * 4), look = null; const shared = { uLook: { value: null }, uMove: { value: new T.Vector2(-1, -1) }, uSpin: { value: new T.Matrix4() } };
  const square = new T.PlaneGeometry(1, 1), rod = new T.CylinderGeometry(1, 1, 1, phone ? 10 : 20, 1, true), gloss = { roughness: 0.24, metalness: 0, clearcoat: phone ? 0 : 0.7, clearcoatRoughness: 0.14 };
  const ballStuff = balled(new T.MeshPhysicalMaterial(gloss), shared), rodStuff = painted(new T.MeshPhysicalMaterial(gloss), shared);
  const skinStuff = new T.MeshPhysicalMaterial({ roughness: 0.12, metalness: 0, clearcoat: phone ? 0 : 1, clearcoatRoughness: 0.08, transparent: true, depthWrite: true });
  const veil = { value: 0 }; skinStuff.onBeforeCompile = s => { s.uniforms.uVeil = veil; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aCharge; varying float vCharge;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvCharge=aCharge;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vCharge; uniform float uVeil;").replace("#include <color_fragment>", "#include <color_fragment>\nvec3 plain=vec3(0.42,0.53,0.62), minus=vec3(0.80,0.035,0.012), plus=vec3(0.012,0.09,0.85); diffuseColor.rgb=mix(plain,vCharge<0.0?minus:plus,smoothstep(0.04,1.0,abs(vCharge)));")
      .replace("#include <opaque_fragment>", "float turnAway=1.0-saturate(dot(normal,normalize(vViewPosition))); diffuseColor.a=uVeil*mix(0.52,0.97,pow(turnAway,1.3)); outgoingLight=min(outgoingLight+diffuseColor.rgb*pow(turnAway,2.5)*0.35,vec3(1.7));\n#include <opaque_fragment>"); };
  skinStuff.customProgramCacheKey = () => "mol-skin";
  let ribbonStuff = null;

  let shape = null, parts = null, springs = null, starts = EMPTY, pieces = EMPTY, hull = EMPTY, reach = 1, count = 0, atomPiece = EMPTY, want = "sticks", ball = 0, skin = 0, arrive = 1, lit = null, glow = new Float32Array(1), picked = EMPTY, live = false, frame = 0, last = 0, dirty = true, ran = 0;
  let turn = new T.Quaternion(), spin = { x: 0, y: 0 }, idle = 0, zoom = 1, near = 6, floorAt = -1.3, panel = { left: 0, right: 0, top: 0, bottom: 0 }, seen = null, held = null, shown = 0;
  const m4 = new T.Matrix4(), v = new T.Vector3(), w = new T.Vector3(), up = new T.Vector3(0, 1, 0), q = new T.Quaternion(), size = new T.Vector3(), tint = new T.Color(), gold = new T.Color("#ffcf7a");

  function clear() {
    if (!parts) return; for (const mesh of [parts.balls, parts.extra, parts.rods, parts.ribbon, parts.skin]) if (mesh) { body.remove(mesh); mesh.geometry !== rod && mesh.geometry.dispose(); mesh.dispose?.(); }
    ribbonStuff?.dispose(); ribbonStuff = null; look?.dispose(); parts = null;
  }
  /** A mesh of balls: `list` holds x, y, z and size for each, `piece` its place in the picture of colours. */
  function ballsOf(list, piece, tone) {
    const g = square.clone(), n = list.length / 4, at = new T.InstancedBufferAttribute(list, 4); g.setAttribute("aAt", at); g.setAttribute("aPiece", new T.InstancedBufferAttribute(piece, 1)); g.setAttribute("aTone", new T.InstancedBufferAttribute(tone ?? new Float32Array(n).fill(1), 1));
    const mesh = new T.InstancedMesh(g, ballStuff, n); mesh.frustumCulled = false; body.add(mesh); return Object.assign(mesh, { list, at });
  }
  function rodsOf(n, piece) { const g = rod.clone(); g.setAttribute("aPiece", new T.InstancedBufferAttribute(piece, 1)); const mesh = new T.InstancedMesh(g, rodStuff, n); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = !phone; body.add(mesh); return mesh; }
  function setPaint(n) { count = n; const tall = Math.ceil(n / WIDE); paint = new Float32Array(WIDE * tall * 4); look = new T.DataTexture(paint, WIDE, tall, undefined, T.FloatType); shared.uLook.value = look; glow = new Float32Array(n).fill(1); }
  function brush() { for (let i = 0; i < count; i++) paint[i * 4 + 3] = glow[i]; look.needsUpdate = true; }
  /** Dimmed, lit, or a light of its own. */
  const lightOf = i => shape.protein && picked.includes(i) ? 2.2 : shape.lamps?.has(i) ? (lit?.has(i) ? 2.6 : 1.7) : !lit || lit.has(i) ? 1 : 0;
  const colour = (i, c) => { tint.set(c); paint[i * 4] = tint.r; paint[i * 4 + 1] = tint.g; paint[i * 4 + 2] = tint.b; paint[i * 4 + 3] = 1; };

  /** Work done beside the page, or on it where that is not possible. */
  let helper = null, asks = new Map(), order = 0;
  function aside(job) {
    if (helper === null) { try { helper = new Worker(new URL("./molecule-worker.mjs", import.meta.url), { type: "module" }); helper.onmessage = ({ data }) => { const ask = asks.get(data.id); asks.delete(data.id); data.made ? ask?.done(data.made) : ask?.fail(new Error(data.problem)); }; helper.onerror = () => { helper = false; for (const ask of asks.values()) ask.here(); asks.clear(); }; } catch { helper = false; } }
    const here = () => job.atoms ? skinOf(job.atoms, job.options) : ribbons(job.meta, job.protein, job.options);
    if (!helper) return Promise.resolve().then(here); const id = ++order; return new Promise((done, fail) => { asks.set(id, { done, fail, here: () => { try { done(here()); } catch (error) { fail(error); } } }); helper.postMessage({ id, ...job }); });
  }

  async function show(next, { arriving = true, turned = 0.25 } = {}) {
    const mine = ++shown; let made = null;
    if (next.protein) made = await aside({ meta: next.meta, protein: { at: next.protein.at, residues: next.protein.residues }, options: { steps: phone ? 3 : 6, sides: phone ? 6 : 12 } });
    if (mine !== shown) return false; clear(); shape = next; lit = null; picked = EMPTY; held = null; springs = null; parts = {}; skin = 0; shared.uMove.value.set(-1, -1); shared.uSpin.value.identity();
    if (next.protein) buildProtein(next, made); else buildSmall(next);
    brush(); reach = Math.max(...hull.map(p => Math.hypot(...p))) + next.edge; body.scale.setScalar(1 / reach); if (finish.shade) finish.shade.uniforms.reach.value = Math.min(0.3, Math.max(0.05, (next.protein ? 7 : 2.4) / reach));
    arrive = arriving ? 0 : 1; ball = wantBall(); zoom = 1; spin = { x: 0, y: 0 }; idle = 0; ran = 0; seen = null;
    turn.identity().setFromAxisAngle(v.set(1, 0, 0), turned); if (next.repeats) turn.multiply(q.setFromAxisAngle(up, 0.55));
    // Long shapes lie across a wide window and stand up in a tall one.
    if (camera.aspect < 0.9 && !next.repeats && (next.protein || next.atoms.length > 3)) turn.premultiply(q.setFromAxisAngle(v.set(0, 0, 1), Math.PI / 2));
    if (next.moving) spinPart(0); layout(); dirty = true; return true;
  }
  function buildSmall(next) {
    const n = next.atoms.length; setPaint(n); next.atoms.forEach((a, i) => colour(i, a.colour)); atomPiece = next.atoms.map((_, i) => i);
    pieces = next.bonds.flatMap(bond => {
      const lines = bond.order === 2 ? [[-0.13, 0.075], [0.13, 0.075]] : bond.order === 3 ? [[-0.18, 0.062], [0, 0.062], [0.18, 0.062]] : bond.order === 4 ? [[0, 0.1], [0.22, 0.05]] : [[0, 0.11]], side = lines.length > 1 ? bondSide(next, bond) : [0, 0, 0];
      return lines.flatMap(([shift, width]) => [[bond.a, bond.b], [bond.b, bond.a]].map(([from, to]) => ({ from, to, off: side.map(c => c * shift), width, short: bond.order === 4 && shift ? 0.8 : 1 })));
    });
    springs = createSprings(next); const list = new Float32Array(n * 4); parts.balls = ballsOf(list, Float32Array.from(atomPiece)); parts.rods = rodsOf(pieces.length, Float32Array.from(pieces, p => p.from));
    hull = outline(springs.rest); const far = Math.max(...hull.map(p => Math.hypot(...p))) + 1.4;
    // The gold angle spreads the starting places evenly around the outside.
    starts = next.atoms.map((a, i) => { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), t = i * 2.39996; return [Math.cos(t) * r, y, Math.sin(t) * r].map(c => c * far * 2.2); });
  }
  function buildProtein(next, made) {
    const { protein, meta } = next, each = protein.residues.length, letters = meta.chains.some(c => c.kind !== "protein") ? each : 0, copies = next.copies.length, stride = each + letters; setPaint(stride * copies);
    for (let c = 0; c < copies; c++) { for (let i = 0; i < each; i++) colour(c * stride + i, colourOf(next, i, c)); for (let i = 0; i < letters; i++) colour(c * stride + each + i, colourOf(next, i, c, true)); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(made.position, 3)); g.setAttribute("normal", new T.BufferAttribute(made.normal, 3)); g.setAttribute("aPiece", new T.BufferAttribute(made.piece, 1)); g.setIndex(new T.BufferAttribute(made.index, 1));
    ribbonStuff = painted(new T.MeshPhysicalMaterial({ ...gloss, roughness: 0.3 }), shared, { each: copies > 1 ? stride : 0 });
    const mesh = copies > 1 ? new T.InstancedMesh(g, ribbonStuff, copies) : new T.Mesh(g, ribbonStuff); if (copies > 1) next.copies.forEach((m, c) => mesh.setMatrixAt(c, m4.set(m[0], m[1], m[2], m[9], m[3], m[4], m[5], m[10], m[6], m[7], m[8], m[11], 0, 0, 0, 1)));
    mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = !phone; body.add(mesh); parts.ribbon = mesh;
    // Every atom, for the look that shows them all.
    const list = new Float32Array(next.size.length * copies * 4), piece = new Float32Array(next.size.length * copies), tone = new Float32Array(piece.length); let k = 0;
    for (let c = 0; c < copies; c++) for (let i = 0; i < next.size.length; i++, k++) { const [x, y, z] = [0, 1, 2].map(j => protein.at[i * 3 + j]), m = next.copies[c]; list.set([m[0] * x + m[1] * y + m[2] * z + m[9], m[3] * x + m[4] * y + m[5] * z + m[10], m[6] * x + m[7] * y + m[8] * z + m[11], 0], k * 4); piece[k] = c * stride + next.residue[i]; tone[k] = next.tone[i]; }
    parts.balls = ballsOf(list, piece, tone); atomPiece = piece; hull = outline(Float32Array.from({ length: k * 3 }, (_, i) => list[(i / 3 | 0) * 4 + i % 3]));
    // What the ribbon holds: sugars, metals, the red disc of blood. Balls and rods, always seen.
    const beside = next.beside; pieces = EMPTY; springs = null; starts = EMPTY;
    if (beside.atoms.length) { const at = new Float32Array(beside.atoms.length * 4); beside.atoms.forEach((i, s) => at.set([protein.at[i * 3], protein.at[i * 3 + 1], protein.at[i * 3 + 2], beside.size[s]], s * 4)); parts.extra = ballsOf(at, Float32Array.from(beside.atoms, i => next.residue[i]), Float32Array.from(beside.tone)); parts.extra.sizes = beside.size; }
    if (beside.bonds.length) { parts.rods = rodsOf(beside.bonds.length, Float32Array.from(beside.bonds, ([a]) => next.residue[a])); beside.bonds.forEach(([a, b], i) => rodAt(i, [0, 1, 2].map(j => protein.at[a * 3 + j]), [0, 1, 2].map(j => protein.at[b * 3 + j]), 0.2, 1, [0, 0, 0], true)); parts.rods.instanceMatrix.needsUpdate = true; }
    if (next.moving) shared.uMove.value.set(next.moving.from, next.moving.to);
  }
  function rodAt(i, a, b, wide, share, off, whole = false) {
    w.set(...a); v.set(...b).sub(w); const far = v.length() || 1; q.setFromUnitVectors(up, v.multiplyScalar(1 / far));
    // Each half of a bond takes the colour of the atom it leaves.
    w.addScaledVector(v, whole ? far / 2 : far * (0.5 - 0.25 * share)); w.x += off[0]; w.y += off[1]; w.z += off[2]; parts.rods.setMatrixAt(i, m4.compose(w, q, size.set(wide, whole ? far : far * 0.5 * share, wide)));
  }
  const wantBall = () => want === "full" ? 1 : 0;
  const placeOf = i => { const s = springs.at, a = [s[i * 3], s[i * 3 + 1], s[i * 3 + 2]]; if (arrive >= 1) return a; const late = i / shape.atoms.length * 0.35, t = Math.max(0, Math.min(1, (arrive - late) / 0.6)), e = 1 - (1 - t) ** 3; return a.map((c, k) => starts[i][k] + (c - starts[i][k]) * e); };
  /** Puts balls and rods where the atoms are now. */
  function layout() {
    if (!shape.protein) {
      const stout = alone ? Math.max(1, Math.min(2.4, reach / 3.4)) : 1, list = parts.balls.list, grow = Math.max(0, Math.min(1, (arrive - 0.75) / 0.25)), places = shape.atoms.map((_, i) => placeOf(i));
      shape.atoms.forEach((a, i) => list.set([...places[i], (a.small * stout + (a.large - a.small) * ball) * (picked.includes(i) ? 1.18 : 1) * (1 - skin * 0.12)], i * 4)); parts.balls.at.needsUpdate = true;
      pieces.forEach((p, i) => rodAt(i, places[p.from], places[p.to], p.width * stout * grow + 0.0001, p.short, p.off)); parts.rods.instanceMatrix.needsUpdate = true; return;
    }
    const grown = arrive * ball, list = parts.balls.list, n = shape.size.length; parts.balls.visible = grown > 0.01; parts.ribbon.visible = ball < 0.99; ribbonStuff.transparent = false;
    if (parts.balls.visible) { for (let i = 0; i < list.length / 4; i++) list[i * 4 + 3] = shape.size[i % n] * grown; parts.balls.at.needsUpdate = true; }
    parts.ribbon.geometry.setDrawRange(0, Math.floor(parts.ribbon.geometry.index.count / 3 * Math.min(1, arrive * 1.02)) * 3);
    if (parts.extra) { parts.extra.visible = ball < 0.99; parts.extra.sizes.forEach((r, i) => { parts.extra.list[i * 4 + 3] = r * Math.max(0, Math.min(1, arrive * 3 - 2)); }); parts.extra.at.needsUpdate = true; } if (parts.rods) parts.rods.visible = ball < 0.99 && arrive > 0.7;
  }
  /** The motor turns a third, waits, and turns again. */
  function spinPart(seconds) { const { on, axis } = shape.moving, each = 1.9, n = Math.floor(seconds / each), t = Math.min(1, (seconds / each - n) * 2.1), a = -(n + t * t * (3 - 2 * t)) * Math.PI * 2 / 3; m4.makeRotationAxis(w.set(...axis), a); v.set(...on); const at = v.clone().applyMatrix4(m4); shared.uSpin.value.copy(m4).setPosition(v.sub(at)); }

  // --- The skin of a small molecule, made the first time it is asked for.
  let skinning = null;
  async function wearSkin() {
    if (parts.skin || skinning === shape || shape.protein) return; const mine = skinning = shape;
    try {
      const made = await aside({ atoms: shape.atoms.map(a => ({ at: a.at, large: a.large, charge: a.charge })), options: { fine: Math.max(0.24, Math.min(0.42, reach / 34)) } }); if (mine !== shape || !parts) return;
      const most = Math.max(0.02, ...made.charge.map(Math.abs)), g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(made.position, 3)); g.setAttribute("normal", new T.BufferAttribute(made.normal, 3)); g.setAttribute("aCharge", new T.BufferAttribute(made.charge.map(c => c / Math.max(most, 0.045)), 1)); g.setIndex(new T.BufferAttribute(made.index, 1));
      parts.skin = new T.Mesh(g, skinStuff); parts.skin.frustumCulled = false; parts.skin.renderOrder = 2; parts.skin.visible = false; body.add(parts.skin); dirty = true;
    } finally { if (skinning === mine) skinning = null; }
  }

  // --- Where the eye stands.
  function framed() {
    const wide = Math.max(1, canvas.clientWidth), tall = Math.max(1, canvas.clientHeight), half = Math.tan(camera.fov * Math.PI / 360), freeW = Math.max(120, wide - panel.left - panel.right), freeH = Math.max(120, tall - panel.top - panel.bottom);
    let w1 = 0.05, up1 = 0.05, low1 = -0.05; for (const p of hull) { v.set(...p).applyQuaternion(turn).multiplyScalar(1 / reach); const r = Math.hypot(v.x, v.z); w1 = Math.max(w1, Math.abs(v.x), r * 0.9); up1 = Math.max(up1, v.y); low1 = Math.min(low1, v.y); }
    const edge = shape.edge / reach * (alone ? 0.7 : 1); w1 += edge; up1 += edge; low1 -= edge; const h1 = (up1 - low1) / 2 + (alone ? 0.02 : 0.2), far = Math.max(h1 / half * tall / freeH, w1 / half * tall / freeW) + (alone ? 0.35 : 0.55);
    return { far, mid: (up1 + low1) / 2 - (alone ? 0 : 0.16), under: low1 - 0.07 };
  }
  let motion = () => true, voice = () => 0;
  const pace = createViewPace(() => resize());
  function loop(now) {
    if (!live) return; frame = requestAnimationFrame(loop); if (!pace.due(now)) return; if (!shape || !parts) return;
    const moving = motion(), gone = (now - last) / 1000 || 0.016, dt = Math.min(0.05, gone); last = now; const soft = k => moving ? 1 - Math.exp(-dt * k) : 1; let moved = false;
    if (arrive < 1) { arrive = moving ? Math.min(1, arrive + Math.min(0.5, gone) / (shape.protein ? 2.6 : 2)) : 1; moved = true; }
    if (Math.abs(ball - wantBall()) > 0.002) { ball += (wantBall() - ball) * soft(6); if (Math.abs(ball - wantBall()) <= 0.002) ball = wantBall(); moved = true; }
    const wantSkin = want === "charge" && !shape.protein && arrive >= 1 ? 1 : 0; if (wantSkin) void wearSkin(); if (Math.abs(skin - (parts.skin ? wantSkin : 0)) > 0.004) { skin += ((parts.skin ? wantSkin : 0) - skin) * soft(5); moved = true; }
    if (parts.skin) { parts.skin.visible = skin > 0.01; veil.value = skin; }
    let lighter = false; for (let i = 0; i < count; i++) { const to = lightOf(i); if (Math.abs(glow[i] - to) > 0.004) { glow[i] += (to - glow[i]) * soft(6); lighter = true; } } if (lighter) { brush(); dirty = true; }
    if (springs && arrive >= 1) { const warm = moving && !phone && want !== "charge" && !shape.repeats ? 1.5 : 0; if (held || warm || !springs.still) { if (want === "charge" && !held) springs.settle(); else springs.step(dt, { grab: held, warm }); moved = true; } }
    if (shape.moving && moving && arrive >= 1) { ran += dt; spinPart(ran); dirty = true; }
    if (moving && !fingers.size && !(phone && Math.abs(spin.x) + Math.abs(spin.y) < 0.004)) {
      idle += dt; const drift = Math.min(1, Math.max(0, idle - 1.5)) * (phone ? 0 : 0.2);
      turn.premultiply(q.setFromAxisAngle(up, (spin.x + drift) * dt)).premultiply(q.setFromAxisAngle(v.set(1, 0, 0), spin.y * dt)).normalize(); spin.x *= Math.exp(-dt * 2.5); spin.y *= Math.exp(-dt * 2.5); dirty = true;
    }
    if (moved || dirty) layout(); else return; dirty = false; draw(voice(), soft(3.5));
  }
  let glad = 0, alone = false;
  function draw(level, ease = 1) {
    const to = framed(); if (!seen) { seen = { ...to }; if (motion() && !phone) seen.far *= 1.12; } for (const k of ["far", "mid", "under"]) seen[k] += (to[k] - seen[k]) * ease; if (Math.abs(to.far - seen.far) + Math.abs(to.mid - seen.mid) + Math.abs(to.under - seen.under) > 0.002) dirty = true;
    glad += (level - glad) * 0.08; rim.intensity = 2.0 + glad * 1.6; dusk.material.uniforms.uWarm.value = glad; near = seen.far / zoom; floorAt = seen.under; floor.position.y = floorAt;
    const lean = 0.15, wide = canvas.clientWidth, tall = canvas.clientHeight; camera.position.set(0, seen.mid + Math.sin(lean) * near, Math.cos(lean) * near); camera.lookAt(0, seen.mid, 0); camera.near = Math.max(0.05, near - 2.8); camera.far = 60;
    camera.setViewOffset(wide, tall, (panel.right - panel.left) / 2, (panel.bottom - panel.top) / 2, wide, tall); camera.updateMatrixWorld(); body.quaternion.copy(turn); body.updateMatrixWorld(true);
    if (glass) { glass.place(0, floorAt, 0); glass.draw(pace.sharpness > 0.5); } if (finish.shade) finish.shade.enabled = pace.sharpness > 0.4; finish.render(); placeTag();
  }
  function resize() { const { clientWidth: x, clientHeight: y } = canvas; if (!x || !y) return; const ratio = pace.sharpness * pixelsFor(phone, 2); pixel.value = ratio; finish.size(x, y, ratio); glass?.size(x, y, ratio); camera.aspect = x / y; camera.updateProjectionMatrix(); dirty = true; }

  // --- Labels are HTML so they stay sharp.
  const tag = document.createElement("span"); tag.className = "mol-tag"; tag.hidden = true; labels.append(tag); let tagAt = null;
  const nowAt = i => { if (springs) return [springs.at[i * 3], springs.at[i * 3 + 1], springs.at[i * 3 + 2]]; const l = parts.balls.list, p = [l[i * 4], l[i * 4 + 1], l[i * 4 + 2]]; if (shape.moving && atomPiece[i] >= shape.moving.from && atomPiece[i] < shape.moving.to) return v.set(...p).applyMatrix4(shared.uSpin.value).toArray(); return p; };
  function screen(point) { w.set(...point).applyMatrix4(body.matrixWorld).project(camera); return { x: (w.x + 1) / 2 * canvas.clientWidth, y: (1 - w.y) / 2 * canvas.clientHeight }; }
  function placeTag() { if (!tagAt || arrive < 1) { tag.hidden = true; return; } const p = screen(typeof tagAt.at === "function" ? tagAt.at() : tagAt.at); tag.hidden = false; tag.textContent = tagAt.text; tag.style.transform = `translate(${Math.max(90, Math.min(canvas.clientWidth - 90, p.x)).toFixed(1)}px,${Math.max(100, p.y - 26).toFixed(1)}px) translate(-50%,-100%)`; }
  /** The atom in front under a point. In a ribbon, any atom of the link will do. */
  function hit(x, y) {
    if (!shape || !parts) return null; camera.updateMatrixWorld(); w.set(x / canvas.clientWidth * 2 - 1, 1 - y / canvas.clientHeight * 2, 0.5).unproject(camera).sub(camera.position).normalize(); m4.copy(body.matrixWorld).invert(); const eye = camera.position.clone().applyMatrix4(m4), way = w.clone().transformDirection(m4); let best = null;
    const list = parts.balls.list, n = list.length / 4, ribbon = shape.protein && ball < 0.5, slack = (phone ? 14 : 5) / canvas.clientHeight * 2 * Math.tan(camera.fov * Math.PI / 360) * near * reach;
    for (let i = 0; i < n; i++) {
      if (lit && !lit.has(atomPiece[i])) continue; let ax = list[i * 4], ay = list[i * 4 + 1], az = list[i * 4 + 2]; if (shape.moving && atomPiece[i] >= shape.moving.from && atomPiece[i] < shape.moving.to) [ax, ay, az] = nowAt(i);
      const r = (ribbon ? shape.trace[i % shape.size.length] : shape.protein ? shape.size[i % shape.size.length] : list[i * 4 + 3]) + (shape.protein && ribbon && !shape.trace[i % shape.size.length] ? -1 : slack); if (r <= 0) continue;
      const dx = ax - eye.x, dy = ay - eye.y, dz = az - eye.z, along = dx * way.x + dy * way.y + dz * way.z, off = dx * dx + dy * dy + dz * dz - along * along; if (off < r * r && along > 0) { const deep = along - Math.sqrt(r * r - off); if (!best || deep < best.deep) best = { i, deep, along }; }
    }
    return best;
  }
  const stop = new AbortController(), on = { signal: stop.signal }, fingers = new Map(); let moved = 0, pinch = 0, over = null, grabbed = null;
  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }, within = e => { const box = canvas.getBoundingClientRect(); return [e.clientX - box.left, e.clientY - box.top]; };
  const zoomBy = by => { zoom = Math.max(0.6, Math.min(6, zoom * by)); idle = 0; dirty = true; };
  function swing(dx, dy) { turn.premultiply(q.setFromAxisAngle(up, dx)).premultiply(q.setFromAxisAngle(v.set(1, 0, 0), dy)).normalize(); idle = 0; dirty = true; }
  /** The held atom goes where the pointer is, as deep as it was. */
  function pull(x, y) { w.set(x / canvas.clientWidth * 2 - 1, 1 - y / canvas.clientHeight * 2, 0.5).unproject(camera).sub(camera.position).normalize(); m4.copy(body.matrixWorld).invert(); const eye = camera.position.clone().applyMatrix4(m4), way = w.clone().transformDirection(m4), at = eye.addScaledVector(way, grabbed.along), home = v.set(springs.rest[grabbed.i * 3], springs.rest[grabbed.i * 3 + 1], springs.rest[grabbed.i * 3 + 2]), away = at.sub(home), far = away.length(), most = 2.4; if (far > most) away.multiplyScalar((most + Math.log1p(far - most) * 0.5) / far); held = { i: grabbed.i, to: away.add(home).toArray() }; dirty = true; }
  canvas.addEventListener("pointerdown", e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); spin = { x: 0, y: 0 }; idle = 0; if (fingers.size === 1) { moved = 0; grabbed = springs && arrive >= 1 ? hit(...within(e)) : null; } else { pinch = spread(); moved = 99; grabbed = held = null; } }, on);
  canvas.addEventListener("pointermove", e => {
    const was = fingers.get(e.pointerId); if (!was) { if (e.pointerType === "mouse" && arrive >= 1) { const found = hit(...within(e))?.i ?? null; canvas.style.cursor = found === null ? "" : "pointer"; if (found !== over) { over = found; onHover(found); } } return; }
    const dx = e.clientX - was.x, dy = e.clientY - was.y; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) { const now = spread(); if (pinch && now) zoomBy(now / pinch); pinch = now; return; }
    moved += Math.abs(dx) + Math.abs(dy); if (moved < 6) return; if (grabbed) { canvas.style.cursor = "grabbing"; pull(...within(e)); return; } swing(dx * 0.009, dy * 0.009); spin = { x: Math.max(-4, Math.min(4, dx * 0.4)), y: Math.max(-4, Math.min(4, dy * 0.4)) };
  }, on);
  const lift = e => { const one = fingers.size === 1; if (!fingers.delete(e.pointerId)) return; dirty = true; held = grabbed = null; canvas.style.cursor = ""; if (one && moved < 6 && e.type === "pointerup" && shape) onPick(hit(...within(e))?.i ?? null); };
  canvas.addEventListener("pointerup", lift, on); canvas.addEventListener("pointercancel", lift, on); canvas.addEventListener("pointerleave", () => { if (over !== null) { over = null; onHover(null); } }, on);
  canvas.addEventListener("wheel", e => { e.preventDefault(); zoomBy(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.003)); }, { signal: stop.signal, passive: false });
  const watcher = new ResizeObserver(resize); watcher.observe(canvas); resize();
  setPaint(1); 
  // What a molecule and a protein will be drawn with: many balls, many rods, one ribbon or many, one skin.
  const cast = !phone, trial = (material, many, castShadow) => Object.assign(many ? new T.InstancedMesh(square, material, 1) : new T.Mesh(square, material), { castShadow });
  await finish.ready([trial(ballStuff, true, false), trial(rodStuff, true, cast), trial(rodStuff, false, cast), trial(skinStuff, false, false)]); look.dispose();
  return Object.freeze({
    show, zoomBy, swing, screenOf: i => screen(nowAt(i)), pieceOf: i => atomPiece[i],
    setLook(next) { want = next; dirty = true; },
    /** Only the shape, close up, for the small pictures in the list. */
    alone() { alone = true; for (const thing of [floor, stars]) thing.visible = false; },
    /** Light these pieces and dim the rest; null lights everything. `text` is
     *  written over the middle of `at`, or of the atoms in the list. */
    light(list, text = "", at = null) { lit = list ? new Set(list) : null; const middle = () => { const own = list.map(i => nowAt(i)); return [0, 1, 2].map(k => own.reduce((s, p) => s + p[k], 0) / own.length); }; tagAt = text && (at || list && !shape.protein) ? { text, at: at ?? middle } : null; dirty = true; },
    name(i, text) { tagAt = i === null || !text ? null : { text, at: () => nowAt(i) }; dirty = true; },
    /** Atoms in gold, or links of a protein that light up. */
    mark(list) { picked = list; if (shape && !shape.protein) shape.atoms.forEach((a, i) => { tint.set(a.colour); if (list.includes(i)) tint.copy(gold); paint.set([tint.r, tint.g, tint.b], i * 4); }); if (look && shape) brush(); dirty = true; },
    setPanels(next) { panel = { left: 0, right: 0, top: 0, bottom: 0, ...next }; dirty = true; },
    start(options) { ({ motion, voice } = options); if (live) return; live = true; dirty = true; last = performance.now(); frame = requestAnimationFrame(loop); },
    stop() { live = false; cancelAnimationFrame(frame); },
    get arrived() { return arrive >= 1; }, get dressed() { return Boolean(parts?.skin); }, get shape() { return shape; },
    /** For the proofs: the end of every movement, at once. */
    settle(yaw = 0, pitch = 0) { arrive = 1; ball = wantBall(); if (parts?.skin && want === "charge") { skin = 1; parts.skin.visible = true; veil.value = 1; } glow.forEach((_, i) => { glow[i] = lightOf(i); }); brush(); if (yaw || pitch) swing(yaw, pitch); layout(); seen = null; const was = motion; motion = () => false; draw(0, 1); motion = was; },
    dispose() { live = false; cancelAnimationFrame(frame); stop.abort(); watcher.disconnect(); clear(); if (helper) helper.terminate(); tag.remove(); glass?.dispose(); finish.dispose(); lamps.dispose(); for (const thing of [stars, dusk, floor]) { thing.geometry.dispose(); thing.material.dispose(); } for (const thing of [square, rod, ballStuff, rodStuff, skinStuff]) thing.dispose(); renderer.dispose(); },
  });
}
