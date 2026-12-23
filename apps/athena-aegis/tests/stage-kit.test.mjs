// STAGE-1: the parts the full-screen 3D views share.
import assert from "node:assert/strict";
import { introduced } from "../ui/stage-kit.mjs";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import test from "node:test";
import { FINE } from "../ui/planet-maps.mjs";
import { VIEWS } from "../ui/physics-scene.mjs";
import { createPile, dominoPieces, templePieces, towerPieces } from "../ui/physics-sim.mjs";
import { SCENES, WORLDS } from "../ui/physics-source.mjs";

const at = path => new URL(`../${path}`, import.meta.url), read = path => readFileSync(at(path), "utf8");

test("every sharp planet picture is there, is small enough and has a small one to start with", () => {
  assert.deepEqual(readdirSync(at("ui/vendor/planets/4k/")).sort(), FINE.map(id => `${id}.webp`).sort());
  let total = 0; for (const id of FINE) { total += statSync(at(`ui/vendor/planets/4k/${id}.webp`)).size; assert.ok(existsSync(at(`ui/vendor/planets/${id}.webp`)), id); }
  assert.ok(total < 10e6, `${total} bytes`);
  const licence = read("ui/vendor/planets/LICENSE"); for (const id of FINE) assert.match(licence, new RegExp(`^  ${id} .*(?:mosaic|MDIM)`, "m"), id);
});

test("every part of three.js that a view asks for is in the bundle", () => {
  const names = new Set([...read("ui/vendor/three/three-pulse.min.js").match(/export\{[^}]*\}[^}]*$/)[0].matchAll(/(?:as |[{,])([A-Za-z]\w+)(?=[,}])/g)].map(m => m[1]));
  for (const file of readdirSync(at("ui/")).filter(name => /\.mjs$/.test(name))) {
    const code = read(`ui/${file}`); if (!code.includes("three-pulse.min.js") && !["stage-kit.mjs", "planet-maps.mjs", "sky-land.mjs", "sky-glass.mjs", "physics-drawn.mjs"].includes(file)) continue;
    for (const [, name] of code.matchAll(/(?<![\w.])T\.([A-Z]\w+)/g)) assert.ok(names.has(name), `${file} asks for ${name}`);
  }
});

test("each scene's floor holds its pieces, and past its edge they fall", () => {
  for (const { id } of SCENES) assert.ok(id === "orbits" ? VIEWS[id].plate === 0 : VIEWS[id].plate >= 8, id);   // Worlds need no floor.
  for (const { id, pull, gravity } of WORLDS) assert.ok(Math.abs(Number.parseFloat(pull) - gravity / 9.81) < 0.04, id);
  for (const [pieces, plate] of [[towerPieces(12), VIEWS.tower.plate], [dominoPieces(120), VIEWS.dominoes.plate], [templePieces(), VIEWS.temple.plate]]) for (const { at: [x, , z], size } of pieces) assert.ok(Math.hypot(x, z) + Math.max(size[0], size[2]) < plate);
  const pile = createPile([{ size: [0.5, 0.3, 0.5], at: [9, 0.3, 0], turn: 0, tint: 0 }], { gravity: 9.81, edge: 8.5 }); pile.push(0, 1, 0, 0.2); for (let i = 0; i < 90; i++) pile.run(1 / 60);
  assert.ok(pile.bodies[0].position.y < -1, String(pile.bodies[0].position.y));
});

test("a view is ready before its first picture, and big pictures come decoded and one at a time", () => {
  // Without this the page stands still for as long as the driver builds: 598 ms on a fast PC.
  for (const name of ["solar", "sky", "instrument"]) assert.match(read(`ui/${name}-scene.mjs`), /await finish\.ready\(\);\n {2}return Object\.freeze\(\{/, name);
  assert.match(read("ui/physics-view.mjs"), /await picture\.ready\(\); if \(!picture \|\| !root\.open\) return; picture\.start\(/);
  const maps = read("ui/planet-maps.mjs"); assert.doesNotMatch(maps, /new Image\(/); assert.match(maps, /createImageBitmap\([^\n]*imageOrientation[^\n]*premultiplyAlpha: "none", colorSpaceConversion: "none"/);
  assert.equal((maps.match(/inTurn\(\(\) => put\(image, 2\)\)/g) ?? []).length, 2);
});

test("a scene built of several kinds of stone names them, and each shader is built before it is used", () => {
  const kit = read("ui/stage-kit.mjs"), chess = read("ui/chess-scene.mjs"); assert.match(kit, /export function carve\(T, material, \{[^}]*kinds = kind === null \? \[0, 1, 2\] : \[kind\]/); assert.match(chess, /\[light \? 0 : 3\]/, "dark squares are night stone");
  for (const name of readdirSync(at("ui/")).filter(file => file.endsWith("-scene.mjs"))) { const code = read(`ui/${name}`); for (const line of code.split("\n")) if (/(?<![\w.])hall\(T/.test(line)) assert.match(line, /await hall\(T/, `${name}: the hall is ready later`); if (/finishing\(T/.test(code)) assert.match(code, /finish(?:ed)?\.ready/, name); }
});

test("every material is drawn once on one dot before the first picture, a few at a time, and all is as it was after", async () => {
  const port = { at: [0, 0, 800, 600], clone() { return { at: [...this.at] }; }, set(...at) { this.at = at; }, copy(other) { this.at = [...other.at]; } }, material = name => ({ name, visible: true }), [a, b, c, off] = ["a", "b", "c", "off"].map(material); off.visible = false;
  const things = [{ material: a, frustumCulled: true }, { material: [a, b], frustumCulled: false }, { material: c, frustumCulled: true }, { material: off, frustumCulled: true }, {}], drawn = []; let time = 0, waits = 0, lost = false;
  const into = { viewport: port }, renderer = { shadowMap: { autoUpdate: true }, getContext: () => ({ isContextLost: () => lost }), getRenderTarget: () => null, setRenderTarget() {}, render() { time += 5; drawn.push([a, b, c, off].filter(m => m.visible).map(m => m.name).join("")); assert.deepEqual(port.at, [0, 0, 1, 1]); assert.equal(renderer.shadowMap.autoUpdate, false); } }, scene = { traverse: act => things.forEach(act) };
  const run = () => introduced(renderer, scene, {}, into, { most: 6, wait: async () => { waits++; }, clock: () => time });
  await run(); assert.deepEqual(drawn, ["a", "b", "c"]); assert.equal(waits, 1); assert.deepEqual([a, b, c, off].map(m => m.visible), [true, true, true, false]); assert.deepEqual(things.map(t => t.frustumCulled), [true, false, true, true, undefined]); assert.deepEqual(port.at, [0, 0, 800, 600]); assert.equal(renderer.shadowMap.autoUpdate, true);
  lost = true; await run(); assert.equal(drawn.length, 3, "a picture that is gone is not drawn on"); assert.ok(a.visible);
});
