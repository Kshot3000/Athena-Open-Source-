// APP-FACE-8-OWL-1 (Kyle's alive-stage ruling, 2026-12-07): the
// goddess presence plan promises owl idle motion — the owl layer's
// motion is "settle", the owlIdle extra survives at full and
// reduced quality, and goddessPresenceState computes the owl
// layer's own motionActive — but the renderer stamped only
// data-goddess/data-goddess-animated and the CSS animated torso
// and head only, so the owl never moved. These pins keep the
// renderer's data-goddess-owl stamp equal to the plan's owl
// verdict and the CSS settle inside the plan's own limits:
// rotation at or under GODDESS_MOTION_LIMITS.owlHeadRotationDegrees
// around the rig pivot, transform only, its own period, and dead
// under reduced-motion.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  GODDESS_LAYERS, GODDESS_MOTION_LIMITS, goddessPresenceState,
} from "../ui/goddess-presence.mjs";

const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../ui/obelisk.css", import.meta.url), "utf8");
const renderer = readFileSync(new URL("../ui/obelisk.mjs", import.meta.url), "utf8");

const ANIMATED_STAGE = Object.freeze({
  mapAnimated: true, staticLayout: false, backdropAnimated: true,
  interactive: true, visibility: "visible",
});
const owlMotion = (opts) =>
  goddessPresenceState(opts).layers.find((layer) => layer.id === "owl").motionActive;

test("the plan promises owl idle motion with its own per-layer verdict", () => {
  const owl = GODDESS_LAYERS.find((layer) => layer.id === "owl");
  assert.equal(owl.motion, "settle");
  assert.equal(owlMotion({ activity: "idle", stage: ANIMATED_STAGE, quality: "full" }), true);
  assert.equal(owlMotion({ activity: "idle", stage: ANIMATED_STAGE, quality: "reduced" }), true,
    "owl idle survives at reduced quality per the degradation order");
  assert.equal(owlMotion({ activity: "idle", stage: ANIMATED_STAGE, quality: "still" }), false,
    "at still quality the owl is stilled even while the stage could animate");
  assert.equal(owlMotion({ activity: "idle", stage: { ...ANIMATED_STAGE, visibility: "hidden" } }), false,
    "a held stage stills the owl");
  assert.equal(owlMotion({ activity: "idle", stage: { ...ANIMATED_STAGE, backdropAnimated: false } }), false,
    "no backdrop motion, no owl motion");
});

test("the renderer stamps the owl verdict as data-goddess-owl", () => {
  assert.ok(/root\.dataset\.goddessOwl = String\(owl \? owl\.motionActive : false\)/.test(renderer),
    "renderPresence does not stamp the owl layer's motionActive");
  assert.ok(/goddess\.layers\.find\(\(layer\) => layer\.id === "owl"\)/.test(renderer),
    "the stamp is not read from the plan's owl layer");
});

test("the owl element is a goddess layer, so the reduced-motion kill covers it", () => {
  assert.ok(/<img class="ob-goddess-layer ob-goddess-owl"/.test(html),
    "the owl img lost its ob-goddess-layer class");
  assert.ok(/@media \(prefers-reduced-motion:reduce\)\{\.ob-goddess-layer\{animation:none!important\}/.test(css),
    "the reduced-motion goddess-layer kill is gone");
});

test("the owl settle is gated on the stamp, transform-only, on its own period", () => {
  const rule = css.match(/\.obelisk\[data-goddess-owl=true\] \.ob-goddess \.ob-goddess-owl\{([^}]*)\}/);
  assert.ok(rule, "no data-goddess-owl-gated owl rule");
  const anim = rule[1].match(/animation:ob-goddess-owl-settle ([\d.]+)s/);
  assert.ok(anim, "the owl rule does not run ob-goddess-owl-settle");
  const frames = css.match(/@keyframes ob-goddess-owl-settle\{([^}]*)\}/);
  assert.ok(frames, "no ob-goddess-owl-settle keyframes");
  assert.ok(!/width|height|top|left|margin/.test(frames[1]),
    "the owl settle animates a non-composited property");
  const periods = [...css.matchAll(/animation:(?:ob-goddess-breath|ob-goddess-settle) ([\d.]+)s/g)]
    .map((m) => Number(m[1]));
  assert.equal(periods.length, 2, "breath/settle periods not found for the lockstep check");
  assert.ok(!periods.includes(Number(anim[1])),
    `owl period ${anim[1]}s locksteps with breath/settle ${periods.join("/")}`);
});

test("the owl rotation stays within the plan limit, around the rig pivot", () => {
  const frames = css.match(/@keyframes ob-goddess-owl-settle\{from\{transform:rotate\((-?[\d.]+)deg\)\}to\{transform:rotate\((-?[\d.]+)deg\)\}\}/);
  assert.ok(frames, "owl keyframes are not a from/to rotation pair");
  const max = Math.max(Math.abs(Number(frames[1])), Math.abs(Number(frames[2])));
  assert.ok(max <= GODDESS_MOTION_LIMITS.owlHeadRotationDegrees,
    `owl rotates ${max}deg, plan limit is ${GODDESS_MOTION_LIMITS.owlHeadRotationDegrees}deg`);
  const owl = GODDESS_LAYERS.find((layer) => layer.id === "owl");
  const [fx, fy, fw, fh] = owl.frame;
  const [px, py] = owl.pivot;
  const origin = `${(((px - fx) / fw) * 100).toFixed(2)}% ${(((py - fy) / fh) * 100).toFixed(2)}%`;
  assert.ok(css.includes(`transform-origin:${origin}`),
    `owl transform-origin is not the rig pivot (${origin})`);
});
