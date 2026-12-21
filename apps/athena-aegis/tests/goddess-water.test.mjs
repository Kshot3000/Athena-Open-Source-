// APP-FACE-8-WATER-1 (Kyle's alive-stage ruling, 2026-12-07): the
// goddess presence plan promises a water current — the water layer's
// motion is "drift", the waterCurrent extra survives at full
// quality only, and goddessPresenceState computes the water layer's
// own motionActive — but the renderer stamped only the owl verdict
// and the CSS never animated .ob-goddess-water, so the sanctuary
// water sat frozen behind the living figure. These pins keep the
// renderer's data-goddess-water stamp equal to the plan's water
// verdict and the CSS drift transform-only, on its own period, and
// dead under reduced-motion.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  GODDESS_LAYERS, goddessPresenceState,
} from "../ui/goddess-presence.mjs";

const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../ui/obelisk.css", import.meta.url), "utf8");
const renderer = readFileSync(new URL("../ui/obelisk.mjs", import.meta.url), "utf8");

const ANIMATED_STAGE = Object.freeze({
  mapAnimated: true, staticLayout: false, backdropAnimated: true,
  interactive: true, visibility: "visible",
});
const waterMotion = (opts) =>
  goddessPresenceState(opts).layers.find((layer) => layer.id === "water").motionActive;

test("the plan promises water drift with its own per-layer verdict", () => {
  const water = GODDESS_LAYERS.find((layer) => layer.id === "water");
  assert.equal(water.motion, "drift");
  assert.equal(waterMotion({ activity: "idle", stage: ANIMATED_STAGE, quality: "full" }), true);
  assert.equal(waterMotion({ activity: "idle", stage: ANIMATED_STAGE, quality: "reduced" }), false,
    "the water current is the first extra dropped at reduced quality");
  assert.equal(waterMotion({ activity: "idle", stage: ANIMATED_STAGE, quality: "still" }), false,
    "at still quality the water is stilled too");
  assert.equal(waterMotion({ activity: "idle", stage: { ...ANIMATED_STAGE, visibility: "hidden" } }), false,
    "a held stage stills the water");
  assert.equal(waterMotion({ activity: "idle", stage: { ...ANIMATED_STAGE, backdropAnimated: false } }), false,
    "no backdrop motion, no water motion");
});

test("the renderer stamps the water verdict as data-goddess-water", () => {
  assert.ok(/root\.dataset\.goddessWater = String\(water \? water\.motionActive : false\)/.test(renderer),
    "renderPresence does not stamp the water layer's motionActive");
  assert.ok(/goddess\.layers\.find\(\(layer\) => layer\.id === "water"\)/.test(renderer),
    "the stamp is not read from the plan's water layer");
});

test("the water element is a goddess layer, so the reduced-motion kill covers it", () => {
  assert.ok(/<img class="ob-goddess-layer ob-goddess-water"/.test(html),
    "the water img lost its ob-goddess-layer class");
  assert.ok(/@media \(prefers-reduced-motion:reduce\)\{\.ob-goddess-layer\{animation:none!important\}/.test(css),
    "the reduced-motion goddess-layer kill is gone");
});

test("the water drift is gated on the stamp, transform-only, on its own period", () => {
  const rule = css.match(/\.obelisk\[data-goddess-water=true\] \.ob-goddess \.ob-goddess-water\{([^}]*)\}/);
  assert.ok(rule, "no data-goddess-water-gated water rule");
  assert.match(rule[1], /animation:ob-goddess-water-drift 13s /,
    "the drift must run on its own 13s period (breath 6.4s, head 11s, owl 8.7s)");
  const frames = css.match(/@keyframes ob-goddess-water-drift\{([^}]*)\}/);
  assert.ok(frames, "no ob-goddess-water-drift keyframes");
  assert.match(frames[1], /transform:scale\(1\.07\) translate\(/,
    "the drift must keep the cover scaled so its edges never show");
  assert.ok(!/(left|top|width|height|margin|opacity)\s*:/.test(frames[1]),
    "the drift must be transform-only (composited)");
});

test("no ungated rule animates the water", () => {
  const ungated = css.match(/\.ob-goddess \.ob-goddess-water\{([^}]*)\}/);
  assert.ok(ungated, "the base water rule is gone");
  assert.ok(!/animation/.test(ungated[1]),
    "the base water rule must not animate — the plan's stamp is the only gate");
});
