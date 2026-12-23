/**
 * GRAPH-2: draws the endless patterns of graph-deep.mjs, as deep as the owner
 * wants to fly. A picture takes long to work out at a great depth, so it is made
 * in strips, a few in each picture of the page, while the last ones are shown
 * enlarged. Standing still, the same picture is made again and again a little
 * beside itself, which smooths every edge.
 */
import { GROW, NARROW, aheadInFlight, behindInFlight, fixed, pathOf, plain, stepsNeeded } from "./graph-deep.mjs";
import { createViewPace } from "./pace.mjs";
import { pixelsFor } from "./light.mjs";

const SMOOTH = 12, WIDEST = 6;
const FLAT = "#version 300 es\nin vec2 at; void main(){ gl_Position=vec4(at,0.0,1.0); }";
const WORK = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uPath; uniform int uLast, uMost; uniform vec2 uMid, uHalf, uNudge; uniform float uStep; uniform bool uJulia; out vec4 dot_;
vec2 path(int m){ return texelFetch(uPath,ivec2(m&1023,m>>10),0).xy; }
vec3 ink(float p){ p=fract(p)*6.0; vec3 a=vec3(0.010,0.030,0.095), b=vec3(0.035,0.180,0.560), c=vec3(0.300,0.740,0.960), d=vec3(0.960,0.965,0.930), e=vec3(0.930,0.610,0.200), f=vec3(0.260,0.075,0.110);
  vec3 q=p<1.0?mix(a,b,smoothstep(0.0,1.0,p)):p<2.0?mix(b,c,smoothstep(0.0,1.0,p-1.0)):p<3.0?mix(c,d,smoothstep(0.0,1.0,p-2.0)):p<4.0?mix(d,e,smoothstep(0.0,1.0,p-3.0)):p<5.0?mix(e,f,smoothstep(0.0,1.0,p-4.0)):mix(f,a,smoothstep(0.0,1.0,p-5.0)); return q; }
void main(){
  vec2 off=uMid+(gl_FragCoord.xy+uNudge-uHalf)*uStep, first=path(0), Z=first, dc=uJulia?vec2(0.0):off, dz=uJulia?off:vec2(0.0), z=Z+dz, slope=uJulia?vec2(uStep,0.0):vec2(0.0), grow=uJulia?vec2(0.0):vec2(uStep,0.0);
  int m=0; float steps=-1.0, r=0.0;
  for(int i=0;i<uMost;i++){
    slope=2.0*vec2(z.x*slope.x-z.y*slope.y,z.x*slope.y+z.y*slope.x)+grow;
    dz=2.0*vec2(Z.x*dz.x-Z.y*dz.y,Z.x*dz.y+Z.y*dz.x)+vec2(dz.x*dz.x-dz.y*dz.y,2.0*dz.x*dz.y)+dc; m++; Z=path(m); z=Z+dz; r=dot(z,z);
    if(r>${"1024.0"}){ steps=float(i)+1.0; break; }
    if(r<dot(dz,dz)||m>=uLast){ dz=z-first; m=0; Z=first; }
  }
  if(steps<0.0){ dot_=vec4(0.004,0.009,0.022,1.0); return; }
  float even=steps+1.0-log2(0.5*log2(r)), away=0.5*sqrt(r)*log(r)/max(length(slope),1e-20);
  vec2 facing=normalize(vec2(z.x*slope.x+z.y*slope.y,z.y*slope.x-z.x*slope.y)+1e-30); float light=(dot(facing,vec2(0.7071,0.7071))+1.35)/2.35;
  vec3 c=ink(0.205*pow(max(even-3.2,0.0),0.56))*(0.50+0.68*light); c+=vec3(1.0,0.97,0.9)*pow(light,14.0)*0.16*smoothstep(5.0,11.0,even);
  c=mix(vec3(0.95,0.80,0.52)*(0.45+0.6*light),c,smoothstep(0.0,2.2,away)); dot_=vec4(c,1.0);
}`;
const SHOW = `#version 300 es
precision highp float; uniform sampler2D uPicture; uniform vec2 uScreen, uShift, uTimes; uniform float uEdge; out vec4 dot_;
void main(){ vec2 p=(gl_FragCoord.xy/uScreen-0.5-uShift)*uTimes, q=abs(p); if(max(q.x,q.y)>0.5) discard; vec2 e=smoothstep(vec2(0.5),vec2(0.5-uEdge),q); dot_=vec4(texture(uPicture,p+0.5).rgb,uEdge>0.0?e.x*e.y:1.0); }`;

/** Resolves when the graphics driver has built the programs, off the page. */
async function programs(gl, list) {
  const aside = gl.getExtension("KHR_parallel_shader_compile"), made = list.map(([v, f]) => { const p = gl.createProgram(); for (const [kind, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); } gl.bindAttribLocation(p, 0, "at"); gl.linkProgram(p); return p; });
  do await new Promise(done => setTimeout(done, 16)); while (aside && !made.every(p => gl.getProgramParameter(p, aside.COMPLETION_STATUS_KHR)));
  return made.map(p => { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "No program"); const at = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); at[name] = gl.getUniformLocation(p, name); } return { p, at }; });
}

export async function createDeep(canvas, { phone, onMove = () => {}, onArrive = () => {} }) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance" }); if (!gl || !gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw new Error("No WebGL 2");
  const [work, show] = await programs(gl, [[FLAT, WORK], [FLAT, SHOW]]), sheet = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, sheet); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const KEPT = phone ? 3 : 5; let sharp = 1, W = 0, H = 0, live = false, frame = 0, last = 0, dirty = true, julia = null, layers = [], spare = [], job = null, strip = 0, fence = null, waited = 0, flight = null, slide = null, path = null, reader = null, unseated = null, seat = null;
  let view = { re: fixed("-0.7"), im: 0n, w: 3.7 }, free = { left: 0, right: 0, top: 0, bottom: 0 };
  // DEEP-UNSIZED-1: asked for before the screen has a size (the owner left Graphs while it loaded), there is no shape yet. 0 / 0 made every number of the view NaN.
  const tall = () => W ? H / W : 0.72, far = (a, b) => ({ x: plain(a.re - b.re), y: plain(a.im - b.im) }), moved = (at, x, y) => ({ re: at.re + fixed(x), im: at.im + fixed(y), w: at.w });

  // --- Pictures and where they belong.
  function picture(w, h) {
    const at = spare.findIndex(p => p.w === w && p.h === h); if (at >= 0) return spare.splice(at, 1)[0]; const texture = gl.createTexture(), into = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, texture); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA16F, w, h);
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value); gl.bindFramebuffer(gl.FRAMEBUFFER, into); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0); return { texture, into, w, h };
  }
  const drop = p => { gl.deleteTexture(p.texture); gl.deleteFramebuffer(p.into); };
  /** Stop working on a picture. From its second pass on it is also a layer, and stays one. */
  function giveUp() { if (job && !job.pass) spare.push(job.picture); job = null; }
  function empty() { giveUp(); for (const { picture } of layers) spare.push(picture); layers = []; fence = null; for (const p of spare.splice(3)) drop(p); }

  // --- The one path that all dots of a picture are measured from.
  function follow(at, most) {
    const near = path && path.julia === julia && Math.hypot(...Object.values(far(at, path))) < at.w * 4 && (path.done || path.most >= most); if (near) return path;
    const goal = flight && !julia ? { re: flight.re, im: flight.im } : at, close = Math.hypot(...Object.values(far(at, goal))) < at.w * 4 ? goal : at;
    const list = julia ? pathOf(fixed(julia.x), fixed(julia.y), most, close) : pathOf(close.re, close.im, most); path = { re: close.re, im: close.im, julia, most, done: list.length / 2 <= most, list }; upload(list); return path;
  }
  function upload(list) { const n = list.length / 2, rows = Math.ceil(n / 1024), data = new Float32Array(rows * 1024 * 2); data.set(list); reader ??= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, reader); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, 1024, rows, 0, gl.RG, gl.FLOAT, data); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); }

  // --- One picture, strip by strip.
  function begin(at, scale) {
    const most = phone ? 3000 : 12000; let own = follow(at, 3000), from = far(at, own), need = stepsNeeded(own.list, { ...from, wide: at.w }, { tall: tall(), most, julia: Boolean(julia) }); if (need > own.most && !own.done) { own = follow(at, most); from = far(at, own); need = stepsNeeded(own.list, { ...from, wide: at.w }, { tall: tall(), most, julia: Boolean(julia) }); }
    const w = Math.max(8, Math.round(W * scale)), h = Math.max(8, Math.round(H * scale)); job = { at: { ...at }, picture: picture(w, h), y: 0, pass: 0, scale, need, from, last: own.list.length / 2 - 1, julia };
  }
  const HALTON = Array.from({ length: SMOOTH }, (_, i) => [2, 3].map(b => { let f = 1, r = 0, k = i; while (k) { f /= b; r += f * (k % b); k = Math.floor(k / b); } return i ? r - 0.5 : 0; }));
  function work_() {
    const { picture: p, at, from, pass } = job, h = Math.min(p.h - job.y, Math.max(2, Math.round(strip * p.h))); gl.useProgram(work.p); const u = work.at; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, reader); gl.uniform1i(u.uPath, 0); gl.uniform1i(u.uLast, job.last); gl.uniform1i(u.uMost, job.need); gl.uniform2f(u.uMid, from.x, from.y); gl.uniform2f(u.uHalf, p.w / 2, p.h / 2); gl.uniform2f(u.uNudge, ...HALTON[pass]); gl.uniform1f(u.uStep, at.w / p.w); gl.uniform1i(u.uJulia, job.julia ? 1 : 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, p.into); gl.viewport(0, 0, p.w, p.h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, job.y, p.w, h); if (pass) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 1 / (pass + 1)); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); } else gl.disable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); job.y += h; fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); waited = 0;
  }
  function finished() {
    const { picture: p, at, pass, scale } = job; gl.bindTexture(gl.TEXTURE_2D, p.texture); gl.generateMipmap(gl.TEXTURE_2D); dirty = true;
    if (!pass) { layers.push({ at, picture: p, scale }); layers.sort((a, b) => b.at.w / b.scale - a.at.w / a.scale); /* finest last, on top */ while (layers.length > KEPT) { const gone = leastUse(layers.filter(l => l.picture !== p)); layers.splice(layers.indexOf(gone), 1); spare.push(gone.picture); } for (const p of spare.splice(3)) drop(p); }
    const still = same(at, view) && scale === 1 && !flight; if (still && pass + 1 < SMOOTH) { job.pass++; job.y = 0; } else job = null;
  }
  /** The layer to give up: a rough one, in a flight the one left furthest behind, or else the one furthest from what is shown. Never the newest, or it would be worked out again for ever. */
  function leastUse(old) { const behind = flight ? behindInFlight(old.map(l => l.scale === 1 ? l.at.w : 0), view.w) : -1, off = l => { const d = far(view, l.at); return Math.abs(Math.log2(l.at.w / view.w)) + Math.log2(1 + Math.hypot(d.x, d.y) / Math.max(l.at.w, view.w)) * 4; }; return old.find(l => l.scale < 1) ?? old[behind] ?? old.reduce((a, b) => off(b) > off(a) ? b : a); }
  /** How tall a layer is for its width: like the screen, but for one from before the screen changed its shape. */
  const shape = l => l.kept ? l.picture.h / l.picture.w : tall();
  const same = (a, b) => a.w === b.w && a.re === b.re && a.im === b.im, covers = l => { const d = far(view, l.at); return l.at.w >= view.w * 0.999 && Math.abs(d.x) + view.w / 2 <= l.at.w / 2 * 1.02 && Math.abs(d.y) + view.w * tall() / 2 <= l.at.w * shape(l) / 2 * 1.02; };
  const best = () => layers.findLast(l => l.scale === 1);
  /** What to work on next, if anything. */
  function next() {
    if (flight) { const w = aheadInFlight(layers.filter(l => l.scale === 1).map(l => l.at.w), view.w, flight.wide, KEPT); if (w) begin(along(w), 1); return; }
    if (layers.some(l => l.scale === 1 && same(l.at, view))) return; if (!layers.some(covers) || layers.every(l => l.at.w > view.w * 6)) { if (!layers.some(l => l.scale < 1 && !l.kept && same(l.at, view))) { begin(view, 0.25); return; } } if (!fingers.size) begin(view, 1);
  }
  function stale() { if (!job || flight) return false; const d = far(view, job.at), off = Math.hypot(d.x, d.y) / view.w, by = Math.abs(Math.log2(view.w / job.at.w)); return job.pass > 0 ? !same(job.at, view) : off > 0.2 || by > 0.35; }

  // --- What is on the screen.
  function draw() {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(0.004, 0.009, 0.022, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(show.p); const u = show.at; gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.uPicture, 0); gl.uniform2f(u.uScreen, W, H); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    for (const l of layers) { const { at, picture: p } = l, d = far(at, view), times = view.w / at.w, up = times * tall() / shape(l); gl.bindTexture(gl.TEXTURE_2D, p.texture); gl.uniform2f(u.uShift, d.x / view.w, d.y / view.w / tall()); gl.uniform2f(u.uTimes, times, up); gl.uniform1f(u.uEdge, Math.max(times, up) > 1.001 ? 0.05 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.BLEND);
  }

  // --- Flying.
  /** The view on the way, `w` wide. The goal starts where it stands on the screen and drifts to the middle over the first part of the way. */
  const along = w => { const done = Math.min(1, Math.log2(flight.w0 / w) / Math.max(1e-6, Math.min(7, Math.log2(flight.w0 / flight.wide)))), aside = (1 - done * done * (3 - 2 * done)) * w; return { re: flight.re + fixed(flight.x * aside), im: flight.im + fixed(flight.y * aside), w }; };
  function fly(gone) {
    const newest = best()?.at.w ?? view.w * 2, room = Math.log2(view.w / newest) + 1.15, pull = Math.max(0, Math.min(1, room * 1.6)), ends = Math.min(1, Math.log2(view.w / flight.wide) * 0.6 + 0.04); flight.speed += (flight.rate * pull * ends - flight.speed) * Math.min(1, gone * 1.8);
    const w = Math.max(flight.wide, view.w * 2 ** -(flight.speed * gone)); view = along(w); dirty = true; onMove(view); if (w <= flight.wide * 1.0005) { const { name } = flight; flight = null; onArrive(name); }
  }
  function glide(gone) { slide.t = Math.min(1, slide.t + gone / slide.time); const e = slide.t ** 2 * (3 - 2 * slide.t), w = slide.from.w * (slide.to.w / slide.from.w) ** e, share = slide.to.w === slide.from.w ? 1 - e : (w - slide.to.w) / (slide.from.w - slide.to.w); view = slide.t >= 1 ? { ...slide.to } : { re: slide.to.re + fixed(slide.x * share), im: slide.to.im + fixed(slide.y * share), w }; dirty = true; onMove(view); if (slide.t >= 1) slide = null; }
  /** Straight there, not strip by strip through everything between. */
  function goTo(to, time = 1) { flight = null; const d = far(view, to); slide = { from: view, to, x: d.x, y: d.y, t: 0, time }; }

  const pace = createViewPace(() => resize());
  function loop(now) {
    if (!live) return; frame = requestAnimationFrame(loop); if (!pace.due(now)) return; const gone = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; if (!W) return;
    if (flight) fly(gone); else if (slide) glide(gone);
    if (fence) { waited++; if (gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED) { gl.deleteSync(fence); fence = null; strip = waited <= 1 ? Math.min(1, strip * 1.35) : waited > 2 ? Math.max(1 / 400, strip * 0.6) : strip; if (job && job.y >= job.picture.h) finished(); } }
    if (!fence) { if (stale()) giveUp(); if (!job && !slide) next(); if (job) work_(); } if (dirty) { dirty = false; draw(); }
  }
  function resize() { const { clientWidth: w, clientHeight: h } = canvas; if (!w || !h) return; sharp = pace.sharpness; const ratio = sharp * pixelsFor(phone, 2), x = Math.round(w * ratio), y = Math.round(h * ratio); if (x === W && y === H) return; W = canvas.width = x; H = canvas.height = y; giveUp(); fence = null; for (const p of spare.splice(0)) drop(p); strip = 1 / 12;
    // DEEP-KEEP-1: what is drawn stays, a little soft, until the new size has its own picture. It was black until then, at every step of a window that is pulled larger.
    layers = layers.map(l => ({ ...l, scale: Math.min(l.scale, 0.9), kept: true })); if (unseated) { const again = unseated; unseated = null; scene.whole(again); } else if (seated()) scene.whole({ point: julia }); if (layers.length) draw(); dirty = true; }

  /** Is the whole figure shown, just as it was seated? Then it is seated anew when the screen or its free part changes; a place someone went to stays. */
  const seated = () => Boolean(W && seat && !flight && (slide ? slide.to === seat : same(view, seat)));

  // --- Hands.
  const stop = new AbortController(), on = { signal: stop.signal }, fingers = new Map(); let pinch = 0;
  const spot = (x, y) => ({ x: (x / canvas.clientWidth - 0.5 - middle().x) * view.w, y: -(y / canvas.clientHeight - 0.5 - middle().y) * view.w * tall() }), middle = () => ({ x: 0, y: 0 });
  function zoom(by, x = canvas.clientWidth / 2, y = canvas.clientHeight / 2) { flight = slide = null; const w = Math.max(NARROW, Math.min(WIDEST, view.w / by)), at = spot(x, y), k = 1 - w / view.w; view = { ...moved(view, at.x * k, at.y * k), w }; dirty = true; onMove(view); }
  canvas.addEventListener("pointerdown", e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); slide = null; if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } }, on);
  canvas.addEventListener("pointermove", e => { const was = fingers.get(e.pointerId); if (!was) return; const now = { x: e.offsetX, y: e.offsetY }; fingers.set(e.pointerId, now); if (fingers.size === 2) { const [a, b] = [...fingers.values()], wide = Math.hypot(a.x - b.x, a.y - b.y); if (pinch && wide) zoom(wide / pinch, (a.x + b.x) / 2, (a.y + b.y) / 2); pinch = wide; return; } if (now.x === was.x && now.y === was.y) return; flight = null; view = { ...moved(view, -(now.x - was.x) / canvas.clientWidth * view.w, (now.y - was.y) / canvas.clientWidth * view.w), w: view.w }; dirty = true; onMove(view); }, on);
  for (const end of ["pointerup", "pointercancel"]) canvas.addEventListener(end, e => { fingers.delete(e.pointerId); pinch = 0; }, on);
  canvas.addEventListener("wheel", e => { e.preventDefault(); zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0024), e.offsetX, e.offsetY); }, { ...on, passive: false });
  canvas.addEventListener("dblclick", e => { const at = spot(e.offsetX, e.offsetY); goTo({ ...moved(view, at.x, at.y), w: Math.max(NARROW, view.w / 6) }, 1.1); }, on);
  const watcher = new ResizeObserver(resize); watcher.observe(canvas); resize();

  /** The set, or a Julia set, as large as it fits between the panels and between the bar and the buttons. */
  const home = point => {
    const to = point ? { re: 0n, im: 0n, w: 4.4 } : { re: fixed("-0.7"), im: 0n, w: 3.7 }, wide = Math.max(1, canvas.clientWidth), across = 1 - (free.left + free.right) / wide, up = 1 - ((free.top ?? 0) + (free.bottom ?? 0)) / Math.max(1, canvas.clientHeight);
    to.w *= Math.max(1, 0.72 / (tall() * Math.max(0.2, up)), 1 / Math.max(0.1, across)) * 0.9; to.re += fixed((free.right - free.left) / 2 / wide * to.w); return to;
  };
  const scene = Object.freeze({
    /** Everything at once: the set itself, or the Julia set of a point. Without a size yet it is seated again when the screen gets one. */
    whole({ point = null, instant = true } = {}) { unseated = W ? null : { point }; if (point?.x !== julia?.x || point?.y !== julia?.y || Boolean(point) !== Boolean(julia)) { julia = point; path = null; empty(); } const to = seat = home(point); if (instant) { flight = slide = null; view = to; } else goTo(to, Math.min(6, 0.6 + Math.abs(Math.log2(to.w / view.w)) * 0.07)); dirty = true; onMove(view); },
    fly({ re, im, wide, name }, rate = 0.62) { slide = null; const to = { re: fixed(re), im: fixed(im) }, d = far(view, to); flight = { ...to, x: d.x / view.w, y: d.y / view.w, w0: view.w, wide, rate, speed: 0, name }; for (const l of layers.filter(l => l.at.w < view.w * 0.99)) { layers.splice(layers.indexOf(l), 1); spare.push(l.picture); } giveUp(); },
    halt() { flight = null; }, at(place) { flight = slide = null; view = { re: fixed(place.re), im: fixed(place.im), w: place.wide }; dirty = true; onMove(view); }, zoom, move(x, y) { flight = slide = null; view = { ...moved(view, x * view.w, y * view.w), w: view.w }; dirty = true; onMove(view); },
    /** The free part of the screen. While everything is seen at once it is seated in the new one; a place that was flown to stays. */
    setPanels(next, { instant = true } = {}) { const again = seated(), same = ["left", "right", "top", "bottom"].every(side => next[side] === free[side]); free = next; if (again && !same) scene.whole({ point: julia, instant }); }, get flying() { return Boolean(flight); }, get view() { return view; }, get zoomed() { return 3.7 / view.w; }, get ready() { return !job?.pass ? 0 : job.pass; }, get settled() { return !job && !flight && !slide && layers.some(l => l.scale === 1 && same(l.at, view)); },
    /** How much the sharpest picture around all that is seen is enlarged; 1 is sharp. */
    get stretch() { return Math.min(Infinity, ...layers.filter(l => l.scale === 1 && l.at.w >= view.w * 0.999).map(l => l.at.w / view.w)); },
    /** The screen as it is, for a picture. */
    still() { draw(); return canvas; },
    start() { if (live) return; live = true; resize(); dirty = true; last = performance.now(); frame = requestAnimationFrame(loop); }, stop() { live = false; cancelAnimationFrame(frame); },
    dispose() { live = false; cancelAnimationFrame(frame); stop.abort(); watcher.disconnect(); empty(); for (const p of spare.splice(0)) drop(p); gl.deleteTexture(reader); gl.deleteBuffer(sheet); for (const { p } of [work, show]) gl.deleteProgram(p); },
  });
  return scene;
}
