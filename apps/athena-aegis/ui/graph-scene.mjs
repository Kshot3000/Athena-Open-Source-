/**
 * GRAPH-1: draws graphs. Curves go on a flat canvas; surfaces are lit
 * solids in three.js (MIT). It is handed graphs from graph-source.mjs and
 * reports where the owner has moved the view. It works nothing out.
 */
import { leaps, mend, number, ticks } from "./graph-source.mjs";
import { pixelsFor } from "./light.mjs";
import { createViewPace } from "./pace.mjs";

/** Told apart by eye, by common colour blindness, and by their dashes. */
export const INKS = Object.freeze(["#18a8b8", "#c9902c", "#d45f8a", "#4a78e0"]);
const DASHES = [[], [14, 7], [3, 6], [16, 6, 3, 6]];

/** Curves. `free` is the part of the canvas the panels leave open. */
export function createPlane(canvas, { onView, phone }) {
  const pen = canvas.getContext("2d");
  let graphs = [], values = {}, view = { x0: -8, x1: 8, y0: -5, y1: 5 }, free = { left: 0, right: 0, top: 0, bottom: 0 }, marks = [], bright = null, cursor = null, drawn = 1, live = false, dirty = true, frame = 0, last = 0, width = 0, height = 0, ratio = 1;
  let motion = () => true, voice = () => 0, readings = () => {};
  const sx = () => (width - free.left - free.right) / (view.x1 - view.x0), sy = () => (height - free.top - free.bottom) / (view.y1 - view.y0);
  const px = x => free.left + (x - view.x0) * sx(), py = y => free.top + (view.y1 - y) * sy(), ux = p => view.x0 + (p - free.left) / sx(), uy = p => view.y1 - (p - free.top) / sy();

  /** Same scale both ways, so a circle looks like one. */
  function square() { const wide = width - free.left - free.right, tall = height - free.top - free.bottom; if (wide <= 0 || tall <= 0) return; const unit = Math.max((view.x1 - view.x0) / wide, (view.y1 - view.y0) / tall), cx = (view.x0 + view.x1) / 2, cy = (view.y0 + view.y1) / 2; view = { x0: cx - unit * wide / 2, x1: cx + unit * wide / 2, y0: cy - unit * tall / 2, y1: cy + unit * tall / 2 }; }
  const even = () => graphs.some(g => g.kind !== "curve");

  function grid() {
    const across = ticks(ux(0), ux(width), Math.max(4, width / (phone ? 70 : 110))), up = ticks(uy(height), uy(0), Math.max(4, height / (phone ? 50 : 80)));
    pen.lineWidth = 1; pen.setLineDash([]); pen.strokeStyle = "rgba(140,196,226,.11)"; pen.beginPath();
    for (const x of across) { const p = Math.round(px(x)) + 0.5; pen.moveTo(p, 0); pen.lineTo(p, height); } for (const y of up) { const p = Math.round(py(y)) + 0.5; pen.moveTo(0, p); pen.lineTo(width, p); } pen.stroke();
    pen.strokeStyle = "rgba(226,191,124,.6)"; pen.beginPath(); const ox = Math.round(px(0)) + 0.5, oy = Math.round(py(0)) + 0.5; pen.moveTo(ox, 0); pen.lineTo(ox, height); pen.moveTo(0, oy); pen.lineTo(width, oy); pen.stroke();
  }
  function scale() {
    const across = ticks(ux(0), ux(width), Math.max(4, width / (phone ? 70 : 110))), up = ticks(uy(height), uy(0), Math.max(4, height / (phone ? 50 : 80))), ox = Math.round(px(0)), oy = Math.round(py(0));
    pen.fillStyle = "#a9c3d4"; pen.font = `${phone ? 11 : 12}px system-ui,sans-serif`;
    // Numbers follow the axes, and wait at the edge when an axis is out of view.
    const row = Math.max(free.top + 6, Math.min(height - free.bottom - 20, oy + 6)), column = Math.max(free.left + 34, Math.min(width - free.right - 8, ox - 7));
    pen.textAlign = "center"; pen.textBaseline = "top"; for (const x of across) if (x && px(x) > free.left + 12 && px(x) < width - free.right - 12) ink(number(Number(x.toPrecision(10))), px(x), row);
    pen.textAlign = "right"; pen.textBaseline = "middle"; for (const y of up) if (y && py(y) > free.top + 10 && py(y) < height - free.bottom - 10) ink(number(Number(y.toPrecision(10))), column, py(y));
  }
  /** Text over a curve keeps a dark edge so it can be read. */
  function ink(text, x, y) { pen.lineWidth = 4; pen.lineJoin = "round"; pen.strokeStyle = "#071a2ccc"; pen.strokeText(text, x, y); pen.fillText(text, x, y); }
  function trace(graph) {
    const path = new Path2D(), far = height * 3;
    if (graph.kind === "curve") {
      const f = x => graph.f(x, values), end = width * drawn, step = 0.75; let before = NaN, from = 0;
      for (let p = 0; p <= end; p += step) {
        const x = ux(p), y = f(x);
        if (Number.isFinite(y)) { const q = Math.max(-far, Math.min(height + far, py(y))), old = Number.isFinite(before) ? py(before) : NaN; if (Number.isFinite(before) && !(Math.abs(old - py(y)) > 6 && leaps(f, from, x, before, y))) path.lineTo(p, q); else path.moveTo(p, q); }
        before = y; from = x;
      }
    } else if (graph.kind === "polar") {
      // Twelve turns, so spirals and slow roses are whole.
      const whole = Math.PI * 24 * drawn; let open = false;
      for (let a = 0; a <= whole; a += 0.008) { const r = graph.f(a, values), x = px(r * Math.cos(a)), y = py(r * Math.sin(a)); if (!Number.isFinite(r) || Math.abs(x) > 1e5 || Math.abs(y) > 1e5) { open = false; continue; } if (open) path.lineTo(x, y); else path.moveTo(x, y); open = true; }
    } else {
      const cell = phone ? 4 : 5, columns = Math.ceil(width / cell), rows = Math.ceil(height / cell), at = new Float64Array((columns + 1) * (rows + 1));
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) at[j * (columns + 1) + i] = graph.f(ux(i * cell), uy(j * cell), values);
      for (let j = 0; j < rows; j++) for (let i = 0; i < columns * drawn; i++) {
        const k = j * (columns + 1) + i, c = [at[k], at[k + 1], at[k + columns + 2], at[k + columns + 1]], cuts = [];
        if (!c.every(Number.isFinite)) continue;
        for (let s = 0; s < 4; s++) { const a = c[s], b = c[(s + 1) % 4]; if (a < 0 === b < 0) continue; const t = a / (a - b); cuts.push([[i + t, j], [i + 1, j + t], [i + 1 - t, j + 1], [i, j + 1 - t]][s]); }
        // A pole flips sign too, but the value grows there instead of shrinking.
        if (cuts.length < 2) continue; const middle = Math.abs(graph.f(ux((cuts[0][0] + cuts[1][0]) / 2 * cell), uy((cuts[0][1] + cuts[1][1]) / 2 * cell), values)); if (!(middle <= Math.max(...c.map(Math.abs)))) continue;
        for (let n = 0; n + 1 < cuts.length; n += 2) { path.moveTo(cuts[n][0] * cell, cuts[n][1] * cell); path.lineTo(cuts[n + 1][0] * cell, cuts[n + 1][1] * cell); }
      }
    }
    return path;
  }
  function draw(level) {
    pen.setTransform(ratio, 0, 0, ratio, 0, 0); pen.clearRect(0, 0, width, height); grid(); pen.lineJoin = pen.lineCap = "round";
    graphs.forEach((graph, i) => {
      const path = trace(graph); pen.strokeStyle = INKS[i % INKS.length];
      pen.setLineDash([]); pen.globalAlpha = 0.1 + level * 0.12; pen.lineWidth = 12; pen.stroke(path); pen.globalAlpha = 0.16; pen.lineWidth = 6; pen.stroke(path);
      pen.globalAlpha = 1; pen.lineWidth = 2.4; pen.setLineDash(graph.kind === "level" ? [] : DASHES[i % DASHES.length]); pen.stroke(path);
    });
    pen.setLineDash([]); pen.globalAlpha = 1; scale();
    if (drawn >= 1) for (const mark of marks) { const on = bright === mark.kind; if (bright && !on) continue; dot(px(mark.x), py(mark.y), on ? 8 : 5, "#ffe2a8"); }
    if (cursor && drawn >= 1) {
      const x = ux(cursor.x); pen.strokeStyle = "rgba(220,232,240,.4)"; pen.lineWidth = 1;
      if (graphs.some(g => g.kind === "curve")) { pen.beginPath(); pen.moveTo(cursor.x, 0); pen.lineTo(cursor.x, height); pen.stroke(); graphs.forEach((g, i) => { if (g.kind !== "curve") return; const y = g.f(x, values); if (Number.isFinite(y)) dot(cursor.x, py(y), 5, INKS[i]); }); }
      readings({ at: cursor, x, y: uy(cursor.y), width });
    }
  }
  function dot(x, y, r, ink) { if (y < -20 || y > height + 20) return; pen.fillStyle = "#071a2c"; pen.beginPath(); pen.arc(x, y, r + 2, 0, 7); pen.fill(); pen.fillStyle = ink; pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill(); }

  const pace = createViewPace();
  function loop(now) {
    if (!live) return; frame = requestAnimationFrame(loop); if (!pace.due(now)) return; const gone = Math.min(0.5, (now - last) / 1000 || 0.016); last = now;
    if (drawn < 1) { drawn = motion() ? Math.min(1, drawn + gone / 1.1) : 1; dirty = true; } const level = voice(); if (level > 0.02) dirty = true;
    if (!dirty) return; dirty = level > 0.02; draw(level);
  }
  function resize() { width = canvas.clientWidth; height = canvas.clientHeight; if (!width || !height) return; ratio = Math.min(devicePixelRatio || 1, 2); canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio); if (even()) square(); dirty = true; }
  const moved = () => { dirty = true; onView({ ...view }); };
  function zoom(by, x = free.left + (width - free.left - free.right) / 2, y = free.top + (height - free.top - free.bottom) / 2) {
    const wide = (view.x1 - view.x0) / by, tall = (view.y1 - view.y0) / by; if (Math.min(wide, tall) < 1e-6 || Math.max(wide, tall) > 1e7) return;
    const cx = ux(x), cy = uy(y); view = { x0: cx + (view.x0 - cx) / by, x1: cx + (view.x1 - cx) / by, y0: cy + (view.y0 - cy) / by, y1: cy + (view.y1 - cy) / by }; moved();
  }
  function pan(dx, dy) { const x = dx / sx(), y = dy / sy(); view = { x0: view.x0 - x, x1: view.x1 - x, y0: view.y0 + y, y1: view.y1 + y }; moved(); }
  const stop = hands(canvas, { pan, zoom, hover: at => { cursor = at; if (!at) readings(null); dirty = true; } });
  const watcher = new ResizeObserver(resize); watcher.observe(canvas); resize();
  return Object.freeze({
    show(next, sliders, window, { arriving = true } = {}) { graphs = next; values = sliders; view = { ...window }; marks = []; bright = null; cursor = null; readings(null); if (even()) square(); drawn = arriving ? 0 : 1; dirty = true; return { ...view }; },
    setValues(next) { values = next; dirty = true; }, setMarks(next) { marks = next; dirty = true; }, light(kind) { bright = kind; dirty = true; },
    setPanels(next) { free = next; if (even()) square(); dirty = true; }, zoom, pan, screenOf: (x, y) => ({ x: px(x), y: py(y) }), get view() { return { ...view }; },
    start(options) { ({ motion, voice, readings } = options); if (live) return; live = true; dirty = true; resize(); last = performance.now(); frame = requestAnimationFrame(loop); },
    stop() { live = false; cancelAnimationFrame(frame); }, dispose() { live = false; cancelAnimationFrame(frame); stop(); watcher.disconnect(); },
  });
}

/** Drag, pinch, wheel and hover, shared by both drawings. */
function hands(canvas, { pan, zoom, hover }) {
  const stop = new AbortController(), on = { signal: stop.signal }, fingers = new Map(); let pinch = 0, travelled = 0;
  const place = e => { const box = canvas.getBoundingClientRect(); return { x: e.clientX - box.left, y: e.clientY - box.top }; };
  canvas.addEventListener("pointerdown", e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, place(e)); if (fingers.size === 1) travelled = 0; if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); travelled = 99; } }, on);
  canvas.addEventListener("pointermove", e => {
    const now = place(e), was = fingers.get(e.pointerId); if (!was) { if (e.pointerType === "mouse") hover(now); return; } fingers.set(e.pointerId, now);
    if (fingers.size === 2) { const [a, b] = [...fingers.values()], wide = Math.hypot(a.x - b.x, a.y - b.y); if (pinch && wide) zoom(wide / pinch, (a.x + b.x) / 2, (a.y + b.y) / 2); pinch = wide; return; }
    travelled += Math.abs(now.x - was.x) + Math.abs(now.y - was.y); if (travelled < 6) return; hover(null); pan(now.x - was.x, now.y - was.y);
  }, on);
  const lift = e => { const one = fingers.size === 1, at = place(e); if (fingers.delete(e.pointerId) && one && travelled < 6 && e.type === "pointerup") hover(at); };
  canvas.addEventListener("pointerup", lift, on); canvas.addEventListener("pointercancel", lift, on);
  canvas.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && !fingers.size) hover(null); }, on);
  canvas.addEventListener("wheel", e => { e.preventDefault(); const at = place(e); zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.003), at.x, at.y); }, { signal: stop.signal, passive: false });
  return () => stop.abort();
}

const HALF = 5; // the drawing is always this far from its centre to its edge
/** A surface over a square, coloured by height from deep water to marble. */
export async function createSurface(canvas, { labels, phone }) {
  const T = await import("./vendor/three/three-pulse.min.js");
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" }); renderer.setClearColor(0, 0); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, 0.1, 200), world = new T.Group(); scene.add(world);
  const studio = new T.PMREMGenerator(renderer); scene.environment = studio.fromScene(new T.RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.4; studio.dispose();
  const key = new T.DirectionalLight("#fff2dc", 2), rim = new T.DirectionalLight("#62e5ff", 1.6); key.position.set(5, 9, 4); rim.position.set(-7, 3, -6); scene.add(new T.AmbientLight("#8fb8d8", 0.5), key, rim);
  const n = phone ? 90 : 140, count = (n + 1) ** 2, spots = new Float32Array(count * 3), normals = new Float32Array(count * 3), raw = new Float32Array(count), slid = new Float32Array(count * 2), sheet = new T.BufferGeometry();
  sheet.setAttribute("position", new T.BufferAttribute(spots, 3)); sheet.setAttribute("normal", new T.BufferAttribute(normals, 3));
  // One index, refilled in place: a moving wave rebuilds it every frame.
  const faces = new Uint32Array(n * n * 6); let used = 0; sheet.setIndex(new T.BufferAttribute(faces, 1));
  const lift = { value: 1 }, step = { value: 1 }, first = { value: 0 }, material = new T.MeshPhysicalMaterial({ roughness: 0.34, metalness: 0.05, clearcoat: 0.35, clearcoatRoughness: 0.25, side: 2 });
  // Height sets the colour and the gold level lines, like a map's contours.
  // The lines sit on round heights.
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uLift: lift, uStep: step, uFirst: first });
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform float uLift; varying float vHigh;").replace("#include <begin_vertex>", "vHigh=position.y; vec3 transformed=vec3(position.x,position.y*uLift,position.z);");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uStep, uFirst; varying float vHigh;").replace("#include <color_fragment>", `#include <color_fragment>
      float h=clamp(vHigh/4.4+0.5,0.0,1.0);
      vec3 deep=vec3(0.004,0.05,0.10), water=vec3(0.012,0.2,0.36), light=vec3(0.09,0.62,0.78), marble=vec3(0.86,0.93,0.96);
      diffuseColor.rgb=h<0.35?mix(deep,water,h/0.35):h<0.7?mix(water,light,(h-0.35)/0.35):mix(light,marble,(h-0.7)/0.3);
      float c=(vHigh-uFirst)/uStep, w=fwidth(c); float line=1.0-smoothstep(0.6,1.6,abs(fract(c+0.5)-0.5)/max(w,1e-5));
      if(abs(vHigh)>2.29) discard;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.78,0.5,0.17),line*0.75*(1.0-smoothstep(0.25,0.6,w)));`);
  };
  const mesh = new T.Mesh(sheet, material); mesh.frustumCulled = false; world.add(mesh);
  const frameLines = new T.BufferGeometry(), floor = -2.7, rules = []; for (let i = -HALF; i <= HALF; i++) rules.push(i, floor, -HALF, i, floor, HALF, -HALF, floor, i, HALF, floor, i);
  frameLines.setAttribute("position", new T.BufferAttribute(new Float32Array(rules), 3)); world.add(new T.LineSegments(frameLines, new T.LineBasicMaterial({ color: "#5fa9c8", transparent: true, opacity: 0.2 })));
  const rimLine = new T.BufferGeometry(); rimLine.setAttribute("position", new T.BufferAttribute(new Float32Array([-HALF, floor, HALF, HALF, floor, HALF, HALF, floor, HALF, HALF, floor, -HALF, HALF, floor, -HALF, HALF, 2.4, -HALF]), 3)); world.add(new T.LineSegments(rimLine, new T.LineBasicMaterial({ color: "#e2bf7c", transparent: true, opacity: 0.75 })));
  const pin = new T.Mesh(new T.SphereGeometry(0.13, 20, 14), new T.MeshPhysicalMaterial({ color: "#ffe2a8", roughness: 0.3, emissive: "#c5a66b", emissiveIntensity: 0.5 })); pin.visible = false; world.add(pin);

  let graph = null, values = {}, view = { x0: -5, x1: 5, y0: -5, y1: 5 }, low = 0, high = 1, tall = 1, held = false, yaw = -0.62, pitch = 0.5, size = 1, idle = 0, grown = 1, live = false, dirty = true, stale = false, frame = 0, last = 0, free = { left: 0, right: 0, top: 0, bottom: 0 }, picked = null, near = 20;
  let motion = () => true, voice = () => 0, readings = () => {}; const v = new T.Vector3();
  const X = i => view.x0 + (view.x1 - view.x0) * i / n, Y = j => view.y0 + (view.y1 - view.y0) * j / n, drawnX = x => ((x - view.x0) / (view.x1 - view.x0) - 0.5) * 2 * HALF, drawnZ = y => -((y - view.y0) / (view.y1 - view.y0) - 0.5) * 2 * HALF, drawnY = z => tall ? ((z - low) / tall - 0.5) * 4.4 : 0;
  /** keep: hold the height scale, so a moving wave does not breathe. */
  function build(keep = false) {
    // One point missing in the middle, as in sin(r)/r, is filled from beside it.
    const reach = (view.x1 - view.x0) / n, value = (x, y) => { const z = graph.f(x, y, values); return Number.isFinite(z) ? z : mend(s => graph.f(s, y, values), reach)(x); };
    const seen = []; for (let j = 0, k = 0; j <= n; j++) for (let i = 0; i <= n; i++, k++) { slid[k * 2] = X(i); slid[k * 2 + 1] = Y(j); raw[k] = value(X(i), Y(j)); if (Number.isFinite(raw[k])) seen.push(raw[k]); }
    if (!keep || !held) {
      seen.sort((a, b) => a - b); low = seen[0] ?? 0; high = seen.at(-1) ?? 0;
      // A pole runs off to infinity; cut the drawing where the sheet stops being most of it.
      const a = seen[Math.round(seen.length * 0.02)] ?? 0, b = seen[Math.round((seen.length - 1) * 0.98)] ?? 0; if (high - low > (b - a) * 4 && b > a) { low = Math.max(low, a - (b - a) * 0.25); high = Math.min(high, b + (b - a) * 0.25); }
      tall = high - low; if (tall < 1e-9 * (1 + Math.abs(high))) { low = high - 1; high = low + 2; tall = 2; }
      held = true; const marks = ticks(low, high, 9), gap = (marks[1] ?? 1) - (marks[0] ?? 0); step.value = gap / tall * 4.4; first.value = drawnY(marks[0] ?? low);
    }
    // Where the sheet ends, slide the missing corner back to the true edge.
    const whole = Float32Array.from(raw); for (let j = 0, k = 0; j <= n; j++) for (let i = 0; i <= n; i++, k++) {
      if (Number.isFinite(whole[k])) continue;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { if (i + a < 0 || i + a > n || j + b < 0 || j + b > n || !Number.isFinite(whole[k + a + b * (n + 1)])) continue; let out = 0, inside = 1, z = whole[k + a + b * (n + 1)]; for (let s = 0; s < 14; s++) { const mid = (out + inside) / 2, q = graph.f(X(i + a * mid), Y(j + b * mid), values); if (Number.isFinite(q)) { inside = mid; z = q; } else out = mid; } raw[k] = z; slid[k * 2] = X(i + a * inside); slid[k * 2 + 1] = Y(j + b * inside); break; }
    }
    const cell = 2 * HALF / n;
    for (let j = 0, k = 0; j <= n; j++) for (let i = 0; i <= n; i++, k++) { const z = raw[k]; spots[k * 3] = drawnX(slid[k * 2]); spots[k * 3 + 1] = Number.isFinite(z) ? drawnY(Math.max(low - tall, Math.min(high + tall, z))) : 0; spots[k * 3 + 2] = drawnZ(slid[k * 2 + 1]); }
    for (let j = 0, k = 0; j <= n; j++) for (let i = 0; i <= n; i++, k++) {
      const h = o => Number.isFinite(raw[o]) ? spots[o * 3 + 1] : spots[k * 3 + 1], l = i ? k - 1 : k, r = i < n ? k + 1 : k, d = j ? k - n - 1 : k, u = j < n ? k + n + 1 : k, nx = -(h(r) - h(l)) / ((r - l) * cell || 1), nz = (h(u) - h(d)) / ((u - d) / (n + 1) * cell || 1), len = Math.hypot(nx, 1, nz);
      normals[k * 3] = nx / len; normals[k * 3 + 1] = 1 / len; normals[k * 3 + 2] = nz / len;
    }
    // A face from above the cut to below it would be a wall across a pole.
    used = 0; const fits = k => Number.isFinite(raw[k]), face = (a, b, c) => { const up = Math.max(raw[a], raw[b], raw[c]), down = Math.min(raw[a], raw[b], raw[c]); if (down <= high && up >= low && !(up > high && down < low)) { faces[used++] = a; faces[used++] = b; faces[used++] = c; } };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; if (fits(b) && fits(c)) { if (fits(a)) face(a, b, c); if (fits(d)) face(b, d, c); } else if (fits(a) && fits(d)) { if (fits(b)) face(a, b, d); if (fits(c)) face(a, d, c); } }
    sheet.index.needsUpdate = true; sheet.setDrawRange(0, used); sheet.attributes.position.needsUpdate = sheet.attributes.normal.needsUpdate = true; stale = false; placePin();
  }
  const tags = Array.from({ length: 24 }, () => { const node = document.createElement("span"); node.className = "graph-tag"; node.hidden = true; labels.append(node); return node; });
  const screen = (x, y, z) => { v.set(x, y, z).applyMatrix4(world.matrixWorld).project(camera); return { x: (v.x + 1) / 2 * canvas.clientWidth, y: (1 - v.y) / 2 * canvas.clientHeight }; };
  function placeTags() {
    let used = 0; const put = (text, at, axis = false) => { const node = tags[used++]; if (!node) return; node.hidden = false; node.textContent = text; node.classList.toggle("graph-axis", axis); node.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px) translate(-50%,-50%)`; };
    for (const x of ticks(view.x0, view.x1, 5)) put(number(Number(x.toPrecision(10))), screen(drawnX(x), floor, HALF + 0.55)); put("x", screen(0, floor, HALF + 1.35), true);
    for (const y of ticks(view.y0, view.y1, 5)) put(number(Number(y.toPrecision(10))), screen(HALF + 0.55, floor, drawnZ(y))); put("y", screen(HALF + 1.35, floor, 0), true);
    for (const z of ticks(low, high, 4)) put(number(Number(z.toPrecision(10))), screen(HALF + 0.45, drawnY(z), -HALF - 0.2)); put("z", screen(HALF + 0.1, 2.95, -HALF), true);
    while (used < tags.length) tags[used++].hidden = true;
  }
  function placePin() { if (!picked) { pin.visible = false; return; } const z = graph.f(picked.x, picked.y, values); pin.visible = Number.isFinite(z) && z >= low - tall * 0.03 && z <= high + tall * 0.03; if (pin.visible) pin.position.set(drawnX(picked.x), drawnY(z), drawnZ(picked.y)); }
  function draw() {
    const half = Math.tan(camera.fov * Math.PI / 360), w = canvas.clientWidth, h = canvas.clientHeight, wide = Math.max(0.3, (w - free.left - free.right) / w), high = Math.max(0.3, (h - free.top - free.bottom) / h);
    near = Math.max(4.9 / half / high, 7.3 / half / camera.aspect / wide) + 3; const far = near / size; lift.value = 1 - (1 - grown) ** 3;
    camera.position.set(0, Math.sin(pitch) * far, Math.cos(pitch) * far); camera.lookAt(0, -0.35, 0); camera.setViewOffset(w, h, (free.right - free.left) / 2, (free.bottom - free.top) / 2, w, h); camera.updateMatrixWorld(); world.rotation.y = yaw; world.updateMatrixWorld();
    rim.intensity = 1.6 + voice() * 5; renderer.render(scene, camera); placeTags();
    if (picked && pin.visible) { const p = screen(pin.position.x, pin.position.y * lift.value, pin.position.z); readings({ at: p, x: picked.x, y: picked.y, z: graph.f(picked.x, picked.y, values), width: w }); } else readings(null);
  }
  const pace = createViewPace(() => resize());
  function loop(now) {
    if (!live) return; frame = requestAnimationFrame(loop); if (!pace.due(now)) return; if (!graph) return; const gone = Math.min(0.5, (now - last) / 1000 || 0.016); last = now; const moving = motion();
    if (grown < 1) { grown = moving ? Math.min(1, grown + gone / 1.2) : 1; dirty = true; }
    if (moving && !picked && !phone) { idle += gone; const drift = Math.min(1, Math.max(0, idle - 1)) * 0.12; if (drift) { yaw += drift * Math.min(0.05, gone); dirty = true; } }
    if (stale) { build(true); dirty = true; } if (!dirty) return; dirty = false; draw();
  }
  function resize() { const { clientWidth: w, clientHeight: h } = canvas; if (!w || !h) return; renderer.setPixelRatio(pace.sharpness * pixelsFor(phone, 2)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); dirty = true; }
  /** The nearest point of the sheet under a tap. */
  function touch(at) {
    picked = null; if (at && graph) { let best = null; const met = new Set(faces.subarray(0, used)); for (const k of met) { if (Math.abs(spots[k * 3 + 1]) > 2.29) continue; const p = screen(spots[k * 3], spots[k * 3 + 1], spots[k * 3 + 2]), depth = v.z, d = Math.hypot(p.x - at.x, p.y - at.y); if (d < 9 && (!best || depth < best.depth - 0.002 || Math.abs(depth - best.depth) <= 0.002 && d < best.d)) best = { k, depth, d }; } if (best) picked = { x: slid[best.k * 2], y: slid[best.k * 2 + 1] }; }
    placePin(); idle = 0; dirty = true;
  }
  const swing = (dx, dy) => { yaw += dx; pitch = Math.max(-0.15, Math.min(1.45, pitch + dy)); idle = 0; dirty = true; }, scale = by => { size = Math.max(0.5, Math.min(4, size * by)); idle = 0; dirty = true; };
  let hovering = 0; const stop = hands(canvas, { pan: (dx, dy) => swing(dx * 0.008, dy * 0.008), zoom: scale, hover: at => { cancelAnimationFrame(hovering); hovering = requestAnimationFrame(() => touch(at)); } });
  const watcher = new ResizeObserver(resize); watcher.observe(canvas); resize();
  return Object.freeze({
    show(next, sliders, window, { arriving = true, turn = true } = {}) { graph = next; values = sliders; view = { ...window }; held = false; picked = null; if (turn) { yaw = -0.62; pitch = 0.5; size = 1; } grown = arriving ? 0 : 1; idle = 0; build(); dirty = true; },
    setValues(next, settle = false) { values = next; if (settle) held = false; stale = true; }, swing, scale, pick(x, y) { picked = x === null ? null : { x, y }; placePin(); idle = 0; dirty = true; }, setPanels(next) { free = next; dirty = true; },
    start(options) { ({ motion, voice, readings } = options); if (live) return; live = true; dirty = true; resize(); last = performance.now(); frame = requestAnimationFrame(loop); }, stop() { live = false; cancelAnimationFrame(frame); },
    dispose() { live = false; cancelAnimationFrame(frame); stop(); watcher.disconnect(); for (const node of tags) node.remove(); renderer.dispose(); },
  });
}
