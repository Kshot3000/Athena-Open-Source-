/**
 * STAGE-1: what the full-screen 3D views share, so each one looks finished:
 * smooth edges, a hall of soft lamps for polished things to mirror, a floor
 * that mirrors what stands on it, carved stone, and stars. three.js (MIT).
 *
 * Every part takes `T`, the three.js module the view has already loaded.
 */
import { decoded, lateMap } from "./planet-maps.mjs";

/** Has the graphics driver build every program of a scene aside, and resolves
 *  when all are there. A view that waits for this before its first picture
 *  does not make the page stand still. `into` is what it will be drawn into.
 *  `more` are things of a later moment: shapes, or materials for plain ones.
 *  `sheets`, `flat` and `last` are steps of the composer. three.js builds a program for each
 *  kind of shape, so each is asked for with the kind it will be used on. */
export async function readied(T, renderer, scene, camera, { into = null, more = [], sheets = [], flat = [], last = [] } = {}) {
  const was = renderer.getRenderTarget(), sheet = new T.PlaneGeometry(1, 1), bare = new T.BufferGeometry(), spare = [sheet, bare], group = () => new T.Scene(), later = group(), steps = group(), ends = group(), built = [];
  bare.setAttribute("position", new T.BufferAttribute(new Float32Array(9), 3)); bare.setAttribute("uv", new T.BufferAttribute(new Float32Array(6), 2));
  for (const thing of more) if (thing.isMaterial) later.add(new T.Mesh(sheet, thing)); for (const material of sheets) steps.add(new T.Mesh(sheet, material)); for (const material of flat) steps.add(new T.Mesh(bare, material)); for (const material of last) ends.add(new T.Mesh(bare, material));
  const ask = (what, target, place = null) => { if (!what.isScene || what.children.length || what === scene) { renderer.setRenderTarget(target); built.push(renderer.compileAsync(what, camera, place)); } };
  ask(scene, into); ask(later, into, scene); for (const thing of more) if (!thing.isMaterial) ask(thing, into, scene); ask(steps, into); ask(ends, null); ask(shadowed(T, renderer, [scene, ...more.filter(thing => !thing.isMaterial)]), into, scene); renderer.setRenderTarget(was);
  // A lost picture never says that it is done.
  const from = performance.now(); await Promise.race([Promise.all([...built, scene.environment?.filtered]), new Promise(done => setTimeout(done, 8000))]); for (const one of spare) one.dispose();
  const between = performance.now(); await introduced(renderer, scene, camera, into);
  // How long the programs took and how long their first use, so a wait seen on a real PC can be told apart.
  return { built: Math.round(between - from), used: Math.round(performance.now() - between) };
}
/** Have the graphics card build the programs of things that are not in the scene
 *  yet, while the scene goes on being drawn. Nothing is drawn for it. Keep the
 *  things' materials afterwards: a program that nothing uses is thrown away. */
export function warmed(T, renderer, scene, camera, { into = null, things = [] }) {
  const was = renderer.getRenderTarget(); renderer.setRenderTarget(into);
  const built = [...things, shadowed(T, renderer, things)].filter(thing => !thing.isScene || thing.children.length).map(thing => renderer.compileAsync(thing, camera, scene));
  renderer.setRenderTarget(was); return Promise.race([Promise.all(built), new Promise(done => setTimeout(done, 30000))]);
}
/** What three.js draws shadows with. It makes these programs itself, at the
 *  first shadow, so here are some that come out the same. They are not let go:
 *  the driver would throw their programs away again. */
const depths = new WeakMap();
function shadowed(T, renderer, things) {
  const room = new T.Scene(), known = new Set(), kept = depths.get(renderer) ?? new Map(); depths.set(renderer, kept); if (!renderer.shadowMap.enabled) return room;
  for (const thing of things) thing.traverse(({ castShadow, geometry, material, isInstancedMesh, instanceColor }) => {
    if (!castShadow || !geometry || !material) return;
    // A shadow of something with a picture on it is drawn with that picture, which is one program more.
    for (const { side, map } of [material].flat()) { const smooth = Boolean(geometry.attributes.normal), name = `${side}${smooth}${isInstancedMesh ? Boolean(instanceColor) : ""}${map ? "map" : ""}`; if (known.has(name)) continue; known.add(name);
      if (!kept.has(name)) kept.set(name, new T.MeshDepthMaterial({ side: [1, 0, 2][side], map: map ? new T.DataTexture(new Uint8Array(4), 1, 1) : null })); const depth = kept.get(name), mesh = isInstancedMesh ? new T.InstancedMesh(geometry, depth, 1) : new T.Mesh(geometry, depth); if (instanceColor) mesh.instanceColor = instanceColor; room.add(mesh); }
  });
  return room;
}
const nextPicture = () => new Promise(done => requestAnimationFrame(done));
/** Draws every material once, on one dot, a few in each picture of the page.
 *  Its images go to the graphics card then, and the driver finishes what it
 *  only does at the first use. All at once in the first picture, that stopped
 *  the page for a quarter of a second on a fast PC. */
export async function introduced(renderer, scene, camera, into = null, { most = 6, wait = nextPicture, clock = () => performance.now() } = {}) {
  const kinds = new Map(); scene.traverse(thing => { for (const material of [thing.material ?? []].flat()) if (material.visible) kinds.set(material, [...kinds.get(material) ?? [], thing]); });
  const shadows = renderer.shadowMap.autoUpdate, port = into?.viewport.clone(); for (const material of kinds.keys()) material.visible = false; renderer.shadowMap.autoUpdate = false; into?.viewport.set(0, 0, 1, 1);
  try {
    let from = clock();
    for (const [material, things] of kinds) {
      if (renderer.getContext().isContextLost()) break;
      const culled = things.map(thing => thing.frustumCulled), was = renderer.getRenderTarget(); material.visible = true; for (const thing of things) thing.frustumCulled = false;
      try { renderer.setRenderTarget(into); renderer.render(scene, camera); } finally { renderer.setRenderTarget(was); material.visible = false; things.forEach((thing, i) => { thing.frustumCulled = culled[i]; }); }
      if (clock() - from > most) { await wait(); from = clock(); }
    }
  } finally { for (const material of kinds.keys()) material.visible = true; renderer.shadowMap.autoUpdate = shadows; if (port) into.viewport.copy(port); }
}

/** Soft shade where things come close together, worked out from how deep each
 *  dot of the picture lies, at half its size. A step of the composer. `reach`
 *  is how far a thing shades its neighbours, in the scene's own lengths. */
export function closeness(T, { camera, reach = 0.1, strength = 0.8, tint = [0, 0, 0], rays = 14 }) {
  const eye = new T.PerspectiveCamera(), sheet = new T.Mesh(new T.PlaneGeometry(2, 2)), room = new T.Scene(), vertexShader = "varying vec2 vAt; void main(){ vAt=uv; gl_Position=vec4(position.xy,0.0,1.0); }"; sheet.frustumCulled = false; room.add(sheet);
  const half = () => new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, depthBuffer: false }), first = half(), second = half();
  const shared = { uDepth: { value: null }, uBack: { value: camera.projectionMatrixInverse }, uThere: { value: camera.projectionMatrix }, uReach: { value: reach } };
  const PLACE = `varying vec2 vAt; uniform sampler2D uDepth; uniform mat4 uBack; vec3 place(vec2 at){ vec4 p=uBack*vec4(vec3(at,texture2D(uDepth,at).r)*2.0-1.0,1.0); return p.xyz/p.w; }`;
  const make = (uniforms, fragmentShader) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms, vertexShader, fragmentShader });
  const look = make({ ...shared, uDot: { value: new T.Vector2() } }, `${PLACE} uniform mat4 uThere; uniform float uReach; uniform vec2 uDot;
    void main(){
      if(texture2D(uDepth,vAt).r>=1.0){ gl_FragColor=vec4(1.0,1e4,0.0,1.0); return; }
      vec3 p=place(vAt), l=p-place(vAt-vec2(uDot.x,0.0)), r=place(vAt+vec2(uDot.x,0.0))-p, d=p-place(vAt-vec2(0.0,uDot.y)), u=place(vAt+vec2(0.0,uDot.y))-p;
      vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(u.z)?d:u));
      vec2 wide=min(vec2(uThere[0][0],uThere[1][1])*0.5*uReach/-p.z,vec2(0.2)); float turn=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))), sum=0.0;
      for(int i=0;i<${rays};i++){ float s=(float(i)+0.5)/${rays.toFixed(1)}, a=turn+float(i)*2.3999632; vec3 v=place(vAt+vec2(cos(a),sin(a))*wide*s)-p; float far=dot(v,v)/(uReach*uReach);
        sum+=max(0.0,dot(v,n)-0.012*uReach-0.0006*-p.z)/(dot(v,v)+uReach*uReach*0.012)*uReach*pow(max(0.0,1.0-far),2.0); }
      gl_FragColor=vec4(clamp(1.0-sum*${(1.15 / rays).toFixed(5)},0.0,1.0),-p.z,0.0,1.0); }`);
  const smooth = make({ uSeen: { value: null }, uWay: { value: new T.Vector2() }, uReach: shared.uReach }, `varying vec2 vAt; uniform sampler2D uSeen; uniform vec2 uWay; uniform float uReach;
    void main(){ vec2 own=texture2D(uSeen,vAt).rg; float sum=own.r,w=1.0; for(int i=-3;i<=3;i++){ if(i==0)continue; vec2 s=texture2D(uSeen,vAt+uWay*float(i)).rg; float k=exp(-float(i*i)*0.14)*max(0.0,1.0-abs(s.g-own.g)/(uReach*0.35)); sum+=s.r*k; w+=k; } gl_FragColor=vec4(sum/w,own.g,0.0,1.0); }`);
  const lay = make({ uPicture: { value: null }, uSeen: { value: null }, uSize: { value: new T.Vector2() }, uTint: { value: new T.Vector3(...tint) }, uStrength: { value: strength }, uDepth: shared.uDepth, uBack: shared.uBack }, `${PLACE} uniform sampler2D uPicture,uSeen; uniform vec2 uSize; uniform vec3 uTint; uniform float uStrength;
    void main(){ vec4 c=texture2D(uPicture,vAt); if(texture2D(uDepth,vAt).r>=1.0){ gl_FragColor=c; return; } float own=-place(vAt).z,sum=0.0,w=1e-4; vec2 at=vAt*uSize-0.5,f=fract(at),b=(floor(at)+0.5)/uSize;
      for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1),float(i>>1)),g=mix(1.0-f,f,o); vec2 s=texture2D(uSeen,b+o/uSize).rg; float k=(g.x*g.y+0.01)/(0.0008+abs(s.g-own)); sum+=s.r*k; w+=k; }
      float shade=mix(1.0,clamp(sum/w,0.0,1.0),uStrength); gl_FragColor=vec4(c.rgb*mix(uTint,vec3(1.0),shade),c.a); }`);
  const pass = (renderer, material, into) => { sheet.material = material; renderer.setRenderTarget(into); renderer.render(room, eye); };
  return {
    enabled: true, needsSwap: true, clear: false, renderToScreen: false, materials: [look, smooth, lay], uniforms: { reach: shared.uReach, strength: lay.uniforms.uStrength },
    setSize(x, y) { const a = Math.max(2, Math.ceil(x / 2)), b = Math.max(2, Math.ceil(y / 2)); first.setSize(a, b); second.setSize(a, b); look.uniforms.uDot.value.set(1 / a, 1 / b); lay.uniforms.uSize.value.set(a, b); },
    render(renderer, write, read) {
      const clears = renderer.autoClear; renderer.autoClear = false; shared.uDepth.value = read.depthTexture; pass(renderer, look, first); const { x, y } = look.uniforms.uDot.value;
      smooth.uniforms.uSeen.value = first.texture; smooth.uniforms.uWay.value.set(x, 0); pass(renderer, smooth, second); smooth.uniforms.uSeen.value = second.texture; smooth.uniforms.uWay.value.set(0, y); pass(renderer, smooth, first);
      lay.uniforms.uPicture.value = read.texture; lay.uniforms.uSeen.value = first.texture; pass(renderer, lay, this.renderToScreen ? null : write); renderer.autoClear = clears;
    },
    dispose() { first.dispose(); second.dispose(); sheet.geometry.dispose(); for (const material of this.materials) material.dispose(); },
  };
}

/** The last steps of a picture: smooth edges, glow, screen colours, and with
 *  `close` soft shade where things nearly touch. A phone gets none of them and
 *  draws straight to the screen. */
export function finishing(T, { renderer, scene, camera, phone, glow = [0.35, 0.5, 1], corners = 4, close = null }) {
  if (phone) return { ready: (more = []) => readied(T, renderer, scene, camera, { more }), warm: things => warmed(T, renderer, scene, camera, { things }), render: () => renderer.render(scene, camera), size(x, y, ratio) { renderer.setPixelRatio(ratio); renderer.setSize(x, y, false); }, dispose() {} };
  const composer = new T.EffectComposer(renderer);
  // Without this the glow passes draw every edge as steps.
  composer.renderTarget1.samples = composer.renderTarget2.samples = corners;
  const bloom = new T.UnrealBloomPass(new T.Vector2(256, 256), ...glow);
  const shade = close ? closeness(T, { camera, ...close }) : null; if (shade) for (const target of [composer.renderTarget1, composer.renderTarget2]) target.depthTexture = new T.DepthTexture(2, 2);
  const colours = new T.OutputPass(); composer.addPass(new T.RenderPass(scene, camera)); if (shade) composer.addPass(shade); composer.addPass(bloom); composer.addPass(colours);
  /** The last step settles what it does when it is first drawn: have it do so with nothing to draw on. */
  const settled = () => { colours.render({ outputColorSpace: renderer.outputColorSpace, toneMapping: renderer.toneMapping, toneMappingExposure: 1, setRenderTarget() {}, clear() {}, render() {} }, null, { texture: null }); return colours.material; };
  return {
    bloom, shade, ready: (more = []) => readied(T, renderer, scene, camera, { into: composer.renderTarget1, more, sheets: shade?.materials ?? [], flat: Object.values(bloom).flat().filter(part => part?.isMaterial), last: [settled()] }), warm: things => warmed(T, renderer, scene, camera, { into: composer.renderTarget1, things }), render: seconds => composer.render(seconds),
    size(x, y, ratio) { renderer.setPixelRatio(ratio); renderer.setSize(x, y, false); composer.setPixelRatio(ratio); composer.setSize(x, y); },
    dispose() { for (const pass of composer.passes) pass.dispose?.(); composer.dispose(); },
  };
}

/** What polished things mirror: a night hall with a warm window high on the
 *  right, a long cool one on the left and a gold lamp behind. The map comes at
 *  once and is softened over the next pictures: `filtered` says when it is done,
 *  and `readied` waits for that. */
export async function hall(T, renderer, { warm = 1, cool = 1 } = {}) {
  const room = new T.Scene(), studio = new T.PMREMGenerator(renderer);
  const walls = new T.Mesh(new T.SphereGeometry(10, 48, 32), new T.ShaderMaterial({ side: T.BackSide, uniforms: { uWarm: { value: warm }, uCool: { value: cool } }, vertexShader: "varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: `varying vec3 d; uniform float uWarm,uCool;
      float lamp(vec3 v, vec3 at, vec2 half_, float soft){ vec3 f=normalize(at), r=normalize(cross(vec3(0.0,1.0,0.0),f)), u=cross(f,r); float z=dot(v,f); if(z<=0.0) return 0.0; vec2 p=vec2(dot(v,r),dot(v,u))/z; vec2 e=smoothstep(half_+soft,half_-soft,abs(p)); return e.x*e.y; }
      void main(){ vec3 v=normalize(d);
        vec3 c=mix(vec3(0.045,0.052,0.066),vec3(0.13,0.155,0.19),smoothstep(-0.5,0.9,v.y));
        c+=vec3(0.13,0.15,0.17)*exp(-v.y*v.y*25.0);
        c+=vec3(9.0,7.6,5.6)*uWarm*lamp(v,vec3(0.75,0.95,0.55),vec2(0.42,0.30),0.06);
        c+=vec3(1.0,1.45,2.55)*uCool*lamp(v,vec3(-0.95,0.55,0.35),vec2(0.16,0.60),0.10);
        c+=vec3(3.4,2.3,1.1)*uWarm*lamp(v,vec3(-0.35,0.42,-1.0),vec2(0.55,0.10),0.07); c+=vec3(2.6,1.9,1.1)*uWarm*lamp(v,vec3(-0.25,0.12,1.0),vec2(0.75,0.28),0.22);
        c+=vec3(1.0,1.45,2.45)*uCool*lamp(v,vec3(0.0,1.0,-0.02),vec2(0.7,0.35),0.25);
        gl_FragColor=vec4(c,1.0); }` }));
  room.add(walls); const dot = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType }); await readied(T, renderer, room, new T.PerspectiveCamera(), { into: dot }); dot.dispose();
  // three.js would build the three programs that soften it while the page
  // waits. So its steps are written down, and done once the programs are there.
  const maker = studio._cubeMapGenerator, steps = [], softened = () => { studio.dispose(); walls.geometry.dispose(); walls.material.dispose(); };
  if (maker?.render) maker.render = (target, level, material) => { steps.push({ target, level, material, values: Object.entries(material.uniforms).map(([name, { value }]) => [name, value]) }); };
  const target = studio.fromScene(room, 0.012), map = target.texture; if (!steps.length) { softened(); return map; }
  delete maker.render; const box = new T.Scene(); for (const material of new Set(steps.map(step => step.material))) box.add(new T.Mesh(maker._boxMesh.geometry, material));
  renderer.setRenderTarget(target); const built = renderer.compileAsync(box, new T.PerspectiveCamera()); renderer.setRenderTarget(null);
  map.filtered = Promise.race([built, new Promise(done => setTimeout(done, 8000))]).then(async () => {
    let from = performance.now(); for (const { target, level, material, values } of steps) { if (renderer.getContext().isContextLost()) break; for (const [name, value] of values) material.uniforms[name].value = value; maker.render(target, level, material); if (performance.now() - from > 5) { await nextPicture(); from = performance.now(); } }
  }).finally(softened); return map;
}

/** A flat mirror: a level floor at height 0, or any other plane through `on`
 *  that faces along `out`. `hide` are the things it leaves out, itself among
 *  them. */
export function mirror(T, { renderer, scene, camera, hide, share = 0.5, on: [px, py, pz] = [0, 0, 0], out: [nx, ny, nz] = [0, 1, 0] }) {
  const target = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter });
  const eye = new T.PerspectiveCamera(), at = new T.Vector3(), way = new T.Vector3(), up = new T.Vector3(), face = new T.Vector3(nx, ny, nz).normalize(), base = new T.Vector3(px, py, pz), clip = new T.Vector4(), point = new T.Vector3(), uniforms = { uMirror: { value: target.texture }, uScreen: { value: new T.Vector2(1, 1) }, uShine: { value: 1 } };
  /** `on` is false where the machine is too slow to draw everything twice. */
  function draw(on = true) {
    uniforms.uShine.value = on ? 1 : 0; if (!on) return; camera.updateMatrixWorld(); at.setFromMatrixPosition(camera.matrixWorld); const off = point.copy(at).sub(base).dot(face); if (off < 0.05) return;
    camera.getWorldDirection(way).reflect(face); up.set(0, 1, 0).applyQuaternion(camera.quaternion).reflect(face); at.addScaledVector(face, -2 * off);
    eye.position.copy(at); eye.up.copy(up); eye.lookAt(at.add(way)); eye.updateMatrixWorld(); eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
    // The picture comes out turned left to right, so a sideways shift turns too.
    const e = eye.projectionMatrix.copy(camera.projectionMatrix).elements; e[8] = -e[8];
    // Nothing behind the mirror may show in it.
    way.copy(face).transformDirection(eye.matrixWorldInverse); point.copy(base).applyMatrix4(eye.matrixWorldInverse); clip.set(way.x, way.y, way.z, -point.dot(way));
    const far = (Math.sign(clip.x) + e[8]) / e[0] * clip.x + (Math.sign(clip.y) + e[9]) / e[5] * clip.y - clip.z + (1 + e[10]) / e[14] * clip.w; clip.multiplyScalar(2 / far); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1 - 0.003; e[14] = clip.w;
    const seen = hide.map(o => o.visible), back = scene.background, shadows = renderer.shadowMap.autoUpdate, was = renderer.getRenderTarget();
    for (const o of hide) o.visible = false; scene.background = null; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, eye); renderer.setRenderTarget(was);
    renderer.shadowMap.autoUpdate = shadows; scene.background = back; hide.forEach((o, i) => { o.visible = seen[i]; });
  }
  return { uniforms, draw, /** For a floor that rises and sinks. */ place(x, y, z) { base.set(x, y, z); }, size(x, y, ratio) { target.setSize(Math.max(2, Math.round(x * ratio * share)), Math.max(2, Math.round(y * ratio * share))); uniforms.uScreen.value.set(x * ratio, y * ratio); }, dispose() { target.dispose(); } };
}
/** Makes a floor's material show a mirror's picture, softer the rougher. */
export function mirrored(material, { uniforms }, { strength = 0.5, blur = 2 } = {}) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (s, r) => {
    before?.call(material, s, r); Object.assign(s.uniforms, uniforms);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D uMirror; uniform vec2 uScreen; uniform float uShine;")
      .replace("#include <opaque_fragment>", `{ vec2 at=gl_FragCoord.xy/uScreen; at.x=1.0-at.x; vec2 px=3.0/uScreen; vec3 seen=textureLod(uMirror,at,${blur.toFixed(1)}).rgb*0.4+(textureLod(uMirror,at+px*vec2(1.7,0.6),${blur.toFixed(1)}).rgb+textureLod(uMirror,at-px*vec2(1.7,0.6),${blur.toFixed(1)}).rgb+textureLod(uMirror,at+px*vec2(-0.6,1.7),${blur.toFixed(1)}).rgb+textureLod(uMirror,at-px*vec2(-0.6,1.7),${blur.toFixed(1)}).rgb)*0.15;
        float graze=pow(1.0-saturate(dot(normal,normalize(vViewPosition))),3.0); outgoingLight+=seen*mix(0.35,1.0,graze)*uShine*${strength.toFixed(2)}; }\n#include <opaque_fragment>`);
  };
  const key = material.customProgramCacheKey?.bind(material); material.customProgramCacheKey = () => `${key?.() ?? ""}mirror${strength}|${blur}`;
  return material;
}

/** Noise for stone, worked out at each point of the solid, so veins run
 *  through a piece instead of round it. */
const GRAIN = 256; let grain = null;
/** A small picture of chance. Its second colour is the first one moved by 37 to
 *  the right and 17 up, so one look gives two layers of a solid. */
function grainMap(T) {
  if (grain) return grain; let seed = 20261; const chance = () => (seed = seed * 48271 % 2147483647) / 2147483647, one = Uint8Array.from({ length: GRAIN * GRAIN }, () => chance() * 256), data = new Uint8Array(GRAIN * GRAIN * 4);
  for (let y = 0; y < GRAIN; y++) for (let x = 0; x < GRAIN; x++) data.set([one[y * GRAIN + x], one[(y + 17) % GRAIN * GRAIN + (x + 37) % GRAIN], 0, 255], (y * GRAIN + x) * 4);
  grain = new T.DataTexture(data, GRAIN, GRAIN); grain.minFilter = grain.magFilter = T.LinearFilter; grain.wrapS = grain.wrapT = T.RepeatWrapping; grain.needsUpdate = true; return grain;
}
const NOISE = layers => `uniform sampler2D uGrain;
  float sk_n(vec3 x){ vec3 i=floor(x),f=x-i; f=f*f*(3.0-2.0*f); vec2 at=textureLod(uGrain,(i.xy+vec2(37.0,17.0)*i.z+f.xy+0.5)/256.0,0.0).rg; return mix(at.x,at.y,f.z); }
  float sk_f(vec3 p){ float s=0.0,a=0.5; for(int i=0;i<${layers};i++){ s+=a*sk_n(p); p=p*2.03+vec3(3.1,1.7,5.3); a*=0.5; } return s; }`;
/** 0 white marble, 1 gold, 2 lapis lazuli with gold flecks, 3 night stone:
 *  almost black, with thin pale veins. */
const ROCKS = Object.freeze([
  `float w=sk_f(p*0.9), v=1.0-abs(2.0*sk_f(p*1.15+w*2.4)-1.0), fine=1.0-abs(2.0*sk_f(p*3.1+w*3.0+7.0)-1.0);
      colour=mix(vec3(0.80,0.80,0.785),vec3(0.60,0.635,0.67),smoothstep(0.30,0.68,w)); colour=mix(colour,vec3(0.20,0.25,0.32),pow(v,16.0)*0.80); colour=mix(colour,vec3(0.36,0.40,0.45),pow(fine,22.0)*0.45); rough=0.20+0.10*w; metal=0.0;`,
  `float w=sk_f(p*2.2); colour=mix(vec3(0.86,0.60,0.24),vec3(1.0,0.77,0.38),w); rough=0.17+0.16*sk_n(p*5.0); metal=1.0;`,
  `float w=sk_f(p*1.1), deep=sk_f(p*2.1+w*2.0), wisp=1.0-abs(2.0*sk_f(p*1.5+w*2.8+4.0)-1.0);
      colour=mix(vec3(0.006,0.022,0.13),vec3(0.018,0.10,0.44),smoothstep(0.28,0.72,deep)); colour=mix(colour,vec3(0.34,0.48,0.68),pow(wisp,14.0)*0.55);
      float fleck=smoothstep(0.79,0.84,sk_n(p*21.0))*smoothstep(0.42,0.60,sk_f(p*1.7+9.0)); colour=mix(colour,vec3(1.0,0.76,0.36),fleck); rough=mix(0.16,0.28,fleck); metal=fleck;`,
  `float w=sk_f(p*0.8), v=1.0-abs(2.0*sk_f(p*1.3+w*2.6)-1.0), fine=1.0-abs(2.0*sk_f(p*3.7+w*3.4+11.0)-1.0);
      colour=mix(vec3(0.007,0.013,0.024),vec3(0.018,0.032,0.054),w); colour=mix(colour,vec3(0.10,0.16,0.22),pow(v,40.0)*0.26); colour=mix(colour,vec3(0.36,0.27,0.13),pow(fine,80.0)*0.20); rough=0.16+0.10*w; metal=0.0;`
]);
/** Only the kinds that a material has: a driver takes long over what it never needs. */
const ROCK = kinds => `void sk_rock(float kind, vec3 p, inout vec3 colour, inout float rough, inout float metal){ ${kinds.map((kind, i) => `${i + 1 < kinds.length ? `if(kind<${kind}.5)` : ""}{ ${ROCKS[kind]} }`).join("\n    else ")} }`;
/** Turns a physical material into stone. Each copy of an instanced mesh brings
 *  `aRock`: where in the rock it was cut from (xyz) and which rock (w). A
 *  single mesh passes `kind` instead. */
export function carve(T, material, { phone = false, kind = null, grain = 1, kinds = kind === null ? [0, 1, 2] : [kind] } = {}) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (s, r) => {
    before?.call(material, s, r); s.uniforms.uGrain = { value: grainMap(T) };
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${kind === null ? "attribute vec4 aRock; " : ""}varying vec4 vRock;`).replace("#include <begin_vertex>", `#include <begin_vertex>\nvRock=${kind === null ? `vec4(position*${grain.toFixed(3)}+aRock.xyz,aRock.w)` : `vec4((position+modelMatrix[3].xyz*0.37)*${grain.toFixed(3)},${kind.toFixed(1)})`};`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec4 vRock;\n${NOISE(phone ? 2 : 5)}\n${ROCK(kinds)}`)
      .replace("#include <color_fragment>", "#include <color_fragment>\nfloat rockRough=0.3, rockMetal=0.0; vec3 rockColour=vec3(1.0); sk_rock(vRock.w,vRock.xyz,rockColour,rockRough,rockMetal); diffuseColor.rgb=rockColour;")
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=rockRough;").replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor=rockMetal;")
      // Gold keeps some of its own warmth where the hall is dark.
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=rockMetal*rockColour*vec3(0.13,0.10,0.05);");
  };
  const key = material.customProgramCacheKey?.bind(material); material.customProgramCacheKey = () => `${key?.() ?? ""}rock${kind}|${kinds}|${grain}|${phone}`;
  return material;
}

/** The Milky Way where it really lies, from the stars that Gaia counted
 *  (scripts/build-milky-way.py). `equator` turns a direction toward right
 *  ascension 0, 90 and the north pole of the sky into the scene's. */
export function milkyMap(T, changed) {
  const map = lateMap(T, decoded(new URL("./vendor/sky/milky-way.webp", import.meta.url).href), { changed, colour: true }); map.generateMipmaps = false; map.minFilter = T.LinearFilter; return map;
}
// Sampled along smooth curves, so a close look shows cloud and not squares.
/** SPACE-GLOW-1: the Milky Way's own light given the tints of Night sky, blue at the edges and gold
 *  at the heart, on a night that is not quite black. World's sky does the same in scripts/build-world-sky.py. */
const SPACE = `vec3 spaceTint(vec3 c){ float light=dot(c,vec3(0.33)); return c*(0.34+0.42*exp(-light*9.0)+1.7*light)*mix(mix(vec3(0.46,0.80,1.70),vec3(1.16,0.86,1.10),smoothstep(0.05,0.24,light)),vec3(1.36,0.98,0.60),smoothstep(0.20,0.62,light))+vec3(0.0047,0.0118,0.0353); }`;
export const MILKY = `${SPACE} uniform sampler2D uMilky; vec3 milky(vec3 j){ vec2 size=vec2(textureSize(uMilky,0)), p=vec2(atan(j.y,j.x)/6.2831853,0.5+asin(clamp(j.z,-1.0,1.0))/3.1415927)*size-0.5, i=floor(p), f=p-i, g=1.0-f;
  vec2 a=g*g*g/6.0, b=(4.0-6.0*f*f+3.0*f*f*f)/6.0, d=f*f*f/6.0, c=1.0-a-b-d, near=a+b, far=c+d, from=(i-0.5+b/near)/size, to=(i+1.5+d/far)/size;
  return (texture2D(uMilky,from).rgb*near.x+texture2D(uMilky,vec2(to.x,from.y)).rgb*far.x)*near.y+(texture2D(uMilky,vec2(from.x,to.y)).rgb*near.x+texture2D(uMilky,to).rgb*far.x)*far.y; }`;
export function milkyWay(T, { equator, strength = 0.2, far = 900, changed } = {}) {
  const map = milkyMap(T, changed), ball = new T.Mesh(new T.SphereGeometry(far, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { uMilky: { value: map }, uEquator: { value: equator }, uStrength: { value: strength } },
    vertexShader: "varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.0); }",
    fragmentShader: `varying vec3 vDir; uniform mat3 uEquator; uniform float uStrength; ${MILKY}
      void main(){ vec3 c=milky(normalize(vDir)*uEquator); c=spaceTint(c)*uStrength; c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-0.5)/700.0; gl_FragColor=vec4(max(c,0.0),1.0);
      #include <colorspace_fragment>
      }` }));
  ball.frustumCulled = false; ball.renderOrder = -4; return Object.assign(ball, { letGo() { map.letGo(); ball.geometry.dispose(); ball.material.dispose(); } });
}

/** DAIS-1: the golden rim of a round of still water, a heavy ring and a fine one, with a breath of
 *  light standing over it. Lies in the plane of its floor, so it is made a child of that floor. With
 *  `square` it is the frame of a map instead. */
export function dais(T, { at, square = false }) {
  const room = new T.Group(), gold = new T.MeshPhysicalMaterial({ color: "#dba95a", roughness: 0.2, metalness: 1, envMapIntensity: 1.7, emissive: "#8a5a1c", emissiveIntensity: 0.22 }), own = [gold], put = (shape, skin = gold) => { const mesh = new T.Mesh(shape, skin); own.push(shape); room.add(mesh); return mesh; };
  if (square) { const wide = at * 0.018, four = (shape, turned) => { const mesh = new T.InstancedMesh(shape, gold, 4), m = new T.Matrix4(); own.push(shape); for (const i of [0, 1, 2, 3]) { const a = i * Math.PI / 2, x = Math.cos(a) * at, y = Math.sin(a) * at; mesh.setMatrixAt(i, turned ? m.makeRotationZ(a).setPosition(x, y, 0) : m.makeTranslation(x - y, x + y, 0)); } room.add(mesh); }; four(new T.CylinderGeometry(wide, wide, at * 2, 12), true); four(new T.SphereGeometry(wide * 2.1, 20, 14), false); }
  else {
    put(new T.TorusGeometry(at, at * 0.013, 14, 144)); put(new T.TorusGeometry(at * 1.075, at * 0.0045, 10, 144));
    const veil = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: "varying float vUp; void main(){ vUp=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }", fragmentShader: "varying float vUp; void main(){ gl_FragColor=vec4(vec3(0.95,0.66,0.28)*pow(1.0-vUp,2.6)*0.13,1.0); }" }); own.push(veil);
    const light = put(new T.CylinderGeometry(at * 1.02, at, at * 0.34, 96, 1, true), veil); light.rotation.x = Math.PI / 2; light.position.z = at * 0.17;
  }
  return Object.assign(room, { letGo() { for (const thing of own) thing.dispose(); } });
}

/** Stars of many sizes with a faint band of the Milky Way, far behind it all. */
export function starfield(T, { phone, many = phone ? 900 : 2600, far = 420, seed = 11, pixel = { value: 1 } } = {}) {
  const chance = () => (seed = seed * 48271 % 2147483647) / 2147483647, at = new Float32Array(many * 3), look = new Float32Array(many * 4);
  for (let i = 0; i < many; i++) {
    const a = chance() * Math.PI * 2, band = i % 3 === 0, u = band ? (chance() + chance() + chance() - 1.5) * 0.22 : chance() * 2 - 1, r = Math.sqrt(1 - u * u), x = Math.cos(a) * r, y = u, z = Math.sin(a) * r, bright = band ? 0.10 + chance() ** 4 * 0.5 : 0.14 + chance() ** 7 * 1.1, warm = chance();
    at.set([x * far, (y * 0.62 + z * 0.78) * far, (z * 0.62 - y * 0.78) * far], i * 3); look.set([0.78 + warm * 0.22, 0.86 + warm * 0.06, 1.05 - warm * 0.35, bright], i * 4);
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(at, 3)); g.setAttribute("look", new T.BufferAttribute(look, 4));
  const stars = new T.Points(g, new T.ShaderMaterial({ depthWrite: false, transparent: true, blending: T.AdditiveBlending, uniforms: { uPixel: pixel },
    vertexShader: "attribute vec4 look; varying vec3 vC; uniform float uPixel; void main(){ vC=look.rgb*(0.35+look.a); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_PointSize=(1.6+look.a*4.2)*uPixel; }",
    fragmentShader: "varying vec3 vC; void main(){ float d=length(gl_PointCoord-0.5)*2.0; if(d>1.0)discard; gl_FragColor=vec4(vC*(exp(-d*d*7.0)*1.2+0.25*(1.0-d)*(1.0-d)),1.0); }" }));
  stars.frustumCulled = false; stars.renderOrder = -3; return stars;
}
