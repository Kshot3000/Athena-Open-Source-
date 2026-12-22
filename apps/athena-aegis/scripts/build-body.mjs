// Builds ui/vendor/body from the Human Atlas model (BodyParts3D, CC BY 4.0). Rebuild:
//   npm pack @dagno/anatomy-model@0.1.2 && tar xzf dagno-anatomy-model-0.1.2.tgz
//   npm i --no-save meshoptimizer
//   node scripts/build-body.mjs <folder with package/model> <folder with node_modules>
// The browser needs no decoder: plain bytes, gzipped, read by ui/body-source.mjs.
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";
import { join, resolve } from "node:path";
const [from, tools] = process.argv.slice(2).map(path => resolve(path));
const { MeshoptSimplifier: S, MeshoptEncoder: E } = await import(pathToFileURL(join(tools, "node_modules/meshoptimizer/index.js")));
await S.ready; await E.ready;
const atlas = JSON.parse(readFileSync(join(from, "atlas.json"), "utf8"));
const chunks = atlas.chunks.map(chunk => gunzipSync(readFileSync(join(from, chunk.gzip))));
const inside = name => new Set(atlas.concepts.find(c => c.name.toLowerCase() === name)?.elements ?? []);
const muscle = inside("muscle organ"), brain = inside("brain"), heart = inside("heart");

// The source files a few things in odd places (leg muscles among the bones).
const HOME = { skeletal: "bones", muscular: "muscles", connective: "bones", arterial: "arteries", venous: "veins", nervous: "nerves", sensory: "senses", cardiac: "heart", respiratory: "airways", digestive: "digestion", urinary: "kidneys", endocrine: "glands", lymphatic: "glands", integumentary: "skin", reproductive: "reproduction" };
function layerOf(part) {
  const name = part.name.toLowerCase();
  if (brain.has(part.id) || /choroid plexus|interventricular foramen|^(?:third|fourth|left lateral|right lateral) ventricle$/.test(name)) return "nerves";
  if (muscle.has(part.id) && part.system !== "cardiac" || /iliotibial tract|tensor fasciae|flexor retinaculum|calcaneal tendon|intermediate tendon|linea alba/.test(name)) return "muscles";
  if (heart.has(part.id) && ["cardiac", "muscular"].includes(part.system)) return "heart";
  if (/^hepatovenous segment/.test(name)) return "digestion"; // the liver itself, in nine pieces
  if (/lacrimal bone|nasal concha/.test(name)) return "bones";
  return HOME[part.system];
}
// Hollow spaces are not things to see, and hair is a solid shell in the source.
const parts = atlas.parts.filter(p => !/^cavity of|hair|^eyebrow$/i.test(p.name));
const LAYERS = ["skin", "muscles", "bones", "arteries", "veins", "nerves", "heart", "airways", "digestion", "kidneys", "glands", "senses", "reproduction"];
const GRID = 0.0002; // metres: a fifth of a millimetre
const sorted = parts.map(p => ({ ...p, layer: LAYERS.indexOf(layerOf(p)) })).sort((a, b) => a.layer - b.layer || (a.name < b.name ? -1 : 1));
if (sorted.some(p => p.layer < 0)) throw new Error("A part has no layer.");

const verts = [[], [], []], faces = [], list = [], zig = n => (n << 1) ^ (n >> 31);
let triangles = 0;
for (const p of sorted) {
  const bytes = chunks[p.chunk], base = bytes.byteOffset;
  const position = new Float32Array(bytes.buffer.slice(base + p.positions, base + p.positions + p.vertexCount * 12));
  // Join vertices that share a place: normals are worked out again in the app.
  if (p.indices + p.indexCount * 4 > bytes.length) throw new Error("Unexpected layout.");
  const raw = new Uint32Array(bytes.buffer.slice(base + p.indices, base + p.indices + p.indexCount * 4));
  if (raw.some(i => i >= p.vertexCount)) throw new Error(`Bad index in ${p.name}`);
  const seen = new Map(), to = new Uint32Array(p.vertexCount), at = [];
  for (let i = 0; i < p.vertexCount; i++) {
    const q = [0, 1, 2].map(k => Math.round(position[i * 3 + k] / GRID)), key = q.join();
    if (!seen.has(key)) { seen.set(key, at.length / 3); at.push(...q); } to[i] = seen.get(key);
  }
  let index = Uint32Array.from(raw, i => to[i]); const points = Float32Array.from(at, n => n * GRID);
  const tall = Math.max(...[0, 1, 2].map(k => p.bounds[1][k] - p.bounds[0][k]));
  const allow = Math.min(0.0009, Math.max(0.0002, tall * 0.004)), least = Math.max(36, Math.floor(index.length / 3 * (p.name.includes("ciliaris") ? 0.05 : 0.3))) * 3;
  if (index.length > least) [index] = S.simplify(index, points, 3, least, allow, ["ErrorAbsolute"]);
  const [remap, count] = E.reorderMesh(index, true, false), out = new Int32Array(count * 3);
  remap.forEach((n, i) => { if (n !== 0xffffffff) for (let k = 0; k < 3; k++) out[n * 3 + k] = at[i * 3 + k]; });
  const low = [0, 1, 2].map(k => { let m = Infinity; for (let i = k; i < out.length; i += 3) m = Math.min(m, out[i]); return m; });
  const before = [0, 0, 0]; for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) { const n = out[i * 3 + k] - low[k]; verts[k].push(zig(n - before[k])); before[k] = n; }
  let next = 0; for (const i of index) { faces.push(next - i); if (i === next) next++; } // 0 means "the next new corner"
  if (next !== count) throw new Error("Corners are not in order.");
  triangles += index.length / 3; list.push([p.name, p.layer, count, index.length / 3, ...low]);
}
// Low and high bytes apart: gzip likes them that way.
const split = numbers => { const out = Buffer.alloc(numbers.length * 2); numbers.forEach((n, i) => { if (n < 0 || n > 65535) throw new Error(`Too big: ${n}`); out[i] = n & 255; out[numbers.length + i] = n >> 8; }); return out; };
const mesh = gzipSync(Buffer.concat([...verts.map(split), split(faces)]), { level: 9 });

// Named wholes ("heart", "left hand"), each as the numbers of its parts.
const number = new Map(sorted.map((p, i) => [p.id, i])), VAGUE = /anatomical|entity|cardinal|\borgan\b(?! part of)|\bregion\b|subdivision|segment of|compartment|content|\bset of\b|zone|physical|tree organ|\(in vivo\)|body proper|parenchyma/i;
const wholes = atlas.concepts.map(c => [c.name, [...new Set(c.elements.map(id => number.get(id)).filter(n => n !== undefined))].sort((a, b) => a - b)]).filter(([name, items]) => items.length > 1 && items.length < 700 && !VAGUE.test(name));
const runs = items => { const out = []; for (const n of items) { const end = out.at(-1); if (end && end[0] + end[1] === n) end[1]++; else out.push([n, 1]); } return out.flat(); };
const book = { source: "BodyParts3D 4.0, via Human Atlas", grid: GRID, layers: LAYERS, vertices: verts[0].length, triangles, parts: list, wholes: wholes.map(([name, items]) => [name, runs(items)]) };
writeFileSync(new URL("../ui/vendor/body/body.bin", import.meta.url), mesh);
writeFileSync(new URL("../ui/vendor/body/body.json", import.meta.url), JSON.stringify(book));
console.log(`${list.length} parts, ${triangles} triangles, ${verts[0].length} corners, ${(mesh.length / 1e6).toFixed(1)} MB, ${wholes.length} wholes`);
