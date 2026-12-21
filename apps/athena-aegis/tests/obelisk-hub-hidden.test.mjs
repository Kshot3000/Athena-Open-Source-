// APP-FACE-8-A-REMOVE-1 (Kyle, 2026-12-07 12:18 CST: "Please remove
// the A its right in front of her legs"): the kind=obelisk hub node
// rendered its cosmic-A emblem disc + "Obelisk" label chip right at
// the dial centre, in front of the goddess on the stage. The disc
// and chip come off the MAP stage only — the hub stays in the data
// model, List view, filters and counts, and its button keeps an
// invisible hit area at the dial centre so Fit-scope still works.
// The wordmark / presence-plate emblem surfaces are untouched.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const map = readFileSync(new URL("../ui/obelisk-map.mjs", import.meta.url), "utf8");
const css = readFileSync(new URL("../ui/obelisk.css", import.meta.url), "utf8");
const graph = readFileSync(new URL("../ui/orb-graph.mjs", import.meta.url), "utf8");

test("the map stage no longer renders the emblem disc for the hub", () => {
  assert.ok(!map.includes("emblem.webp"),
    "obelisk-map.mjs still loads the emblem asset for the stage hub");
  assert.ok(!map.includes('obeliskElement("img")'),
    "obelisk-map.mjs still builds an img for a node");
});

test("the hub button appends no label chip on the map stage", () => {
  assert.match(map, /row\.kind === "obelisk"\) \{\s*observer\.append\(orb\);/,
    "the obelisk branch must append only the (invisible) orb, never the chip");
});

test("the hub orb is visually invisible but the button hit area stays", () => {
  assert.ok(css.includes("/* APP-FACE-8-A-REMOVE-1"),
    "obelisk.css carries no A-REMOVE-1 hub rule");
  const block = css.slice(css.indexOf("/* APP-FACE-8-A-REMOVE-1"));
  assert.match(block, /\.ob-node\[data-kind=obelisk\] \.ob-orb\{[^}]*visibility:hidden/,
    "the hub orb must be invisible on the stage");
  assert.match(block, /\.ob-node\[data-kind=obelisk\] \.ob-orb::after\{[^}]*display:none/,
    "the hub orb's dashed ring must not draw a disc outline");
  assert.match(block, /\.ob-node\[data-kind=obelisk\] \.ob-chip\{[^}]*display:none!important/,
    "the hub chip must never show, even on hover/focus/selected");
});

test("the hub stays in the data model and the List view", () => {
  assert.match(graph, /kind: "obelisk", name: "Obelisk"/,
    "orb-graph.mjs no longer creates the obelisk hub node");
  assert.ok(map.includes('"Obelisk · Fit scope"'),
    "the List view no longer names the hub row");
});
