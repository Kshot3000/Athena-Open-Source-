import assert from "node:assert/strict";
import test from "node:test";
import { buildOrbGraph, selectOrb, visibleOrbIds } from "../ui/orb-graph.mjs";
import { orbLabels, orbOrreryLabels } from "../ui/orb-labels.mjs";
import { orbOrreryState } from "../ui/orb-orrery.mjs";
import { orbStageState } from "../ui/orb-stage.mjs";

const NODES = [
  { id: "obelisk", kind: "obelisk", name: "Obelisk" },
  { id: "d1", kind: "folder", name: "Reports" },
  { id: "f1", kind: "file", name: "quarterly.txt" },
  { id: "f2", kind: "file", name: "notes.txt" },
  { id: "s1", kind: "system", name: "Qwen runtime", status: "ready" },
  { id: "s2", kind: "system", name: "Voice", status: null },
];

const byId = entries => new Map(entries.map(e => [e.id, e]));

test("an unremarkable orb is icon-only: no text, no status", () => {
  const labels = byId(orbLabels(NODES));
  assert.deepEqual(labels.get("f2"), { id: "f2", mode: "none", text: null, status: null });
  assert.deepEqual(labels.get("s2"), { id: "s2", mode: "none", text: null, status: null });
});

test("the selected orb gets the anchored label, distinct from a chip", () => {
  const labels = byId(orbLabels(NODES, { selectedId: "f1" }));
  assert.equal(labels.get("f1").mode, "anchored");
  assert.equal(labels.get("f1").text, "quarterly.txt");
});

test("focused, search-matched and selection-lit orbs get a name chip", () => {
  const labels = byId(orbLabels(NODES, { focusedId: "f2", matchIds: ["d1"], litIds: ["s1"] }));
  assert.equal(labels.get("f2").mode, "chip");
  assert.equal(labels.get("d1").mode, "chip");
  assert.equal(labels.get("s1").mode, "chip");
  assert.equal(labels.get("f1").mode, "none");
});

test("the obelisk anchor is always labelled, selected or not", () => {
  assert.equal(byId(orbLabels(NODES)).get("obelisk").mode, "chip");
  assert.equal(byId(orbLabels(NODES, { selectedId: "obelisk" })).get("obelisk").mode, "anchored");
});

test("selection wins over chip reasons for the same orb", () => {
  const labels = byId(orbLabels(NODES, { selectedId: "f1", focusedId: "f1", matchIds: ["f1"], litIds: ["f1"] }));
  assert.equal(labels.get("f1").mode, "anchored");
});

test("a system status rides only a labelled orb, never an icon-only one", () => {
  const plain = byId(orbLabels(NODES));
  assert.equal(plain.get("s1").status, null);
  const lit = byId(orbLabels(NODES, { litIds: ["s1"] }));
  assert.equal(lit.get("s1").status, "ready");
  const selected = byId(orbLabels(NODES, { selectedId: "s1" }));
  assert.equal(selected.get("s1").status, "ready");
  // A file's status is not a label fact: only systems carry one.
  const file = byId(orbLabels([{ id: "f9", kind: "file", name: "a.txt", status: "ready" }], { selectedId: "f9" }));
  assert.equal(file.get("f9").status, null);
});

test("a denied orb exposes only its kind label — its name appears nowhere", () => {
  const nodes = NODES.map(n => (n.id === "f1" ? { ...n, denied: true } : n));
  const labels = orbLabels(nodes, { selectedId: "f1", focusedId: "f1", matchIds: ["f1"] });
  const entry = byId(labels).get("f1");
  assert.deepEqual(entry, { id: "f1", mode: "kind", text: "File", status: null });
  assert.ok(!JSON.stringify(labels).includes("quarterly"));
});

test("entries keep caller order and the input is never mutated", () => {
  const nodes = NODES.map(n => ({ ...n }));
  const before = JSON.stringify(nodes);
  const labels = orbLabels(nodes, { selectedId: "f1" });
  assert.deepEqual(labels.map(e => e.id), NODES.map(n => n.id));
  assert.equal(JSON.stringify(nodes), before);
  assert.ok(Object.isFrozen(labels) && labels.every(e => Object.isFrozen(e)));
});

test("integration: labels agree with the graph's selection and search", () => {
  const graph = buildOrbGraph([
    { id: "d1", kind: "folder", name: "Reports" },
    { id: "f1", kind: "file", name: "quarterly.txt", parentId: "d1" },
    { id: "f2", kind: "file", name: "notes.txt", parentId: "d1" },
  ]);
  const { litLinks } = selectOrb(graph, "d1");
  const litIds = [...new Set(litLinks.flatMap(l => [l.from, l.to]))].filter(id => id !== "d1");
  const labels = byId(orbLabels(graph.nodes, { selectedId: "d1", litIds }));
  assert.equal(labels.get("d1").mode, "anchored");
  assert.equal(labels.get("f1").mode, "chip");
  assert.equal(labels.get("f2").mode, "chip");
  const found = visibleOrbIds(graph, { query: "quarterly" });
  const searched = byId(orbLabels(graph.nodes, { matchIds: [...found] }));
  assert.equal(searched.get("f1").mode, "chip");
  assert.equal(searched.get("f2").mode, "none");
});

test("unknown kinds, duplicate ids and malformed nodes throw", () => {
  assert.throws(() => orbLabels([{ id: "x", kind: "widget", name: "X" }]), TypeError);
  assert.throws(() => orbLabels([{ id: "x", kind: "file", name: " " }]), TypeError);
  assert.throws(() => orbLabels([{ id: "x", kind: "file", name: "a" }, { id: "x", kind: "file", name: "b" }]), TypeError);
  assert.throws(() => orbLabels([{ id: "x", kind: "file", name: "a", denied: "yes" }]), TypeError);
  assert.throws(() => orbLabels("nope"), TypeError);
});

const ORRERY = {
  core: { id: "obelisk", kind: "obelisk", label: "Obelisk" },
  orbs: [
    { id: "f1", kind: "file", label: "File" },
    { id: "d1", kind: "folder", label: "Folder" },
    { id: "s1", kind: "system", label: "System" },
  ],
};

test("orrery labels: the core is always labelled, plain orbiters are icon-only", () => {
  const labels = orbOrreryLabels(ORRERY);
  assert.deepEqual(labels.map(e => e.id), ["obelisk", "f1", "d1", "s1"]);
  assert.deepEqual(byId(labels).get("obelisk"), { id: "obelisk", mode: "chip", text: "Obelisk" });
  assert.deepEqual(byId(labels).get("f1"), { id: "f1", mode: "none", text: null });
  assert.ok(Object.isFrozen(labels) && labels.every(e => Object.isFrozen(e)));
});

test("orrery labels: selection anchors, focus chips, selection wins over focus", () => {
  const picked = byId(orbOrreryLabels(ORRERY, { selectedId: "f1", focusedId: "d1" }));
  assert.equal(picked.get("f1").mode, "anchored");
  assert.equal(picked.get("f1").text, "File");
  assert.equal(picked.get("d1").mode, "chip");
  assert.equal(picked.get("d1").text, "Folder");
  const both = byId(orbOrreryLabels(ORRERY, { selectedId: "s1", focusedId: "s1" }));
  assert.equal(both.get("s1").mode, "anchored");
  const core = byId(orbOrreryLabels(ORRERY, { selectedId: "obelisk" }));
  assert.equal(core.get("obelisk").mode, "anchored");
});

test("orrery labels: a coreless orrery labels only its orbiters", () => {
  const labels = orbOrreryLabels({ core: null, orbs: ORRERY.orbs }, { focusedId: "d1" });
  assert.deepEqual(labels.map(e => `${e.id}:${e.mode}`), ["f1:none", "d1:chip", "s1:none"]);
  assert.deepEqual(orbOrreryLabels({ core: null, orbs: [] }), []);
});

test("orrery labels: a real plan's labels carry kind labels only — no node name anywhere", () => {
  const plan = orbOrreryState({ nodes: [
    { id: "obelisk", kind: "obelisk", name: "Obelisk" },
    { id: "f1", kind: "file", name: "quarterly.txt" },
    { id: "x1", kind: "file", name: "secret-plans.txt", denied: true },
  ], stage: orbStageState({}) });
  const labels = orbOrreryLabels(plan, { selectedId: "f1" });
  assert.deepEqual(labels.map(e => e.id), ["obelisk", "f1"]);
  assert.equal(byId(labels).get("f1").text, "File");
  const rendered = JSON.stringify(labels);
  assert.ok(!rendered.includes("quarterly") && !rendered.includes("secret-plans") && !rendered.includes("x1"));
});

test("orrery labels: unknown refs, duplicates, collisions and forged labels throw", () => {
  assert.throws(() => orbOrreryLabels(null), TypeError);
  assert.throws(() => orbOrreryLabels({ core: null }), TypeError);
  assert.throws(() => orbOrreryLabels(ORRERY, { selectedId: "ghost" }), TypeError);
  assert.throws(() => orbOrreryLabels(ORRERY, { focusedId: "ghost" }), TypeError);
  assert.throws(() => orbOrreryLabels({ ...ORRERY, orbs: [ORRERY.orbs[0], ORRERY.orbs[0]] }), TypeError);
  assert.throws(() => orbOrreryLabels({ ...ORRERY, core: { id: "f1", kind: "file", label: "File" } }), TypeError);
  assert.throws(() => orbOrreryLabels({ core: null, orbs: [{ id: "f1", kind: "file", label: "quarterly.txt" }] }), TypeError);
  assert.throws(() => orbOrreryLabels({ core: null, orbs: [{ id: "f1", kind: "widget", label: "Widget" }] }), TypeError);
});

test("references to unknown or repeated orbs throw instead of mislabelling", () => {
  assert.throws(() => orbLabels(NODES, { selectedId: "ghost" }), TypeError);
  assert.throws(() => orbLabels(NODES, { focusedId: "ghost" }), TypeError);
  assert.throws(() => orbLabels(NODES, { matchIds: ["ghost"] }), TypeError);
  assert.throws(() => orbLabels(NODES, { litIds: ["f1", "f1"] }), TypeError);
  assert.throws(() => orbLabels(NODES, { matchIds: "f1" }), TypeError);
});
