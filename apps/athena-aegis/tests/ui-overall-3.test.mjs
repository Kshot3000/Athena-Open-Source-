// APP-UI-GOTO-1 (Kyle, 2026-12-07 15:08): "THIS IS THE GO TO
// BASE GUI. TAKE YOUR TIME AND MAKE IT EXACTLY LIKE THIS."
// The canonical still (council/reviews/design_face/
// go-to-gui-reference.png; docs/GUI_BASE_DESIGN.md) supersedes
// the OVERALL-3 seating pins that used to live in this file:
// the figure stands at the still's own measure — crown ≈4.8%
// below the stage top, feet at ≈85.7% of the stage height on
// the small Ionic plinth, the broad tracks centred at 77% of
// the stage height sweeping up behind her legs. The phone
// scale pin is unchanged.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../ui/obelisk.css", import.meta.url), "utf8");

test("figure scale at the canonical still's measure: bottom 13.5%, height 84%", () => {
  assert.ok(/body\.mode-athena \.hero #hero-portrait\{\s*visibility:visible;left:50%;right:auto;top:auto;bottom:13\.5%;\s*translate:-50% 0;height:84%/.test(css),
    "portrait must stand at the GO-TO GUI's scale (crown 4.8%, feet 85.7%)");
});

test("plinth + tracks at the still's base geometry", () => {
  assert.ok(/\.hero-art>img\.hero-plinth\{[^}]*top:85%/.test(css),
    "plinth top must be 85% so its surface meets her feet");
  assert.ok(/\.hero-tracks\{[^}]*top:77%/.test(css),
    "tracks must centre at 77% of the stage height, as the still's rings do");
});

test("phone figure follows the same calmer scale", () => {
  assert.ok(/body\.mode-athena \.hero #hero-portrait\{height:80\.5%;max-width:94%\}/.test(css),
    "mobile portrait height must be 80.5%");
});
