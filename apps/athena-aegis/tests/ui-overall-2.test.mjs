// APP-UI-OVERALL-2 (Kyle, 2026-12-07 14:19): "It still doesnt
// look like this image exactly." Kyle's gold-standard still
// (windows-blocked-v3, the BLOCKED state) judged the OVERALL-1
// build: the chrome was close, the CENTER and STAGE were not.
// These pins hold the closure: (1) the sanctuary stage is the
// home's center — the bust hero card is gone, the suggestions
// live on as the conversation's empty-state row; (2) two
// prominent marble columns frame BOTH stages, capitals visible;
// (3) the stage tracks run broad and flat with echo bands, and
// the orbs ride them as light-points that grow in hand; (4) the
// halo is the ornate engraved meander ring, red-ringed when
// blocked; (5) the blocked state carries an Aegis card with the
// flaming medallion in the rail/inspector and a slim denied
// strip under the stage. Honesty exceptions hold: no still
// placeholder text (no Qwen4 default claim, no Developer
// Edition, no design-prototype wording) is pinned anywhere here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../ui/obelisk.css", import.meta.url), "utf8");
const appCss = readFileSync(new URL("../ui/app.css", import.meta.url), "utf8");
const appJs = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
const obelisk = readFileSync(new URL("../ui/obelisk.mjs", import.meta.url), "utf8");
const orrery = readFileSync(new URL("../ui/obelisk-orrery.mjs", import.meta.url), "utf8");
const map = readFileSync(new URL("../ui/obelisk-map.mjs", import.meta.url), "utf8");
import {
  STAGE_RING_SQUASH, STAGE_RADIUS_WIDTH_FRAC, STAGE_TRACK_FRACTIONS,
} from "../ui/obelisk-rings.mjs";

const sha8 = (rel) => createHash("sha256")
  .update(readFileSync(new URL(rel, import.meta.url))).digest("hex").slice(0, 8);

test("the columns are packaged crops of the sanctuary art, keys pinned to their hashes", () => {
  // APP-GUI-RICHNESS-1: the stages seat the alpha cut-outs derived
  // from these same crops (release/derive_column_cutouts.py), so the
  // crops' own sky no longer frames a rectangle over the backdrop.
  for (const side of ["left", "right"]) {
    const src = `../ui/assets/goddess/column-${side}.webp`;
    const rel = `../ui/assets/goddess/column-${side}-cut.webp`;
    assert.ok(existsSync(new URL(src, import.meta.url)), `column-${side}.webp (the source crop) is not packaged`);
    assert.ok(existsSync(new URL(rel, import.meta.url)), `column-${side}-cut.webp is not packaged`);
    assert.ok(html.includes(`./assets/goddess/column-${side}-cut.webp?v=${sha8(rel)}`),
      `the column-${side} cache key is not its sha256 prefix`);
  }
});

test("both stages are framed by the columns, close in, capitals up", () => {
  assert.ok(/<img class="hero-column hero-column-left"/.test(html), "the hero stage has no left column");
  assert.ok(/<img class="hero-column hero-column-right"/.test(html), "the hero stage has no right column");
  assert.ok(/<img class="ob-column ob-column-left"/.test(html), "the Obelisk stage has no left column");
  assert.ok(/<img class="ob-column ob-column-right"/.test(html), "the Obelisk stage has no right column");
  assert.ok(/\.ob-column\{[^}]*height:76%/.test(css), "the stage columns are not at stage height");
  assert.ok(/\.hero-column\{[^}]*height:90%/.test(css), "the hero columns are not at stage height");
});

test("the home's center is the sanctuary stage: the bust hero card is gone", () => {
  assert.ok(!/class="hero-content"/.test(html), "the bust hero card is still on the home");
  assert.ok(!/id="hero-obelisk"|id="hero-files"|id="product-entry"/.test(html),
    "the hero card's product entry is still on the home");
  assert.ok(/<img class="hero-plinth" src="\.\/assets\/constellation-pedestal\.webp\?v=918a7aca"/.test(html),
    "the goddess has no plinth on the home stage");
  assert.ok(/class="hero-tracks"/.test(html) && /class="hero-track hero-track-3"/.test(html),
    "the home stage has no luminous tracks");
  // The suggestions survive as the conversation's empty-state row.
  const conversation = html.match(/<section class="conversation"[\s\S]*?<\/section>/);
  assert.ok(conversation && /id="suggestions"/.test(conversation[0]),
    "the suggestions are not the conversation's empty-state row");
  // Everything the card carried stays reachable.
  assert.ok(/id="open-obelisk"/.test(html) && /id="insp-open-obelisk"/.test(html) && /id="nav-files"/.test(html),
    "Obelisk / files entry points were lost with the card");
});

test("the original water-plane ellipse remains the base for the inclined map projection", () => {
  assert.equal(STAGE_RING_SQUASH, 0.34, "the tracks are not flattened to the still's squash");
  assert.equal(STAGE_RADIUS_WIDTH_FRAC, 0.36, "the outer track is not capped at the still's broad bound");
  assert.deepEqual([...STAGE_TRACK_FRACTIONS], [0.52, 0.76, 1.0],
    "the track stack does not spread across the plan radius");
});

test("each track carries echo lines, so the tracks read as luminous bands", () => {
  assert.ok(/ob-track-echo/.test(orrery), "the dial draws no echo lines");
  assert.ok(/echo\(1\.055\)/.test(orrery) && /echo\(0\.945\)/.test(orrery),
    "the echoes do not ride just outside and inside each track");
  assert.ok(/\.ob-track-echo\.ob-arc-front\{opacity:\.17\}/.test(css),
    "the near echo lines have no light level");
});

test("the orbs are light-points that grow in hand", () => {
  assert.ok(/row\.kind === "file" \? 16/.test(map), "file orbs are not light-point sized");
  assert.ok(/row\.kind === "cluster" \? 26/.test(map), "the cluster orb is not light-point sized");
  assert.ok(/\.ob-node:is\(\[data-aim=true\],:focus-visible,\[aria-pressed=true\]\)\{--orb-size:30px!important\}/.test(css),
    "a point in hand does not grow so its glyph reads");
  assert.ok(/\.ob-node\[data-goddess-stage=docked\]\{--orb-size:32px!important\}/.test(css),
    "the docked point does not grow so its glyph reads");
});

test("the hero halo wears the engraved ring and turns only while live", () => {
  assert.ok(/<div class="hero-halo"><img class="hero-halo-ring" src="\.\/assets\/constellation-meander\.webp\?v=4c5fbebc"/.test(html),
    "the hero halo does not carry the engraved meander ring");
  assert.ok(/\.hero\[data-live=true\] \.hero-halo-ring\{animation:ob-goddess-halo-turn 90s linear infinite;animation-play-state:var\(--motion-play\)\}/.test(css),
    "the hero's engraved ring does not turn under the live stamp and house pause");
});

test("the blocked state: Aegis card in the rail, slim denied strip under the stage", () => {
  assert.ok(/<section id="ob-aegis-card" class="ob-plate ob-aegis-card"[^>]*hidden>/.test(html),
    "the Obelisk rail has no (hidden-until-denied) Aegis card");
  assert.ok(/id="ob-aegis-card"[\s\S]*?aegis-flaming-shield\.webp\?v=1ea345a2/.test(html),
    "the rail card lost the flaming medallion");
  assert.ok(/\$\("aegis-card"\)\.hidden = card\?\.state !== "denied"/.test(obelisk),
    "the rail card is not slaved to the denial state");
  assert.ok(/\$\("aegis-dismiss"\)\.addEventListener\("click", dismissCard\)/.test(obelisk),
    "the rail card's Dismiss does not dismiss the card state");
  assert.ok(/\.ob-verdict\[data-denied=true\]\{display:flex/.test(css),
    "the denied verdict is not the still's slim strip");
  assert.ok(/\.ob-verdict\[data-denied=true\] img\{width:46px/.test(css),
    "the strip still carries the tall plate's crest");
  assert.ok(/`Aegis · \$\{card\.aegisVerdict/.test(obelisk),
    "the strip does not speak as Aegis");
});

test("the blocked state: Aegis card in the main Inspector, on a live block only", () => {
  assert.ok(/<section class="insp-card insp-aegis" id="inspector-aegis" hidden>/.test(html),
    "the Inspector has no (hidden-until-blocked) Aegis card");
  assert.ok(/state\.aegisBlock=Date\.now\(\)/.test(appJs),
    "a denied message does not stamp the block state");
  assert.ok(/inspAegis\.hidden=!state\.aegisBlock/.test(appJs),
    "the Inspector card is not slaved to the block state");
  assert.ok(/"inspector-aegis-dismiss"\)\.addEventListener/.test(appJs),
    "the Inspector card cannot be dismissed");
  assert.ok(/\.insp-aegis\{[^}]*border-left:3px solid #ff6a4d/.test(appCss),
    "the Inspector card lost the Aegis red edge");
});

test("no still placeholder text was copied into the app", () => {
  for (const [name, text] of [["index.html", html], ["app.js", appJs], ["app.css", appCss], ["obelisk.css", css]]) {
    assert.ok(!/DESIGN PROTOTYPE|Scripted design preview|Example objects|Qwen4-35B-A3B/.test(text),
      `${name} carries the still's placeholder fiction`);
  }
  // The footer names the real shipping editions, never the
  // still's abolished "Developer Edition".
  const footer = html.match(/<footer class="app-footer">[\s\S]*?<\/footer>/);
  assert.ok(footer && /Windows · Android/.test(footer[0]) && !/Developer/.test(footer[0]),
    "the footer does not name the real editions");
});
