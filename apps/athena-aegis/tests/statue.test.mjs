// ATHENA-PRESENCE-3D-1: Athena in three dimensions, and the calmer screen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { headPose, owlPose, ECHO, STATUE, createEcho, gatherStars, reliefMesh, statuePlace, statuePose } from "../ui/statue.mjs";
import { ORB, grainPixels } from "../ui/light-orb.mjs";
import { HORIZON } from "../ui/olympus.mjs";
import { SHARPNESS, SLOW_FPS, TOP_FPS, createDetail, createGlow, createPace, createViewPace, frameDue, heroFrameRate, paceViews, viewFrameRate } from "../ui/pace.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("she floats and turns slowly, inside the angles her relief holds", () => {
  const seen = [];
  for (let seconds = 0; seconds < 120; seconds += .5) for (const turn of [-9, 0, 9]) for (const lift of [-9, 0, 9]) {
    const pose = statuePose({ seconds, turn, lift });
    assert.ok(Math.abs(pose.yaw) <= STATUE.yaw && Math.abs(pose.pitch) <= STATUE.pitch);
    if (!turn && !lift) seen.push(pose);
  }
  const range = key => Math.max(...seen.map(pose => pose[key])) - Math.min(...seen.map(pose => pose[key]));
  assert.ok(range("yaw") > .2 && range("bob") > .01, "left alone she still visibly moves");
  assert.deepEqual(statuePose({ seconds: 4 }), statuePose({ seconds: 4 }), "the same moment is the same pose");
});

test("her light is a record of real sound and reaches further with time", () => {
  const echo = createEcho(), slot = ECHO.seconds / ECHO.slots;
  echo.hear(1, slot);
  for (let i = 0; i < 9; i++) echo.hear(0, slot);
  assert.equal(echo.levels.indexOf(255), 9, "one loud moment has moved nine steps");
  assert.equal(echo.levels.filter(level => level > 0).length, 1);
  for (const bad of [NaN, undefined, -3]) echo.hear(bad, slot);
  assert.equal(echo.levels[0], 0);
  echo.hear(9, slot);
  assert.equal(echo.levels[0], 255);
});

test("the mesh follows her depth and leaves out the empty cells", () => {
  const columns = 12, rows = 12, depth = new Uint8Array(columns * rows * 4).fill(51), alpha = new Uint8Array(columns * rows * 4);
  alpha[(5 * columns + 5) * 4 + 3] = 255;
  const { spots, cells, neck: [first, count] } = reliefMesh(depth, alpha, columns, rows);
  const grid = [...cells].filter(at => at < columns * rows);
  assert.ok(Math.abs(spots[2] - .2) < 1e-6);
  assert.ok(grid.length > 0 && grid.length < (columns - 1) * (rows - 1) * 6 / 2);
  assert.ok(Math.max(...cells) < spots.length / 3);
  // Her neck is a grid of its own at the end, marked by a depth from 2 up, so it stays put while her head turns.
  assert.equal(first + count, cells.length);
  assert.ok(cells.subarray(first).every(at => spots[at * 3 + 2] >= 1.9 && spots[at * 3 + 2] < 3.1));
  const finest = reliefMesh(new Uint8Array(160 * 240 * 4), new Uint8Array(160 * 240 * 4), 160, 240);
  assert.ok(finest.spots.length / 3 <= 65536, "the finest mesh fits 16-bit indices");
});

test("her stars stand where the painting is, thickest along its threads", () => {
  const width = 40, height = 60, pixels = () => new Uint8Array(width * height * 4);
  const skin = pixels(), form = pixels().fill(128), relief = pixels().fill(128);
  // She fills the left half, and a bright thread runs down columns 10 to 14.
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    skin.set([60, 120, 180, x < width / 2 ? 255 : 0], i);
    form[i + 2] = x >= 10 && x < 15 ? 255 : 0;
  }
  const stars = gatherStars({ skin, form, relief, width, height }, 3000);
  const across = Array.from({ length: 3000 }, (_, i) => stars.home[i * 4] * width);
  assert.ok(across.every(x => x < width / 2), "no star is outside her");
  const thread = across.filter(x => x >= 10 && x < 15).length;
  assert.ok(thread > 3000 * .55, `${thread} of 3000 are on the thread`);
  assert.ok(stars.home.every(Number.isFinite) && stars.hue.every(shade => shade >= 0 && shade <= 1));
  assert.deepEqual(gatherStars({ skin, form, relief, width, height }, 3000), stars, "she is the same every time");
});

test("she keeps her crown in view in any field, and her feet when there is room", () => {
  for (const [width, height] of [[1440, 700], [820, 810], [390, 560], [390, 240], [500, 800], [2560, 1300]]) {
    const { tall, middle, top, fade } = statuePlace({ x: 40, y: 20, width, height });
    assert.ok(top >= 20 && top + tall * .15 < 20 + height, `her face is in view at ${width} x ${height}`);
    assert.equal(middle.x, 40 + width / 2);
    assert.ok(fade[0] < fade[1]);
    assert.ok(tall * STATUE.aspect * .5 < width, `her shoulders fit ${width} x ${height}`);
  }
  assert.ok(statuePlace({ x: 0, y: 0, width: 1440, height: 800, zoom: .6 }).fade[0] > 1, "zoomed out, she is whole");
});

test("a slow PC gets fewer pixels, never less motion", () => {
  const pace = createDetail(), run = (elapsed, ms) => { for (let t = 0; t < ms; t += elapsed) pace.frame(elapsed); };
  run(16.7, 5000);
  assert.equal(pace.sharpness, 1);
  for (let i = 0; i < 5; i++) { run(16.7, 3000); pace.frame(900); }
  assert.equal(pace.sharpness, 1, "a single long pause is not a slow chip");
  for (let i = 0; i < 600; i++) pace.frame(33.4, 30);
  assert.equal(pace.sharpness, 1, "a paced frame is not a late one");
  run(40, 1500);
  assert.equal(pace.sharpness, SHARPNESS[1]);
  run(40, 20000);
  assert.equal(pace.sharpness, SHARPNESS.at(-1), "and it stops at the last step");
  run(16.7, 10000);
  assert.equal(pace.sharpness, SHARPNESS.at(-1), "it does not flicker straight back");
  run(16.7, 700000);
  assert.ok(pace.sharpness > SHARPNESS.at(-1), "a long smooth spell earns a step back");
});

test("a PC without a graphics chip starts light, and one far behind gets there too", () => {
  assert.ok(createDetail(true).sharpness < .7);
  const far = createDetail();
  far.frame(900);
  assert.equal(far.sharpness, 1, "one pause is not a slow PC");
  for (let i = 0; i < 12; i++) far.frame(400);
  assert.ok(far.sharpness < 1);
});

// PHONE-SPEED-1: the phone runs Qwen on its CPU; her frames are paced
// so the render loop does not take the model's thermal budget.
test("a fast screen draws every second or third frame, others every one", () => {
  const drawn = hz => { let last = -Infinity, count = 0; for (let k = 0; k < hz; k++) if (frameDue(k * 1000 / hz, last, TOP_FPS)) { count++; last = k * 1000 / hz; } return count; };
  for (const hz of [60, 75, 90, 100]) assert.equal(drawn(hz), hz);
  for (const hz of [120, 144, 165, 240]) assert.ok(drawn(hz) >= 60 && drawn(hz) <= 85, `${hz} Hz draws ${drawn(hz)}`);
});

test("the phone paces her frames, lower still while Qwen answers", () => {
  assert.equal(heroFrameRate({ platform: "android", busy: false }), 60);
  assert.equal(heroFrameRate({ platform: "android", busy: true }), 30);
  assert.equal(heroFrameRate({ platform: "windows", busy: true }), 30);
  assert.equal(heroFrameRate({ platform: "windows", busy: false }), TOP_FPS);
  assert.equal(frameDue(1000, -Infinity, 30), true, "the first frame waits");
  assert.equal(frameDue(1016.7, 1000, 30), false, "a 60 Hz tick under a 30 fps cap drew");
  assert.equal(frameDue(1033, 1000, 30), true, "rAF jitter skipped a due 30 fps frame");
  assert.equal(frameDue(1001, 1000, 0), true);
});

test("the painting stays as she was painted, and stands in without WebGL", () => {
  const statue = read("../ui/statue.mjs"), view = read("../ui/olympus.mjs"), page = read("../ui/index.html");
  assert.match(page, /<img id="hero-portrait" src="\.\/assets\/goddess\/athena-launch\.webp/);
  assert.match(statue, /if \(!gl\) return null;/);
  assert.match(view, /if \(!statue \|\| statue\.lost\)/);
  // Her lips move only with the voice that is really playing.
  assert.match(view, /voice: mood\.state === "speaking" \? sound : 0/);
  assert.doesNotMatch(statue, /https?:\/\/|fetch\(|innerHTML/);
});

// Owner, 2026-12-22: "you can not leave her head a statue". She looks about.
test("her head turns toward what she uses, within what a neck can do", () => {
  const right = headPose({ seconds: 3, toward: { x: 1, y: 0 } }), left = headPose({ seconds: 3, toward: { x: -1, y: 0 } });
  assert.ok(right.yaw > 0 && left.yaw < 0 && right.gaze.x > left.gaze.x);
  assert.deepEqual(headPose({ seconds: 3, toward: { x: 1, y: 0 } }), right, "the same moment looks the same");
  let shut = 0;
  for (let seconds = 0; seconds < 120; seconds += .05) for (const thinking of [false, true]) {
    const { yaw, pitch, roll, gaze, lids } = headPose({ seconds, toward: { x: 1, y: 1 }, thinking });
    assert.ok([yaw, pitch, roll].every(turn => Math.abs(turn) < .7), "the head turned too far");
    assert.ok([gaze.x, gaze.y].every(at => Math.abs(at) <= 1.2) && lids >= 0 && lids <= 1);
    shut += lids > .5;
  }
  assert.ok(shut > 0 && shut < 480, "she blinks, and mostly has her eyes open");
});

test("her owl turns its head now and then, holds still between, blinks, and sleeps when she does", () => {
  let turns = 0, shut = 0, last = owlPose({ seconds: 0 }).yaw, looked = 0;
  for (let seconds = 0; seconds < 180; seconds += .05, looked++) {
    const { yaw, roll, lids } = owlPose({ seconds });
    assert.ok(Math.abs(yaw) <= .42 && Math.abs(roll) <= .13 && lids >= 0 && lids <= 1, "further than its painting can turn");
    turns += yaw !== last; last = yaw; shut += lids > .5;
  }
  assert.ok(turns > 8 && turns < 45, `${turns} turns in three minutes: alive, never restless`);
  assert.ok(shut > 0 && shut < looked * .08, "it blinks, and mostly has its eyes open");
  assert.ok(owlPose({ seconds: 9, toward: { x: 1, y: 0 } }).yaw > 0 && owlPose({ seconds: 9, toward: { x: -1, y: 0 } }).yaw < 0, "it looks where the owner points");
  assert.deepEqual(owlPose({ seconds: 9, asleep: true, toward: { x: 1, y: 0 } }), { yaw: 0, roll: 0, lids: 1 });
  const listening = owlPose({ seconds: 9, listening: true }); assert.ok(listening.yaw === 0 && listening.roll > .1, "it leans its head while she listens");
});

test("speech adds a small nod without moving the eye target", () => {
  const quiet = headPose({ seconds: .5 }), speaking = headPose({ seconds: .5, voice: 1 });
  assert.ok(Math.abs(speaking.pitch - quiet.pitch) <= .036);
  assert.notEqual(speaking.pitch, quiet.pitch);
  assert.deepEqual(speaking.gaze, quiet.gaze);
  assert.equal(headPose({ seconds: .075 }).lids, 1);
  assert.ok(headPose({ seconds: .15 }).lids > 0);
  assert.equal(headPose({ seconds: .25 }).lids, 0);
});

test("the list is put away until it is asked for", () => {
  const page = read("../ui/index.html");
  assert.match(page, /<section id="oly-panel"[^>]* hidden>/);
  assert.match(page, /id="oly-find"[^>]*aria-expanded="false" aria-controls="oly-panel"/);
});

// RELIABLE-1: full-rate drawing on a PC without a graphics chip starved Qwen.
test("drawing slows down only while she answers on a machine that can't keep up", () => {
  const run = (pace, from, count, gap, busy) => { let drawn = 0; for (let i = 1; i <= count; i++) drawn += pace.due(from + i * gap, busy ? 30 : 0, busy); return drawn; };
  const fast = createPace();
  run(fast, 0, 600, 1000 / 60, true);
  assert.equal(fast.strained, false, "a machine that keeps up is never slowed");
  const slow = createPace();
  run(slow, 0, 40, 90, false);
  assert.equal(slow.strained, false, "an idle machine is not judged");
  run(slow, 4000, 20, 90, true);
  assert.equal(slow.strained, true);
  const drawn = run(slow, 10000, 120, 1000 / 60, true);
  assert.ok(drawn <= 2 * SLOW_FPS + 1 && drawn >= SLOW_FPS, `${drawn} frames in two seconds`);
  assert.equal(run(slow, 20000, 60, 1000 / 60, false), 60, "full motion returns when she is done");
  const paused = createPace();
  run(paused, 0, 20, 5000, true);
  assert.equal(paused.strained, false, "a hidden window is not a slow machine");
});

// SMOOTH-3: the full-screen 3D views follow the same rules.
test("a 3D view skips frames on a fast screen and gives way while she answers", () => {
  assert.deepEqual([["windows", false], ["windows", true], ["android", false], ["android", true]].map(([platform, busy]) => viewFrameRate({ platform, busy })), [TOP_FPS, 30, 30, 1]);
  const second = (pace, hz, from = 1000) => { let drawn = 0; for (let i = 1; i <= hz; i++) drawn += pace.due(from + i * 1000 / hz); return drawn; };
  let now = { fps: TOP_FPS, busy: false }; paceViews(() => now);
  assert.equal(second(createViewPace(), 60), 60); assert.equal(second(createViewPace(), 144), 72);
  now = { fps: 30, busy: true }; assert.equal(second(createViewPace(), 60), 30);
  now = { fps: TOP_FPS, busy: false }; let redrawn = 0; const slow = createViewPace(() => redrawn++);
  for (let i = 1; i < 60; i++) slow.due(i * 60);
  assert.ok(redrawn > 0 && slow.sharpness < 1, "a chip that is late gets fewer pixels");
  for (const name of readdirSync(new URL("../ui/", import.meta.url)).filter(n => /-scene\.mjs$/.test(n))) { const code = read(`../ui/${name}`), loops = code.split("pace.next(loop); if (!pace.due(now)) return;").length - 1, all = code.split("function loop(now)").length - 1; assert.equal(loops, all, `${name} draws without asking its pace`); }
});

test("behind another window a 3D view looks a few times a second, and a press or the focus wakes it", async () => {
  const was = [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame]; let frames = 0, looks = 0, unseen = false;
  globalThis.requestAnimationFrame = loop => { frames++; return setTimeout(() => loop(performance.now()), 5); }; globalThis.cancelAnimationFrame = clearTimeout;
  try {
    paceViews(() => ({ fps: TOP_FPS, busy: false, unseen })); const pace = createViewPace(() => assert.fail("a seldom look is not a slow chip")), loop = now => { pace.next(loop); if (pace.due(now)) looks++; };
    pace.next(loop); await new Promise(done => setTimeout(done, 120)); assert.ok(frames > 5, "seen, it is asked for each picture");
    unseen = true; await new Promise(done => setTimeout(done, 20)); frames = looks = 0; await new Promise(done => setTimeout(done, 1100)); assert.equal(frames, 0); assert.ok(looks >= 2 && looks <= 4, `${looks} looks in a second`);
    pace.stop(); looks = 0; await new Promise(done => setTimeout(done, 400)); assert.equal(looks, 0, "closed, it stops");
  } finally { [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame] = was; paceViews(() => ({ fps: TOP_FPS, busy: false })); }
});

test("her face is her own painting in one blue light, whatever she is doing", () => {
  const code = read("../ui/statue.mjs"), size = statSync(new URL("../ui/assets/goddess/athena-face.webp", import.meta.url)).size;
  assert.ok(size > 50_000 && size < 400_000, "a finer picture of her head, still small");
  assert.match(code, /\["surface", "relief", "face"\]/, "it is loaded with her other pictures");
  assert.match(code, /vec3 own=mix\(vec3\(\.38,\.90,1\.\),tint,\.14\)/, "her state only touches her colour");
  const light = code.slice(code.indexOf("vec3 lamp="), code.indexOf("color=lightly;"));
  assert.ok(light.length > 200 && !light.includes("tint"), "her face never takes the colour of a state");
});

// PHONE-ORB-1: the phone's home screen is one light orb over a still picture.
test("a phone draws one orb of light and nothing else", () => {
  const view = read("../ui/olympus.mjs"), size = name => statSync(new URL(`../ui/assets/olympus/${name}.webp`, import.meta.url)).size;
  assert.match(view, /const simple = host\.platform === "android"/);
  assert.match(view, /if \(!simple\) for \(const \{ id, name \} of ORB_GROUPS\)/, "it has no stars round it");
  assert.match(view, /if \(!simple\) \{ rekindle\(marble, formHer\); void formHer\(\); \}/, "nor is her figure loaded");
  assert.ok(ORB.phone <= 800 && size("olympus-night") < 150_000);
  const grain = grainPixels(64);
  assert.equal(grain.length, 64 * 64 * 4);
  assert.ok(Math.max(...grain) === 255 && Math.min(...grain) === 0, "its clouds use the whole range");
  assert.match(read("../ui/olympus.css"), new RegExp(`calc\\(${HORIZON * 100}vh`), "the orb hangs over the temple's roof");
});

// REST-2: between two pictures a page rests, as her main screen does.
test("a page asks the screen for a picture only when one is due, and a page that only glows asks seldom", async () => {
  const was = [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame]; let asks = 0, pictures = 0, voice = 0;
  // A screen with 60 refreshes a second.
  globalThis.requestAnimationFrame = loop => { asks++; const at = performance.now(), next = Math.ceil((at + .1) / (1000 / 60)) * (1000 / 60); return setTimeout(() => loop(next), next - at); }; globalThis.cancelAnimationFrame = clearTimeout;
  const wait = ms => new Promise(done => setTimeout(done, ms));
  try {
    paceViews(() => ({ fps: 30, busy: false })); const pace = createViewPace(), loop = now => { pace.next(loop); if (pace.due(now)) pictures++; };
    pace.next(loop); await wait(1000); pace.stop();
    assert.ok(pictures >= 20 && pictures <= 32, `${pictures} pictures in a second`); assert.ok(asks <= pictures * 1.5, `${asks} asks for ${pictures} pictures`);
    asks = 0; await wait(120); assert.equal(asks, 0, "stopped, it asks for nothing");
    const set = [], root = { open: true, style: { setProperty: (name, value) => set.push(value) } }, glow = createGlow(root, { motion: () => true, voice: () => voice });
    glow(); glow(); await wait(700); assert.equal(set.length, 0); assert.ok(asks <= 1, `${asks} asks while she is silent`);
    voice = .5; await wait(500); assert.deepEqual(set, ["0.50"]); voice = 0; await wait(300); assert.deepEqual(set, ["0.50", "0.00"]); root.open = false; await wait(250);
  } finally { [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame] = was; paceViews(() => ({ fps: TOP_FPS, busy: false })); }
});
