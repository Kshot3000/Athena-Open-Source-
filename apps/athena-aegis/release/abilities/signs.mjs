// POSTER-3D-1: the light on the little signs of the posters. Each sign keeps its outline and its colors (DRAWINGS in
// ui/poster-logic.mjs); what is made here is a gray picture that is laid over it: middle gray leaves a color as it is,
// lighter and darker make it swell. So a sign is solid in every color the owner picks.
//   NODE_PATH=$(npm root -g) node release/abilities/signs.mjs ui/assets/print
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { DRAWINGS } from "../../ui/poster-logic.mjs";
const { chromium } = createRequire(import.meta.url)("playwright"), folder = process.argv[2], browser = await chromium.launch(), tab = await browser.newPage();
/** How far its edge is rounded, in hundredths of the sign; what is thinner swells to its middle. */
const ROUND = { arrow: 9, star: 30, heart: 26, paw: 18, balloons: 40, cake: 7, note: 7, sun: 24, flower: 11, circle: 11 };
const made = await tab.evaluate(([drawings, rounds]) => {
  const N = 512, out = {};
  /** Distance to the nearest place outside, by two passes of parabolas. */
  const line = (f, n) => { const d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1); let k = 0; z[0] = -1e20; z[1] = 1e20; for (let q = 1; q < n; q++) { let s; for (;;) { s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); if (s <= z[k] && k > 0) k--; else break; } k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[v[k]]; } return d; };
  const far = inside => { const g = new Float64Array(N * N); for (let y = 0; y < N; y++) g.set(line(Float64Array.from({ length: N }, (_, x) => inside[y * N + x] ? 1e9 : 0), N), y * N); for (let x = 0; x < N; x++) { const d = line(Float64Array.from({ length: N }, (_, y) => g[y * N + x]), N); for (let y = 0; y < N; y++) g[y * N + x] = Math.sqrt(d[y]); } return g; };
  const soften = (a, r, times = 2) => { for (let t = 0; t < times; t++) for (const [step, jump] of [[1, N], [N, 1]]) { const b = new Float64Array(N * N); for (let row = 0; row < N; row++) { let sum = 0; const at = k => a[row * jump + Math.max(0, Math.min(N - 1, k)) * step]; for (let k = -r; k <= r; k++) sum += at(k); for (let k = 0; k < N; k++) { b[row * jump + k * step] = sum / (2 * r + 1); sum += at(k + r + 1) - at(k - r); } } a = b; } return a; };
  /** For each place, how deep the piece it belongs to is at its deepest: a toe is rounder than the paw. */
  const depths = (inside, d) => { const most = new Float64Array(N * N), seen = new Uint8Array(N * N); for (let from = 0; from < N * N; from++) { if (!inside[from] || seen[from]) continue; const piece = [from]; seen[from] = 1; let deep = 0; for (let k = 0; k < piece.length; k++) { const i = piece[k]; deep = Math.max(deep, d[i]); for (const j of [i - 1, i + 1, i - N, i + N]) if (inside[j] && !seen[j]) { seen[j] = 1; piece.push(j); } } for (const i of piece) most[i] = deep; } return most; };
  for (const [name, { parts }] of Object.entries(drawings)) {
    const gray = new Float64Array(N * N).fill(.5), spread = new Uint8Array(N * N);
    for (const [path, as] of parts) {
      if (as === "line" || as === "shine") continue;
      const sheet = new OffscreenCanvas(N, N), c = sheet.getContext("2d"); c.scale(N / 100, N / 100); c.fillStyle = "#fff"; c.fill(new Path2D(path)); const px = c.getImageData(0, 0, N, N).data, inside = Uint8Array.from({ length: N * N }, (_, i) => px[i * 4 + 3] > 127 ? 1 : 0), d = far(inside), most = depths(inside, d), limit = rounds[name] * N / 100;
      // What lies under this part gets its shadow.
      const shade = soften(Float64Array.from(inside), 9); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (spread[i] && !inside[i]) gray[i] *= 1 - .34 * shade[Math.max(0, y - 10) * N + Math.max(0, x - 6)]; }
      let high = new Float64Array(N * N); for (let i = 0; i < N * N; i++) { if (!inside[i]) continue; const R = Math.min(limit, most[i]), t = Math.min(1, d[i] / R); high[i] = R * Math.sqrt(1 - (1 - t) ** 2); } high = soften(high, name === "star" ? 2 : 4, 3);
      const L = [-.46, -.62, .64], H = (v => { const l = Math.hypot(...v); return v.map(p => p / l); })([L[0], L[1], L[2] + 1]);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const i = y * N + x; if (!inside[i]) continue; const gx = (high[y * N + Math.min(N - 1, x + 1)] - high[y * N + Math.max(0, x - 1)]) / 2, gy = (high[Math.min(N - 1, y + 1) * N + x] - high[Math.max(0, y - 1) * N + x]) / 2, l = Math.hypot(gx, gy, 1), n = [-gx / l, -gy / l, 1 / l], lit = n[0] * L[0] + n[1] * L[1] + n[2] * L[2], shine = Math.max(0, n[0] * H[0] + n[1] * H[1] + n[2] * H[2]) ** 46, back = Math.max(0, n[0] * .5 + n[1] * .7) ** 3 * .16;
        gray[i] = Math.max(.14, Math.min(1, .5 + .36 * (lit - .64) * (lit > .64 ? 1.1 : 1) + .46 * shine + back + .05 * (1 - y / N))); spread[i] = 1;
      }
    }
    // The edge goes on a little way outside, so no seam shows where the outline is drawn finer than this.
    for (let step = 0; step < 6; step++) { const next = []; for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; if (spread[i]) continue; let sum = 0, many = 0; for (const j of [i - 1, i + 1, i - N, i + N]) if (spread[j]) { sum += gray[j]; many++; } if (many) next.push([i, sum / many]); } for (const [i, v] of next) { gray[i] = v; spread[i] = 1; } }
    const sheet = document.createElement("canvas"); sheet.width = sheet.height = N; const c = sheet.getContext("2d"), image = c.createImageData(N, N); for (let i = 0; i < N * N; i++) { image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = Math.round(gray[i] * 255); image.data[i * 4 + 3] = 255; } c.putImageData(image, 0, 0); out[name] = sheet.toDataURL("image/webp", .88).split(",")[1];
  }
  return out;
}, [DRAWINGS, ROUND]);
mkdirSync(folder, { recursive: true }); for (const [name, data] of Object.entries(made)) { const bytes = Buffer.from(data, "base64"); writeFileSync(join(folder, `${name}.webp`), bytes); console.log(name, bytes.length); }
await browser.close();
