import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WAVE, createCradle, createPile, dominoPieces, fallAt, fallTime, swingRate, towerPieces, waveAngle, waveLength } from "../ui/physics-sim.mjs";
import { SCENES, WORLDS, parsePhysicsRequest, physicsAnswer, worldById } from "../ui/physics-source.mjs";
import { plainView } from "../ui/everyday-asks.mjs";
import { openView } from "../ui/view-tool.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not ${b}`);
const run = (pile, seconds) => { for (let i = 0; i < seconds * 60; i++) pile.run(1 / 60); };

test("plain requests open the playground on the right thing and world", () => {
  for (const [text, scene, world] of [["show me the physics playground", "tower", "earth"], ["open the physics sandbox on the moon", "tower", "moon"], ["Athena, can you knock down a tower on Jupiter?", "tower", "jupiter"], ["let's knock over some dominoes", "dominoes", "earth"], ["show me Newton’s cradle", "cradle", "earth"], ["show me a pendulum wave on mars", "wave", "mars"],
    ["What's gravity like on the Moon?", "race", "moon"], ["how fast do things fall on Mars?", "race", "mars"], ["drop a ball on Jupiter", "race", "jupiter"], ["compare gravity on different planets", "race", "earth"], ["/physics dominoes mars", "dominoes", "mars"], ["knock the tower down in zero gravity", "tower", "space"]]) assert.deepEqual(parsePhysicsRequest(plainView(text)), { scene, world }, text);
});

test("questions and other work stay with Athena", () => {
  for (const text of ["what is gravity", "explain physics to me", "help me with my physics homework", "order me a dominos pizza", "show me the eiffel tower", "drop the meeting on Friday", "how fast do things fall", "who invented the pendulum", "build a website", "show me my files", "play dominoes\nplease", ""]) assert.equal(parsePhysicsRequest(plainView(text)), null, text);
});

test("a tower stands until something hits it", () => {
  for (const gravity of [1.62, 9.81, 24.79]) {
    const pile = createPile(towerPieces(12), { gravity }); for (const body of pile.bodies) body.wakeUp(); run(pile, 4); assert.equal(pile.fallen(), 0, `stands at ${gravity}`); assert.equal(pile.still, true);
    pile.throwBall([10, 4, 19], [0, 4, 0]); run(pile, 4); assert.ok(pile.fallen() > 15, `falls at ${gravity}`); assert.ok(pile.hits.length > 0); pile.dropBall(); assert.equal(pile.bodies.length, 36);
  }
});

test("with no gravity a touched tower drifts and never lands", () => {
  const pile = createPile(towerPieces(6), { gravity: 9.81 }); pile.setGravity(0); run(pile, 4); assert.equal(pile.still, false); assert.ok(pile.bodies.at(-1).position.y > pile.bodies.at(-1).home.y + 0.3);
});

test("one push brings every domino down, faster where gravity is stronger", () => {
  const time = gravity => { const pieces = dominoPieces(120), pile = createPile(pieces, { gravity, slip: 0, grip: 1, settle: true }), push = 3 * Math.sqrt(gravity / 9.81); pile.push(0, Math.sin(pieces[0].turn) * push, Math.cos(pieces[0].turn) * push, 1); let t = 0; while (pile.fallen() < 120 && t < 30) { run(pile, 0.5); t += 0.5; } return t; };
  const moon = time(1.62), earth = time(9.81); assert.ok(earth < 9, `Earth ${earth}`); assert.ok(moon < 25 && moon > earth * 1.8, `Moon ${moon}`);
});

test("a held block follows the hand and is let go", () => {
  const pile = createPile(towerPieces(4), { gravity: 9.81 }); pile.grab(10, [0, 3, 0]); assert.equal(pile.held, 10); for (let i = 0; i < 90; i++) { pile.drag([6, 3, 0]); pile.run(1 / 60); } near(pile.bodies[10].position.x, 6, 0.6, "held"); near(pile.bodies[10].position.y, 3, 0.6, "held"); pile.release(); run(pile, 2); assert.ok(pile.bodies[10].position.y < 1.2);
});

test("the cradle sends out as many balls as were lifted, and as high", () => {
  for (const lifted of [1, 2, 3]) {
    const c = createCradle({ gravity: 9.81 }), high = new Float64Array(5); c.lift(lifted, 0.7); let out = 0; for (let i = 0; i < 150; i++) { c.run(1 / 60); for (let k = 0; k < 5; k++) high[k] = Math.max(high[k], c.angle[k]); }
    out = high.filter(a => a > 0.5).length; assert.equal(out, lifted); near(Math.max(...high), 0.7, 0.05, "height"); assert.ok(c.clicks.length);
  }
  const c = createCradle({ gravity: 9.81 }); c.hold(0, -0.8); for (let i = 0; i < 60; i++) c.run(1 / 60, 0); assert.equal(c.angle[0], -0.8); assert.ok(c.angle.slice(1).every(a => Math.abs(a) < 1e-9));
});

test("the pendulums start together and meet again", () => {
  for (let i = 0; i < WAVE.count; i++) { near(waveAngle(i, WAVE.seconds), WAVE.swing, 1e-9, "meet again"); const swing = 2 * Math.PI * Math.sqrt(waveLength(i) / 4 / 9.81); near(swing, WAVE.seconds / (WAVE.first + i), 1e-9, "length gives the swing"); }
  assert.notEqual(waveAngle(0, 7).toFixed(2), waveAngle(5, 7).toFixed(2)); near(swingRate(1.62), 0.406, 0.001, "Moon"); assert.equal(swingRate(0), 0);
});

test("falling times are right and are the ones she says", () => {
  near(fallTime(10, 9.81), 1.428, 0.001, "Earth"); near(fallTime(10, 1.62), 3.514, 0.001, "Moon"); near(fallTime(10, 24.79), 0.898, 0.001, "Jupiter"); assert.equal(fallTime(10, 0), Infinity);
  assert.equal(fallAt(10, 9.81, 0), 10); near(fallAt(10, 9.81, 1), 5.095, 0.001, "after a second"); for (let t = 0; t < 12; t += 0.05) assert.ok(fallAt(10, 1.62, t) >= 0); assert.equal(fallAt(10, 9.81, 60), 0);
  assert.match(physicsAnswer({ scene: "race", world: "moon" }), /one sixth of Earth's\. A ball takes 3\.5 seconds to fall ten metres, and 1\.4 seconds on Earth/);
  for (const { id: scene } of SCENES) for (const { id: world } of WORLDS) { const words = physicsAnswer({ scene, world }); assert.ok(words.length > 20 && !/undefined|NaN|Infinity/.test(words), `${scene} ${world}`); } assert.equal(worldById("earth").gravity, 9.81);
});

test("she can open it herself, and it ships with its licence", () => {
  const seen = [], physics = { open: request => { seen.push(request); return physicsAnswer(request); } };
  assert.match(openView({ view: "physics", subject: "falling on mars" }, { physics }).answer, /On Mars/); openView({ view: "physics" }, { physics }); assert.deepEqual(seen, [{ scene: "race", world: "mars" }, { scene: "tower", world: "earth" }]);
  assert.match(read("../ui/vendor/cannon/LICENSE"), /cannon\.js Authors[\s\S]*Permission is hereby granted/); assert.match(read("../ui/vendor/cannon/cannon-es.min.js").split("\n")[0], /MIT/);
  const app = read("../ui/app.js"), at = app.indexOf("parsePhysicsRequest(asked)"); assert.ok(at > 0 && at < app.indexOf("parseWorldRequest(asked)"));
});
test("a tower stays a tower when it is falling", () => assert.deepEqual(parsePhysicsRequest("/physics tower falling on mars"), { scene: "tower", world: "mars" }));
