/**
 * SKY-APP-1: the sky as a dome you stand inside.
 *
 * Stars, figures and the Milky Way are fixed to one frame that is turned
 * by the matrix sky-math.mjs works out, so dragging time wheels the whole
 * sky the way it really turns. Moon and planets are placed one by one.
 * Star places, brightness and colour are the catalogue's, and the Milky Way
 * is the real one. In the wide view the Moon and the planets are drawn larger
 * than life, and the docs say so. Come close and they are at true size
 * (sky-glass.mjs). The sea and the mountains are scenery (sky-land.mjs).
 *
 * Drawing only. It is handed a sky and reports taps. Uses three.js (MIT).
 */
import { STARS } from "./vendor/sky/star-data.mjs";
import { TARGETS, catalogueVector, closeUp, compass } from "./sky-math.mjs";
import { finishShaders, pixelsFor } from "./light.mjs";
import { createViewPace } from "./pace.mjs";
import { finishing, milkyMap } from "./stage-kit.mjs";
import { createAir, createLand, landMap } from "./sky-land.mjs";
import { createGlass } from "./sky-glass.mjs";

const RAD = Math.PI / 180;
const FIGURES = TARGETS.filter(target => target.kind === "constellation");
const NAMED = TARGETS.filter(target => target.kind === "star");
export const PLANET_COLORS = Object.freeze({ Mercury: "#d9cbb4", Venus: "#fff3d6", Mars: "#ff8f5e", Jupiter: "#ffdcae", Saturn: "#f3d48f", Uranus: "#a8f0ee", Neptune: "#8fb4ff" });

/** Star colour from the catalogue's B-V index: blue, white, gold, red. */
export function starColor(bv) {
  const stops = [[-0.3, [0.62, 0.74, 1]], [0, [0.8, 0.87, 1]], [0.4, [1, 0.98, 0.95]], [0.8, [1, 0.9, 0.72]], [1.4, [1, 0.74, 0.47]], [2, [1, 0.58, 0.36]]];
  const x = Math.max(-0.3, Math.min(2, bv)), i = Math.max(1, stops.findIndex(([at]) => at >= x));
  const [a, from] = stops[i - 1], [b, to] = stops[i], t = (x - a) / (b - a);
  return from.map((n, k) => n + (to[k] - n) * t);
}
/** Width of view that frames a target, in degrees. */
export const framing = target => !target ? 74 : target.kind === "constellation" ? Math.min(74, Math.max(26, target.spread * 3.4)) : target.kind === "moon" ? 13 : target.kind === "sun" ? 26 : 34;
/** Width of view of a telescope that shows a body well, in degrees. */
export const telescope = ({ name, radius }) => 2 * radius / RAD / (name === "Moon" ? 0.66 : name === "Sun" ? 0.5 : name === "Jupiter" ? 0.42 : name === "Saturn" ? 0.26 : 0.3);
/** The view that holds Jupiter and every moon in sight: how wide, and where its
 *  middle is, in radii from Jupiter. They stand in a line that may lean, so it
 *  is measured across and up. `room` is half the free width against the free height. */
export function moonsView({ dir, radius, moons }, room = 0.6) {
  const far = Math.hypot(dir[0], dir[2]) || 1, right = [-dir[2] / far, 0, dir[0] / far], top = [-dir[0] * dir[1] / far, far, -dir[2] * dir[1] / far], on = (a, b) => a.reduce((sum, n, k) => sum + n * b[k], 0);
  const seen = moons.filter(moon => !moon.hidden).map(moon => [on(moon.offset, right), on(moon.offset, top)]); if (!seen.length) return null;
  const [across, up] = [0, 1].map(k => { const all = [-1, 1, ...seen.map(at => at[k])], least = Math.min(...all), most = Math.max(...all); return { middle: (least + most) / 2, half: (most - least) / 2 }; });
  // The names hang below the dots, and are as wide as a word.
  return { wide: radius / RAD * Math.max(2 / 0.24, 2 * up.half / 0.76, across.half / room / 0.78), middle: right.map((n, k) => n * across.middle + top[k] * up.middle) };
}
/** What the air takes from low light: near the horizon it turns gold, then red. */
export function throughAir(alt) {
  const air = 1 / (Math.sin(Math.max(0, alt) * RAD) + 0.15 * (Math.max(0, alt) + 3.9) ** -1.253) - 1;
  return [0.018, 0.045, 0.105].map(k => Math.exp(-k * Math.min(26, air)));
}

export async function createSkyScene(canvas, { labels, onPick, onLook, phone = false }) {
  const T = await import("./vendor/three/three-pulse.min.js");
  const renderer = new T.WebGLRenderer({ canvas, antialias: !phone, powerPreference: "high-performance" });
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(74, 1, 0.1, 3000), finish = finishing(T, { renderer, scene, camera, phone, glow: [0.42, 0.6, 0.62] }); // a phone draws without the glow
  const uniforms = { uTime: { value: 0 }, uTurn: { value: new T.Matrix3() }, uSun: { value: new T.Vector3(0, -1, 0) }, uNight: { value: 1 }, uMoon: { value: new T.Vector3(0, -1, 0) }, uMoonlight: { value: 0 }, uWarm: { value: new T.Vector3(1, 1, 1) }, uMilky: { value: milkyMap(T, () => { dirty = true; }) }, uLand: { value: landMap(T, () => { dirty = true; }) }, uBay: { value: 3.62 }, uDeep: { value: 1 }, uFilter: { value: 1 },
    uZoom: { value: 1 }, uPixel: { value: 1 }, uPick: { value: -1 }, uFrame: { value: new T.Vector2(1, 1) }, uDraw: { value: 1 }, uFigures: { value: 1 }, uVoice: { value: 0 } };
  const add = (mesh, order) => { mesh.renderOrder = order; mesh.frustumCulled = false; scene.add(mesh); return mesh; };

  add(createAir(T, uniforms, { phone }), 0);

  // Every star to magnitude six in one draw.
  const STAR_COUNT = STARS.length / 4, place = new Float32Array(STAR_COUNT * 3), tint = new Float32Array(STAR_COUNT * 3), glow = new Float32Array(STAR_COUNT * 2);
  for (let i = 0; i < STAR_COUNT; i++) {
    place.set(catalogueVector(STARS[i * 4], STARS[i * 4 + 1]), i * 3); tint.set(starColor(STARS[i * 4 + 3]), i * 3);
    glow.set([STARS[i * 4 + 2], (i * 0.618034) % 1], i * 2);
  }
  const stars = new T.BufferGeometry();
  stars.setAttribute("position", new T.BufferAttribute(place, 3)); stars.setAttribute("tint", new T.BufferAttribute(tint, 3)); stars.setAttribute("glow", new T.BufferAttribute(glow, 2));
  // Bright stars also show in the sea, drawn long by its small waves.
  const pointsOf = sea => { const points = new T.Points(stars, new T.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
    vertexShader: `attribute vec3 tint; attribute vec2 glow; varying vec3 vTint; varying float vLit,vRay; uniform mat3 uTurn; uniform float uTime,uNight,uZoom,uPixel,uMoonlight;
      void main(){ vec3 d=uTurn*position; float power=pow(2.512,-glow.x*0.62); float low=1.0-smoothstep(0.0,0.5,d.y);
        float shimmer=1.0+sin(uTime*(3.0+glow.y*5.0)+glow.y*60.0)*(0.05+0.24*low);
        vTint=mix(tint,tint*tint*tint,0.60); vLit=clamp(0.62+power*2.1,0.0,3.4)*shimmer*uNight*smoothstep(-0.01,0.10,d.y)*mix(1.0,smoothstep(6.5,2.0,glow.x),uMoonlight*0.6);
        float wide=clamp(3.0+power*17.0,3.0,40.0); vRay=smoothstep(2.2,0.6,glow.x); gl_PointSize=wide*(1.0+vRay*0.9)*uPixel*min(sqrt(uZoom),1.8); ${sea ? "vLit*=0.30*smoothstep(2.6,0.4,glow.x)*(0.55+0.45*sin(uTime*2.1+glow.y*90.0)); gl_PointSize*=2.6; if(glow.x>2.6)d.y=-1.0; d.y=-d.y; if(d.y>-0.02)d.y=1.0;" : ""}
        gl_Position=projectionMatrix*viewMatrix*vec4(d*1000.0,1.0); if(${sea ? "d.y>0.0" : "d.y<-0.02"})gl_Position=vec4(2.0,2.0,2.0,1.0); }`,
    fragmentShader: `varying vec3 vTint; varying float vLit,vRay; void main(){ vec2 p=gl_PointCoord-0.5; ${sea ? "p.x*=3.4;" : ""} float r=length(p); if(r>0.5)discard;
        float s=r*(1.0+vRay*0.9), core=smoothstep(0.20,0.0,s), halo=pow(max(1.0-s*2.0,0.0),3.0); vec2 q=abs(p)*2.0; ${sea ? "float ray=0.0;" : "float ray=vRay*(pow(max(1.0-q.x,0.0),2.4)*exp(-q.y*46.0)+pow(max(1.0-q.y,0.0),2.4)*exp(-q.x*46.0));"}
        gl_FragColor=vec4((mix(vTint,vec3(1.0),core*0.55)*core*1.35+vTint*(halo*0.72+ray*0.34))*vLit,1.0); }` }));
    points.frustumCulled = false; points.renderOrder = sea ? 6 : 2; scene.add(points); };
  pointsOf(false); if (!phone) pointsOf(true);

  // Figures: fine lines of even width that stop short of the stars, and draw
  // themselves in when chosen.
  const ends = [], others = [], marks = [], corners = [];
  FIGURES.forEach((figure, index) => {
    const pairs = figure.lines.flatMap(line => Array.from({ length: line.length / 2 - 1 }, (_, i) => line.slice(i * 2, i * 2 + 4)));
    pairs.forEach(([ra, dec, ra2, dec2], i) => {
      const a = catalogueVector(ra, dec), b = catalogueVector(ra2, dec2), long = Math.hypot(...a.map((n, k) => n - b[k])) / RAD, gap = Math.min(0.24, 0.62 / long), toward = (p, q) => p.map((n, k) => n + (q[k] - n) * gap), from = toward(a, b), to = toward(b, a), base = ends.length / 3;
      for (const [end, side] of [[0, -1], [0, 1], [1, -1], [1, 1]]) { ends.push(...(end ? to : from)); others.push(...(end ? from : to)); marks.push(index, (i + end) / pairs.length, end ? -side : side, side); }
      corners.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
    });
  });
  const web = new T.BufferGeometry(); web.setIndex(corners);
  web.setAttribute("position", new T.BufferAttribute(new Float32Array(ends), 3)); web.setAttribute("other", new T.BufferAttribute(new Float32Array(others), 3)); web.setAttribute("mark", new T.BufferAttribute(new Float32Array(marks), 4));
  add(new T.Mesh(web, new T.ShaderMaterial({ uniforms, side: 2, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
    vertexShader: `attribute vec3 other; attribute vec4 mark; varying float vOn,vAt,vUp,vSide; uniform mat3 uTurn; uniform float uPick,uPixel; uniform vec2 uFrame; void main(){ vec3 d=uTurn*position; vOn=1.0-step(0.5,abs(mark.x-uPick)); vAt=mark.y; vSide=mark.w; vUp=smoothstep(0.0,0.10,d.y);
        vec4 a=projectionMatrix*viewMatrix*vec4(d*995.0,1.0), b=projectionMatrix*viewMatrix*vec4(uTurn*other*995.0,1.0); vec2 way=(b.xy/b.w-a.xy/a.w)*uFrame; way=way/max(length(way),0.001); float wide=(vOn>0.5?1.8:1.25)*uPixel;
        a.xy+=vec2(-way.y,way.x)*mark.z*wide/uFrame*a.w; gl_Position=a.w>0.0&&b.w>0.0?a:vec4(2.0,2.0,2.0,1.0); }`,
    fragmentShader: `varying float vOn,vAt,vUp,vSide; uniform float uPick,uDraw,uNight,uFigures,uVoice,uDeep; void main(){
        float rest=uPick<0.0?0.105:0.05, edge=1.0-smoothstep(0.25,1.0,abs(vSide)); vec3 c=mix(vec3(0.42,0.80,1.0)*rest*uFigures,vec3(1.0,0.78,0.44)*(0.62+uVoice*0.9)*step(vAt,uDraw),vOn); gl_FragColor=vec4(c*edge*vUp*uNight*uNight*uDeep,1.0); }` })), 1);

  // Planets: steady points with a soft cross of light.
  const flare = new T.CanvasTexture((() => { const b = document.createElement("canvas"); b.width = b.height = 128; const pen = b.getContext("2d");
    const g = pen.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "#fff"); g.addColorStop(0.1, "#fff"); g.addColorStop(0.2, "#ffffff66"); g.addColorStop(0.5, "#ffffff14"); g.addColorStop(1, "#fff0");
    pen.fillStyle = g; pen.fillRect(0, 0, 128, 128); return b; })());
  const planets = Object.fromEntries(Object.entries(PLANET_COLORS).map(([name, color]) => {
    const sprite = new T.Sprite(new T.SpriteMaterial({ map: flare, color, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending }));
    sprite.renderOrder = 3; scene.add(sprite); return [name, sprite];
  }));

  // The same worlds as discs, for coming close, and the land over it all.
  const glass = createGlass(T, scene, { phone, changed: () => { dirty = true; }, shared: uniforms });
  add(createLand(T, uniforms, { phone }), 5);

  // SKY-GLOW-1: now and then a shooting star, for half a second and never twice in one place. Scenery, like the sea: it says nothing about showers.
  const meteor = phone ? null : add(new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ uniforms: { uLit: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, side: 2,
    vertexShader: "varying vec2 vAt; void main(){ vAt=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: "varying vec2 vAt; uniform float uLit; void main(){ float side=1.0-abs(vAt.y-0.5)*2.0, tail=vAt.x*vAt.x; gl_FragColor=vec4(mix(vec3(0.35,0.70,1.0),vec3(1.0),tail)*tail*side*(1.0-smoothstep(0.985,1.0,vAt.x))*uLit,1.0); }" })), 3);
  let falling = null, nextFall = 7;
  function shoot(dt, moving) {
    if (!meteor) return; const fit = moving && uniforms.uNight.value > 0.8 && fov > 32 && !target; nextFall -= dt; if (!falling && fit && nextFall < 0) { const az = (yaw + (Math.random() - 0.5) * fov * 0.9) * RAD, alt = Math.min(80, Math.max(24, pitch + (Math.random() - 0.1) * fov * 0.35)) * RAD; falling = { age: 0, at: new T.Vector3(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt)).multiplyScalar(960), lean: -(0.35 + Math.random() * 0.8) * (Math.random() < 0.5 ? 1 : -1) + (Math.random() < 0.5 ? Math.PI : 0) }; nextFall = 16 + Math.random() * 26; }
    if (falling) { falling.age += dt / 0.62; if (falling.age >= 1 || !moving) falling = null; }
    meteor.visible = !!falling; if (!falling) return; const { age, at, lean } = falling, down = Math.sin(lean) > 0 ? lean + Math.PI : lean;
    meteor.position.copy(at); meteor.lookAt(0, 0, 0); meteor.rotateZ(down); meteor.scale.set(90 + 190 * Math.sin(Math.PI * Math.min(1, age * 1.2)), 8, 1); meteor.translateX(age * 320); meteor.material.uniforms.uLit.value = 3.4 * Math.sin(Math.PI * Math.min(1, age * 1.05)) * Math.min(1, age * 8);
  }

  // STATION-PASS-1: the way the space station takes over this place, and the station on it. Its directions are this sky's own already.
  let track = null;
  const station = new T.Sprite(new T.SpriteMaterial({ map: flare, color: "#fff6e0", transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending })); station.renderOrder = 4; station.visible = false; scene.add(station);
  function setTrack(path) {
    if (track) { scene.remove(track.mesh); track.mesh.geometry.dispose(); track.mesh.material.dispose(); track = null; station.visible = false; }
    if (path?.length > 1) {
      const spots = [], nexts = [], sides = [], order = [];
      path.forEach(({ dir }, i) => { const last = i === path.length - 1, other = path[last ? i - 1 : i + 1].dir; for (const side of [-1, 1]) { spots.push(...dir); nexts.push(...other); sides.push(last ? -side : side, i / (path.length - 1)); } if (!last) order.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); });
      const shape = new T.BufferGeometry(); shape.setIndex(order); shape.setAttribute("position", new T.BufferAttribute(new Float32Array(spots), 3)); shape.setAttribute("other", new T.BufferAttribute(new Float32Array(nexts), 3)); shape.setAttribute("mark", new T.BufferAttribute(new Float32Array(sides), 2));
      const mine = { ...uniforms, uGone: { value: 0 } };
      track = { path, gone: mine.uGone, mesh: add(new T.Mesh(shape, new T.ShaderMaterial({ uniforms: mine, side: 2, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
        vertexShader: `attribute vec3 other; attribute vec2 mark; varying float vSide,vAt; uniform float uPixel; uniform vec2 uFrame; void main(){ vSide=sign(mark.x); vAt=mark.y; vec4 a=projectionMatrix*viewMatrix*vec4(position*990.0,1.0), b=projectionMatrix*viewMatrix*vec4(other*990.0,1.0);
          vec2 way=(b.xy/b.w-a.xy/a.w)*uFrame; way/=max(length(way),0.001); a.xy+=vec2(-way.y,way.x)*mark.x*3.4*uPixel/uFrame*a.w; gl_Position=a.w>0.0&&b.w>0.0?a:vec4(2.0,2.0,2.0,1.0); }`,
        // What lies behind it is bright, what is still to come is a thin line of light.
        fragmentShader: `varying float vSide,vAt; uniform float uGone; void main(){ float side=abs(vSide), core=1.0-smoothstep(0.0,0.42,side), halo=pow(1.0-side,2.0), gone=step(vAt,uGone), near=exp(-max(0.0,uGone-vAt)*5.0); vec3 c=mix(vec3(0.42,0.80,1.0)*core*0.55,vec3(1.0,0.78,0.44)*(core*(0.75+near)+halo*(0.18+near*0.5)),gone); gl_FragColor=vec4(c,1.0); }` })), 3) };
      moveStation();
    }
    buildLabels(); dirty = true;
  }
  /** Puts the station where it is at the moment shown, and out of sight before and after. */
  function moveStation() {
    if (!track || !sky) return; const { path } = track, all = path.length - 1, at = (sky.date - path[0].date) / (path[all].date - path[0].date) * all, i = Math.min(all - 1, Math.max(0, Math.floor(at))), part = Math.min(1, Math.max(0, at - i));
    track.gone.value = Math.min(1, Math.max(0, at / all)); track.here = path[i].dir.map((n, k) => n + (path[i + 1].dir[k] - n) * part); station.visible = at >= 0 && at <= all; station.position.set(...track.here).multiplyScalar(985);
  }

  // --- State and camera
  let sky = null, target = null, figuresOn = true, yaw = 180, pitch = 28, fov = 74, goal = { yaw: 180, pitch: 28, fov: 74 }, live = false, last = 0, dirty = true, drag = null, moved = 0, pinch = 0, drawIn = 1;
  let panel = { left: 0, right: 0, top: 0, bottom: 0 }, held = null, close = 0, group = null;
  const spot = new T.Vector3(), wrap = d => ((d + 540) % 360 + 360) % 360 - 180;
  const widest = () => camera.aspect < 1 ? 88 : 84;
  /** How much of the height is free of buttons, so a target fills that part. */
  const tall = () => Math.max(0.5, 1 - (panel.top + panel.bottom) / Math.max(1, canvas.clientHeight));
  const isBody = item => item?.id.startsWith("body:");
  const narrowest = () => isBody(target) ? Math.min(12, 2 * closeUp(sky, target.name).radius / RAD / 0.95) : 9;

  function setSky(next) {
    sky = next;
    uniforms.uTurn.value.set(...sky.turn);
    uniforms.uSun.value.set(...sky.bodies.Sun.dir); uniforms.uMoon.value.set(...sky.bodies.Moon.dir);
    uniforms.uNight.value = 1 - Math.min(1, Math.max(0, (sky.sunAlt + 13) / 13));
    uniforms.uMoonlight.value = Math.max(0, sky.bodies.Moon.lit * Math.min(1, Math.max(0, sky.bodies.Moon.alt / 20)));
    const { Sun, Moon } = sky.bodies; uniforms.uWarm.value.set(...throughAir(uniforms.uNight.value > 0.5 ? Moon.alt : Sun.alt));
    for (const [name, sprite] of Object.entries(planets)) {
      const body = sky.bodies[name];
      sprite.position.set(...body.dir).multiplyScalar(992);
      sprite.userData.size = Math.min(72, Math.max(16, 48 - body.mag * 7.5));
      sprite.userData.opacity = Math.min(1, Math.max(0.35, 1 - body.mag / 9)) * Math.max(0.12, uniforms.uNight.value); sprite.visible = body.alt > -1;
    }
    for (const name of ["Moon", "Sun"]) glass.set(name, closeUp(sky, name), throughAir(sky.bodies[name].alt));
    if (isBody(target) && planets[target.name]) glass.set(target.name, closeUp(sky, target.name), throughAir(sky.bodies[target.name].alt));
    moveStation(); if (target) follow();
    dirty = true;
  }
  /** Keeps the target where it stands in the picture while the sky turns, the
   *  way a telescope is driven. */
  function follow() {
    const at = sky.at(target); if (held) { const by = wrap(at.az - held.az), up = at.alt - held.alt; goal.yaw += by; yaw += by; goal.pitch += up; pitch += up; }
    held = { az: at.az, alt: at.alt }; centre();
  }
  /** Turn to a target, or ease back to the open sky with null. `near` looks
   *  at it as through a telescope: 1 is Jupiter with its moons, 2 Jupiter alone,
   *  and for everything else both are the same. */
  function focus(next, { instant = false, near = 0 } = {}) {
    if (next !== target) drawIn = instant ? 1 : 0; target = next; held = null; group = null; close = isBody(next) ? Number(near) : 0;
    uniforms.uPick.value = next?.kind === "constellation" ? FIGURES.indexOf(next) : -1;
    let wide = framing(next);
    if (isBody(next) && sky) { const seen = closeUp(sky, next.name); if (planets[next.name]) glass.set(next.name, seen, throughAir(sky.bodies[next.name].alt)); if (close) { wide = telescope(seen); const all = close === 1 && moonsView(seen, (canvas.clientWidth - panel.left - panel.right) / 2 / Math.max(1, canvas.clientHeight * tall())); if (all) { group = { inner: wide, wide: all.wide, middle: all.middle.map(n => n * seen.radius) }; wide = all.wide; } glass.finer(next.name); } }
    goal = { ...goal, fov: Math.min(widest(), next ? wide / tall() : 78) };
    if (next && sky) { follow(); goal.yaw = held.az; goal.pitch = Math.max(isBody(next) ? -4 : 8, held.alt - (close || camera.aspect < 1 ? 0 : 2)); centre(); } else goal.pitch = Math.min(38, Math.max(24, goal.pitch));
    if (instant) { yaw = goal.yaw; pitch = goal.pitch; fov = goal.fov; }
    buildLabels(); dirty = true;
  }
  /** Jupiter's moons are seldom even on both sides, so the middle of the picture
   *  is between them; coming closer, it moves over to Jupiter. */
  function centre() {
    if (!group || !held) return; const part = Math.min(1, Math.max(0, (goal.fov * tall() - group.inner) / (group.wide - group.inner)));
    const [x, y, z] = sky.bodies[target.name].dir.map((n, k) => n + group.middle[k] * part); goal.yaw += wrap(Math.atan2(x, -z) / RAD - goal.yaw); goal.pitch = Math.atan2(y, Math.hypot(x, z)) / RAD;
  }
  /** Turn to a place in the sky. `bay` puts the near headland into that view, a little to the right: it is scenery, so it may stand where it is seen. */
  const lookAt = (az, alt = 28, { instant = false, bay = false } = {}) => { if (bay) uniforms.uBay.value = (az + (camera.aspect < 1 ? 7 : 20)) * RAD; target = null; held = null; group = null; close = 0; uniforms.uPick.value = -1; goal = { yaw: az, pitch: alt, fov: Math.min(widest(), 78) }; if (instant) { yaw = az; pitch = alt; fov = goal.fov; } buildLabels(); dirty = true; };
  function setFigures(on) { figuresOn = on; uniforms.uFigures.value = on ? 1 : 0; buildLabels(); dirty = true; }

  // --- Labels. HTML, so they stay sharp and readable.
  let tags = [];
  const JOVIAN = ["Io", "Europa", "Ganymede", "Callisto"];
  const COMPASS = [["N", 0], ["NE", 45], ["E", 90], ["SE", 135], ["S", 180], ["SW", 225], ["W", 270], ["NW", 315]];
  function buildLabels() {
    const make = (kind, text, item, at, weight) => { const node = document.createElement("span"); node.className = `sky-tag sky-${kind}`; node.textContent = text; return { node, item, at, weight, kind }; };
    tags = [
      ...COMPASS.map(([text, az]) => make("compass", text, null, () => [Math.sin(az * RAD) * Math.cos(1.6 * RAD), -Math.sin(1.6 * RAD), -Math.cos(az * RAD) * Math.cos(1.6 * RAD)], text.length > 1 ? 40 : 5)),
      ...TARGETS.filter(t => t.kind === "planet" || t.kind === "moon" || t.kind === "sun").map(t => make("body", t.name, t, () => sky.bodies[t.name].dir, 10)),
      ...(track ? [make("station", "Space station", null, () => track?.here ?? [0, -1, 0], 1), ...[0, track.path.length - 1].map(i => make("when", track.path[i].time ?? "", null, () => track?.path[i].dir ?? [0, -1, 0], 2 + i / 1000))] : []),
      ...(target?.name === "Jupiter" ? JOVIAN.map((name, i) => make("moonlet", name, null, () => glass.planets.Jupiter?.seen.moons[i].dir ?? [0, -1, 0], 12 + i)) : []),
      ...(figuresOn ? FIGURES.map(t => make("figure", t.name, t, () => sky.at(t).dir, 20 + t.rank * 10)) : FIGURES.includes(target) ? [make("figure", target.name, target, () => sky.at(target).dir, 1)] : []),
      ...NAMED.filter(t => t.mag < 3).map(t => make("star", t.name, t, () => sky.at(t).dir, 30 + t.mag * 8)),
    ].sort((a, b) => (b.item === target && target !== null) - (a.item === target && target !== null) || a.weight - b.weight);
    labels.replaceChildren(...tags.map(tag => tag.node));
  }
  function placeLabels() {
    const w = canvas.clientWidth, h = canvas.clientHeight, taken = [], zoomed = fov < 45, low = h - Math.max(8, panel.bottom + 2), high = panel.top || 8;
    for (const tag of tags) {
      const [x3, y3, z3] = tag.at(), mine = tag.item === target && target !== null; let show = tag.kind === "compass" ? fov > 5 : y3 > 0.01;
      if (tag.kind === "star") show &&= mine || fov > 1 && tag.item.mag < (zoomed ? 3 : 1.6);
      if (tag.kind === "figure" && !mine) show &&= fov > 8 && tag.item.rank < (zoomed ? 4 : 3);
      if (tag.kind === "body" && !mine && tag.item.kind === "planet") show &&= sky.bodies[tag.item.name].mag < (zoomed ? 8 : 5);
      if (tag.kind === "body" && !mine && (tag.item.kind === "planet" ? uniforms.uNight.value < 0.3 : tag.item.kind === "moon" && sky.bodies.Moon.lit < 0.03)) show = false;
      if (tag.kind === "body" && mine && fov < 6) show = false; // the picture says it, and the words beside it
      if (tag.kind === "moonlet") show &&= glass.dots.visible && glass.planets.Jupiter.pixels > 8;
      if ((tag.kind === "star" || tag.kind === "figure") && uniforms.uNight.value < 0.45) show = false;
      let x = 0, y = 0;
      const wide = tag.wide ??= Math.max(20, tag.node.offsetWidth || tag.node.textContent.length * 8);
      if (show) {
        spot.set(x3, y3, z3).multiplyScalar(900).project(camera);
        x = (spot.x + 1) / 2 * w; y = (1 - spot.y) / 2 * h;
      }
      const disc = tag.item?.kind === "moon" ? glass.moon.pixels ?? 0 : tag.item?.kind === "sun" ? Math.max(10, glass.sun.mesh.visible ? glass.sun.pixels : 0) : 0;
      const drop = tag.kind === "body" ? disc ? disc + 6 : 13 : tag.kind === "station" ? 14 : tag.kind === "star" || tag.kind === "moonlet" || tag.kind === "when" ? 9 : tag.kind === "compass" ? 0 : -8;
      const box = { x: x - wide / 2 - 4, y: y + drop, w: wide + 8, h: 20 }, crosses = t => box.x < t.x + t.w && t.x < box.x + box.w && box.y < t.y + t.h && t.y < box.y + box.h;
      // Two moons close together: one name goes above its dot.
      if (tag.kind === "moonlet" && taken.some(crosses)) box.y = y - 29;
      if (show) show = spot.z < 1 && box.x > panel.left && box.x + box.w < w - panel.right && box.y > high && box.y + box.h < low && !taken.some(crosses);
      tag.node.style.visibility = show ? "visible" : "hidden"; tag.node.toggleAttribute("data-on", show && mine);
      // A name out of sight goes home: in a window made narrower its old place lay past the edge.
      if (!show) { tag.node.style.transform = ""; continue; }
      taken.push(box); tag.node.style.transform = `translate(${x.toFixed(1)}px,${box.y.toFixed(1)}px) translateX(-50%)`;
    }
  }

  function draw(now, moving, level) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    // Turn while the view is wide, narrow it once the target is in the middle:
    // a telescope that swings while it is close shows only streaks.
    const ease = moving ? 1 - Math.exp(-dt * 2.6) : 1, dx = wrap(goal.yaw - yaw), dy = goal.pitch - pitch, away = Math.hypot(dx * Math.cos(pitch * RAD), dy);
    const most = moving ? Math.max(1e-6, Math.min(1, fov * 2.2 * dt / Math.max(1e-6, away * ease))) : 1; yaw += dx * ease * most; pitch += dy * ease * most;
    const wanted = moving ? Math.min(widest(), Math.max(goal.fov, away * 1.5)) : goal.fov; fov *= Math.exp(Math.log(wanted / fov) * ease);
    drawIn = moving ? Math.min(1, drawIn + dt / 1.8) : 1; uniforms.uDraw.value = drawIn;
    if (moving) uniforms.uTime.value += dt; shoot(dt, moving);
    uniforms.uVoice.value += (level - uniforms.uVoice.value) * (moving ? 0.25 : 1);
    uniforms.uZoom.value = 74 / fov;
    uniforms.uDeep.value = Math.min(1, Math.max(0, (fov - 1.5) / 14)); uniforms.uFrame.value.set(canvas.clientWidth, canvas.clientHeight).multiplyScalar(renderer.getPixelRatio() / 2);
    // Close to the Sun the picture is taken through a dark filter.
    uniforms.uFilter.value = target?.kind === "sun" ? 0.02 + 0.98 * Math.min(1, Math.max(0, (fov - 2) / 10)) ** 2 : 1;
    glass.size(fov, canvas.clientHeight / 2, name => name === "Moon" ? sky.bodies.Moon.alt > -3 : name === "Sun" ? sky.sunAlt > -2 : target?.name === name && sky.bodies[name].alt > -1);
    for (const [name, sprite] of Object.entries(planets)) {
      const { size, opacity } = sprite.userData, seen = target?.name === name && glass.planets[name]?.mesh.visible ? glass.planets[name].pixels : 0, wide = size * Math.min(1, fov / 34);
      sprite.scale.set(wide, wide, 1); sprite.material.opacity = opacity * Math.min(1, Math.max(0, 1 - (seen - 1.5) / 4));
    }
    if (station.visible) { const wide = 62 * Math.min(1, fov / 60); station.scale.set(wide, wide, 1); }
    if (finish.bloom) finish.bloom.strength = 0.08 + 0.34 * uniforms.uDeep.value * uniforms.uNight.value;
    camera.fov = fov; camera.setViewOffset(canvas.clientWidth, canvas.clientHeight, (panel.right - panel.left) / 2, (panel.bottom - panel.top) / 2, canvas.clientWidth, canvas.clientHeight); camera.updateProjectionMatrix();
    camera.lookAt(Math.sin(yaw * RAD) * Math.cos(pitch * RAD), Math.sin(pitch * RAD), -Math.cos(yaw * RAD) * Math.cos(pitch * RAD)); camera.updateMatrixWorld();
    if (phone) finishShaders(scene); finish.render();
    placeLabels(); onLook({ az: (yaw + 360) % 360, facing: compass((yaw + 360) % 360) });
  }
  let motion = () => true, voice = () => 0, step = () => false;
  const pace = createViewPace(() => resize());
  // On a phone the stars do not twinkle: only a turn of the head is drawn.
  const easing = () => drawIn < 1 || Math.abs(wrap(goal.yaw - yaw)) + Math.abs(goal.pitch - pitch) + Math.abs(Math.log(goal.fov / fov)) * 20 > 0.25;
  function loop(now) {
    if (!live) return;
    pace.next(loop); if (!pace.due(now)) return;
    const moving = motion(), stepped = step(now);
    if (!sky || !dirty && !stepped && !(moving && (!phone || easing()))) return;
    dirty = false; draw(now, moving, voice());
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const ratio = pace.sharpness * pixelsFor(phone, 2);
    finish.size(w, h, ratio);
    uniforms.uPixel.value = ratio * Math.max(1, Math.min(1.7, h / 880)); camera.aspect = w / h; if (!target) goal.fov = Math.min(goal.fov, widest()); dirty = true;
  }

  function pick(event) {
    const box = canvas.getBoundingClientRect(), x = event.clientX - box.left, y = event.clientY - box.top, gap = dir => {
      if (dir[1] < 0) return Infinity;
      spot.set(...dir).multiplyScalar(900).project(camera);
      return spot.z >= 1 ? Infinity : Math.hypot((spot.x + 1) / 2 * box.width - x, (1 - spot.y) / 2 * box.height - y);
    };
    const nearest = (list, reach) => list.map(t => ({ t, d: gap(sky.at(t).dir) })).filter(({ d }) => d < reach).sort((a, b) => a.d - b.d)[0]?.t;
    const hit = nearest(TARGETS.filter(t => t.id.startsWith("body:")), 30) ?? (uniforms.uNight.value < 0.45 ? null : nearest(NAMED, 18) ?? nearFigure(gap));
    onPick(hit ?? null);
  }
  /** A tap near any line of a figure means the figure. */
  function nearFigure(gap) {
    let best = null;
    for (const figure of FIGURES) for (const line of figure.lines) for (let i = 0; i < line.length - 2; i += 2) for (let k = 0; k <= 4; k++) {
      const a = catalogueVector(line[i], line[i + 1]), b = catalogueVector(line[i + 2], line[i + 3]), mix = a.map((n, q) => n + (b[q] - n) * k / 4), size = Math.hypot(...mix), v = mix.map(n => n / size);
      const turn = sky.turn, d = gap([0, 3, 6].map(r => turn[r] * v[0] + turn[r + 1] * v[1] + turn[r + 2] * v[2]));
      if (d < 26 && (!best || d < best.d)) best = { figure, d };
    }
    return best?.figure ?? null;
  }
  const stop = new AbortController(), on = { signal: stop.signal }, fingers = new Map();
  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const zoom = by => { goal.fov = Math.min(widest(), Math.max(narrowest(), goal.fov * by)); centre(); if (isBody(target) && goal.fov < 4) glass.finer(target.name); dirty = true; };
  canvas.addEventListener("pointerdown", event => { canvas.setPointerCapture(event.pointerId); fingers.set(event.pointerId, { x: event.clientX, y: event.clientY }); if (fingers.size === 1) { drag = true; moved = 0; } else if (fingers.size === 2) { pinch = spread(); moved = 99; } }, on);
  canvas.addEventListener("pointermove", event => {
    const was = fingers.get(event.pointerId); if (!was || !drag) return;
    const dx = event.clientX - was.x, dy = event.clientY - was.y; fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (fingers.size === 2) { const now = spread(); if (now > 0) zoom(pinch / now); pinch = now; return; }
    moved += Math.abs(dx) + Math.abs(dy); if (moved < 6) return;
    const per = fov / canvas.clientHeight;
    group = null; goal.yaw -= dx * per / Math.max(0.12, Math.cos(pitch * RAD)); goal.pitch = Math.max(-6, Math.min(89.9, goal.pitch + dy * per));
    yaw += wrap(goal.yaw - yaw) * 0.6; pitch += (goal.pitch - pitch) * 0.6; dirty = true;
  }, on);
  const lift = event => { const only = fingers.size === 1; fingers.delete(event.pointerId); if (only && drag && moved < 6 && event.type === "pointerup" && sky) pick(event); if (!fingers.size) drag = null; };
  canvas.addEventListener("pointerup", lift, on); canvas.addEventListener("pointercancel", lift, on);
  canvas.addEventListener("wheel", event => { event.preventDefault(); zoom(Math.exp(Math.max(-60, Math.min(60, event.deltaY)) * 0.003)); }, { signal: stop.signal, passive: false });
  const watcher = new ResizeObserver(resize); watcher.observe(canvas);
  resize(); buildLabels();

  await finish.ready();
  return Object.freeze({
    setSky, focus, lookAt, setFigures, setTrack, resize,
    /** What the buttons cover, in pixels from each edge. */
    setPanels(next) { if (Object.keys(panel).every(side => next[side] === panel[side])) return; const before = tall(); panel = next; if (target && !drag) goal.fov = Math.min(widest(), goal.fov * before / tall()); dirty = true; },
    get close() { return close; },
    turnBy(degrees) { goal.yaw += degrees; dirty = true; },
    start(options) { ({ motion, voice, step } = options); if (live) return; live = true; dirty = true; last = performance.now(); pace.next(loop); },
    stop() { live = false; pace.stop(); },
    screenOf(t) { spot.set(...sky.at(t).dir).multiplyScalar(900).project(camera); return { x: (spot.x + 1) / 2 * canvas.clientWidth, y: (1 - spot.y) / 2 * canvas.clientHeight, ahead: spot.z < 1 }; },
    get looking() { return { yaw: (yaw + 360) % 360, pitch, fov }; },
    dispose() { live = false; pace.stop(); stop.abort(); watcher.disconnect(); glass.dispose(); uniforms.uMilky.value.letGo(); uniforms.uLand.value.letGo(); finish.dispose(); renderer.dispose(); },
  });
}
