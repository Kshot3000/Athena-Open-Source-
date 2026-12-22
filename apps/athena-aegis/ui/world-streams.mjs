// ATHENA-WIND-1: the wind drawn as light. Thousands of points drift with the
// forecast wind and each leaves a fading trail. Their speed on screen follows
// the camera's height, so they show direction and relative strength at any
// zoom; they do not move at the wind's true speed.
import { windAt } from "./world-wind.mjs";

const A = 6_378_137, B = 6_356_752, LIFT = 1.0022, TAIL = 18, GAP = 80;

const VERTEX = `#version 300 es
in vec4 from; in vec4 to; in float speed;
uniform mat4 turn; uniform vec3 eye; uniform vec3 eyeUnit; uniform vec2 size; uniform float width;
out float glow; out float side; out float pace;
const vec3 radii = vec3(${A}.0, ${A}.0, ${B}.0) * ${LIFT};
void main() {
  vec4 a = turn * vec4(from.xyz * radii - eye, 1.0), b = turn * vec4(to.xyz * radii - eye, 1.0);
  float end = float(gl_VertexID & 1); side = float(gl_VertexID >> 1) * 2.0 - 1.0;
  vec4 p = mix(a, b, end); vec3 n = mix(from.xyz, to.xyz, end);
  // Beyond the horizon, or behind the eye, there is nothing to see.
  float seen = smoothstep(1.0, 1.012, dot(n, eyeUnit));
  if (a.w <= 0.0 || b.w <= 0.0 || seen <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); glow = 0.0; return; }
  vec2 way = (b.xy / b.w - a.xy / a.w) * size; float reach = length(way);
  way = reach > 0.001 ? way / reach : vec2(1.0, 0.0);
  gl_Position = vec4(p.xy + vec2(-way.y, way.x) * side * width / size * p.w, 0.0, p.w);
  glow = mix(from.w, to.w, end) * seen; pace = speed;
}`;
const FRAGMENT = `#version 300 es
precision highp float;
in float glow; in float side; in float pace; uniform float look; out vec4 color;
vec3 ramp(float t) {
  vec3 c = mix(vec3(0.10, 0.34, 0.55), vec3(0.24, 0.80, 1.00), smoothstep(0.02, 0.22, t));
  c = mix(c, vec3(0.70, 1.00, 0.92), smoothstep(0.22, 0.42, t));
  c = mix(c, vec3(1.00, 0.80, 0.42), smoothstep(0.42, 0.62, t));
  return mix(c, vec3(1.00, 0.30, 0.36), smoothstep(0.62, 0.95, t));
}
void main() {
  vec3 c = ramp(pace) * glow * (1.0 - side * side * 0.75);
  float light = dot(c, vec3(0.299, 0.587, 0.114));
  if (look > 1.5) c = vec3(1.0, 0.72, 0.30) * light * 1.3; else if (look > 0.5) c = vec3(0.30, 1.0, 0.45) * light * 1.3;
  // No alpha: the page adds this light to the globe under it.
  color = vec4(c, 0.0);
}`;

export function createStreams(host, { count }) {
  const canvas = document.createElement("canvas");
  canvas.className = "w-streams"; canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl) return null;
  const compile = (type, source) => { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); return s; };
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT)); gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  host.append(canvas);
  const at = Object.fromEntries(["turn", "eye", "eyeUnit", "size", "width", "look"].map(name => [name, gl.getUniformLocation(program, name)]));
  const segments = new Float32Array(count * TAIL * 9), buffer = gl.createBuffer(), array = gl.createVertexArray();
  gl.bindVertexArray(array); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, segments.byteLength, gl.DYNAMIC_DRAW);
  for (const [name, length, offset] of [["from", 4, 0], ["to", 4, 16], ["speed", 1, 32]]) {
    const where = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(where); gl.vertexAttribPointer(where, length, gl.FLOAT, false, 36, offset); gl.vertexAttribDivisor(where, 1);
  }
  // Each point keeps its last places as unit vectors, newest first in a ring.
  const trail = new Float32Array(count * TAIL * 3), kept = new Uint8Array(count), head = new Float64Array(count * 3), speeds = new Float32Array(count), age = new Float32Array(count), life = new Float32Array(count).fill(-1);
  let ring = 0, since = 0, spread = 0, lost = false;
  canvas.addEventListener("webglcontextlost", () => { lost = true; });

  const wind = [0, 0];
  /** Put a point somewhere inside the part of the Earth being looked at. */
  function seed(i, view, fresh) {
    const { centre: [cx, cy, cz], reach } = view, z = 1 - Math.random() * (1 - Math.cos(reach)), r = Math.sqrt(1 - z * z), turn = Math.random() * 2 * Math.PI, x = r * Math.cos(turn), y = r * Math.sin(turn);
    const flat = Math.hypot(cx, cy) || 1e-9, ex = -cy / flat, ey = cx / flat, nx = -cz * ey, ny = cz * ex, nz = cx * ey - cy * ex;
    head[i * 3] = cx * z + ex * x + nx * y; head[i * 3 + 1] = cy * z + ey * x + ny * y; head[i * 3 + 2] = cz * z + nz * y;
    kept[i] = 0; life[i] = 2 + Math.random() * 5; age[i] = fresh ? Math.random() * life[i] : 0;
  }
  function advance(field, view, seconds) {
    since += seconds * 1000;
    const keep = since >= GAP; if (keep) { since = 0; ring = (ring + TAIL - 1) % TAIL; }
    // Zooming out uncovers empty Earth: move half the points into it at once.
    const wider = view.reach > spread * 1.2; if (wider || view.reach < spread) spread = view.reach;
    const edge = Math.cos(Math.min(Math.PI, view.reach * 1.15)), [cx, cy, cz] = view.centre, full = field.level === "jet" ? 90 : 38, stride = view.scale * (field.level === "jet" ? 1.1 : 4.6) * seconds / A;
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      age[i] += seconds;
      if (age[i] > life[i] || wider && i & 1 || head[j] * cx + head[j + 1] * cy + head[j + 2] * cz < edge) seed(i, view, life[i] < 0);
      let x = head[j], y = head[j + 1], z = head[j + 2];
      if (keep) { const k = (i * TAIL + ring) * 3; trail[k] = x; trail[k + 1] = y; trail[k + 2] = z; if (kept[i] < TAIL - 1) kept[i]++; }
      windAt(field, Math.asin(Math.max(-1, Math.min(1, z))) * 57.29577951, Math.atan2(y, x) * 57.29577951, wind);
      const flat = Math.hypot(x, y) || 1e-9, e = wind[0] * stride, n = wind[1] * stride, east = -y / flat, up = x / flat;
      x += east * e - z * up * n; y += up * e + z * east * n; z += flat * n;
      const size = Math.hypot(x, y, z);
      head[j] = x / size; head[j + 1] = y / size; head[j + 2] = z / size;
      speeds[i] = Math.hypot(wind[0], wind[1]) / full;
    }
  }
  function draw(view, look) {
    let used = 0;
    for (let i = 0; i < count; i++) {
      const fade = Math.min(1, age[i] * 2, (life[i] - age[i]) * 1.5) * (0.55 + 0.45 * Math.min(1, speeds[i] * 2.2));
      let x = head[i * 3], y = head[i * 3 + 1], z = head[i * 3 + 2], shine = fade;
      for (let n = 0; n < kept[i]; n++) {
        const k = (i * TAIL + (ring + n) % TAIL) * 3, next = fade * (1 - (n + 1) / kept[i]), px = trail[k], py = trail[k + 1], pz = trail[k + 2];
        segments[used++] = px; segments[used++] = py; segments[used++] = pz; segments[used++] = next;
        segments[used++] = x; segments[used++] = y; segments[used++] = z; segments[used++] = shine; segments[used++] = speeds[i];
        x = px; y = py; z = pz; shine = next;
      }
    }
    const ratio = Math.min(globalThis.devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniformMatrix4fv(at.turn, false, view.matrix); gl.uniform3fv(at.eye, view.eye);
    gl.uniform3f(at.eyeUnit, view.eye[0] / (A * LIFT), view.eye[1] / (A * LIFT), view.eye[2] / (B * LIFT));
    gl.uniform2f(at.size, w, h); gl.uniform1f(at.width, 2 * ratio); gl.uniform1f(at.look, look);
    gl.bindVertexArray(array); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, segments, 0, used);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, used / 9);
  }

  let field = null, still = null;
  return {
    /** null hides the wind. */
    show(next) { field = next; still = null; life.fill(-1); kept.fill(0); canvas.hidden = !next; },
    get on() { return !!field && !lost; },
    /** `view` is the camera: matrix, eye, centre, reach and metres per pixel. */
    frame(view, seconds, { moving, look }) {
      if (!field || lost || document.hidden) return;
      if (moving) { still = null; advance(field, view, Math.min(0.05, seconds)); }
      else if (!still || Math.abs(still.reach / view.reach - 1) > 0.25 || still.centre.reduce((sum, v, i) => sum + v * view.centre[i], 0) < Math.cos(view.reach * 0.3)) {
        // With motion off the streams are drawn once for each view, at rest.
        still = { reach: view.reach, centre: [...view.centre] };
        life.fill(-1); for (let n = 0; n < 40; n++) advance(field, view, 0.05);
      }
      draw(view, look);
    },
  };
}
