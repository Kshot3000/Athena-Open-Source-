import assert from "node:assert/strict";
import test from "node:test";
import { buildOrbGraph } from "../ui/orb-graph.mjs";
import { orbLabels } from "../ui/orb-labels.mjs";
import { orbLinks } from "../ui/orb-links.mjs";
import { orbOrreryState } from "../ui/orb-orrery.mjs";
import { ORB_PAINT_LAYERS, ORRERY_PAINT_LAYERS, orbOrreryPaintOrder, orbPaintOrder } from "../ui/orb-paint.mjs";
import { orbStageState } from "../ui/orb-stage.mjs";

const ORBS = [
  { id: "obelisk", kind: "obelisk" },
  { id: "d1", kind: "folder" },
  { id: "f1", kind: "file" },
  { id: "f2", kind: "file" },
  { id: "s1", kind: "system" },
];

const STRANDS = [
  { from: "d1", to: "f2", kind: "membership", mode: "dim" },
  { from: "obelisk", to: "d1", kind: "anchor", mode: "anchor" },
  { from: "d1", to: "f1", kind: "membership", mode: "lit" },
];

const NO_LABELS = ORBS.map(o => ({ id: o.id, mode: "none" }));

const layersOf = entries => entries.map(e => e.layer);
const rank = entries => layersOf(entries).map(l => ORB_PAINT_LAYERS.indexOf(l));

test("strands paint dim, then anchor, then lit — all under every orb", () => {
  const paint = orbPaintOrder(STRANDS, ORBS, NO_LABELS);
  assert.deepEqual(layersOf(paint), [
    "strand-dim", "strand-anchor", "strand-lit",
    "orb", "orb", "orb", "orb", "orb-obelisk",
  ]);
  assert.deepEqual(rank(paint), [...rank(paint)].sort((a, b) => a - b));
});

test("within a layer the caller's order is preserved", () => {
  const paint = orbPaintOrder(STRANDS, ORBS, NO_LABELS);
  const orbs = paint.filter(e => e.type === "orb" && e.layer === "orb").map(e => e.id);
  assert.deepEqual(orbs, ["d1", "f1", "f2", "s1"]);
});

test("selected orb paints above all orbs, focused above the obelisk", () => {
  const orbs = ORBS.map(o => o.id === "f1" ? { ...o, selected: true } : o.id === "d1" ? { ...o, focused: true } : o);
  const paint = orbPaintOrder(STRANDS, orbs, NO_LABELS);
  const orbLayers = paint.filter(e => e.type === "orb");
  assert.equal(orbLayers.at(-1).id, "f1");
  assert.equal(orbLayers.at(-1).layer, "orb-selected");
  assert.equal(orbLayers.find(e => e.id === "d1").layer, "orb-focused");
  assert.ok(ORB_PAINT_LAYERS.indexOf("orb-focused") > ORB_PAINT_LAYERS.indexOf("orb-obelisk"));
});

test("a selected obelisk paints in the selected layer, not the anchor layer", () => {
  const orbs = ORBS.map(o => o.id === "obelisk" ? { ...o, selected: true } : o);
  const paint = orbPaintOrder([], orbs, NO_LABELS);
  assert.equal(paint.find(e => e.id === "obelisk").layer, "orb-selected");
});

test("labels paint above all orbs, anchored label last; mode none paints nothing", () => {
  const labels = [
    { id: "obelisk", mode: "chip" },
    { id: "d1", mode: "none" },
    { id: "f1", mode: "anchored" },
    { id: "f2", mode: "chip" },
    { id: "s1", mode: "none" },
  ];
  const paint = orbPaintOrder(STRANDS, ORBS, labels);
  const labelEntries = paint.filter(e => e.type === "label");
  assert.deepEqual(labelEntries.map(e => e.id), ["obelisk", "f2", "f1"]);
  assert.equal(paint.at(-1).type, "label");
  assert.equal(paint.at(-1).mode, "anchored");
  const lastOrb = Math.max(...paint.map((e, i) => e.type === "orb" ? i : -1));
  assert.ok(paint.findIndex(e => e.type === "label") > lastOrb);
});

test("a denied orb's kind label paints in the chip layer like any label", () => {
  const labels = ORBS.map(o => ({ id: o.id, mode: o.id === "f2" ? "kind" : "none" }));
  const paint = orbPaintOrder([], ORBS, labels);
  const entry = paint.find(e => e.type === "label");
  assert.equal(entry.id, "f2");
  assert.equal(entry.layer, "label-chip");
});

test("every strand and orb paints exactly once", () => {
  const paint = orbPaintOrder(STRANDS, ORBS, NO_LABELS);
  assert.equal(paint.filter(e => e.type === "strand").length, STRANDS.length);
  assert.equal(paint.filter(e => e.type === "orb").length, ORBS.length);
});

test("integration: real orb-links + orb-labels output feeds the paint order", () => {
  const graph = buildOrbGraph([
    { id: "d1", kind: "folder", name: "Reports" },
    { id: "f1", kind: "file", name: "quarterly.txt", parentId: "d1" },
    { id: "f2", kind: "file", name: "notes.txt", parentId: "d1" },
    { id: "s1", kind: "system", name: "Qwen runtime" },
  ]);
  const nodes = graph.nodes.map(n => ({ ...n }));
  const strands = orbLinks(nodes, graph.links, { selectedId: "f1" });
  const labels = orbLabels(nodes, { selectedId: "f1" });
  const orbs = nodes.map(n => ({ ...n, selected: n.id === "f1" }));
  const paint = orbPaintOrder(strands, orbs, labels);
  assert.deepEqual(rank(paint), [...rank(paint)].sort((a, b) => a - b));
  assert.equal(paint.filter(e => e.type === "strand").length, strands.length);
  assert.equal(paint.at(-1).type, "label");
  assert.equal(paint.at(-1).id, "f1");
});

test("unknown modes, duplicates and orphan labels throw", () => {
  assert.throws(() => orbPaintOrder([{ from: "d1", to: "f1", mode: "bright" }], ORBS, NO_LABELS), TypeError);
  assert.throws(() => orbPaintOrder([STRANDS[0], STRANDS[0]], ORBS, NO_LABELS), TypeError);
  assert.throws(() => orbPaintOrder([], [...ORBS, ORBS[1]], NO_LABELS), TypeError);
  assert.throws(() => orbPaintOrder([], ORBS, [{ id: "ghost", mode: "chip" }]), TypeError);
  assert.throws(() => orbPaintOrder([], ORBS, [{ id: "f1", mode: "banner" }]), TypeError);
  assert.throws(() => orbPaintOrder([], ORBS, [{ id: "f1", mode: "chip" }, { id: "f1", mode: "chip" }]), TypeError);
  assert.throws(() => orbPaintOrder([], [{ id: "x", kind: "widget" }], []), TypeError);
  assert.throws(() => orbPaintOrder([{ from: "d1", to: "d1", mode: "dim" }], ORBS, NO_LABELS), TypeError);
});

test("the result is frozen and the inputs are not mutated", () => {
  const strands = STRANDS.map(s => ({ ...s }));
  const orbs = ORBS.map(o => ({ ...o }));
  const labels = NO_LABELS.map(l => ({ ...l }));
  const paint = orbPaintOrder(strands, orbs, labels);
  assert.ok(Object.isFrozen(paint));
  assert.ok(paint.every(e => Object.isFrozen(e)));
  assert.deepEqual(strands, STRANDS);
  assert.deepEqual(orbs, ORBS);
});

const ORRERY = {
  rings: [{ id: "core" }, { id: "inner" }, { id: "outer" }],
  core: { id: "obelisk" },
  orbs: [
    { id: "a", front: false },
    { id: "b", front: true },
    { id: "c", front: false },
    { id: "d", front: true },
  ],
  pedestal: { form: "pedestal" },
};

test("orrery paint: pedestal, rings, back orbiters, core, front orbiters", () => {
  const paint = orbOrreryPaintOrder(ORRERY);
  assert.deepEqual(paint.map(e => `${e.layer}:${e.id ?? e.type}`), [
    "pedestal:pedestal",
    "ring:core", "ring:inner", "ring:outer",
    "orbiter-back:a", "orbiter-back:c",
    "core:obelisk",
    "orbiter-front:b", "orbiter-front:d",
  ]);
  const ranks = paint.map(e => ORRERY_PAINT_LAYERS.indexOf(e.layer));
  assert.deepEqual(ranks, [...ranks].sort((x, y) => x - y));
  assert.ok(Object.isFrozen(paint) && paint.every(e => Object.isFrozen(e)));
});

test("orrery paint: a real orbOrreryState plan splits its orbiters by the front flag", () => {
  const plan = orbOrreryState({ nodes: [
    { id: "obelisk", kind: "obelisk" },
    { id: "f1", kind: "file" },
    { id: "d1", kind: "folder" },
    { id: "s1", kind: "system" },
  ], stage: orbStageState({}) });
  const paint = orbOrreryPaintOrder(plan);
  const coreAt = paint.findIndex(e => e.type === "core");
  assert.equal(paint[coreAt].id, "obelisk");
  for (const orb of plan.orbs) {
    const at = paint.findIndex(e => e.type === "orbiter" && e.id === orb.id);
    assert.equal(orb.front, at > coreAt, `${orb.id} front flag vs paint side of the core`);
  }
  assert.equal(paint.filter(e => e.type === "ring").length, plan.rings.length);
  assert.equal(paint[0].type, "pedestal");
});

test("orrery paint: coreless orrery has no core entry and the split still holds", () => {
  const paint = orbOrreryPaintOrder({ ...ORRERY, core: null });
  assert.ok(paint.every(e => e.type !== "core"));
  assert.deepEqual(paint.filter(e => e.type === "orbiter").map(e => e.id), ["a", "c", "b", "d"]);
});

test("orrery paint: an empty orrery paints only pedestal and rings", () => {
  const paint = orbOrreryPaintOrder({ rings: ORRERY.rings, core: null, orbs: [], pedestal: ORRERY.pedestal });
  assert.deepEqual(paint.map(e => e.type), ["pedestal", "ring", "ring", "ring"]);
  assert.deepEqual(orbOrreryPaintOrder({ rings: [], core: null, orbs: [] }), []);
});

test("orrery paint: duplicates, core collisions and malformed entries throw", () => {
  assert.throws(() => orbOrreryPaintOrder(null), TypeError);
  assert.throws(() => orbOrreryPaintOrder({ core: null, orbs: [] }), TypeError);
  assert.throws(() => orbOrreryPaintOrder({ ...ORRERY, rings: [{ id: "x" }, { id: "x" }] }), TypeError);
  assert.throws(() => orbOrreryPaintOrder({ ...ORRERY, orbs: [{ id: "a", front: true }, { id: "a", front: false }] }), TypeError);
  assert.throws(() => orbOrreryPaintOrder({ ...ORRERY, core: { id: "a" } }), TypeError);
  assert.throws(() => orbOrreryPaintOrder({ ...ORRERY, orbs: [{ id: "a", front: "yes" }] }), TypeError);
  assert.throws(() => orbOrreryPaintOrder({ ...ORRERY, core: {} }), TypeError);
});
