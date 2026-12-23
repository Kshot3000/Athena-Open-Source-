/**
 * PLAY-1: draws the Instruments view with three.js (MIT): glass keys or the
 * strings of a harp, and every note as a bar of light that rises from them or
 * comes down to them. It decides nothing: the view says what sounds.
 */
import { isBlack, noteName } from "./instrument-source.mjs";
import { pixelsFor, plainSurfaces } from "./light.mjs";

const TALL = 15, PACE = 3.4, BARS = 260, SPARKS = 700, DEEP = 6.2;
export const TINTS = Object.freeze({ mine: [.30, .86, 1], hers: [1, .76, .36], next: [1, .84, .5], soft: [.80, .60, .30], pads: [[.35, .9, 1], [.3, .75, 1], [.42, 1, .85], [.55, 1, .6], [.95, .95, .5], [1, .78, .36], [1, .62, .42], [1, .55, .6]] });

export async function createInstrumentScene(canvas, { phone, motion = () => true }) {
  const T = await import("./vendor/three/three-pulse.min.js"), renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }), scene = new T.Scene(), camera = new T.PerspectiveCamera(36, 1, .1, 400), studio = new T.PMREMGenerator(renderer);
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1; scene.background = new T.Color("#03070e"); scene.environment = studio.fromScene(new T.RoomEnvironment(), .04).texture; scene.environmentIntensity = .3; studio.dispose();
  const sun = new T.DirectionalLight("#fff0d6", .5), rim = new T.DirectionalLight("#62e5ff", .35); sun.position.set(-8, 16, 12); rim.position.set(6, 9, -12); scene.add(sun, rim);
  let seed = 11; const chance = () => (seed = seed * 48271 % 2147483647) / 2147483647, clock = { value: 0 }, add = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };

  // --- The sky behind: a band of soft light and stars.
  const sky = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthWrite: false, uniforms: { t: clock, beat: { value: 0 }, wide: { value: 1.7 } }, depthTest: false, vertexShader: "varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,1.,1.);}",
    fragmentShader: `varying vec2 u; uniform float t, beat, wide; float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float c(vec2 p){float s=0.,a=.5;for(int i=0;i<${phone ? 2 : 4};i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
     void main(){vec2 p=(u-.5)*vec2(wide*5.,5.);float d=c(p*1.1+vec2(t*.012,0.)+c(p*.8-t*.01)),band=exp(-pow((p.y+p.x*.16-.55)*1.05,2.));vec3 k=vec3(.008,.02,.042)+band*d*d*(vec3(.03,.17,.27)+vec3(.22,.13,.045)*smoothstep(.45,.85,c(p*1.7+3.))) * (1.+beat*.9);gl_FragColor=vec4(k,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
     }` })); sky.frustumCulled = false; sky.renderOrder = -2; scene.add(sky);
  { const n = 1100, at = new Float32Array(n * 3), look = new Float32Array(n * 2); for (let i = 0; i < n; i++) { at.set([(chance() - .5) * 190, (chance() - .5) * 130 - 6, -44 + chance() * 12], i * 3); look.set([.25 + chance() ** 4, chance() * 6.3], i * 2); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(at, 3)); g.setAttribute("look", new T.BufferAttribute(look, 2)); scene.add(new T.Points(g, new T.ShaderMaterial({ ...add, uniforms: { t: clock, px: { value: phone ? 2 : 1.6 } }, vertexShader: "attribute vec2 look; varying float a; uniform float t, px; void main(){a=look.x*(.75+.25*sin(t*.8+look.y));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=px*(1.+look.x*2.);}", fragmentShader: "varying float a; void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.75,.88,1.)*a*smoothstep(1.,.1,d),1.);}" }))); }

  // --- What is played: keys or strings, each with its own light.
  const stage = new T.Group(), dummy = new T.Matrix4(); scene.add(stage); let sharp = 1, low = 48, high = 72, strings = false, spots = new Map(), order = [], whites = null, blacks = null, harp = null, names = null, wide = 15, raised = false;
  const lit = new Map();   // pitch → { glow, tint, hold, press }
  const glassy = (material, isDark) => { material.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 light; varying vec4 vL; varying vec3 vP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvL=light; vP=position;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vL; varying vec3 vP;").replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n float along=clamp(vP.z/${isDark ? "3.9" : "6.2"},0.,1.), edge=smoothstep(.6,1.,abs(vP.x)/${isDark ? ".27" : ".46"}); totalEmissiveRadiance+=vL.rgb*vL.rgb*vL.a*(mix(1.15,.22,along)+edge*.6)+vec3(.07,.27,.36)*edge*${isDark ? ".8" : ".6"}+vec3(.05,.2,.27)*pow(1.-along,5.)*.9;`); }; return material; };
  const slab = (w, h, d) => { const r = .07, shape = new T.Shape([[-w / 2 + r, 0], [w / 2 - r, 0], [w / 2 - r, d], [-w / 2 + r, d]].map(([x, y]) => new T.Vector2(x, y))), g = new T.ExtrudeGeometry(shape, { depth: h - r * 2, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 2 }); g.rotateX(Math.PI / 2); g.translate(0, -r, 0); return g; };
  const skin = { white: glassy(new T.MeshPhysicalMaterial({ color: "#48697b", roughness: .24, metalness: .1, envMapIntensity: .8, clearcoat: 1, clearcoatRoughness: .08 }), false), black: glassy(new T.MeshPhysicalMaterial({ color: "#08121c", roughness: .2, metalness: .3, clearcoat: 1, clearcoatRoughness: .1 }), true) };
  const drop = mesh => { stage.remove(mesh); mesh.geometry.dispose(); if (mesh.material.uniforms?.map) { mesh.material.uniforms.map.value.dispose(); mesh.material.dispose(); } };
  function label() {
    const w = 2048, sheet = document.createElement("canvas"); sheet.width = w; sheet.height = 160; const pen = sheet.getContext("2d"); pen.textAlign = "center"; pen.textBaseline = "middle"; const size = Math.min(124, w / wide * .56); pen.font = `600 ${size}px "DM Sans", sans-serif`;
    for (const p of order) if (!isBlack(p)) { pen.fillStyle = strings ? (p % 12 === 0 ? "#ffd98f" : "#bfe6f5") : p % 12 === 0 ? "#ffd98f" : "#d8f0fa"; pen.fillText(noteName(p), (spots.get(p).x + wide / 2) / wide * w, 82); }
    const map = new T.CanvasTexture(sheet); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; const mesh = new T.Mesh(new T.PlaneGeometry(wide, wide * 160 / w), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: map } }, vertexShader: "varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying vec2 u; uniform sampler2D map; void main(){gl_FragColor=texture2D(map,u);\n#include <colorspace_fragment>\n}" })); if (strings) mesh.position.set(0, -.62, 0); else { mesh.rotation.x = -Math.PI / 2; mesh.position.set(0, .012, DEEP - .62); } return mesh;
  }
  /** Lay out every pitch from `from` to `to` as keys, or only the white notes as strings. */
  function lay(from, to, { asStrings = false, showNames = true } = {}) {
    for (const mesh of [whites, blacks, harp?.mesh, names]) if (mesh) drop(mesh); whites = blacks = harp = names = null; low = from; high = to; strings = asStrings; spots = new Map(); order = []; lit.clear(); let x = 0; const list = []; for (let p = from; p <= to; p++) if (!isBlack(p)) list.push(p); wide = list.length;
    for (let p = from; p <= to; p++) { const dark = isBlack(p); if (dark && strings) continue; spots.set(p, { x: dark ? x - wide / 2 : x + .5 - wide / 2, dark, i: 0 }); order.push(p); if (!dark) x++; }
    if (strings) {
      const n = order.length, g = new T.PlaneGeometry(1, 1, 1, phone ? 40 : 64), tone = new Float32Array(n * 4), shake = new Float32Array(n * 2), kind = new Float32Array(n * 3); order.forEach((p, i) => { const s = spots.get(p), k = i / Math.max(1, n - 1); Object.assign(s, { i, tall: 13.2 - 6.6 * k ** .8 }); kind.set([s.x, s.tall, p % 12 === 0 ? 1 : p % 12 === 5 ? .5 : 0], i * 3); });
      for (const [name, data, size] of [["light", tone, 4], ["shake", shake, 2], ["kind", kind, 3]]) g.setAttribute(name, new T.InstancedBufferAttribute(data, size));
      const mesh = new T.InstancedMesh(g, new T.ShaderMaterial({ ...add, uniforms: { t: clock }, vertexShader: `attribute vec4 light; attribute vec2 shake; attribute vec3 kind; varying vec4 vL; varying vec2 u; varying float k; uniform float t; void main(){u=uv;vL=light;k=kind.z;float y=uv.y*kind.y,w=.34;float a=shake.x*(sin(uv.y*3.1416)*.8+sin(uv.y*6.2832+t*9.)*.25)*sin(t*(58.+shake.y*3.));gl_Position=projectionMatrix*modelViewMatrix*vec4(kind.x+(uv.x-.5)*w+a,y,0.,1.);}`,
        fragmentShader: `varying vec4 vL; varying vec2 u; varying float k; void main(){float d=abs(u.x-.5)*2.;vec3 base=mix(vec3(.45,.78,.92),k>.75?vec3(1.,.74,.32):vec3(.25,.62,1.),step(.25,k));float core=smoothstep(.17,.05,d),halo=exp(-d*d*9.);vec3 c=base*(core*.75+halo*.10)+vL.rgb*vL.a*(core*1.6+halo*.9);gl_FragColor=vec4(c*smoothstep(0.,.02,u.y)*smoothstep(1.,.985,u.y),1.);}` }), n); mesh.frustumCulled = false; stage.add(mesh); harp = { mesh, tone: g.attributes.light, shake: g.attributes.shake };
    } else {
      for (const dark of [false, true]) { const own = order.filter(p => isBlack(p) === dark); own.forEach((p, i) => { spots.get(p).i = i; }); const g = dark ? slab(.54, .62, 3.9) : slab(.94, .5, DEEP), mesh = new T.InstancedMesh(g, dark ? skin.black : skin.white, Math.max(1, own.length)); mesh.count = own.length; mesh.frustumCulled = false; g.setAttribute("light", new T.InstancedBufferAttribute(new Float32Array(Math.max(1, own.length) * 4), 4)); stage.add(mesh); if (dark) blacks = mesh; else whites = mesh; for (const p of own) place(p, 0); }
    }
    if (showNames) stage.add(names = label()); size(); dirty = true;
  }
  function place(p, press) { const s = spots.get(p); if (!s || strings) return; dummy.makeRotationX(press * .035).setPosition(s.x, s.dark ? .42 : 0, 0); const mesh = s.dark ? blacks : whites; mesh.setMatrixAt(s.i, dummy); mesh.instanceMatrix.needsUpdate = true; }
  const light = p => { if (!lit.has(p)) lit.set(p, { glow: 0, tint: TINTS.mine, hold: false, press: 0, shake: 0, next: false }); return lit.get(p); };

  // --- The edge the light rises from, a gold rail.
  const rail = new T.Mesh(new T.CylinderGeometry(.09, .09, 1, 20), new T.MeshPhysicalMaterial({ color: "#d3a95c", roughness: .25, metalness: 1, envMapIntensity: 1.6 })); rail.rotation.z = Math.PI / 2; rail.position.set(0, .1, -.14); scene.add(rail);

  // --- Notes as bars of light.
  const bars = []; const quad = new T.PlaneGeometry(1, 1), barAt = new T.InstancedBufferAttribute(new Float32Array(BARS * 4), 4), barTint = new T.InstancedBufferAttribute(new Float32Array(BARS * 4), 4); quad.setAttribute("at", barAt); quad.setAttribute("tint", barTint);
  const glows = new T.InstancedMesh(quad, new T.ShaderMaterial({ ...add, side: 2, uniforms: { tall: { value: TALL } }, vertexShader: "attribute vec4 at, tint; varying vec2 p, b; varying vec4 c; varying float y; void main(){float m=.62;b=vec2(at.y*.5,(at.w-at.z)*.5);p=(uv-.5)*2.*(b+m);y=mix(at.z-m,at.w+m,uv.y);c=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(at.x+p.x,y,0.,1.);}",
    fragmentShader: "varying vec2 p, b; varying vec4 c; varying float y; uniform float tall; void main(){float r=min(.16,min(b.x,b.y));vec2 q=abs(p)-b+r;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r,inside=smoothstep(.03,-.03,d),rim=exp(-abs(d)*16.),halo=exp(-max(d,0.)*6.5)*(1.-inside);float edge=smoothstep(.62,.35,max(d,0.)),fade=smoothstep(tall,tall*.45,y)*smoothstep(-.12,.06,y);vec3 deep=c.rgb*c.rgb;vec3 k=deep*(inside*(.34+.22*smoothstep(-.5,.5,p.x/b.x*.5))+halo*.34*edge)+c.rgb*rim*.62+vec3(rim*rim*.16);gl_FragColor=vec4(k*c.a*fade,1.);}" }), BARS); glows.frustumCulled = false; glows.position.z = -.12; scene.add(glows);
  /** A bar that grows out of a key while it sounds. */
  function rise(p, tint) { const bar = { p, tint, from: 0, to: 0, held: true }; bars.push(bar); if (bars.length > BARS) bars.shift(); dirty = true; return bar; }
  /** Bars that come down: [{ pitch, y0, y1, tint, dim }], set anew for every picture. */
  let falling = []; function fall(list) { falling = list; dirty = true; }

  // --- Sparks where a note begins.
  const spark = { at: new Float32Array(SPARKS * 3), way: new Float32Array(SPARKS * 3), tint: new Float32Array(SPARKS * 4), left: new Float32Array(SPARKS), next: 0, any: 0 }, dust = new T.BufferGeometry(); dust.setAttribute("position", new T.BufferAttribute(spark.at, 3)); dust.setAttribute("tint", new T.BufferAttribute(spark.tint, 4));
  const dots = new T.Points(dust, new T.ShaderMaterial({ ...add, uniforms: { px: { value: 1 } }, vertexShader: "attribute vec4 tint; varying vec4 c; uniform float px; void main(){c=tint;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=px*(1.+tint.a*2.2)/-p.z;}", fragmentShader: "varying vec4 c; void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4((c.rgb+.25)*c.a*(exp(-d*d*5.)-.007),1.);}" })); dots.frustumCulled = false; scene.add(dots);
  function burst(x, y, z, tint, much) { for (let k = 0; k < much; k++) { const i = spark.next = (spark.next + 1) % SPARKS, a = chance() * 6.283, v = .6 + chance() * 2.2; spark.at.set([x + (chance() - .5) * .5, y, z], i * 3); spark.way.set([Math.cos(a) * v * .7, 1.6 + chance() * 4.4, Math.sin(a) * v * .4 + .4], i * 3); spark.tint.set([...tint, 1], i * 4); spark.left[i] = .5 + chance() * .9; } spark.any = 1.5; }

  // --- What the view calls.
  function strike(p, tint, { force = .7, quietly = false } = {}) { const s = spots.get(p); if (!s) return null; const l = light(p); Object.assign(l, { glow: 1, tint, hold: true, shake: .09 + force * .12 }); if (motion() && !quietly) burst(s.x, strings ? s.tall * (.35 + chance() * .3) : .2, 0, tint, phone ? 7 : 12); sky.material.uniforms.beat.value = Math.min(1, sky.material.uniforms.beat.value + .25 * force); return strings ? (dirty = true, null) : rise(p, tint); }
  function release(p, bar) { const l = lit.get(p); if (l) l.hold = false; if (bar) bar.held = false; dirty = true; }
  function hint(list) { for (const l of lit.values()) l.next = false; for (const p of list) if (spots.has(p)) { const l = light(p); l.next = true; if (!l.hold && l.glow < .1) l.tint = TINTS.next; } dirty = true; }

  let dirty = true, last = 0, composer = null, bloom = null, width = 1, height = 1; if (!phone) { composer = new T.EffectComposer(renderer); composer.addPass(new T.RenderPass(scene, camera)); bloom = new T.UnrealBloomPass(new T.Vector2(256, 256), .3, .5, .7); composer.addPass(bloom); composer.addPass(new T.OutputPass()); }
  /** The keys fill the width. `room` is how much of the height stays free below them. */
  function size(nextWidth = canvas.clientWidth, nextHeight = canvas.clientHeight, free = raised, sharpness = sharp) {
    raised = free; sharp = sharpness; if (!nextWidth || !nextHeight) return; width = nextWidth; height = nextHeight; const px = sharp * pixelsFor(phone, 1.5); renderer.setPixelRatio(px); renderer.setSize(width, height, false); composer?.setPixelRatio(px); composer?.setSize(width, height); dots.material.uniforms.px.value = 26 * px * (phone ? .8 : 1);
    const aspect = width / height, half = Math.tan(camera.fov * Math.PI / 360), look = strings ? .16 : .42, front = strings ? 1.6 : DEEP, over = strings ? 1.12 : 1.04, near = wide * over / 2 / (half * aspect); camera.aspect = sky.material.uniforms.wide.value = aspect; const far = Math.max(near + front * Math.cos(look), strings ? 13.4 / (2 * half) * 1.25 : 11); rail.scale.y = wide + .3;
    // The front edge of the keys sits at `foot` of the height, seen from slightly above.
    const eye = new T.Vector3(0, Math.sin(look) * far + (strings ? 3 : 0), Math.cos(look) * far), foot = free || .16; camera.position.copy(eye); let a = -1.2, b = 1.2; const edge = new T.Vector3(); for (let i = 0; i < 24; i++) { const mid = (a + b) / 2; camera.lookAt(0, eye.y + Math.tan(mid) * far, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); if (edge.set(0, 0, front).project(camera).y > foot * 2 - 1) a = mid; else b = mid; } dirty = true;
  }
  /** The pitch under a point of the canvas, how hard it is touched, or null. */
  const ray = new T.Vector3(); function pick(x, y) {
    ray.set(x / width * 2 - 1, 1 - y / height * 2, .5).unproject(camera).sub(camera.position).normalize(); const on = (axis, level) => { const t = (level - camera.position[axis]) / ray[axis]; return t > 0 ? { x: camera.position.x + ray.x * t, y: camera.position.y + ray.y * t, z: camera.position.z + ray.z * t } : null; };
    if (strings) { const at = on("z", 0); if (!at || at.y < -1.4) return null; const p = order.filter(p => Math.abs(spots.get(p).x - at.x) < .5 && at.y < spots.get(p).tall + 1)[0]; return p === undefined ? null : { pitch: p, force: .7, x: at.x }; }
    const top = on("y", .42); if (top && top.z > -.1 && top.z < 3.95) { const p = order.find(p => spots.get(p).dark && Math.abs(spots.get(p).x - top.x) < .31); if (p !== undefined) return { pitch: p, force: .5 + .45 * Math.max(0, top.z / 3.9) }; }
    const at = on("y", 0); if (!at || at.z < -.4 || at.z > DEEP + .7) return null; const p = order.find(p => !spots.get(p).dark && Math.abs(spots.get(p).x - at.x) <= .5); return p === undefined ? null : { pitch: p, force: .5 + .45 * Math.min(1, Math.max(0, at.z / DEEP)) };
  }
  function draw(now) {
    const dt = Math.min(.05, last ? (now - last) / 1000 : .016), alive = motion(); last = now; let busy = false; clock.value += alive ? dt : 0;
    for (const [p, l] of lit) { const want = l.hold ? .85 : l.next ? .42 + .2 * (alive ? Math.sin(clock.value * 5) : 0) : 0; l.glow += (want - l.glow) * Math.min(1, dt * (l.hold ? 9 : 4.5)); l.press += ((l.hold ? 1 : 0) - l.press) * Math.min(1, dt * 26); l.shake *= Math.exp(-dt * (l.hold ? 1.3 : 2.2)); const s = spots.get(p); if (!s) continue; const attr = strings ? harp.tone : (s.dark ? blacks : whites).geometry.attributes.light; attr.setXYZW(s.i, ...l.tint, l.glow); attr.needsUpdate = true; if (strings) { harp.shake.setXY(s.i, alive ? l.shake : 0, (p - low) % 7); harp.shake.needsUpdate = true; } else place(p, l.press); if (l.glow > .004 || l.press > .01 || l.shake > .002) busy = true; else if (!l.hold && !l.next) lit.delete(p); }
    let n = 0; const put = (p, y0, y1, tint, much) => { const s = spots.get(p); if (!s || n >= BARS || y0 > TALL || y1 < -.2) return; const y = Math.max(-.1, y0); barAt.setXYZW(n, s.x, s.dark ? .5 : .82, y, Math.max(y + .1, y1)); barTint.setXYZW(n, ...tint, much); n++; };
    for (let i = bars.length - 1; i >= 0; i--) { const b = bars[i]; b.to += dt * PACE; if (!b.held) b.from += dt * PACE; if (b.from > TALL) { bars.splice(i, 1); continue; } put(b.p, b.from, b.to, b.tint, .95); busy = true; }
    for (const f of falling) { put(f.pitch, f.y0, f.y1, f.tint, f.much ?? .9); } glows.count = n; barAt.needsUpdate = barTint.needsUpdate = true;
    if (spark.any > 0) { spark.any -= dt; for (let i = 0; i < SPARKS; i++) { if (spark.left[i] <= 0) { spark.tint[i * 4 + 3] = 0; continue; } spark.left[i] -= dt; spark.way[i * 3 + 1] -= dt * 5.5; for (let k = 0; k < 3; k++) spark.at[i * 3 + k] += spark.way[i * 3 + k] * dt; spark.tint[i * 4 + 3] = Math.min(1, spark.left[i] * 1.8); } dust.attributes.position.needsUpdate = dust.attributes.tint.needsUpdate = true; busy = true; }
    sky.material.uniforms.beat.value *= Math.exp(-dt * 2.2);
    if (phone) plainSurfaces(stage); const go = busy || alive && !phone; if (go || dirty) { if (composer) composer.render(dt); else renderer.render(scene, camera); } dirty = false; return go;
  }
  return Object.freeze({ dispose() { composer?.dispose(); renderer.dispose(); }, lay, strike, release, hint, fall, pick, size, draw, PACE, TALL, sweep() { bars.length = 0; falling = []; for (const l of lit.values()) Object.assign(l, { hold: false, next: false }); dirty = true; }, touch() { dirty = true; }, get range() { return [low, high]; }, screenOf(p) { const s = spots.get(p); if (!s) return null; const v = new T.Vector3(s.x, strings ? 2.5 : s.dark ? .42 : 0, strings ? 0 : s.dark ? 2.8 : 5).project(camera); return { x: (v.x + 1) / 2 * width, y: (1 - v.y) / 2 * height }; } });
}
