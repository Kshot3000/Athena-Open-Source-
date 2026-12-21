import assert from "node:assert/strict";
import test from "node:test";
import { buildOrbGraph } from "../ui/orb-graph.mjs";
import { buildOrbView } from "../ui/orb-view.mjs";
import { MIN_HIT_DP, orbHitTargets, orbHitTest, orbOrreryHitTargets } from "../ui/orb-hit.mjs";
import { orbOrreryState } from "../ui/orb-orrery.mjs";
import { orbStageState } from "../ui/orb-stage.mjs";

const GRAPH = buildOrbGraph([
  { id: "folder:docs", kind: "folder", name: "docs" },
  { id: "file:docs/notes.md", kind: "file", name: "notes.md", parentId: "folder:docs" },
  { id: "file:photo.png", kind: "file", name: "photo.png" },
]);

const plan = (nodes, opts) => orbHitTargets({ mapNodes: nodes }, opts);

test("every visible orb gets a 48 dp square centred on its position", () => {
  assert.equal(MIN_HIT_DP, 48);
  const targets = plan([{ id: "a", x: 100, y: 50 }]);
  assert.deepEqual(targets, [{ id: "a", cx: 100, cy: 50, size: 48, x: 76, y: 26, crowded: false }]);
});

test("targets come from the view plan — visible orbs only, obelisk included", () => {
  const view = buildOrbView(GRAPH, { width: 800, height: 600 });
  const targets = orbHitTargets(view);
  assert.deepEqual(targets.map(t => t.id), view.mapNodes.map(n => n.id));
  assert.ok(targets.some(t => t.id === "obelisk"));
  const filtered = orbHitTargets(buildOrbView(GRAPH, { filter: { kinds: ["folder"] }, width: 800, height: 600 }));
  assert.ok(filtered.every(t => !t.id.startsWith("file:")));
});

test("a tap at the centre or inside the square hits; outside misses", () => {
  const targets = plan([{ id: "a", x: 100, y: 100 }]);
  assert.equal(orbHitTest(targets, 100, 100), "a");
  assert.equal(orbHitTest(targets, 124, 76), "a");
  assert.equal(orbHitTest(targets, 125, 100), null);
  assert.equal(orbHitTest(targets, 0, 0), null);
  assert.equal(orbHitTest([], 100, 100), null);
});

test("overlapping targets are flagged crowded, and neither is removed", () => {
  const targets = plan([{ id: "a", x: 0, y: 0 }, { id: "b", x: 30, y: 0 }, { id: "c", x: 300, y: 0 }]);
  assert.deepEqual(targets.map(t => [t.id, t.crowded]), [["a", true], ["b", true], ["c", false]]);
});

test("squares exactly one target apart do not count as crowded", () => {
  const targets = plan([{ id: "a", x: 0, y: 0 }, { id: "b", x: 48, y: 0 }]);
  assert.deepEqual(targets.map(t => t.crowded), [false, false]);
});

test("in an overlap the nearest centre wins; an exact tie breaks by lowest id", () => {
  const targets = plan([{ id: "b", x: 30, y: 0 }, { id: "a", x: 0, y: 0 }]);
  assert.equal(orbHitTest(targets, 20, 0), "b");
  assert.equal(orbHitTest(targets, 15, 0), "a");
});

test("zooming out never shrinks a target below the floor", () => {
  const view = buildOrbView(GRAPH, { width: 200, height: 200 });
  for (const t of orbHitTargets(view)) assert.ok(t.size >= MIN_HIT_DP);
});

test("a larger minSize is honoured", () => {
  const targets = plan([{ id: "a", x: 0, y: 0 }], { minSize: 56 });
  assert.equal(targets[0].size, 56);
  assert.equal(orbHitTest(targets, 27, 0), "a");
});

test("malformed nodes, sizes, and points throw", () => {
  assert.throws(() => plan([{ id: "", x: 0, y: 0 }]), TypeError);
  assert.throws(() => plan([{ id: "a", x: Number.NaN, y: 0 }]), TypeError);
  assert.throws(() => plan([{ id: "a", x: 0 }]), TypeError);
  assert.throws(() => orbHitTargets({}), TypeError);
  assert.throws(() => plan([{ id: "a", x: 0, y: 0 }], { minSize: 0 }), TypeError);
  assert.throws(() => orbHitTest(plan([{ id: "a", x: 0, y: 0 }]), Number.NaN, 0), TypeError);
});

const ORRERY_NODES = [
  { id: "obelisk", kind: "obelisk", name: "Athena" },
  { id: "a.txt", kind: "file", name: "a.txt" },
  { id: "docs", kind: "folder", name: "Docs" },
  { id: "qwen", kind: "system", name: "Qwen" },
  { id: "notes", kind: "note", name: "Notes" },
];
const orreryPlan = (nodes = ORRERY_NODES) => orbOrreryState({ nodes, stage: orbStageState({}) });

test("orrery targets: the core first, then every orbiter, each a 48 dp square on its travelling position", () => {
  const orrery = orreryPlan();
  const targets = orbOrreryHitTargets(orrery);
  assert.deepEqual(targets.map(t => t.id), ["obelisk", ...orrery.orbs.map(o => o.id)]);
  for (const t of targets) {
    assert.equal(t.size, MIN_HIT_DP);
    const point = t.id === "obelisk" ? orrery.core : orrery.orbs.find(o => o.id === t.id);
    assert.deepEqual([t.cx, t.cy, t.x, t.y], [point.x, point.y, point.x - 24, point.y - 24]);
  }
  assert.ok(Object.isFrozen(targets) && targets.every(t => Object.isFrozen(t)));
});

test("orrery targets resolve through orbHitTest: core, orbiters, and empty space", () => {
  const orrery = orreryPlan();
  const targets = orbOrreryHitTargets(orrery);
  assert.equal(orbHitTest(targets, orrery.core.x, orrery.core.y), "obelisk");
  for (const orb of orrery.orbs) assert.equal(orbHitTest(targets, orb.x, orb.y), orb.id);
  assert.equal(orbHitTest(targets, 1000, 1000), null);
});

test("a coreless orrery yields orbiter targets only; an empty orrery yields none", () => {
  const coreless = orreryPlan(ORRERY_NODES.slice(1));
  assert.equal(coreless.core, null);
  assert.deepEqual(orbOrreryHitTargets(coreless).map(t => t.id), coreless.orbs.map(o => o.id));
  assert.deepEqual(orbOrreryHitTargets(orreryPlan([])), []);
});

test("orrery orbiters travelling within one target of each other are flagged crowded", () => {
  // Four orbiters on the squashed inner ring pass within 48 dp of
  // each other near the ellipse's ends; none is ever removed.
  const targets = orbOrreryHitTargets(orreryPlan());
  assert.ok(targets.some(t => t.crowded));
  assert.equal(targets.length, 5);
});

test("malformed orrery plans throw instead of yielding ambiguous targets", () => {
  assert.throws(() => orbOrreryHitTargets(null), TypeError);
  assert.throws(() => orbOrreryHitTargets({ core: null }), TypeError);
  assert.throws(() => orbOrreryHitTargets({ core: 7, orbs: [] }), TypeError);
  assert.throws(() => orbOrreryHitTargets({ core: null, orbs: [{ id: "a", x: Number.NaN, y: 0 }] }), TypeError);
  assert.throws(() => orbOrreryHitTargets({
    core: { id: "a", x: 0, y: 0 }, orbs: [{ id: "a", x: 90, y: 0 }],
  }), TypeError);
  assert.throws(() => orbOrreryHitTargets(orreryPlan(), { minSize: 0 }), TypeError);
});

test("hit targets integrate with a real crowded layout", () => {
  const items = Array.from({ length: 9 }, (_, i) => ({ id: `file:f${i}`, kind: "file", name: `f${i}.txt` }));
  const view = buildOrbView(buildOrbGraph(items), { width: 240, height: 240 });
  const targets = orbHitTargets(view);
  assert.equal(targets.length, view.mapNodes.length);
  for (const n of view.mapNodes) assert.equal(orbHitTest(targets, n.x, n.y), n.id);
});
