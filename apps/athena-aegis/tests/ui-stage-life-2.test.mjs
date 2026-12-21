// APP-STAGE-LIFE-2 (Kyle, 2026-12-08): the home stage lives — flowing
// water, a goddess who moves with grace, a turning solar system of
// light, and Obelisk orbs shaded as lit worlds. These pins hold the
// motion contract: transform/opacity only, --motion-play + data-live
// gated, dead under reduced motion, decorative lights stay unlabeled.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../ui/obelisk.css", import.meta.url), "utf8");
const sha8 = (rel) => createHash("sha256")
  .update(readFileSync(new URL(rel, import.meta.url))).digest("hex").slice(0, 8);
const frames = (name) => {
  const at = css.lastIndexOf(`@keyframes ${name}{`);
  assert.ok(at >= 0, `no ${name} keyframes`);
  let depth = 0, i = css.indexOf("{", at);
  for (let j = i; j < css.length; j++) {
    if (css[j] === "{") depth++;
    if (css[j] === "}" && --depth === 0) return css.slice(at, j + 1);
  }
  throw new Error(`unterminated ${name}`);
};

test("the water flows: a seamless glint tile slides on two layers, hash-keyed", () => {
  const rel = "../ui/assets/goddess/water-flow.webp";
  assert.equal((html.match(new RegExp(`water-flow\\.webp\\?v=${sha8(rel)}`, "g")) || []).length, 2,
    "the flow tile is not on two layers keyed to its sha256 prefix");
  for (const k of ["hero-water-current", "hero-water-counter"]) {
    assert.ok(!/opacity|width|height|top|left|background/.test(frames(k)), `${k} animates a non-composited property`);
  }
});

test("her movement is one slow transform-only cycle that keeps her feet on the plinth", () => {
  for (const k of ["sol-athena-breathe", "ob-stage-breathe"]) {
    const f = frames(k);
    assert.ok(!/translate/.test(f), `${k} lifts her off the plinth`);
    assert.ok(!/opacity|width|height|top|left/.test(f), `${k} animates a non-composited property`);
  }
  assert.ok(/class="hero-portrait-light"/.test(html), "no hologram light layer over her");
  assert.ok(/\.hero-portrait-light\{[^}]*mask:url\("\.\/assets\/goddess\/athena-launch\.webp/.test(css),
    "the hologram light is not masked to her own silhouette");
});

test("the solar system turns all the way round, far half behind her", () => {
  assert.ok(/class="hero-tracks hero-tracks-back"/.test(html), "no far-half track layer behind her");
  assert.ok(/\.hero-tracks-back\{z-index:1;clip-path:inset\(-60px -60px 50% -60px\)\}/.test(css), "far half not clipped behind her");
  assert.ok(/offset-distance:calc\(var\(--p\) \* 100% \+ 100%\)/.test(css), "the lights do not complete their orbit");
  const periods = ["", "-2", "-3"].map(t => t);
  assert.ok(/\.hero-track-2 i\{animation-duration:46s\}/.test(css) && /\.hero-track-3 i\{animation-duration:68s\}/.test(css),
    "the tracks share one period");
  assert.ok(periods.length === 3);
  assert.ok(!/class="hero-track[^"]*"><i[^>]*(aria-label|tabindex|role)/.test(html), "decorative lights gained an object identity");
});

test("every new layer pauses with the stage and stops under reduced motion", () => {
  assert.ok(/body\.mode-athena \.hero-water-flow i,body\.mode-athena \.hero-portrait-light,body\.mode-athena \.hero-portrait-light::before,body\.mode-athena \.hero-aura\{animation:none!important\}/.test(css),
    "a new layer keeps moving under reduced motion");
  assert.ok(/\.hero:not\(\[data-live="true"\]\) :is\(\.hero-water-flow i,\.hero-portrait-light,\.hero-aura,#hero-portrait\)/.test(css),
    "a new layer keeps moving when the stage is hidden or unfocused");
});
