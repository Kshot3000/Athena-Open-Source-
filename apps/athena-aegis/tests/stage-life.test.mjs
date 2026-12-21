// APP-STAGE-LIFE-1 slice 1 (Kyle, 2026-12-07 18:11): the GO-TO
// stage's water must flow. Frozen: the base art, the .ob-water
// element's slot/size/image, and every GUI item's location. Alive:
// a real tide path on the water element plus a drifting shimmer
// on its ::after, both gated on data-live and dead under
// reduced motion.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../ui/obelisk.css", import.meta.url), "utf8");

test("the water keeps its frozen slot and sanctuary art", () => {
  assert.ok(/\.ob-water\{[^}]*sanctuary-water\.webp\?v=889605a8/.test(css),
    "the water lost its approved sanctuary art");
  assert.ok(/\.ob-water\{position:absolute;z-index:-2;inset:-4px/.test(css),
    "the water element's slot changed");
});

test("the tide travels a real current path, transform only", () => {
  const start = css.indexOf("@keyframes ob-tide");
  assert.ok(start >= 0, "no ob-tide keyframes");
  const frames = css.slice(start, css.indexOf("@keyframes", start + 10));
  assert.ok(!/translate\(3px,-2px\)/.test(frames), "the old 3px nudge is still the whole tide");
  assert.match(frames, /50%\{transform:/, "the tide has no mid-path current step");
  assert.ok(!/(left|top|width|height|margin)\s*:/.test(frames), "the tide must be transform-only");
});

test("the shimmer rides the same water element and is live-gated", () => {
  assert.ok(/\.ob-water::after\{[^}]*animation:ob-water-flow 17s /.test(css),
    "no shimmer layer on the water element");
  assert.ok(/\.obelisk\[data-live=true\] \.ob-water::after\{animation-play-state:running\}/.test(css),
    "the shimmer is not gated on data-live");
  const fstart = css.indexOf("@keyframes ob-water-flow");
  assert.ok(fstart >= 0, "no ob-water-flow keyframes");
  const frames = css.slice(fstart, css.indexOf("@media", fstart));
  assert.ok(!/(left|top|width|height|margin)\s*:/.test(frames),
    "the shimmer flow must be transform/opacity only");
});

test("reduced motion stills the shimmer", () => {
  assert.ok(/@media\(prefers-reduced-motion:reduce\)\{\.ob-water::after\{animation:none!important\}\}/.test(css),
    "reduced motion does not kill the shimmer");
});
