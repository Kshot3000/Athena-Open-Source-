// HANDS-1: reading a hand, following it, and what it may do.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { GRACE, REACH, aim, createHandTracker, holds, measure, parseHandsRequest } from "../ui/hand-source.mjs";
import { createHandDriver } from "../ui/hand-driver.mjs";
import { handAt, POSES } from "./hand-poses.mjs";

const ui = new URL("../ui/", import.meta.url), read = name => readFileSync(new URL(name, ui), "utf8");
const at = (pose, x, y) => handAt(pose, x, y, REACH);

test("a pinch and a fist hold, an open hand does not", () => {
  assert.equal(holds(measure(POSES.open)), false);
  assert.equal(holds(measure(POSES.pinch)), true);
  assert.equal(holds(measure(POSES.fist)), true);
  assert.equal(holds(measure(POSES.open), true), false, "opening the hand lets go");
  // Size and turn do not matter.
  const turned = POSES.pinch.map(({ x, y }) => ({ x: -y * .2, y: x * .2, z: 0 }));
  assert.equal(holds(measure(turned)), true);
  // Between the two, a hold is kept but not begun.
  const between = { pinch: .65, straight: .85, curl: 1.3 };
  assert.equal(holds({ pinch: .5, straight: .97, curl: 1.3 }), false, "a thumb beside a flat hand is not a pinch");
  assert.equal(holds(between), false); assert.equal(holds(between, true), true);
});

test("aim mirrors the picture and stays on the screen", () => {
  for (const [x, y] of [[0, 0], [.25, .8], [1, 1]]) { const spot = aim(at("open", x, y).points); assert.ok(Math.abs(spot.x - x) < 1e-9 && Math.abs(spot.y - y) < 1e-9); }
  const beyond = aim(at("open", 1.4, -.3).points); assert.deepEqual(beyond, { x: 1, y: 0 });
});

test("the tracker needs two frames to grab, forgives a blurred frame, and keeps each hand's identity", () => {
  const tracker = createHandTracker(); let now = 0;
  const see = (...hands) => tracker.update(hands, now += 33);
  const [first] = see(at("open", .3, .5));
  assert.equal(see(at("pinch", .3, .5))[0].hold, false);
  assert.equal(see(at("pinch", .3, .5))[0].hold, true);
  assert.equal(see()[0].hold, true, "one lost frame does not let go");
  const both = see(at("open", .8, .5), at("pinch", .3, .5));
  assert.equal(both.length, 2); assert.equal(both[0].id, first.id); assert.equal(both[0].hold, true); assert.equal(both[1].hold, false);
  const swapped = see(at("pinch", .3, .5), at("open", .8, .5));
  assert.deepEqual(swapped.map(hand => hand.id), both.map(hand => hand.id));
  now += GRACE + 40; assert.deepEqual(see(), []);
});

function rig(pick = () => ({ target: "canvas", surface: "canvas", press: false })) {
  const sent = []; let now = 0;
  const driver = createHandDriver({ size: () => ({ width: 1000, height: 800 }), pick, send: (kind, target, detail) => sent.push({ kind, target, ...detail }) });
  const run = (hands, frames = 20) => { let last; driver.update(hands.map(([id, x, y, hold]) => ({ id, x, y, hold, points: [] }))); for (let i = 0; i < frames; i++) last = driver.frame(now += 16); return last; };
  return { sent, run, driver, kinds: () => sent.map(item => item.kind).filter((kind, i, all) => kind !== all[i - 1]) };
}

test("pinch and move drags, and a slow release stops there", () => {
  const { sent, run, kinds } = rig();
  run([[1, .5, .5, false]]); sent.length = 0;
  assert.equal(run([[1, .5, .5, true]]).doing, "hold");
  assert.equal(run([[1, .7, .5, true]], 60).doing, "turn");
  run([[1, .7, .5, false]]);
  assert.deepEqual(kinds().filter((kind, i) => i || kind !== "pointermove").slice(0, 3), ["pointerdown", "pointermove", "pointerup"]);
  const up = sent.find(item => item.kind === "pointerup"); assert.ok(up.x > 670 && up.x <= 700.5, String(up.x));
  assert.ok(!kinds().includes("click"));
});

test("letting go in motion throws, and the throw comes to rest", () => {
  const { sent, run } = rig();
  run([[1, .2, .5, true]]); run([[1, .8, .5, true]], 6); sent.length = 0;
  run([[1, .8, .5, false]], 200);
  const up = sent.findIndex(item => item.kind === "pointerup"), moves = sent.slice(0, up).filter(item => item.kind === "pointermove");
  assert.ok(up > 0 && moves.length > 10);
  for (let i = 1; i < moves.length; i++) assert.ok(moves[i].x >= moves[i - 1].x);
});

test("a short pinch with a trembling hand opens an orb, and a long one does not", () => {
  const orb = { target: "orb", surface: "stage", press: true }, short = rig(() => orb);
  assert.equal(short.run([[1, .5, .5, false]]).doing, "ready");
  short.run([[1, .505, .5, true]], 8); short.run([[1, .5, .505, false]], 4);
  assert.deepEqual(short.sent.filter(item => ["pointerdown", "pointerup", "click"].includes(item.kind)).map(item => item.kind), ["pointerdown", "pointerup", "click"]);
  const long = rig(() => orb); long.run([[1, .5, .5, true]], 100); long.run([[1, .5, .5, false]], 4);
  assert.ok(!long.sent.some(item => item.kind === "click")); assert.ok(long.sent.some(item => item.kind === "pointercancel"));
});

test("two hands zoom in as they part, out as they close, and never drag or pick", () => {
  const { sent, run } = rig();
  run([[1, .4, .5, true]]); sent.length = 0;
  run([[1, .4, .5, true], [2, .6, .5, true]]); run([[1, .2, .5, true], [2, .8, .5, true]], 60);
  const zoomed = sent.filter(item => item.kind === "wheel");
  assert.ok(zoomed.length > 15 && zoomed.every(item => item.deltaY < 0)); assert.equal(sent.find(item => item.kind !== "pointermove").kind, "pointercancel");
  sent.length = 0; run([[1, .4, .5, true], [2, .6, .5, true]], 60); assert.ok(sent.length && sent.every(item => item.kind === "wheel" && item.deltaY > 0));
  // Opening one hand first must not turn the view with the other.
  sent.length = 0; run([[1, .3, .5, true], [2, .6, .5, false]]); assert.ok(!sent.some(item => item.kind === "pointerdown"));
});

test("nothing happens where a hand may not touch, and a lost hand lets go without picking", () => {
  const out = rig(() => null); out.run([[1, .5, .5, false]]); out.run([[1, .5, .5, true]]); out.run([[1, .5, .5, false]]); assert.deepEqual(out.sent, []);
  const gone = rig(() => ({ target: "orb", surface: "stage", press: true })); gone.run([[1, .5, .5, true]], 5); gone.run([], 3);
  assert.ok(gone.sent.some(item => item.kind === "pointercancel")); assert.ok(!gone.sent.some(item => item.kind === "click"));
});

test("plain words ask for hand control, and other sentences do not", () => {
  for (const words of ["turn on hand control", "Athena, can you turn on hand controls?", "/hands", "let me control you with my hands", "Can I move the globe with my hands?", "start hand tracking", "use my hands"]) assert.deepEqual(parseHandsRequest(words), { on: true }, words);
  for (const words of ["stop hand control", "turn hand tracking off", "turn off the camera"]) assert.deepEqual(parseHandsRequest(words), { on: false }, words);
  for (const words of ["", "give me a hand with this letter", "how do hand controls work?", "who invented gesture control", "use hand cream", "turn on the lights"]) assert.equal(parseHandsRequest(words), null, words);
});

test("the tracker files are pinned, licensed, and report nothing to anyone", () => {
  const folder = new URL("vendor/hands/", ui), manifest = JSON.parse(readFileSync(new URL("manifest.json", folder), "utf8"));
  assert.deepEqual(readdirSync(folder).filter(name => name !== "manifest.json").sort(), Object.keys(manifest.files).sort());
  for (const [name, sum] of Object.entries(manifest.files)) {
    const body = readFileSync(new URL(name, folder)); assert.equal(createHash("sha256").update(body).digest("hex"), sum, name);
    if (name !== "THIRD_PARTY.txt") assert.ok(!body.includes("odml.pa.googleapis"), `${name} reports usage`);
  }
  assert.equal(manifest.package, "@mediapipe/tasks-vision@0.10.35");
  assert.ok(existsSync(new URL("LICENSE", folder)));
});

test("the camera waits for the owner's press, and the tracker cannot reach the network", () => {
  const view = read("hand-view.mjs"), worker = read("hand-worker.mjs"), app = read("app.js");
  assert.equal(view.match(/void start\(\)/g).length, 1);
  assert.match(view, /\[data-hands=start\]"\)\.addEventListener\("click", \(\) => \{ if \(!confirm\.open\) return; confirm\.close\(\); void start\(\); \}\)/);
  assert.match(view, /audio: false/); assert.doesNotMatch(view, /MediaRecorder|toDataURL|toBlob|localStorage/);
  assert.ok(worker.indexOf("globalThis.fetch = ") < worker.indexOf("vision_bundle.mjs"));
  assert.match(app, /if\(request\.on\)hands\.ask\(\);else hands\.stop\(\);/);
});
