// APP-GODDESS-LIVING-1 (Kyle, 2026-12-08: "I want her to come to life
// not be a statue"): the launch figure is brought to life by a WebGL
// layer over her own pixels. These pins hold its contract: the still
// <img> is the source and fallback, blinks follow the design's range,
// motion stays serene, the stage pause and reduced motion stop it,
// and the CSP-safe module is in the check chain.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FIGURE_ANCHORS, LIVING_LIMITS, blinkAmount, blinkSchedule, heroFrameRate, frameDue, createPace, SLOW_FPS } from "../ui/goddess-living.mjs";

const src = readFileSync(new URL("../ui/goddess-living.mjs", import.meta.url), "utf8");
const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../ui/olympus.css", import.meta.url), "utf8");
const pkg = readFileSync(new URL("../package.json", import.meta.url), "utf8");
const ci = readFileSync(new URL("../../../.github/workflows/tests.yml", import.meta.url), "utf8");

test("blinks come at irregular, seeded intervals inside 4.2-8.2 s and last 150 ms", () => {
  const times = blinkSchedule(7, 50);
  const gaps = times.map((t, i) => t - (times[i - 1] ?? 0));
  for (const g of gaps) assert.ok(g >= 4200 && g <= 8200, `blink gap ${g} ms is outside the design range`);
  assert.ok(new Set(gaps).size > 40, "the blink rhythm is mechanical");
  assert.deepEqual(blinkSchedule(7, 5), blinkSchedule(7, 5), "the schedule is not deterministic per seed");
  assert.equal(blinkAmount(-1), 0); assert.equal(blinkAmount(LIVING_LIMITS.blinkMs + 1), 0);
  assert.ok(blinkAmount(LIVING_LIMITS.blinkMs * 0.4) > 0.99, "the lid never closes");
});

test("motion stays serene: a goddess, not a puppet", () => {
  assert.ok(LIVING_LIMITS.headTiltRad <= 0.04, "head tilt exceeds ~2 degrees");
  assert.ok(LIVING_LIMITS.gownAmp <= 0.006, "the gown moves too far");
  assert.ok(LIVING_LIMITS.maxDpr <= 1.5, "the backing store is not capped for Android");
  assert.ok(FIGURE_ANCHORS.feet[1] > 0.95 && /feet=/.test(src), "her feet are not anchored to the plinth");
});

test("the still figure is the source and the fallback", () => {
  assert.ok(/startLivingGoddess\(el\.portrait, hero, \{ reducedMotion: reduceMotion \}\)/.test(app),
    "the app does not start the living layer over the hero portrait");
  // #155: the guard now bails before any canvas/WebGL exists and wires a
  // change listener, so re-enabling motion resumes the layer without
  // leaving portrait mode. The contract (never start the shader while
  // reduced motion is on) is unchanged; pin its shape, not the old
  // one-line return.
  const guardAt = src.indexOf("if (reducedMotion?.matches) {");
  const canvasAt = src.indexOf('const canvas = document.createElement("canvas");');
  assert.ok(guardAt !== -1 && canvasAt !== -1 && canvasAt > guardAt,
    "reduced motion still starts the shader");
  assert.ok(/reducedMotion\.addEventListener\?\.\("change",resume\)/.test(src),
    "re-enabling motion never resumes the layer");
  assert.ok(/return \(\)=>\{ reducedMotion\.removeEventListener\?\.\("change",resume\);stop\?\.\(\); \};/.test(src),
    "the reduced-motion path leaks its listener");
  assert.ok(/if \(!gl\) return null;/.test(src), "no WebGL does not fall back to the still");
  assert.ok(/\.oly-portrait\.goddess-living img\{visibility:hidden\}/.test(css),
    "the still is hidden without the living layer actually drawing");
  assert.ok(/stage\.dataset\.live === "true"/.test(src), "rendering ignores the stage pause");
});

test("class writes only on change (the app watches class mutations)", () => {
  assert.ok(/classList\.contains\("goddess-living"\) !== on/.test(src), "a blind class write would loop the app's observer");
  assert.ok(!/classList\.(add|remove)\("goddess-living"\)/.test(src), "a blind class write remains");
});

test("the module joins the check chain and CI", () => {
  // APP-CHECK-AUTO-1: both entry points run scripts/check-ui.mjs, which finds every ui/*.mjs.
  assert.ok(pkg.includes("node scripts/check-ui.mjs"), "package.json check does not run check-ui");
  assert.ok(ci.includes("node apps/athena-aegis/scripts/check-ui.mjs"), "tests.yml does not run check-ui");
});

// PHONE-SPEED-1: the phone runs Qwen on its CPU; her frames are paced
// so the render loop does not take the model's thermal budget.
test("the phone paces her frames, lower still while Qwen answers", () => {
  assert.equal(heroFrameRate({ platform: "android", busy: false }), 30);
  assert.equal(heroFrameRate({ platform: "android", busy: true }), 15);
  assert.equal(heroFrameRate({ platform: "windows", busy: true }), 30);
  assert.equal(heroFrameRate({ platform: "windows", busy: false }), 0, "the idle PC stays uncapped");
});

test("frame pacing draws on schedule and never stalls", () => {
  assert.equal(frameDue(1000, -Infinity, 30), true, "the first frame waits");
  assert.equal(frameDue(1016.7, 1000, 30), false, "a 60 Hz tick under a 30 fps cap drew");
  assert.equal(frameDue(1033.0, 1000, 30), true, "rAF jitter skipped a due 30 fps frame");
  for (const fps of [0, NaN, undefined, -5]) assert.equal(frameDue(1001, 1000, fps), true, `cap ${fps} throttled`);
  assert.ok(/frameDue\(now, lastDrawn, Number\(stage\.dataset\.fps\)\)/.test(src), "the draw loop ignores data-fps");
  assert.ok(/frame = requestAnimationFrame\(draw\); return; \}/.test(src), "a skipped frame stops the loop");
  assert.ok(/function renderAll\(\)\{syncHeroPace\(\);/.test(app), "the app never sets her pace");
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
