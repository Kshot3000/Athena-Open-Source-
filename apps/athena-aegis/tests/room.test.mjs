import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createTracker, createTurns, floorAt, lensOf, levelTurn, project, pyramid, toWorld, turnOf } from "../ui/room-track.mjs";
import { SIZES, parseRoomRequest, roomAnswer } from "../ui/room-source.mjs";
import { plainView } from "../ui/everyday-asks.mjs";
import { openView } from "../ui/view-tool.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const near = (a, b, by, what) => a.forEach((n, i) => assert.ok(Math.abs(n - b[i]) <= by, `${what}: ${a} is not ${b}`));

test("asking for her in the room opens the view at the right size", () => {
  for (const [text, size] of [["Athena, come stand in my room", "life"], ["show yourself in my living room", "life"], ["let me see you in AR", "life"], ["open augmented reality", "life"], ["Can you appear in front of me?", "life"], ["put yourself on my desk", "small"], ["stand on the kitchen table", "small"], ["/ar", "life"], ["/room table", "small"]])
    assert.deepEqual(parseRoomRequest(plainView(text)), { size }, text);
  for (const text of ["what is in my room", "clean my room", "what is augmented reality?", "turn on hand control", "put milk on my list", "show me my desktop", "come on", "show me a map of my home town", "/arrange my files", "stand up"]) assert.equal(parseRoomRequest(plainView(text)), null, text);
  for (const { id } of SIZES) assert.match(roomAnswer({ size: id }), /Press Turn on camera.*stays on this device/);
});

test("the motion sensor's angles become the way the camera looks", () => {
  const looks = (...angles) => toWorld(turnOf(...angles), [0, 0, -1]), up = (...angles) => toWorld(turnOf(...angles), [0, 1, 0]);
  near(looks(0, 0, 0), [0, -1, 0], 1e-9, "flat on a table it looks down");
  near(looks(0, 90, 0), [0, 0, -1], 1e-9, "upright it looks ahead"); near(up(0, 90, 0), [0, 1, 0], 1e-9, "upright");
  near(looks(90, 90, 0), [-1, 0, 0], 1e-9, "a quarter turn to the left");
  near(turnOf(0, 60, 0), levelTurn(30), 1e-9, "tipped down 30 degrees");
  // On its side the screen turns with the phone, and the picture stays upright.
  near(looks(0, 0, -90, 90), [1, 0, 0], 1e-9, "on its left side"); near(up(0, 0, -90, 90), [0, 1, 0], 1e-9, "on its left side");
});

test("a tapped spot on the floor is drawn back where it was tapped", () => {
  const lens = lensOf(390, 844), pose = { at: [0.3, 1.4, -0.2], turn: turnOf(25, 62, 4) };
  for (const [x, y] of [[195, 600], [60, 800], [380, 500]]) { const spot = floorAt(lens, pose, x, y), back = project(lens, pose, spot); near([spot[1], back.x, back.y], [0, x, y], 1e-6, "there and back"); }
  assert.equal(floorAt(lens, { at: [0, 1.4, 0], turn: levelTurn(0) }, 195, 100), null, "above the horizon"); assert.equal(project(lens, pose, [0.3, 1.4, 5]), null, "behind the camera");
});

test("sensor readings are lined up with the moment of the picture", () => {
  const turns = createTurns(); assert.equal(turns.at(5), null); turns.add(levelTurn(20), 0); turns.add(levelTurn(30), 100);
  near(turns.at(50), levelTurn(25), 1e-3, "half way"); near(turns.at(400), levelTurn(30), 1e-9, "the newest"); assert.ok(Math.abs(turns.speed(50) - 1.745) < 0.02);
});

// A drawn floor, seen by a camera whose real place is known.
function random(seed) { let s = seed; return () => (s = s * 48271 % 2147483647) / 2147483647; }
function floor(seed = 3) {
  const next = random(seed), layers = [[0.06, 1], [0.13, 1], [0.37, 0.7]].map(([step, much]) => ({ step, much, cells: Float32Array.from({ length: 4096 }, () => next() - 0.5) }));
  return (x, z) => { let light = 128; for (const { step, much, cells } of layers) { const u = x / step + 1000, w = z / step + 1000, i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j, at = (p, q) => cells[(p & 63) + (q & 63) * 64]; light += 110 * much * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b); } return light; };
}
function walk(seconds, move, { surface = floor(), wrong = 0 } = {}) {
  const lens = lensOf(180, 320), eyes = createTracker(lens), noise = random(11), off = []; let pose;
  for (let i = 0; i < seconds * 20; i++) {
    const t = i / 20, { at, alpha, beta } = move(t), turn = turnOf(alpha, beta, 0), grey = new Float32Array(180 * 320);
    for (let y = 0; y < 320; y++) for (let x = 0; x < 180; x++) { const p = floorAt(lens, { at, turn }, x, y, 30); grey[y * 180 + x] = (p ? surface(p[0], p[2]) : 90) + (noise() - 0.5) * 4; }
    pose = eyes.see(pyramid(grey, 180, 320), turnOf(alpha + wrong * Math.sin(t), beta, 0), { near: [0, 0, -2] }); off.push(Math.hypot(...pose.at.map((n, k) => n - at[k])));
  }
  return { worst: Math.max(...off), marks: eyes.marks };
}

test("she stays in place: the camera is followed to within two centimetres as it walks and turns", () => {
  const still = walk(1.5, () => ({ at: [0, 1.4, 0], alpha: 0, beta: 55 })); assert.ok(still.worst < 0.005, `still ${still.worst}`);
  const path = t => ({ at: [0.8 * Math.sin(t * 0.8), 1.4 + 0.05 * Math.sin(t * 3), -0.7 * (1 - Math.cos(t * 0.7))], alpha: 18 * Math.sin(t * 0.8), beta: 55 + 5 * Math.sin(t * 1.3) });
  const walked = walk(5, path); assert.ok(walked.worst < 0.02, `walked ${walked.worst}`); assert.ok(walked.marks > 8);
  const rough = walk(5, path, { wrong: 1 }); assert.ok(rough.worst < 0.12, `a sensor one degree out: ${rough.worst}`);
});

test("a bare floor gives nothing to follow, and she stays where the sensor puts her", () => {
  const bare = walk(1, () => ({ at: [0, 1.4, 0], alpha: 0, beta: 55 }), { surface: () => 120 }); assert.equal(bare.marks, 0); assert.ok(bare.worst < 1e-6);
});

test("the camera starts only from its button, and stops with the view", () => {
  const view = read("../ui/room-view.mjs"), app = read("../ui/app.js");
  assert.equal(view.match(/getUserMedia\(/g).length, 1); assert.equal(view.match(/void start\(\)/g).length, 1); assert.match(view, /ui\.start\.addEventListener\("click", \(\) => void start\(\)\)/);
  assert.match(view, /audio: false/); assert.match(view, /addEventListener\("close", \(\) => \{ stop\(\)/); assert.match(view, /document\.hidden && run\) stop/); assert.doesNotMatch(view, /localStorage|fetch\(|invoke/);
  const at = app.indexOf("parseRoomRequest(asked)"); assert.ok(at > 0 && at < app.indexOf("parseWorldRequest(asked)"));
  const seen = [], room = { open: request => { seen.push(request); return roomAnswer(request); } }; assert.match(openView({ view: "in_your_room" }, { room }).answer, /Press Turn on camera/); assert.equal(seen.length, 1);
});
