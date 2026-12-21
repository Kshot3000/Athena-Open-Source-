import assert from "node:assert/strict";
import test from "node:test";
import { buildOrbGraph, listOrbRows } from "../ui/orb-graph.mjs";
import { orbGraphFromResults } from "../ui/orb-results.mjs";
import { buildOrbView, moveOrbSelection, orbInspector } from "../ui/orb-view.mjs";

const GRAPH = buildOrbGraph([
  { id: "folder:docs", kind: "folder", name: "docs" },
  { id: "file:docs/notes.md", kind: "file", name: "notes.md", parentId: "folder:docs" },
  { id: "file:photo.png", kind: "file", name: "photo.png" },
  { id: "sys:runtime", kind: "system", name: "Qwen runtime", status: "ready" },
], [["sys:runtime", "file:photo.png"]]);

test("map and list projections carry the same visible ids in the same order", () => {
  const view = buildOrbView(GRAPH);
  assert.deepEqual(view.mapNodes.map(n => n.id), view.listRows.map(r => r.id));
  assert.deepEqual(view.mapNodes.map(n => n.id), listOrbRows(GRAPH).map(r => r.id));
});

test("the obelisk sits at the origin and every map node has finite screen coordinates", () => {
  const view = buildOrbView(GRAPH, { width: 800, height: 600 });
  const obelisk = view.mapNodes.find(n => n.id === "obelisk");
  assert.ok(Number.isFinite(obelisk.x) && Number.isFinite(obelisk.y));
  for (const node of view.mapNodes) assert.ok(Number.isFinite(node.x) && Number.isFinite(node.y), node.id);
});

test("layout is deterministic: same graph and options give the identical plan", () => {
  assert.deepEqual(buildOrbView(GRAPH, { width: 800, height: 600 }), buildOrbView(GRAPH, { width: 800, height: 600 }));
});

test("selection lights only its own links; the rest are dimmed, never dropped", () => {
  const view = buildOrbView(GRAPH, { selectedId: "file:docs/notes.md" });
  const lit = view.mapLinks.filter(l => l.lit);
  assert.ok(lit.length > 0);
  assert.ok(lit.every(l => l.from === "file:docs/notes.md" || l.to === "file:docs/notes.md"));
  assert.equal(view.mapLinks.length, GRAPH.links.length);
  assert.equal(view.listRows.find(r => r.id === "file:docs/notes.md").selected, true);
  assert.equal(view.mapNodes.find(n => n.id === "file:docs/notes.md").selected, true);
});

test("an unknown or filtered-out selection yields no inspector and no lit links", () => {
  const missing = buildOrbView(GRAPH, { selectedId: "file:nope" });
  assert.equal(missing.inspector, null);
  assert.ok(missing.mapLinks.every(l => !l.lit));
  const filtered = buildOrbView(GRAPH, { selectedId: "file:photo.png", filter: { kinds: ["folder"] } });
  assert.equal(filtered.inspector, null);
  assert.ok(filtered.mapLinks.every(l => !l.lit));
});

test("kind filter and search narrow both views together, keeping ancestors for context", () => {
  const searched = buildOrbView(GRAPH, { filter: { query: "notes" } });
  assert.deepEqual(searched.listRows.map(r => r.id), ["obelisk", "folder:docs", "file:docs/notes.md"]);
  assert.deepEqual(searched.mapNodes.map(n => n.id), searched.listRows.map(r => r.id));
  const folders = buildOrbView(GRAPH, { filter: { kinds: ["folder"] } });
  assert.ok(folders.listRows.every(r => r.kind === "folder" || r.kind === "obelisk"));
});

test("inspector for a file: location is its ancestor chain, actions are open + summarize", () => {
  const sheet = orbInspector(GRAPH, "file:docs/notes.md");
  assert.deepEqual(sheet.location, ["Obelisk", "docs"]);
  assert.deepEqual(sheet.actions, ["open", "summarize"]);
  assert.deepEqual(sheet.children, []);
  assert.ok(sheet.links.some(l => l.otherId === "folder:docs" && l.kind === "membership"));
});

test("inspector for a folder lists immediate children in list order; obelisk offers fit only", () => {
  const sheet = orbInspector(GRAPH, "folder:docs");
  assert.deepEqual(sheet.children.map(c => c.id), ["file:docs/notes.md"]);
  assert.deepEqual(sheet.actions, ["open"]);
  assert.deepEqual(orbInspector(GRAPH, "obelisk").actions, ["fit"]);
  assert.deepEqual(orbInspector(GRAPH, "sys:runtime").actions, ["open"]);
  assert.equal(orbInspector(GRAPH, "sys:runtime").status, "ready");
  assert.equal(orbInspector(GRAPH, "nope"), null);
});

test("inspector names system links with the other end, never inventing relations", () => {
  const sheet = orbInspector(GRAPH, "sys:runtime");
  assert.deepEqual(sheet.links.map(l => [l.otherId, l.kind]), [["obelisk", "anchor"], ["file:photo.png", "system"]]);
});

test("keyboard movement walks list order, clamps at the ends, and starts at an edge from an invisible selection", () => {
  const order = listOrbRows(GRAPH).map(r => r.id);
  assert.equal(moveOrbSelection(GRAPH, order[0], 1), order[1]);
  assert.equal(moveOrbSelection(GRAPH, order[1], -1), order[0]);
  assert.equal(moveOrbSelection(GRAPH, order[0], -1), order[0]);
  assert.equal(moveOrbSelection(GRAPH, order[order.length - 1], 1), order[order.length - 1]);
  assert.equal(moveOrbSelection(GRAPH, "gone", 1), order[0]);
  assert.equal(moveOrbSelection(GRAPH, "gone", -1), order[order.length - 1]);
  assert.equal(moveOrbSelection(GRAPH, "file:photo.png", 1, { kinds: ["folder"] }), "obelisk"); // first visible row
  assert.equal(moveOrbSelection(GRAPH, "obelisk", 1, { kinds: ["folder"] }), "folder:docs");
});

test("a view built from admitted results contains no denied or ask entries anywhere", () => {
  const graph = orbGraphFromResults([
    { path: "docs", kind: "folder", decision: "allow" },
    { path: "docs/notes.md", kind: "file", decision: "allow" },
    { path: "docs/secrets", kind: "folder", decision: "deny" },
    { path: "docs/secrets/key.txt", kind: "file", decision: "allow" },
    { path: "draft.txt", kind: "file", decision: "ask" },
  ], []);
  const view = buildOrbView(graph, { selectedId: "folder:docs", width: 800, height: 600 });
  const rendered = JSON.stringify(view);
  assert.equal(rendered.includes("secrets"), false);
  assert.equal(rendered.includes("key.txt"), false);
  assert.equal(rendered.includes("draft"), false);
  assert.deepEqual(view.inspector.children.map(c => c.id), ["file:docs/notes.md"]);
});

test("map links carry endpoints that match the node positions exactly", () => {
  const view = buildOrbView(GRAPH, { width: 800, height: 600 });
  const byId = new Map(view.mapNodes.map(n => [n.id, n]));
  for (const link of view.mapLinks) {
    assert.equal(link.x1, byId.get(link.from).x);
    assert.equal(link.y1, byId.get(link.from).y);
    assert.equal(link.x2, byId.get(link.to).x);
    assert.equal(link.y2, byId.get(link.to).y);
  }
});
