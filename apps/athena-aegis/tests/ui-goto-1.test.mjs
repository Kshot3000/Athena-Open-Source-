// APP-UI-GOTO-1 (Kyle, 2026-12-07 15:08–15:10): "THIS IS THE
// GO TO BASE GUI. TAKE YOUR TIME AND MAKE IT EXACTLY LIKE THIS
// EXACTLY." The canonical design is Kyle's own still, filed in
// the repo at council/reviews/design_face/go-to-gui-reference.png
// and specified in docs/GUI_BASE_DESIGN.md — the single source
// of truth every future UI change is judged against. Kyle ruled
// (15:09) that the design is EXACT but the label strings stay
// TRUTHFUL, and (15:10) that new graphic/image design work
// belongs to Sol's seat; Muse implements and maintains parity.
// These pins hold the restoration: top bar order, the gold All
// objects selection, the full-bleed stage, the halo at the
// still's measure with its blocked red ring, the denied strip,
// the single-row composer, the Inspector's three cards in the
// still's order, and the one GUI_LABELS constants block.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
const appCss = readFileSync(new URL("../ui/app.css", import.meta.url), "utf8");
const css = readFileSync(new URL("../ui/obelisk.css", import.meta.url), "utf8");
const appJs = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");

test("the canonical reference and the base design doc are filed in the repo", () => {
  assert.ok(existsSync(new URL("../../../docs/design/go-to-gui-reference.png", import.meta.url)),
    "the GO-TO GUI reference still is not in the repo");
  const doc = readFileSync(new URL("../../../docs/GUI_BASE_DESIGN.md", import.meta.url), "utf8");
  assert.ok(/GO-TO GUI|GO TO BASE GUI/i.test(doc), "the design doc does not name the canonical GUI");
  assert.ok(/truthful/i.test(doc), "the design doc lost Kyle's truthful-label ruling");
  assert.ok(/Sol/.test(doc), "the design doc lost the Sol design-seat rule");
});

test("the top bar runs in the still's order: brand, chip, model block, Obelisk, About, Pause", () => {
  const bar = html.match(/<header class="topbar">[\s\S]*?<\/header>/)[0];
  const order = ["class=\"brand\"", "id=\"edition-chip\"", "class=\"model-status\"",
    "id=\"open-obelisk\"", "id=\"info-button\"", "id=\"motion-pause\""];
  let last = -1;
  for (const mark of order) {
    const at = bar.indexOf(mark);
    assert.ok(at > last, `${mark} is missing or out of the still's order in the top bar`);
    last = at;
  }
  // PHONE-08B-1: the static shell is platform-neutral; app.js
  // fills the real bundle (Android Qwen3.5-0.8B / Windows Qwen3.5-4B)
  // from modelForPlatform, then the live native name wins.
  assert.ok(/<strong id="sidebar-model-name">Qwen<\/strong>/.test(bar),
    "the model block hard-codes one platform's model");
  assert.ok(/<small id="sidebar-model">Default · Not loaded<\/small>/.test(bar),
    "the model block's truthful default line is missing");
});

test("All objects wears the gold selection, as the still's rail opens", () => {
  assert.ok(/id="nav-all-objects" class="sidebar-link selected" aria-current="page"/.test(html),
    "All objects is not the selected rail item");
  assert.ok(!/id="nav-conversations" class="sidebar-link selected"/.test(html),
    "Conversations still carries the selection");
  assert.ok(/<p class="scope-note"><strong>Workspace scope<\/strong><span>Only the objects you admit appear\.<\/span><\/p>/.test(html),
    "the rail foot is not the still's scope note");
});

test("the stage is full-bleed between the rails", () => {
  assert.ok(/body\.mode-athena \.hero\{[^}]*flex:1 1 auto;min-height:0;margin:0;max-width:none;border:0;border-radius:0/.test(css),
    "the hero still carries an inset panel (margin / max-width / border / radius)");
  assert.ok(/\.workspace-body\{[^}]*display:flex;flex-direction:column/.test(appCss),
    "the workspace body does not give the stage the full column height");
  assert.ok(/@media\(min-width:941px\)\{\.runtime-banner\{display:none\}\}/.test(appCss),
    "the runtime banner still insets the desktop stage (the Inspector carries that truth)");
  assert.ok(/\.conversation \.hero-actions\{display:none\}/.test(appCss),
    "the suggestions row still sits under the canonical stage");
});

test("the halo sits at the still's measure and rings red while blocked", () => {
  assert.ok(/\.hero-halo\{[^}]*top:36%;width:min\(35%,338px\)/.test(css),
    "the halo is not at the still's centre (36%) and diameter (35% of stage width)");
  assert.ok(/body\.aegis-blocked \.hero-halo\{box-shadow:0 0 0 3px #ff5a3c/.test(css),
    "the blocked halo has no red outer ring");
  assert.ok(/\.hero-art>img\.hero-column-left\{left:1\.2%;/.test(css)
    && /\.hero-art>img\.hero-column-right\{right:0;/.test(css),
    "the columns do not hug the stage edges as the still frames them");
  // APP-GUI-RIGHTCOLUMN-1 regression guard: app.css's generic
  // .hero-art>img{inset:0} leaves left:0 AND right:0 on both columns;
  // with a definite width the over-constrained right column ignores
  // right:0 and stacks on the left one. Each column must clear the
  // opposite inset so its own edge actually anchors it.
  assert.ok(/\.hero-art>img\.hero-column-left\{left:1\.2%;right:auto\}/.test(css)
    && /\.hero-art>img\.hero-column-right\{right:0;left:auto\}/.test(css),
    "a column does not clear the opposite inset from app.css's inset:0 — the right column stacks on the left");
  // APP-GUI-COLUMN-LAYER-1 regression guard: the column crops are
  // opaque rectangles, so without a dissolving base mask the patch
  // ends in a straight edge across the ring ellipses and the rings
  // cut off at the columns. Both stage surfaces (hero + Obelisk
  // map) must carry the base-dissolve mask.
  assert.ok(/\.hero-art>img\.hero-column\{[^}]*mask-image:linear-gradient\(to bottom,#000 68%,transparent 97%\)/.test(css),
    "the hero columns carry no base-dissolve mask — their opaque patches cut the rings off in a straight edge");
  assert.ok(/\.ob-column\{[^}]*mask-image:linear-gradient\(to bottom,#000 68%,transparent 97%\)/.test(css),
    "the Obelisk columns carry no base-dissolve mask — same opaque-patch defect class");
});

test("the blocked state raises the denied strip under the stage", () => {
  assert.ok(/<div id="denied-strip" class="denied-strip" role="alert" hidden>/.test(html),
    "the denied strip is missing from the center column");
  assert.ok(/Aegis · Access denied/.test(html), "the strip does not speak as Aegis");
  assert.ok(/strip\.hidden=!state\.aegisBlock/.test(appJs),
    "the strip is not slaved to the block state");
  assert.ok(/body\.classList\.toggle\("aegis-blocked",!!state\.aegisBlock\)/.test(appJs),
    "renderPanel does not stamp the blocked state on the body");
  assert.ok(/\.denied-strip\{[^}]*border-left:3px solid #ff6a4d/.test(appCss),
    "the strip lost its red edge");
});

test("the composer is the still's single row, with the truthful subline under it", () => {
  const wrap = html.slice(html.indexOf("composer-wrap"));
  const order = ["id=\"prompt\"", "id=\"voice-in\"", "id=\"vision-look\"", "id=\"send-button\"",
    "id=\"composer-model\"", "id=\"document-open\"", "id=\"skill-open\"", "id=\"clear-prompt\""];
  let last = -1;
  for (const mark of order) {
    const at = wrap.indexOf(mark);
    assert.ok(at > last, `${mark} is missing or out of the still's composer order`);
    last = at;
  }
  assert.ok(!/class="composer-controls"/.test(html), "the two-row composer controls are still present");
  assert.ok(/body\.aegis-blocked \.composer textarea\{[^}]*border-color:#ff6a4d/.test(appCss),
    "the blocked composer has no red outline");
});

test("the Inspector carries the still's three cards in order, and no presence card", () => {
  const rail = html.slice(html.indexOf("<aside class=\"inspector\""));
  const order = ["id=\"inspector-aegis\"", "Reviewable actions", "id=\"inspector-runtime\""];
  let last = -1;
  for (const mark of order) {
    const at = rail.indexOf(mark);
    assert.ok(at > last, `${mark} is missing or out of the still's Inspector order`);
    last = at;
  }
  assert.ok(/<p class="insp-eyebrow">AEGIS<\/p>/.test(rail),
    "the reviewable-actions card lost its AEGIS eyebrow");
  assert.ok(/<h3 class="insp-title-caps">Local runtime<\/h3>/.test(rail),
    "the runtime card title is not the still's small-caps line");
  assert.ok(!/insp-presence/.test(rail), "the presence card is still in the Inspector");
});

test("the truthful labels live behind the one GUI_LABELS block", () => {
  assert.ok(/const GUI_LABELS = Object\.freeze\(\{/.test(appJs),
    "the GUI_LABELS constants block is missing from app.js");
  assert.ok(/stageCaption: "Admitted objects only · The model runs on this device"/.test(appJs),
    "the truthful stage caption is not in GUI_LABELS");
  assert.ok(/footerSystems: "ATHENA AEGIS SYSTEMS · LOCAL INTELLIGENCE"/.test(appJs),
    "the truthful footer systems line is not in GUI_LABELS");
  assert.ok(/<p class="hero-caption" id="stage-caption">Admitted objects only · The model runs on this device<\/p>/.test(html),
    "the stage caption's HTML default disagrees with GUI_LABELS");
  assert.ok(/<span id="footer-systems">ATHENA AEGIS SYSTEMS · LOCAL INTELLIGENCE<\/span>/.test(html),
    "the footer's HTML default disagrees with GUI_LABELS");
  assert.ok(/\$\("stage-caption"\)\.textContent=GUI_LABELS\.stageCaption/.test(appJs)
    && /\$\("footer-systems"\)\.textContent=GUI_LABELS\.footerSystems/.test(appJs),
    "the labels are not applied from GUI_LABELS at init");
});

test("the two longest SYSTEM labels fit the rail whole (RAILFIX)", () => {
  // At the 1440px desktop rail both labels clipped by one character:
  // flex text nodes never shrink, so overflow:hidden cut them instead
  // of ellipsising. The label span shrinks with an ellipsis as a net.
  assert.ok(/<span class="sidebar-link-label">Find conversations<\/span>/.test(html),
    "Find conversations is not wrapped in a shrinkable label span");
  assert.ok(/<span class="sidebar-link-label">Updates &amp; versions<\/span>/.test(html),
    "Updates & versions is not wrapped in a shrinkable label span");
  assert.ok(/\.sidebar-link \.sidebar-link-label\{[^}]*min-width:0;overflow:hidden;text-overflow:ellipsis/.test(appCss),
    "the rail label span has no shrink-with-ellipsis rule");
  assert.ok(/@media\(min-width:821px\) and \(max-width:1500px\)\{#find-conversations \.shortcut\{display:none\}\}/.test(appCss),
    "the Ctrl F hint is not hidden where the narrow rail already clips it invisible");
});
