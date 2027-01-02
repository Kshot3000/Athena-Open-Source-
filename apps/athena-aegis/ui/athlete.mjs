/**
 * ATHLETE-1: the person who shows a move, as a statue that came alive. A real
 * body (release/athlete.py, MakeHuman, CC0) takes the pose of the joints that
 * workout-figure.mjs works out; the muscles at work are gold leaf on the marble.
 * One small WebGL canvas out of sight draws everybody, and the picture is laid
 * into the plain canvas that asked for it. Where that can't be had, the caller
 * draws the flat figure as before.
 */
const SIDE = -.44, FRONT = -Math.PI / 2 + .12, PITCH = .16, MOST = 2048;
/** Which muscle groups of the file a word in `uses` lights. */
const USES = { legs: ["quads", "hams", "calves"], thighs: ["quads"], hamstrings: ["hams"], calves: ["calves"], hips: ["seat"], arms: ["arms"], shoulders: ["shoulders"], chest: ["chest"], core: ["core"], back: ["back"], side: ["side"], neck: ["neck"] };
/** The muscle groups of the file that the words light. */
export const musclesOf = uses => uses.flatMap(word => USES[word] ?? []);

const VERTEX = `
attribute vec3 place, normal; attribute vec4 bones, share; attribute float hollow, gold, hair;
uniform vec4 rows[63]; uniform vec3 low, size; uniform vec4 view; uniform vec2 room; uniform vec4 turn; uniform float mirror;
varying vec3 vn, vr; varying vec3 vm;
vec3 by(float b, vec4 p) { int i = int(b + .5) * 3; return vec3(dot(rows[i], p), dot(rows[i + 1], p), dot(rows[i + 2], p)); }
void main() {
  vec4 p = vec4(low + place * size, 1.); vec4 n = vec4(normal, 0.); vec4 w = share / (share.x + share.y + share.z + share.w);
  vec3 q = by(bones.x, p) * w.x + by(bones.y, p) * w.y + by(bones.z, p) * w.z + by(bones.w, p) * w.w, m = by(bones.x, n) * w.x + by(bones.y, n) * w.y + by(bones.z, n) * w.z + by(bones.w, n) * w.w;
  q = vec3(q.x * turn.x + q.z * turn.y, q.y, -q.x * turn.y + q.z * turn.x); m = vec3(m.x * turn.x + m.z * turn.y, m.y, -m.x * turn.y + m.z * turn.x);
  q = vec3(q.x, q.y * turn.z - q.z * turn.w, q.y * turn.w + q.z * turn.z); m = vec3(m.x, m.y * turn.z - m.z * turn.w, m.y * turn.w + m.z * turn.z);
  vn = vec3(m.x * mirror, m.yz); vr = p.xyz; vm = vec3(gold, hollow, hair);
  vec2 at = vec2(view.x + q.x * view.z * mirror, view.y - q.y * view.w); gl_Position = vec4(at.x / room.x * 2. - 1., 1. - at.y / room.y * 2., -q.z * .3, 1.);
}`;
const PIXEL = `#extension GL_OES_standard_derivatives : enable
precision highp float;
varying vec3 vn, vr, vm; uniform float alpha; uniform vec2 hem; uniform float grain;
float hash(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float lock(vec3 p) { vec3 i = floor(p - .5), f = p - i; float near = 9., turn = 0.; for (int k = 0; k < 8; k++) { vec3 o = vec3(mod(float(k), 2.), mod(floor(float(k) / 2.), 2.), floor(float(k) / 4.)), c = o + .25 + .5 * vec3(hash(i + o), hash(i + o + 7.), hash(i + o + 13.)), d = f - c; float l = length(d); if (l < near) { near = l; turn = atan(d.y, d.x + d.z); } } return 1. - smoothstep(0., .95, near) + .16 * sin(near * 11. + turn); }
vec3 around(vec3 r) { // what a polished thing sees here: night, a warm window at the left, a cold one at the right
  vec3 c = mix(vec3(.05, .09, .22), vec3(.34, .46, .78), smoothstep(-.5, .9, r.y));
  c += vec3(1.7, 1.35, .95) * smoothstep(.62, .96, dot(r, normalize(vec3(-.62, .62, .48)))); c += vec3(.35, .62, 1.15) * smoothstep(.55, .95, dot(r, normalize(vec3(.88, .18, .25)))); return c;
}
void main() {
  vec3 n = normalize(vn), eye = vec3(0., 0., 1.); if (n.z < 0.) n = normalize(vec3(n.xy, -n.z * .2)); float hollow = vm.y;
  // Short curls: every lock is a small round rise with a groove about it.
  float band = 0.; if (vm.z > .02) {
    float curl = smoothstep(.2, .8, vm.z), rise = lock(vr * 46.) * .0062; vec2 way = vec2(dFdx(rise), dFdy(rise)) * grain; float line = vr.y - 1.686 - (vr.x - .03) * .25; band = curl * smoothstep(.0095, .0070, abs(line));
    way *= curl * (1. - band) / max(1., length(way) * .8); n = normalize(n - vec3(way, 0.)); hollow = mix(hollow, .78 - rise * 62., curl * (1. - band));
  }
  float face = max(n.z, 0.), rim = pow(1. - face, 2.6);
  float vein = noise(vr * vec3(6., 3.4, 6.) + noise(vr * 9.) * 1.5); vein = smoothstep(.16, 0., abs(vein - .5)) * smoothstep(.45, .8, noise(vr * 3. + 9.)); float cloud = noise(vr * 5. + 3.);
  float shorts = smoothstep(hem.x - .002, hem.x + .002, vr.y) * (1. - smoothstep(hem.y - .002, hem.y + .002, vr.y)) * step(abs(vr.z), .27), edge = shorts * (1. - smoothstep(.006, .010, min(abs(vr.y - hem.x), abs(vr.y - hem.y) - .006)));
  float leaf = smoothstep(.34, .58, vm.x + (noise(vr * 46.) - .5) * .16); leaf = max(max(leaf, edge), band);
  vec3 stone = mix(vec3(.80, .82, .87), vec3(.95, .94, .93), cloud); stone = mix(stone, vec3(.50, .56, .70), vein * .38); stone = mix(stone, vec3(.035, .13, .46), shorts);
  float ao = mix(1.16, .26, smoothstep(.34, .80, hollow));
  vec3 key = normalize(vec3(-.55, .68, .50)), side = normalize(vec3(.90, .12, .20)); float k = clamp((dot(n, key) + .10) / 1.10, 0., 1.), s = clamp(dot(n, side), 0., 1.);
  vec3 light = vec3(1.22, 1.06, .84) * k * sqrt(k) * 1.02 + vec3(.14, .36, .95) * s * s * .62 + mix(vec3(.050, .080, .21), vec3(.13, .18, .34), n.y * .5 + .5);
  vec3 r = reflect(-eye, n), c = stone * light * ao + around(r) * (mix(.035, .15, shorts) + rim * .10) * ao + vec3(.26, .54, 1.10) * rim * (.20 + .45 * smoothstep(-.3, .8, n.x));
  float rough = noise(vr * 90.) - .5; vec3 g = normalize(n + rough * .10), gr = reflect(-eye, g); float t = dot(gr, key) * .5 + .5; vec3 metal = mix(vec3(.20, .075, .012), vec3(.70, .36, .07), smoothstep(.10, .52, t)); metal = mix(metal, vec3(1.0, .70, .26), smoothstep(.45, .80, t)); metal = mix(metal, vec3(1.25, 1.10, .74), smoothstep(.80, .97, t));
  metal *= mix(1., ao, .7); metal += vec3(.30, .55, 1.) * smoothstep(.55, .95, dot(gr, side)) * .45 + vec3(1., .62, .22) * rim * .5;
  c = mix(c, metal, leaf); c = c / (1. + max(max(c.r, max(c.g, c.b)) - .82, 0.)); gl_FragColor = vec4(pow(clamp(c, 0., 1.), vec3(.92)) * alpha, alpha);
}`;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }, mid = (a, b, t = .5) => a.map((x, i) => x + (b[i] - x) * t);
const times = (A, B) => { const M = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]; return M; };
const on = (M, p) => [M[0] * p[0] + M[1] * p[1] + M[2] * p[2], M[3] * p[0] + M[4] * p[1] + M[5] * p[2], M[6] * p[0] + M[7] * p[1] + M[8] * p[2]], SAME = [1, 0, 0, 0, 1, 0, 0, 0, 1];
/** The shortest turn from one direction to another; straight back goes round `axis`. */
function swing(from, to, axis = [0, 0, 1]) {
  const a = unit(from), b = unit(to), c = dot(a, b); let v = cross(a, b), s = Math.hypot(...v); if (s < 1e-5) { if (c > 0) return SAME; v = axis; s = 1; }
  const [x, y, z] = v.map(q => q / s), S = s < 1 && c > -1 ? s : 0, C = c, t = 1 - C; return [t * x * x + C, t * x * y - S * z, t * x * z + S * y, t * x * y + S * z, t * y * y + C, t * y * z - S * x, t * x * z - S * y, t * y * z + S * x, t * z * z + C];
}
/** What a bone does to the body at rest: turned by R, as long as it has to be, from its old start to its new one. */
function carry(R, from, to, was, now) {
  const d = sub(was, from), long = Math.hypot(...d) || 1, k = Math.min(1.3, Math.max(.75, Math.hypot(...sub(now, to)) / long)), u = unit(d), S = [0, 1, 2].flatMap(i => [0, 1, 2].map(j => (i === j ? 1 : 0) + (k - 1) * u[i] * u[j])), M = times(R, S), at = on(M, from), t = sub(to, at);
  return [M[0], M[1], M[2], t[0], M[3], M[4], M[5], t[1], M[6], M[7], M[8], t[2]];
}
/**
 * The rows of every bone's matrix for the joints of a pose.
 * @param joints from jointsOf: flat places [along, up]  @param front whether `along` is to the side
 */
export function poseBody(J, joints, { front = false, kneel = false } = {}) {
  const spot = ([x, y], z = 0) => front ? [0, y, -x] : [x, y, z], out = {}, at = joints, hips = spot(at.hip), neck = spot(at.neck), belly = spot(at.belly), head = spot(at.head);
  // The hip bones sit a little over the legs' turning point, and the neck of the drawing is where the collar bones meet.
  const wide = { hip: J.hipR[2], shoulder: J.shoulderR[2] - .012 }, spine = mid(mid(hips, belly), mid(belly, neck), .5);
  const Rb = swing(sub(J.belly, J.hips), sub(spine, hips), [0, 0, 1]), Rc = times(swing(on(Rb, sub(J.neck, J.belly)), sub(neck, spine)), Rb), low = on(Rb, [0, -.04, 0]), hipsAt = hips;
  const seat = ["a", "b"].map(name => at.limbs[name]).reduce((sum, l) => sum + (Math.atan2(l.knee[0] - l.hip[0], l.hip[1] - l.knee[1])), 0) / 2, tip = front ? 0 : Math.max(-.3, Math.min(.55, seat * .22)), cs = Math.cos(tip), sn = Math.sin(tip), Rh = times([cs, -sn, 0, sn, cs, 0, 0, 0, 1], Rb);
  out.hips = carry(Rh, J.hips, hipsAt, J.belly, [...hipsAt.map((x, i) => x + (J.belly[i] - J.hips[i]))]); out.belly = carry(Rb, J.hips, hips, J.belly, spine); out.chest = carry(Rc, J.belly, spine, J.neck, neck);
  const reach = unit(sub(head, neck)), Rn = times(swing(on(Rc, sub(J.head, J.neck)), reach.map((x, i) => x * .9 + on(Rc, [0, .1, 0])[i])), Rc), base = on(Rn, sub(J.head, J.neck)).map((x, i) => x + neck[i]), Rk = times(swing(on(Rc, [0, 1, 0]), reach), Rc); out.neck = carry(Rn, J.neck, neck, J.head, base); out.head = carry(Rk, J.head, base, J.crown, on(Rk, sub(J.crown, J.head)).map((x, i) => x + base[i]));
  for (const [side, name, sign] of front ? [["L", "a", -1], ["R", "b", 1]] : [["R", "a", 1], ["L", "b", -1]]) {
    const l = at.limbs[name], z = front ? 0 : sign, shoulder = spot(l.shoulder, z * wide.shoulder), elbow = spot(l.elbow, z * (wide.shoulder + .03)), hand = spot(l.hand, z * wide.shoulder), hip = spot(l.hip, z * wide.hip), knee = spot(l.knee, z * (wide.hip + .01)), foot = spot(l.foot, z * (wide.hip + .01)), toe = spot(l.toe, z * (wide.hip + .03));
    if (front) {
      // Flat joints can't say what comes towards us: the thighs of somebody who sits, and an arm before the chest.
      const short = Math.hypot(knee[1] - hip[1], knee[2] - hip[2]); if (short < .2) { const out1 = Math.sqrt(.43 * .43 - short * short); knee[0] = out1; foot[0] = out1 - .02; toe[0] += out1; }
      const inside = ([, y, z]) => Math.max(0, Math.min(1, (.27 - Math.abs(z - neck[2] * .5)) / .14)) * Math.max(0, Math.min(1, (neck[1] + .02 - y) / .08)) * (y > hips[1] - .05 ? 1 : 0); hand[0] += .17 * inside(hand); elbow[0] += .17 * inside(elbow) * (Math.abs(elbow[2]) < .2 ? 1 : .4);
    }
    // The collar bone goes up with an arm that is lifted, and takes the shoulder with it.
    const C = J["collar" + side], own0 = sub(J["shoulder" + side], C), root = on(Rc, sub(C, J.neck)).map((q, i) => q + neck[i]), arm = unit(sub(elbow, shoulder)), high = Math.max(0, dot(arm, on(Rc, [0, 1, 0])) + .35) * .085, up = on(Rc, [0, high, 0]), front1 = Math.max(0, dot(arm, on(Rc, [1, 0, 0]))) * .035, out1 = on(Rc, [front1, 0, 0]);
    for (let i = 0; i < 3; i++) shoulder[i] += up[i] * .75 + out1[i]; out["collar" + side] = carry(times(swing(on(Rc, own0), sub(shoulder, root), [1, 0, 0]), Rc), C, root, J["shoulder" + side], shoulder);
    const Ru = times(swing(on(Rc, sub(J["elbow" + side], J["shoulder" + side])), sub(elbow, shoulder), [0, 0, 1]), Rc), Rf = times(swing(on(Ru, sub(J["wrist" + side], J["elbow" + side])), sub(hand, elbow), [0, 0, 1]), Ru); out["upper" + side] = carry(Ru, J["shoulder" + side], shoulder, J["elbow" + side], elbow); out["fore" + side] = carry(Rf, J["elbow" + side], elbow, J["wrist" + side], hand);
    // A hand goes on where the arm points; on the floor it lies flat.
    const own = sub(J["finger" + side], J["wrist" + side]), far = Math.hypot(...own), way = unit(sub(hand, elbow)); let to = way, palm = null; if (hand[1] + way[1] * far * .8 < .03) { const flat = Math.hypot(way[0], way[2]) > .15 ? unit([way[0], 0, way[2]]) : [1, 0, 0]; to = unit([flat[0], (.02 - Math.max(.02, hand[1])) / far, flat[2]]); palm = true; }
    let Rw = times(swing(on(Rf, own), to, [0, 0, 1]), Rf); if (palm) { const back = on(Rw, unit(cross(own, [0, 0, 1]))), want = back[1] < 0 ? [0, -1, 0] : [0, 1, 0]; Rw = times(swing(back, want), Rw); } out["hand" + side] = carry(Rw, J["wrist" + side], palm ? [hand[0], Math.max(hand[1], .035), hand[2]] : hand, J["finger" + side], on(Rw, own).map((x, i) => x + hand[i]));
    const Rt = times(swing(on(Rh, sub(J["knee" + side], J["hip" + side])), sub(knee, hip), [0, 0, 1]), Rh), Rs = times(swing(on(Rt, sub(J["ankle" + side], J["knee" + side])), sub(foot, knee), [0, 0, 1]), Rt); out["thigh" + side] = carry(Rt, J["hip" + side], hip, J["knee" + side], knee); out["shin" + side] = carry(Rs, J["knee" + side], knee, J["ankle" + side], foot);
    const sole = sub(J["tip" + side], J["ankle" + side]), aim = front ? [sole[0], sole[1], sole[2] + sign * .05] : kneel && foot[1] < .12 && knee[1] < .12 ? [-1, 0, 0] : sub(toe, foot), k = Math.hypot(...sole) / (Math.hypot(...aim) || 1), end = aim.map(x => x * k), least = -Math.max(.0, foot[1] - .012); if (end[1] < least) { const flat = Math.sqrt(Math.max(1e-4, dot(sole, sole) - least * least)) / (Math.hypot(end[0], end[2]) || 1); end[0] *= flat; end[2] *= flat; end[1] = least; }
    const start = swing(sole, end, [0, 0, 1]); out["foot" + side] = carry(start, J["ankle" + side], foot, J["tip" + side], end.map((x, i) => x + foot[i])); out["toes" + side] = out["foot" + side];
  }
  return out;
}

let body = null, asked = null, gl = null, canvas = null, program = null, where = null, gold = null, lit = "-", lost = false;
/** Loads the body once. Answers whether there is one to draw. */
export function readyAthlete(window = globalThis) {
  return asked ??= (async () => {
    try {
      if (!window.document?.createElement || !window.fetch || !window.WebGLRenderingContext) return false;
      const data = await (await window.fetch(new URL("./assets/athlete.bin", import.meta.url))).arrayBuffer(), long = new DataView(data).getUint32(0, true), about = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, long)));
      about.data = data; about.start = 4 + long; if (!open(window, about)) return false; body = about; return true;
    } catch { return false; }
  })();
}
function open(window, about) {
  canvas ??= window.document.createElement("canvas"); gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "low-power" }); if (!gl?.getExtension("OES_standard_derivatives")) return false;
  canvas.addEventListener("webglcontextlost", event => { event.preventDefault(); lost = true; }); canvas.addEventListener("webglcontextrestored", () => { lost = !make(about); });
  return make(about);
}
function make(about) {
  const shader = (kind, text) => { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); return s; };
  program = gl.createProgram(); gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(program, shader(gl.FRAGMENT_SHADER, PIXEL)); gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false; gl.useProgram(program);
  const n = about.vertices, { data, start } = about; where = name => gl.getUniformLocation(program, name); const at = { normal: n * 6, bones: n * 9, share: n * 13, hollow: n * 17, what: n * 18, how: n * 19, hair: n * 20 }, buffer = (kind, array) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, array, gl.STATIC_DRAW); return b; };
  const give = (name, size, type, sure) => { const a = gl.getAttribLocation(program, name); if (a < 0) return; gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, size, type, sure, 0, 0); };
  buffer(gl.ARRAY_BUFFER, new Uint16Array(data.slice(start, start + n * 6))); give("place", 3, gl.UNSIGNED_SHORT, true); buffer(gl.ARRAY_BUFFER, new Int8Array(data, start + at.normal, n * 3)); give("normal", 3, gl.BYTE, true); buffer(gl.ARRAY_BUFFER, new Uint8Array(data, start + at.bones, n * 4)); give("bones", 4, gl.UNSIGNED_BYTE, false);
  buffer(gl.ARRAY_BUFFER, new Uint8Array(data, start + at.share, n * 4)); give("share", 4, gl.UNSIGNED_BYTE, true); buffer(gl.ARRAY_BUFFER, new Uint8Array(data, start + at.hollow, n)); give("hollow", 1, gl.UNSIGNED_BYTE, true); buffer(gl.ARRAY_BUFFER, new Uint8Array(data, start + at.hair, n)); give("hair", 1, gl.UNSIGNED_BYTE, true);
  about.what = new Uint8Array(data, start + at.what, n); about.how = new Uint8Array(data, start + at.how, n); gold = buffer(gl.ARRAY_BUFFER, new Uint8Array(n)); give("gold", 1, gl.UNSIGNED_BYTE, true); lit = "";
  const from = start + n * 21 + n % 2; buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(data.slice(from, from + about.triangles * 6))); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
  gl.uniform3fv(where("low"), about.low); gl.uniform3fv(where("size"), about.high.map((h, i) => h - about.low[i])); gl.uniform2f(where("hem"), about.joints.hipR[1] - .13, about.joints.hips[1] + .075);
  const names = {}; for (const name of ["rows", "view", "room", "turn", "mirror", "alpha", "grain"]) names[name] = where(name); about.names = names; return true;
}
const turnOf = view => view.turn ?? (view.front ? FRONT : SIDE);
/** Lets the memory of the hidden canvas go when nobody is shown. */
export function restAthlete() { if (canvas) canvas.width = canvas.height = 1; }
/** A chair where the sitting moves sit: blue seat, golden legs. Flat pieces in the plain canvas, the far ones first. @returns false without the athlete */
export function drawSeat(c, view, alpha = 1) {
  if (!body || lost) return false; const turn = turnOf(view), [ct, st, cp, sp] = [Math.cos(turn), Math.sin(turn), Math.cos(PITCH), Math.sin(PITCH)];
  const see = ([x, y, z]) => { const a = x * ct + z * st, b = z * ct - x * st; return [view.x + a * view.scale, view.floor - (y * cp - b * sp) * view.scale, y * sp + b * cp]; };
  const gold = [214, 150, 52], blue = [38, 84, 186], pieces = []; const box = (x0, x1, y0, y1, z0, z1, tone, lean = 0) => pieces.push({ tone, spots: [0, 1, 2, 3, 4, 5, 6, 7].map(i => see([(i & 1 ? x1 : x0) + (i & 2 ? 0 : lean), i & 2 ? y1 : y0, i & 4 ? z1 : z0])) });
  for (const z of [-.2, .165]) { box(-.35, -.315, 0, .42, z, z + .035, gold, -.05); box(.115, .15, 0, .42, z, z + .035, gold, .04); box(-.385, -.35, .44, 1, z, z + .035, gold, .03); }
  box(-.36, .16, .405, .445, -.215, .215, blue); box(-.385, -.355, .86, .99, -.17, .17, blue); box(-.38, -.355, .66, .71, -.17, .17, gold);
  const depth = piece => piece.spots.reduce((sum, p) => sum + p[2], 0); pieces.sort((a, b) => depth(a) - depth(b)); c.save(); c.globalAlpha *= alpha; c.lineJoin = "round"; c.lineWidth = Math.max(.6, view.scale * .006);
  for (const { spots, tone } of pieces) for (const [ids, light, round = -1] of [[[2, 3, 7, 6], 1.25, 1], [[1, 3, 7, 5], .95], [[0, 4, 6, 2], .6], [[4, 5, 7, 6], .8], [[0, 2, 3, 1], .45]]) {
    const q = ids.map(i => spots[i]), area = q.reduce((sum, a, i) => { const b = q[(i + 1) % 4]; return sum + a[0] * b[1] - b[0] * a[1]; }, 0); if (area * round <= 0) continue;
    const face = c.createLinearGradient(0, Math.min(...q.map(a => a[1])), 0, Math.max(...q.map(a => a[1])) + 1); face.addColorStop(0, `rgb(${tone.map(v => Math.min(255, Math.round(v * light * 1.18))).join(" ")})`); face.addColorStop(1, `rgb(${tone.map(v => Math.round(v * light * .78)).join(" ")})`);
    c.beginPath(); q.forEach((a, i) => i ? c.lineTo(a[0], a[1]) : c.moveTo(a[0], a[1])); c.closePath(); c.fillStyle = face; c.fill(); if (tone === blue) { c.strokeStyle = "rgb(236 188 96/.75)"; c.stroke(); }
  }
  c.restore(); return true;
}
/** Draws somebody into `c`. @returns false when it can't, and then nothing was drawn. @param view as for drawFigure, and `turn`: how far round they stand */
export function drawAthlete(c, joints, view, { uses = [], alpha = 1, kneel = false, before = null } = {}) {
  if (!body || lost || !c.getTransform) return false; const m = c.getTransform(), kx = Math.abs(m.a) * view.scale, ky = m.d * view.scale, x = m.a * view.x + m.e, y = m.d * view.floor + m.f, wide = c.canvas.width, high = c.canvas.height; if (m.b || m.c || !(ky > 4)) return false;
  // Only as much as they need: around everything the joints reach.
  const spots = [joints.hip, joints.neck, joints.head, ...Object.values(joints.limbs).flatMap(l => Object.values(l))], way = Math.sign(m.a) || 1, xs = spots.map(([q]) => x + q * kx * way), ys = spots.map(([, q]) => y - q * ky), room = .42 * kx;
  const left = Math.max(0, Math.floor(Math.min(...xs) - room)), right = Math.min(wide, Math.ceil(Math.max(...xs) + room)), top = Math.max(0, Math.floor(Math.min(...ys) - .3 * ky)), foot = Math.min(high, Math.ceil(Math.max(...ys) + .2 * ky)), w = Math.min(MOST, right - left), h = Math.min(MOST, foot - top); if (!(w > 0 && h > 0)) return true;
  if (canvas.width < w || canvas.height < h) { canvas.width = Math.max(canvas.width, w); canvas.height = Math.max(canvas.height, h); }
  const key = uses.join(" "); gl.useProgram(program); if (key !== lit) { lit = key; const use = new Set(musclesOf(uses).map(name => body.muscles.indexOf(name))), all = new Uint8Array(body.vertices); for (let i = 0; i < all.length; i++) if (use.has(body.what[i])) all[i] = body.how[i]; gl.bindBuffer(gl.ARRAY_BUFFER, gold); gl.bufferData(gl.ARRAY_BUFFER, all, gl.DYNAMIC_DRAW); }
  const rows = new Float32Array(63 * 4), fill = (bones, much) => body.bones.forEach((name, i) => bones[name].forEach((x, k) => { rows[i * 12 + k] += x * much; })), { names } = body; let turn = turnOf(view);
  // On the way from one move to the next the body goes from pose to pose, and turns while it does.
  if (before && before.t < 1) { fill(poseBody(body.joints, before.joints, before), 1 - before.t); turn = turnOf(before) + (turn - turnOf(before)) * before.t; } fill(poseBody(body.joints, joints, { front: view.front, kneel }), before ? Math.min(1, before.t) : 1);
  gl.viewport(0, canvas.height - h, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, canvas.height - h, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniform4fv(names.rows, rows); gl.uniform4f(names.view, x - left, y - top, kx, ky); gl.uniform2f(names.room, w, h); gl.uniform4f(names.turn, Math.cos(turn), Math.sin(turn), Math.cos(view.pitch ?? PITCH), Math.sin(view.pitch ?? PITCH)); gl.uniform1f(names.mirror, way); gl.uniform1f(names.alpha, 1); gl.uniform1f(names.grain, ky); gl.drawElements(gl.TRIANGLES, body.triangles * 3, gl.UNSIGNED_SHORT, 0);
  c.save(); c.globalAlpha *= alpha; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(canvas, 0, 0, w, h, left, top, w, h); c.restore(); return true;
}
