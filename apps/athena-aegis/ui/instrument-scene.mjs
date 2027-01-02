/**
 * PLAY-1: draws the Instruments view with three.js (MIT): a piano's ivory and
 * ebony, a harp in its gold frame, a xylophone's bars, or keys cut from what a
 * guitar, a flute or a cello is made of, and every note as a bar of light that
 * rises from them or comes down to them. It decides nothing: the view says what sounds.
 */
import { isBlack, noteName } from "./instrument-source.mjs";
import { pixelsFor, plainSurfaces } from "./light.mjs";
import { carve, finishing, hall, mirror, mirrored } from "./stage-kit.mjs";

const TALL = 15, PACE = 3.4, BARS = 260, SPARKS = 700, DEEP = 6.2;
export const TINTS = Object.freeze({ mine: [.30, .86, 1], hers: [1, .76, .36], next: [1, .84, .5], soft: [.80, .60, .30], pads: [[.35, .9, 1], [.3, .75, 1], [.42, 1, .85], [.55, 1, .6], [.95, .95, .5], [1, .78, .36], [1, .62, .42], [1, .55, .6]] });

/** What the keys are made of. Colours of the long and the short ones, how much
 *  wood grain they show, how rough and how metallic they are. */
export const FINISH = Object.freeze({
  piano: { long: [.80, .785, .745], short: [.010, .011, .014], grain: 0, rough: .26, metal: 0, dark: "#253a4e", home: "#8a5a0c", box: "#05070c" },
  guitar: { long: [.66, .40, .165], short: [.055, .020, .012], grain: 1, rough: .30, metal: 0, dark: "#2a1405", home: "#fff0cf", box: "#3b1a0a" },
  cello: { long: [.40, .115, .035], short: [.012, .010, .010], grain: 1, rough: .22, metal: 0, dark: "#ffe9cc", home: "#ffd98f", box: "#35090a" },
  flute: { long: [.74, .78, .82], short: [.86, .60, .26], grain: 0, rough: .20, metal: 1, dark: "#1c3044", home: "#7a4d05", box: "#0c2760" },
  xylophone: { long: [.33, .105, .055], short: [.24, .070, .040], grain: 1.5, rough: .30, metal: 0, dark: "#ffe9cc", home: "#ffd98f", box: "#3b1a0a" },
});

export async function createInstrumentScene(canvas, { phone, motion = () => true }) {
  const T = await import("./vendor/three/three-pulse.min.js"), renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }), scene = new T.Scene(), camera = new T.PerspectiveCamera(36, 1, .1, 400);
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1; scene.background = new T.Color("#03070e"); scene.environment = await hall(T, renderer); scene.environmentIntensity = .42; const night = await hall(T, renderer, { warm: .12, cool: 1.5 }); // black lacquer mirrors only the cool lamps: the gold ones make it look brown
  const sun = new T.DirectionalLight("#fff0d6", 1.5), rim = new T.DirectionalLight("#5f8cff", .5); sun.position.set(-9, 17, 5); rim.position.set(6, 9, -12); scene.add(sun, sun.target, rim);
  if (!phone) { renderer.shadowMap.enabled = true; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 3; sun.shadow.normalBias = .03; sun.shadow.camera.near = 1; sun.shadow.camera.far = 60; }
  let seed = 11; const chance = () => (seed = seed * 48271 % 2147483647) / 2147483647, clock = { value: 0 }, add = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };

  // --- The sky behind: a band of soft light and stars, until the stage is there.
  let far = null, gone = false; { const look = new Image(), upright = canvas.clientWidth < canvas.clientHeight * .8; look.onload = () => { if (gone) return; const map = new T.CanvasTexture(look); map.colorSpace = T.SRGBColorSpace; const own = sky.material.uniforms; own.pic.value = map; own.shape.value = look.width / look.height; own.has.value = 1; if (far) far.visible = false; dirty = true; }; look.src = new URL(`./assets/halls/concert${upright ? "-tall" : ""}.webp`, import.meta.url).href; }
  const sky = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthWrite: false, uniforms: { t: clock, beat: { value: 0 }, wide: { value: 1.7 }, pic: { value: null }, has: { value: 0 }, shape: { value: 1.667 }, lift: { value: 0 } }, depthTest: false, vertexShader: "varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,1.,1.);}",
    fragmentShader: `varying vec2 u; uniform sampler2D pic; uniform float t, beat, wide, has, shape, lift; float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float c(vec2 p){float s=0.,a=.5;for(int i=0;i<${phone ? 2 : 4};i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
     void main(){vec2 p=(u-.5)*vec2(wide*5.,5.);float d=c(p*1.1+vec2(t*.012,0.)+c(p*.8-t*.01)),off=(p.y+p.x*.16-.55)*1.05,band=exp(-off*off);vec3 k=vec3(.007,.016,.050)+band*d*d*(vec3(.035,.105,.40)+vec3(.34,.19,.05)*smoothstep(.42,.80,c(p*1.7+3.))) * (1.+beat*.9);
      // STAGE-3D-1: the marble stage by the sea, cut to the window. Its lamps burn a little brighter with every note.
      if(has>0.){vec2 q=(u-.5)*vec2(min(1.,wide/shape),min(1.,shape/wide))*.92+.5;q.y=clamp(q.y-lift,.002,.998);vec3 s=texture2D(pic,q).rgb;float warm=smoothstep(.02,.30,s.r-s.b*.8);s*=mix(vec3(.50,.58,.72),vec3(.86,.80,.74),warm)*(1.+beat*(.12+warm*.7));s/=1.+.55*max(s.r,max(s.g,s.b));s*=(1.-.45*smoothstep(.30,.0,u.y))*(1.-.55*smoothstep(.72,.94,u.y));k=mix(k,s,has);}
      gl_FragColor=vec4(k,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
     }` })); sky.frustumCulled = false; sky.renderOrder = -2; scene.add(sky);
  { const n = 1100, at = new Float32Array(n * 3), look = new Float32Array(n * 2); for (let i = 0; i < n; i++) { at.set([(chance() - .5) * 190, (chance() - .5) * 130 - 6, -44 + chance() * 12], i * 3); look.set([.25 + chance() ** 4, chance() * 6.3], i * 2); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(at, 3)); g.setAttribute("look", new T.BufferAttribute(look, 2)); scene.add(far = new T.Points(g, new T.ShaderMaterial({ ...add, uniforms: { t: clock, px: { value: phone ? 2 : 1.6 } }, vertexShader: "attribute vec2 look; varying float a; uniform float t, px; void main(){a=look.x*(.75+.25*sin(t*.8+look.y));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=px*(1.+look.x*2.);}", fragmentShader: "varying float a; void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.75,.88,1.)*a*smoothstep(1.,.1,d),1.);}" }))); }

  // --- What is played: keys or strings, each with its own light.
  const stage = new T.Group(), dummy = new T.Matrix4(); scene.add(stage); let sharp = 1, low = 48, high = 72, strings = false, spots = new Map(), order = [], whites = null, blacks = null, harp = null, names = null, wide = 15, raised = false, above = 96, made = FINISH.piano, bars3 = false;
  const lit = new Map();   // pitch → { glow, tint, hold, press }
  // Keys: their own stuff, lit from inside by the note that sounds.
  const stuff = { uLong: { value: new T.Vector3() }, uShort: { value: new T.Vector3() }, uGrain: { value: 0 }, uRough: { value: .3 }, uMetal: { value: 0 }, uDeep: { value: DEEP } };
  const keyed = (material, isDark) => { material.onBeforeCompile = s => { Object.assign(s.uniforms, stuff); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 light; varying vec4 vL; varying vec3 vP; varying float vOwn;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvL=light; vP=position; vOwn=instanceMatrix[3].x;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec4 vL; varying vec3 vP; varying float vOwn; uniform vec3 uLong,uShort; uniform float uGrain,uRough,uMetal,uDeep; float kh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);} float kn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(kh(i),kh(i+vec2(1,0)),f.x),mix(kh(i+vec2(0,1)),kh(i+vec2(1,1)),f.x),f.y);}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n vec3 own=${isDark ? "uShort" : "uLong"}; float tone=1.; if(uGrain>0.){ float a=vOwn*7.31; float ring=vP.x*9.+vP.y*4.+kn(vec2(vP.z*.55+a,vP.x*2.+a))*3.2; tone=mix(1.,.62+.5*smoothstep(.1,.9,kn(vec2(ring*1.7,vP.z*.35+a)))+.16*(kn(vec2(vP.x*70.+a,vP.z*2.4))-.5),min(1.,uGrain)); tone*=.88+.24*kh(vec2(a,3.)); } diffuseColor.rgb=own*tone; float glow=vL.a; diffuseColor.rgb=mix(diffuseColor.rgb,vL.rgb*(.25+.75*diffuseColor.rgb),glow*.55);`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\nroughnessFactor=uRough*(uGrain>0.?1.25-.4*tone:${isDark ? ".62" : "1."});`).replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor=uMetal;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n float along=clamp(vP.z/${isDark ? "3.9" : "uDeep"},0.,1.), edge=smoothstep(.55,1.,abs(vP.x)/${isDark ? ".27" : ".46"}); totalEmissiveRadiance+=vL.rgb*vL.rgb*vL.a*(mix(.95,.16,along)+edge*.45);`); }; material.customProgramCacheKey = () => isDark ? "short key" : "long key"; return material; };
  const slab = (w, h, d) => { const r = .07, shape = new T.Shape([[-w / 2 + r, 0], [w / 2 - r, 0], [w / 2 - r, d], [-w / 2 + r, d]].map(([x, y]) => new T.Vector2(x, y))), g = new T.ExtrudeGeometry(shape, { depth: h - r * 2, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 2 }); g.rotateX(Math.PI / 2); g.translate(0, -r, 0); return g; };
  const skin = { white: keyed(new T.MeshPhysicalMaterial({ clearcoat: .7, clearcoatRoughness: .1 }), false), black: keyed(new T.MeshPhysicalMaterial({ envMap: night, specularIntensity: .5, specularColor: "#b9cbe0", envMapIntensity: .3 }), true) };
  // One material for the names of the keys: letting it go would throw its shader away.
  const ink = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: null } }, vertexShader: "varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying vec2 u; uniform sampler2D map; void main(){gl_FragColor=texture2D(map,u);\n#include <colorspace_fragment>\n}" });
  const drop = mesh => { stage.remove(mesh); mesh.geometry.dispose(); if (mesh.material === ink) ink.uniforms.map.value.dispose(); };
  function label() {
    const w = 2048, sheet = document.createElement("canvas"); sheet.width = w; sheet.height = 160; const pen = sheet.getContext("2d"); pen.textAlign = "center"; pen.textBaseline = "middle"; const size = Math.min(124, w / wide * .56); pen.font = `600 ${size}px "DM Sans", sans-serif`;
    for (const p of order) if (!isBlack(p)) { pen.fillStyle = strings ? (p % 12 === 0 ? "#ffd98f" : "#cfe0ff") : p % 12 === 0 ? made.home : made.dark; pen.fillText(noteName(p), (spots.get(p).x + wide / 2) / wide * w, 82); }
    const map = new T.CanvasTexture(sheet); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; ink.uniforms.map.value = map; const mesh = new T.Mesh(new T.PlaneGeometry(wide, wide * 160 / w), ink); if (strings) mesh.position.set(0, -.74, .56); else { mesh.rotation.x = -Math.PI / 2; mesh.position.set(0, .012, bars3 ? 2.1 : DEEP - .62); } return mesh;
  }
  /** Lay out every pitch from `from` to `to` as keys, or only the white notes as strings. */
  function lay(from, to, { asStrings = false, showNames = true, kind = "piano" } = {}) {
    made = FINISH[kind] ?? FINISH.piano; bars3 = kind === "xylophone"; stuff.uLong.value.set(...made.long); stuff.uShort.value.set(...made.short); stuff.uGrain.value = made.grain; stuff.uRough.value = made.rough; stuff.uMetal.value = made.metal;
    for (const mesh of [whites, blacks, harp?.mesh, names]) if (mesh) drop(mesh); whites = blacks = harp = names = null; low = from; high = to; strings = asStrings; spots = new Map(); order = []; lit.clear(); let x = 0; const list = []; for (let p = from; p <= to; p++) if (!isBlack(p)) list.push(p); wide = list.length;
    for (let p = from; p <= to; p++) { const dark = isBlack(p); if (dark && strings) continue; spots.set(p, { x: dark ? x - wide / 2 : x + .5 - wide / 2, dark, i: 0 }); order.push(p); if (!dark) x++; }
    if (strings) {
      const n = order.length, g = new T.PlaneGeometry(1, 1, 1, phone ? 40 : 64), tone = new Float32Array(n * 4), shake = new Float32Array(n * 2), kind = new Float32Array(n * 3); order.forEach((p, i) => { const s = spots.get(p), k = i / Math.max(1, n - 1); Object.assign(s, { i, tall: 13.2 - 6.6 * k ** .8 }); kind.set([s.x, s.tall, p % 12 === 0 ? 1 : p % 12 === 5 ? .5 : 0], i * 3); });
      for (const [name, data, size] of [["light", tone, 4], ["shake", shake, 2], ["kind", kind, 3]]) g.setAttribute(name, new T.InstancedBufferAttribute(data, size));
      const mesh = new T.InstancedMesh(g, new T.ShaderMaterial({ ...add, uniforms: { t: clock }, vertexShader: `attribute vec4 light; attribute vec2 shake; attribute vec3 kind; varying vec4 vL; varying vec2 u; varying float k; uniform float t; void main(){u=uv;vL=light;k=kind.z;float y=uv.y*kind.y,w=.34;float a=shake.x*(sin(uv.y*3.1416)*.8+sin(uv.y*6.2832+t*9.)*.25)*sin(t*(58.+shake.y*3.));gl_Position=projectionMatrix*modelViewMatrix*vec4(kind.x+(uv.x-.5)*w+a,y,0.,1.);}`,
        fragmentShader: `varying vec4 vL; varying vec2 u; varying float k; void main(){float d=abs(u.x-.5)*2.;vec3 base=mix(vec3(.62,.76,1.),k>.75?vec3(1.,.74,.32):vec3(.25,.62,1.),step(.25,k));float core=smoothstep(.17,.05,d),halo=exp(-d*d*9.);vec3 c=base*(core*.75+halo*.10)+vL.rgb*vL.a*(core*1.6+halo*.9);gl_FragColor=vec4(c*smoothstep(0.,.02,u.y)*smoothstep(1.,.985,u.y),1.);}` }), n); mesh.frustumCulled = false; stage.add(mesh); harp = { mesh, tone: g.attributes.light, shake: g.attributes.shake };
    } else {
      for (const dark of [false, true]) { const own = order.filter(p => isBlack(p) === dark); own.forEach((p, i) => { spots.get(p).i = i; }); const g = dark ? slab(bars3 ? .8 : .54, bars3 ? .34 : .62, 3.9) : slab(bars3 ? .84 : .945, bars3 ? .34 : .5, DEEP), mesh = new T.InstancedMesh(g, dark ? skin.black : skin.white, Math.max(1, own.length)); mesh.count = own.length; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; g.setAttribute("light", new T.InstancedBufferAttribute(new Float32Array(Math.max(1, own.length) * 4), 4)); stage.add(mesh); if (dark) blacks = mesh; else whites = mesh; for (const p of own) place(p, 0); }
    }
    if (showNames) stage.add(names = label()); furnish(kind);
    // PLAIN-FIRST-1: before anything is prepared. Switched in the first picture, every surface was made twice, the second time with the screen standing still.
    if (phone) { plainSurfaces(stage); plainSurfaces(frame); } size(); dirty = true;
  }
  /** How long a xylophone's bar is: the lower the note, the longer. */
  const long = p => 1 - .45 * (p - low) / Math.max(1, high - low);
  function place(p, press) { const s = spots.get(p); if (!s || strings) return; if (bars3) dummy.makeScale(1, 1, long(p)).setPosition(s.x, (s.dark ? .3 : 0) - press * .07, s.dark ? -.35 - 3.9 * long(p) : 0); else dummy.makeRotationX(press * .035).setPosition(s.x, s.dark ? .42 : 0, 0); const mesh = s.dark ? blacks : whites; mesh.setMatrixAt(s.i, dummy); mesh.instanceMatrix.needsUpdate = true; }
  const light = p => { if (!lit.has(p)) lit.set(p, { glow: 0, tint: TINTS.mine, hold: false, press: 0, shake: 0, next: false }); return lit.get(p); };

  // --- What holds the keys or the strings: a lacquered piano case whose
  // board mirrors the keys, a harp's gold frame, or a xylophone's rails.
  const gold = new T.MeshPhysicalMaterial({ color: "#dba95a", roughness: .2, metalness: 1, envMapIntensity: 1.7 }), lacquer = new T.MeshPhysicalMaterial({ envMap: night, color: "#04060a", roughness: .3, specularIntensity: .5, envMapIntensity: .3 }), lapis = carve(T, new T.MeshPhysicalMaterial({ clearcoat: phone ? 0 : 1, clearcoatRoughness: .08 }), { phone, kind: 2, grain: .55 }), felt = new T.MeshPhysicalMaterial({ color: "#0d2a63", roughness: 1, envMapIntensity: .2 });
  const rail = new T.Mesh(new T.CylinderGeometry(.09, .09, 1, 24), gold); rail.rotation.z = Math.PI / 2; rail.position.set(0, .1, -.14); scene.add(rail); const frame = new T.Group(); scene.add(frame);
  const BOARD = 2.5, TILT = .16, glass = phone ? null : mirror(T, { renderer, scene, camera, hide: [frame, sky, rail], on: [0, 0, -.36], out: [0, TILT, 1] }), boardSkin = new T.MeshPhysicalMaterial({ envMap: night, color: "#04060a", roughness: .3, specularIntensity: .4, envMapIntensity: .16 }); if (glass) mirrored(boardSkin, glass, { strength: .62, blur: .4 });
  function nameplate() { const c = document.createElement("canvas"); c.width = 1024; c.height = 160; const pen = c.getContext("2d"); pen.textAlign = "center"; pen.textBaseline = "middle"; pen.font = '500 104px Cinzel, Georgia, serif'; if ("letterSpacing" in pen) pen.letterSpacing = "26px"; pen.fillStyle = "#fff"; pen.fillText("ATHENA", 525, 86); const map = new T.CanvasTexture(c); map.anisotropy = 8; return new T.Mesh(new T.PlaneGeometry(5.4, .84), new T.MeshPhysicalMaterial({ color: "#e2b062", alphaMap: map, transparent: true, roughness: .25, metalness: 1, envMapIntensity: 1.8, emissive: "#6b4a1a", emissiveIntensity: .35 })); }
  const block = (w, h, d, x, y, z, skin) => { const mesh = new T.Mesh(slab(w, h, d), skin); mesh.position.set(x, y + h, z); mesh.receiveShadow = true; frame.add(mesh); return mesh; };
  const tube = (points, r, skin = gold) => { const mesh = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(([x, y, z = 0]) => new T.Vector3(x, y, z))), 160, r, 20), skin); frame.add(mesh); return mesh; };
  const wax = new T.MeshPhysicalMaterial({ color: "#f6ead0", roughness: .6, emissive: "#ff9a3c", emissiveIntensity: .35 }), fire = new T.ShaderMaterial({ ...add, vertexShader: "varying vec2 p; void main(){p=(uv-.5)*2.;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);gl_Position=projectionMatrix*(c+vec4(position.xy,0.,0.));}", fragmentShader: "varying vec2 p; void main(){float d=length(p),y=p.y*2.6+.35,w=.17*(1.-smoothstep(-.1,1.,y))*smoothstep(-.42,-.05,y)+.001,flame=smoothstep(w,w*.35,abs(p.x))*step(-.42,y)*step(y,1.);vec3 k=vec3(1.,.50,.16)*exp(-d*d*7.)*.55+vec3(1.,.80,.44)*flame*1.5;gl_FragColor=vec4(k*smoothstep(1.,.7,d),1.);}" });
  /** A candle on a golden arm that grows out of the board. */
  function candle(x, y) {
    const z = -.36 - y * TILT; tube([[x, y - .25, z], [x, y - .42, z + .32], [x, y - .30, z + .62], [x, y - .02, z + .66]], .032); const turned = (points, skin, up) => { const mesh = new T.Mesh(new T.LatheGeometry(points.map(([r, h]) => new T.Vector2(r, h)), 32), skin); mesh.position.set(x, up, z + .66); frame.add(mesh); };
    turned([[0, 0], [.07, 0], [.20, .06], [.22, .09], [.10, .09], [.10, .20], [0, .20]], gold, y - .04); turned([[0, 0], [.07, 0], [.07, .62], [.05, .65], [0, .65]], wax, y + .12); const flame = new T.Mesh(new T.PlaneGeometry(2.1, 2.1), fire); flame.position.set(x, y + .98, z + .66); frame.add(flame);
  }
  function furnish(kind) {
    for (const mesh of [...frame.children]) { frame.remove(mesh); mesh.geometry.dispose(); mesh.material.alphaMap?.dispose(); } rail.visible = !strings && !bars3; const side = wide / 2;
    if (!phone) { Object.assign(sun.shadow.camera, { left: -side - 2, right: side + 2, top: 9, bottom: -9 }); sun.shadow.camera.updateProjectionMatrix(); }
    if (strings) {
      const ends = order.map(p => { const { x, tall } = spots.get(p); return [x, tall + .3]; }), [[x0, y0]] = ends, [x1, y1] = ends.at(-1);
      // HARP-3D-1: a fluted column with a capital, a neck that grows thinner, a tuning pin over every string, all standing on a box of lapis.
      const column = x0 - 1.42, top = y0 + .1, lathe = (points, x, y) => { const mesh = new T.Mesh(new T.LatheGeometry(points.map(([r, h]) => new T.Vector2(r, h)), 48), gold); mesh.position.set(x, y, 0); frame.add(mesh); return mesh; };
      const shaft = new T.Mesh(new T.CylinderGeometry(.24, .32, top - 1.1, 96, 1), gold), at = shaft.geometry.attributes.position; for (let i = 0; i < at.count; i++) { const x = at.getX(i), z = at.getZ(i), dip = 1 - .09 * (.5 + .5 * Math.cos(Math.atan2(z, x) * 14)); at.setX(i, x * dip); at.setZ(i, z * dip); } shaft.geometry.computeVertexNormals(); shaft.position.set(column, (top - 1.1) / 2 + .62, 0); frame.add(shaft);
      lathe([[0, 0], [.62, 0], [.62, .14], [.5, .2], [.5, .28], [.56, .36], [.5, .44], [.38, .5], [.42, .58], [.34, .66], [0, .66]], column, 0); lathe([[0, 0], [.27, 0], [.34, .08], [.27, .16], [.3, .24], [.52, .5], [.56, .58], [.56, .68], [.4, .74], [.24, .8], [0, .8]], column, top - .52);
      const slim = (mesh, from, to) => { const line = mesh.geometry.parameters.path, spot = mesh.geometry.attributes.position, round = mesh.geometry.parameters.radialSegments + 1, rows = spot.count / round, c = new T.Vector3(); for (let i = 0; i < rows; i++) { line.getPointAt(i / (rows - 1), c); const k = from + (to - from) * i / (rows - 1); for (let j = i * round; j < (i + 1) * round; j++) spot.setXYZ(j, c.x + (spot.getX(j) - c.x) * k, c.y + (spot.getY(j) - c.y) * k * 1.25, c.z + (spot.getZ(j) - c.z) * k); } return mesh; };
      slim(tube([[column, top + .24], [x0 - .75, y0 + 1.02], [x0 - .1, y0 + .62], ...ends.filter((_, i) => i && i % 3 === 0), [x1 + .5, y1 + .1], [x1 + .92, y1 - .5], [x1 + .9, y1 * .5], [x1 + .82, .1]], .22), 1.35, .8);
      const curl = Array.from({ length: 34 }, (_, i) => { const a = 1.2 + i * .34, r = .66 * (1 - i / 42); return [column - .12 + Math.cos(a) * r, top + .9 + Math.sin(a) * r]; }); slim(tube(curl, .15), 1, .55); { const [x, y] = curl.at(-1), pearl = new T.Mesh(new T.SphereGeometry(.17, 24, 16), gold); pearl.position.set(x, y, 0); frame.add(pearl); }
      for (const [x, y] of ends) { const pin = new T.Mesh(new T.SphereGeometry(.1, 16, 12), gold); pin.position.set(x, y - .02, .22); frame.add(pin); }
      const middle = (column + x1 + .82) / 2, across = x1 + .82 - column + 1.5, box = block(across, .26, 1.1, middle, -.3, -.55, lapis); box.receiveShadow = false; tube([[middle - across / 2, -.02, .55], [middle, -.02, .55], [middle + across / 2, -.02, .55]], .055); tube([[middle - across / 2, -.3, .55], [middle, -.3, .55], [middle + across / 2, -.3, .55]], .055);
      return;
    }
    if (bars3) { for (const [z, y] of [[1.15, -.42], [-1.35, -.14]]) tube([[-side - .6, y, z], [0, y, z], [side + .6, y, z * .92]], .09); tube([[-side - .6, -.42, DEEP - 1.2], [side + .6, -.42, DEEP * .55 - .7]], .09); for (const [x, z] of [[-side - .3, 1.15], [side + .3, 1.15], [-side - .3, -1.35], [side + .3, -1.35]]) tube([[x, -.3, z], [x * 1.01, -3, z - .1], [x * 1.03, -6.5, z]], .11); return; }
    for (const skin of [boardSkin, lacquer]) skin.color.set(made.box); const board = new T.Mesh(new T.PlaneGeometry(wide + 1.9, BOARD), boardSkin); board.position.set(0, BOARD / 2 - .1, -.36 - BOARD / 2 * TILT); board.rotation.x = -Math.atan(TILT); frame.add(board);
    const plate = nameplate(); plate.position.set(0, BOARD * .56, -.36 - BOARD * .56 * TILT + .03); plate.rotation.x = board.rotation.x; frame.add(plate);
    const lip = new T.Mesh(new T.CylinderGeometry(.045, .045, wide + 1.9, 16), gold); lip.rotation.z = Math.PI / 2; lip.position.set(0, BOARD - .1, -.36 - BOARD * TILT); frame.add(lip);
    // STAGE-3D-1: a golden inlay round the board and on the cheeks, and a candle at each end, the way old pianos had them.
    { const back = y => -.36 - y * TILT + .02, x = side + .62, low = .3, top = BOARD - .36; tube([[-x, low, back(low)], [0, low, back(low)], [x, low, back(low)]], .018); tube([[-x, top, back(top)], [0, top, back(top)], [x, top, back(top)]], .018); for (const s of [-1, 1]) tube([[s * x, low, back(low)], [s * x, (low + top) / 2, back((low + top) / 2)], [s * x, top, back(top)]], .018); }
    for (const s of [-1, 1]) { tube([[s * (side + .5), .62, .2], [s * (side + .5), .62, DEEP * .5], [s * (side + .5), .62, DEEP + .1]], .035); candle(s * Math.max(3.9, side - .9), 1.15); }
    const strip = new T.Mesh(new T.PlaneGeometry(wide, .2), felt); strip.rotation.x = -Math.PI / 2; strip.position.set(0, .02, -.26); frame.add(strip);
    for (const s of [-1, 1]) block(.9, 1.15, DEEP + .75, s * (side + .5), -.55, -.36, lacquer); block(wide + 1.9, .62, .5, 0, -.86, DEEP + .12, lacquer);
  }

  // --- Notes as bars of light.
  const bars = []; const quad = new T.PlaneGeometry(1, 1), barAt = new T.InstancedBufferAttribute(new Float32Array(BARS * 4), 4), barTint = new T.InstancedBufferAttribute(new Float32Array(BARS * 4), 4); quad.setAttribute("at", barAt); quad.setAttribute("tint", barTint);
  const glows = new T.InstancedMesh(quad, new T.ShaderMaterial({ ...add, side: 2, uniforms: { tall: { value: TALL } }, vertexShader: "attribute vec4 at, tint; varying vec2 p, b; varying vec4 c; varying float y; void main(){float m=.62;b=vec2(at.y*.5,(at.w-at.z)*.5);p=(uv-.5)*2.*(b+m);y=mix(at.z-m,at.w+m,uv.y);c=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(at.x+p.x,y,0.,1.);}",
    fragmentShader: "varying vec2 p, b; varying vec4 c; varying float y; uniform float tall; void main(){float r=min(.16,min(b.x,b.y));vec2 q=abs(p)-b+r;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r,inside=smoothstep(.03,-.03,d),rim=exp(-abs(d)*16.),halo=exp(-max(d,0.)*6.5)*(1.-inside);float edge=smoothstep(.62,.35,max(d,0.)),fade=smoothstep(tall,tall*.62,y)*smoothstep(-.12,.06,y);vec3 deep=c.rgb*c.rgb;vec3 k=deep*(inside*(.34+.22*smoothstep(-.5,.5,p.x/b.x*.5))+halo*.34*edge)+c.rgb*rim*.62+vec3(rim*rim*.16);gl_FragColor=vec4(k*c.a*fade,1.);}" }), BARS); glows.frustumCulled = false; glows.position.z = -.12; scene.add(glows);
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

  let dirty = true, last = 0, width = 1, height = 1; const finish = finishing(T, { renderer, scene, camera, phone, glow: [.3, .5, .95] });
  /** The keys fill the width. `room` is how much of the height stays free below them. */
  function size(nextWidth = canvas.clientWidth, nextHeight = canvas.clientHeight, free = raised, sharpness = sharp, top = above) {
    raised = free; sharp = sharpness; above = top; if (!nextWidth || !nextHeight) return; width = nextWidth; height = nextHeight; const px = sharp * pixelsFor(phone, 1.5); finish.size(width, height, px); glass?.size(width, height, px); dots.material.uniforms.px.value = 26 * px * (phone ? .8 : 1);
    const aspect = width / height, half = Math.tan(camera.fov * Math.PI / 360), look = strings ? .16 : .42, front = strings ? 1.6 : DEEP, over = strings ? (wide + 3.9) / wide : bars3 ? 1.06 : 1.13, near = wide * over / 2 / (half * aspect); camera.aspect = sky.material.uniforms.wide.value = aspect; sky.material.uniforms.lift.value = strings ? 0 : .06; const far = Math.max(near + front * Math.cos(look), strings ? 13.4 / (2 * half) * 1.25 : 11); rail.scale.y = wide;
    // The front edge of the keys sits at `foot` of the height, seen from slightly above.
    const eye = new T.Vector3(0, Math.sin(look) * far + (strings ? 3 : 0), Math.cos(look) * far), foot = free || .16; camera.position.copy(eye); let a = -1.2, b = 1.2; const edge = new T.Vector3(); for (let i = 0; i < 24; i++) { const mid = (a + b) / 2; camera.lookAt(0, eye.y + Math.tan(mid) * far, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); if (edge.set(0, 0, front).project(camera).y > foot * 2 - 1) a = mid; else b = mid; }
    // Bars of light end below the words at the top of the picture.
    for (let i = 0, low = 1, high = TALL; i < 20; i++) { const mid = (low + high) / 2; if (edge.set(0, mid, -.12).project(camera).y > 1 - 2 * top / height) high = mid; else low = mid; glows.material.uniforms.tall.value = mid; } dirty = true;
  }
  /** The pitch under a point of the canvas, how hard it is touched, or null. */
  const ray = new T.Vector3(); function pick(x, y) {
    ray.set(x / width * 2 - 1, 1 - y / height * 2, .5).unproject(camera).sub(camera.position).normalize(); const on = (axis, level) => { const t = (level - camera.position[axis]) / ray[axis]; return t > 0 ? { x: camera.position.x + ray.x * t, y: camera.position.y + ray.y * t, z: camera.position.z + ray.z * t } : null; };
    if (strings) { const at = on("z", 0); if (!at || at.y < -1.4) return null; const p = order.filter(p => Math.abs(spots.get(p).x - at.x) < .5 && at.y < spots.get(p).tall + 1)[0]; return p === undefined ? null : { pitch: p, force: .7, x: at.x }; }
    if (bars3) { const back = on("y", .3), front = on("y", 0), hit = (at, dark) => at && order.find(p => { const s = spots.get(p), deep = (dark ? 3.9 : DEEP) * long(p); return s.dark === dark && Math.abs(s.x - at.x) <= .5 && (dark ? at.z < -.3 && at.z > -.5 - deep : at.z > -.15 && at.z < deep + .5); }), p = hit(back, true) ?? hit(front, false); return p === undefined ? null : { pitch: p, force: .75 }; }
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
    const go = busy || alive && !phone; if (go || dirty) { if (!strings && !bars3) glass?.draw(sharp > .5); finish.render(dt); } dirty = false; return go;
  }
  lay(48, 72); await night.filtered; await finish.ready();
  return Object.freeze({ dispose() { gone = true; sky.material.uniforms.pic.value?.dispose(); glass?.dispose(); finish.dispose(); renderer.dispose(); }, lay, strike, release, hint, fall, pick, size, draw, PACE, TALL, sweep() { bars.length = 0; falling = []; for (const l of lit.values()) Object.assign(l, { hold: false, next: false }); dirty = true; }, touch() { dirty = true; }, get range() { return [low, high]; }, screenOf(p) { const s = spots.get(p); if (!s) return null; const v = new T.Vector3(s.x, strings ? 2.5 : s.dark ? .42 : 0, strings ? 0 : s.dark ? 2.8 : 5).project(camera); return { x: (v.x + 1) / 2 * width, y: (1 - v.y) / 2 * height }; } });
}
