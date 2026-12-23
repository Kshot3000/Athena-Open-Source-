/**
 * BODY-1: draws the human body. All pieces share one mesh on the graphics
 * card, and a small table says how each piece looks now: solid, a glassy
 * outline, marked, gone, and whether it can be pulled away. Drawing only: it is told what to show and
 * reports taps. Uses three.js (MIT).
 */
import { pixelsFor } from "./light.mjs";
import { createViewPace } from "./pace.mjs";
const WIDE = 64, TALL = 40; // room for 2560 pieces
const COLOURS = { skin: "#7fd8ee", muscles: "#8e4238", bones: "#e9dcc0", arteries: "#d8382f", veins: "#3f74c4", nerves: "#eac25c", heart: "#9c3b36", airways: "#9fd0d6", digestion: "#d79a72", kidneys: "#9c4438", glands: "#dcae5a", senses: "#f0eee6", reproduction: "#cf9a84" };
const CLOSER = [[/^(?:left |right )?.*(?:tendon|iliotibial tract|linea alba|aponeurosis|retinaculum)/, "#e4d5bd", "muscles"], [/cartilage|disk|meniscus|ligament|membrane|cricoid|xiphoid/, "#c9d9d6", "bones"], [/tooth$/, "#fbf7ea", "bones"], [/gingiva/, "#d08a80", "bones"], [/liver|hepatovenous/, "#8c3d2e", "digestion"], [/gallbladder|biliary|hepatic duct|cystic duct/, "#7d9a4e", "digestion"], [/pancrea/, "#e2bd78", "digestion"], [/mesentery|mesocolon|mesoappendix/, "#d9b98f", "digestion"], [/colon|rectum|appendix|taenia/, "#c27f62", "digestion"], [/tongue/, "#c4625c", "digestion"], [/valve|leaflet|cusp/, "#f0dcc0", "heart"], [/iris/, "#4f8fb0", "senses"], [/spleen/, "#8a3a3c", "glands"], [/ureter|bladder|urethra/, "#d9b08a", "kidneys"]];
const NERVE = /nerve|nerves|branch|ramus|ganglion|chiasm|tract/;
const HOLLOW = /cornea|anterior chamber|vitreous|corona ciliaris|suspensory ligament|lacrimal lake/; // clear in life: they would hide the eye behind them

/** The colour of one piece, with a little difference between neighbours. */
export function colourOf(part) {
  const own = CLOSER.find(([words, , layer]) => layer === part.layer && words.test(part.key)), base = own?.[1] ?? (part.layer === "nerves" && !NERVE.test(part.key) ? "#dcaea0" : COLOURS[part.layer]);
  const shift = 1 + ((part.id * 0.618034) % 1 - 0.5) * (part.layer === "muscles" ? 0.26 : 0.12);
  return [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(base.slice(i, i + 2), 16) * shift))));
}
export const seeThrough = part => HOLLOW.test(part.key);

/** Where a ray first meets the pieces that `open` lets through. `move`
 * gives how far a piece has been pulled out. */
export function rayMeets(body, origin, way, open, move) {
  let best = null; const o = [0, 0, 0], { positions: p, indices } = body;
  for (const part of body.parts) {
    if (!open(part)) continue; const by = move(part); let near = 0, far = best?.far ?? Infinity;
    for (let k = 0; k < 3; k++) { o[k] = origin[k] - by[k]; const a = (part.from[k] - o[k]) / way[k], b = (part.to[k] - o[k]) / way[k]; if (way[k]) { near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b)); } else if (o[k] < part.from[k] || o[k] > part.to[k]) far = -1; }
    if (near > far) continue;
    for (let i = part.start; i < part.start + part.count; i += 3) {
      const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const hx = way[1] * vz - way[2] * vy, hy = way[2] * vx - way[0] * vz, hz = way[0] * vy - way[1] * vx, d = ux * hx + uy * hy + uz * hz; if (Math.abs(d) < 1e-14) continue;
      const sx = o[0] - p[a], sy = o[1] - p[a + 1], sz = o[2] - p[a + 2], u = (sx * hx + sy * hy + sz * hz) / d; if (u < 0 || u > 1) continue;
      const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, w = (way[0] * qx + way[1] * qy + way[2] * qz) / d; if (w < 0 || u + w > 1) continue;
      const t = (vx * qx + vy * qy + vz * qz) / d; if (t > 0 && (!best || t < best.far)) best = { id: part.id, far: t };
    }
  }
  return best;
}

const VERTEX = `
attribute float part; uniform sampler2D uState,uPlace,uColour; uniform float uApart,uGhost; uniform vec3 uFrom,uSpread;
varying vec3 vN,vE,vC; varying float vShow,vMark,vY; 
void main(){
  ivec2 at=ivec2(int(part)%${WIDE},int(part)/${WIDE}); vec4 s=texelFetch(uState,at,0); vShow=uGhost>0.5?s.g:s.r; vMark=s.b; vC=texelFetch(uColour,at,0).rgb;
  if(vShow<0.004){gl_Position=vec4(2.0,2.0,2.0,1.0);return;}
  vec3 p=position+(texelFetch(uPlace,at,0).xyz-uFrom)*uSpread*uApart*s.a; vY=position.y;
  vec4 e=modelViewMatrix*vec4(p,1.0); vN=normalMatrix*normal; vE=-e.xyz; gl_Position=projectionMatrix*e;
}`;
const SOLID = `
varying vec3 vN,vE,vC; varying float vShow,vMark,vY; uniform float uRise,uVoice,uMid,uDeep;
float grain(vec2 p){return fract(52.9829189*fract(dot(p,vec2(0.06711056,0.00583715))));}
void main(){
  if(vShow<0.99&&grain(gl_FragCoord.xy)>vShow)discard; if(vY>uRise)discard;
  vec3 n=normalize(vN),e=normalize(vE); if(!gl_FrontFacing)n=-n;
  vec3 base=pow(vC,vec3(2.2)); base=mix(base,vec3(1.0,0.47,0.05),vMark*0.86);
  float key=max(0.0,dot(n,normalize(vec3(-0.45,0.62,0.72)))),fill=max(0.0,dot(n,normalize(vec3(0.75,0.05,0.45)))),sky=0.5+0.5*n.y,look=max(0.0,dot(n,e));
  vec3 h=normalize(e+normalize(vec3(-0.45,0.62,0.72))); float shine=pow(max(0.0,dot(n,h)),42.0),rim=pow(1.0-look,3.2);
  // What lies deeper, or turns away, gets less light.
  float deep=1.0-0.42*clamp((length(vE)-uMid)/uDeep,0.0,1.0),fold=mix(0.42,1.0,smoothstep(0.0,0.7,look));
  vec3 c=base*(key*vec3(1.42,1.33,1.2)+fill*vec3(0.26,0.40,0.52)+mix(vec3(0.12,0.11,0.12),vec3(0.30,0.36,0.42),sky))*deep*fold;
  c+=shine*vec3(0.30,0.28,0.25)*deep; c+=rim*vec3(0.05,0.32,0.42)*(0.55+uVoice*1.6)*deep; c+=vMark*rim*vec3(1.1,0.7,0.2);
  c+=vec3(0.25,0.95,1.2)*smoothstep(0.035,0.0,uRise-vY)*step(uRise,1.9);
  c=c*(2.51*c+0.03)/(c*(2.43*c+0.59)+0.14); gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`;
const GLASS = `
varying vec3 vN,vE,vC; varying float vShow,vMark,vY; uniform float uRise,uVoice;
void main(){
  if(vY>uRise+0.02)discard; float rim=pow(1.0-abs(dot(normalize(vN),normalize(vE))),2.6);
  gl_FragColor=vec4(mix(pow(vC,vec3(2.2)),vec3(0.16,0.72,0.95),0.7)*(1.0+uVoice*0.8),(rim*0.62+0.018)*vShow);
  #include <colorspace_fragment>
}`;

export async function createBodyScene(canvas, body, { phone, onPick }) {
  const T = await import("./vendor/three/three-pulse.min.js");
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" }); renderer.setClearColor(0, 0);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 0.02, 20), size = WIDE * TALL;
  if (body.parts.length > size) throw new Error("Too many pieces.");
  const state = new Uint8Array(size * 4), tints = new Uint8Array(size * 4).fill(255), places = new Float32Array(size * 4);
  for (const p of body.parts) { tints.set(colourOf(p), p.id * 4); places.set(p.middle, p.id * 4); }
  const table = (data, type) => { const t = type ? new T.DataTexture(data, WIDE, TALL, undefined, type) : new T.DataTexture(data, WIDE, TALL); t.needsUpdate = true; return t; };
  const stateMap = table(state), shared = { uState: { value: stateMap }, uColour: { value: table(tints) }, uPlace: { value: table(places, T.FloatType) }, uApart: { value: 0 }, uFrom: { value: new T.Vector3(0, 0.95, 0) }, uSpread: { value: new T.Vector3(1, 1, 1) }, uRise: { value: 0 }, uVoice: { value: 0 }, uMid: { value: 1 }, uDeep: { value: 1 } };
  const solid = new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: SOLID, uniforms: { ...shared, uGhost: { value: 0 } }, side: 2 }), glass = new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: GLASS, uniforms: { ...shared, uGhost: { value: 1 } }, transparent: true, depthWrite: false });
  const position = new T.BufferAttribute(body.positions, 3), normal = new T.BufferAttribute(body.normals, 4, true), part = new T.BufferAttribute(body.part, 1), index = new T.BufferAttribute(body.indices, 1);
  // One mesh for each layer, on shared buffers, so hidden layers cost nothing.
  const meshes = body.layers.flatMap(layer => { const own = body.parts.filter(p => p.layer === layer); if (!own.length) return []; const shape = new T.BufferGeometry(); shape.setAttribute("position", position); shape.setAttribute("normal", normal); shape.setAttribute("part", part); shape.setIndex(index); shape.setDrawRange(own[0].start, own.at(-1).start + own.at(-1).count - own[0].start); return [[solid, 0], [glass, 1]].map(([look, channel]) => { const mesh = new T.Mesh(shape, look); mesh.frustumCulled = false; mesh.renderOrder = channel; scene.add(mesh); return { mesh, own, channel }; }); });
  const want = new Uint8Array(size * 4), solidIds = new Set(), marked = new Set();
  let apart = 0, wantApart = 0, spread = [1.5, 0.3, 1.9], from = [0, 0.95, 0], live = false, frame = 0, last = 0, dirty = true, fading = true, rising = true, motion = () => true, voice = () => 0, panel = { left: 0, right: 0, top: 0, bottom: 0 };
  const view = { at: [0, 0.88, 0], far: 4, turn: 0.35, tilt: 0.04 }, goal = { ...view, at: [...view.at] }; let spin = 0, idle = 0, box = { from: [-0.33, 0, -0.15], to: [0.32, 1.72, 0.15] };

  function boxOf(items) { const low = [9, 9, 9], high = [-9, -9, -9]; for (const i of items) { const p = body.parts[i]; for (let k = 0; k < 3; k++) { low[k] = Math.min(low[k], p.from[k]); high[k] = Math.max(high[k], p.to[k]); } } return { from: low, to: high }; }
  function frameUp() {
    const half = Math.tan(camera.fov * Math.PI / 360), free = Math.max(0.3, 1 - (panel.left + panel.right) / Math.max(1, canvas.clientWidth)), span = box.from.map((a, k) => (box.to[k] - a) * (1 + (wantApart ? spread[k] * wantApart * (k === 1 ? 1 : 0.75) : 0)));
    const wide = Math.hypot(span[0], span[2] * 0.6) / 2, tall = span[1] / 2; goal.at = box.from.map((a, k) => (a + box.to[k]) / 2); const high = Math.max(0.4, 1 - (panel.top + panel.bottom) / Math.max(1, canvas.clientHeight));
    goal.far = Math.min(9, Math.max(0.07, tall / half / high, wide / half / camera.aspect / free) * 1.02 + span[2] / 2);
  }
  /** What to show: solid pieces, glassy ones, and where to look. */
  function show({ items, ghosts = [], focus = null, turn = null }) {
    want.fill(0); solidIds.clear(); for (const i of ghosts) want[i * 4 + 1] = 255; for (const i of items) { want[i * 4 + 3] = 255; if (seeThrough(body.parts[i]) && items.length > 1) want[i * 4 + 1] = 120; else { want[i * 4] = 255; want[i * 4 + 1] = 0; solidIds.add(i); } }
    box = boxOf(focus ?? items); spread = focus ? [1.3, 1.3, 1.3] : [1.5, 0.3, 1.9]; from = focus ? box.from.map((a, k) => (a + box.to[k]) / 2) : [0, 0.95, 0.0]; mark([]); if (turn !== null) goal.turn = turn; spin = 0; idle = 0; frameUp(); fading = dirty = true;
  }
  function mark(items) { marked.clear(); for (const i of items) marked.add(i); for (const p of body.parts) want[p.id * 4 + 2] = marked.has(p.id) ? 255 : 0; fading = dirty = true; }
  function fade(step) {
    let more = false; for (let i = 0; i < body.parts.length * 4; i++) { const gap = want[i] - state[i]; if (!gap) continue; const by = Math.min(Math.abs(gap), step); state[i] += Math.sign(gap) * by; if (by < Math.abs(gap)) more = true; }
    stateMap.needsUpdate = true; for (const { mesh, own, channel } of meshes) mesh.visible = own.some(p => state[p.id * 4 + channel] > 1); fading = more;
  }
  const shift = part => part.middle.map((n, k) => (n - from[k]) * spread[k] * apart);
  function aim() {
    const c = Math.cos(view.tilt), x = Math.sin(view.turn) * c, z = Math.cos(view.turn) * c; camera.position.set(view.at[0] + x * view.far, view.at[1] + Math.sin(view.tilt) * view.far, view.at[2] + z * view.far); camera.lookAt(...view.at);
    camera.near = Math.max(0.01, view.far - 2.2); camera.far = view.far + 3; camera.setViewOffset(canvas.clientWidth, canvas.clientHeight, (panel.right - panel.left) / 2, (panel.bottom - panel.top) / 2, canvas.clientWidth, canvas.clientHeight); camera.updateMatrixWorld();
  }
  function draw() {
    aim(); const deep = Math.max(0.05, Math.min(0.5, (box.to[2] - box.from[2] + box.to[0] - box.from[0]) * 0.8)); shared.uApart.value = apart; shared.uFrom.value.set(...from); shared.uSpread.value.set(...spread); shared.uMid.value = view.far - deep * 0.25; shared.uDeep.value = deep; shared.uVoice.value = voice(); renderer.render(scene, camera);
  }
  function step(dt, moving) {
    const ease = moving ? 1 - Math.exp(-dt * 5) : 1; let busy = false;
    if (rising) { shared.uRise.value = moving ? shared.uRise.value + dt * 0.95 : 3; if (shared.uRise.value > 1.95) { shared.uRise.value = 3; rising = false; } busy = true; }
    if (fading) { fade(moving ? Math.max(1, Math.round(dt * 620)) : 255); busy = true; }
    if (Math.abs(wantApart - apart) > 0.0005) { apart += (wantApart - apart) * ease; busy = true; } else apart = wantApart;
    if (moving && !fingers.size) { idle += dt; goal.turn += (spin + (idle > 2.5 && !phone ? Math.min(1, idle - 2.5) * 0.12 : 0)) * dt; spin *= Math.exp(-dt * 2.5); }
    for (const key of ["far", "turn", "tilt"]) { const gap = goal[key] - view[key]; if (Math.abs(gap) > 1e-5) { view[key] += gap * (key === "far" ? ease : Math.min(1, ease * 2.4)); busy = true; } }
    for (let k = 0; k < 3; k++) { const gap = goal.at[k] - view.at[k]; if (Math.abs(gap) > 1e-6) { view.at[k] += gap * ease; busy = true; } }
    return busy;
  }
  const pace = createViewPace(() => resize());
  function loop(now) { if (!live) return; frame = requestAnimationFrame(loop); if (!pace.due(now)) return; const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; if (step(dt, motion()) || dirty || !phone && voice() > 0.01) { dirty = false; draw(); } }
  function resize() { const { clientWidth: x, clientHeight: y } = canvas; if (!x || !y) return; renderer.setPixelRatio(pace.sharpness * pixelsFor(phone, 2)); renderer.setSize(x, y, false); camera.aspect = x / y; camera.updateProjectionMatrix(); frameUp(); dirty = true; }
  function hit(x, y) { aim(); const to = new T.Vector3(x / canvas.clientWidth * 2 - 1, 1 - y / canvas.clientHeight * 2, 0.5).unproject(camera).sub(camera.position).normalize(); return rayMeets(body, camera.position.toArray(), to.toArray(), p => solidIds.has(p.id), shift)?.id ?? null; }

  const stop = new AbortController(), on = { signal: stop.signal }, fingers = new Map(); let moved = 0, pinch = 0, centre = null;
  const both = () => { const [a, b] = [...fingers.values()]; return { gap: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  const zoomBy = by => { goal.far = Math.max(0.05, Math.min(9, goal.far / by)); idle = 0; dirty = true; };
  function swing(dx, dy) { goal.turn -= dx; goal.tilt = Math.max(-1.35, Math.min(1.35, goal.tilt + dy)); idle = 0; dirty = true; }
  function slide(dx, dy) { const by = view.far * Math.tan(camera.fov * Math.PI / 360) * 2 / canvas.clientHeight; goal.at[0] -= Math.cos(view.turn) * dx * by; goal.at[2] += Math.sin(view.turn) * dx * by; goal.at[1] = Math.max(-0.2, Math.min(2, goal.at[1] + dy * by)); goal.at[0] = Math.max(-1, Math.min(1, goal.at[0])); goal.at[2] = Math.max(-1, Math.min(1, goal.at[2])); idle = 0; dirty = true; }
  canvas.addEventListener("pointerdown", e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); spin = 0; idle = 0; if (fingers.size === 1) moved = 0; else { centre = both(); pinch = centre.gap; moved = 99; } }, on);
  canvas.addEventListener("pointermove", e => {
    const was = fingers.get(e.pointerId); if (!was) return; const dx = e.clientX - was.x, dy = e.clientY - was.y; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) { const now = both(); if (pinch && now.gap) zoomBy(now.gap / pinch); slide(now.x - centre.x, now.y - centre.y); centre = now; pinch = now.gap; return; }
    moved += Math.abs(dx) + Math.abs(dy); if (moved < 6) return; if (e.shiftKey || e.buttons === 2) slide(dx, dy); else { swing(dx * 0.008, dy * 0.006); spin = Math.max(-3, Math.min(3, -dx * 0.25)); }
  }, on);
  const lift = e => { const one = fingers.size === 1; if (!fingers.delete(e.pointerId)) return; dirty = true; if (one && moved < 6 && e.type === "pointerup" && e.button === 0) { const r = canvas.getBoundingClientRect(); onPick(hit(e.clientX - r.left, e.clientY - r.top)); } };
  canvas.addEventListener("pointerup", lift, on); canvas.addEventListener("pointercancel", lift, on); canvas.addEventListener("contextmenu", e => e.preventDefault(), on);
  canvas.addEventListener("wheel", e => { e.preventDefault(); zoomBy(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.003)); }, { signal: stop.signal, passive: false });
  const watcher = new ResizeObserver(resize); watcher.observe(canvas); resize();
  return Object.freeze({
    show, mark, zoomBy, swing, hit,
    setApart(value) { wantApart = value; frameUp(); idle = 0; dirty = true; },
    setPanels(next) { panel = next; frameUp(); dirty = true; },
    start(options) { ({ motion, voice } = options); if (live) return; live = true; dirty = true; last = performance.now(); frame = requestAnimationFrame(loop); },
    stop() { live = false; cancelAnimationFrame(frame); },
    /** For tests: jump to the end of every movement and draw once. */
    settle(turn = goal.turn) { goal.turn = turn; for (let i = 0; i < 3; i++) step(0.05, false); Object.assign(view, goal, { at: [...goal.at] }); apart = wantApart; draw(); },
    dispose() { live = false; cancelAnimationFrame(frame); stop.abort(); watcher.disconnect(); renderer.dispose(); },
  });
}
