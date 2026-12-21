// APP-FACE-8-HALO-1 (Kyle's alive-stage ruling, 2026-12-07): the
// goddess presence plan promises halo rotation — the halo layer's
// motion is "rotate", the haloRotation extra survives at full AND
// reduced quality and stills only at "still", and
// goddessPresenceState computes the halo layer's own motionActive —
// but the renderer stamped only the owl and water verdicts and the
// CSS never animated .ob-stage-halo, so the gold ring behind her
// sat frozen while every other layer lived. These pins keep the
// renderer's data-goddess-halo stamp equal to the plan's halo
// verdict and the CSS turn transform-only, on its own period,
// gated on the stamp alone, and dead under reduced-motion.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  GODDESS_LAYERS, goddessPresenceState,
} from "../ui/goddess-presence.mjs";

const css = readFileSync(new URL("../ui/obelisk.css", import.meta.url), "utf8");
const renderer = readFileSync(new URL("../ui/obelisk.mjs", import.meta.url), "utf8");

const ANIMATED_STAGE = Object.freeze({
  mapAnimated: true, staticLayout: false, backdropAnimated: true,
  interactive: true, visibility: "visible",
});
const haloMotion = (opts) =>
  goddessPresenceState(opts).layers.find((layer) => layer.id === "halo").motionActive;

test("the plan promises halo rotation with its own per-layer verdict", () => {
  const halo = GODDESS_LAYERS.find((layer) => layer.id === "halo");
  assert.equal(halo.motion, "rotate");
  assert.equal(haloMotion({ activity: "idle", stage: ANIMATED_STAGE, quality: "full" }), true);
  assert.equal(haloMotion({ activity: "idle", stage: ANIMATED_STAGE, quality: "reduced" }), true,
    "halo rotation survives at reduced quality (unlike the water current)");
  assert.equal(haloMotion({ activity: "idle", stage: ANIMATED_STAGE, quality: "still" }), false,
    "at still quality the halo is stilled too");
  assert.equal(haloMotion({ activity: "idle", stage: { ...ANIMATED_STAGE, visibility: "hidden" } }), false,
    "a held stage stills the halo");
  assert.equal(haloMotion({ activity: "idle", stage: { ...ANIMATED_STAGE, backdropAnimated: false } }), false,
    "no backdrop motion, no halo motion");
});

test("the renderer stamps the halo verdict as data-goddess-halo", () => {
  assert.ok(/root\.dataset\.goddessHalo = String\(halo \? halo\.motionActive : false\)/.test(renderer),
    "renderPresence does not stamp the halo layer's motionActive");
  assert.ok(/goddess\.layers\.find\(\(layer\) => layer\.id === "halo"\)/.test(renderer),
    "the stamp is not read from the plan's halo layer");
});

test("the halo's engraved ring exists still, and turns only under the stamp", () => {
  // APP-UI-OVERALL-2 (Kyle, 2026-12-07 14:19): the dashed light
  // ring is retired — the still's halo is an ORNATE engraved
  // gold ring, so the turn rides the packaged meander ring
  // itself. This pin replaces HALO-1's dashed-ring pin at
  // Kyle's direct order.
  const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
  assert.ok(/<div class="ob-stage-halo" aria-hidden="true"><img class="ob-stage-halo-ring" src="\.\/assets\/constellation-meander\.webp\?v=4c5fbebc"/.test(html),
    "the halo does not carry the engraved meander ring");
  const base = css.match(/\.ob-stage-halo-ring\{([^}]*)\}/);
  assert.ok(base, "the halo has no engraved ring layer (.ob-stage-halo-ring)");
  assert.ok(!/animation/.test(base[1]),
    "the base engraved ring must not animate — the plan's stamp is the only gate");
  const gated = css.match(/\.obelisk\[data-goddess-halo=true\] \.ob-stage-halo-ring\{([^}]*)\}/);
  assert.ok(gated, "no data-goddess-halo-gated halo rule");
  assert.match(gated[1], /animation:ob-goddess-halo-turn 90s linear infinite/,
    "the turn must run on its own 90s period (rings 240s/180s/120s, breath 6.4s, water 13s)");
});

test("the halo turn is transform-only rotation", () => {
  const frames = css.match(/@keyframes ob-goddess-halo-turn\{([^}]*)\}/);
  assert.ok(frames, "no ob-goddess-halo-turn keyframes");
  assert.match(frames[1], /transform:rotate\(360deg\)/,
    "the turn must be a full rotation");
  assert.ok(!/(left|top|width|height|margin|opacity)\s*:/.test(frames[1]),
    "the turn must be transform-only (composited)");
});

test("blocking rings the halo in red, and reduced-motion stills it", () => {
  // APP-UI-OVERALL-2: the still's blocked halo carries a RED
  // OUTER RING around the gold — a hard red ring line plus the
  // engraved ring's own red glow.
  assert.ok(/\.obelisk\[data-presence=blocked\] \.ob-stage-halo\{[^}]*box-shadow:0 0 0 3px #ff3b1f/.test(css),
    "the blocked state has no red outer ring around the halo");
  assert.ok(/\.obelisk\[data-presence=blocked\] \.ob-stage-halo-ring\{[^}]*drop-shadow\(0 0 12px #ff3b1f88\)/.test(css),
    "the blocked state does not red-glow the engraved ring");
  assert.ok(/@media\(prefers-reduced-motion:reduce\)\{\s*\.obelisk \*\{animation:none!important/.test(css),
    "the obelisk-wide reduced-motion kill is gone");
});
