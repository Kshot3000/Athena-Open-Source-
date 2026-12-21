import assert from "node:assert/strict";
import test from "node:test";
import { buildOrbGraph, visibleOrbIds } from "../ui/orb-graph.mjs";
import {
  orbFilterAll,
  orbFilterChips,
  orbFilterNodes,
  orbOrreryFilter,
  orbOrreryToggleFilterKind,
  orbToggleFilterKind,
} from "../ui/orb-filter.mjs";
import { orbOrreryState } from "../ui/orb-orrery.mjs";
import { orbStageState } from "../ui/orb-stage.mjs";

const NODES = [
  { id: "obelisk", kind: "obelisk" },
  { id: "f1", kind: "file" },
  { id: "d1", kind: "folder" },
  { id: "f2", kind: "file" },
  { id: "s1", kind: "system" },
];

test("chips are the palette categories present, in palette order, with counts", () => {
  const chips = orbFilterChips(NODES);
  assert.deepEqual(chips.map(c => c.kind), ["file", "folder", "system"]);
  assert.deepEqual(chips.map(c => c.count), [2, 1, 1]);
  assert.deepEqual(
    chips.map(c => [c.colorName, c.hex, c.icon, c.label]),
    [
      ["sapphire", "#0F52BA", "document", "File"],
      ["gold", "#EEC96F", "folder", "Folder"],
      ["pearl", "#EDEAE0", "diamond", "System"],
    ],
  );
});

test("chip order is the palette's, never the node order", () => {
  const shuffled = [NODES[4], NODES[3], NODES[2], NODES[1], NODES[0]];
  assert.deepEqual(orbFilterChips(shuffled).map(c => c.kind), ["file", "folder", "system"]);
});

test("the obelisk is the anchor, not a category: no chip, never filtered out", () => {
  assert.ok(!orbFilterChips(NODES).some(c => c.kind === "obelisk"));
  assert.deepEqual(orbFilterNodes(NODES, ["folder"]).map(n => n.id), ["obelisk", "d1"]);
});

test("absent categories get no chip — no empty promises in the filter list", () => {
  const chips = orbFilterChips([{ id: "f1", kind: "file" }]);
  assert.deepEqual(chips.map(c => c.kind), ["file"]);
});

test("orbFilterAll is every chipped kind in palette order", () => {
  assert.deepEqual(orbFilterAll(NODES), ["file", "folder", "system"]);
  assert.deepEqual(orbFilterNodes(NODES, orbFilterAll(NODES)).map(n => n.id), NODES.map(n => n.id));
});

test("toggling flips one kind and keeps palette order", () => {
  const all = orbFilterAll(NODES);
  assert.deepEqual(orbToggleFilterKind(NODES, all, "folder"), ["file", "system"]);
  assert.deepEqual(orbToggleFilterKind(NODES, ["file", "system"], "folder"), ["file", "folder", "system"]);
});

test("the active set can never be emptied by toggling — the last kind is a no-op", () => {
  assert.deepEqual(orbToggleFilterKind(NODES, ["file"], "file"), ["file"]);
});

test("filtering keeps the caller's node order and never mutates the input", () => {
  const before = JSON.stringify(NODES);
  const kept = orbFilterNodes(NODES, ["file", "system"]);
  assert.deepEqual(kept.map(n => n.id), ["obelisk", "f1", "f2", "s1"]);
  assert.equal(JSON.stringify(NODES), before);
  assert.ok(Object.isFrozen(kept));
});

test("parity with orb-graph: the filter decision and visibleOrbIds agree", () => {
  const graph = buildOrbGraph([
    { id: "docs", kind: "folder", name: "Docs" },
    { id: "a.txt", kind: "file", name: "a.txt", parentId: "docs" },
    { id: "b.txt", kind: "file", name: "b.txt" },
    { id: "qwen", kind: "system", name: "Qwen" },
  ]);
  const active = orbToggleFilterKind(graph.nodes, orbFilterAll(graph.nodes), "file");
  const mine = new Set(orbFilterNodes(graph.nodes, active).map(n => n.id));
  assert.deepEqual(mine, visibleOrbIds(graph, { kinds: active }));
});

test("unknown kinds, chipless toggles, and malformed sets throw", () => {
  assert.throws(() => orbFilterChips([{ id: "x", kind: "widget" }]), TypeError);
  assert.throws(() => orbFilterChips("nope"), TypeError);
  assert.throws(() => orbFilterChips([{ kind: "file" }]), TypeError);
  assert.throws(() => orbToggleFilterKind(NODES, orbFilterAll(NODES), "skill"), TypeError);
  assert.throws(() => orbFilterNodes(NODES, ["skill"]), TypeError);
  assert.throws(() => orbFilterNodes(NODES, ["file", "file"]), TypeError);
  assert.throws(() => orbFilterNodes(NODES, "file"), TypeError);
});

const ORRERY = orbOrreryState({
  nodes: [
    { id: "obelisk", kind: "obelisk", name: "Obelisk" },
    { id: "f1", kind: "file", name: "quarterly.txt" },
    { id: "d1", kind: "folder", name: "Docs" },
    { id: "f2", kind: "file", name: "notes.txt" },
    { id: "s1", kind: "system", name: "Qwen" },
    { id: "x1", kind: "note", name: "secret-note", denied: true },
  ],
  stage: orbStageState({}),
  centre: { x: 200, y: 200 },
});

test("orrery filter: chips are the orbiters' categories in palette order, core never chipped", () => {
  const plan = orbOrreryFilter(ORRERY);
  assert.deepEqual(plan.chips.map(c => c.kind), ["file", "folder", "system"]);
  assert.deepEqual(plan.chips.map(c => c.count), [2, 1, 1]);
  assert.ok(!plan.chips.some(c => c.kind === "obelisk"));
});

test("orrery filter: default active set is every chipped kind, all orbiters visible in plan order", () => {
  const plan = orbOrreryFilter(ORRERY);
  assert.deepEqual(plan.active, ["file", "folder", "system"]);
  assert.deepEqual(plan.orbs.map(o => o.id), ["f1", "d1", "f2", "s1"]);
});

test("orrery filter: an explicit active set filters the orbiters and returns in palette order", () => {
  const plan = orbOrreryFilter(ORRERY, { active: ["system", "file"] });
  assert.deepEqual(plan.active, ["file", "system"]);
  assert.deepEqual(plan.orbs.map(o => o.id), ["f1", "f2", "s1"]);
});

test("orrery filter: toggling delegates — a kind leaves, and the last active kind is a no-op", () => {
  const all = orbOrreryFilter(ORRERY).active;
  const noFiles = orbOrreryToggleFilterKind(ORRERY, all, "file");
  assert.deepEqual(noFiles, ["folder", "system"]);
  assert.deepEqual(orbOrreryFilter(ORRERY, { active: noFiles }).orbs.map(o => o.id), ["d1", "s1"]);
  assert.deepEqual(orbOrreryToggleFilterKind(ORRERY, ["folder"], "folder"), ["folder"]);
});

test("orrery filter: a denied orb is nowhere — no chip, no count, no visible orb", () => {
  const plan = orbOrreryFilter(ORRERY);
  assert.ok(!plan.chips.some(c => c.kind === "note"));
  assert.ok(!JSON.stringify(plan).includes("x1"));
  assert.ok(!JSON.stringify(plan).includes("secret-note"));
});

test("orrery filter: a coreless plan filters its orbiters alone; an empty plan has no chips", () => {
  const coreless = orbOrreryFilter({ core: null, orbs: ORRERY.orbs });
  assert.deepEqual(coreless.chips.map(c => c.kind), ["file", "folder", "system"]);
  assert.deepEqual(orbOrreryFilter({ core: null, orbs: [] }), { chips: [], active: [], orbs: [] });
});

test("orrery filter: duplicate ids, core-orbiter collisions, and malformed plans throw", () => {
  const [orb] = ORRERY.orbs;
  assert.throws(() => orbOrreryFilter({ core: ORRERY.core, orbs: [ORRERY.core] }), TypeError);
  assert.throws(() => orbOrreryFilter({ core: null, orbs: [orb, orb] }), TypeError);
  assert.throws(() => orbOrreryFilter({ core: null, orbs: [{ ...orb, kind: "widget" }] }), TypeError);
  assert.throws(() => orbOrreryFilter({ core: null, orbs: [{ ...orb, label: "Wrong" }] }), TypeError);
  assert.throws(() => orbOrreryFilter(null), TypeError);
  assert.throws(() => orbOrreryFilter({ core: null }), TypeError);
  assert.throws(() => orbOrreryFilter(ORRERY, { active: ["note"] }), TypeError);
  assert.throws(() => orbOrreryToggleFilterKind(ORRERY, ["file"], "note"), TypeError);
});
