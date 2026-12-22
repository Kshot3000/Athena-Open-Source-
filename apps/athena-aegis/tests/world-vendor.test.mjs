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
