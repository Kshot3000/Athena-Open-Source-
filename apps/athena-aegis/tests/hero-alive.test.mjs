// APP-FACE-8-ORRERY-1 (Kyle's approved previews, 2026-12-07): the
// launch stage must be ALIVE — orbs on tilted tracks at VARIED
// speeds, and the full-body goddess breathing/swaying. Before this
// slice all three hero satellites shared one 240s --cycle (lockstep)
// and the hero portrait had no motion at all. These pins keep the
// periods distinct and the portrait's breath gated the house way:
// --motion-play play-state, transform only, dead under
// reduced-motion.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const orrery = readFileSync(new URL("../ui/orrery.css", import.meta.url), "utf8");
const obelisk = readFileSync(new URL("../ui/obelisk.css", import.meta.url), "utf8");

function orbitCycle(kind) {
  const rule = orrery.match(new RegExp(`\\.orrery-${kind} \\{[^}]*\\}`));
  assert.ok(rule, `no .orrery-${kind} rule`);
  const cycle = rule[0].match(/--orbit-cycle:\s*([\d.]+)s/);
  assert.ok(cycle, `.orrery-${kind} carries no --orbit-cycle`);
  return Number(cycle[1]);
}

test("each hero satellite kind orbits at its own period (no lockstep)", () => {
  const periods = [orbitCycle("file"), orbitCycle("folder"), orbitCycle("system")];
  assert.equal(new Set(periods).size, 3,
    `satellite periods are not all distinct: ${periods.join("/")}`);
  for (const p of periods) assert.ok(p >= 60 && p <= 600, `period ${p}s is not a calm orrery speed`);
});

test("the satellite animation runs on the per-kind period, not the shared cycle", () => {
  assert.ok(/\.orrery-satellite \{[^}]*animation:\s*orrery-orbit var\(--orbit-cycle, var\(--cycle\)\)/.test(orrery),
    "satellites do not consume --orbit-cycle");
});

test("the hero portrait breathes: transform-only keyframes, origin at her base", () => {
  assert.ok(/#hero-portrait\{[^}]*animation:sol-athena-breathe/.test(obelisk),
    "the hero portrait has no breath animation");
  assert.ok(/#hero-portrait\{[^}]*transform-origin:50% 100%/.test(obelisk),
    "the breath is not anchored at the portrait's base");
  const frames = obelisk.match(/@keyframes sol-athena-breathe\{[^}]*\}/);
  assert.ok(frames, "no sol-athena-breathe keyframes");
  assert.ok(!/opacity|width|height|top|left/.test(frames[0]),
    "the breath animates a non-composited property");
});

test("the breath obeys the stage pause and reduced-motion", () => {
  assert.ok(/#hero-portrait\{[^}]*animation-play-state:var\(--motion-play\)/.test(obelisk),
    "the breath ignores --motion-play");
  const reduceAt = obelisk.indexOf("body.mode-athena .hero #hero-portrait{animation:none!important}");
  assert.ok(reduceAt > 0, "no reduced-motion kill for the portrait breath");
  assert.ok(obelisk.lastIndexOf("@media(prefers-reduced-motion:reduce)", reduceAt) > 0
    && obelisk.lastIndexOf("@media(prefers-reduced-motion:reduce)", reduceAt) < reduceAt,
    "the portrait breath kill is not inside a reduced-motion block");
});
