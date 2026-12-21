import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  OBELISK_ID, ORB_KINDS, applyViewport, buildOrbGraph, clampZoom, fitViewport,
  layoutOrbGraph, listOrbRows, selectOrb, visibleOrbIds,
} from "../ui/orb-graph.mjs";
import { orbFilterChips } from "../ui/orb-filter.mjs";
import { BUILTIN_SKILLS } from "../ui/skill-library.mjs";
import { TOOLS } from "../ui/tool-layer.mjs";

const scope = () => buildOrbGraph([
  { id: "docs", kind: "folder", name: "Documents" },
  { id: "report", kind: "file", name: "Quarterly report.txt", parentId: "docs" },
  { id: "notes", kind: "file", name: "Notes.md", parentId: "docs" },
  { id: "qwen", kind: "system", name: "Qwen runtime", status: "ready" },
  { id: "model", kind: "system", name: "Qwen3.8-27B", status: "loaded" },
], [["qwen", "model"]]);

test("links come from real membership, anchors, and known system relations only", () => {
  const graph = scope();
  const pairs = graph.links.map(l => `${l.from}->${l.to}:${l.kind}`);
  assert.ok(pairs.includes("docs->report:membership"));
  assert.ok(pairs.includes(`${OBELISK_ID}->docs:anchor`));
  assert.ok(pairs.includes(`${OBELISK_ID}->qwen:anchor`));
  assert.ok(pairs.includes("qwen->model:system"));
  assert.equal(graph.links.length, 6);
});

test("malformed scopes fail loudly instead of rendering", () => {
  assert.throws(() => buildOrbGraph([{ id: "x", kind: "file", name: "a" }, { id: "x", kind: "file", name: "b" }]), /duplicate/);
  assert.throws(() => buildOrbGraph([{ id: "x", kind: "file", name: "a", parentId: "ghost" }]), /unknown parent/);
  assert.throws(() => buildOrbGraph([{ id: "f", kind: "file", name: "a" }, { id: "x", kind: "file", name: "b", parentId: "f" }]), /not a folder/);
  assert.throws(() => buildOrbGraph([{ id: OBELISK_ID, kind: "file", name: "a" }]), /reserved/);
  assert.throws(() => buildOrbGraph([{ id: "x", kind: "widget", name: "a" }]), /unknown kind/);
  assert.throws(() => buildOrbGraph([], [["a", "b"]]), /unknown node/);
});

test("layout is deterministic: same graph, same positions, obelisk at origin", () => {
  const a = layoutOrbGraph(scope());
  const b = layoutOrbGraph(scope());
  assert.deepEqual([...a.entries()], [...b.entries()]);
  assert.deepEqual(a.get(OBELISK_ID), { x: 0, y: 0 });
  assert.equal(a.size, 6);
});

test("Map/List parity: the list rows are exactly the visible map nodes", () => {
  const graph = scope();
  for (const filter of [{}, { kinds: ["file"] }, { query: "report" }, { kinds: ["system"], query: "qwen" }]) {
    assert.deepEqual(
      new Set(listOrbRows(graph, filter).map(r => r.id)),
      visibleOrbIds(graph, filter));
  }
});

test("list order is depth-first with sorted siblings and real depths", () => {
  const rows = listOrbRows(scope());
  assert.deepEqual(rows.map(r => r.id), [OBELISK_ID, "docs", "notes", "report", "qwen", "model"]);
  assert.deepEqual(rows.map(r => r.depth), [0, 1, 2, 2, 1, 1]);
});

test("search keeps ancestors for context; kind filter keeps the obelisk anchor", () => {
  const graph = scope();
  assert.deepEqual([...visibleOrbIds(graph, { query: "REPORT" })].sort(), [OBELISK_ID, "docs", "report"].sort());
  assert.deepEqual([...visibleOrbIds(graph, { kinds: ["file"] })].sort(), [OBELISK_ID, "notes", "report"].sort());
});

test("selection is by ID: its links light, the rest dim, unknown IDs select nothing", () => {
  const graph = scope();
  const { selected, litLinks, dimLinks } = selectOrb(graph, "docs");
  assert.equal(selected.id, "docs");
  assert.deepEqual(litLinks.map(l => `${l.from}->${l.to}`).sort(),
    [`${OBELISK_ID}->docs`, "docs->notes", "docs->report"].sort());
  assert.equal(litLinks.length + dimLinks.length, graph.links.length);
  assert.equal(selectOrb(graph, "ghost").selected, null);
});

test("fit frames every node and zoom clamps to the legible range", () => {
  const positions = layoutOrbGraph(scope());
  const view = fitViewport(positions, 800, 600);
  for (const point of positions.values()) {
    const screen = applyViewport(point, view);
    assert.ok(screen.x >= 0 && screen.x <= 800 && screen.y >= 0 && screen.y <= 600);
  }
  assert.equal(clampZoom(99), 3);
  assert.equal(clampZoom(0.01), 0.25);
  assert.equal(clampZoom(Number.NaN), 1);
});

test("ORB_KINDS is the GROK-ORB-1 canonical order: originals first, accepted kinds appended", () => {
  assert.deepEqual(ORB_KINDS, ["file", "folder", "system", "skill", "tool", "note", "model", "memory", "world"]);
});

test("wired kinds anchor to the obelisk and keep Map/List parity", () => {
  const graph = buildOrbGraph([
    { id: "proj", kind: "world", name: "Athena" },
    { id: "skill-document", kind: "skill", name: "Document analysis" },
    { id: "tool-shell", kind: "tool", name: "Run a shell command" },
    { id: "model-qwen", kind: "model", name: "Qwen 3.8 27B" },
    { id: "memory-1", kind: "memory", name: "Evidence-gated lessons" },
  ]);
  for (const id of ["proj", "skill-document", "tool-shell", "model-qwen", "memory-1"])
    assert.ok(graph.links.some(l => l.from === OBELISK_ID && l.to === id && l.kind === "anchor"), id);
  for (const filter of [{}, { kinds: ["model"] }, { kinds: ["world", "memory"] }, { query: "qwen" }])
    assert.deepEqual(new Set(listOrbRows(graph, filter).map(r => r.id)), visibleOrbIds(graph, filter));
});

test("containment stays single: folder is the only parent, the new kinds are leaves", () => {
  // A world is an anchor-linked root, never a second legal parent.
  assert.throws(() => buildOrbGraph([
    { id: "proj", kind: "world", name: "Athena" },
    { id: "a", kind: "file", name: "a.txt", parentId: "proj" },
  ]), /not a folder/);
  // Leaves are parented by nothing — not even by a real folder.
  for (const kind of ["system", "skill", "tool", "note", "model", "memory", "world"])
    assert.throws(() => buildOrbGraph([
      { id: "docs", kind: "folder", name: "Docs" },
      { id: "leaf", kind, name: "leaf", parentId: "docs" },
    ]), /leaf and cannot be parented/, kind);
  // Files and folders still nest under folders exactly as before.
  const graph = buildOrbGraph([
    { id: "docs", kind: "folder", name: "Docs" },
    { id: "sub", kind: "folder", name: "Sub", parentId: "docs" },
    { id: "a", kind: "file", name: "a.txt", parentId: "sub" },
  ]);
  assert.equal(graph.nodes.length, 4);
});

test("acceptance: every wired kind enumerates real instances from its shipped surface", () => {
  const items = [
    ...BUILTIN_SKILLS.map(s => ({ id: `skill-${s.id}`, kind: "skill", name: s.name })),
    ...Object.keys(TOOLS).map(id => ({ id: `tool-${id}`, kind: "tool", name: TOOLS[id].label })),
  ];
  const registry = JSON.parse(readFileSync(new URL("../ui/model-registry.json", import.meta.url), "utf8"));
  items.push(...registry.models.map(m => ({ id: `model-${m.id}`, kind: "model", name: m.name })));
  assert.equal(items.filter(i => i.kind === "skill").length, 8);
  assert.equal(items.filter(i => i.kind === "tool").length, 5);
  assert.equal(items.filter(i => i.kind === "model").length, 5);
  const graph = buildOrbGraph(items);
  const chips = Object.fromEntries(orbFilterChips(graph.nodes).map(c => [c.kind, c.count]));
  assert.deepEqual(chips, { skill: 8, tool: 5, model: 5 });
  // Note is an explicitly empty reservation: no instances, no chip.
  assert.ok(!("note" in chips));
});

test("graph data is frozen: a rendered view cannot mutate the model", () => {
  const graph = scope();
  assert.ok(Object.isFrozen(graph) && Object.isFrozen(graph.nodes) && Object.isFrozen(graph.links));
  assert.ok(graph.nodes.every(node => Object.isFrozen(node)));
});
