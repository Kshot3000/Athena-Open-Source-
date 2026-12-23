/**
 * SKY-APP-1: the sky as a dome you stand inside.
 *
 * Stars, figures and the Milky Way are fixed to one frame that is turned
 * by the matrix sky-math.mjs works out, so dragging time wheels the whole
 * sky the way it really turns. Moon and planets are placed one by one.
 * Star places, brightness and colour are the catalogue's. Two things are
 * drawn larger than life and the docs say so: the Moon and the planets.
 * The Milky Way's band is where it really is; its cloudy texture is not
 * a photograph.
 *
 * Drawing only. It is handed a sky and reports taps. Uses three.js (MIT).
 */
import { STARS } from "./vendor/sky/sky-data.mjs";
import { STAR_COUNT, TARGETS, catalogueVector, compass } from "./sky-math.mjs";
import { finishShaders, pixelsFor } from "./light.mjs";
import { createViewPace } from "./pace.mjs";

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
export const framing = target => !target ? 74 : target.kind === "constellation" ? Math.min(74, Math.max(26, target.spread * 3.4)) : target.kind === "moon" ? 20 : 34;

/** The near side as the eye sees it: the dark seas and bright rays at
 * their real selenographic places (longitude, latitude, radii in degrees). */
const SEAS = [[-56, 19, 20, 32], [-16, 33, 19, 17], [18, 28, 11, 10], [31, 8, 14, 11], [59, 17, 8, 7], [51, -8, 10, 14], [35, -15, 6, 6], [-16, -21, 12, 11], [-39, -24, 7, 7], [-23, -10, 6, 6], [4, 13, 5, 4], [-30, 57, 22, 4], [15, 56, 18, 4], [-31, 7, 10, 9]];
const RAYS = [[-11, -43, 15, 34], [-20, 10, 7, 12], [-38, 8, 4, 7], [-47, 24, 3, 5]];
function moonFace() {
  const size = 512, board = document.createElement("canvas"); board.width = board.height = size;
  const pen = board.getContext("2d"), half = size / 2;
  pen.fillStyle = "#d8d4cb"; pen.fillRect(0, 0, size, size);
  const spot = (lon, lat) => [half + half * Math.cos(lat * RAD) * Math.sin(lon * RAD), half - half * Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];
  pen.filter = "blur(7px)";
  for (const [lon, lat, w, h] of SEAS) {
    const [x, y] = spot(lon, lat);
    pen.fillStyle = "#87868aa8"; pen.beginPath();
    pen.ellipse(x, y, half * Math.sin(w * RAD) * Math.max(0.3, Math.cos(lon * RAD)), half * Math.sin(h * RAD) * Math.max(0.4, Math.cos(lat * RAD)), 0, 0, 7); pen.fill();
  }
  pen.filter = "blur(2px)";
  for (const [lon, lat, core, reach] of RAYS) {
    const [x, y] = spot(lon, lat);
    pen.strokeStyle = "#f7f4ec55"; pen.lineWidth = 2.5;
    for (let i = 0; i < 14; i++) { const a = i * 2.4, far = half * Math.sin(reach * RAD) * (0.6 + (i * 7 % 5) / 8); pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far); pen.stroke(); }
    pen.fillStyle = "#fbf8f0"; pen.beginPath(); pen.arc(x, y, core * 0.6, 0, 7); pen.fill();
  }
  pen.filter = "none";
  for (let i = 0; i < 900; i++) {
    const a = i * 2.39996, r = half * Math.sqrt(i / 900), dot = 0.6 + (i * 37 % 11) / 6;
    pen.fillStyle = i % 3 ? "#8f8c8638" : "#fffdf53d"; pen.beginPath(); pen.arc(half + Math.cos(a) * r, half + Math.sin(a) * r, dot, 0, 7); pen.fill();
  }
  return board;
}

export async function createSkyScene(canvas, { labels, onPick, onLook, phone = false }) {
  const T = await import("./vendor/three/three-pulse.min.js");
  const renderer = new T.WebGLRenderer({ canvas, antialias: !phone, powerPreference: "high-performance" });
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(74, 1, 0.1, 3000), composer = phone ? null : new T.EffectComposer(renderer); // a phone draws without the glow
  composer?.addPass(new T.RenderPass(scene, camera));
  composer?.addPass(new T.UnrealBloomPass(new T.Vector2(256, 256), 0.62, 0.55, 0.32));
  composer?.addPass(new T.OutputPass());
  const uniforms = { uTime: { value: 0 }, uTurn: { value: new T.Matrix3() }, uSun: { value: new T.Vector3(0, -1, 0) }, uNight: { value: 1 }, uMoon: { value: new T.Vector3(0, -1, 0) }, uMoonlight: { value: 0 },
    uZoom: { value: 1 }, uPixel: { value: 1 }, uPick: { value: -1 }, uDraw: { value: 1 }, uFigures: { value: 1 }, uVoice: { value: 0 } };
  const add = (geometry, material, order) => { const mesh = new T.Mesh(geometry, material); mesh.renderOrder = order; mesh.frustumCulled = false; scene.add(mesh); return mesh; };

  // The air and the Milky Way, one shader on the inside of a ball.
  add(new T.SphereGeometry(1500, 48, 32), new T.ShaderMaterial({ uniforms, side: T.BackSide, depthWrite: false, depthTest: false,
    vertexShader: "varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: `varying vec3 vDir; uniform mat3 uTurn; uniform vec3 uSun,uMoon; uniform float uNight,uMoonlight,uVoice;
      float hash(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float noise(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.0-2.0*f);
        return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float cloud(vec3 p){ float n=0.0,a=0.5; for(int i=0;i<${phone ? 2 : 5};i++){ n+=a*noise(p); p=p*2.07+3.1; a*=0.5; } return n; }
      void main(){ vec3 d=normalize(vDir); vec3 j=transpose(uTurn)*d;
        const vec3 pole=vec3(-0.8676661,-0.1980764,0.4559838), centre=vec3(-0.0548756,-0.8734371,-0.4838350);
        float up=max(d.y,0.0), b=dot(j,pole), toward=0.5+0.5*dot(normalize(j-b*pole),centre);
        float c=cloud(j*4.2), fine=cloud(j*13.0+7.0), width=mix(0.10,0.21,toward*toward);
        float band=exp(-b*b/(width*width))*(0.32+1.15*pow(toward,2.2))*smoothstep(0.16,0.95,c+fine*0.35);
        float rift=exp(-pow((b+0.012+(c-0.5)*0.1)/0.045,2.0))*smoothstep(0.35,0.8,toward)*smoothstep(0.32,0.62,fine);
        band*=1.0-0.78*rift;
        vec3 night=mix(vec3(0.010,0.030,0.055),vec3(0.0025,0.007,0.018),pow(up,0.45));
        night+=vec3(0.020,0.062,0.080)*exp(-up*9.0);
        night+=mix(vec3(0.16,0.27,0.38),vec3(0.40,0.31,0.23),toward*toward)*band*0.40*(1.0-uMoonlight*0.45)*smoothstep(0.0,0.22,up);
        night+=vec3(0.030,0.052,0.078)*uMoonlight*(0.14+0.42*pow(max(dot(d,uMoon),0.0),14.0));
        float near=max(dot(d,uSun),0.0), low=exp(-up*4.5);
        vec3 day=mix(vec3(0.115,0.225,0.33),vec3(0.018,0.066,0.175),pow(up,0.5));
        float dusk=smoothstep(-0.30,-0.02,uSun.y)*(1.0-smoothstep(0.02,0.35,uSun.y));
        vec3 c2=mix(day*smoothstep(-0.24,0.16,uSun.y),night,uNight);
        c2+=dusk*low*mix(vec3(0.05,0.045,0.10),vec3(0.62,0.22,0.055),pow(near,2.0))*(0.35+0.65*near)*0.62;
        c2+=vec3(1.0,0.86,0.62)*(pow(near,2600.0)*5.0+pow(near,90.0)*0.16)*smoothstep(-0.03,0.02,uSun.y);
        gl_FragColor=vec4(c2,1.0); }` }), 0);

  // Every star to magnitude six in one draw.
  const place = new Float32Array(STAR_COUNT * 3), tint = new Float32Array(STAR_COUNT * 3), glow = new Float32Array(STAR_COUNT * 2);
  for (let i = 0; i < STAR_COUNT; i++) {
    place.set(catalogueVector(STARS[i * 4], STARS[i * 4 + 1]), i * 3); tint.set(starColor(STARS[i * 4 + 3]), i * 3);
    glow.set([STARS[i * 4 + 2], (i * 0.618034) % 1], i * 2);
  }
  const stars = new T.BufferGeometry();
  stars.setAttribute("position", new T.BufferAttribute(place, 3)); stars.setAttribute("tint", new T.BufferAttribute(tint, 3)); stars.setAttribute("glow", new T.BufferAttribute(glow, 2));
  const points = new T.Points(stars, new T.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
    vertexShader: `attribute vec3 tint; attribute vec2 glow; varying vec3 vTint; varying float vLit; uniform mat3 uTurn; uniform float uTime,uNight,uZoom,uPixel,uMoonlight;
      void main(){ vec3 d=uTurn*position; float power=pow(2.512,-glow.x*0.62); float low=1.0-smoothstep(0.0,0.5,d.y);
        float shimmer=1.0+sin(uTime*(3.0+glow.y*5.0)+glow.y*60.0)*(0.05+0.24*low);
        vTint=tint; vLit=clamp(0.62+power*1.5,0.0,3.0)*shimmer*uNight*smoothstep(-0.01,0.10,d.y)*mix(1.0,smoothstep(6.5,2.0,glow.x),uMoonlight*0.6);
        gl_PointSize=clamp(2.9+power*10.5,2.9,20.0)*uPixel*sqrt(uZoom); gl_Position=projectionMatrix*viewMatrix*vec4(d*1000.0,1.0); if(d.y<-0.02)gl_Position=vec4(2.0,2.0,2.0,1.0); }`,
    fragmentShader: `varying vec3 vTint; varying float vLit; void main(){ vec2 p=gl_PointCoord-0.5; float r=length(p); if(r>0.5)discard;
        float core=smoothstep(0.24,0.0,r), halo=pow(1.0-r*2.0,3.0); gl_FragColor=vec4(mix(vTint,vec3(1.0),core*0.6)*(core*1.25+halo*0.55)*vLit,1.0); }` }));
  points.frustumCulled = false; points.renderOrder = 2; scene.add(points);

  // Figures: hairlines that draw themselves in when chosen.
  const ends = [], marks = [];
  FIGURES.forEach((figure, index) => {
    const pairs = figure.lines.flatMap(line => Array.from({ length: line.length / 2 - 1 }, (_, i) => line.slice(i * 2, i * 2 + 4)));
    pairs.forEach(([ra, dec, ra2, dec2], i) => { ends.push(...catalogueVector(ra, dec), ...catalogueVector(ra2, dec2)); marks.push(index, i / pairs.length, index, (i + 1) / pairs.length); });
  });
  const web = new T.BufferGeometry();
  web.setAttribute("position", new T.BufferAttribute(new Float32Array(ends), 3)); web.setAttribute("mark", new T.BufferAttribute(new Float32Array(marks), 2));
  const figures = new T.LineSegments(web, new T.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
    vertexShader: `attribute vec2 mark; varying float vOn,vAt,vUp; uniform mat3 uTurn; uniform float uPick; void main(){ vec3 d=uTurn*position; vOn=1.0-step(0.5,abs(mark.x-uPick)); vAt=mark.y; vUp=smoothstep(0.0,0.10,d.y); gl_Position=projectionMatrix*viewMatrix*vec4(d*995.0,1.0); }`,
    fragmentShader: `varying float vOn,vAt,vUp; uniform float uPick,uDraw,uNight,uFigures,uVoice; void main(){
        float rest=uPick<0.0?0.20:0.07; vec3 c=mix(vec3(0.38,0.90,1.0)*rest*uFigures,vec3(1.0,0.80,0.48)*(1.0+uVoice*1.2)*step(vAt,uDraw),vOn); gl_FragColor=vec4(c*vUp*uNight,1.0); }` }));
  figures.frustumCulled = false; figures.renderOrder = 1; scene.add(figures);

  // Planets: steady points with a soft cross of light.
  const flare = new T.CanvasTexture((() => { const b = document.createElement("canvas"); b.width = b.height = 128; const pen = b.getContext("2d");
    const g = pen.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "#fff"); g.addColorStop(0.1, "#fff"); g.addColorStop(0.2, "#ffffff66"); g.addColorStop(0.5, "#ffffff14"); g.addColorStop(1, "#fff0");
    pen.fillStyle = g; pen.fillRect(0, 0, 128, 128); return b; })());
  const planets = Object.fromEntries(Object.entries(PLANET_COLORS).map(([name, color]) => {
    const sprite = new T.Sprite(new T.SpriteMaterial({ map: flare, color, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending }));
    sprite.renderOrder = 3; scene.add(sprite); return [name, sprite];
  }));

  // The Moon, lit from where the Sun really is.
  const face = new T.CanvasTexture(moonFace()); face.colorSpace = T.SRGBColorSpace;
  const moonUniforms = { uFace: { value: face }, uRight: { value: new T.Vector3() }, uTop: { value: new T.Vector3() }, uOut: { value: new T.Vector3() }, uLight: { value: new T.Vector3() }, uNight: uniforms.uNight };
  const moon = add(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: moonUniforms, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: "varying vec2 vAt; uniform vec3 uRight,uTop,uOut; void main(){ vAt=position.xy*1.02; gl_Position=projectionMatrix*viewMatrix*vec4(uOut*990.0+(uRight*position.x+uTop*position.y)*26.0,1.0); }",
    fragmentShader: `varying vec2 vAt; uniform sampler2D uFace; uniform vec3 uRight,uTop,uOut,uLight; uniform float uNight; void main(){ float r=dot(vAt,vAt); if(r>1.0)discard;
        vec3 n=uRight*vAt.x+uTop*vAt.y-uOut*sqrt(1.0-r); float lit=smoothstep(-0.03,0.22,dot(n,uLight)); vec3 c=texture2D(uFace,vAt*0.5+0.5).rgb;
        float edge=smoothstep(1.0,0.96,r); gl_FragColor=vec4(c*c*(lit*0.82+0.010*uNight),edge*max(lit,uNight)); }` }), 4);

  // The ground: far hills, a thin lit horizon and dark still land.
  const ridge = [], sides = 360;
  const hill = a => 0.012 + 0.012 * Math.sin(a * 3 + 1) + 0.009 * Math.sin(a * 7 + 2) + 0.006 * Math.sin(a * 17) + 0.003 * Math.sin(a * 41 + 4);
  for (let i = 0; i < sides; i++) {
    const a = i / sides * Math.PI * 2, b = (i + 1) / sides * Math.PI * 2, p = (t, y) => [Math.sin(t) * 900, y * 900, Math.cos(t) * 900];
    ridge.push(...p(a, -1.4), ...p(b, -1.4), ...p(b, Math.max(0.002, hill(b))), ...p(a, -1.4), ...p(b, Math.max(0.002, hill(b))), ...p(a, Math.max(0.002, hill(a))));
  }
  const land = new T.BufferGeometry(); land.setAttribute("position", new T.BufferAttribute(new Float32Array(ridge), 3));
  add(land, new T.ShaderMaterial({ uniforms, side: 2, depthWrite: false, depthTest: false, transparent: true,
    vertexShader: "varying vec3 vAt; void main(){ vAt=position/900.0; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }",
    fragmentShader: `varying vec3 vAt; uniform float uNight; uniform vec3 uSun; void main(){ float h=max(-vAt.y,0.0); vec3 c=mix(vec3(0.012,0.030,0.042),vec3(0.002,0.005,0.010),smoothstep(0.0,0.35,h));
        c+=vec3(0.012,0.022,0.024)*(1.0-uNight)*exp(-h*4.0); c+=vec3(0.02,0.09,0.11)*exp(-abs(vAt.y)*70.0); gl_FragColor=vec4(c,1.0); }` }), 5);


  // --- State and camera
  let sky = null, target = null, figuresOn = true, yaw = 180, pitch = 28, fov = 74, goal = { yaw: 180, pitch: 28, fov: 74 }, live = false, frame = 0, last = 0, dirty = true, drag = null, moved = 0, pinch = 0, drawIn = 1;
  const out = new T.Vector3(), side = new T.Vector3(), top = new T.Vector3(), spot = new T.Vector3();
  const wrap = d => ((d + 540) % 360) - 180;
  const widest = () => camera.aspect < 1 ? 88 : 80;

  function setSky(next) {
    sky = next;
    uniforms.uTurn.value.set(...sky.turn);
    uniforms.uSun.value.set(...sky.bodies.Sun.dir); uniforms.uMoon.value.set(...sky.bodies.Moon.dir);
    uniforms.uNight.value = 1 - Math.min(1, Math.max(0, (sky.sunAlt + 13) / 13));
    uniforms.uMoonlight.value = Math.max(0, sky.bodies.Moon.lit * Math.min(1, Math.max(0, sky.bodies.Moon.alt / 20)));
    for (const [name, sprite] of Object.entries(planets)) {
      const body = sky.bodies[name];
      sprite.position.set(...body.dir).multiplyScalar(992);
      const size = Math.min(72, Math.max(16, 48 - body.mag * 7.5)); sprite.scale.set(size, size, 1);
      sprite.material.opacity = Math.min(1, Math.max(0.35, 1 - body.mag / 9)) * Math.max(0.12, uniforms.uNight.value); sprite.visible = body.alt > -1;
    }
    // North on the Moon points close to the pole of the sky.
    out.set(...sky.bodies.Moon.dir); top.set(sky.turn[2], sky.turn[5], sky.turn[8]);
    side.crossVectors(out, top).normalize(); top.crossVectors(side, out).normalize();
    moonUniforms.uOut.value.copy(out); moonUniforms.uRight.value.copy(side); moonUniforms.uTop.value.copy(top); moonUniforms.uLight.value.set(...sky.moonToSun);
    moon.visible = sky.bodies.Moon.alt > -3;
    if (target) follow();
    dirty = true;
  }
  function follow() { const at = sky.at(target); goal = { ...goal, yaw: at.az, pitch: Math.max(-4, at.alt - (camera.aspect < 1 ? 0 : 2)) }; }
  /** Turn to a target, or ease back to the open sky with null. */
  function focus(next, { instant = false } = {}) {
    target = next;
    uniforms.uPick.value = next?.kind === "constellation" ? FIGURES.indexOf(next) : -1; drawIn = instant ? 1 : 0;
    goal = { ...goal, fov: Math.min(widest(), framing(next)) };
    if (next && sky) follow(); else goal.pitch = Math.min(38, Math.max(24, goal.pitch));
    if (instant) { yaw = goal.yaw; pitch = goal.pitch; fov = goal.fov; }
    buildLabels(); dirty = true;
  }
  const lookAt = (az, alt = 28) => { target = null; uniforms.uPick.value = -1; goal = { yaw: az, pitch: alt, fov: widest() }; buildLabels(); dirty = true; };
  function setFigures(on) { figuresOn = on; uniforms.uFigures.value = on ? 1 : 0; buildLabels(); dirty = true; }

  // --- Labels. HTML, so they stay sharp and readable.
  let tags = [];
  const COMPASS = [["N", 0], ["NE", 45], ["E", 90], ["SE", 135], ["S", 180], ["SW", 225], ["W", 270], ["NW", 315]];
  function buildLabels() {
    const make = (kind, text, item, at, weight) => { const node = document.createElement("span"); node.className = `sky-tag sky-${kind}`; node.textContent = text; return { node, item, at, weight, kind }; };
    tags = [
      ...COMPASS.map(([text, az]) => make("compass", text, null, () => [Math.sin(az * RAD) * Math.cos(1.6 * RAD), -Math.sin(1.6 * RAD), -Math.cos(az * RAD) * Math.cos(1.6 * RAD)], text.length > 1 ? 40 : 5)),
      ...TARGETS.filter(t => t.kind === "planet" || t.kind === "moon" || t.kind === "sun").map(t => make("body", t.name, t, () => sky.bodies[t.name].dir, 10)),
      ...(figuresOn ? FIGURES.map(t => make("figure", t.name, t, () => sky.at(t).dir, 20 + t.rank * 10)) : FIGURES.includes(target) ? [make("figure", target.name, target, () => sky.at(target).dir, 1)] : []),
      ...NAMED.filter(t => t.mag < 3).map(t => make("star", t.name, t, () => sky.at(t).dir, 30 + t.mag * 8)),
    ].sort((a, b) => (b.item === target && target !== null) - (a.item === target && target !== null) || a.weight - b.weight);
    labels.replaceChildren(...tags.map(tag => tag.node));
  }
  function placeLabels() {
    const w = canvas.clientWidth, h = canvas.clientHeight, taken = [], zoomed = fov < 45;
    for (const tag of tags) {
      const [x3, y3, z3] = tag.at(); let show = tag.kind === "compass" || y3 > 0.01;
      if (tag.kind === "star") show &&= tag.item === target || tag.item.mag < (zoomed ? 3 : 1.6);
      if (tag.kind === "figure" && tag.item !== target) show &&= tag.item.rank < (zoomed ? 4 : 3);
      if (tag.kind === "body" && tag.item !== target && tag.item.kind === "planet") show &&= sky.bodies[tag.item.name].mag < (zoomed ? 8 : 5);
      if ((tag.kind === "star" || tag.kind === "figure") && uniforms.uNight.value < 0.45) show = false;
      let x = 0, y = 0;
      if (show) {
        spot.set(x3, y3, z3).multiplyScalar(900).project(camera);
        x = (spot.x + 1) / 2 * w; y = (1 - spot.y) / 2 * h; show = spot.z < 1 && x > 20 && x < w - 20 && y > 8 && y < h - 24;
      }
      const wide = Math.max(26, tag.node.textContent.length * 8), drop = tag.kind === "body" ? (tag.item.kind === "moon" ? 26 / 990 / Math.tan(fov * RAD / 2) * h / 2 + 6 : 13) : tag.kind === "star" ? 9 : tag.kind === "compass" ? 0 : -8;
      const box = { x: x - wide / 2, y: y + drop, w: wide, h: 20 };
      if (show) show = !taken.some(t => box.x < t.x + t.w && t.x < box.x + box.w && box.y < t.y + t.h && t.y < box.y + box.h);
      tag.node.hidden = !show; tag.node.toggleAttribute("data-on", show && tag.item === target && target !== null);
      if (!show) continue;
      taken.push(box); tag.node.style.transform = `translate(${x.toFixed(1)}px,${(y + drop).toFixed(1)}px) translateX(-50%)`;
    }
  }

  function draw(now, moving, level) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    const ease = moving ? 1 - Math.exp(-dt * 2.4) : 1;
    yaw += wrap(goal.yaw - yaw) * ease; pitch += (goal.pitch - pitch) * ease; fov += (goal.fov - fov) * ease;
    drawIn = moving ? Math.min(1, drawIn + dt / 1.8) : 1; uniforms.uDraw.value = drawIn;
    if (moving) uniforms.uTime.value += dt;
    uniforms.uVoice.value += (level - uniforms.uVoice.value) * (moving ? 0.25 : 1);
    uniforms.uZoom.value = 74 / fov;
    camera.fov = fov; camera.updateProjectionMatrix();
    camera.lookAt(Math.sin(yaw * RAD) * Math.cos(pitch * RAD), Math.sin(pitch * RAD), -Math.cos(yaw * RAD) * Math.cos(pitch * RAD)); camera.updateMatrixWorld();
    if (phone) { finishShaders(scene); renderer.render(scene, camera); } else composer.render();
    placeLabels(); onLook({ az: (yaw + 360) % 360, facing: compass((yaw + 360) % 360) });
  }
  let motion = () => true, voice = () => 0, step = () => false;
  const pace = createViewPace(() => resize());
  // On a phone the stars do not twinkle: only a turn of the head is drawn.
  const easing = () => drawIn < 1 || Math.abs(wrap(goal.yaw - yaw)) + Math.abs(goal.pitch - pitch) + Math.abs(goal.fov - fov) > 0.25;
  function loop(now) {
    if (!live) return;
    frame = requestAnimationFrame(loop); if (!pace.due(now)) return;
    const moving = motion(), stepped = step(now);
    if (!sky || !dirty && !stepped && !(moving && (!phone || easing()))) return;
    dirty = false; draw(now, moving, voice());
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const ratio = pace.sharpness * pixelsFor(phone, 2);
    renderer.setPixelRatio(ratio); composer?.setPixelRatio(ratio); renderer.setSize(w, h, false); composer?.setSize(w, h);
    uniforms.uPixel.value = ratio; camera.aspect = w / h; if (!target) goal.fov = Math.min(goal.fov, widest()); dirty = true;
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
  const zoom = by => { goal.fov = Math.min(widest(), Math.max(12, goal.fov * by)); dirty = true; };
  canvas.addEventListener("pointerdown", event => { canvas.setPointerCapture(event.pointerId); fingers.set(event.pointerId, { x: event.clientX, y: event.clientY }); if (fingers.size === 1) { drag = true; moved = 0; } else if (fingers.size === 2) { pinch = spread(); moved = 99; } }, on);
  canvas.addEventListener("pointermove", event => {
    const was = fingers.get(event.pointerId); if (!was || !drag) return;
    const dx = event.clientX - was.x, dy = event.clientY - was.y; fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (fingers.size === 2) { const now = spread(); if (now > 0) zoom(pinch / now); pinch = now; return; }
    moved += Math.abs(dx) + Math.abs(dy); if (moved < 6) return;
    const per = fov / canvas.clientHeight;
    goal.yaw -= dx * per / Math.max(0.35, Math.cos(pitch * RAD)); goal.pitch = Math.max(-6, Math.min(89, goal.pitch + dy * per));
    yaw += wrap(goal.yaw - yaw) * 0.6; pitch += (goal.pitch - pitch) * 0.6; dirty = true;
  }, on);
  const lift = event => { const only = fingers.size === 1; fingers.delete(event.pointerId); if (only && drag && moved < 6 && event.type === "pointerup" && sky) pick(event); if (!fingers.size) drag = null; };
  canvas.addEventListener("pointerup", lift, on); canvas.addEventListener("pointercancel", lift, on);
  canvas.addEventListener("wheel", event => { event.preventDefault(); zoom(Math.exp(Math.max(-60, Math.min(60, event.deltaY)) * 0.003)); }, { signal: stop.signal, passive: false });
  const watcher = new ResizeObserver(resize); watcher.observe(canvas);
  resize(); buildLabels();

  return Object.freeze({
    setSky, focus, lookAt, setFigures, resize,
    turnBy(degrees) { goal.yaw += degrees; dirty = true; },
    start(options) { ({ motion, voice, step } = options); if (live) return; live = true; dirty = true; last = performance.now(); frame = requestAnimationFrame(loop); },
    stop() { live = false; cancelAnimationFrame(frame); },
    screenOf(t) { spot.set(...sky.at(t).dir).multiplyScalar(900).project(camera); return { x: (spot.x + 1) / 2 * canvas.clientWidth, y: (1 - spot.y) / 2 * canvas.clientHeight, ahead: spot.z < 1 }; },
    get looking() { return { yaw: (yaw + 360) % 360, pitch, fov }; },
    dispose() { live = false; cancelAnimationFrame(frame); stop.abort(); watcher.disconnect(); renderer.dispose(); composer?.dispose(); },
  });
}
