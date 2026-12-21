import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildOrbGraph, listOrbRows } from "../ui/orb-graph.mjs";
import { orbInstanceCounts, orbSurfaceItems } from "../ui/orb-instances.mjs";
import { BUILTIN_SKILLS } from "../ui/skill-library.mjs";
import { TOOLS, TOOL_IDS } from "../ui/tool-layer.mjs";

const registry = JSON.parse(readFileSync(new URL("../ui/model-registry.json", import.meta.url), "utf8"));

test("real surfaces enumerate to the shipped counts: 8 skills, 5 tools, 5 models", () => {
  const items = orbSurfaceItems({ skills: BUILTIN_SKILLS, tools: TOOLS, models: registry.models });
  assert.deepEqual(orbInstanceCounts(items), [
    { kind: "skill", count: 8 },
    { kind: "tool", count: 5 },
    { kind: "model", count: 5 },
  ]);
  assert.equal(items.length, 18);
});

test("ids are kind-namespaced, items are leaves, names come from the surfaces themselves", () => {
  const items = orbSurfaceItems({ skills: BUILTIN_SKILLS, tools: TOOLS, models: registry.models });
  for (const item of items) {
    assert.equal(item.parentId, null);
    assert.ok(item.id.startsWith(`${item.kind}:`), item.id);
  }
  const tool = items.find(item => item.id === "tool:file-read");
  assert.equal(tool.name, TOOLS["file-read"].label);
  const model = items.find(item => item.id === "model:qwen3.5-4b");
  assert.equal(model.name, "Qwen 3.5 4B (Q4_K_M)");
  assert.equal(model.status, "bundled");
});

test("the TOOLS map and TOOL_IDS array shapes agree on ids (labels only from the map)", () => {
  const fromMap = orbSurfaceItems({ tools: TOOLS });
  const fromIds = orbSurfaceItems({ tools: TOOL_IDS });
  assert.deepEqual(new Set(fromIds.map(i => i.id)), new Set(fromMap.map(i => i.id)));
  for (const item of fromIds) assert.equal(item.name, item.id.slice("tool:".length));
});

test("output order is canonical kind order then (name, id), independent of input order", () => {
  const forward = orbSurfaceItems({ skills: BUILTIN_SKILLS, tools: TOOLS, models: registry.models });
  const reversed = orbSurfaceItems({
    models: [...registry.models].reverse(),
    tools: Object.fromEntries(Object.entries(TOOLS).reverse()),
    skills: [...BUILTIN_SKILLS].reverse(),
  });
  assert.deepEqual(reversed, forward);
  const kinds = forward.map(item => item.kind);
  assert.deepEqual(kinds, [...kinds].sort((a, b) => ["skill", "tool", "model"].indexOf(a) - ["skill", "tool", "model"].indexOf(b) || 0));
});

test("absent surfaces yield nothing — no fabricated memories or worlds", () => {
  assert.deepEqual(orbSurfaceItems(), []);
  assert.deepEqual(orbSurfaceItems({}), []);
  assert.deepEqual(orbSurfaceItems({ memories: undefined, worlds: null }), []);
  const items = orbSurfaceItems({ memories: [{ id: "m1", name: "Lesson one" }], worlds: [{ id: "w1", name: "Athena" }] });
  assert.deepEqual(items.map(item => [item.id, item.kind]), [["memory:m1", "memory"], ["world:w1", "world"]]);
});

test("a skill and a tool sharing a surface id do not collide; a duplicate within one surface throws", () => {
  const items = orbSurfaceItems({ skills: [{ id: "x", name: "Skill X" }], tools: [{ id: "x", name: "Tool X" }] });
  assert.deepEqual(items.map(item => item.id), ["skill:x", "tool:x"]);
  assert.throws(() => orbSurfaceItems({ skills: [{ id: "x", name: "A" }, { id: "x", name: "B" }] }), /duplicate id skill:x/);
});

test("malformed entries and unknown surfaces throw, naming the surface", () => {
  assert.throws(() => orbSurfaceItems({ skills: [{ name: "No id" }] }), /skills\[0\] has no usable id/);
  assert.throws(() => orbSurfaceItems({ models: [{ id: "m", name: 7 }] }), /models\[0\] .* no usable name/);
  assert.throws(() => orbSurfaceItems({ skills: "nope" }), /skills must be an array/);
  assert.throws(() => orbSurfaceItems({ widgets: [] }), /unknown surface widgets/);
  assert.throws(() => orbSurfaceItems([]), TypeError);
});

test("enumerated items feed buildOrbGraph directly: every instance anchors to the obelisk and lists", () => {
  const items = orbSurfaceItems({ skills: BUILTIN_SKILLS, tools: TOOLS, models: registry.models });
  const graph = buildOrbGraph(items);
  assert.equal(graph.nodes.length, 19); // 18 instances + the obelisk
  assert.ok(graph.links.every(link => link.kind !== "anchor" || link.from === "obelisk"));
  assert.equal(graph.links.filter(link => link.kind === "anchor").length, 18);
  const rows = listOrbRows(graph);
  assert.equal(rows.length, 19);
  assert.deepEqual(new Set(rows.map(row => row.id)), new Set(graph.nodes.map(node => node.id)));
});

test("input surfaces are never mutated and the result is frozen", () => {
  const skills = [{ id: "s", name: "S" }];
  const items = orbSurfaceItems({ skills });
  assert.deepEqual(skills, [{ id: "s", name: "S" }]);
  assert.ok(Object.isFrozen(items) && Object.isFrozen(items[0]));
});
