/**
 * SOLAR-1: draws the solar system for one moment. Light comes from where the
 * Sun is, so every phase, ring shadow and night side follows from the date.
 * Drawing only: it is handed dates and names, and reports taps. three.js (MIT).
 */
import { BODIES, LINE, MAP_EDGE, PLANETS, bodyById, mapPlace, mapRadius, pathOf, placeOf, reachOf, stanceOf, starAt } from "./solar-source.mjs";
import { STARS } from "./vendor/sky/star-data.mjs";
import { pixelsFor } from "./light.mjs";
import { createViewPace } from "./pace.mjs";
import { earthExtras, planetMap } from "./planet-maps.mjs";
import { finishing, milkyWay } from "./stage-kit.mjs";

const FLAT = { jupiter: 0.935, saturn: 0.902, uranus: 0.977, neptune: 0.983 }; // pole to pole, against the equator
const RING = { from: 74794 / 60268, to: 137035 / 60268 };
// Air and haze: colour and strength.
const AIR = { venus: ["#ffe2a8", 0.7], earth: ["#6db8ff", 0.8], mars: ["#ffb58a", 0.35], jupiter: ["#ffdcb4", 0.3], saturn: ["#ffe8bd", 0.3], uranus: ["#c4f4f6", 0.5], neptune: ["#8fc4ff", 0.6], pluto: ["#a9c8e8", 0.2] };
// The two maps are deeper blue than the planets are.
const PALE = { uranus: ["#bfe3e6", 0.55], neptune: ["#8fbfdc", 0.5] };
const TRAIL = { mercury: "#b9a894", venus: "#e8c98a", earth: "#62e5ff", mars: "#e39a6c", jupiter: "#e2bf7c", saturn: "#f0d9a6", uranus: "#a4e2e6", neptune: "#7fb3f0", pluto: "#cdbfb0" };
/** Farther out than this the planets sink into the light of the Sun, and the stars take over. */
const DOOR_FAR = 1400;
const DOUBLE = 2, FAR = 6000, ease = t => t * t * t * (10 + t * (6 * t - 15)), mix = (a, b, t) => a + (b - a) * t, smooth = (from, to, n) => { const t = Math.min(1, Math.max(0, (n - from) / (to - from))); return t * t * (3 - 2 * t); };
const FINISH = "\n#include <colorspace_fragment>\n";
const WORLD = "varying vec2 vUv; varying vec3 vN,vP; uniform float uFlat; void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*(normal*vec3(1.0,1.0/(uFlat*uFlat),1.0))); vec4 p=modelMatrix*vec4(position,1.0); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }";

export async function createSolarScene(canvas, { labels, phone, onPick, onScale = () => {} }) {
  const T = await import("./vendor/three/three-pulse.min.js");
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setClearColor("#000", 1);
  const scene = new T.Scene(), system = new T.Group(), camera = new T.PerspectiveCamera(38, 1, 0.1, FAR * 2), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  scene.add(system);
  const ball = new T.SphereGeometry(1, phone ? 40 : 96, phone ? 26 : 64), low = new T.SphereGeometry(1, 48, 32);
  let dirty = true;
  const seen = () => { dirty = true; }, picture = file => planetMap(T, file, { changed: seen });
  const ringMap = picture("saturn-ring"), color = hex => { const c = new T.Color(hex); return V(c.r, c.g, c.b); };
  const time = { value: 0 }, voiceLit = { value: 0 };

  const bodies = BODIES.map(b => {
    const uniforms = { uMap: { value: picture(b.id) }, uSun: { value: V(1) }, uFlat: { value: FLAT[b.id] ?? 1 }, uAir: { value: color(AIR[b.id]?.[0] ?? "#000") }, uHaze: { value: AIR[b.id]?.[1] ?? 0 }, uPale: { value: color(PALE[b.id]?.[0] ?? "#fff") }, uSoft: { value: PALE[b.id]?.[1] ?? 0 },
      uSea: { value: b.id === "earth" ? 1 : 0 }, uFill: { value: 0 }, uRing: { value: b.id === "saturn" ? ringMap : null }, uRinged: { value: b.id === "saturn" ? 1 : 0 }, uPole: { value: V(0, 1) }, uAt: { value: V() }, uSize: { value: 1 }, uTime: time, uVoice: voiceLit, uClouds: { value: null }, uNight: { value: null }, uSky: { value: 0 } };
    const material = b.id === "sun" ? new T.ShaderMaterial({ uniforms, vertexShader: WORLD, fragmentShader: `varying vec2 vUv; varying vec3 vN,vP; uniform sampler2D uMap; uniform float uTime,uVoice,uFill;
        float h(vec3 p){ return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.55); }
        float n(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
        void main(){ float f=max(dot(normalize(vN),normalize(cameraPosition-vP)),0.0); float boil=n(vN*9.0+uTime*0.12)*0.6+n(vN*24.0-uTime*0.2)*0.4;
          float cell=n(vN*60.0+uTime*0.3)*0.5+n(vN*130.0-uTime*0.35)*0.5;
          vec3 c=texture2D(uMap,vUv).rgb*(0.72+boil*0.62+(cell-0.5)*0.5)*mix(vec3(1.0,0.34,0.05),vec3(1.34,1.16,0.78),pow(f,0.75)); c*=mix(0.78,1.12,f); c+=vec3(0.42,0.20,0.03)*pow(f,3.0); c+=vec3(1.0,0.50,0.13)*(pow(1.0-f,2.4)*0.70+uVoice*0.35); c=1.12*(1.0-exp(-c*1.15)); gl_FragColor=vec4(c*vec3(1.12,1.0,0.92)*(1.0-uFill*0.45),1.0); ${FINISH} }` })
      : new T.ShaderMaterial({ uniforms, vertexShader: WORLD, fragmentShader: `varying vec2 vUv; varying vec3 vN,vP; uniform sampler2D uMap,uRing,uClouds,uNight; uniform vec3 uSun,uAir,uPale,uPole,uAt; uniform float uHaze,uSoft,uSea,uFill,uRinged,uSize,uSky; float h(vec3 p){ p=fract(p*0.3183+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); } float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
        void main(){ vec3 n=normalize(vN), v=normalize(cameraPosition-vP); float d=dot(n,uSun); vec3 raw=texture2D(uMap,vUv).rgb, c=mix(raw,uPale*(0.55+0.6*dot(raw,vec3(0.3,0.5,0.2))),uSoft); if(uRinged>0.5) c=mix(c,c*c*vec3(1.28,1.20,1.06),0.75);
          float haze=clamp(uHaze,0.0,1.0), lit=smoothstep(-0.02-0.12*haze,0.55,d)*(0.45+0.55*max(d,0.0));
          if(uRinged>0.5){ vec3 p=(vP-uAt)/uSize; float down=dot(uSun,uPole); if(abs(down)>0.001){ float t=-dot(p,uPole)/down; if(t>0.0){ float r=length(p+uSun*t); float s=(r-${RING.from.toFixed(4)})/${(RING.to - RING.from).toFixed(4)}; if(s>0.0&&s<1.0) lit*=1.0-0.82*texture2D(uRing,vec2(s,0.5)).a; } } }
          vec3 o=c*(lit*1.25+0.010+uFill*0.10);
          if(uSea>0.5){ float sea=smoothstep(0.01,0.10,raw.b-raw.r*1.25)*smoothstep(0.35,0.12,raw.g); o+=vec3(1.0,0.90,0.72)*sea*pow(max(dot(n,normalize(uSun+v)),0.0),70.0)*0.65*smoothstep(0.0,0.2,d); }
          if(uSky>0.0){ float cloud=smoothstep(0.12,0.92,texture2D(uClouds,vUv).r)*uSky; float a=vUv.x*6.2831853, b=(vUv.y-0.5)*3.1415927; vec3 q=vec3(cos(a)*cos(b),sin(b),sin(a)*cos(b)); float puff=n3(q*26.0)*0.5+n3(q*61.0)*0.3+n3(q*140.0)*0.2; cloud=clamp(cloud*(0.62+0.72*puff),0.0,1.0); float under=smoothstep(0.10,0.80,texture2D(uClouds,vUv+vec2(0.0018,-0.0012)).r)*uSky; o*=1.0-0.4*under*(1.0-cloud); o=mix(o,vec3(0.90,0.94,0.99)*(0.80+0.34*puff)*(lit*1.12+0.008+uFill*0.10),cloud*0.9); o+=texture2D(uNight,vUv).rgb*vec3(1.35,0.98,0.6)*(1.0-smoothstep(-0.14,0.06,d))*(1.0-cloud*0.7)*1.7*uSky*(1.0-uFill); }
          float rim=pow(1.0-max(dot(n,v),0.0),3.2); o+=uAir*uHaze*rim*smoothstep(-0.25,0.45,d)*0.85; float top=max(o.r,max(o.g,o.b)); o*=top>0.5?(0.5+0.46*(1.0-exp(-(top-0.5)*1.7)))/top:1.0; gl_FragColor=vec4(o,1.0); ${FINISH} }` });
    const mesh = new T.Mesh(ball, material); mesh.matrixAutoUpdate = false; system.add(mesh);
    const item = { ...b, mesh, uniforms, at: V(), r: 1, north: V(0, 1), full: 1, tag: document.createElement("span") };
    if (AIR[b.id]) { // the thin glow past the edge
      item.air = new T.Mesh(low, new T.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.BackSide, vertexShader: WORLD,
        fragmentShader: `varying vec3 vN,vP; uniform vec3 uSun,uAir; uniform float uHaze; void main(){ vec3 n=normalize(vN); float f=-dot(n,normalize(cameraPosition-vP)); float day=smoothstep(-0.24,0.48,dot(n,uSun));
          float depth=clamp(f/0.33,0.0,1.0);
          float g=depth*depth*(0.32+0.68*depth)*day;
          vec3 colour=mix(uAir,vec3(1.0,0.63,0.32),0.32*(1.0-day));
          gl_FragColor=vec4(colour*g*uHaze*0.58,1.0); ${FINISH} }` })); item.air.matrixAutoUpdate = false; system.add(item.air);
    }
    item.tag.className = "solar-tag"; item.tag.hidden = true; /* until it has a place */ item.tag.dataset.kind = b.kind; item.tag.textContent = b.name; labels.append(item.tag); return item;
  });
  const by = Object.fromEntries(bodies.map(b => [b.id, b])), sun = by.sun, saturn = by.saturn;
  // Sharp pictures, clouds and city lights come when she flies close, on a PC.
  let extras = null; function finer(id) {
    if (phone || !id) return; by[id].uniforms.uMap.value.finer(); if (id !== "earth" || extras) return;
    const { uClouds, uNight, uSky } = by.earth.uniforms; let left = 2; extras = earthExtras(T, () => { if (--left === 0) uSky.value = 1; dirty = true; }); uClouds.value = extras.clouds; uNight.value = extras.night;
  }

  const ring = new T.Mesh(new T.PlaneGeometry(2 * RING.to, 2 * RING.to), new T.ShaderMaterial({ transparent: true, side: DOUBLE, depthWrite: false, uniforms: { uRing: { value: ringMap }, uSun: saturn.uniforms.uSun, uPole: saturn.uniforms.uPole, uFill: saturn.uniforms.uFill },
    vertexShader: "varying vec2 vAt; varying vec3 vP,vL; void main(){ vAt=position.xy; vL=mat3(modelMatrix)*position; vec4 p=modelMatrix*vec4(position,1.0); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }",
    fragmentShader: `varying vec2 vAt; varying vec3 vP,vL; uniform sampler2D uRing; uniform vec3 uSun,uPole; uniform float uFill; void main(){ float r=length(vAt), s=(r-${RING.from.toFixed(4)})/${(RING.to - RING.from).toFixed(4)}; if(s<0.0||s>1.0)discard; vec4 c=texture2D(uRing,vec2(s,0.5));
        vec3 q=normalize(vL)*r; float along=dot(q,uSun), away=length(q-uSun*along), shade=along<0.0?smoothstep(0.97,1.02,away):1.0; float same=step(0.0,dot(uSun,uPole)*dot(cameraPosition-vP,uPole)); float lit=mix(0.42,1.05,same)*mix(shade,1.0,uFill*0.12);
        gl_FragColor=vec4(c.rgb*(lit*0.95+0.02),c.a); ${FINISH} }` })); ring.matrixAutoUpdate = false; ring.renderOrder = 2; system.add(ring);

  // The Sun's light around it: two soft sprites.
  const glowMap = new T.CanvasTexture((() => { const c = document.createElement("canvas"); c.width = c.height = 256; const pen = c.getContext("2d"), g = pen.createRadialGradient(128, 128, 0, 128, 128, 128); for (let i = 0; i <= 16; i++) { const t = i / 16; g.addColorStop(t, `rgba(255,255,255,${((1 - t) ** 3.2).toFixed(4)})`); } pen.fillStyle = g; pen.fillRect(0, 0, 256, 256); return c; })());
  const glows = [["#ff9a3c", 4.4, phone ? 0.85 : 0.42], ["#ff5a1c", 13, phone ? 0.20 : 0.10]].map(([tint, size, opacity]) => { const s = new T.Sprite(new T.SpriteMaterial({ map: glowMap, color: tint, opacity, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); s.userData = { size, opacity }; s.renderOrder = 1; system.add(s); return s; });

  // Its corona: long thin rays that change slowly.
  const corona = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uTime: time, uVoice: voiceLit, uAt: { value: V() }, uSize: { value: 1 }, uFill: { value: 0 } },
    vertexShader: "varying vec2 p; uniform vec3 uAt; uniform float uSize; void main(){ p=position.xy*4.2; vec4 c=viewMatrix*vec4(uAt,1.0); c.xy+=p*uSize; gl_Position=projectionMatrix*c; }",
    fragmentShader: `varying vec2 p; uniform float uTime,uVoice,uFill; float h(vec3 q){ return fract(sin(dot(q,vec3(12.99,78.23,37.72)))*43758.55); } float n(vec3 q){ vec3 i=floor(q),f=fract(q); f=f*f*(3.0-2.0*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){ float r=length(p); vec2 way=p/max(r,0.001); float ray=n(vec3(way*4.0,r*0.35-uTime*0.05))*0.55+n(vec3(way*13.0,r*0.8-uTime*0.10))*0.30+n(vec3(way*34.0,r*1.3-uTime*0.16))*0.15; float out_=max(r-0.98,0.0), fade=smoothstep(4.2,2.2,r);
        float g=exp(-out_*4.6)*0.80+exp(-out_*1.9)*pow(ray,3.0)*1.25; gl_FragColor=vec4(mix(vec3(0.95,0.20,0.03),vec3(1.0,0.72,0.34),exp(-out_*2.6))*g*fade*(0.75+uVoice*0.6)*(1.0-uFill*0.75),1.0); ${FINISH} }` })); corona.frustumCulled = false; corona.renderOrder = 1; system.add(corona);

  // Paths: ribbons of light, brightest just behind the planet, fading round to
  // where it will be, and clear of the planet itself.
  const paths = []; let pathStart = Date.now();
  const steps = phone ? 180 : 360, wideLine = { value: 1.5 }, frameSize = { value: new T.Vector2(1, 1) };
  const lines = PLANETS.map(p => {
    const shape = new T.BufferGeometry(), index = []; for (let i = 0; i < steps; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); shape.setIndex(index);
    for (const [name, size] of [["position", 3], ["next", 3], ["part", 2]]) shape.setAttribute(name, new T.BufferAttribute(new Float32Array((steps + 1) * 2 * size), size));
    const uniforms = { uNow: { value: 0 }, uTint: { value: color(TRAIL[p.id]) }, uOn: { value: 1 }, uAt: { value: V() }, uClear: { value: 1 }, uWide: wideLine, uFrame: frameSize };
    const line = new T.Mesh(shape, new T.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, side: DOUBLE, blending: T.AdditiveBlending, vertexShader: "attribute vec3 next; attribute vec2 part; varying vec2 vPart; varying vec3 vP; uniform float uWide; uniform vec2 uFrame; void main(){ vPart=part; vP=position; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0), q=projectionMatrix*modelViewMatrix*vec4(position+next,1.0); vec2 way=(q.xy*p.w-p.xy*q.w)*uFrame; float far=length(way); way=far>1e-9?way/far:vec2(1.0,0.0); p.xy+=vec2(-way.y,way.x)*part.y*(uWide+1.0)/uFrame*p.w; gl_Position=p; }",
      fragmentShader: `varying vec2 vPart; varying vec3 vP; uniform float uNow,uOn,uClear,uWide; uniform vec3 uTint,uAt; void main(){ float back=fract(vPart.x+uNow), edge=1.0-smoothstep(uWide-0.4,uWide+1.0,abs(vPart.y)*(uWide+1.0)); gl_FragColor=vec4(uTint*(0.10+1.05*pow(1.0-back,3.0))*uOn*edge*smoothstep(uClear*1.25,uClear*3.2,distance(vP,uAt)),1.0); ${FINISH} }` })); line.frustumCulled = false; system.add(line); paths.push({ id: p.id, period: p.period * 86400000, uniforms, shape }); return line;
  });
  /** Draws every path as it is around one day; over centuries they shift a little. */
  function trace(day) {
    pathStart = day; for (const { id, shape } of paths) {
      const spots = pathOf(id, new Date(day), steps).map(at => { const far = Math.hypot(...at), reach = reachOf(far); return at.map(n => n / far * reach); }), { position, next, part } = shape.attributes;
      for (let i = 0; i <= steps; i++) { const at = spots[i % steps], on = spots[(i + 1) % steps]; for (const side of [0, 1]) { const k = i * 2 + side; position.setXYZ(k, ...at); next.setXYZ(k, ...on.map((n, axis) => n - at[axis])); part.setXY(k, i / steps, side * 2 - 1); } }
      position.needsUpdate = next.needsUpdate = part.needsUpdate = true;
    }
  }
  trace(pathStart);
  const circle = new T.BufferGeometry(); circle.setAttribute("position", new T.BufferAttribute(new Float32Array(Array.from({ length: 128 }, (_, i) => [Math.cos(i / 64 * Math.PI), Math.sin(i / 64 * Math.PI), 0]).flat()), 3));
  const loops = BODIES.filter(b => b.of).map(b => { const line = new T.LineLoop(circle, new T.LineBasicMaterial({ color: b.of === "earth" ? "#62e5ff" : "#e2bf7c", transparent: true, opacity: 0.3, depthWrite: false })); system.add(line); return { ...b, line }; });

  // The Milky Way and the real stars, in their real places and colours.
  const equator = new T.Matrix3().set(...[0, 1, 2].flatMap(axis => [starAt(0, 0)[axis], starAt(90, 0)[axis], starAt(0, 90)[axis]])), band = milkyWay(T, { equator, strength: 0.62, changed: seen }); system.add(band);
  const count = STARS.length / 4, spots = new Float32Array(count * 3), look = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) { spots.set(starAt(STARS[i * 4], STARS[i * 4 + 1]), i * 3); look.set([STARS[i * 4 + 2], STARS[i * 4 + 3]], i * 2); }
  const starShape = new T.BufferGeometry(); starShape.setAttribute("position", new T.BufferAttribute(spots, 3)); starShape.setAttribute("look", new T.BufferAttribute(look, 2));
  const starUniforms = { uPixel: { value: 1 } }, stars = new T.Points(starShape, new T.ShaderMaterial({ uniforms: starUniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute vec2 look; varying vec3 vC; uniform float uPixel; void main(){ float p=pow(2.512,-look.x*0.6); vC=mix(vec3(0.68,0.82,1.0),vec3(1.0,0.74,0.46),clamp(look.y*0.62+0.1,0.0,1.0))*clamp(0.42+p*1.4,0.0,2.0); gl_PointSize=clamp(2.4+p*11.0,2.4,18.0)*uPixel; gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position*${FAR}.0,1.0); gl_Position.z=gl_Position.w*0.99999; }`,
    fragmentShader: "varying vec3 vC; void main(){ float r=length(gl_PointCoord-0.5); if(r>0.5)discard; gl_FragColor=vec4(mix(vC,vec3(length(vC)*0.6),smoothstep(0.16,0.0,r))*(smoothstep(0.20,0.0,r)+pow(1.0-r*2.0,3.0)*0.55),1.0); }" })); stars.frustumCulled = false; stars.renderOrder = -1; system.add(stars);

  // BELT-1: the two belts of small bodies, between Mars and Jupiter and past Neptune. Where they lie, how wide and tilted they
  // are, the gaps Jupiter keeps empty and how fast each goes round are real; the single stones stand for a million, no one of them is a real one.
  const belt = (() => {
    const inner = phone ? 1500 : 5200, outer = phone ? 500 : 1700, all = inner + outer, at = new Float32Array(all * 3), look = new Float32Array(all * 4); let seed = 7;
    const any = () => (seed = (seed * 16807) % 2147483647) / 2147483647, bell = () => (any() + any() + any() - 1.5) / 1.5, gaps = [2.5, 2.82, 2.96, 3.28];
    for (let i = 0; i < all; i++) {
      let au; do au = i < inner ? 2.12 + 1.2 * any() : 42 + 4.5 * bell(); while (gaps.some(gap => Math.abs(au - gap) < 0.022)); const size = any() ** 5;
      at.set([any() * Math.PI * 2, reachOf(au * (1 + 0.05 * bell())), bell() * (i < inner ? 0.17 : 0.13)], i * 3); look.set([Math.PI * 2 / (365.25 * au ** 1.5), any() * Math.PI * 2, size, i < inner ? any() : 2], i * 4);
    }
    const shape = new T.BufferGeometry(); shape.setAttribute("position", new T.BufferAttribute(at, 3)); shape.setAttribute("look", new T.BufferAttribute(look, 4));
    const uniforms = { uDays: { value: 0 }, uOn: { value: 1 }, uPixel: starUniforms.uPixel };
    const made = new T.Points(shape, new T.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `attribute vec4 look; varying vec3 vC; uniform float uDays,uOn,uPixel;
        void main(){ float a=position.x-uDays*look.x; vec3 p=vec3(cos(a)*position.y,sin(a+look.y)*position.y*position.z,sin(a)*position.y); vec4 e=viewMatrix*vec4(p,1.0);
          float near=clamp(150.0/max(-e.z,1.0),0.35,2.2); vC=(look.w>1.5?vec3(0.50,0.68,1.0)*0.34:mix(vec3(1.0,0.72,0.42),vec3(0.80,0.86,1.0),look.w)*0.46)*(0.35+look.z*1.6)*uOn*smoothstep(4.0,16.0,-e.z); gl_PointSize=(1.5+look.z*2.6)*near*uPixel; gl_Position=projectionMatrix*e; }`,
      fragmentShader: "varying vec3 vC; void main(){ float r=length(gl_PointCoord-0.5); if(r>0.5)discard; gl_FragColor=vec4(vC*smoothstep(0.5,0.12,r),1.0); }" }));
    made.frustumCulled = false; made.uniforms = uniforms; system.add(made); return made;
  })();

  // --- Where everything is at one moment.
  let date = new Date(), spinDate = date, sizes = false, line = 0, focus = null, near = 1;
  const X = V(), Y = V(), Z = V(), v = V(), w = V(), m = new T.Matrix4(), q = new T.Quaternion();
  let placedAt = null, deep = null, loading = null, outside = false, after = null;
  function place() {
    const t = ease(line), sunk = 1 - smooth(620, 1300, eye.far), key = `${sunk}|${date.getTime()}|${spinDate.getTime()}|${line}|${near}|${bodies.map(b => b.full).join()}`; if (key === placedAt) return; placedAt = key;
    for (const b of bodies) {
      const map = mapPlace(b.id, date), row = LINE[b.id]; b.at.set(...map); b.r = mapRadius(b.id);
      b.r *= b.full * (b.id === "sun" ? 1 : sunk); if (b.of === "jupiter") b.r *= near;
      if (row) { b.at.lerp(v.set(row.at[0], row.at[1], row.at[2]), t); b.r = Math.exp(mix(Math.log(b.r), Math.log(row.r), t)); if (b.id === "sun" && t < 1) b.at.x = -b.r * t; } else b.r *= 1 - t;
      const stance = stanceOf(b.id, b.of ? date : spinDate); Y.set(...stance.north); X.set(...stance.prime).addScaledVector(Y, -X.dot(Y)).normalize(); Z.copy(X).cross(Y); b.north.copy(Y);
      const f = b.uniforms.uFlat.value, r = Math.max(b.r, 1e-5); m.set(X.x * r, Y.x * r * f, Z.x * r, b.at.x, X.y * r, Y.y * r * f, Z.y * r, b.at.y, X.z * r, Y.z * r * f, Z.z * r, b.at.z, 0, 0, 0, 1); b.mesh.matrix.copy(m); b.mesh.matrixWorldNeedsUpdate = true; b.mesh.visible = b.r > 0.01;
      if (b.air) { const s = 1.06; b.air.matrix.set(X.x * r * s, Y.x * r * f * s, Z.x * r * s, b.at.x, X.y * r * s, Y.y * r * f * s, Z.y * r * s, b.at.y, X.z * r * s, Y.z * r * f * s, Z.z * r * s, b.at.z, 0, 0, 0, 1); b.air.matrixWorldNeedsUpdate = true; }
      // A moon is lit as its planet is; in the line-up the light comes from the front.
      const from = b.of ? by[b.of].at : b.at; b.uniforms.uSun.value.copy(from).multiplyScalar(-1).normalize().lerp(v.set(-0.55, 0.38, 0.75).normalize(), t).normalize(); b.uniforms.uFill.value = t; b.uniforms.uPole.value.copy(Y); b.uniforms.uAt.value.copy(b.at); b.uniforms.uSize.value = r;
      if (b.id === "saturn") ring.matrix.set(X.x * r, Z.x * r, Y.x * r, b.at.x, X.y * r, Z.y * r, Y.y * r, b.at.y, X.z * r, Z.z * r, Y.z * r, b.at.z, 0, 0, 0, 1), ring.matrixWorldNeedsUpdate = true;
    }
    if (Math.abs(date - pathStart) > 40 * 365.25 * 86400000) trace(date.getTime());
    belt.uniforms.uDays.value = (date - Date.UTC(2000, 0, 1, 12)) / 86400000; belt.uniforms.uOn.value = (1 - t) * sunk; belt.visible = belt.uniforms.uOn.value > 0.01;
    for (const p of paths) { p.uniforms.uAt.value.copy(by[p.id].at); p.uniforms.uClear.value = by[p.id].r * (p.id === "saturn" ? 1.9 : 1); p.uniforms.uNow.value = (((date.getTime() - pathStart) / p.period) % 1 + 1) % 1; p.uniforms.uOn.value = (1 - t) * sunk * (focus === "pluto" ? 0.35 : 0.06 + 0.94 * by.pluto.full); } for (const l of lines) l.visible = t < 0.98;
    for (const l of loops) { // the circle through the moon, around its planet
      const parent = by[l.of], up = l.of === "jupiter" ? by.jupiter.north : (() => { const a = placeOf("moon", date), b = placeOf("moon", new Date(date.getTime() + 5 * 86400000)); return v.set(...a).cross(w.set(...b)).normalize(); })();
      l.line.position.copy(parent.at); l.line.quaternion.setFromUnitVectors(Z.set(0, 0, 1), up); l.line.scale.setScalar(by[l.id].at.distanceTo(parent.at)); l.line.material.opacity = 0.3 * sunk * (1 - t) * (l.of === "jupiter" ? near : 1); l.line.visible = l.line.material.opacity > 0.01;
    }
    corona.material.uniforms.uAt.value.copy(sun.at); corona.material.uniforms.uSize.value = sun.r; corona.material.uniforms.uFill.value = t; corona.visible = t < 0.98;
    for (const s of glows) { s.position.copy(sun.at); s.scale.setScalar(sun.r * mix(s.userData.size, s.userData.size > 6 ? 3 : 2.5, t)); }
  }

  // --- The camera circles whatever is chosen.
  // In a low window the picture is small and ends at the card: Neptune was cut in half there.
  const squat = matchMedia("(min-width:600px) and (max-height:520px)");
  const HOME = () => ({ yaw: 0.55, pitch: 0.5, far: MAP_EDGE * 0.95 / half() * Math.max((squat.matches ? 1.14 : 1) / (camera.aspect * free()), 0.70 / tall()) }), eye = { yaw: 0.2, pitch: 1.1, far: 420, at: V() };
  let goal = null, panel = { left: 0, right: 0, top: 0, bottom: 0 };
  const free = () => Math.max(0.35, 1 - (panel.left + panel.right) / Math.max(1, canvas.clientWidth)), tall = () => Math.max(0.4, 1 - (panel.top + panel.bottom) / Math.max(1, canvas.clientHeight)), half = () => Math.tan(camera.fov * Math.PI / 360);
  const aim = out => focus ? out.copy(by[focus].at) : sizes ? out.set((LINE.end - 2.2) / 2, 0, 0).multiplyScalar(ease(line)) : out.set(0, 0, 0);
  function wantFar(id) { if (id) { const wide = id === "saturn" ? RING.to : id === "jupiter" ? 1.35 : 1.15; return Math.max(id === "saturn" ? 0.62 / tall() : 1 / tall(), 1 / (camera.aspect * free())) * (sizes ? LINE[id]?.r ?? 1 : mapRadius(id)) * wide / half() * 1.1; } if (sizes) return (LINE.end + 4) / 2 / half() / camera.aspect / free(); return HOME().far; }
  function toward(id) { // stand on the sunny side, a little round from the light
    if (sizes) return { yaw: 0, pitch: 0.04 }; if (!id) return HOME(); if (id === "sun") return { yaw: eye.yaw, pitch: 0.25 }; const b = bodyById(id), at = mapPlace(b.of ?? id, date); return { yaw: Math.atan2(-at[0], -at[2]) + 0.85, pitch: id === "saturn" ? 0.34 : 0.2 };
  }
  function fly(id, { moving = true } = {}) {
    if (outside) { if (!moving) arrive(); else { deep.go("door", { quick: true }); dirty = true; after = () => { arrive(); fly(id, { moving }); }; return; } }
    if (id && sizes && !LINE[id]) sizes = false; focus = id; finer(id); const to = toward(id), far = wantFar(id); let turn = (to.yaw - eye.yaw) % (Math.PI * 2); if (turn > Math.PI) turn -= Math.PI * 2; if (turn < -Math.PI) turn += Math.PI * 2;
    after = null; goal = { t: 0, from: { yaw: eye.yaw, pitch: eye.pitch, far: eye.far, at: eye.at.clone() }, yaw: eye.yaw + turn, pitch: to.pitch, far, time: moving ? 2.4 : 0 }; idle = 0; spin.x = spin.y = 0; dirty = true;
  }
  // --- Past the last planet: the stars, the galaxies and all the rest (universe-scene.mjs).
  function reach() {
    return loading ??= import("./universe-scene.mjs").then(({ createUniverse }) => createUniverse(T, { renderer, camera, canvas, labels, phone, equator, changed: seen, free, tall, panel: () => panel }))
      .then(async made => { scene.add(made.root); await finish.warm([made.root]); deep = made; return made; }).catch(error => { loading = null; throw error; });
  }
  function leave() { deep.enter({ yaw: eye.yaw, pitch: eye.pitch }); outside = true; system.visible = false; renderer.setClearColor("#000", 1); for (const b of bodies) b.tag.hidden = true; goal = null; after = null; dirty = true; }
  function arrive() { outside = false; system.visible = true; renderer.setClearColor("#000", 1); focus = null; Object.assign(eye, { yaw: deep.look.yaw, pitch: deep.look.pitch, far: DOOR_FAR * 0.98 }); eye.at.set(0, 0, 0); deep.hide(); goal = null; after = null; dirty = true; }
  /** Fly to a place or a scale beyond the planets. */
  async function visit(id, opts = {}) {
    await reach(); const moving = opts.moving !== false; if (outside) { after = null; deep.go(id, opts); dirty = true; return; }
    sizes = false; focus = null; goal = { t: 0, from: { yaw: eye.yaw, pitch: eye.pitch, far: eye.far, at: eye.at.clone() }, yaw: eye.yaw + 0.25, pitch: Math.max(0.3, Math.min(0.7, eye.pitch)), far: DOOR_FAR, time: moving ? 1.9 : 0, straight: true }; dirty = true;
    after = () => { leave(); deep.go(id, opts); };
  }
  function setSizes(on, opts) { sizes = on; if (!on && line === 0) return; fly(null, opts); }
  let motion = () => true, voice = () => 0, tick = () => null, live = false, last = 0, idle = 0; const spin = { x: 0, y: 0 };
  const pace = createViewPace(() => resize());
  function loop(now) {
    if (!live) return; pace.next(loop); if (!pace.due(now)) return; const moving = motion(), gone = Math.min(0.5, (now - last) / 1000 || 0.016), dt = Math.min(0.05, gone); last = now;
    const told = tick(gone); if (told) { if (Math.abs(told.date - date) > (phone ? 20000 : 1000)) { dirty = true; date = told.date; spinDate = told.spin; } }
    if (outside) {
      if (moving) { time.value += dt; deep.time.value += dt; } if (deep.step(gone, moving)) dirty = true; if (moving && !phone) dirty = true; if (phone && !deep.flying && !fingers.size && deep.focus === "black-hole" && moving) dirty = true;
      if (dirty) { dirty = false; deep.draw(voice()); finish.render(); deep.names(); } if (after && !deep.flying) after(); return;
    }
    const wantLine = sizes ? 1 : 0; if (line !== wantLine) { line = moving ? Math.max(0, Math.min(1, line + Math.sign(wantLine - line) * gone / 2.2)) : wantLine; dirty = true; }
    const home = focus === "jupiter" || bodyById(focus)?.of === "jupiter" ? 1 : 0; if (near !== home) { near = moving ? Math.max(0, Math.min(1, near + Math.sign(home - near) * gone / 1.4)) : home; dirty = true; }
    // Up close, the others draw back: squeezed distances would hang Jupiter over Earth.
    const family = bodyById(focus)?.of ?? focus; for (const b of bodies) { const want = !focus || sizes || b.id === "sun" || b.id === family || b.of === family ? 1 : 0.22; if (b.full !== want) { b.full = moving ? b.full + (want - b.full) * (1 - Math.exp(-gone * 3)) : want; if (Math.abs(b.full - want) < 0.004) b.full = want; dirty = true; } }
    if (goal) { goal.t = goal.time ? Math.min(1, goal.t + gone / goal.time) : 1; dirty = true; }
    if (moving && (!phone || Math.abs(spin.x) + Math.abs(spin.y) > 0.002)) { time.value += dt; dirty = true; idle += dt; if (!fingers.size && !goal) { const drift = sizes || phone ? 0 : Math.min(1, Math.max(0, idle - 2) / 3) * (focus ? 0.03 : 0.015); eye.yaw += (spin.x + drift) * dt; tilt(spin.y * dt); spin.x *= Math.exp(-dt * 3); spin.y *= Math.exp(-dt * 3); } }
    if (dirty) { dirty = false; draw(voice()); } if (after && !goal) after();
  }
  const finish = finishing(T, { renderer, scene, camera, phone, glow: [0.34, 0.6, 1] });
  const tilt = by => { eye.pitch = Math.max(-1.45, Math.min(1.45, eye.pitch + by)); };
  function draw(level) {
    place(); aim(w);
    if (goal) { const e = ease(goal.t), g = goal; eye.yaw = mix(g.from.yaw, g.yaw, e); eye.pitch = mix(g.from.pitch, g.pitch, e); // rise a little on a long trip, so the way there is seen
      const trip = g.from.at.distanceTo(w); eye.far = Math.exp(mix(Math.log(g.from.far), Math.log(g.far), e)) + (g.straight ? 0 : Math.sin(Math.PI * e) * trip * 0.35); eye.at.lerpVectors(g.from.at, w, e); if (g.t >= 1) goal = null; }
    else eye.at.copy(w);
    voiceLit.value = level; const c = Math.cos(eye.pitch); camera.position.set(Math.sin(eye.yaw) * c, Math.sin(eye.pitch), Math.cos(eye.yaw) * c).multiplyScalar(eye.far).add(eye.at); camera.lookAt(eye.at); camera.near = Math.max(0.01, Math.min(1, eye.far * 0.02));
    camera.setViewOffset(canvas.clientWidth, canvas.clientHeight, (panel.right - panel.left) / 2, (panel.bottom - panel.top) / 2, canvas.clientWidth, canvas.clientHeight); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    glows.forEach(s => { s.material.opacity = s.userData.opacity * (1 + level * 0.8); }); const px = renderer.getPixelRatio(); starUniforms.uPixel.value = px; wideLine.value = 0.6 * px; finish.render(); tags();
  }
  /** Where a body is on screen, and how big. */
  function screen(b) { v.copy(b.at).sub(camera.position); const deep = v.dot(camera.getWorldDirection(X)); w.copy(b.at).project(camera); return { x: (w.x + 1) / 2 * canvas.clientWidth, y: (1 - w.y) / 2 * canvas.clientHeight, deep, r: deep > 0 ? b.r / Math.sqrt(Math.max(deep * deep - b.r * b.r, 1e-6)) / half() * canvas.clientHeight / 2 : 0 }; }
  /** Behind another body, so not to be named or tapped. */
  const hidden = (b, p, all) => all.some(o => o.b !== b && o.p.deep < p.deep && o.p.deep > 0 && Math.hypot(o.p.x - p.x, o.p.y - p.y) < o.p.r * 0.96);
  function tags() {
    const parent = bodyById(focus)?.of ?? focus, all = bodies.map(b => ({ b, p: screen(b) })), taken = [], frameWide = canvas.clientWidth, frameTall = canvas.clientHeight;
    const rank = b => b.id === focus ? 0 : b.id === "sun" ? 1 : b.of && b.of === parent ? 2 : b.of ? 9 : 3;
    const shown = ({ b, p }) => !(b.id === focus && panel.right) && b.r > 0.01 && p.deep > 0 && !(b.of && b.of !== parent && !(sizes && b.id === "moon")) && !(sizes && b.id === "sun") && !(b.of && line > 0 && b.of === "jupiter") && !hidden(b, p, all);
    // Names keep clear of each other and of every world, not only of their own.
    const worlds = all.filter(o => o.b.mesh.visible && !(sizes && o.b === sun) && o.p.deep > 0 && o.p.r > 1.5), clear = (x, y, w, own) => !taken.some(t => Math.abs(t.x - x) < (t.w + w) / 2 && Math.abs(t.y - y) < 21) && !worlds.some(({ b, p }) => b !== own && Math.hypot(Math.max(0, Math.abs(p.x - x) - w / 2), Math.max(0, Math.abs(p.y - y - 10) - 9)) < p.r + 2);
    for (const o of all.slice().sort((a, c) => rank(a.b) - rank(c.b) || c.p.r - a.p.r)) {
      const { b, p } = o, w = b.name.length * 8 + 14, r = Math.min(p.r, 4000), under = r * (b.id === "saturn" && sizes ? 1.35 : 1); let at = null;
      if (shown(o)) { const ways = [[0, under + 9], [0, -under - 29], [r + 7 + w / 2, -10], [-r - 7 - w / 2, -10]]; const kept = sizes ? 0 : b.way; if (kept) ways.unshift(ways.splice(kept, 1)[0]); const order = kept ? [kept, ...[0, 1, 2, 3].filter(k => k !== kept)] : [0, 1, 2, 3];
        for (const [k, [dx, dy]] of ways.entries()) { const x = p.x + dx, y = p.y + dy; if (x < panel.left + w / 2 || x > frameWide - panel.right - w / 2 || y < 66 || y > frameTall - Math.max(24, panel.bottom + 22) || !clear(x, y, w, b)) continue; at = { x, y, w }; b.way = order[k]; break; } }
      b.tag.hidden = !at; if (at) { taken.push(at); b.tag.toggleAttribute("data-on", b.id === focus); b.tag.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px) translate(-50%,0)`; }
    }
  }
  function hit(x, y) {
    const parent = bodyById(focus)?.of ?? focus, all = bodies.filter(b => b.mesh.visible && !(b.of && b.of !== parent && !sizes)).map(b => ({ b, p: screen(b) })).filter(o => o.p.deep > 0); let best = null;
    for (const { b, p } of all) { if (hidden(b, p, all)) continue; const d = Math.hypot(p.x - x, p.y - y), out = d - p.r; if (out < (phone ? 24 : 16) && (!best || (out <= 0 && best.out <= 0 ? p.deep < best.deep : out < best.out))) best = { id: b.id, out, deep: p.deep }; }
    return best?.id ?? null;
  }
  function resize() { const { clientWidth: x, clientHeight: y } = canvas; if (!x || !y) return; const was = wantFar(focus); const px = pace.sharpness * pixelsFor(phone, 2); finish.size(x, y, px); frameSize.value.set(x * px / 2, y * px / 2); camera.aspect = x / y; if (goal) goal.far = wantFar(focus); else if (!outside) eye.far *= wantFar(focus) / was; deep?.resize(); dirty = true; }
  const stop = new AbortController(), on = { signal: stop.signal }, fingers = new Map(); let moved = 0, pinch = 0;
  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const zoomBy = more => {
    if (outside) { after = null; const door = deep.zoomBy(more); if (door === "in") { arrive(); onScale("planets"); } else if (door) onScale(door === "scale" ? deep.scale : door); dirty = true; return; }
    goal = null; after = null; if (more < 1 && !sizes && eye.far > 500) { void reach().catch(() => {}); if (focus) { onPick(null); return; } if (deep && eye.far / more >= DOOR_FAR) { leave(); onScale("stars"); return; } } const least = focus ? by[focus].r * 1.35 : 8; eye.far = Math.max(least, Math.min(sizes ? 260 : deep && !focus ? DOOR_FAR : 520, eye.far / more)); idle = 0; dirty = true; };
  function swing(dx, dy) { if (outside) { deep.swing(dx, dy); dirty = true; return; } goal = null; eye.yaw -= dx; tilt(dy); idle = 0; dirty = true; }
  canvas.addEventListener("pointerdown", e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); spin.x = spin.y = 0; idle = 0; if (fingers.size === 1) moved = 0; else { pinch = spread(); moved = 99; } }, on);
  canvas.addEventListener("pointermove", e => { const was = fingers.get(e.pointerId); if (!was) return; const dx = e.clientX - was.x, dy = e.clientY - was.y; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 2) { const now = spread(); if (pinch && now) zoomBy(now / pinch); pinch = now; return; } moved += Math.abs(dx) + Math.abs(dy); if (moved < 6) return; swing(dx * 0.006, dy * 0.006); spin.x = Math.max(-3, Math.min(3, -dx * 0.25)); spin.y = Math.max(-3, Math.min(3, dy * 0.25)); if (outside) { Object.assign(deep.spin, spin); spin.x = spin.y = 0; } }, on);
  const lift = e => { const one = fingers.size === 1; if (!fingers.delete(e.pointerId)) return; dirty = true; if (one && moved < 6 && e.type === "pointerup") { const box = canvas.getBoundingClientRect(), id = (outside ? deep.hit : hit)(e.clientX - box.left, e.clientY - box.top); if (id) onPick(id); } };
  canvas.addEventListener("pointerup", lift, on); canvas.addEventListener("pointercancel", lift, on);
  canvas.addEventListener("wheel", e => { e.preventDefault(); zoomBy(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.003)); }, { signal: stop.signal, passive: false });
  const watcher = new ResizeObserver(resize); watcher.observe(canvas); resize();
  await finish.ready();
  return Object.freeze({ fly, visit, setSizes, swing: (x, y) => { swing(x, y); spin.x = spin.y = 0; }, zoomBy, hit: (x, y) => (outside ? deep.hit : hit)(x, y), get outside() { return outside; }, get deep() { return deep; },
    setPanels(next) { if (Object.keys(panel).every(side => next[side] === panel[side])) return; panel = next; if (goal) goal.far = wantFar(focus); dirty = true; },
    start(given) { ({ motion, voice, tick } = given); if (live) return; live = true; last = performance.now(); dirty = true; pace.next(loop); }, stop() { live = false; pace.stop(); },
    dispose() { live = false; pace.stop(); stop.abort(); watcher.disconnect(); labels.replaceChildren(); for (const b of bodies) b.uniforms.uMap.value.letGo(); ringMap.letGo(); deep?.dispose(); band.letGo(); extras?.clouds.letGo(); extras?.night.letGo(); finish.dispose(); renderer.dispose(); },
    where: id => { const p = screen(by[id]); return { x: p.x, y: p.y, r: p.r }; }, get focus() { return focus; }, get flying() { return Boolean(goal || after || (outside && deep.flying)); }, get sizes() { return sizes; } });
}
