// APP-UI-GOTO-2 (Kyle, 2026-12-07): judging the APP-UI-GOTO-1
// side-by-side against his canonical GO-TO GUI still, Kyle ruled
// "the left is best" — the layout matched, but the reference's
// stage is a PAINTED scene (luminous water, broad glowing ring
// bands with sparkle) and the app's stage read darker, its three
// CSS track outlines thin and sparse. These pins hold the
// closure: the painted glow is baked into a stage backdrop
// DERIVED from Kyle's existing approved sanctuary art (the
// derivation script is in the repo and names its sources —
// restoration, not new art; new art is Sol's seat per the
// 2026-12-07 15:10 rule), the live orbs ride the painted bands,
// the stage's darkening overlays are lifted to the reference's
// exposure, and GOTO-1's geometry/labels/Aegis pins are
// untouched (ui-goto-1.test.mjs still governs them).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../ui/obelisk.css", import.meta.url), "utf8");

const sha8 = (rel) => createHash("sha256")
  .update(readFileSync(new URL(rel, import.meta.url))).digest("hex").slice(0, 8);

test("the hero backdrop is the derived painted stage, cache key pinned to its hash", () => {
  const rel = "../ui/assets/goddess/sanctuary-stage.webp";
  assert.ok(existsSync(new URL(rel, import.meta.url)), "sanctuary-stage.webp is not packaged");
  assert.ok(html.includes(`./assets/goddess/sanctuary-stage.webp?v=${sha8(rel)}`),
    "the hero backdrop is not the derived stage, or its cache key is not its sha256 prefix");
  assert.ok(/<img class="hero-stage-backdrop"[^>]*width="1920" height="1080"/.test(html),
    "the backdrop's intrinsic size is not the derived 1920x1080 canvas");
});

test("the derivation is reproducible and names its approved sources", () => {
  const script = readFileSync(new URL("../release/derive_sanctuary_stage.py", import.meta.url), "utf8");
  assert.ok(/sanctuary-water\.webp/.test(script) && /athena-water\.webp/.test(script),
    "the derivation does not draw on the approved sanctuary art family");
  assert.ok(/sanctuary-stage\.webp/.test(script), "the derivation does not write the stage backdrop");
  assert.ok(/GO-TO|reference/i.test(script), "the derivation does not name the canonical reference it restores");
});

test("the backdrop shows at full strength, centred on its composed frame", () => {
  assert.ok(/\.hero-art>img\.hero-stage-backdrop\{object-position:50% 50%;opacity:1\}/.test(css),
    "the derived stage is dimmed or off-centre");
});

test("the stage's darkening overlays are lifted to the reference's exposure", () => {
  assert.ok(/body\.mode-athena \.hero::after\{background:linear-gradient\(to top,#07101f59 0%,transparent 15%/.test(css),
    "the app.css bottom shade still darkens the ring zone on the canonical stage");
  assert.ok(/body\.mode-athena \.hero-art::before\{background:linear-gradient\(to top,#07101f59 0%,transparent 16%\)\}/.test(css),
    "the hero-art bottom gradient still sits heavy over the front arc");
});

test("the CSS track outlines retire on desktop; the orbs ride the painted bands", () => {
  assert.ok(/body\.mode-athena \.hero-track\{border-color:transparent;box-shadow:none\}/.test(css),
    "the CSS track outlines still draw over the painted bands");
  assert.ok(/class="hero-tracks"/.test(html) && /class="hero-track hero-track-3"><i/.test(html),
    "the live light-point orbs are gone from the tracks");
  assert.ok(/\.hero-tracks\{[^}]*top:77%/.test(css),
    "the tracks left the GOTO-1 measured centre (77%)");
});

test("at phone width the CSS tracks keep their glow (the phone stills govern that surface)", () => {
  const at = css.indexOf("body.mode-athena .hero-track{border:2.5px solid #5fe8ff");
  assert.ok(at > 0, "no phone-width restoration of the CSS track glow");
  assert.ok(css.lastIndexOf("@media(max-width:820px)", at) > 0
    && css.lastIndexOf("@media(max-width:820px)", at) < at,
    "the phone track glow is not inside the max-width:820px block");
});
