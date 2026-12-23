/**
 * LAST30-APP-1: the month as a tunnel you can fly through.
 *
 * Depth is time: today is the gold ring at the front, 29 days ago the
 * last ring at the back. Every orb is one real item. Its size is the
 * engagement its source reported, its colour is the source, its place
 * around the ring is the source's lane. A thread joins items about the
 * same story. A day's ring is brighter the more was found on it.
 *
 * Drawing only: it is handed stories and reports clicks. It knows
 * nothing about searching, the model or speech. Uses three.js (MIT),
 * vendored in ui/vendor/three and loaded the first time the view opens.
 */
import { PULSE_SOURCES, WINDOW_DAYS, dateText } from "./pulse-rank.mjs";
import { finishShaders, pixelsFor } from "./light.mjs";
import { createViewPace } from "./pace.mjs";

export const DAY_DEPTH = 6;
const LANE = new Map(PULSE_SOURCES.map((source, index) => [source.id, { index, color: source.color }]));

/** Where an item sits. Pure and repeatable, so an orb never jumps when
 * another source answers. */
export function placeItem(item) {
  let seed = 2166136261;
  for (const char of item.url) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
  const a = (seed & 1023) / 1023, b = ((seed >>> 10) & 1023) / 1023, c = ((seed >>> 20) & 1023) / 1023;
  const angle = Math.PI / 2 + (LANE.get(item.source).index + (a - 0.5) * 0.82) * (Math.PI * 2 / PULSE_SOURCES.length);
  const radius = 9.4 - 3.6 * Math.min(1, item.score / 100) + (b - 0.5) * 2.4;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, z: -(item.age + (item.live ? 0 : c * 0.7)) * DAY_DEPTH };
}
export const orbSize = item => 0.26 + 0.86 * ((item.heat ?? 18) / 100) ** 1.4;

export async function createPulseScene(canvas, { onPick, onDay, labels, phone = false }) {
  const T = await import("./vendor/three/three-pulse.min.js");
  // Throws when the device has no WebGL; the caller keeps the list.
  const renderer = new T.WebGLRenderer({ canvas, antialias: !phone, powerPreference: "high-performance" });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  scene.background = new T.Color(0x0b1b30);
  scene.fog = new T.FogExp2(0x0b1b30, 0.0085);
  const camera = new T.PerspectiveCamera(52, 1, 0.1, 420);
  const composer = phone ? null : new T.EffectComposer(renderer); // a phone draws without the glow
  composer?.addPass(new T.RenderPass(scene, camera));
  const bloom = phone ? null : new T.UnrealBloomPass(new T.Vector2(256, 256), 0.5, 0.5, 0.3);
  composer?.addPass(bloom);
  composer?.addPass(new T.OutputPass());

  const uniforms = { uTime: { value: 0 }, uVoice: { value: 0 } };
  const depth = (WINDOW_DAYS - 1) * DAY_DEPTH;

  // Rings: one hairline a day, brighter each week, gold for today.
  const circle = new T.BufferGeometry().setFromPoints(Array.from({ length: 160 }, (_, i) =>
    new T.Vector3(Math.cos(i / 160 * Math.PI * 2) * 13, Math.sin(i / 160 * Math.PI * 2) * 13, 0)));
  const rings = Array.from({ length: WINDOW_DAYS }, (_, age) => {
    const ring = new T.LineLoop(circle, new T.LineBasicMaterial({
      color: age === 0 ? 0xf3d08a : 0x62e5ff, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
    ring.position.z = -age * DAY_DEPTH;
    scene.add(ring);
    return ring;
  });
  let dayTags = [];

  // Slow dust drifting from the past toward today.
  const dust = new T.BufferGeometry(), motes = phone ? 500 : 1400, spots = new Float32Array(motes * 3);
  for (let i = 0; i < motes; i++) {
    const angle = i * 2.39996, radius = 11 + ((i * 7919) % 1000) / 1000 * 16;
    spots.set([Math.cos(angle) * radius, Math.sin(angle) * radius, -((i * 104729) % 10007) / 10007 * (depth + 40) + 20], i * 3);
  }
  dust.setAttribute("position", new T.BufferAttribute(spots, 3));
  const dustMaterial = new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `uniform float uTime; varying float vFade;
      void main(){ vec3 p=position; float span=${(depth + 40).toFixed(1)}; p.z=mod(p.z-20.0+span+uTime*1.1,span)-span+20.0;
        vec4 mv=modelViewMatrix*vec4(p,1.0); vFade=smoothstep(130.0,8.0,-mv.z); gl_PointSize=clamp(46.0/-mv.z,1.0,4.0); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying float vFade; void main(){ float d=length(gl_PointCoord-0.5); if(d>0.5)discard; gl_FragColor=vec4(0.42,0.78,0.95,(0.5-d)*0.75*vFade); }` });
  scene.add(new T.Points(dust, dustMaterial));

  // Orbs: glass shells lit from inside, one instanced draw.
  const shell = new T.IcosahedronGeometry(1, phone ? 3 : 5);
  const orbMaterial = new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 tint; attribute vec3 mood; varying vec3 vN, vV, vTint, vMood; uniform float uTime;
      void main(){ vec4 wp=instanceMatrix*vec4(position,1.0); vec4 mv=modelViewMatrix*wp; vN=normalize(normalMatrix*mat3(instanceMatrix)*normal);
        vV=normalize(-mv.xyz); vTint=tint; vMood=mood; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vN, vV, vTint, vMood; uniform float uTime, uVoice;
      void main(){ float f=1.0-max(dot(normalize(vN),vV),0.0); float rim=pow(f,2.4); float core=pow(1.0-f,3.2);
        float beat=0.92+0.08*sin(uTime*1.3+vMood.y*6.28); float lit=mix(1.0,1.75+uVoice*1.5,vMood.x);
        vec3 c=vTint*(0.1+rim*1.25+core*0.38)*beat*lit+mix(vTint,vec3(1.0),0.6)*pow(core,4.0)*(0.5+vMood.x*0.25);
        c+=vec3(1.0)*pow(max(dot(reflect(-vV,normalize(vN)),normalize(vec3(-0.4,0.8,0.5))),0.0),40.0)*0.7;
        gl_FragColor=vec4(c*vMood.z,(0.46+rim*0.54)*vMood.z); }` });
  let orbs = null, threads = new T.Group(), entries = [], selected = null;
  scene.add(threads);

  // Camera: eased toward a goal; the owner can look around and move in time.
  const home = () => ({ pos: new T.Vector3(phone ? 2 : 9, phone ? 3 : 5.5, phone ? 25 : 21), look: new T.Vector3(phone ? 0 : 1, 0, -34) });
  let goal = home(), look = goal.look.clone(), yaw = 0, pitch = 0, drag = null, moved = 0, dirty = true, frame = 0, last = 0, live = false, lastDay = -1;
  camera.position.copy(goal.pos);
  const clampZ = z => Math.min(30, Math.max(-depth + 4, z));

  const names = new Map(), sizes = new Map();
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const ratio = pace.sharpness * pixelsFor(phone, 2);
    renderer.setPixelRatio(ratio); composer?.setPixelRatio(ratio);
    sizes.clear(); for (const node of names.values()) node.hidden = false;
    renderer.setSize(w, h, false); composer?.setSize(w, h);
    camera.aspect = w / h; camera.fov = w < h ? 66 : 52; camera.updateProjectionMatrix();
    dirty = true;
  }

  function tag(text, color) {
    const board = document.createElement("canvas"); board.width = 256; board.height = 64;
    const pen = board.getContext("2d");
    pen.font = "600 34px system-ui, sans-serif"; pen.textAlign = "center"; pen.textBaseline = "middle";
    pen.fillStyle = color; pen.fillText(text, 128, 32);
    const map = new T.CanvasTexture(board); map.colorSpace = T.SRGBColorSpace;
    const sprite = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false }));
    sprite.scale.set(6, 1.5, 1);
    return sprite;
  }
  function setWindow(today) {
    for (const old of dayTags) { scene.remove(old); old.material.map.dispose(); old.material.dispose(); }
    dayTags = [0, 7, 14, 21, 28].map(age => {
      const day = new Date(Date.parse(`${today}T00:00:00Z`) - age * 86400000).toISOString().slice(0, 10);
      const sprite = tag(age ? dateText(day) : "Today", age ? "#9fdcec" : "#f7dda4");
      sprite.position.set(0, -14.3, -age * DAY_DEPTH);
      scene.add(sprite);
      return sprite;
    });
    dirty = true;
  }

  function setStories(stories) {
    if (orbs) { scene.remove(orbs); orbs.geometry.dispose(); orbs.dispose(); }
    for (const line of threads.children) { line.geometry.dispose(); line.material.dispose(); }
    threads.clear();
    entries = stories.flatMap(story => story.items.map((item, index) => {
      const at = placeItem(item);
      return { story, item, lead: index === 0, at: new T.Vector3(at.x, at.y, at.z), size: orbSize(item) * (index ? 0.8 : 1) };
    }));
    const perDay = new Array(WINDOW_DAYS).fill(0);
    for (const entry of entries) if (!entry.item.live) perDay[Math.min(WINDOW_DAYS - 1, entry.item.age)]++;
    const most = Math.max(1, ...perDay);
    rings.forEach((ring, age) => { ring.material.opacity = (age === 0 ? 0.75 : age % 7 === 0 ? 0.32 : 0.1) + 0.42 * perDay[age] / most; });
    orbs = new T.InstancedMesh(shell.clone(), orbMaterial, Math.max(1, entries.length));
    orbs.count = entries.length;
    orbs.frustumCulled = false;
    const tint = new Float32Array(orbs.instanceMatrix.count * 3), color = new T.Color(), matrix = new T.Matrix4();
    entries.forEach((entry, i) => {
      orbs.setMatrixAt(i, matrix.makeScale(entry.size, entry.size, entry.size).setPosition(entry.at));
      color.set(LANE.get(entry.item.source).color).toArray(tint, i * 3);
    });
    orbs.geometry.setAttribute("tint", new T.InstancedBufferAttribute(tint, 3));
    orbs.geometry.setAttribute("mood", new T.InstancedBufferAttribute(new Float32Array(tint.length), 3));
    scene.add(orbs);
    for (const story of stories) {
      const group = entries.filter(entry => entry.story === story);
      for (const entry of group.slice(1)) {
        const mid = group[0].at.clone().add(entry.at).multiplyScalar(0.36);
        const line = new T.Line(new T.BufferGeometry().setFromPoints(new T.CatmullRomCurve3([group[0].at, mid, entry.at]).getPoints(28)),
          new T.LineBasicMaterial({ color: 0xc5a66b, transparent: true, opacity: 0.22, blending: T.AdditiveBlending, depthWrite: false }));
        line.userData.story = story.id;
        threads.add(line);
      }
    }
    buildLabels(stories);
    paintMood();
  }

  function buildLabels(stories) {
    labels.replaceChildren(); names.clear(); sizes.clear();
    for (const story of stories.slice(0, phone ? 5 : 12)) {
      const node = document.createElement("span"); node.textContent = story.title;
      node.style.setProperty("--source", LANE.get(story.items[0].source).color);
      labels.append(node); names.set(story.id, node);
    }
  }
  function paintMood() {
    if (!orbs) return;
    const mood = orbs.geometry.getAttribute("mood");
    entries.forEach((entry, i) => mood.setXYZ(i, entry.story.id === selected ? 1 : 0, (i * 0.618) % 1,
      selected === null || entry.story.id === selected ? 1 : 0.42));
    mood.needsUpdate = true;
    for (const line of threads.children) line.material.opacity = selected === null ? 0.22 : line.userData.story === selected ? 0.95 : 0.1;
    dirty = true;
  }
  const spot = new T.Vector3();
  function placeLabels() {
    const w = canvas.clientWidth, h = canvas.clientHeight, taken = [];
    const order = [...names].sort(([a], [b]) => (b === selected) - (a === selected));
    for (const [id, node] of order) {
      const entry = entries.find(e => e.lead && e.story.id === id);
      spot.copy(entry.at).project(camera);
      const x = (spot.x + 1) / 2 * w, y = (1 - spot.y) / 2 * h, away = camera.position.distanceTo(entry.at);
      // Names are as large as the owner's text size and screen make them.
      if (!sizes.has(id) && node.offsetWidth) sizes.set(id, { w: node.offsetWidth + 8, h: node.offsetHeight + 4 });
      const { w: wide, h: high } = sizes.get(id) ?? { w: 190, h: 40 };
      const drop = entry.size / away / Math.tan(camera.fov * Math.PI / 360) * h / 2 + 8;
      const box = { x: x - wide / 2, y: y + drop, w: wide, h: high };
      const show = spot.z < 1 && away < 120 && x > 40 && x < w - 40 && y > 10 && y < h - 50 && (selected === null || id === selected) &&
        !taken.some(t => box.x < t.x + t.w && t.x < box.x + box.w && box.y < t.y + t.h && t.y < box.y + box.h);
      node.hidden = !show;
      if (!show) continue;
      taken.push(box);
      node.style.transform = `translate(${x.toFixed(1)}px,${(y + drop).toFixed(1)}px) translateX(-50%)`;
      node.style.opacity = String(Math.min(1, Math.max(0.35, 1.5 - away / 80)));
    }
  }

  /** Move to a story, or back to the whole month with null. */
  function focus(id, { instant = false } = {}) {
    selected = id;
    const entry = entries.find(e => e.lead && e.story.id === id);
    if (entry) {
      const inward = new T.Vector3(-entry.at.x, -entry.at.y, 0).multiplyScalar(0.42);
      goal = { pos: entry.at.clone().add(inward).add(new T.Vector3(0, 0.6, 8.5 + entry.size * 2)), look: entry.at.clone().add(inward.multiplyScalar(0.28)) };
    } else goal = home();
    yaw = pitch = 0;
    if (instant) { camera.position.copy(goal.pos); look.copy(goal.look); }
    paintMood();
  }
  function goToDay(age) {
    selected = null;
    goal = { pos: new T.Vector3(0, 1.2, clampZ(-age * DAY_DEPTH + 13)), look: new T.Vector3(0, 0, -age * DAY_DEPTH - 22) };
    yaw = pitch = 0;
    paintMood();
  }

  function draw(now, moving, level) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    const ease = moving ? 1 - Math.exp(-dt * 2.1) : 1;
    camera.position.lerp(goal.pos, ease); look.lerp(goal.look, ease);
    if (moving) uniforms.uTime.value += dt;
    uniforms.uVoice.value += (level - uniforms.uVoice.value) * (moving ? 0.25 : 1);
    if (bloom) bloom.strength = 0.5 + uniforms.uVoice.value * 0.5;
    camera.lookAt(look); camera.rotateY(yaw); camera.rotateX(pitch);
    camera.updateMatrixWorld();
    if (phone) { finishShaders(scene); renderer.render(scene, camera); } else composer.render();
    placeLabels();
    const day = Math.min(WINDOW_DAYS - 1, Math.max(0, Math.round((8 - camera.position.z) / DAY_DEPTH)));
    if (day !== lastDay) { lastDay = day; onDay(day); }
  }
  let motion = () => true, voice = () => 0;
  const pace = createViewPace(() => resize());
  // On a phone the dust hangs still: only a journey is drawn.
  const easing = () => camera.position.distanceTo(goal.pos) + look.distanceTo(goal.look) > 0.02;
  function loop(now) {
    if (!live) return;
    frame = requestAnimationFrame(loop); if (!pace.due(now)) return;
    const moving = motion();
    if (!dirty && !(moving && (!phone || easing()))) return;
    dirty = false;
    draw(now, moving, voice());
  }

  function pick(event) {
    const box = canvas.getBoundingClientRect(), x = event.clientX - box.left, y = event.clientY - box.top;
    let best = null;
    for (const entry of entries) {
      spot.copy(entry.at).project(camera);
      if (spot.z >= 1) continue;
      const away = camera.position.distanceTo(entry.at);
      const reach = Math.max(18, entry.size / away / Math.tan(camera.fov * Math.PI / 360) * box.height / 2 + 6);
      const gap = Math.hypot((spot.x + 1) / 2 * box.width - x, (1 - spot.y) / 2 * box.height - y);
      if (gap < reach && (!best || away < best.away)) best = { entry, away };
    }
    onPick(best ? best.entry : null);
  }
  const on = { signal: undefined }, stop = new AbortController(); on.signal = stop.signal;
  canvas.addEventListener("pointerdown", event => { drag = { x: event.clientX, y: event.clientY }; moved = 0; canvas.setPointerCapture(event.pointerId); }, on);
  canvas.addEventListener("pointermove", event => {
    if (!drag) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    moved += Math.abs(dx) + Math.abs(dy); drag = { x: event.clientX, y: event.clientY };
    if (moved < 6) return;
    yaw = Math.max(-1.1, Math.min(1.1, yaw + dx * 0.003)); pitch = Math.max(-0.7, Math.min(0.7, pitch + dy * 0.003)); dirty = true;
  }, on);
  canvas.addEventListener("pointerup", event => { if (drag && moved < 6) pick(event); drag = null; }, on);
  canvas.addEventListener("pointercancel", () => { drag = null; }, on);
  canvas.addEventListener("wheel", event => {
    event.preventDefault();
    const step = Math.max(-14, Math.min(14, event.deltaY * 0.05));
    goal = { pos: goal.pos.clone().setZ(clampZ(goal.pos.z - step)), look: goal.look.clone().setZ(goal.look.z - step) };
    dirty = true;
  }, { signal: stop.signal, passive: false });
  const watcher = new ResizeObserver(resize); watcher.observe(canvas);
  resize(); setStories([]);

  return Object.freeze({
    setStories, setWindow, focus, goToDay, resize,
    start(options) { ({ motion, voice } = options); if (live) return; live = true; dirty = true; last = performance.now(); frame = requestAnimationFrame(loop); },
    stop() { live = false; cancelAnimationFrame(frame); },
    renderOnce() { draw(performance.now(), false, voice()); },
    screenOf(id) { const e = entries.find(x => x.lead && x.story.id === id); spot.copy(e.at).project(camera); return { x: (spot.x + 1) / 2 * canvas.clientWidth, y: (1 - spot.y) / 2 * canvas.clientHeight }; },
    dispose() { live = false; cancelAnimationFrame(frame); stop.abort(); watcher.disconnect(); renderer.dispose(); composer?.dispose(); },
  });
}
