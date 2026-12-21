// APP-GUI-RICHNESS-1 (Kyle, 2026-12-08: "improve the application's
// GUI artwork ... best in class"): light-only pass on the home stage,
// judged from fresh captures against the canonical GO-TO reference.
// Geometry, labels and Aegis behaviour are untouched (the GOTO-1/2 and
// OVERALL pins still govern them); these pins hold what changed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (rel) => readFileSync(new URL(rel, import.meta.url));
const html = read("../ui/index.html").toString("utf8");
const css = read("../ui/obelisk.css").toString("utf8");
const stage = read("../release/derive_sanctuary_stage.py").toString("utf8");
const cuts = read("../release/derive_column_cutouts.py").toString("utf8");

// A WebP carries alpha when it is lossless (VP8L) or extended (VP8X)
// with the alpha flag set.
const webpHasAlpha = (buf) => {
  const fourcc = buf.toString("ascii", 12, 16);
  if (fourcc === "VP8L") return true;
  return fourcc === "VP8X" && (buf[20] & 0x10) !== 0;
};

test("both stages seat alpha column cut-outs, so no sky rectangle frames the stage", () => {
  for (const side of ["left", "right"]) {
    assert.ok(webpHasAlpha(read(`../ui/assets/goddess/column-${side}-cut.webp`)),
      `column-${side}-cut.webp has no alpha channel`);
    assert.ok(new RegExp(`class="hero-column hero-column-${side}" src="./assets/goddess/column-${side}-cut\\.webp`).test(html),
      `the home stage still seats the opaque ${side} crop`);
    assert.ok(new RegExp(`class="ob-column ob-column-${side}" src="./assets/goddess/column-${side}-cut\\.webp`).test(html),
      `the Obelisk stage still seats the opaque ${side} crop`);
  }
});

test("the cut-outs are derived from the approved crops, not repainted", () => {
  assert.ok(/column-left/.test(cuts) && /column-right/.test(cuts), "the cut script does not name its source crops");
  assert.ok(/No marble\s+pixel is repainted/.test(cuts), "the cut script does not state it only adds alpha");
});

test("the stage derivation carries the richness pass in Athena's palette", () => {
  for (const fn of ["deepen_night", "plinth_pool", "paint_mote_field", "paint_gold_sparks"]) {
    assert.ok(stage.includes(`img = ${fn}(img)`), `${fn} is not run by main()`);
  }
  assert.ok(/ATHENA_GOLD = \(238, 201, 111\)/.test(stage), "the sparks are not the presence gold #eec96f");
  assert.ok(!/185, 28, 28|#b91c1c/i.test(stage), "Aegis red leaked into Athena's stage art");
});

test("the plinth's base throws water light instead of a floating dark shadow", () => {
  const rule = css.match(/\.hero-art>img\.hero-plinth\{[^}]*\}/)[0];
  assert.ok(!/#020914b0/.test(rule), "the plinth still floats on a dark drop-shadow");
  assert.ok(/drop-shadow\(0 3px 5px #7fe9ffb0\)/.test(rule), "the plinth's water-light contact is gone");
});
