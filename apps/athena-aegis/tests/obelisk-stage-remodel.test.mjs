// APP-FACE-8-A-REMOVE-1 / stage remodel (Kyle, 2026-12-07
// 12:18-12:22 CST): (1) "Please remove the A its right in front
// of her legs" — the hub medallion and its "Obelisk" chip leave
// the stage; (2) "Maybe the A symbol can go on the Column she
// stands on" — the emblem is set into the pedestal's front face;
// (3) her feet rest on the pedestal top; (4) "The Orbs should
// Orbit the rings around Athena not on lines sticking out from
// her" — the stage paints no strands; the orbs ride the rings.
// The Obelisk node itself stays in the data model, the List
// view, filters and counts — only its stage rendering changed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const map = readFileSync(new URL("../ui/obelisk-map.mjs", import.meta.url), "utf8");
const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../ui/obelisk.css", import.meta.url), "utf8");
const orrery = readFileSync(new URL("../ui/obelisk-orrery.mjs", import.meta.url), "utf8");

test("no medallion renders on the stage: the hub button carries no emblem", () => {
  assert.ok(!/emblem\.webp/.test(map),
    "the map renderer still references the medallion emblem");
  assert.ok(/row\.kind === "obelisk"\) orb\.textContent = ""/.test(map),
    "the hub orb is not emptied");
});

test("the hub gets no label chip on the stage, other nodes keep theirs", () => {
  assert.ok(/if \(row\.kind === "obelisk"\) \{\s*observer\.append\(orb\);/.test(map),
    "the hub branch does not append the bare (invisible) orb alone");
  assert.ok(/observer\.append\(orb, obeliskElement\("span", chip, "ob-chip"\)\)/.test(map),
    "other nodes lost their label chip in the merge");
});

test("the hub paints nothing: its orb is transparent and its halo is gone", () => {
  const hub = css.match(/\.ob-node\[data-kind=obelisk\] \.ob-orb\{([^}]*)\}/);
  assert.ok(hub, "no hub orb rule");
  assert.match(hub[1], /background:transparent/);
  assert.match(hub[1], /border-color:transparent/);
  assert.match(hub[1], /box-shadow:none/);
  assert.ok(/\.ob-node\[data-kind=obelisk\] \.ob-orb::after\{content:none\}/.test(css),
    "the hub's dashed halo still paints");
  assert.ok(!/\.ob-orrery::before|\.ob-orrery::after|\.ob-orrery i/.test(css),
    "a retired CSS ring-stack layer still paints on the stage");
});

test("the A is carved into the pedestal's marble itself, not layered on it", () => {
  // Kyle, 2026-12-07 13:19 (RINGS-ORB redesign): "The A also
  // looks bad just carve it into the marble." The ORB-Z-1 masked
  // glyph stack still read as an applied glyph to him, so this
  // pin replaces the glyph-stack pin: the carving is now BAKED
  // INTO the pedestal asset — the wrap carries the pedestal img
  // and NOTHING else: no emblem span, no mask layers, no carve
  // CSS. The stone itself is the carving.
  const stage = html.match(/<div id="ob-map"[\s\S]*?<div id="ob-list"/);
  assert.ok(stage, "no #ob-map block found");
  assert.ok(/<div class="ob-pedestal-wrap">\s*<img class="ob-pedestal" src="\.\/assets\/constellation-pedestal\.webp\?v=918a7aca"[^>]*>\s*<\/div>/.test(stage[0]),
    "the pedestal wrap does not carry the carved-asset pedestal alone");
  assert.ok(!/ob-pedestal-emblem/.test(stage[0]),
    "an emblem overlay is back on the pedestal");
  assert.ok(!/ob-pedestal-emblem|ob-carve-(face|shadow|light)/.test(css),
    "the retired masked-glyph carve layers are back in the CSS");
  assert.ok(!/emblem-glyph/.test(css),
    "the CSS still masks with the retired glyph asset");
});

test("her feet rest on the pedestal: the figure sits lower, crown to hem in frame", () => {
  // APP-UI-OVERALL-1 (Kyle, 2026-12-07 13:40/13:41): Kyle's
  // gold-standard still seats a SMALLER figure on a small plinth
  // — "Her feet should be on the pedestal" — so this pin replaces
  // the FIGURE-1 geometry (top 2.8% / height 71.5%): the figure
  // now spans top 5.5% / height 62%, its base (67.5%) landing on
  // the plinth's standing plane, sanctuary around her.
  const goddess = css.match(/\.ob-stage-goddess\{([^}]*)\}/);
  assert.ok(goddess, "no .ob-stage-goddess rule");
  assert.match(goddess[1], /top:5\.5%/);
  assert.match(goddess[1], /height:62%/);
});

test("the stage paints no strands", () => {
  assert.ok(!/createElementNS/.test(map),
    "the map renderer still builds SVG strand paths");
  assert.ok(/canvas\.replaceChildren\(\);/.test(map),
    "the strand canvas is not cleared on render");
});

test("the dial draws the layout's ring plan, and nothing else", () => {
  // APP-FACE-8-ORB-Z-1 (Kyle, 2026-12-07): the dial now draws
  // the plan as depth-split half arcs — far arcs into the back
  // dial, near arcs into the front dial — so this pin replaces
  // the remodel's single-SVG replaceChildren pin. The contract
  // is unchanged: the ring plan is the only geometry source.
  assert.ok(/obeliskRingArcPath\(rings, ring, half\)/.test(orrery),
    "the dial does not draw its arcs from the ring plan");
  assert.ok(/backSvg\.replaceChildren\(/.test(orrery) && /frontSvg\.replaceChildren\(/.test(orrery),
    "the dial does not paint the split back/front layers");
  assert.ok(!/orbOrreryState\(/.test(orrery),
    "the dial still paints the retired fixed orrery's markers");
  assert.ok(/ob-track-\$\{ring\.index\}/.test(orrery),
    "the dial does not class its tracks per ring");
});

test("the Obelisk node survives in the data surfaces", () => {
  // The graph still roots at the obelisk node under its name —
  // the List view, filters and counts render from that same
  // plan (covered end-to-end by obelisk-integration.test.mjs).
  const graph = readFileSync(new URL("../ui/orb-graph.mjs", import.meta.url), "utf8");
  assert.ok(/OBELISK_ID/.test(graph), "the graph lost its obelisk root");
  assert.ok(/kind: "obelisk", name: "Obelisk"/.test(graph),
    "the graph lost the hub node and its name");
});
