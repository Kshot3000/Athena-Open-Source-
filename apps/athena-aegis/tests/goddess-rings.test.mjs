// APP-FACE-8-RINGS-1 (Kyle's alive-stage ruling, 2026-12-07 — scope
// item 4, "the rings themselves"), carried through the APP-FACE-8
// stage remodel and redesigned by APP-FACE-8-RINGS-ORB-REDESIGN-1
// (Kyle, 2026-12-07 13:14 "The rings and orbs need to be better"):
// the rings the orbs ride are the stage's SVG tracks themselves
// (obelisk-rings.mjs draws the geometry, obelisk-orrery.mjs paints
// it). The dash-fragment tracks are retired — each track is a
// CONTINUOUS luminous line — and the turning now reads through one
// travelling light pulse per ring. These pins replace the dash-flow
// pins of RINGS-1/ORB-Z-1; the contract they hold is the pulse
// contract: each ring's pulse circulates at the goddess plan's own
// period for that ring (GODDESS_RINGS — inner 120 s, middle 180 s
// counter-flowing, outer 240 s), gated on the plan's animated
// stamp, composited (stroke-dashoffset only), seamless at the wrap
// and at the depth handoff, and dead under reduced motion. The
// solid gold core ring never moves: it is the composition's stable
// reference.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GODDESS_RINGS } from "../ui/goddess-presence.mjs";
import {
  STAGE_PULSE_PATH_LENGTH, STAGE_PULSE_SEGMENT, STAGE_PULSE_PERIOD_UNITS,
} from "../ui/obelisk-rings.mjs";

const css = readFileSync(new URL("../ui/obelisk.css", import.meta.url), "utf8");
const orrery = readFileSync(new URL("../ui/obelisk-orrery.mjs", import.meta.url), "utf8");

test("the plan's ring periods are the pulse periods", () => {
  assert.deepEqual(GODDESS_RINGS.map((ring) => ring.periodMs), [120000, 180000, 240000],
    "GODDESS_RINGS changed — re-derive the CSS pulse periods from the plan");
});

test("the tracks are continuous: the core line carries no dash pattern", () => {
  const track = css.match(/\.ob-track\{([^}]*)\}/);
  assert.ok(track, "no base track rule");
  assert.ok(!/stroke-dasharray/.test(track[1]),
    "the core track is dashed again — the fragment look Kyle retired");
  const glow = css.match(/\.ob-track-glow\{([^}]*)\}/);
  assert.ok(glow, "no track glow underlay rule");
  assert.ok(!/stroke-dasharray|animation/.test(glow[1]),
    "the glow underlay must be a still, continuous wash under the core line");
});

test("each ring's pulse circulates at its plan period, gated on the animated stamp", () => {
  const inner = css.match(/\.obelisk\[data-goddess-animated=true\] \.ob-pulse-0\{([^}]*)\}/);
  assert.ok(inner, "no animated-gated rule circulates the inner pulse");
  assert.match(inner[1], /animation:ob-pulse-flow 120s linear infinite/,
    "the innermost ring's pulse does not circulate at the plan's 120s period");
  const middle = css.match(/\.obelisk\[data-goddess-animated=true\] \.ob-pulse-1\{([^}]*)\}/);
  assert.ok(middle, "no animated-gated rule circulates the middle pulse");
  assert.match(middle[1], /animation:ob-pulse-flow 180s linear infinite reverse/,
    "the middle ring's pulse does not counter-circulate at the plan's 180s period");
  const outer = css.match(/\.obelisk\[data-goddess-animated=true\] \.ob-pulse-2\{([^}]*)\}/);
  assert.ok(outer, "no animated-gated rule circulates the outer pulse");
  assert.match(outer[1], /animation:ob-pulse-flow 240s linear infinite/,
    "the outermost ring's pulse does not circulate at the plan's 240s period");
});

test("the pulse contract: one comet per ring, seamless at the wrap and the handoff", () => {
  // The dash pattern's period is exactly two path-lengths: one
  // comet exists per ring, and it spends half the cycle on each
  // half arc.
  assert.equal(STAGE_PULSE_PERIOD_UNITS, 2 * STAGE_PULSE_PATH_LENGTH,
    "the pulse period is not exactly two path-lengths — comets would double or vanish");
  const pulse = css.match(/\.ob-pulse\{([^}]*)\}/);
  assert.ok(pulse, "no base pulse rule");
  const dash = pulse[1].match(/stroke-dasharray:([\d.]+) ([\d.]+)/);
  assert.ok(dash, "the pulse lost its comet dash pattern");
  assert.equal(Number(dash[1]), STAGE_PULSE_SEGMENT,
    "the CSS comet segment and the plan's segment disagree");
  assert.equal(Number(dash[1]) + Number(dash[2]), STAGE_PULSE_PERIOD_UNITS,
    "the CSS dash period and the plan's pulse period disagree — the wrap would jump");
  assert.match(pulse[1], /opacity:0/,
    "the pulse is not hidden in the still — pulses belong to the living stage only");
  // The keyframes travel exactly one pattern period, so the
  // animation wraps seamlessly.
  const frames = css.match(/@keyframes ob-pulse-flow\{([^}]*)\}/);
  assert.ok(frames, "no ob-pulse-flow keyframes");
  assert.ok(frames[1].includes(`stroke-dashoffset:-${STAGE_PULSE_PERIOD_UNITS}`),
    "the pulse keyframes do not travel exactly one pattern period — the wrap would jump");
  // The renderer stamps the contract length on its pulse paths.
  assert.ok(/pathLength: String\(STAGE_PULSE_PATH_LENGTH\)/.test(orrery),
    "the renderer does not stamp the contract length on its pulse paths");
  assert.ok(/ob-pulse-\$\{ring\.index\} ob-pulse-\$\{half\}/.test(orrery),
    "the renderer does not class its pulses per ring and half");
  // The front half runs half a period behind the back half, so
  // the comet hands off at the extremes instead of doubling.
  for (const [index, delay] of [[0, -60], [1, -90], [2, -120]]) {
    const rule = css.match(new RegExp(
      `\\.obelisk\\[data-goddess-animated=true\\] \\.ob-pulse-front\\.ob-pulse-${index}\\{([^}]*)\\}`));
    assert.ok(rule, `no front-delay rule for ring ${index}'s pulse`);
    assert.ok(rule[1].includes(`animation-delay:${delay}s`),
      `ring ${index}'s front pulse is not half a period behind its back pulse`);
    assert.equal(delay * 1000, -GODDESS_RINGS[index].periodMs / 2,
      `ring ${index}'s front delay is not half its plan period`);
  }
});

test("the pulse flow is dash-offset only (composited)", () => {
  const frames = css.match(/@keyframes ob-pulse-flow\{([^}]*)\}/);
  assert.ok(frames, "no ob-pulse-flow keyframes");
  assert.match(frames[1], /stroke-dashoffset:/,
    "the flow must move the pulse's dash pattern along the track");
  assert.ok(!/(left|top|width|height|margin|transform|opacity)\s*:/.test(frames[1]),
    "the flow must animate stroke-dashoffset only (composited)");
});

test("the solid gold core ring never moves", () => {
  for (const rule of css.matchAll(/([^{}]*ob-core-ring[^{}]*){([^}]*)}/g)) {
    assert.ok(!/animation/.test(rule[2]),
      `the gold core ring must stay still — it is the stable reference (rule: ${rule[1].trim()})`);
  }
});

test("no ungated rule animates a track or a pulse", () => {
  for (const base of [
    /\.ob-track\{([^}]*)\}/,
    /\.ob-track-0\{([^}]*)\}/,
    /\.ob-track-1\{([^}]*)\}/,
    /\.ob-track-2\{([^}]*)\}/,
    /\.ob-pulse\{([^}]*)\}/,
    /\.ob-track-glow\{([^}]*)\}/,
  ]) {
    const rule = css.match(base);
    assert.ok(rule, "a base track rule is gone");
    assert.ok(!/animation/.test(rule[1]),
      "a base track rule must not animate — the plan's stamp is the only gate");
  }
});

test("reduced motion stills the rings and hides the pulses", () => {
  const kill = css.indexOf(".ob-track{animation:none!important}");
  assert.ok(kill > -1, "the reduced-motion kill does not cover the tracks");
  const media = css.lastIndexOf("@media (prefers-reduced-motion:reduce)", kill);
  assert.ok(media > -1 && media < kill,
    "the track kill rule does not sit inside a prefers-reduced-motion block");
  const pulseKill = css.indexOf(".ob-pulse{animation:none!important;opacity:0!important}");
  assert.ok(pulseKill > -1, "the reduced-motion kill does not hide the pulses");
  const pulseMedia = css.lastIndexOf("@media (prefers-reduced-motion:reduce)", pulseKill);
  assert.ok(pulseMedia > -1 && pulseMedia < pulseKill,
    "the pulse kill rule does not sit inside a prefers-reduced-motion block");
});
