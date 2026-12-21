// APP-FACE-8-MOTES-1 (Kyle's alive-stage ruling, 2026-12-07): the
// goddess presence plan promises drifting motes at full quality —
// goddess-presence.mjs caps them at GODDESS_MOTION_LIMITS.motes —
// but no mote layer existed in the hero, so the plan said motes
// and the stage showed none. These pins keep the rendered mote
// count equal to the plan's limit and the drift gated the house
// way: transform/opacity only, --motion-play play-state, the
// data-live hold, and dead under reduced-motion.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GODDESS_MOTION_LIMITS, goddessPresenceState } from "../ui/goddess-presence.mjs";

const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
const obelisk = readFileSync(new URL("../ui/obelisk.css", import.meta.url), "utf8");

test("the hero renders exactly the plan's mote limit, no more", () => {
  const layer = html.match(/<div class="hero-motes"[^>]*>(.*?)<\/div>/);
  assert.ok(layer, "no .hero-motes layer in the hero");
  const motes = layer[1].match(/<i><\/i>/g) ?? [];
  assert.equal(motes.length, GODDESS_MOTION_LIMITS.motes,
    `rendered ${motes.length} motes, plan limit is ${GODDESS_MOTION_LIMITS.motes}`);
  assert.ok(/aria-hidden="true"/.test(layer[0]), "motes are decorative and must be aria-hidden");
});

test("the plan this layer serves actually promises motes when animated at full quality", () => {
  const stage = { mapAnimated: true, staticLayout: false, backdropAnimated: true, interactive: true, visibility: "visible" };
  assert.equal(goddessPresenceState({ activity: "idle", stage, quality: "full" }).extras.motes, true);
  assert.equal(goddessPresenceState({ activity: "idle", stage, quality: "reduced" }).extras.motes, false);
});

test("each mote drifts on its own period (no lockstep)", () => {
  const periods = [...obelisk.matchAll(/\.hero-motes i:nth-child\(\d\)\{[^}]*animation-duration:\s*([\d.]+)s/g)]
    .map(m => Number(m[1]));
  assert.equal(periods.length, GODDESS_MOTION_LIMITS.motes,
    `expected a distinct rule per mote, got ${periods.length}`);
  assert.equal(new Set(periods).size, periods.length,
    `mote periods are not all distinct: ${periods.join("/")}`);
});

test("the drift animates only composited properties and obeys the stage pause", () => {
  const frames = obelisk.match(/@keyframes sol-mote-drift\{[^}]*\}/);
  assert.ok(frames, "no sol-mote-drift keyframes");
  assert.ok(!/width|height|top|left|margin/.test(frames[0]),
    "the mote drift animates a non-composited property");
  assert.ok(/\.hero-motes i\{[^}]*animation-play-state:var\(--motion-play\)/.test(obelisk),
    "the motes ignore --motion-play");
  assert.ok(/\.hero:not\(\[data-live="true"\]\) \.hero-motes i/.test(obelisk),
    "the motes ignore the hero's data-live hold");
});

test("the motes die under reduced-motion", () => {
  const killAt = obelisk.indexOf("body.mode-athena .hero-motes i{animation:none!important}");
  assert.ok(killAt > 0, "no reduced-motion kill for the motes");
  assert.ok(obelisk.lastIndexOf("@media(prefers-reduced-motion:reduce)", killAt) > 0
    && obelisk.lastIndexOf("@media(prefers-reduced-motion:reduce)", killAt) < killAt,
    "the mote kill is not inside a reduced-motion block");
});
