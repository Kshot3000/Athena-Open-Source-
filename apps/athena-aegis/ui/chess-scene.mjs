/**
 * CHESS-1: the board and pieces in three.js (MIT). It is told where the
 * pieces are and which squares to light, and reports taps on squares. It
 * knows no rules.
 */
import { TALL, makePieces } from "./chess-pieces.mjs";
import { pixelsFor, plainSurfaces } from "./light.mjs";
import { createViewPace } from "./pace.mjs";

const spot = square => ({ x: square.charCodeAt(0) - 97 - 3.5, z: 3.5 - (Number(square[1]) - 1) }), name = (x, z) => { const file = Math.round(x + 3.5), rank = Math.round(3.5 - z); return file >= 0 && file < 8 && rank >= 0 && rank < 8 && Math.abs(x) < 4 && Math.abs(z) < 4 ? "abcdefgh"[file] + (rank + 1) : null; };
/** Board top, painted once: veined marble, obsidian, and letters each player can read. */
function paintBoard(size) {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = size; const pen = canvas.getContext("2d"), unit = size / 9.2, edge = unit * 0.6; let seed = 7; const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  pen.fillStyle = "#0a1320"; pen.fillRect(0, 0, size, size);
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const x = edge + f * unit, y = edge + r * unit, light = (r + f) % 2 === 0; pen.save(); pen.beginPath(); pen.rect(x, y, unit, unit); pen.clip(); const base = pen.createLinearGradient(x, y, x + unit * chance(), y + unit); base.addColorStop(0, light ? "#b4c1ca" : "#0a1724"); base.addColorStop(1, light ? "#94a7b4" : "#06101b"); pen.fillStyle = base; pen.fillRect(x, y, unit, unit);
    for (let v = 0; v < 5; v++) { pen.strokeStyle = light ? `rgba(92,118,136,${0.1 + chance() * 0.2})` : `rgba(98,200,235,${0.04 + chance() * 0.1})`; pen.lineWidth = unit * (0.006 + chance() * 0.018); let px = x + chance() * unit, py = y - unit * 0.1; pen.beginPath(); pen.moveTo(px, py); while (py < y + unit * 1.1) { px += (chance() - 0.42) * unit * 0.24; py += unit * (0.06 + chance() * 0.12); pen.lineTo(px, py); } pen.stroke(); } pen.restore();
  }
  pen.strokeStyle = "#c5a66b"; pen.lineWidth = unit * 0.035; pen.strokeRect(edge, edge, unit * 8, unit * 8); pen.lineWidth = unit * 0.015; pen.strokeRect(unit * 0.09, unit * 0.09, size - unit * 0.18, size - unit * 0.18);
  pen.fillStyle = "#e2bf7c"; pen.font = `600 ${unit * 0.27}px Cinzel,Georgia,serif`; pen.textAlign = "center"; pen.textBaseline = "middle"; const write = (text, x, y, turn) => { pen.save(); pen.translate(x, y); pen.rotate(turn); pen.fillText(text, 0, 0); pen.restore(); };
  for (let i = 0; i < 8; i++) { const along = edge + (i + 0.5) * unit, file = "abcdefgh"[i], rank = String(8 - i); write(file, along, size - edge * 0.45, 0); write(file, along, edge * 0.45, Math.PI); write(rank, edge * 0.45, along, 0); write(rank, size - edge * 0.45, along, Math.PI); } return canvas;
}

export async function createChessScene(canvas, { phone, onSquare }) {
  const T = await import("./vendor/three/three-pulse.min.js");
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" }); renderer.setClearColor(0, 0); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02; renderer.shadowMap.enabled = true;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 0.1, 100), studio = new T.PMREMGenerator(renderer); scene.environment = studio.fromScene(new T.RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.5; studio.dispose();
  const key = new T.DirectionalLight("#fff0d6", 2.3), rim = new T.DirectionalLight("#62e5ff", 1.6); key.position.set(5, 10, 3.5); key.castShadow = true; key.shadow.mapSize.setScalar(phone ? 512 : 2048); Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 24 }); key.shadow.radius = 4; key.shadow.normalBias = 0.03; rim.position.set(-6, 4, -7); scene.add(new T.AmbientLight("#8fb8d8", 0.35), key, rim);
  const top = new T.CanvasTexture(paintBoard(phone ? 1024 : 2048)); top.colorSpace = T.SRGBColorSpace; top.anisotropy = 8; const board = new T.Mesh(new T.PlaneGeometry(9.2, 9.2), new T.MeshPhysicalMaterial({ map: top, roughness: 0.42, metalness: 0.05, clearcoat: 0.25, clearcoatRoughness: 0.3 })); board.rotation.x = -Math.PI / 2; board.receiveShadow = true; scene.add(board);
  const slab = new T.Mesh(new T.ExtrudeGeometry(new T.Shape([[-4.6, -4.6], [4.6, -4.6], [4.6, 4.6], [-4.6, 4.6]].map(([x, y]) => new T.Vector2(x, y))), { depth: 0.36, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 4 }), new T.MeshPhysicalMaterial({ color: "#07111c", roughness: 0.3, metalness: 0.2, clearcoat: 0.6 })); slab.rotation.x = Math.PI / 2; slab.position.y = -0.075; scene.add(slab);
  const trim = new T.Mesh(new T.ExtrudeGeometry(new T.Shape([[-4.69, -4.69], [4.69, -4.69], [4.69, 4.69], [-4.69, 4.69]].map(([x, y]) => new T.Vector2(x, y))), { depth: 0.035, bevelEnabled: false }), new T.MeshPhysicalMaterial({ color: "#c5a66b", roughness: 0.25, metalness: 1 })); trim.rotation.x = Math.PI / 2; trim.position.y = -0.24; scene.add(trim);

  // Stone with veins that run through the piece, not round it.
  const stone = (colour, vein, strength, options) => { const m = new T.MeshPhysicalMaterial({ color: colour, metalness: 0.02, ...options }); m.onBeforeCompile = s => { s.uniforms.uVein = { value: new T.Color(vein) }; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRock;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRock=position+modelMatrix[3].xyz*0.37;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vRock; uniform vec3 uVein;").replace("#include <color_fragment>", `#include <color_fragment>\nvec3 p=vRock*3.1; float w=sin(p.x*1.7+sin(p.y*2.3+p.z)*1.3)+0.5*sin(p.y*3.9+sin(p.x*3.1-p.z*2.7)*1.6)+0.25*sin(p.z*8.3+p.x*5.1); float v=pow(1.0-min(1.0,abs(w)*1.15),5.0); diffuseColor.rgb=mix(diffuseColor.rgb,uVein,v*${strength.toFixed(2)});`); }; m.customProgramCacheKey = () => `stone${strength}`; return m; };
  const stones = { w: stone("#a9b5bd", "#5f7b8d", 0.75, { roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2 }), b: stone("#0a1826", "#1f7f9e", 0.8, { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 2 }) }, metal = new T.MeshPhysicalMaterial({ color: "#d6ae62", roughness: 0.24, metalness: 1, envMapIntensity: 1.6 });
  if (phone) { plainSurfaces(scene); for (const m of Object.values(stones)) m.clearcoat = 0; }
  const shapes = makePieces(T, phone), pieces = new Map(); let gone = [];
  function piece(type, color) { const group = new T.Group(); for (const [geometry, material] of [[shapes[type].stone, stones[color]], [shapes[type].gold, metal]]) { const mesh = new T.Mesh(geometry, material); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); } group.userData = { type, color }; if (type === "n") group.rotation.y = color === "w" ? 0.38 : -2.3; scene.add(group); return group; }

  // Lights on squares: soft plates just above the board.
  const plate = new T.PlaneGeometry(1, 1), glow = (colour, shape) => new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new T.Color(colour) }, a: { value: 1 } }, vertexShader: "varying vec2 q; void main(){ q=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }", fragmentShader: `varying vec2 q; uniform vec3 c; uniform float a; void main(){ float d=length(q), e=max(abs(q.x),abs(q.y)); float v=${shape}; gl_FragColor=vec4(c,v*a); }` });
  const looks = { last: glow("#e2bf7c", "0.16+0.34*smoothstep(0.7,1.0,e)"), chosen: glow("#62e5ff", "0.25+0.6*smoothstep(0.72,1.0,e)"), to: glow("#62e5ff", "0.75*(1.0-smoothstep(0.2,0.27,d))"), take: glow("#62e5ff", "0.85*smoothstep(0.7,0.76,d)*(1.0-smoothstep(0.88,0.94,d))"), check: glow("#ffd98f", "0.9*exp(-d*d*2.2)"), hint: glow("#ffe2a8", "0.8*smoothstep(0.74,0.8,d)*(1.0-smoothstep(0.9,0.96,d))+0.2*(1.0-d)") }, lights = [];
  function light(list) { for (const mesh of lights.splice(0)) scene.remove(mesh); for (const [look, square] of list) { const mesh = new T.Mesh(plate, looks[look]); mesh.rotation.x = -Math.PI / 2; const { x, z } = spot(square); mesh.position.set(x, look === "check" ? 0.012 : 0.008, z); mesh.renderOrder = 1; lights.push(mesh); scene.add(mesh); } dirty = true; }

  let live = false, dirty = true, frame = 0, last = 0, yaw = 0, wantYaw = 0, pitch = 0.74, wantPitch = 0.74, zoom = 1, side = "w", free = { left: 0, right: 0, top: 0, bottom: 0 }, acts = [], thinking = false, motion = () => true, voice = () => 0; const v = new T.Vector3(), w = new T.Vector3();
  const place = (group, square) => { const { x, z } = spot(square); group.position.set(x, 0, z); group.scale.setScalar(1); };
  /** Where taken pieces stand: beside the board, on the side of whoever took them. */
  function shelf(group, i) { const { color } = group.userData, near = color === "w" ? -1 : 1, column = Math.floor(i / 8); return { x: (color === "w" ? -1 : 1) * (5.15 + column * 0.62), y: -0.32, z: near * (3.6 - (i % 8) * 0.66), s: 0.62 }; }
  function shelve(group, instant) { const i = gone.filter(g => g.userData.color === group.userData.color).length; gone.push(group); const to = shelf(group, i); if (instant) { group.position.set(to.x, to.y, to.z); group.scale.setScalar(to.s); } return to; }
  /** Put everything where it belongs at once. */
  function set(position, taken) { acts = []; for (const g of [...pieces.values(), ...gone]) scene.remove(g); pieces.clear(); gone = []; for (const { square, type, color } of position) { const g = piece(type, color); place(g, square); pieces.set(square, g); } for (const color of ["w", "b"]) for (const type of taken[color]) shelve(piece(type, color), true); dirty = true; }
  /** Play a move out. Resolves when the pieces are at rest. */
  function move({ from, to, piece: type, color, taken, rook, promotion }) {
    const group = pieces.get(from); if (!group) return Promise.resolve(); pieces.delete(from); const jobs = []; if (taken) { const g = pieces.get(taken); if (g) { pieces.delete(taken); const at = shelve(g, false); jobs.push(slide(g, at, { delay: 0.32, long: 0.75, hop: 1.3 })); } }
    pieces.set(to, group); jobs.push(slide(group, { ...spot(to), y: 0, s: 1 }, { long: 0.62, hop: type === "n" ? 0.95 : taken ? 0.6 : 0.16 }).then(() => { if (!promotion || pieces.get(to) !== group) return; scene.remove(group); const crowned = piece(promotion, color); place(crowned, to); pieces.set(to, crowned); dirty = true; }));
    if (rook) { const r = pieces.get(rook.from); if (r) { pieces.delete(rook.from); pieces.set(rook.to, r); jobs.push(slide(r, { ...spot(rook.to), y: 0, s: 1 }, { delay: 0.18, long: 0.62, hop: 0.75 })); } } return Promise.all(jobs);
  }
  const slide = (group, to, { delay = 0, long = 0.6, hop = 0 }) => new Promise(done => { acts.push({ group, from: { x: group.position.x, y: group.position.y, z: group.position.z, s: group.scale.x }, to, t: -delay, long, hop, done }); dirty = true; });
  function act(gone) { for (const a of acts) { a.t += gone; const k = motion() ? Math.max(0, Math.min(1, a.t / a.long)) : 1, e = k * k * (3 - 2 * k); a.group.position.set(a.from.x + (a.to.x - a.from.x) * e, a.from.y + (a.to.y - a.from.y) * e + Math.sin(k * Math.PI) * a.hop, a.from.z + (a.to.z - a.from.z) * e); a.group.scale.setScalar(a.from.s + (a.to.s - a.from.s) * e); a.over = k >= 1; } const over = acts.filter(a => a.over); acts = acts.filter(a => !a.over); for (const a of over) a.done(); }

  function draw() {
    const wide = canvas.clientWidth, tall = canvas.clientHeight, half = Math.tan(camera.fov * Math.PI / 360), w1 = Math.max(0.3, (wide - free.left - free.right) / wide), h1 = Math.max(0.3, (tall - free.top - free.bottom) / tall), across = phone && wide < 700 ? gone.length ? 5.45 : 4.9 : 6.1, turned = Math.abs(Math.sin(yaw * 1)) * 0.6;
    const far = Math.max((4.6 * Math.sin(pitch) + 0.75 + turned) / half / h1, (across + turned) / half / camera.aspect / w1) / zoom + 4.2 * Math.cos(pitch); const a = yaw + (side === "b" ? Math.PI : 0); camera.position.set(Math.sin(a) * Math.cos(pitch) * far, Math.sin(pitch) * far, Math.cos(a) * Math.cos(pitch) * far); camera.lookAt(0, 0.15, 0);
    camera.setViewOffset(wide, tall, (free.right - free.left) / 2, (free.bottom - free.top) / 2, wide, tall); camera.updateMatrixWorld(); const beat = thinking ? 0.5 + 0.5 * Math.sin(last / 260) : 0; rim.intensity = 1.6 + voice() * 6 + beat * 2.4; renderer.render(scene, camera);
  }
  const pace = createViewPace(() => resize());
  function loop(now) { if (!live) return; frame = requestAnimationFrame(loop); if (!pace.due(now)) return; const gone = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; const ease = motion() ? 1 - Math.exp(-gone * 7) : 1; if (acts.length) { act(gone); dirty = true; } if (Math.abs(wantYaw - yaw) + Math.abs(wantPitch - pitch) > 0.0005) { yaw += (wantYaw - yaw) * ease; pitch += (wantPitch - pitch) * ease; dirty = true; } if (!phone && (thinking && motion() || voice() > 0.02)) dirty = true; if (!dirty) return; dirty = false; draw(); }
  function resize() { const { clientWidth: x, clientHeight: y } = canvas; if (!x || !y) return; renderer.setPixelRatio(pace.sharpness * pixelsFor(phone, 2)); renderer.setSize(x, y, false); camera.aspect = x / y; camera.updateProjectionMatrix(); dirty = true; }
  /** The square under a point. Tall pieces count where they are seen, so a
   * tap on a king's crown means the king, not the square behind it. */
  function squareAt(px, py) {
    camera.updateMatrixWorld(); const eye = camera.position; v.set(px / canvas.clientWidth * 2 - 1, 1 - py / canvas.clientHeight * 2, 0.5).unproject(camera).sub(eye).normalize(); const t = -eye.y / v.y, ground = t > 0 ? name(eye.x + v.x * t, eye.z + v.z * t) : null; let hit = null;
    for (const [square, g] of pieces) { const r = 0.27, dx = eye.x - g.position.x, dz = eye.z - g.position.z, a = v.x * v.x + v.z * v.z, b = 2 * (dx * v.x + dz * v.z), c = dx * dx + dz * dz - r * r, q = b * b - 4 * a * c; if (q < 0) continue; const s = (-b - Math.sqrt(q)) / (2 * a), y = eye.y + v.y * s; if (y >= 0 && y <= TALL[g.userData.type] && (!hit || s < hit.s)) hit = { square, s }; } return { ground, piece: hit?.square ?? null };
  }
  const stop = new AbortController(), on = { signal: stop.signal }, fingers = new Map(); let moved = 0, pinch = 0; const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }, scale = by => { zoom = Math.max(0.6, Math.min(2.5, zoom * by)); dirty = true; };
  canvas.addEventListener("pointerdown", e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 1) moved = 0; else { pinch = spread(); moved = 99; } }, on);
  canvas.addEventListener("pointermove", e => { const was = fingers.get(e.pointerId); if (!was) return; const dx = e.clientX - was.x, dy = e.clientY - was.y; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 2) { const now = spread(); if (pinch && now) scale(now / pinch); pinch = now; return; } moved += Math.abs(dx) + Math.abs(dy); if (moved < 8) return; swing(-dx * 0.006, dy * 0.005); yaw = wantYaw; pitch = wantPitch; }, on);
  const lift = e => { const one = fingers.size === 1; if (!fingers.delete(e.pointerId) || !one || moved >= 8 || e.type !== "pointerup") return; const box = canvas.getBoundingClientRect(); onSquare(squareAt(e.clientX - box.left, e.clientY - box.top)); }; canvas.addEventListener("pointerup", lift, on); canvas.addEventListener("pointercancel", lift, on);
  canvas.addEventListener("wheel", e => { e.preventDefault(); scale(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.003)); }, { signal: stop.signal, passive: false });
  const swing = (dx, dy) => { wantYaw += dx; wantPitch = Math.max(0.35, Math.min(1.54, wantPitch + dy)); dirty = true; }, watcher = new ResizeObserver(resize); watcher.observe(canvas); resize();
  return Object.freeze({
    set, move, light, swing, get busy() { return acts.length > 0; }, think(on) { thinking = on; dirty = true; }, sit(color) { side = color; dirty = true; }, look(above) { wantYaw = 0; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); wantPitch = above ? 1.54 : 0.74; zoom = 1; dirty = true; },
    screenOf(square, up = 0) { const { x, z } = spot(square); w.set(x, up, z).project(camera); return { x: (w.x + 1) / 2 * canvas.clientWidth, y: (1 - w.y) / 2 * canvas.clientHeight }; }, setPanels(next) { free = next; dirty = true; },
    start(options) { ({ motion, voice } = options); if (live) return; live = true; dirty = true; resize(); last = performance.now(); frame = requestAnimationFrame(loop); }, stop() { live = false; cancelAnimationFrame(frame); for (const a of acts.splice(0)) { a.group.position.set(a.to.x, a.to.y, a.to.z); a.group.scale.setScalar(a.to.s); a.done(); } }, dispose() { live = false; cancelAnimationFrame(frame); stop.abort(); watcher.disconnect(); renderer.dispose(); },
  });
}
