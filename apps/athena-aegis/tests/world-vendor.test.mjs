// ATHENA-WORLD-1: the vendored globe is exactly what vendor-world.mjs wrote.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, relative } from "node:path";

const root = fileURLToPath(new URL("../ui/vendor/", import.meta.url));
const manifest = JSON.parse(readFileSync(join(root, "world-manifest.json"), "utf8"));
const files = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));
const own = ["cesium", "satellite", "world-atlas"].flatMap(folder => files(join(root, folder)));

test("every vendored file matches the manifest and none is unlisted", () => {
  const found = own.map(path => relative(root, path).replaceAll("\\", "/")).sort();
  assert.deepEqual(found, Object.keys(manifest.files).sort());
  for (const name of found) assert.equal(createHash("sha256").update(readFileSync(join(root, name))).digest("hex"), manifest.files[name], name);
});

test("the globe engine carries no token and no eval, and says it was modified", () => {
  const engine = readFileSync(join(root, "cesium/index.js"), "utf8");
  assert.match(engine.slice(0, 400), /^\/\* Modified for Athena: /);
  assert.ok(!engine.includes('"eyJ'), "Cesium ion demo token");
  assert.ok(!engine.includes('(0,eval)'));
  assert.ok(!own.some(path => path.endsWith(".wasm")));
});

test("each package ships its licence, and adapted code ships its notices", () => {
  for (const name of ["cesium/LICENSE.md", "satellite/LICENSE.md", "world-atlas/LICENSE"]) assert.ok(existsSync(join(root, name)), name);
  const notices = readFileSync(join(root, "../world-licenses.txt"), "utf8");
  assert.match(notices, /Copyright \(c\) 2026 Bilawal Sidhu/);
  assert.match(notices, /Copyright \(c\) 2026 Strategic OSINT Dashboard contributors/);
  assert.equal(notices.match(/Permission is hereby granted/g).length, 2);
});

// WORLD-SKY-1: the sky behind the Earth is Athena's own, made from the star list and the Gaia picture in the repo.
test("the star sky has its six sides in both sizes, and the globe draws them instead of Cesium's", () => {
  const sizeOf = name => { const bytes = readFileSync(join(root, "earth", name)); assert.equal(bytes.toString("latin1", 12, 16), "VP8 ", name); return (bytes.readUInt16LE(26) & 0x3fff); };
  for (const side of ["px", "mx", "py", "my", "pz", "mz"]) {
    assert.equal(sizeOf(`stars-${side}.webp`), 2048, side);
    assert.equal(sizeOf(`stars-small-${side}.webp`), 1024, side);
  }
  const globe = readFileSync(join(root, "../world-globe.mjs"), "utf8");
  assert.match(globe, /skyBox: new C\.SkyBox\(\{ sources: \{ positiveX: stars\("px"\), negativeX: stars\("mx"\), positiveY: stars\("py"\), negativeY: stars\("my"\), positiveZ: stars\("pz"\), negativeZ: stars\("mz"\) \} \}\)/);
  assert.match(globe, /stars-\$\{isLight\(\) \? "small-" : ""\}/, "a phone takes the small sides");
  assert.ok(!Object.keys(manifest.files).some(name => name.includes("SkyBox")), "Cesium's own sky pictures are left out");
  assert.match(readFileSync(join(root, "earth/LICENSE"), "utf8"), /build-world-sky\.py/);
  // The glow is for a PC only.
  assert.match(globe, /isLight\(\) \? \[\] : \[\(\) => \{ scene\.skyAtmosphere\.show = true; \}, \(\) => \{ shine\.enabled = true; \}\]/);
});

// WORLD-NAME-1: at the edge of the Earth the ground cut the name of a space station in half.
test("a station's name is drawn whole, and only while the station is on this side of the Earth", () => {
  const globe = readFileSync(join(root, "../world-globe.mjs"), "utf8");
  assert.match(globe, /text: omm\.OBJECT_NAME\.startsWith\("ISS"\) \? "ISS" : "Tiangong",[^\n]*disableDepthTestDistance: Infinity \}\);/);
  assert.match(globe, /if \(sat\.label && sat\.point\.show\) sat\.label\.show = horizon\.isPointVisible\(sat\.label\.position\);/, "when the camera moves");
  assert.match(globe, /sat\.label\.show = !looked \|\| horizon\.isPointVisible\(p\);/, "when the station moves");
});
