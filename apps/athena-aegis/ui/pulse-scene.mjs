/**
 * LAST30-APP-1, LAST30-STAGE-2: the month as a tunnel of light among the stars.
 *
 * Depth is time: today is the gold ring at the front, 29 days ago the
 * last ring at the back. Every orb is one real item. Its size is the
 * engagement its source reported, its colour is the source, its place
 * around the ring is the source's lane. Along each lane runs a stream of
 * light, as bright on a day as that source was loud on it. A thread joins
 * items about the same story. A day's ring is brighter the more was found
 * on it.
 *
 * The whole month is seen from outside: the tunnel lies in the part of
 * the screen the lists leave free, with the strongest stories named above
 * and below it. A story or a day is flown to inside the tunnel.
 *
 * Drawing only: it is handed stories and reports clicks. It knows
 * nothing about searching, the model or speech. Uses three.js (MIT),
 * vendored in ui/vendor/three and loaded the first time the view opens.
 */
import { PULSE_SOURCES, WINDOW_DAYS, dateText } from "./pulse-rank.mjs";
import { finishShaders, pixelsFor } from "./light.mjs";
import { createViewPace } from "./pace.mjs";
import { finishing, milkyWay, starfield } from "./stage-kit.mjs";

export const DAY_DEPTH = 6;
const LANE = new Map(PULSE_SOURCES.map((source, index) => [source.id, { index, color: source.color }]));
const LANES = PULSE_SOURCES.length, WALL = 13, STEPS = 4, ROOM = 256;
const laneAngle = lane => Math.PI / 2 + lane * (Math.PI * 2 / LANES);

/** Where an item sits. Pure and repeatable, so an orb never jumps when
 * another source answers. */
export function placeItem(item) {
  let seed = 2166136261;
  for (const char of item.url) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
  const a = (seed & 1023) / 1023, b = ((seed >>> 10) & 1023) / 1023, c = ((seed >>> 20) & 1023) / 1023;
  const angle = Math.PI / 2 + (LANE.get(item.source).index + (a - 0.5) * 0.82) * (Math.PI * 2 / LANES);
  const radius = 9.4 - 3.6 * Math.min(1, item.score / 100) + (b - 0.5) * 2.4;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, z: -(item.age + (item.live ? 0 : c * 0.7)) * DAY_DEPTH };
}
export const orbSize = item => 0.26 + 0.86 * ((item.heat ?? 18) / 100) ** 1.4;

/** How loud each source was on each day, as a share of the loudest day of
 * any source: one row a source, one number a day, today first. */
export function laneLoudness(items) {
  const rows = PULSE_SOURCES.map(() => new Array(WINDOW_DAYS).fill(0));
  for (const item of items) rows[LANE.get(item.source).index][item.live ? 0 : Math.min(WINDOW_DAYS - 1, Math.max(0, item.age))]++;
  const most = Math.max(1, ...rows.flat());
  return rows.map(row => row.map(count => Math.sqrt(count / most)));
}

/** Names in rows above and below the tunnel, the strongest first, none over
 * another. A name stands over its orb, or as near beside it as there is
 * room, in the row nearest the tunnel that has room. `wanted` are
 * { id, x, up, wide, high }; `above` and `below` are where the first row of
 * each side begins. */
export function seatNames(wanted, { left, right, top, bottom, above, below, pitch = 54, gap = 10, tiers = 2, reach = 240 }) {
  const taken = { up: Array.from({ length: tiers }, () => []), down: Array.from({ length: tiers }, () => []) }, seats = new Map();
  for (const name of wanted) {
    const low = left + name.wide / 2, high = right - name.wide / 2, half = name.wide / 2 + gap;
    if (high < low) continue;
    const want = Math.min(high, Math.max(low, name.x));
    let best = null;
    for (let tier = 0; tier < tiers; tier++) {
      const y = name.up ? above - tier * pitch - name.high : below + tier * pitch;
      if (y < top || y + name.high > bottom) break;
      const row = taken[name.up ? "up" : "down"][tier], free = x => x >= low && x <= high && !row.some(([a, b]) => x - half < b && a < x + half);
      const x = [want, ...row.flatMap(([a, b]) => [a - half, b + half])].filter(free).sort((p, q) => Math.abs(p - want) - Math.abs(q - want))[0];
      if (x === undefined || Math.abs(x - want) > reach) continue;
      const cost = Math.abs(x - want) + tier * 70;
      if (!best || cost < best.cost) best = { tier, x, y, cost };
    }
    if (!best) continue;
    taken[name.up ? "up" : "down"][best.tier].push([best.x - name.wide / 2, best.x + name.wide / 2]);
    seats.set(name.id, { x: best.x, y: best.y, up: name.up });
  }
  return seats;
}

export async function createPulseScene(canvas, { onPick, onDay, onWhole = () => {}, labels, phone = false }) {
  const T = await import("./vendor/three/three-pulse.min.js");
  // Throws when the device has no WebGL; the caller keeps the list.
  const renderer = new T.WebGLRenderer({ canvas, antialias: !phone, powerPreference: "high-performance" });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  scene.background = new T.Color(0x02060d);
  const camera = new T.PerspectiveCamera(46, 1, 0.1, 1600);
  const finish = finishing(T, { renderer, scene, camera, phone, glow: [0.5, 0.55, 0.62] }); // a phone draws without the glow
  const END = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}";
  const uniforms = { uTime: { value: 0 }, uVoice: { value: 0 }, uPx: { value: 0.001 }, uPoint: { value: 600 }, uGrow: { value: 1 } };
  const depth = (WINDOW_DAYS - 1) * DAY_DEPTH, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const light = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };

  // Space: stars, and on a PC the Milky Way as Gaia counted it, its bright heart up to the right of the tunnel.
  const pixel = { value: 1 }, stars = starfield(T, { phone, many: phone ? 700 : 3600, far: 700, seed: 37, pixel });
  scene.add(stars);
  const SIGHT = V(0.58, -0.25, -0.77).normalize();
  let band = null;
  if (!phone) {
    const right = V(-SIGHT.z, 0, SIGHT.x).normalize(), up = right.clone().cross(SIGHT), heart = SIGHT.clone().addScaledVector(right, 0.34).addScaledVector(up, 0.3).normalize();
    const pole = heart.clone().cross(right.clone().multiplyScalar(0.8).addScaledVector(up, 0.6)).normalize(), third = heart.clone().cross(pole);
    // The heart of the Milky Way and its pole among the stars (right ascension 266.4 and 192.9 degrees, declination -28.9 and 27.1).
    const HEART = V(-0.0549, -0.8734, -0.4838), POLE = V(-0.8677, -0.1981, 0.4560), THIRD = HEART.clone().cross(POLE);
    const turn = (row, col) => heart.getComponent(row) * HEART.getComponent(col) + pole.getComponent(row) * POLE.getComponent(col) + third.getComponent(row) * THIRD.getComponent(col);
    band = milkyWay(T, { equator: new T.Matrix3().set(...[0, 1, 2].flatMap(row => [0, 1, 2].map(col => turn(row, col)))), strength: 0.15, far: 1200, changed: () => { dirty = true; } });
    scene.add(band);
  }

  // Rings: one a day, a hair wide at any distance, brighter each week, gold for today.
  const TUBE = 0.05, ringShape = new T.TorusGeometry(WALL, TUBE, phone ? 4 : 6, phone ? 96 : 160);
  const ringGlow = new T.InstancedBufferAttribute(new Float32Array((WINDOW_DAYS + 1) * 4), 4), ringWide = new T.InstancedBufferAttribute(new Float32Array(WINDOW_DAYS + 1), 1);
  ringShape.setAttribute("glowv", ringGlow); ringShape.setAttribute("wide", ringWide);
  const rings = new T.InstancedMesh(ringShape, new T.ShaderMaterial({ ...light, uniforms,
    vertexShader: `attribute vec4 glowv; attribute float wide; uniform float uPx; varying vec4 vGlow; varying float vFade;
      void main(){ vec3 c=position-normal*${TUBE.toFixed(3)}; float d=length((modelViewMatrix*instanceMatrix*vec4(c,1.0)).xyz);
        vec4 mv=modelViewMatrix*instanceMatrix*vec4(c+normal*clamp(0.5*wide*d*uPx,0.01,0.6),1.0);
        vGlow=glowv; vFade=mix(0.45,1.0,smoothstep(320.0,30.0,d)); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec4 vGlow; varying float vFade; void main(){ gl_FragColor=vec4(vGlow.rgb*vGlow.a*vFade,1.0);${END}` }), WINDOW_DAYS + 1);
  rings.frustumCulled = false;
  const matrix = new T.Matrix4(), color = new T.Color(), GOLD = [0.97, 0.78, 0.42], CYAN = [0.3, 0.82, 1];
  for (let age = 0; age <= WINDOW_DAYS; age++) {
    // The last one is a second, wider ring around today's.
    const outer = age === WINDOW_DAYS, size = outer ? 1.035 : 1;
    rings.setMatrixAt(age, matrix.makeScale(size, size, 1).setPosition(0, 0, outer ? 0 : -age * DAY_DEPTH));
    ringWide.setX(age, outer ? 1.2 : age === 0 ? 3 : age % 7 === 0 ? 1.8 : 1.3);
  }
  scene.add(rings);
  function paintRings(perDay) {
    const most = Math.max(1, ...perDay);
    for (let age = 0; age <= WINDOW_DAYS; age++) {
      const outer = age === WINDOW_DAYS, today = outer || age === 0, share = perDay[outer ? 0 : age] / most;
      ringGlow.setXYZW(age, ...(today ? GOLD : CYAN), outer ? 0.45 : age === 0 ? 1.5 + 0.5 * share : (age % 7 === 0 ? 0.3 : 0.13) + 0.55 * share);
    }
    ringGlow.needsUpdate = true;
  }

  // Streams: along each source's lane, light that is as bright on a day as the source was loud.
  const along = (WINDOW_DAYS - 1) * STEPS + 1, HALF = 0.21, stream = new T.BufferGeometry();
  {
    const at = new Float32Array(LANES * along * 6), side = new Float32Array(LANES * along * 2), tint = new Float32Array(LANES * along * 6), index = [];
    PULSE_SOURCES.forEach((source, lane) => {
      color.set(source.color);
      for (let step = 0; step < along; step++) {
        const base = (lane * along + step) * 2, z = -step / STEPS * DAY_DEPTH;
        for (const edge of [0, 1]) {
          const angle = laneAngle(lane) + (edge ? HALF : -HALF);
          at.set([Math.cos(angle) * WALL, Math.sin(angle) * WALL, z], (base + edge) * 3); side[base + edge] = edge ? 1 : -1; color.toArray(tint, (base + edge) * 3);
        }
        if (step) index.push(base - 2, base - 1, base, base - 1, base + 1, base);
      }
    });
    stream.setAttribute("position", new T.BufferAttribute(at, 3)); stream.setAttribute("side", new T.BufferAttribute(side, 1));
    stream.setAttribute("tint", new T.BufferAttribute(tint, 3)); stream.setAttribute("amount", new T.BufferAttribute(new Float32Array(LANES * along * 2), 1));
    stream.setIndex(index);
  }
  const streams = new T.Mesh(stream, new T.ShaderMaterial({ ...light, side: 2, uniforms,
    vertexShader: `attribute float side, amount; attribute vec3 tint; varying float vSide, vAmount, vZ; varying vec3 vTint;
      void main(){ vSide=side; vAmount=amount; vTint=tint; vZ=position.z; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `varying float vSide, vAmount, vZ; varying vec3 vTint; uniform float uTime;
      void main(){ float across=1.0-abs(vSide), body=across*across, core=body*body; float flow=0.5+0.5*sin(vZ*0.5-uTime*1.5);
        float a=0.02*body+vAmount*(0.12*body+0.46*core)*(0.7+0.3*flow); gl_FragColor=vec4(vTint*a,1.0);${END}` }));
  streams.frustumCulled = false;
  scene.add(streams);
  function paintStreams(loud) {
    const amount = stream.getAttribute("amount"), ease = t => t * t * (3 - 2 * t);
    loud.forEach((row, lane) => {
      for (let step = 0; step < along; step++) {
        const day = Math.floor(step / STEPS), part = ease(step / STEPS - day), value = row[day] + ((row[day + 1] ?? row[day]) - row[day]) * part, base = (lane * along + step) * 2;
        amount.setX(base, value); amount.setX(base + 1, value);
      }
    });
    amount.needsUpdate = true;
  }

  // Slow dust drifting from the past toward today.
  const dust = new T.BufferGeometry(), motes = phone ? 400 : 1100, spots = new Float32Array(motes * 3);
  for (let i = 0; i < motes; i++) {
    const angle = i * 2.39996, radius = 2 + ((i * 7919) % 1000) / 1000 * 10.4;
    spots.set([Math.cos(angle) * radius, Math.sin(angle) * radius, -((i * 104729) % 10007) / 10007 * (depth + 12) + 6], i * 3);
  }
  dust.setAttribute("position", new T.BufferAttribute(spots, 3));
  scene.add(Object.assign(new T.Points(dust, new T.ShaderMaterial({ ...light, uniforms,
    vertexShader: `uniform float uTime, uPoint; varying float vFade;
      void main(){ vec3 p=position; float span=${(depth + 12).toFixed(1)}; p.z=mod(p.z-6.0+span+uTime*0.9,span)-span+6.0;
        vec4 mv=modelViewMatrix*vec4(p,1.0); vFade=smoothstep(0.0,10.0,-mv.z)*smoothstep(0.0,8.0,min(6.0-p.z,p.z+span-6.0)); gl_PointSize=clamp(0.085*uPoint/-mv.z,1.0,4.0); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying float vFade; void main(){ float d=length(gl_PointCoord-0.5); if(d>0.5)discard; gl_FragColor=vec4(vec3(0.42,0.78,0.95)*(0.5-d)*0.5*vFade,1.0);${END}` })), { frustumCulled: false }));

  // Orbs: glass lit from inside, one instanced draw, and a soft light around each.
  const shell = new T.IcosahedronGeometry(1, phone ? 3 : 5);
  const orbMaterial = new T.ShaderMaterial({ uniforms, transparent: true,
    vertexShader: `attribute vec3 tint; attribute vec3 mood; varying vec3 vN, vV, vTint, vMood; uniform float uGrow;
      void main(){ vec4 mv=modelViewMatrix*instanceMatrix*vec4(position*uGrow,1.0); vN=normalize(normalMatrix*mat3(instanceMatrix)*normal);
        vV=normalize(-mv.xyz); vTint=tint; vMood=mood; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vN, vV, vTint, vMood; uniform float uTime, uVoice;
      void main(){ vec3 n=normalize(vN); float facing=max(dot(n,vV),0.0), rim=pow(1.0-facing,2.2), core=pow(facing,2.6);
        float day=0.55+0.45*dot(n,normalize(vec3(-0.35,0.75,0.55))), beat=0.94+0.06*sin(uTime*1.3+vMood.y*6.28), lit=mix(1.0,1.7+uVoice*1.4,vMood.x);
        vec3 c=vTint*(0.1+0.44*core*day+1.3*rim)*beat*lit+mix(vTint,vec3(1.0),0.7)*pow(core,5.0)*(0.55+0.4*vMood.x);
        c+=vec3(1.0)*(pow(max(dot(reflect(-vV,n),normalize(vec3(-0.4,0.8,0.5))),0.0),48.0)*0.9+pow(max(dot(reflect(-vV,n),normalize(vec3(0.5,-0.6,0.4))),0.0),14.0)*0.12);
        // Glass: clear in the middle, bright at the edge. The chosen one is full of light.
        gl_FragColor=vec4(c*mix(0.75,1.0,vMood.z),mix(0.3+0.2*core+0.3*vMood.x,1.0,rim)*vMood.z);${END}` });
  const haloMaterial = new T.ShaderMaterial({ ...light, uniforms,
    vertexShader: `attribute vec3 tint; attribute vec2 glow; varying vec3 vTint; varying float vGlow; uniform float uPoint, uGrow;
      void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); vTint=tint; vGlow=glow.y; gl_PointSize=clamp(glow.x*uGrow*uPoint/-mv.z,2.0,220.0); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vTint; varying float vGlow; void main(){ float d=min(1.0,length(gl_PointCoord-0.5)*2.0), a=pow(1.0-d,2.4);
        gl_FragColor=vec4(vTint*a*vGlow,1.0);${END}` });
  const threadMaterial = new T.ShaderMaterial({ ...light,
    vertexShader: "attribute float lit; varying float vLit; void main(){ vLit=lit; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: `varying float vLit; void main(){ gl_FragColor=vec4(vec3(0.77,0.65,0.42)*vLit,1.0);${END}` });
  const CURVE = 20;
  let room = 0, orbs = null, halos = null, threads = null, entries = [], selected = null;
  function makeRoom(count) {
    if (count <= room) return;
    for (const old of [orbs, halos, threads]) if (old) { scene.remove(old); old.geometry.dispose(); old.dispose?.(); }
    room = Math.max(ROOM, count * 2);
    orbs = new T.InstancedMesh(shell.clone(), orbMaterial, room);
    orbs.geometry.setAttribute("tint", new T.InstancedBufferAttribute(new Float32Array(room * 3), 3));
    orbs.geometry.setAttribute("mood", new T.InstancedBufferAttribute(new Float32Array(room * 3), 3));
    const around = new T.BufferGeometry();
    for (const [name, size] of [["position", 3], ["tint", 3], ["glow", 2]]) around.setAttribute(name, new T.BufferAttribute(new Float32Array(room * size), size));
    halos = new T.Points(around, haloMaterial);
    const joined = new T.BufferGeometry();
    joined.setAttribute("position", new T.BufferAttribute(new Float32Array(room * CURVE * 6), 3)); joined.setAttribute("lit", new T.BufferAttribute(new Float32Array(room * CURVE * 2), 1));
    threads = new T.LineSegments(joined, threadMaterial);
    for (const [thing, order] of [[halos, 1], [threads, 1], [orbs, 2]]) { thing.frustumCulled = false; thing.renderOrder = order; scene.add(thing); }
    orbs.count = 0; around.setDrawRange(0, 0); joined.setDrawRange(0, 0);
  }
  makeRoom(1);

  // Camera: eased toward a goal. The month is seen from outside; a story or a day from inside.
  let panel = { left: 0, right: 0, top: 0, bottom: 0 };
  const HULL = [0, depth].flatMap(back => Array.from({ length: 12 }, (_, i) => V(Math.cos(i / 12 * Math.PI * 2) * (WALL + 0.6), Math.sin(i / 12 * Math.PI * 2) * (WALL + 0.6), -back)));
  const probe = new T.PerspectiveCamera(), spot = V(), eye = V(), shift = { x: 0, y: 0, set: false };
  const strip = () => canvas.clientWidth <= 760 && canvas.clientWidth > canvas.clientHeight * 1.25;
  const outside = () => strip() || !phone && canvas.clientWidth > canvas.clientHeight && canvas.clientWidth > 760;
  /** From where the whole tunnel fits into the free part of the screen. */
  function whole() {
    const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight);
    if (!outside()) return { pos: V(2, 3, 25), look: V(0, 0, -34) };
    const freeW = Math.max(240, w - panel.left - panel.right), freeH = Math.max(120, h - panel.top - panel.bottom), tall = Math.tan(camera.fov * Math.PI / 360), across = tall * w / h;
    // A strip is seen more from the side, so the month lies along it.
    const sight = strip() ? V(0.86, -0.2, -0.46).normalize() : SIGHT, look = V(0, 0, -depth * 0.46); let far = 190;
    probe.fov = camera.fov; probe.aspect = w / h; probe.updateProjectionMatrix();
    for (let round = 0; round < (strip() ? 16 : 5); round++) {
      probe.position.copy(look).addScaledVector(sight, -far); probe.up.set(0, 1, 0); probe.lookAt(look); probe.updateMatrixWorld();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const point of HULL) { spot.copy(point).applyMatrix4(probe.matrixWorldInverse); x0 = Math.min(x0, spot.x / -spot.z); x1 = Math.max(x1, spot.x / -spot.z); y0 = Math.min(y0, spot.y / -spot.z); y1 = Math.max(y1, spot.y / -spot.z); }
      // Put the middle of what is seen on the line of sight, then stand as far away as it needs.
      look.addScaledVector(V().setFromMatrixColumn(probe.matrixWorld, 0), (x0 + x1) / 2 * far).addScaledVector(V().setFromMatrixColumn(probe.matrixWorld, 1), (y0 + y1) / 2 * far);
      const by = Math.max((x1 - x0) / 2 / (across * freeW / w * 0.9), (y1 - y0) / 2 / (tall * freeH / h * (strip() ? 0.86 : 0.46))); far *= strip() ? Math.sqrt(by) : by;  // Close up a full step swings past the mark.
    }
    return { pos: look.clone().addScaledVector(sight, -far), look };
  }
  let goal = whole(), look = goal.look.clone(), atWhole = true, yaw = 0, pitch = 0, drag = null, moved = 0, dirty = true, frame = 0, last = 0, live = false, lastDay = -1;
  eye.copy(goal.pos); camera.position.copy(eye);
  const MOUTH = 30, clampZ = z => Math.min(MOUTH, Math.max(-depth + 4, z));
  const leave = () => { if (atWhole) { atWhole = false; onWhole(false); } };
  const home = () => { goal = whole(); if (!atWhole) { atWhole = true; onWhole(true); } };

  const names = new Map(), lines = new Map(), sizes = new Map();
  let dayTags = [];
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const ratio = pace.sharpness * pixelsFor(phone, 2);
    finish.size(w, h, ratio); pixel.value = ratio;
    sizes.clear(); for (const node of names.values()) node.hidden = false;
    camera.aspect = w / h; camera.fov = w < h ? 66 : outside() ? 46 : 52; camera.updateProjectionMatrix();
    const tall = Math.tan(camera.fov * Math.PI / 360);
    uniforms.uPx.value = tall / (h / 2); uniforms.uPoint.value = h * ratio / 2 / tall;
    if (atWhole) goal = whole();
    dirty = true;
  }

  function setWindow(today) {
    for (const old of dayTags) old.node.remove();
    dayTags = [0, 7, 14, 21, 28].map(age => {
      const day = new Date(Date.parse(`${today}T00:00:00Z`) - age * 86400000).toISOString().slice(0, 10);
      const node = document.createElement("em"); node.textContent = age ? dateText(day) : "Today"; if (!age) node.dataset.today = "";
      labels.append(node);
      return { age, node };
    });
    dirty = true;
  }

  function setStories(stories) {
    entries = stories.flatMap(story => story.items.map((item, index) => {
      const at = placeItem(item);
      return { story, item, lead: index === 0, at: V(at.x, at.y, at.z), size: orbSize(item) * (index ? 0.8 : 1) };
    }));
    const perDay = new Array(WINDOW_DAYS).fill(0);
    for (const entry of entries) if (!entry.item.live) perDay[Math.min(WINDOW_DAYS - 1, entry.item.age)]++;
    paintRings(perDay); paintStreams(laneLoudness(entries.map(entry => entry.item)));
    makeRoom(entries.length);
    const tint = orbs.geometry.getAttribute("tint"), around = halos.geometry, joined = threads.geometry, line = joined.getAttribute("position");
    entries.forEach((entry, i) => {
      orbs.setMatrixAt(i, matrix.makeScale(entry.size, entry.size, entry.size).setPosition(entry.at));
      color.set(LANE.get(entry.item.source).color); tint.setXYZ(i, color.r, color.g, color.b);
      around.getAttribute("position").setXYZ(i, entry.at.x, entry.at.y, entry.at.z); around.getAttribute("tint").setXYZ(i, color.r, color.g, color.b);
    });
    let drawn = 0;
    for (const story of stories) {
      const group = entries.filter(entry => entry.story === story);
      for (const entry of group.slice(1)) {
        const points = new T.CatmullRomCurve3([group[0].at, group[0].at.clone().add(entry.at).multiplyScalar(0.36), entry.at]).getPoints(CURVE);
        entry.thread = drawn;
        for (let i = 0; i < CURVE; i++) { line.setXYZ(drawn++, points[i].x, points[i].y, points[i].z); line.setXYZ(drawn++, points[i + 1].x, points[i + 1].y, points[i + 1].z); }
      }
    }
    orbs.count = entries.length; around.setDrawRange(0, entries.length); joined.setDrawRange(0, drawn);
    for (const changed of [orbs.instanceMatrix, tint, around.getAttribute("position"), around.getAttribute("tint"), line]) changed.needsUpdate = true;
    buildLabels(stories);
    paintMood();
  }

  function buildLabels(stories) {
    for (const node of [...names.values(), ...lines.values()]) node.remove();
    names.clear(); lines.clear(); sizes.clear();
    for (const story of stories.slice(0, phone ? 5 : 12)) {
      const node = document.createElement("span"), words = document.createElement("b"), title = document.createElement("bdi");
      title.textContent = story.title; words.append(title);
      node.style.setProperty("--source", LANE.get(story.items[0].source).color);
      node.append(words);
      words.addEventListener("click", () => onPick(entries.find(entry => entry.lead && entry.story === story) ?? null));
      // The lines lie under every name, so a line never crosses a name's words.
      const line = document.createElement("i"); line.style.setProperty("--source", LANE.get(story.items[0].source).color); line.hidden = true;
      labels.prepend(line); labels.append(node); names.set(story.id, node); lines.set(story.id, line);
    }
  }
  function paintMood() {
    const mood = orbs.geometry.getAttribute("mood"), glow = halos.geometry.getAttribute("glow"), lit = threads.geometry.getAttribute("lit");
    entries.forEach((entry, i) => {
      const mine = entry.story.id === selected, shown = selected === null || mine ? 1 : 0.42;
      mood.setXYZ(i, mine ? 1 : 0, (i * 0.618) % 1, shown);
      glow.setXY(i, entry.size * 5.2, (0.1 + 0.16 * (entry.item.heat ?? 18) / 100) * (mine ? 2.2 : shown === 1 ? 1 : 0.3));
      if (entry.thread !== undefined) for (let k = 0; k < CURVE * 2; k++) lit.setX(entry.thread + k, selected === null ? 0.2 : mine ? 0.9 : 0.07);
    });
    mood.needsUpdate = glow.needsUpdate = lit.needsUpdate = true;
    dirty = true;
  }

  const onScreen = point => { spot.copy(point).project(camera); return { x: (spot.x + 1) / 2 * canvas.clientWidth, y: (1 - spot.y) / 2 * canvas.clientHeight, ahead: spot.z < 1 }; };
  const sizeOn = (entry, away) => entry.size * uniforms.uGrow.value / away / uniforms.uPx.value;
  function placeLabels() {
    const w = canvas.clientWidth, h = canvas.clientHeight, rows = atWhole && outside();
    const left = panel.left + 8, right = w - panel.right - 8, top = panel.top + 4, bottom = h - panel.bottom - 4;
    /** The dates under their rings, none under a name. */
    const dates = boxes => {
      for (const tag of dayTags) {
        const at = onScreen(spot.set(0, -WALL - 0.4, -tag.age * DAY_DEPTH));
        const show = at.ahead && at.x > left + 30 && at.x < right - 30 && at.y > top && at.y < bottom - 20 && !boxes.some(box => at.x + 34 > box.x && at.x - 34 < box.x + box.w && at.y + 24 > box.y && at.y + 4 < box.y + box.h);
        tag.node.hidden = !show;
        if (show) tag.node.style.transform = `translate(${at.x.toFixed(1)}px,${(at.y + 6).toFixed(1)}px) translateX(-50%)`;
      }
    };
    const order = [...names].sort(([a], [b]) => (b === selected) - (a === selected)), found = new Map();
    for (const [id, node] of order) {
      const entry = entries.find(e => e.lead && e.story.id === id), at = onScreen(entry.at), away = camera.position.distanceTo(entry.at);
      // Names are as large as the owner's text size and screen make them.
      if (!sizes.has(id) && node.offsetWidth) sizes.set(id, { w: node.offsetWidth, h: node.offsetHeight });
      found.set(id, { node, line: lines.get(id), at, away, reach: sizeOn(entry, away), z: entry.at.z, ...(sizes.get(id) ?? { w: 190, h: 44 }) });
    }
    if (rows && strip()) {
      // A strip on a phone has no room for names: the list under it holds them.
      for (const { node, line } of found.values()) node.hidden = line.hidden = true;
      dates([]); return;
    }
    if (rows) {
      // The whole month: names in rows above and below the tunnel, a line from each to its orb.
      let high = Infinity, low = -Infinity;
      for (const point of HULL) { const at = onScreen(point); high = Math.min(high, at.y); low = Math.max(low, at.y); }
      const seats = seatNames([...found].filter(([, name]) => name.at.ahead && name.at.x > left && name.at.x < right).map(([id, name]) =>
        ({ id, x: name.at.x, up: name.at.y < onScreen(spot.set(0, 0, name.z)).y, wide: name.w, high: name.h })), { left, right, top, bottom, above: high - 16, below: low + 34 });
      for (const [id, name] of found) {
        const seat = seats.get(id);
        name.node.hidden = name.line.hidden = !seat;
        if (!seat) continue;
        const fromY = seat.up ? seat.y + name.h : seat.y, toY = name.at.y + (seat.up ? -1 : 1) * (name.reach + 3), dx = name.at.x - seat.x, dy = toY - fromY;
        name.node.dataset.side = seat.up ? "up" : "down";
        name.node.style.transform = `translate(${seat.x.toFixed(1)}px,${seat.y.toFixed(1)}px) translateX(-50%)`;
        name.node.style.opacity = "1";
        name.line.style.width = `${Math.hypot(dx, dy).toFixed(1)}px`;
        name.line.style.transform = `translate(${seat.x.toFixed(1)}px,${fromY.toFixed(1)}px) rotate(${Math.atan2(dy, dx).toFixed(4)}rad)`;
      }
      dates([]);
      return;
    }
    const taken = [];
    for (const [id, name] of found) {
      const { at, away } = name, drop = name.reach + 8, box = { x: at.x - name.w / 2 - 4, y: at.y + drop, w: name.w + 8, h: name.h + 4 };
      // A name stays in the part of the screen the lists leave free: none slides under a list.
      const show = at.ahead && away < 120 && box.x >= left && box.x + box.w <= right && at.y > top + 6 && box.y + box.h <= Math.min(bottom, h - 50) && (selected === null || id === selected) &&
        !taken.some(t => box.x < t.x + t.w && t.x < box.x + box.w && box.y < t.y + t.h && t.y < box.y + box.h);
      name.node.hidden = !show; name.line.hidden = true;
      if (!show) continue;
      taken.push(box);
      name.node.dataset.side = "under";
      name.node.style.transform = `translate(${at.x.toFixed(1)}px,${(at.y + drop).toFixed(1)}px) translateX(-50%)`;
      name.node.style.opacity = String(Math.min(1, Math.max(0.35, 1.5 - away / 80)));
    }
    dates(taken);
  }

  /** Move to a story, or back to the whole month with null. */
  function focus(id, { instant = false } = {}) {
    selected = id;
    const entry = entries.find(e => e.lead && e.story.id === id);
    if (entry) {
      leave();
      const inward = V(-entry.at.x, -entry.at.y, 0).multiplyScalar(0.42);
      goal = { pos: entry.at.clone().add(inward).add(V(0, 0.6, 8.5 + entry.size * 2)), look: entry.at.clone().add(inward.multiplyScalar(0.28)) };
    } else home();
    yaw = pitch = 0;
    if (instant) { eye.copy(goal.pos); look.copy(goal.look); shift.set = false; }
    paintMood();
  }
  function goToDay(age) {
    selected = null; leave();
    goal = { pos: V(0, 1.2, clampZ(-age * DAY_DEPTH + 13)), look: V(0, 0, -age * DAY_DEPTH - 22) };
    yaw = pitch = 0;
    paintMood();
  }

  const turned = V(), UP = V(0, 1, 0), aside = V();
  function draw(now, moving, level) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    const ease = moving ? 1 - Math.exp(-dt * 2.1) : 1, rows = atWhole && outside();
    eye.lerp(goal.pos, ease); look.lerp(goal.look, ease);
    if (moving) uniforms.uTime.value += dt;
    uniforms.uVoice.value += (level - uniforms.uVoice.value) * (moving ? 0.25 : 1);
    // From outside the orbs are far away, so they are drawn larger there.
    uniforms.uGrow.value += ((rows ? 2.4 : 1) - uniforms.uGrow.value) * ease;
    if (finish.bloom) finish.bloom.strength = 0.5 + uniforms.uVoice.value * 0.4;
    // What is seen sits in the middle of the part of the screen the lists leave free.
    const w = canvas.clientWidth, h = canvas.clientHeight, wantX = (panel.right - panel.left) / 2, wantY = (panel.bottom - panel.top) / 2;
    if (!shift.set) { shift.x = wantX; shift.y = wantY; shift.set = true; } else { shift.x += (wantX - shift.x) * ease; shift.y += (wantY - shift.y) * ease; }
    camera.setViewOffset(w, h, shift.x, shift.y, w, h);
    if (rows) {
      // Looking around from outside is walking around the tunnel. Left alone, it sways a little.
      const time = uniforms.uTime.value, sway = drag ? 0 : 1;
      turned.copy(eye).sub(look).applyAxisAngle(UP, -yaw + sway * 0.05 * Math.sin(time * 0.13));
      aside.crossVectors(UP, turned).normalize(); turned.applyAxisAngle(aside, -pitch * 0.6 + sway * 0.018 * Math.sin(time * 0.09));
      camera.position.copy(look).add(turned); camera.up.copy(UP); camera.lookAt(look);
    } else { camera.position.copy(eye); camera.lookAt(look); camera.rotateY(yaw); camera.rotateX(pitch); }
    camera.updateMatrixWorld();
    if (phone) finishShaders(scene);
    finish.render();
    placeLabels();
    const day = Math.min(WINDOW_DAYS - 1, Math.max(0, Math.round((8 - eye.z) / DAY_DEPTH)));
    if (day !== lastDay) { lastDay = day; onDay(day); }
  }
  let motion = () => true, voice = () => 0;
  const pace = createViewPace(() => resize());
  // On a phone the dust hangs still: only a journey is drawn.
  const easing = () => eye.distanceTo(goal.pos) + look.distanceTo(goal.look) > 0.02;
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
      const at = onScreen(entry.at);
      if (!at.ahead) continue;
      const away = camera.position.distanceTo(entry.at), gap = Math.hypot(at.x - x, at.y - y);
      if (gap < Math.max(18, sizeOn(entry, away) + 6) && (!best || away < best.away)) best = { entry, away };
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
    if (atWhole && outside()) {
      // From outside, the wheel goes in at today. There is nothing further out to turn it to.
      if (step <= 0) return;
      leave(); goal = { pos: V(0, 1.2, 13), look: V(0, 0, -22) }; yaw = pitch = 0;
    } else if (step < 0 && outside() && goal.pos.z >= MOUTH - 0.01) {
      // Backing out through the mouth of the tunnel is the way back to the whole month.
      onPick(null); dirty = true; return;
    }
    // The eye and what it looks at move together: an eye stopped at an end never turns round.
    const z = clampZ(goal.pos.z - step), by = z - goal.pos.z;
    goal = { pos: goal.pos.clone().setZ(z), look: goal.look.clone().setZ(goal.look.z + by) };
    dirty = true;
  }, { signal: stop.signal, passive: false });
  const watcher = new ResizeObserver(resize); watcher.observe(canvas);
  resize(); paintRings(new Array(WINDOW_DAYS).fill(0)); setStories([]);
  goal = whole(); eye.copy(goal.pos); look.copy(goal.look);
  await finish.ready();

  return Object.freeze({
    setStories, setWindow, focus, goToDay, resize,
    /** The room the lists take at each edge, so the tunnel lies in what is left. */
    setPanels(next) { if (Object.keys(panel).every(side => next[side] === panel[side])) return; panel = { ...next }; if (atWhole) goal = whole(); dirty = true; },
    get whole() { return atWhole; },
    start(options) { ({ motion, voice } = options); if (live) return; live = true; dirty = true; last = performance.now(); frame = requestAnimationFrame(loop); },
    stop() { live = false; cancelAnimationFrame(frame); },
    renderOnce() { draw(performance.now(), false, voice()); },
    screenOf(id) { const e = entries.find(x => x.lead && x.story.id === id), at = onScreen(e.at); return { x: at.x, y: at.y }; },
    dispose() { live = false; cancelAnimationFrame(frame); stop.abort(); watcher.disconnect(); for (const node of [...names.values(), ...lines.values(), ...dayTags.map(tag => tag.node)]) node.remove(); band?.letGo(); finish.dispose(); renderer.dispose(); },
  });
}
