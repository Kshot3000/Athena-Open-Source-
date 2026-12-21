// The gold core stays at her feet. The working tracks beside her
// share a projection with the orb controls, with no separate CSS
// rotation of decorative markers or the portraits.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const renderer = readFileSync(new URL("../ui/obelisk-orrery.mjs", import.meta.url), "utf8");
const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../ui/obelisk.css", import.meta.url), "utf8");

test("the working tracks use one shared plane, without independent marker rotation", () => {
  assert.match(renderer, /transform: orbitTransform\(ring\)/);
  assert.ok(!/TRACK_TILT/.test(renderer), "the dial renderer still carries TRACK_TILT");
  assert.ok(!/rotate\(/.test(renderer), "the dial renderer still rotates a track or marker");
  assert.ok(!/Math\.cos\(turn\)|Math\.sin\(turn\)/.test(renderer),
    "marker paint still applies a tilt rotation");
});

test("the map stage shows the full-body goddess asset", () => {
  const map = html.match(/<div id="ob-map"[\s\S]*?<div id="ob-list"/);
  assert.ok(map, "no #ob-map block found");
  assert.ok(/<img class="ob-stage-goddess" src="\.\/assets\/goddess\/athena-launch\.webp\?v=235de49a"/.test(map[0]),
    "the map stage carries no full-body goddess (goddess/athena-launch.webp)");
});

test("the gold core and the full figure share the plinth baseline", () => {
  // APP-FACE-8 remodel (2026-12-07): the dial layer is a full-map
  // SVG now; the base seating lives in the ring plan's geometry —
  // the track centre sits at her pedestal, and the tracks are
  // drawn from that plan. APP-UI-OVERALL-1 (Kyle, 2026-12-07
  // 13:41, gold-standard still): the centre moved to 67.5% — her
  // feet/plinth line in the still's composition.
  const dial = css.match(/\.ob-orrery\{[^}]*\}/);
  assert.ok(dial, "no .ob-orrery rule");
  assert.ok(/inset:0/.test(dial[0]), "the dial layer is not the full-map track layer");
  const rings = readFileSync(new URL("../ui/obelisk-rings.mjs", import.meta.url), "utf8");
  assert.ok(/STAGE_CENTRE_Y_FRAC = 0\.675/.test(rings),
    "the ring plan's centre is not seated at the goddess's base (67.5%)");
  const goddess = css.match(/\.ob-stage-goddess\{[^}]*\}/);
  assert.ok(goddess, "no .ob-stage-goddess rule");
  assert.ok(/object-position:bottom/.test(goddess[0]),
    "the goddess is not base-anchored onto the rings");
});

test("the CSS fallback breath is transform-only, plan-gated, and dead under reduced motion", () => {
  assert.ok(/\.obelisk\[data-goddess-animated=true\] \.ob-stage-goddess\{animation:ob-stage-breathe/.test(css),
    "the stage breath is not gated on the goddess plan's animated stamp");
  const frames = css.match(/@keyframes ob-stage-breathe\{[^}]*\}/);
  assert.ok(frames, "no ob-stage-breathe keyframes");
  assert.ok(!/opacity|width|height|top|left/.test(frames[0]),
    "the stage breath animates a non-composited property");
  const reduceAt = css.indexOf("@media (prefers-reduced-motion:reduce)");
  assert.ok(reduceAt >= 0 && css.slice(reduceAt, reduceAt + 400)
    .includes(".ob-stage-goddess{animation:none!important}"),
    "the stage breath survives reduced motion");
});
