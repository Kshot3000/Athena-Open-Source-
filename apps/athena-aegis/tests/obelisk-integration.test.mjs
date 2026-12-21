import assert from "node:assert/strict";
import test from "node:test";
import { buildOrbGraph } from "../ui/orb-graph.mjs";
import { createOrbSession } from "../ui/orb-session.mjs";
import { orbHitTargets, orbHitTest } from "../ui/orb-hit.mjs";
import { admittedPickedFiles } from "../ui/obelisk-scope.mjs";
import { obeliskLayout, projectObeliskNodes } from "../ui/obelisk-layout.mjs";
import { obeliskGoddessStage, obeliskPullPlan, obeliskReturningId, obeliskRingSeats } from "../ui/obelisk-map.mjs";
import { goddessOrbPullPlan } from "../ui/goddess-orbs.mjs";

const file = webkitRelativePath => ({
  name: webkitRelativePath.split("/").at(-1), webkitRelativePath,
});

test("picker projection exposes only admitted files and the folders that contain them", () => {
  const picked = [
    file("Studio/.env"), file("Studio/Atlas/tides.txt"), file("Studio/secrets/map.txt"),
    file("Studio/../discard.txt"), file("Studio/Atlas/tides.txt"),
  ];
  const result = admittedPickedFiles(picked, {});
  assert.deepEqual(result.items.map(item => item.name), ["Studio", "Atlas", "tides.txt"]);
  assert.deepEqual([...result.files.keys()], ["file:Studio/Atlas/tides.txt"]);
  assert.equal(admittedPickedFiles(picked, { "file-read": "deny" }).items.length, 0);
});

test("collapsed graph uses one projection for list, orbit, and admitted hit identities", () => {
  const picked = Array.from({ length: 20 }, (_, i) => file(`Studio/Atlas/Tide ${i}.txt`));
  const graph = buildOrbGraph(admittedPickedFiles(picked, {}).items);
  const view = obeliskLayout(graph, createOrbSession(), { width: 412, height: 620, compact: true });
  const group = view.nodes.find(node => node.kind === "cluster");
  assert.equal(group.count, 20);
  assert.deepEqual(view.nodes.map(node => node.id), view.rows.map(row => row.id));
  assert.equal(view.strands.some(strand => strand.to === group.id), true);
  const projected = projectObeliskNodes(view.nodes, view.centre, { tx: 12, ty: -15 }, 0.72);
  const target = projected.find(node => node.id === group.id);
  assert.equal(orbHitTest(orbHitTargets({ mapNodes: projected }), target.x, target.y), group.id);
  const expanded = obeliskLayout(graph, createOrbSession({ expandedIds: [group.id] }),
    { width: 412, height: 620, compact: true });
  assert.equal(expanded.overBudget, true);
  assert.equal(expanded.rows.filter(row => row.kind === "file").length, 20);
});

test("ring seats: layout orbs are seated on goddess rings, the obelisk core is not", () => {
  const picked = Array.from({ length: 6 }, (_, i) => file(`Studio/Atlas/Tide ${i}.txt`));
  const graph = buildOrbGraph(admittedPickedFiles(picked, {}).items);
  const view = obeliskLayout(graph, createOrbSession(), { width: 412, height: 620, compact: true });
  const seats = obeliskRingSeats(view.nodes);
  const working = view.nodes.filter(node => node.kind !== "obelisk");
  assert.equal(seats.size, working.length);
  assert.equal(seats.has("obelisk"), false);
  for (const node of working) {
    const seat = seats.get(node.id);
    assert.ok(seat, `seat for ${node.id}`);
    assert.equal(seat.placement, "ring");
    assert.ok([0, 1, 2].includes(seat.ring));
  }
  // Deterministic: same layout, same seats.
  assert.deepEqual([...obeliskRingSeats(view.nodes).values()], [...seats.values()]);
});

test("ring seats: the selected orb docks, the rest stay seated", () => {
  const nodes = [
    { id: "obelisk", kind: "obelisk", selected: false },
    { id: "a", kind: "file", selected: false },
    { id: "b", kind: "note", selected: true },
    { id: "c", kind: "tool", selected: false },
  ];
  const seats = obeliskRingSeats(nodes);
  assert.equal(seats.get("b").placement, "dock");
  assert.equal(seats.get("a").placement, "ring");
  assert.equal(seats.get("c").placement, "ring");
  // The docked orb keeps its ring + seat so cancel returns it exactly.
  assert.equal(seats.get("b").ring, 1);
  assert.throws(() => obeliskRingSeats("nope"), TypeError);
});

test("pull plan: the selected layout orb pulls to the dock, none selected is none", () => {
  const nodes = [
    { id: "obelisk", kind: "obelisk", selected: false },
    { id: "a", kind: "file", selected: false },
    { id: "b", kind: "note", selected: true },
  ];
  const plan = obeliskPullPlan(nodes);
  assert.equal(plan.action, "pull");
  assert.equal(plan.selectedId, "b");
  assert.equal(plan.seat.id, "b");
  assert.equal(obeliskPullPlan(nodes.map(n => ({ ...n, selected: false }))).action, "none");
  assert.throws(() => obeliskPullPlan("nope"), TypeError);
});

test("layout carries the scene goddess stage when a pull plan is supplied, null by default (APP-FACE-6 slice 3)", () => {
  const picked = Array.from({ length: 6 }, (_, i) => file(`Studio/Atlas/Tide ${i}.txt`));
  const graph = buildOrbGraph(admittedPickedFiles(picked, {}).items);
  const plain = obeliskLayout(graph, createOrbSession(), { width: 412, height: 620, compact: true });
  assert.equal(plain.goddess, null);
  assert.equal(obeliskGoddessStage(plain), null);
  const target = plain.nodes.find(node => node.kind === "file");
  const pull = goddessOrbPullPlan({
    orb: { id: target.id, kind: "file", label: target.name, ring: 1, seat: 0, admitted: true },
  });
  const staged = obeliskLayout(graph, createOrbSession(), {
    width: 412, height: 620, compact: true, goddessPull: { ...pull, state: "docked" },
  });
  assert.equal(staged.goddess.orbId, target.id);
  assert.equal(staged.goddess.state, "docked");
  const stamp = obeliskGoddessStage(staged);
  assert.deepEqual(
    [stamp.orbId, stamp.state, stamp.presence, stamp.docked, stamp.label],
    [target.id, "docked", "idle", true, target.name],
  );
});

test("goddess stage stamps: a blocked stage is kind-only even with a smuggled label (APP-FACE-6 slice 3)", () => {
  const stamp = obeliskGoddessStage({
    goddess: {
      orbId: "a", state: "blocked", presence: "blocked",
      kind: "file", label: "secret-name.txt", dock: "below-hand",
    },
  });
  assert.deepEqual(
    [stamp.state, stamp.kind, stamp.label, stamp.dock, stamp.docked],
    ["blocked", "file", null, null, false],
  );
  assert.ok(!JSON.stringify(stamp).includes("secret-name"));
});

test("goddess stage stamps: malformed stages throw instead of guessing (APP-FACE-6 slice 3)", () => {
  assert.throws(() => obeliskGoddessStage(null), TypeError);
  assert.throws(() => obeliskGoddessStage("nope"), TypeError);
  assert.throws(() => obeliskGoddessStage({ goddess: { orbId: "a", state: "floating", presence: "idle" } }), TypeError);
  assert.throws(() => obeliskGoddessStage({ goddess: { orbId: "", state: "docked", presence: "idle" } }), TypeError);
  assert.throws(() => obeliskGoddessStage({ goddess: { orbId: "a", state: "docked" } }), TypeError);
});

test("return settle: only the just-undocked, still-present orb returns", () => {
  const nodes = [
    { id: "obelisk", kind: "obelisk", selected: false },
    { id: "a", kind: "file", selected: false },
    { id: "b", kind: "note", selected: false },
  ];
  // Deselected: b was docked, now nothing is selected -> b returns.
  assert.equal(obeliskReturningId(nodes, "b", null), "b");
  // Retargeted: b was docked, a is now selected -> b returns.
  assert.equal(obeliskReturningId(nodes, "b", "a"), "b");
  // Still docked, or never docked: no return.
  assert.equal(obeliskReturningId(nodes, "b", "b"), null);
  assert.equal(obeliskReturningId(nodes, null, null), null);
  // Vanished while docked: cleared, never a ghost return.
  assert.equal(obeliskReturningId(nodes, "gone", null), null);
  assert.throws(() => obeliskReturningId("nope", "b", null), TypeError);
});
