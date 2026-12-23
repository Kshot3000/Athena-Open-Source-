/**
 * MOLECULES-2: the shapes of proteins and DNA. Pure: numbers in, numbers out.
 *
 * A protein is one long chain folded up. Drawn atom by atom it is a cloud, so
 * people have drawn it as a ribbon since 1980: coils for helices, arrows for
 * strands that lie side by side, and a cord for the rest. The files come from
 * scripts/build-proteins.py, which also says how they are packed.
 */
import { ELEMENT_ORDER } from "./vendor/molecules/protein-data.mjs";

/** What one packed file holds. `trace` are the atoms that carry the ribbon. */
export function readProtein(meta, buffer) {
  const { atoms: many, residues: count } = meta, view = new DataView(buffer), at = new Float32Array(many * 3), residues = [];
  if (buffer.byteLength !== many * 7 + count * 8) throw new Error("This shape is damaged.");
  for (let i = 0; i < many * 3; i++) at[i] = view.getInt16(i * 2, true) / 100;
  let from = 0;
  for (let i = 0, k = many * 6; i < count; i++, k += 8) {
    const atoms = view.getUint8(k + 4), form = view.getUint8(k + 3), trace = [5, 6, 7].map(o => from + view.getUint8(k + o));
    residues.push({ number: view.getInt16(k, true), letter: String.fromCharCode(view.getUint8(k + 2)), form: form & 3, broken: form > 3, from, many: atoms, trace }); from += atoms;
  }
  if (from !== many) throw new Error("This shape is damaged.");
  const kinds = new Uint8Array(buffer, many * 6 + count * 8, many).slice();
  meta.chains.forEach((chain, c) => { for (let i = chain.from; i < chain.from + chain.many; i++) residues[i].chain = c; });
  return { at, kinds, residues, symbol: i => ELEMENT_ORDER[kinds[i]] };
}

const LOOP = [0.3, 0.3], HELIX = [1.42, 0.24], STRAND = [1.2, 0.24], HEAD = 2.05, RAIL = [1.15, 0.34];
const unit = v => { const n = Math.hypot(...v) || 1; return v.map(c => c / n); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const square = (v, t) => unit(v.map((c, k) => c - t[k] * dot(v, t)));

/** Runs of links that hang together, each with its points and the way its flat side lies. */
export function runsOf({ at, residues }, chain, nucleic) {
  const runs = [], p = i => [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]];
  for (let i = chain.from; i < chain.from + chain.many; i++) {
    const r = residues[i]; if (r.broken || !runs.length) runs.push([]);
    const [a, b, c] = r.trace.map(p); runs.at(-1).push(nucleic ? { i, r, at: b, wide: null, tip: c, root: a } : { i, r, at: a, wide: c.map((n, k) => n - b[k]) });
  }
  for (const run of runs) {
    if (nucleic) run.forEach((s, k) => { const t = unit((run[k + 1] ?? s).at.map((n, j) => n - (run[k - 1] ?? s).at[j])); s.wide = cross(t, s.tip.map((n, j) => n - s.at[j])); });
    // The flat side turns over at every link of a strand; a ribbon may not.
    for (let k = 1; k < run.length; k++) if (dot(run[k].wide, run[k - 1].wide) < 0) run[k].wide = run[k].wide.map(n => -n);
    if (nucleic) continue;
    for (let pass = 0; pass < 2; pass++) { // Strands zigzag from link to link. The arrow goes down the middle.
      const old = run.map(s => s.at); run.forEach((s, k) => { if (s.r.form === 2 && k && k < run.length - 1) s.at = s.at.map((n, j) => (old[k - 1][j] + 2 * n + old[k + 1][j]) / 4); });
    }
    const old = run.map(s => unit(s.wide)); run.forEach((s, k) => { s.wide = unit(old[k].map((n, j) => n * 2 + (old[k - 1] ?? old[k])[j] + (old[k + 1] ?? old[k])[j])); });
  }
  return runs.filter(run => run.length > 1);
}
/** How wide and how thick the ribbon is at `t` of the way from one link to the next. */
export function sizeAt(run, k, t) {
  const form = s => s?.r.form ?? 0, here = form(run[k]), next = form(run[k + 1]), of = f => [LOOP, HELIX, STRAND][f], ease = t * t * (3 - 2 * t);
  if (here === 2 && next !== 2) return [HEAD + (LOOP[0] - HEAD) * t, STRAND[1]]; // the head of the arrow
  return of(here).map((n, j) => n + (of(next)[j] - n) * ease);
}
/** One mesh for all chains: `piece` says for every point which link it belongs
 *  to. The letters of DNA get pieces of their own, after all the links. */
export function ribbons(meta, protein, { steps = 6, sides = 12 } = {}) {
  const lists = meta.chains.map(chain => ({ chain, nucleic: chain.kind !== "protein" })).map(({ chain, nucleic }) => ({ nucleic, runs: runsOf(protein, chain, nucleic) }));
  let points = 0, corners = 0;
  for (const { nucleic, runs } of lists) for (const run of runs) { const rings = (run.length - 1) * steps + 3; points += rings * sides + (nucleic ? run.length * 18 : 0); corners += (rings - 1) * sides * 6 + (nucleic ? run.length * 96 : 0); }
  const position = new Float32Array(points * 3), normal = new Float32Array(points * 3), piece = new Float32Array(points), index = new Uint32Array(corners); let v = 0, n = 0;
  const angle = Array.from({ length: sides }, (_, s) => s / sides * Math.PI * 2), cos = angle.map(Math.cos), sin = angle.map(Math.sin);
  const put = (at, out, i) => { position.set(at, v * 3); normal.set(out, v * 3); piece[v++] = i; };
  for (const { nucleic, runs } of lists) for (const run of runs) {
    const last = run.length - 1, get = k => run[Math.max(0, Math.min(last, k))]; let first = true;
    const ring = (at, along, wide, [a, b], i, tip = 0) => {
      const w = square(wide, along), h = cross(along, w);
      for (let s = 0; s < sides; s++) {
        const c = cos[s], d = sin[s], x = Math.sign(c) * Math.abs(c) ** 0.8 * a * (tip ? 0.02 : 1), y = Math.sign(d) * Math.abs(d) ** 0.8 * b * (tip ? 0.02 : 1);
        const out = tip ? along.map(q => q * tip) : unit([0, 1, 2].map(k => w[k] * c * b + h[k] * d * a)); put([0, 1, 2].map(k => at[k] + w[k] * x + h[k] * y), out, i);
      }
      if (!first) { const now = v - sides, was = now - sides; for (let s = 0; s < sides; s++) { const e = (s + 1) % sides; index.set([was + s, was + e, now + s, now + s, was + e, now + e], n); n += 6; } }
      first = false;
    };
    for (let k = 0; k < last; k++) {
      const p0 = k ? get(k - 1).at : get(0).at.map((c, j) => 2 * c - get(1).at[j]), p1 = get(k).at, p2 = get(k + 1).at, p3 = k + 2 <= last ? get(k + 2).at : p2.map((c, j) => 2 * c - p1[j]), w1 = unit(get(k).wide), w2 = unit(get(k + 1).wide);
      for (let s = 0; s < steps + (k === last - 1 ? 1 : 0); s++) {
        const t = s / steps, at = [0, 1, 2].map(j => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t ** 3));
        const along = unit([0, 1, 2].map(j => (p2[j] - p0[j]) + 2 * (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t + 3 * (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t * t)), wide = w1.map((c, j) => c + (w2[j] - c) * t), size = nucleic ? RAIL : sizeAt(run, k, t), i = get(t < 0.5 ? k : k + 1).i;
        if (first) ring(at, along, wide, size, i, -1); ring(at, along, wide, size, i); if (k === last - 1 && s === steps) ring(at, along, wide, size, i, 1);
      }
    }
    if (nucleic) for (const s of run) { // One letter: a rod from the rail to where it meets its partner.
      const along = unit(s.tip.map((c, j) => c - s.at[j])), side = square(Math.abs(along[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], along), up = cross(along, side), start = v;
      for (const [end, tip] of [[s.at, 0], [s.tip.map((c, j) => c + along[j] * 1.2), 0]]) for (let q = 0; q < 8; q++) { const a = q / 8 * Math.PI * 2, out = [0, 1, 2].map(j => side[j] * Math.cos(a) + up[j] * Math.sin(a)); put(end.map((c, j) => c + out[j] * (tip || 0.46)), out, protein.residues.length + s.i); }
      put(s.at, along.map(c => -c), protein.residues.length + s.i); put(s.tip.map((c, j) => c + along[j] * 1.42), along, protein.residues.length + s.i);
      for (let q = 0; q < 8; q++) { const e = (q + 1) % 8; index.set([start + q, start + e, start + 8 + q, start + 8 + q, start + e, start + 8 + e, start + 16, start + e, start + q, start + 17, start + 8 + q, start + 8 + e], n); n += 12; }
    }
  }
  return { position: position.subarray(0, v * 3), normal: normal.subarray(0, v * 3), piece: piece.subarray(0, v), index: index.subarray(0, n) };
}

/** Where atoms touch closely enough to be joined. `list` are the atoms to look at. */
export function joined(at, kinds, list) {
  const reach = ELEMENT_ORDER.map(s => ({ Fe: 1.35, S: 1.05, P: 1.08, Se: 1.2, Mg: 0, Ca: 0, K: 0, Zn: 0, Mn: 0, Na: 0 })[s] ?? 0.82), cells = new Map(), bonds = [], key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512;
  const cell = i => [0, 1, 2].map(k => Math.floor(at[i * 3 + k] / 2.6));
  for (const i of list) { const [x, y, z] = cell(i); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const j of cells.get(key(x + a, y + b, z + c)) ?? []) { const far = Math.hypot(at[i * 3] - at[j * 3], at[i * 3 + 1] - at[j * 3 + 1], at[i * 3 + 2] - at[j * 3 + 2]), most = reach[kinds[i]] * reach[kinds[j]] ? reach[kinds[i]] + reach[kinds[j]] : 0; if (far > 0.5 && far < most) bonds.push([j, i]); } const k = key(x, y, z); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); }
  return bonds;
}

/** The skin of a small molecule and how charged each place on it is: smooth
 *  hills round the atoms, cut at one height ("surface nets"). `charge` runs
 *  from -1 to 1 and is an estimate from the charges on the atoms. */
export function skinOf(atoms, { fine = 0.32, grow = 1.15 } = {}) {
  const pad = 3.2, low = [0, 1, 2].map(k => Math.min(...atoms.map(a => a.at[k])) - pad), size = [0, 1, 2].map(k => Math.ceil((Math.max(...atoms.map(a => a.at[k])) + pad - low[k]) / fine) + 1), [sx, sy, sz] = size, field = new Float32Array(sx * sy * sz);
  for (const a of atoms) {
    const r = a.large * grow, wide = r * 1.9, from = [0, 1, 2].map(k => Math.max(0, Math.floor((a.at[k] - wide - low[k]) / fine))), to = [0, 1, 2].map(k => Math.min(size[k] - 1, Math.ceil((a.at[k] + wide - low[k]) / fine)));
    for (let z = from[2]; z <= to[2]; z++) for (let y = from[1]; y <= to[1]; y++) for (let x = from[0]; x <= to[0]; x++) { const d = (low[0] + x * fine - a.at[0]) ** 2 + (low[1] + y * fine - a.at[1]) ** 2 + (low[2] + z * fine - a.at[2]) ** 2; field[x + sx * (y + sy * z)] += Math.exp(-2.6 * (d / (r * r) - 1)); }
  }
  const spot = new Int32Array(field.length).fill(-1), points = [], index = [], f = (x, y, z) => field[x + sx * (y + sy * z)] - 1;
  for (let z = 0; z < sz - 1; z++) for (let y = 0; y < sy - 1; y++) for (let x = 0; x < sx - 1; x++) {
    let sum = [0, 0, 0], many = 0;
    for (const [a, b] of EDGES) { const pa = f(x + a[0], y + a[1], z + a[2]), pb = f(x + b[0], y + b[1], z + b[2]); if (pa > 0 === pb > 0) continue; const t = pa / (pa - pb); for (let k = 0; k < 3; k++) sum[k] += a[k] + (b[k] - a[k]) * t; many++; }
    if (many) { spot[x + sx * (y + sy * z)] = points.length; points.push([x, y, z].map((c, k) => low[k] + (c + sum[k] / many) * fine)); }
  }
  const at = (x, y, z) => spot[x + sx * (y + sy * z)], quad = (a, b, c, d, turned) => index.push(...turned ? [a, c, b, a, d, c] : [a, b, c, a, c, d]);
  for (let z = 1; z < sz - 1; z++) for (let y = 1; y < sy - 1; y++) for (let x = 1; x < sx - 1; x++) {
    const here = f(x, y, z) > 0;
    if (here !== f(x + 1, y, z) > 0) quad(at(x, y - 1, z - 1), at(x, y, z - 1), at(x, y, z), at(x, y - 1, z), !here);
    if (here !== f(x, y + 1, z) > 0) quad(at(x - 1, y, z - 1), at(x - 1, y, z), at(x, y, z), at(x, y, z - 1), !here);
    if (here !== f(x, y, z + 1) > 0) quad(at(x - 1, y - 1, z), at(x, y - 1, z), at(x, y, z), at(x - 1, y, z), !here);
  }
  const position = new Float32Array(points.length * 3), normal = new Float32Array(points.length * 3), charge = new Float32Array(points.length);
  points.forEach((p, i) => {
    const out = [0, 0, 0]; let volts = 0;
    for (const a of atoms) { const v = p.map((c, k) => c - a.at[k]), r = a.large * grow, d = dot(v, v), w = Math.exp(-2.6 * (d / (r * r) - 1)) / (r * r); for (let k = 0; k < 3; k++) out[k] += v[k] * w; volts += a.charge / Math.max(0.8, Math.sqrt(d)); }
    position.set(p, i * 3); normal.set(unit(out), i * 3); charge[i] = volts;
  });
  return { position, normal, charge, index: new Uint32Array(index) };
}
const EDGES = [0, 1, 2, 3, 4, 5, 6, 7].flatMap(c => [1, 2, 4].filter(b => !(c & b)).map(b => [c, c | b].map(n => [n & 1, n >> 1 & 1, n >> 2 & 1])));
