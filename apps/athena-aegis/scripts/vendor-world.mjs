// ATHENA-WORLD-1: copy the World view's third-party files into ui/vendor.
//
// The app has no bundler and its CSP allows only its own files, so the globe
// engine ships in the repository. This script is the only way those files
// change: it copies a fixed list from unpacked npm packages, applies the
// documented edits, and writes a manifest that tests/world-vendor.test.mjs
// checks byte for byte.
//
//   npm pack cesium@1.148.1 satellite.js@7.2.0 world-atlas@2.0.2
//   (unpack each into <dir>/cesium, <dir>/satellite.js, <dir>/world-atlas)
//   node scripts/vendor-world.mjs <dir>
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "ui", "vendor");
const from = process.argv[2];
if (!from) {
  console.error("usage: node scripts/vendor-world.mjs <dir with cesium, satellite.js and world-atlas>");
  process.exit(2);
}

export function files(root) {
  return readdirSync(root, { withFileTypes: true }).flatMap(entry => {
    const path = join(root, entry.name);
    return entry.isDirectory() ? files(path) : [path];
  });
}

const versions = { cesium: "1.148.1", "satellite.js": "7.2.0", "world-atlas": "2.0.2" };
for (const [name, version] of Object.entries(versions)) {
  const found = JSON.parse(readFileSync(join(from, name, "package.json"), "utf8")).version;
  if (found !== version) throw new Error(`${name} is ${found}, expected ${version}`);
}

// Other views keep their own libraries in ui/vendor; only World's are replaced.
const FOLDERS = ["cesium", "satellite", "world-atlas"];
for (const folder of FOLDERS) rmSync(join(out, folder), { recursive: true, force: true });
mkdirSync(join(out, "cesium"), { recursive: true });
const build = join(from, "cesium", "Build", "Cesium");
// Left out: widgets, map pins, lens flares, and the 3D-model, point-cloud and
// KML decoders. The World view uses none of them. Its star sky is Athena's own
// (scripts/build-world-sky.py), so Cesium's sky pictures are left out too.
for (const part of ["Workers", "Assets/approximateTerrainHeights.json", "Assets/IAU2006_XYS", "Assets/Images",
  "Assets/Textures/moonSmall.jpg", "Assets/Textures/waterNormalsSmall.jpg"])
  cpSync(join(build, part), join(out, "cesium", part), { recursive: true });
cpSync(join(from, "cesium", "LICENSE.md"), join(out, "cesium", "LICENSE.md"));

// The edits, each checked by count so an upgrade cannot skip one silently.
const EDITS = [
  // CesiumJS carries a shared demo token for its hosted service. Athena never
  // contacts that service, and no key of any kind ships here.
  ["the Cesium ion demo access token was removed", /"eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+"/g, '""', 1],
  // The app's CSP forbids eval and WebAssembly, and it stays that way.
  ["eval of \"this\" became globalThis", /\(0,eval\)\("this"\)/g, "globalThis", 1],
  ["the 3D-model mesh decoders report themselves unsupported", /if\(typeof WebAssembly!="object"\)return\{supported:!1\}/g, "if(true)return{supported:!1}", 5],
];
let engine = readFileSync(join(build, "index.js"), "utf8");
for (const [what, pattern, replacement, count] of EDITS) {
  const found = (engine.match(pattern) || []).length;
  if (found !== count) throw new Error(`${what}: expected ${count} matches, found ${found}`);
  engine = engine.replace(pattern, replacement);
}
writeFileSync(join(out, "cesium", "index.js"), `/* Modified for Athena: ${EDITS.map(([what]) => what).join("; ")}. */\n${engine}`);

const sat = join(out, "satellite");
mkdirSync(sat);
for (const name of ["constants.js", "ext.js", "io.js", "propagation.js", "transforms.js"])
  cpSync(join(from, "satellite.js", "dist", name), join(sat, name));
mkdirSync(join(sat, "propagation"));
for (const name of readdirSync(join(from, "satellite.js", "dist", "propagation")).filter(n => n.endsWith(".js")))
  cpSync(join(from, "satellite.js", "dist", "propagation", name), join(sat, "propagation", name));
cpSync(join(from, "satellite.js", "LICENSE.md"), join(sat, "LICENSE.md"));

const atlas = join(out, "world-atlas");
mkdirSync(atlas);
for (const name of ["countries-50m.json", "LICENSE"]) cpSync(join(from, "world-atlas", name), join(atlas, name));

const own = FOLDERS.flatMap(folder => files(join(out, folder)));
const manifest = {
  packages: versions,
  modified: ["cesium/index.js"],
  files: Object.fromEntries(own.map(path => [relative(out, path).split("\\").join("/"),
    createHash("sha256").update(readFileSync(path)).digest("hex")]).sort((a, b) => (a[0] < b[0] ? -1 : 1))),
};
const total = own.reduce((sum, path) => sum + statSync(path).size, 0);
writeFileSync(join(out, "world-manifest.json"), `${JSON.stringify(manifest, null, 1)}\n`);
console.log(`Vendored ${Object.keys(manifest.files).length} files, ${(total / 1e6).toFixed(1)} MB.`);
