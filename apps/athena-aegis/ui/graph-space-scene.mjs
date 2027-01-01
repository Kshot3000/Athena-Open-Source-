/**
 * GRAPH-2: everything in Graphs that stands in space. A landscape of z = f(x, y)
 * over its own map, a famous shape, or the glowing way of a point that never
 * repeats. three.js (MIT). It is handed what to draw and works nothing out
 * beyond where things stand.
 */
import { createPair, flowPath, outOf } from "./graph-space.mjs";
import { mend, number, ticks } from "./graph-source.mjs";
import { hands } from "./graph-scene.mjs";
import { dais, finishing, hall, mirror, starfield } from "./stage-kit.mjs";
import { pixelsFor } from "./light.mjs";
import { createViewPace } from "./pace.mjs";

const HALF = 5, FLOOR = -2.7, TOP = 2.2, WIDE = 1024, TRAIL = 420; // a landscape is always this far from its middle to its edge
const HEIGHTS = "vec3 heightInk(float h){ vec3 deep=vec3(0.004,0.020,0.13), water=vec3(0.010,0.075,0.46), light=vec3(0.050,0.290,0.86), marble=vec3(0.78,0.80,0.84); return h<0.35?mix(deep,water,h/0.35):h<0.7?mix(water,light,(h-0.35)/0.35):mix(light,marble,(h-0.7)/0.3); }";
/** Stars, dusk and floor end on their own; the rest is toned by the last step. */
const LAST = "#include <tonemapping_fragment>\n#include <colorspace_fragment>";

export async function createSpace(canvas, { labels, phone }) {
  const T = await import("./vendor/three/three-pulse.min.js");
  const renderer = new T.WebGLRenderer({ canvas, antialias: phone, alpha: false, powerPreference: "high-performance" }); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, 0.1, 200), world = new T.Group(); scene.background = new T.Color("#030812"); scene.add(world);
  const lamps = await hall(T, renderer, { warm: 0.9, cool: 1.2 }); scene.environment = lamps; scene.environmentIntensity = 0.7;
  const key = new T.DirectionalLight("#fff0d8", 2.3), rim = new T.DirectionalLight("#7fb4ff", 1.8); key.position.set(5, 10, 5); rim.position.set(-7, 4, -7); scene.add(new T.AmbientLight("#86aede", 0.25), key, rim);
  if (!phone) { key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -7.5, right: 7.5, top: 7.5, bottom: -7.5, near: 1, far: 30 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.05; key.shadow.radius = 4; renderer.shadowMap.enabled = true; }

  // --- Where it all stands: dusk, a few stars, and a floor that mirrors.
  const pixel = { value: 1 }, stars = starfield(T, { phone, many: phone ? 260 : 700, far: 120, seed: 31, pixel });
  const dusk = new T.Mesh(new T.SphereGeometry(80, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { uWarm: { value: 0 } }, vertexShader: "varying vec3 vWay; void main(){ vWay=(viewMatrix*vec4(position,0.0)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.0); }",
    fragmentShader: `varying vec3 vWay; uniform float uWarm; void main(){ vec3 d=normalize(vWay); float far=1.0-smoothstep(0.0,0.62,length(d.xy*vec2(0.8,1.3))); vec3 c=mix(vec3(0.0025,0.007,0.017),vec3(0.014,0.040,0.165),pow(far,1.4)*step(0.0,-d.z))*(1.0+uWarm*0.5); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-0.5)/600.0; gl_FragColor=vec4(max(c,0.0),1.0);\n${LAST}\n}` })); dusk.renderOrder = -5; dusk.frustumCulled = false; scene.add(dusk, stars);
  const left = [dusk, stars], glass = phone ? null : mirror(T, { renderer, scene, camera, hide: left, share: 0.5, on: [0, FLOOR, 0] });
  const n = phone ? 90 : 160, side = n + 1, map = new Float32Array(side * side), heights = new T.DataTexture(map, side, side, 1028, T.FloatType), step = { value: 1 }, first = { value: 0 }, lift = { value: 1 };
  // A landscape stands over its own map; everything else over a round of still water.
  const plate = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uHeights: { value: heights }, uStep: step, uFirst: first, uLift: lift, uMap: { value: 1 }, uGlow: { value: 0 }, ...glass?.uniforms ?? { uMirror: { value: null }, uScreen: { value: new T.Vector2(1, 1) }, uShine: { value: 0 } } }, vertexShader: "varying vec2 vFlat; varying vec3 vEye; void main(){ vFlat=vec2(position.x,-position.y); vec4 p=modelViewMatrix*vec4(position,1.0); vEye=normalize(-(p.xyz*mat3(viewMatrix))); gl_Position=projectionMatrix*p; }",
    fragmentShader: `precision highp sampler2D; varying vec2 vFlat; varying vec3 vEye; uniform sampler2D uMirror,uHeights; uniform vec2 uScreen; uniform float uShine,uStep,uFirst,uLift,uMap,uGlow; ${HEIGHTS}
      float high(vec2 p){ vec2 g=clamp((p/${(HALF * 2).toFixed(1)}+0.5)*${n.toFixed(1)},0.0,${(n - 0.001).toFixed(3)}); ivec2 i=ivec2(g); vec2 f=g-vec2(i); return mix(mix(texelFetch(uHeights,i,0).r,texelFetch(uHeights,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uHeights,i+ivec2(0,1),0).r,texelFetch(uHeights,i+ivec2(1,1),0).r,f.x),f.y); }
      float rule(float x, float w){ return 1.0-smoothstep(0.5,1.5,abs(fract(x+0.5)-0.5)/max(w,1e-5)); }
      void main(){ float graze=pow(1.0-clamp(vEye.y,0.0,1.0),3.0), away=length(vFlat), soft=uMap>0.5?1.6:1.6+away*0.35; vec2 at=gl_FragCoord.xy/uScreen; at.x=1.0-at.x; vec2 d=2.4/uScreen; vec3 seen=vec3(0.0);
        if(uShine>0.0) seen=(textureLod(uMirror,at,soft).rgb*2.0+textureLod(uMirror,at+d*vec2(1.7,0.6),soft).rgb+textureLod(uMirror,at-d*vec2(1.7,0.6),soft).rgb+textureLod(uMirror,at+d*vec2(-0.6,1.7),soft).rgb+textureLod(uMirror,at-d*vec2(-0.6,1.7),soft).rgb)/6.0;
        vec3 c; float a;
        if(uMap>0.5){ vec2 q=abs(vFlat); float edge=max(q.x,q.y), px=max(fwidth(vFlat.x),fwidth(vFlat.y)); if(edge>${(HALF + 0.12).toFixed(2)}) discard; float h=high(vec2(vFlat.x,-vFlat.y)); c=vec3(0.002,0.008,0.018);
          if(edge<${HALF.toFixed(1)}&&abs(h)<50.0){ float t=clamp(h/4.4+0.5,0.0,1.0), l=(h-uFirst)/uStep, w=fwidth(l); c+=heightInk(t)*0.085*uLift; c+=mix(vec3(0.07,0.22,0.58),vec3(0.62,0.42,0.17),smoothstep(0.55,0.95,t))*rule(l,w)*0.42*uLift*(1.0-smoothstep(0.25,0.6,w)); }
          vec2 g=vFlat, w2=fwidth(g); c+=vec3(0.07,0.11,0.22)*max(rule(g.x,w2.x),rule(g.y,w2.y))*0.36; c+=seen*mix(0.16,0.7,graze); c=mix(c,vec3(0.62,0.42,0.17),smoothstep(px*1.8,px*0.6,abs(edge-${(HALF + 0.05).toFixed(2)}))*0.8); a=smoothstep(${(HALF + 0.12).toFixed(2)},${(HALF + 0.12).toFixed(2)}-px,edge)*0.96;
        } else { float line=smoothstep(fwidth(away)*1.2+0.012,0.004,abs(away-3.6)), pool=exp(-away*away*0.10); c=vec3(0.0015,0.005,0.012)+vec3(0.008,0.026,0.094)*pool*(1.0+uGlow)+seen*mix(0.28,0.7,graze)+vec3(0.80,0.52,0.20)*line*0.26; a=smoothstep(9.0,3.4,away)*0.94; }
        gl_FragColor=vec4(c,a);\n${LAST}\n}` });
  const ground = new T.Mesh(new T.PlaneGeometry(18, 18), plate); ground.rotation.x = -Math.PI / 2; ground.position.y = FLOOR; const around = dais(T, { at: 3.6 }), edging = dais(T, { at: HALF + 0.06, square: true }); ground.add(around, edging); world.add(ground); left.push(ground);
  const finish = finishing(T, { renderer, scene, camera, phone, glow: [0.2, 0.6, 1.15], close: { reach: 0.45, strength: 0.75, tint: [0.012, 0.03, 0.07] } });

  // --- A landscape.
  const count = side * side, spots = new Float32Array(count * 3), normals = new Float32Array(count * 3), raw = new Float32Array(count), slid = new Float32Array(count * 2), sheet = new T.BufferGeometry();
  sheet.setAttribute("position", new T.BufferAttribute(spots, 3)); sheet.setAttribute("normal", new T.BufferAttribute(normals, 3));
  // One index, refilled in place: a moving wave rebuilds it every frame.
  const faces = new Uint32Array(n * n * 6); let used = 0; sheet.setIndex(new T.BufferAttribute(faces, 1));
  const gloss = { roughness: 0.26, metalness: 0, clearcoat: phone ? 0 : 0.8, clearcoatRoughness: 0.12, side: 2 }, sheetStuff = new T.MeshPhysicalMaterial(gloss);
  // Height sets the colour and the gold level lines, like a map's contours.
  // The lines sit on round heights.
  sheetStuff.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uLift: lift, uStep: step, uFirst: first });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uLift; varying float vHigh;").replace("#include <begin_vertex>", "vHigh=position.y; vec3 transformed=vec3(position.x,position.y*uLift,position.z);");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nuniform float uStep, uFirst; varying float vHigh; ${HEIGHTS}`).replace("#include <color_fragment>", `#include <color_fragment>
      if(abs(vHigh)>2.29) discard; diffuseColor.rgb=heightInk(clamp(vHigh/4.4+0.5,0.0,1.0));
      float c=(vHigh-uFirst)/uStep, w=fwidth(c), line=1.0-smoothstep(0.7,1.7,abs(fract(c+0.5)-0.5)/max(w,1e-5));
      line*=1.0-smoothstep(0.25,0.6,w); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.90,0.58,0.20),line*0.85);`)
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor=line*0.8;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(0.90,0.55,0.18)*line*0.10;");
  }; sheetStuff.customProgramCacheKey = () => "graph-sheet";
  const land = new T.Mesh(sheet, sheetStuff); land.frustumCulled = false; land.castShadow = land.receiveShadow = !phone; world.add(land);
  const poleLine = new T.BufferGeometry(); poleLine.setAttribute("position", new T.BufferAttribute(new Float32Array([HALF, FLOOR, -HALF, HALF, TOP + 0.2, -HALF]), 3)); const pole = new T.LineSegments(poleLine, new T.LineBasicMaterial({ color: "#e2bf7c", transparent: true, opacity: 0.75 })); world.add(pole);
  const beadShape = new T.SphereGeometry(1, 32, 20), beadStuff = (color, shine) => new T.MeshPhysicalMaterial({ color, roughness: 0.2, clearcoat: phone ? 0 : 1, emissive: color, emissiveIntensity: shine }), pinStuff = beadStuff("#ffcf7a", 0.55), pin = new T.Mesh(beadShape, pinStuff); pin.scale.setScalar(0.13); pin.visible = false; world.add(pin);
  const thread = new T.BufferGeometry(), threadAt = new Float32Array(6); thread.setAttribute("position", new T.BufferAttribute(threadAt, 3)); const plumb = new T.LineSegments(thread, new T.LineBasicMaterial({ color: "#ffd88f", transparent: true, opacity: 0.5 })); plumb.visible = false; plumb.frustumCulled = false; world.add(plumb);

  // --- A shape. `uv` counts how far along it is, so that it can draw itself.
  const shown = { value: 1 }, weave = { value: new T.Vector2(24, 8) }, clear = { value: 0 }, round = { value: 0 };
  const shaped = (material, name) => { material.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uShown: shown, uWeave: weave, uClear: clear, uRound: round }); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aOn; varying vec2 vOn;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOn=aOn;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uShown,uClear,uRound; uniform vec2 uWeave; varying vec2 vOn;").replace("#include <color_fragment>", `#include <color_fragment>
      if(vOn.x>uShown) discard; vec2 g=vOn*uWeave, w=fwidth(g), q=1.0-smoothstep(vec2(0.6),vec2(1.6),abs(fract(g+0.5)-0.5)/max(w,vec2(1e-5))); q*=1.0-smoothstep(vec2(0.25),vec2(0.6),w); float line=max(q.x,q.y);
      float turn_=uRound>0.0?0.5-0.5*cos((vOn.x*0.5+(gl_FrontFacing?0.0:0.5))*6.2831853):gl_FrontFacing?0.16*(1.0-cos(vOn.x*6.2831853)):0.86;
      vec3 face=turn_<0.5?mix(vec3(0.006,0.030,0.28),vec3(0.020,0.150,0.66),turn_*2.0):mix(vec3(0.020,0.150,0.66),vec3(0.80,0.30,0.06),smoothstep(0.5,1.0,turn_)); diffuseColor.rgb=mix(face,vec3(1.0,0.62,0.20),line*0.9);`)
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor=line*0.85;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.0,0.72,0.34)*(line*0.07+(uShown<1.0?exp(-(uShown-vOn.x)*90.0)*3.0:0.0));")
      .replace("#include <opaque_fragment>", "if(uClear>0.0){ float turnAway=1.0-saturate(abs(dot(normal,normalize(vViewPosition)))); diffuseColor.a=mix(1.0,mix(0.30,0.96,pow(turnAway,1.6))+line*0.35,uClear); }\n#include <opaque_fragment>");
  }; material.customProgramCacheKey = () => name; return material; };
  const solidStuff = shaped(new T.MeshPhysicalMaterial(gloss), "graph-shape"), veilStuff = shaped(new T.MeshPhysicalMaterial({ ...gloss, side: T.BackSide, transparent: true, depthWrite: false }), "graph-veil"), veilFront = shaped(new T.MeshPhysicalMaterial({ ...gloss, side: 0, transparent: true, depthWrite: false }), "graph-veil-front");
  let body = null, front = null;

  // --- A way through space, as a ribbon that always faces the eye.
  const ribbon = `precision highp sampler2D; uniform sampler2D uWay; uniform float uMany,uShownWay,uWidth; attribute float aStep,aSide; varying float vStep,vSpeed,vSide,vNear; vec4 on(float i){ int k=int(clamp(i,0.0,uMany-1.0)); return texelFetch(uWay,ivec2(k%${WIDE},k/${WIDE}),0); }
    void main(){ vec4 here=on(aStep), p=modelViewMatrix*vec4(here.xyz,1.0), a=modelViewMatrix*vec4(on(aStep-1.0).xyz,1.0), b=modelViewMatrix*vec4(on(aStep+1.0).xyz,1.0); vec3 along=b.xyz-a.xyz; vec2 across=normalize(vec2(-along.y,along.x)+vec2(1e-7,0.0)); p.xy+=across*aSide*uWidth; vStep=aStep; vSpeed=here.w; vSide=aSide; vNear=-p.z; gl_Position=projectionMatrix*p; }`;
  const wayStuff = trail => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: 2, uniforms: { uWay: { value: null }, uMany: { value: 2 }, uShownWay: { value: 1 }, uWidth: { value: 0.02 }, uClock: { value: 0 }, uDim: { value: 1 }, uEye: { value: 10 }, uInk: { value: new T.Color("#ffffff") } }, vertexShader: ribbon,
    fragmentShader: `uniform float uMany,uShownWay,uClock,uDim,uEye; uniform vec3 uInk; varying float vStep,vSpeed,vSide,vNear; void main(){ float at=vStep/uMany; if(at>uShownWay) discard; float body=1.0-vSide*vSide, depth=mix(1.35,0.35,smoothstep(uEye-2.6,uEye+2.6,vNear));
      ${trail ? "vec3 c=uInk*(pow(at,2.2)*2.6+pow(at,14.0)*5.0)*body;" : `float s=pow(vSpeed,0.8); vec3 c=mix(vec3(0.010,0.075,0.34),vec3(0.07,0.38,1.0),smoothstep(0.05,0.42,s)); c=mix(c,vec3(1.0,0.72,0.36),smoothstep(0.42,0.95,s)); float runner=fract(vStep/1500.0-uClock), comet=pow(runner,26.0); c=c*(0.09+comet*1.6)*body*uDim; c+=vec3(1.0,0.9,0.7)*(uShownWay<1.0?exp(-(uShownWay-at)*uMany/70.0)*2.0:0.0)*body;`}
      gl_FragColor=vec4(c*depth,1.0);\n${phone ? LAST : ""}\n}` });
  const ribbonShape = many => { const g = new T.BufferGeometry(), steps = new Float32Array(many * 2), sides = new Float32Array(many * 2), index = new Uint32Array((many - 1) * 6); for (let i = 0; i < many; i++) { steps[i * 2] = steps[i * 2 + 1] = i; sides[i * 2] = -1; sides[i * 2 + 1] = 1; if (i + 1 < many) index.set([i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2], i * 6); } g.setAttribute("position", new T.BufferAttribute(new Float32Array(many * 6), 3)); g.setAttribute("aStep", new T.BufferAttribute(steps, 1)); g.setAttribute("aSide", new T.BufferAttribute(sides, 1)); g.setIndex(new T.BufferAttribute(index, 1)); return g; };
  const MANY = phone ? 14000 : 46000, pathStuff = wayStuff(false), way = new T.Mesh(ribbonShape(MANY), pathStuff); way.frustumCulled = false; way.visible = false; world.add(way); let wayMap = null;
  const twins = [["#62d9ff", 0], ["#ffb347", 1]].map(([color]) => { const stuff = wayStuff(true), data = new Float32Array(WIDE * 4), texture = new T.DataTexture(data, WIDE, 1, undefined, T.FloatType), mesh = new T.Mesh(ribbonShape(TRAIL), stuff), bead = new T.Mesh(beadShape, beadStuff(color, 1.6)); stuff.uniforms.uWay.value = texture; stuff.uniforms.uMany.value = TRAIL; stuff.uniforms.uWidth.value = 0.034; stuff.uniforms.uInk.value.set(color); bead.scale.setScalar(0.075); mesh.frustumCulled = false; mesh.visible = bead.visible = false; world.add(mesh, bead); return { stuff, data, texture, mesh, bead }; });

  // --- What is there now.
  let kind = "", graph = null, shape = null, flow = null, pair = null, values = {}, bend = 0, box = { r: 7.1, up: TOP, low: FLOOR }, view = { x0: -5, x1: 5, y0: -5, y1: 5 }, low = 0, high = 1, tall = 1, held = false, yaw = -0.62, pitch = 0.42, size = 1, idle = 0, grown = 1, clock = 0, live = false, dirty = true, stale = false, last = 0, free = { left: 0, right: 0, top: 0, bottom: 0 }, picked = null, glad = 0, eased = null;
  let motion = () => true, voice = () => 0, readings = () => {}; const v = new T.Vector3();
  const X = i => view.x0 + (view.x1 - view.x0) * i / n, Y = j => view.y0 + (view.y1 - view.y0) * j / n, drawnX = x => ((x - view.x0) / (view.x1 - view.x0) - 0.5) * 2 * HALF, drawnZ = y => -((y - view.y0) / (view.y1 - view.y0) - 0.5) * 2 * HALF, drawnY = z => tall ? ((z - low) / tall - 0.5) * 4.4 : 0;
  function become(next) {
    kind = next; land.visible = pole.visible = kind === "surface"; way.visible = kind === "flow"; plate.uniforms.uMap.value = kind === "surface" ? 1 : 0; edging.visible = kind === "surface"; around.visible = !edging.visible; for (const t of twins) t.mesh.visible = t.bead.visible = false; pin.visible = plumb.visible = false; picked = null; pair = null; readings(null); if (kind !== "surface") for (const tag of tags) tag.hidden = true;
    if (kind !== "shape") undress(); idle = 0; eased = null; dirty = true;
  }
  function undress() { for (const mesh of [body, front]) if (mesh) world.remove(mesh); body?.geometry.dispose(); body = front = null; shape = null; }

  /** keep: hold the height scale, so a moving wave does not breathe. */
  function build(keep = false) {
    // One point missing in the middle, as in sin(r)/r, is filled from beside it.
    const reach = (view.x1 - view.x0) / n, value = (x, y) => { const z = graph.f(x, y, values); return Number.isFinite(z) ? z : mend(s => graph.f(s, y, values), reach)(x); };
    for (let j = 0, k = 0; j <= n; j++) for (let i = 0; i <= n; i++, k++) { slid[k * 2] = X(i); slid[k * 2 + 1] = Y(j); raw[k] = value(X(i), Y(j)); }
    if (!keep || !held) {
      const seen = raw.filter(Number.isFinite).sort(); low = seen[0] ?? 0; high = seen.at(-1) ?? 0;
      // A pole runs off to infinity; cut the drawing where the sheet stops being most of it.
      const a = seen[Math.round(seen.length * 0.02)] ?? 0, b = seen[Math.round((seen.length - 1) * 0.98)] ?? 0; if (high - low > (b - a) * 4 && b > a) { low = Math.max(low, a - (b - a) * 0.25); high = Math.min(high, b + (b - a) * 0.25); }
      tall = high - low; if (tall < 1e-9 * (1 + Math.abs(high))) { low = high - 1; high = low + 2; tall = 2; }
      held = true; const marks = ticks(low, high, 9), gap = (marks[1] ?? 1) - (marks[0] ?? 0); step.value = gap / tall * 4.4; first.value = drawnY(marks[0] ?? low);
    }
    for (let k = 0; k < count; k++) map[k] = Number.isFinite(raw[k]) ? drawnY(raw[k]) : 1e3; heights.needsUpdate = true;
    // Where the sheet ends, slide the missing corner back to the true edge.
    const whole = Float32Array.from(raw); for (let j = 0, k = 0; j <= n; j++) for (let i = 0; i <= n; i++, k++) {
      if (Number.isFinite(whole[k])) continue;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { if (i + a < 0 || i + a > n || j + b < 0 || j + b > n || !Number.isFinite(whole[k + a + b * side])) continue; let out = 0, inside = 1, z = whole[k + a + b * side]; for (let s = 0; s < 14; s++) { const mid = (out + inside) / 2, q = graph.f(X(i + a * mid), Y(j + b * mid), values); if (Number.isFinite(q)) { inside = mid; z = q; } else out = mid; } raw[k] = z; slid[k * 2] = X(i + a * inside); slid[k * 2 + 1] = Y(j + b * inside); break; }
    }
    const cell = 2 * HALF / n;
    for (let k = 0; k < count; k++) { const z = raw[k]; spots[k * 3] = drawnX(slid[k * 2]); spots[k * 3 + 1] = Number.isFinite(z) ? drawnY(Math.max(low - tall, Math.min(high + tall, z))) : 0; spots[k * 3 + 2] = drawnZ(slid[k * 2 + 1]); }
    for (let j = 0, k = 0; j <= n; j++) for (let i = 0; i <= n; i++, k++) {
      const h = o => Number.isFinite(raw[o]) ? spots[o * 3 + 1] : spots[k * 3 + 1], l = i ? k - 1 : k, r = i < n ? k + 1 : k, d = j ? k - side : k, u = j < n ? k + side : k, nx = -(h(r) - h(l)) / ((r - l) * cell || 1), nz = (h(u) - h(d)) / ((u - d) / side * cell || 1), len = Math.hypot(nx, 1, nz);
      normals[k * 3] = nx / len; normals[k * 3 + 1] = 1 / len; normals[k * 3 + 2] = nz / len;
    }
    // A face from above the cut to below it would be a wall across a pole.
    used = 0; const fits = k => Number.isFinite(raw[k]), face = (a, b, c) => { const up = Math.max(raw[a], raw[b], raw[c]), down = Math.min(raw[a], raw[b], raw[c]); if (down <= high && up >= low && !(up > high && down < low)) { faces[used++] = a; faces[used++] = b; faces[used++] = c; } };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * side + i, b = a + 1, c = a + side, d = c + 1; if (fits(b) && fits(c)) { if (fits(a)) face(a, b, c); if (fits(d)) face(b, d, c); } else if (fits(a) && fits(d)) { if (fits(b)) face(a, b, d); if (fits(c)) face(a, d, c); } }
    sheet.index.needsUpdate = true; sheet.setDrawRange(0, used); sheet.attributes.position.needsUpdate = sheet.attributes.normal.needsUpdate = true; stale = false; placePin();
  }
  /** The points of a shape, and how much room it takes when it turns. */
  function form() {
    const { across, along, u: [u0, u1], v: [v0, v1] } = shape, wide = along + 1, many = (across + 1) * wide, fresh = !body, at = fresh ? new Float32Array(many * 3) : body.geometry.attributes.position.array, out = fresh ? new Float32Array(many * 3) : body.geometry.attributes.normal.array; let r = 0, up = -9, down = 9;
    for (let i = 0, k = 0; i <= across; i++) for (let j = 0; j <= along; j++, k++) { const a = u0 + (u1 - u0) * i / across, b = v0 + (v1 - v0) * j / along, p = shape.at(a, b, bend); at.set(p, k * 3); out.set(outOf(shape, a, b, bend), k * 3); r = Math.max(r, Math.hypot(p[0], p[2])); up = Math.max(up, p[1]); down = Math.min(down, p[1]); }
    box = { r: r + 0.1, up: up + 0.1, low: down - 0.45, lift: 0 };
    if (!fresh) { body.geometry.attributes.position.needsUpdate = body.geometry.attributes.normal.needsUpdate = true; return; }
    const g = new T.BufferGeometry(), on_ = new Float32Array(many * 2), index = new Uint32Array(across * along * 6); for (let i = 0, k = 0; i <= across; i++) for (let j = 0; j <= along; j++, k++) on_.set([i / across, j / along], k * 2); for (let i = 0, k = 0; i < across; i++) for (let j = 0; j < along; j++, k += 6) { const a = i * wide + j, b = a + wide; index.set([a, a + 1, b, b, a + 1, b + 1], k); }
    g.setAttribute("position", new T.BufferAttribute(at, 3)); g.setAttribute("normal", new T.BufferAttribute(out, 3)); g.setAttribute("aOn", new T.BufferAttribute(on_, 2)); g.setIndex(new T.BufferAttribute(index, 1));
    body = new T.Mesh(g, shape.glass ? veilStuff : solidStuff); body.frustumCulled = false; body.castShadow = body.receiveShadow = !phone && !shape.glass; world.add(body); if (shape.glass) { front = new T.Mesh(g, veilFront); front.frustumCulled = false; front.renderOrder = 1; world.add(front); } clear.value = shape.glass ? 1 : 0; round.value = shape.id === "strip" ? 1 : 0; weave.value.set(Math.max(4, Math.round(across / 10)), Math.max(2, Math.round(along / 5)));
  }
  /** The golden ball that walks over the strip and comes back on the other face. */
  function walk() { const a = clock * 0.55, p = shape.at(a, 0, bend), out = outOf(shape, a, 0, bend); pin.visible = grown >= 1; pin.position.set(...p.map((x, i) => x + out[i] * 0.13)); }

  const tags = Array.from({ length: 24 }, () => { const node = document.createElement("span"); node.className = "graph-tag"; node.hidden = true; labels.append(node); return node; });
  const screen = (x, y, z) => { v.set(x, y, z).applyMatrix4(world.matrixWorld).project(camera); return { x: (v.x + 1) / 2 * canvas.clientWidth, y: (1 - v.y) / 2 * canvas.clientHeight }; };
  function placeTags() {
    let used = 0; const put = (text, at, axis = false) => { const node = tags[used++]; if (!node) return; node.hidden = false; node.textContent = text; node.classList.toggle("graph-axis", axis); node.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px) translate(-50%,-50%)`; };
    for (const x of ticks(view.x0, view.x1, 5)) put(number(Number(x.toPrecision(10))), screen(drawnX(x), FLOOR, HALF + 0.6)); put("x", screen(0, FLOOR, HALF + 1.4), true);
    for (const y of ticks(view.y0, view.y1, 5)) put(number(Number(y.toPrecision(10))), screen(HALF + 0.6, FLOOR, drawnZ(y))); put("y", screen(HALF + 1.4, FLOOR, 0), true);
    for (const z of ticks(low, high, 4)) put(number(Number(z.toPrecision(10))), screen(HALF + 0.45, drawnY(z), -HALF - 0.2)); put("z", screen(HALF + 0.1, TOP + 0.7, -HALF), true);
    while (used < tags.length) tags[used++].hidden = true;
  }
  function placePin() { if (kind !== "surface") return; const z = picked ? graph.f(picked.x, picked.y, values) : NaN; pin.visible = plumb.visible = Number.isFinite(z) && z >= low - tall * 0.03 && z <= high + tall * 0.03; if (pin.visible) { pin.position.set(drawnX(picked.x), drawnY(z), drawnZ(picked.y)); threadAt.set([pin.position.x, FLOOR, pin.position.z, ...pin.position]); thread.attributes.position.needsUpdate = true; } }
  function draw(ease) {
    const half = Math.tan(camera.fov * Math.PI / 360), w = canvas.clientWidth, h = canvas.clientHeight, wide = Math.max(0.3, (w - free.left - free.right) / w), high = Math.max(0.3, (h - free.top - free.bottom) / h), room = kind === "surface" ? { r: 7.2, up: 2.6, low: FLOOR - 0.5 } : box;
    const up = (room.up - room.low) / 2 * Math.cos(pitch) + room.r * Math.abs(Math.sin(pitch)) * (kind === "surface" ? 0.82 : 0.6), want = { far: Math.max(up / half / high, room.r / half / camera.aspect / wide) + room.r * (kind === "surface" ? 0.42 : 0.5), mid: (room.up + room.low) / 2 }; eased ??= { ...want }; for (const k of ["far", "mid"]) { eased[k] += (want[k] - eased[k]) * ease; if (Math.abs(want[k] - eased[k]) > 0.003) dirty = true; }
    const far = eased.far / size; lift.value = 1 - (1 - grown) ** 3; shown.value = grown >= 1 ? 1.01 : 1 - (1 - grown) ** 2; ground.position.y = kind === "surface" ? FLOOR : room.low; pathStuff.uniforms.uShownWay.value = grown >= 1 ? 1.01 : grown;
    camera.position.set(0, eased.mid + Math.sin(pitch) * far, Math.cos(pitch) * far); camera.lookAt(0, eased.mid, 0); camera.near = Math.max(0.05, far - 14); camera.setViewOffset(w, h, (free.right - free.left) / 2, (free.bottom - free.top) / 2, w, h); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); world.rotation.y = yaw; world.updateMatrixWorld(true);
    glad += (voice() - glad) * 0.1; rim.intensity = 1.8 + glad * 2.2; dusk.material.uniforms.uWarm.value = glad; for (const { stuff } of [{ stuff: pathStuff }, ...twins]) { stuff.uniforms.uEye.value = far; stuff.uniforms.uClock.value = clock * 0.28; }
    if (glass) { const above = Math.sin(pitch) * far + eased.mid > ground.position.y + 0.1; glass.place(0, ground.position.y, 0); glass.draw(above && pace.sharpness > 0.5); } if (finish.shade) finish.shade.enabled = pace.sharpness > 0.4 && kind !== "flow"; finish.render();
    if (kind === "surface") { placeTags(); if (picked && pin.visible) readings({ at: screen(pin.position.x, pin.position.y * lift.value, pin.position.z), x: picked.x, y: picked.y, z: graph.f(picked.x, picked.y, values), width: w }); else readings(null); }
  }
  const pace = createViewPace(() => resize());
  function loop(now) {
    if (!live) return; pace.next(loop); if (!pace.due(now)) return; if (!kind) return; const gone = Math.min(0.5, (now - last) / 1000 || 0.016), dt = Math.min(0.05, gone); last = now; const moving = motion();
    if (grown < 1) { grown = moving ? Math.min(1, grown + gone / (kind === "surface" ? 1.2 : kind === "flow" ? 5 : 2.4)) : 1; dirty = true; }
    if (moving && !(phone && kind === "surface")) { idle += dt; const drift = picked ? 0 : Math.min(1, Math.max(0, idle - 1)) * (kind === "surface" ? 0.12 : 0.16); if (drift) { yaw += drift * dt; dirty = true; } if (kind !== "surface") { clock += dt; dirty = true; } }
    if (kind === "shape" && shape.id === "strip") walk(); if (pair && moving && grown >= 1) { pairOn(dt); dirty = true; }
    if (stale) { build(true); dirty = true; } if (!dirty) return; dirty = false; draw(moving ? 1 - Math.exp(-dt * 4) : 1);
  }
  let told = 0, onPair = () => {}, owed = 0;
  function pairOn(dt) { owed += dt * pair.rate; const steps = Math.min(40, Math.floor(owed)); owed -= steps; for (let i = 0; i < steps; i++) { pair.run.step(); twins.forEach((t, k) => { t.data.copyWithin(0, 4, TRAIL * 4); t.data.set([...(k ? pair.run.b : pair.run.a), 0.5], (TRAIL - 1) * 4); }); } twins.forEach((t, k) => { t.texture.needsUpdate = true; t.bead.position.set(...(k ? pair.run.b : pair.run.a)); }); if (clock - told > 0.12 || told > clock) { told = clock; onPair(pair.run.apart); } }
  function resize() { const { clientWidth: w, clientHeight: h } = canvas; if (!w || !h) return; const ratio = pace.sharpness * pixelsFor(phone, 2); pixel.value = ratio; finish.size(w, h, ratio); glass?.size(w, h, ratio); camera.aspect = w / h; camera.updateProjectionMatrix(); dirty = true; }
  /** The nearest point of the landscape under a tap. */
  function touch(at) {
    if (kind !== "surface") return; picked = null; if (at && graph) { let best = null; const met = new Set(faces.subarray(0, used)); for (const k of met) { if (Math.abs(spots[k * 3 + 1]) > 2.29) continue; const p = screen(spots[k * 3], spots[k * 3 + 1], spots[k * 3 + 2]), depth = v.z, d = Math.hypot(p.x - at.x, p.y - at.y); if (d < 9 && (!best || depth < best.depth - 0.002 || Math.abs(depth - best.depth) <= 0.002 && d < best.d)) best = { k, depth, d }; } if (best) picked = { x: slid[best.k * 2], y: slid[best.k * 2 + 1] }; }
    placePin(); idle = 0; dirty = true;
  }
  const swing = (dx, dy) => { yaw += dx; pitch = Math.max(-0.1, Math.min(1.45, pitch + dy)); idle = 0; dirty = true; }, scale = by => { size = Math.max(0.5, Math.min(5, size * by)); idle = 0; dirty = true; };
  let hovering = 0; const stop = hands(canvas, { pan: (dx, dy) => swing(dx * 0.008, dy * 0.008), zoom: scale, hover: at => { cancelAnimationFrame(hovering); hovering = requestAnimationFrame(() => touch(at)); } });
  const watcher = new ResizeObserver(resize); watcher.observe(canvas); resize();
  // What the later moments need, so that none of them stops the page.
  const seed = new T.SphereGeometry(1, 8, 6), trial = (material, castShadow) => Object.assign(new T.Mesh(seed, material), { castShadow, receiveShadow: castShadow }); seed.setAttribute("aOn", new T.BufferAttribute(new Float32Array(seed.attributes.position.count * 2), 2));
  land.visible = false; await finish.ready([trial(sheetStuff, !phone), trial(solidStuff, !phone), trial(veilStuff, false), trial(veilFront, false), trial(pinStuff, false), ...twins.flatMap(t => [t.mesh, t.bead]), way]); seed.dispose();
  const start = ({ arriving, turn, at: [y, p] }) => { if (turn) { yaw = y; pitch = p; size = 1; } grown = arriving ? 0 : 1; idle = clock = 0; dirty = true; };
  return Object.freeze({
    show(next, sliders, window, { arriving = true, turn = true } = {}) { if (kind !== "surface") become("surface"); graph = next; values = sliders; view = { ...window }; held = false; picked = null; start({ arriving, turn, at: [-0.62, 0.42] }); build(); },
    showShape(next, { arriving = true } = {}) { become("shape"); undress(); shape = next; bend = next.bend?.value ?? 0; form(); start({ arriving, turn: true, at: [0.5, 0.42] }); if (next.id === "strip") walk(); },
    setBend(next) { bend = next; if (shape) { form(); dirty = true; } },
    showFlow(next, { arriving = true } = {}) { become("flow"); flow = next; const path = flowPath(flow, MANY), rows = Math.ceil(MANY / WIDE), data = new Float32Array(rows * WIDE * 4); data.set(path); wayMap?.dispose(); wayMap = new T.DataTexture(data, WIDE, rows, undefined, T.FloatType); wayMap.needsUpdate = true; Object.assign(pathStuff.uniforms, { uWay: { value: wayMap } }); pathStuff.uniforms.uMany.value = MANY; pathStuff.uniforms.uWidth.value = 0.014; pathStuff.uniforms.uDim.value = 1; box = { r: 2.9, up: 2.5, low: -3 }; start({ arriving, turn: true, at: [next.yaw ?? 0.35, 0.2] }); },
    /** Two points that start a hair apart, and who wants to know how far they are now. */
    race(on, tell = () => {}) { if (kind !== "flow") return; onPair = tell; pair = on ? { run: createPair(flow, flow.hair ?? 1e-5), rate: flow.rate ?? 190 } : null; owed = 0; pathStuff.uniforms.uDim.value = on ? 0.3 : 1; twins.forEach((t, k) => { t.mesh.visible = t.bead.visible = on; if (on) { const p = k ? pair.run.b : pair.run.a; for (let i = 0; i < TRAIL; i++) t.data.set([...p, 0.5], i * 4); t.texture.needsUpdate = true; t.bead.position.set(...p); } }); if (on) tell(pair.run.apart); dirty = true; },
    setValues(next, settle = false) { values = next; if (settle) held = false; stale = true; }, swing, scale, pick(x, y) { picked = x === null ? null : { x, y }; placePin(); idle = 0; dirty = true; }, setPanels(next) { free = next; dirty = true; },
    start(options) { ({ motion, voice, readings } = options); if (live) return; live = true; dirty = true; resize(); last = performance.now(); pace.next(loop); }, stop() { live = false; pace.stop(); },
    /** Everything in its place at once, and the canvas to copy from. */
    still({ yaw: y = yaw, pitch: p = pitch, bare = false, time = clock } = {}) { grown = 1; yaw = y; pitch = p; clock = time; ground.visible = !bare; stars.visible = !bare; const post = pole.visible; if (bare) pole.visible = false; if (kind === "shape" && shape.id === "strip") walk(); draw(1); ground.visible = stars.visible = true; pole.visible = post; return canvas; }, get kind() { return kind; }, get arrived() { return grown >= 1; },
    dispose() { live = false; pace.stop(); stop(); watcher.disconnect(); undress(); for (const node of tags) node.remove(); glass?.dispose(); around.letGo(); edging.letGo(); finish.dispose(); lamps.dispose(); wayMap?.dispose(); heights.dispose(); for (const t of twins) { t.texture.dispose(); t.stuff.dispose(); t.mesh.geometry.dispose(); t.bead.material.dispose(); } for (const thing of [stars, dusk, ground, pole, plumb, way]) { thing.geometry.dispose(); thing.material.dispose(); } for (const thing of [sheet, sheetStuff, solidStuff, veilStuff, veilFront, beadShape, pinStuff]) thing.dispose(); renderer.dispose(); },
  });
}
