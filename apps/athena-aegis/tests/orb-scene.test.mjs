import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildOrbGraph, listOrbRows, OBELISK_ID } from "../ui/orb-graph.mjs";
import { buildOrbView } from "../ui/orb-view.mjs";
import { orbStageState } from "../ui/orb-stage.mjs";
import { ORB_ROTATION_PERIOD_MS } from "../ui/orb-rotate.mjs";
import { buildOrbScene } from "../ui/orb-scene.mjs";
import { orbStrandStyle, orbStrandStyles } from "../ui/orb-strand-style.mjs";
import { orbFilterChips } from "../ui/orb-filter.mjs";
import { ORRERY_PEDESTAL, ORRERY_RINGS, orbOrreryState } from "../ui/orb-orrery.mjs";
import { orbSurfaceItems } from "../ui/orb-instances.mjs";
import { goddessOrbPullPlan } from "../ui/goddess-orbs.mjs";
import { BUILTIN_SKILLS } from "../ui/skill-library.mjs";
import { TOOLS } from "../ui/tool-layer.mjs";

const registry = JSON.parse(readFileSync(new URL("../ui/model-registry.json", import.meta.url), "utf8"));

const graph = buildOrbGraph([
  { id: "docs", kind: "folder", name: "Docs" },
  { id: "a", kind: "file", name: "a.txt", parentId: "docs" },
  { id: "b", kind: "file", name: "b.txt", parentId: "docs" },
  { id: "skill:research", kind: "skill", name: "Research" },
  { id: "sys", kind: "system", name: "Index", status: "ok" },
]);

test("a held scene (no stage) reproduces the view plan's positions exactly", () => {
  const view = buildOrbView(graph, { width: 800, height: 600 });
  const scene = buildOrbScene(graph, { width: 800, height: 600 });
  assert.equal(scene.angle, 0);
  assert.deepEqual(scene.nodes.map(n => [n.id, n.x, n.y]), view.mapNodes.map(n => [n.id, n.x, n.y]));
  assert.deepEqual(scene.listRows, view.listRows);
  assert.equal(scene.inspector, null);
});

test("strands carry the rotated endpoint coordinates of their nodes", () => {
  const scene = buildOrbScene(graph, { width: 800, height: 600 });
  const byId = new Map(scene.nodes.map(n => [n.id, n]));
  assert.ok(scene.strands.length > 0);
  for (const strand of scene.strands) {
    assert.equal(strand.x1, byId.get(strand.from).x);
    assert.equal(strand.y1, byId.get(strand.from).y);
    assert.equal(strand.x2, byId.get(strand.to).x);
    assert.equal(strand.y2, byId.get(strand.to).y);
  }
});

test("paint covers every strand and orb exactly once, labels above orbs", () => {
  const scene = buildOrbScene(graph, { width: 800, height: 600, selectedId: "a" });
  const strands = scene.paint.filter(p => p.type === "strand");
  const orbs = scene.paint.filter(p => p.type === "orb");
  assert.equal(strands.length, scene.strands.length);
  assert.equal(orbs.length, scene.nodes.length);
  assert.deepEqual(new Set(orbs.map(p => p.id)), new Set(scene.nodes.map(n => n.id)));
  const lastOrb = Math.max(...scene.paint.map((p, i) => (p.type === "orb" ? i : -1)));
  const firstLabel = Math.min(...scene.paint.map((p, i) => (p.type === "label" ? i : Infinity)));
  assert.ok(firstLabel > lastOrb);
  const top = scene.paint[scene.paint.length - 1];
  assert.deepEqual([top.type, top.id, top.mode], ["label", "a", "anchored"]);
});

test("hit targets sit on the rotated positions, one per node", () => {
  const scene = buildOrbScene(graph, { width: 800, height: 600 });
  assert.equal(scene.hitTargets.length, scene.nodes.length);
  for (const node of scene.nodes) {
    const target = scene.hitTargets.find(t => t.id === node.id);
    assert.equal(target.cx, node.x);
    assert.equal(target.cy, node.y);
  }
});

test("an animated stage advances the angle; the obelisk never moves", () => {
  const stage = orbStageState({});
  const still = buildOrbScene(graph, { width: 800, height: 600 });
  const turned = buildOrbScene(graph, {
    width: 800, height: 600, stage, elapsedMs: ORB_ROTATION_PERIOD_MS / 4,
  });
  assert.ok(Math.abs(turned.angle - Math.PI / 2) < 1e-9);
  const anchorStill = still.nodes.find(n => n.id === OBELISK_ID);
  const anchorTurned = turned.nodes.find(n => n.id === OBELISK_ID);
  assert.deepEqual([anchorTurned.x, anchorTurned.y], [anchorStill.x, anchorStill.y]);
  const moved = turned.nodes.find(n => n.id === "a");
  const before = still.nodes.find(n => n.id === "a");
  assert.notDeepEqual([moved.x, moved.y], [before.x, before.y]);
  // List parity: rotation never touches the List.
  assert.deepEqual(turned.listRows, still.listRows);
});

test("reduced motion pins the scene to the unrotated layout", () => {
  const stage = orbStageState({ reducedMotion: true });
  const scene = buildOrbScene(graph, { width: 800, height: 600, stage, angle: 1.2, elapsedMs: 5000 });
  assert.equal(scene.angle, 0);
  const view = buildOrbView(graph, { width: 800, height: 600 });
  assert.deepEqual(scene.nodes.map(n => [n.id, n.x, n.y]), view.mapNodes.map(n => [n.id, n.x, n.y]));
});

test("a held stage (inspector focus) keeps the caller's angle without advancing", () => {
  const stage = orbStageState({ focusSurface: "inspector" });
  const scene = buildOrbScene(graph, { width: 800, height: 600, stage, angle: 0.5, elapsedMs: 60_000 });
  assert.equal(scene.angle, 0.5);
});

test("selection lights only its own strands and anchors its label", () => {
  const scene = buildOrbScene(graph, { width: 800, height: 600, selectedId: "a" });
  const lit = scene.strands.filter(s => s.mode === "lit");
  assert.ok(lit.length > 0);
  assert.ok(lit.every(s => s.from === "a" || s.to === "a"));
  assert.equal(scene.labels.find(l => l.id === "a").mode, "anchored");
  assert.equal(scene.inspector.id, "a");
});

test("an invisible selection lights nothing and is not an error", () => {
  const scene = buildOrbScene(graph, {
    width: 800, height: 600, selectedId: "a", focusedId: "a", filter: { kinds: ["skill"] },
  });
  assert.equal(scene.strands.filter(s => s.mode === "lit").length, 0);
  assert.equal(scene.inspector, null);
  assert.ok(scene.nodes.every(n => !n.selected && !n.focused));
});

test("search matches get chip labels by the same name rule the view searches", () => {
  const scene = buildOrbScene(graph, { width: 800, height: 600, filter: { query: "a.txt" } });
  assert.equal(scene.labels.find(l => l.id === "a").mode, "chip");
  assert.equal(scene.labels.find(l => l.id === "b"), undefined);
});

test("the scene is frozen and the graph is never mutated", () => {
  const before = JSON.stringify(graph);
  const scene = buildOrbScene(graph, { width: 800, height: 600, selectedId: "docs" });
  assert.ok(Object.isFrozen(scene) && Object.isFrozen(scene.nodes) && Object.isFrozen(scene.strands));
  assert.equal(JSON.stringify(graph), before);
});

test("malformed scene inputs throw instead of mis-stating the map", () => {
  assert.throws(() => buildOrbScene(graph, { focusedId: 42 }), TypeError);
  assert.throws(() => buildOrbScene(null), TypeError);
  assert.throws(() => buildOrbScene(graph, { stage: { mapAnimated: "yes" } }), TypeError);
});

test("scene strands carry their mode's stroke from orb-strand-style", () => {
  const scene = buildOrbScene(graph, { width: 800, height: 600, selectedId: "a" });
  assert.ok(scene.strands.length > 0);
  for (const strand of scene.strands) {
    const style = orbStrandStyle(strand.mode);
    assert.equal(strand.opacity, style.opacity);
    assert.equal(strand.width, style.width);
  }
  // The styled scene strands are exactly orbStrandStyles over the
  // scene's own geometry: styling is folded in, not re-decided.
  const plain = scene.strands.map(({ opacity, width, ...rest }) => rest);
  assert.deepEqual(scene.strands, [...orbStrandStyles(plain)]);
  const lit = scene.strands.filter(s => s.mode === "lit");
  assert.ok(lit.length > 0 && lit.every(s => s.opacity === 1));
  assert.ok(scene.strands.filter(s => s.mode !== "lit").every(s => s.opacity < 1));
});

test("scene chips are orbFilterChips over the full graph, never the visible set", () => {
  const scene = buildOrbScene(graph, { width: 800, height: 600 });
  // Exact parity: the scene's filter list is orb-filter's decision
  // folded in, not a renderer's re-count.
  assert.deepEqual(scene.chips, orbFilterChips(graph.nodes));
  // The obelisk is the anchor, not a category: it never gets a chip.
  assert.ok(scene.chips.every(chip => chip.kind !== "obelisk"));
  // Counts describe the whole graph even while a query hides nodes:
  // the filtered scene shows fewer orbs, the chips do not shrink.
  const filtered = buildOrbScene(graph, { width: 800, height: 600, filter: { query: "a.txt" } });
  assert.ok(filtered.nodes.length < scene.nodes.length);
  assert.deepEqual(filtered.chips, scene.chips);
  assert.equal(scene.chips.find(chip => chip.kind === "file").count, 2);
});

test("scene orrery is orbOrreryState over the visible nodes on the scene's own angle", () => {
  const scene = buildOrbScene(graph, { width: 800, height: 600 });
  const anchor = scene.nodes.find(n => n.id === OBELISK_ID);
  // Exact parity: the scene's presence plan is orb-orrery's decision
  // folded in over the visible nodes at the anchor, not re-decided.
  const expected = orbOrreryState({
    nodes: scene.nodes, stage: { mapAnimated: false, staticLayout: false },
    angle: scene.angle, elapsedMs: 0, centre: { x: anchor.x, y: anchor.y },
  });
  assert.deepEqual(scene.orrery, expected);
  assert.equal(scene.orrery.angle, scene.angle);
  assert.equal(scene.orrery.rotating, false);
  assert.deepEqual(scene.orrery.rings, ORRERY_RINGS);
  assert.deepEqual(scene.orrery.pedestal, ORRERY_PEDESTAL);
  // The core is the obelisk itself, sitting exactly on the anchor.
  assert.equal(scene.orrery.core.id, OBELISK_ID);
  assert.deepEqual([scene.orrery.core.x, scene.orrery.core.y], [anchor.x, anchor.y]);
  // Every other visible node orbits, in scene order, palette-styled.
  assert.deepEqual(scene.orrery.orbs.map(o => o.id), scene.nodes.filter(n => n.id !== OBELISK_ID).map(n => n.id));
  assert.ok(scene.orrery.orbs.every(o => o.hex !== "#C0392B" && o.ringId !== "core"));
});

test("scene orrery travels with the animated scene and never double-advances", () => {
  const stage = orbStageState({});
  const turned = buildOrbScene(graph, {
    width: 800, height: 600, stage, elapsedMs: ORB_ROTATION_PERIOD_MS / 4,
  });
  // One advance, shared: the orrery's angle IS the scene's angle.
  assert.ok(Math.abs(turned.angle - Math.PI / 2) < 1e-9);
  assert.equal(turned.orrery.angle, turned.angle);
  assert.equal(turned.orrery.rotating, true);
  const held = buildOrbScene(graph, { width: 800, height: 600 });
  const moved = turned.orrery.orbs.find(o => o.id === "a");
  const still = held.orrery.orbs.find(o => o.id === "a");
  assert.notDeepEqual([moved.x, moved.y], [still.x, still.y]);
});

test("a filtered-out node never orbits in the scene orrery", () => {
  const filtered = buildOrbScene(graph, { width: 800, height: 600, filter: { query: "a.txt" } });
  // The visible set is the match plus its ancestor chain (docs) and
  // the obelisk core; b, the skill and the system node never orbit.
  assert.deepEqual(filtered.orrery.orbs.map(o => o.id), ["docs", "a"]);
  assert.equal(filtered.orrery.core.id, OBELISK_ID);
});

test("real surfaces compose: instances -> graph -> scene with 18 anchor strands", () => {
  const items = orbSurfaceItems({ skills: BUILTIN_SKILLS, tools: TOOLS, models: registry.models });
  const scene = buildOrbScene(buildOrbGraph(items), { width: 1024, height: 768 });
  assert.equal(scene.nodes.length, 19);
  assert.equal(scene.strands.length, 18);
  assert.ok(scene.strands.every(s => s.mode === "anchor"));
  assert.deepEqual(scene.listRows.map(r => r.id), listOrbRows(buildOrbGraph(items)).map(r => r.id));
});

test("scene goddess stage: an owner pull docks the visible orb and stamps its node (APP-FACE-6 slice 2)", () => {
  const plan = goddessOrbPullPlan({
    orb: { id: "a", kind: "file", label: "a.txt", ring: 1, seat: 0, admitted: true },
  });
  const scene = buildOrbScene(graph, { width: 800, height: 600, goddessPull: { ...plan, state: "docked" } });
  assert.deepEqual(
    [scene.goddess.orbId, scene.goddess.state, scene.goddess.dock, scene.goddess.presence],
    ["a", "docked", "below-hand", "idle"],
  );
  const node = scene.nodes.find(n => n.id === "a");
  assert.equal(node.goddessState, "docked");
  assert.equal(node.docked, true);
  for (const other of scene.nodes.filter(n => n.id !== "a")) {
    assert.equal(other.goddessState, null);
    assert.equal(other.docked, false);
  }
});

test("scene goddess stage: a denied pull is blocked, kind only, never a label", () => {
  const plan = goddessOrbPullPlan({
    orb: { id: "a", kind: "file", label: "secret-name.txt", ring: 1, seat: 0, admitted: false },
  });
  const scene = buildOrbScene(graph, { width: 800, height: 600, goddessPull: plan });
  assert.equal(scene.goddess.state, "blocked");
  assert.equal(scene.goddess.kind, "file");
  assert.equal(scene.goddess.label, null);
  assert.equal(scene.goddess.presence, "blocked");
  assert.ok(!JSON.stringify(scene.goddess).includes("secret-name"));
});

test("scene goddess stage: invisible targets and non-moving refusals resolve to no stage; malformed plans throw", () => {
  const ghost = goddessOrbPullPlan({
    orb: { id: "not-in-graph", kind: "file", label: "ghost.txt", ring: 0, seat: 0, admitted: true },
  });
  const ghostScene = buildOrbScene(graph, { width: 800, height: 600, goddessPull: ghost });
  assert.equal(ghostScene.goddess, null);
  assert.ok(!JSON.stringify(ghostScene).includes("ghost"));
  const decoration = goddessOrbPullPlan({
    orb: { id: "a", kind: "file", label: "a.txt", ring: 1, seat: 0, admitted: true },
    origin: "goddess", underDiscussion: false,
  });
  assert.equal(buildOrbScene(graph, { width: 800, height: 600, goddessPull: decoration }).goddess, null);
  assert.equal(buildOrbScene(graph, { width: 800, height: 600 }).goddess, null);
  assert.throws(
    () => buildOrbScene(graph, { width: 800, height: 600, goddessPull: { pull: "yes" } }),
    TypeError,
  );
});
