import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TEMPLE_AIM, WAVE, createCradle, createPile, dominoPieces, fallAt, fallTime, swingRate, templePieces, towerPieces, waveAngle, waveLength } from "../ui/physics-sim.mjs";
import { CHAOS, FALLERS, ORBITS, createChaos, createOrbits, createSilk, fallTimeInAir, fallenInAir, ringSpeed, topSpeed } from "../ui/physics-toys.mjs";
import { DROP, PILES, PULLED, SCENES, WORLDS, parsePhysicsRequest, physicsAnswer, worldById } from "../ui/physics-source.mjs";
import { plainView } from "../ui/everyday-asks.mjs";
import { openView } from "../ui/view-tool.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not ${b}`);
const run = (pile, seconds) => { for (let i = 0; i < seconds * 60; i++) pile.run(1 / 60); };

test("plain requests open the playground on the right thing and world", () => {
  for (const [text, scene, world] of [["show me the physics playground", "temple", "earth"], ["open the physics sandbox on the moon", "temple", "moon"], ["Athena, can you knock down a tower on Jupiter?", "tower", "jupiter"], ["let's knock over some dominoes", "dominoes", "earth"], ["show me Newton’s cradle", "cradle", "earth"], ["show me a pendulum wave on mars", "wave", "mars"],
    ["What's gravity like on the Moon?", "race", "moon"], ["how fast do things fall on Mars?", "race", "mars"], ["drop a ball on Jupiter", "race", "jupiter"], ["compare gravity on different planets", "race", "earth"], ["/physics dominoes mars", "dominoes", "mars"], ["knock the tower down in zero gravity", "tower", "space"],
    ["knock down a temple on the moon", "temple", "moon"], ["show me a double pendulum", "chaos", "earth"], ["show me what chaos looks like", "chaos", "earth"], ["throw a planet around a star", "orbits", "earth"], ["how does gravity bend space", "orbits", "earth"], ["drop a silk cloth over a ball", "silk", "earth"], ["drop a hammer and a feather on the moon", "race", "moon"]]) assert.deepEqual(parsePhysicsRequest(plainView(text)), { scene, world }, text);
});

test("questions and other work stay with Athena", () => {
  for (const text of ["what is gravity", "explain physics to me", "help me with my physics homework", "order me a dominos pizza", "show me the eiffel tower", "drop the meeting on Friday", "how fast do things fall", "who invented the pendulum", "build a website", "show me my files", "play dominoes\nplease", "where can I buy silk", "what is a star", "show me pictures of a greek temple", "my life is chaos", ""]) assert.equal(parsePhysicsRequest(plainView(text)), null, text);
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
  assert.match(openView({ view: "physics", subject: "falling on mars" }, { physics }).answer, /On Mars/); openView({ view: "physics" }, { physics }); assert.deepEqual(seen, [{ scene: "race", world: "mars" }, { scene: "temple", world: "earth" }]);
  assert.match(read("../ui/vendor/cannon/LICENSE"), /cannon\.js Authors[\s\S]*Permission is hereby granted/); assert.match(read("../ui/vendor/cannon/cannon-es.min.js").split("\n")[0], /MIT/);
  const app = read("../ui/app.js"), at = app.indexOf("parsePhysicsRequest(asked)"); assert.ok(at > 0 && at < app.indexOf("parseWorldRequest(asked)"));
});
test("a tower stays a tower when it is falling", () => assert.deepEqual(parsePhysicsRequest("/physics tower falling on mars"), { scene: "tower", world: "mars" }));

test("a temple stands by its own weight, falls to one ball, and time puts every stone back", () => {
  for (const gravity of [1.62, 9.81]) { const pile = createPile(templePieces(), { gravity }); for (const body of pile.bodies) body.wakeUp(); run(pile, 4); assert.equal(pile.fallen(), 0, `stands at ${gravity}`); }
  // Seen on Alien, 2026-12-23: the button's ball moved 6 of 40 stones. From the opening view it brings the roof down, on Earth and on the Moon.
  for (const gravity of [1.62, 9.81]) for (const aim of [TEMPLE_AIM.low, TEMPLE_AIM.high]) { const pile = createPile(templePieces(), { gravity, slip: 0.42, grip: 0.6, edge: 9 }); pile.throwBall([7.7, 5.2, 13.5], [0, aim, TEMPLE_AIM.z]); run(pile, 4); assert.ok(pile.fallen() > 25, `${gravity} ${aim}: ${pile.fallen()}`); }
  const pieces = templePieces(), pile = createPile(pieces, { gravity: 9.81 }), home = pile.bodies.map(b => [b.position.x, b.position.y, b.position.z]);
  pile.throwBall([10, 5, 19], [0, 2.4, 0]); run(pile, 5); assert.ok(pile.fallen() > 20, String(pile.fallen())); assert.ok(pile.past > 200);
  let steps = 0; while (pile.back(3)) assert.ok(++steps < 400); assert.equal(pile.fallen(), 0); assert.equal(pile.past, 0); assert.equal(pile.still, true); assert.equal(pile.bodies.length, pieces.length, "the ball is out of the way");
  pile.bodies.forEach((b, i) => near(b.position.distanceTo({ x: home[i][0], y: home[i][1], z: home[i][2] }), 0, 0.02, "stone " + i));
  assert.deepEqual(PILES, ["temple", "tower", "dominoes"]); for (const id of [...PILES, ...PULLED]) assert.ok(SCENES.some(s => s.id === id), id);
});

test("two-armed pendulums that start alike part, sooner where gravity is stronger, and none gains or loses", () => {
  const until = gravity => { const c = createChaos({ gravity }); for (let i = 0; i < 60 * 20 && !c.split; i++) c.run(1 / 60); return c.split; }, earth = until(9.81);
  assert.ok(earth > 2 && earth < 8, `Earth ${earth}`); assert.ok(until(1.62) > earth * 1.8);
  const c = createChaos({ gravity: 9.81 }), before = [0, 1, 2, 3, 4].map(i => c.energy(i)); assert.ok(c.spread() < 0.01); for (let i = 0; i < 600; i++) c.run(1 / 60); before.forEach((e, i) => near(c.energy(i) / e, 1, 1e-4, "energy")); assert.ok(c.spread() > CHAOS.parted);
  c.hold(2, -1.5); const [, , x, y] = c.place(0); near(x, 2, 0.02, "held"); near(y, -1.5, 0.02, "held"); c.run(1); assert.deepEqual(c.place(0).slice(2), [x, y]); c.release(); c.run(0.05); assert.notDeepEqual(c.place(0).slice(2), [x, y]);
});

test("worlds go round their star, one put down goes round too, and one thrown at the star is gone", () => {
  const sim = createOrbits({ dust: 40 }), far = () => sim.bodies.map(b => Math.hypot(b.x, b.z)), start = far(); for (let i = 0; i < 60 * 30; i++) sim.run(1 / 60);
  assert.equal(sim.bodies.length, 3); far().forEach((r, i) => near(r / start[i], 1, 0.12, "stays on its way")); near(ringSpeed(4), Math.sqrt(ORBITS.star / 4), 1e-9, "round");
  const put = sim.circle(0, 7.5, 0.4); near(Math.hypot(put.x, put.z), 7.5, 1e-9, "there"); near(put.x * put.u + put.z * put.w, 0, 1e-9, "sideways"); assert.equal(sim.bodies.length, 4);
  sim.add(8, 0, -6, 0, 0.4); const way = sim.path(8, 0, -6, 0); assert.ok(way.length > 4); near(way[1], 0, 0.8, "straight in"); for (let i = 0; i < 180; i++) sim.run(1 / 60); assert.equal(sim.swallowed, 1); assert.ok(sim.events.some(e => e.kind === "star"));
  for (let i = 0; i < 20; i++) sim.circle(12 + i * 0.9, i, 0.1); assert.ok(sim.bodies.length <= ORBITS.most); sim.reset(); assert.equal(sim.bodies.length, 3); assert.equal(sim.swallowed, 0);
});

test("silk falls over the ball without stretching, and comes to rest", () => {
  const silk = createSilk({ gravity: 9.81, air: 1.217, many: 31 }); let worst = 0; for (let i = 0; i < 60 * 5; i++) { silk.run(1 / 60); worst = Math.max(worst, silk.stretch); }
  assert.ok(worst < 1.25, `stretch ${worst}`); let low = Infinity, high = -Infinity; for (let i = 1; i < silk.at.length; i += 3) { assert.ok(Number.isFinite(silk.at[i])); low = Math.min(low, silk.at[i]); high = Math.max(high, silk.at[i]); } near(high, 3.55, 0.2, "over the ball"); near(low, 0.05, 0.05, "on the floor");
  const hit = silk.under([0, 12, 0], [0, -1, 0], 0.6); assert.ok(hit); silk.grab(hit.index); silk.drag([0, 7, 0]); for (let i = 0; i < 60; i++) silk.run(1 / 60); assert.ok(silk.at[hit.index * 3 + 1] > 5); silk.release(); assert.equal(silk.under([0, 12, 0], [0, 1, 0], 0.6), null);
});

test("a feather falls with a ball where there is no air, and long after it on Earth", () => {
  for (const { id, gravity, air } of WORLDS) { if (!gravity) continue; const [ball, feather] = [FALLERS.ball, FALLERS.feather].map(thing => fallTimeInAir(thing, DROP, gravity, air)); near(ball, fallTime(DROP, gravity), 0.02, `ball ${id}`); if (id === "moon") assert.equal(feather, ball); else assert.ok(feather > ball * 1.15, id); for (const thing of [FALLERS.ball, FALLERS.feather]) near(fallenInAir(thing, gravity, air, fallTimeInAir(thing, DROP, gravity, air)), DROP, 1e-6, "there and back"); }
  near(topSpeed(FALLERS.feather, 9.81, 1.217), 1.16, 0.02, "metres a second"); assert.match(physicsAnswer({ scene: "race" }), /ball takes 1\.4 seconds and the feather 8\.7 seconds, because air holds it up/);
});

test("the other things are made ready while the first one stands", () => {
  // Alien, 2026-12-23: silk chosen five seconds after the first opening took 3 to 4 seconds to appear, the temple standing under its words meanwhile.
  const view = read("../ui/physics-view.mjs"), scene = read("../ui/physics-scene.mjs"), kit = read("../ui/stage-kit.mjs");
  assert.match(view, /picture\.start\([^;]+\); const first = picture; void host\.wait\(\d+\)\.then\(\(\) => \{ if \(picture === first && root\.open\) void first\.warm\(\{ orbits: createOrbits/);
  // What is warmed is made by the same makers as what is shown, so the two cannot drift apart.
  for (const maker of ["steelSkin", "beadSkin", "raceSkin", "stringSkin", "dotSkin", "drawSilk", "drawOrbits", "createTrails"]) assert.ok(scene.split(`${maker}(`).length > 2, maker);
  const warm = scene.slice(scene.indexOf("async function warm("), scene.indexOf("// --- Camera and frame")); assert.match(warm, /if \(phone \|\| kept\) return/); assert.match(warm, /void finish\.warm\(\[one\]\); await breath\(\)/); assert.doesNotMatch(warm, /finish\.ready|fresh\(\)|stage\.add|scene\.add/, "nothing is shown or waited for");
  assert.match(scene, /for \(const skin of new Set\(kept \?\? \[\]\)\) skin\.dispose\(\); kept = null;/);
  assert.match(kit, /export function warmed\(/); assert.doesNotMatch(kit.slice(kit.indexOf("export function warmed("), kit.indexOf("const depths")), /introduced|\.render\(/, "warming draws nothing");
  assert.match(kit, /\$\{map \? "map" : ""\}/, "a shadow of something with a picture is its own program");
});

test("what a chosen thing waited for can be read, so a wait seen on a real PC can be told apart", () => {
  // Alien, round 5: silk moved 0.8 s after it was chosen, with every program built beforehand. Here that wait is 0.07 s, so it is the graphics driver's.
  const view = read("../ui/physics-view.mjs"), scene = read("../ui/physics-scene.mjs"), kit = read("../ui/stage-kit.mjs");
  assert.match(kit, /return \{ built: Math\.round\(between - from\), used: Math\.round\(performance\.now\(\) - between\) \};/);
  assert.match(scene, /void finish\.ready\(\)\.then\(took => \{ if \(mine === waits\) \{ waits = 0; waited = took \?\? null;/);
  assert.match(view, /waited: picture\?\.waited \?\? null,/);
});
