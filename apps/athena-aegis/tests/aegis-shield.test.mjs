// APP-FACE-8-SHIELD-1 (Kyle, 2026-12-07 09:06 CST): Aegis's visual
// manifestation is a Spartan shield emitting flames — no warrior
// figure or portrait. The app's one standing Aegis image surface is
// the Obelisk denied-verdict plate; these pins keep it the approved
// flaming shield (the same asset Kyle approved for the website
// blocked still) and keep the superseded warrior crest out.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

const obelisk = readFileSync(new URL("../ui/obelisk.mjs", import.meta.url), "utf8");
const css = readFileSync(new URL("../ui/obelisk.css", import.meta.url), "utf8");
const shieldUrl = new URL("../ui/assets/aegis-flaming-shield.webp", import.meta.url);

test("the denied verdict plate shows the flaming Spartan shield asset", () => {
  assert.ok(obelisk.includes("./assets/aegis-flaming-shield.webp"),
    "the verdict plate no longer points at the flaming shield asset");
  assert.ok(existsSync(shieldUrl), "the flaming shield asset is not packaged in ui/assets");
});

test("the shield cache key is the asset's own sha256 prefix", () => {
  const digest = createHash("sha256").update(readFileSync(shieldUrl)).digest("hex");
  assert.ok(obelisk.includes(`aegis-flaming-shield.webp?v=${digest.slice(0, 8)}`),
    "the ?v= cache key does not match the shipped shield asset");
});

test("the shield alt text describes a shield, never a warrior figure", () => {
  assert.ok(obelisk.includes("bronze Spartan shield wreathed in flames"),
    "the verdict image lost its shield alt text");
  assert.ok(!obelisk.includes("male Spartan"), "warrior-figure alt text is back");
  assert.ok(!obelisk.includes("aegis-crest.webp"), "the superseded warrior crest asset is back");
});

test("no app surface still shows the superseded warrior portrait (SHIELD-2 sweep)", () => {
  // SHIELD-1 fixed only the verdict plate; the same warrior image
  // (ui/assets/aegis.jpg) still served as the blocked-message avatar,
  // the Aegis-persona brand mark and the Aegis persona hero image.
  // Kyle's rule covers every Aegis manifestation, not one plate.
  const appCss = readFileSync(new URL("../ui/app.css", import.meta.url), "utf8");
  const appJs = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  const digest = createHash("sha256").update(readFileSync(shieldUrl)).digest("hex");
  const keyed = `aegis-flaming-shield.webp?v=${digest.slice(0, 8)}`;
  assert.ok(appCss.includes(keyed), "app.css Aegis surfaces do not use the keyed flaming shield");
  assert.ok(appJs.includes(keyed), "app.js Aegis persona image does not use the keyed flaming shield");
  assert.ok(!appCss.includes("aegis.jpg"), "app.css still displays the warrior portrait");
  assert.ok(!appJs.includes("aegis.jpg"), "app.js still displays the warrior portrait");
  assert.ok(/\.message-aegis \.message-avatar\{[^}]*aegis-flaming-shield\.webp/.test(appCss),
    "the blocked-message avatar is not the flaming shield");
});

test("the shield renders round on the denied plate (red stays the block accent)", () => {
  assert.ok(/\.ob-verdict\[data-denied=true\] img\{[^}]*border-radius:50%/.test(css),
    "the denied-verdict shield is not clipped round");
  assert.ok(css.includes(".ob-verdict[data-denied=true]"),
    "the denied verdict plate styling is gone");
});
