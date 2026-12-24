import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { PLACES, clearView, floorOf, frameScan, parsePlacesRequest, placesAnswer, scanKind, scanProblem, startsUpsideDown } from "../ui/places-source.mjs";
import { parseWorldRequest } from "../ui/world-brief.mjs";
import { openView } from "../ui/view-tool.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8"), at = path => new URL(path, import.meta.url);

test("plain requests open a real place, and other views keep theirs", () => {
  for (const text of ["take me for a walk", "Athena, let's go for a walk!", "show me a real place", "/places"]) assert.deepEqual(parsePlacesRequest(text), { place: null }, text);
  for (const [text, place] of [["take me to the woods", "woods"], ["walk through the garden", "garden"], ["let's go for a walk in the forest", "woods"], ["show me autumn leaves", "leaves"], ["/places nursery", "garden"]]) assert.deepEqual(parsePlacesRequest(text), { place }, text);
  assert.deepEqual(parsePlacesRequest("open my 3d scan"), { place: null, scan: true });
  for (const text of ["take me to Japan", "take me to Paris", "show me the garden", "show me the world", "walk me through the code", "go for a run", "how do I walk a dog", "take me to the woods\nplease", ""]) assert.equal(parsePlacesRequest(text), null, text);
  assert.ok(parseWorldRequest("take me to Japan"));
  const app = read("../ui/app.js"); assert.ok(app.indexOf("?parsePlacesRequest(") > 0 && app.indexOf("?parsePlacesRequest(") < app.search(/&&parseWorldRequest\(|\?parseWorldRequest\(/), "the woods are asked for before a town");
  for (const p of PLACES) assert.equal(placesAnswer({ place: p.id }), p.tell);
});

test("every bundled place is whole, small and has its path", () => {
  const paths = JSON.parse(read("../ui/vendor/places/paths.json")), licence = read("../ui/vendor/places/LICENSE");
  assert.deepEqual(Object.keys(paths).sort(), PLACES.map(p => p.id).sort());
  for (const p of PLACES) {
    const file = at(`../ui/vendor/places/${p.id}.spz`), body = gunzipSync(readFileSync(file)), count = body.readUInt32LE(8);
    assert.ok(statSync(file).size < 10e6, p.id); assert.equal(body.readUInt32LE(0), 0x5053474e); assert.equal(body.readUInt32LE(4), 2); assert.equal(body.length, 16 + count * 19); assert.ok(count > 500_000);
    const { path, ground, photos } = paths[p.id]; assert.ok(photos > 100); assert.equal(path.length, 48);
    for (const [x, y, z] of path) { assert.ok(y > ground + 0.25, `${p.id} stays above the ground`); assert.ok(Math.hypot(x, z) < 5.2, `${p.id} stays inside the walls of the view`); }
    assert.ok(licence.includes(`${p.id}.spz`));
  }
  assert.match(licence, /loopce[\s\S]*CC BY 4\.0/);
});

test("a scan of the owner's is checked by name and size before it is read", () => {
  assert.equal(scanKind("My Room.SPZ"), "spz"); assert.equal(scanKind("room.splat.exe"), null); assert.equal(scanKind(null), null);
  assert.match(scanProblem({ name: "a.jpg", size: 9 }, 100), /\.ply, \.spz, \.splat, \.ksplat or \.sog/); assert.match(scanProblem({ name: "a.ply", size: 0 }, 100), /empty/);
  assert.match(scanProblem({ name: "a.ply", size: 9e8 }, 7e8), /900 MB.*700 MB/); assert.equal(scanProblem({ name: "a.ply", size: 5 }, 100), null);
  assert.equal(startsUpsideDown("a.ply"), true); assert.equal(startsUpsideDown("a.spz"), false);
});

test("a scan of any size is centred, and strays do not throw it off", () => {
  const points = Array.from({ length: 1000 }, (_, i) => [500 + (i % 10) * 4, 20 + Math.floor(i / 100) * 4, -300 + (Math.floor(i / 10) % 10) * 4]); points.push([1e6, 1e6, 1e6], [-1e6, 0, 0]);
  const { middle, scale, ground } = frameScan(points); assert.ok(Math.abs(middle[0] - 518) < 5 && Math.abs(middle[2] + 282) < 5); assert.ok(scale > 0.08 && scale < 0.3); assert.ok(ground < -1.5 && ground > -5);
  assert.deepEqual(frameScan([]), { middle: [0, 0, 0], scale: 1, ground: -1 }); assert.equal(frameScan([[1, 1, 1]]).scale, 3);
});

test("a tilted scan is stood level on its widest flat ground", () => {
  const tilt = 0.4, points = []; for (let i = 0; i < 1600; i++) { const x = (i % 40) / 10 - 2, z = Math.floor(i / 40) / 10 - 2, y = i % 5 ? 0 : (i * 7919 % 100) / 60; points.push([x, y * Math.cos(tilt) - z * Math.sin(tilt), y * Math.sin(tilt) + z * Math.cos(tilt)]); }
  const { up, height } = floorOf(points); assert.ok(Math.abs(height) < 0.06, `${height}`); assert.ok(up[1] * Math.cos(tilt) + up[2] * Math.sin(tilt) > 0.998, String(up)); assert.deepEqual(floorOf(points).up, up);
  assert.deepEqual(floorOf([]), { up: [0, 1, 0], height: null });
});

test("a scan is first seen from its open side", () => {
  const wall = []; for (let x = -3; x <= 3; x += 0.1) for (let y = -1; y < 2; y += 0.1) wall.push([x, y, 1.5, 0.05]);
  const [x, y, z] = clearView(wall, 1.2); assert.ok(z < 1.2, `${z}`); assert.equal(y, 1.2); assert.ok(Math.abs(Math.hypot(x, z) - 2.6) < 1e-9);
});

test("the content policy stays shut: WebAssembly starts only in Spark's worker", () => {
  // VIDEO-1: blob: is for playing a video only, never for a program.
  assert.doesNotMatch(JSON.parse(read("../src-tauri/tauri.conf.json")).app.security.csp.replace("; media-src 'self' blob:;", ";"), /unsafe-eval|blob:|worker-src|media-src/);
  const spark = read("../ui/vendor/spark/spark.min.js"); assert.match(spark.split("\n")[0], /MIT License/); assert.doesNotMatch(spark, /data:text\/javascript|WebAssembly\.compile\(/); assert.match(spark, /new Worker\(new URL\("\.\/spark-worker\.min\.js",import\.meta\.url\)/);
  assert.ok(existsSync(at("../ui/vendor/spark/spark-worker.min.js"))); assert.ok(existsSync(at("../ui/vendor/spark/LICENSE")));
});

test("she can open it herself, and it is reached like the other views", () => {
  const opened = [], hosts = { places: { open: request => { opened.push(request); return "words"; } }, aloud: false };
  openView({ view: "real_place", subject: "the woods" }, hosts); openView({ view: "real_place" }, hosts); openView({ view: "real_place", subject: "Atlantis" }, hosts);
  assert.deepEqual(opened, [{ place: "woods" }, { place: null }, { place: null }]);
  const html = read("../ui/index.html"); assert.match(html, /id="nav-places"/); assert.match(html, /<dialog id="places"/); assert.match(read("../ui/tool-library.mjs"), /"nav-places"/); assert.match(read("../ui/olympus-entities.mjs"), /"nav-places": "places"/); assert.ok(existsSync(at("../ui/assets/olympus/app-places.svg")));
  assert.match(read("../ui/places-view.mjs"), /CREDIT/);
});
