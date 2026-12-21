import { test } from "node:test";
import assert from "node:assert/strict";
import { buildOrbGraph, listOrbRows } from "../ui/orb-graph.mjs";
import { CLUSTER_THRESHOLD, clusterOrbRows, orbClusterId, toggleOrbCluster } from "../ui/orb-cluster.mjs";

const files = (parentId, count, prefix) =>
  Array.from({ length: count }, (_, i) => ({
    id: `${prefix}${i + 1}`, kind: "file", name: `${prefix} ${i + 1}.txt`, parentId,
  }));

// docs/: 10 files (crowded) + sub/ with 3 files; root also has one
// loose file and the docs folder itself.
const graph = buildOrbGraph([
  { id: "docs", kind: "folder", name: "Docs", parentId: null },
  ...files("docs", 10, "doc"),
  { id: "sub", kind: "folder", name: "Sub", parentId: "docs" },
  ...files("sub", 3, "subfile"),
  { id: "loose", kind: "file", name: "loose.txt", parentId: null },
]);

const ids = rows => rows.map(row => row.id);

test("at or under the threshold the rows pass through untouched", () => {
  const small = buildOrbGraph([
    { id: "f", kind: "folder", name: "F", parentId: null },
    ...files("f", CLUSTER_THRESHOLD, "a"),
  ]);
  const plan = clusterOrbRows(small);
  assert.deepEqual(ids(plan.rows), ids(listOrbRows(small)));
  assert.deepEqual(plan.clusters, []);
});

test("a crowded folder collapses into one labeled cluster row in walk position", () => {
  const plan = clusterOrbRows(graph);
  assert.equal(plan.clusters.length, 1);
  const cluster = plan.clusters[0];
  assert.equal(cluster.id, orbClusterId("docs"));
  assert.equal(cluster.parentId, "docs");
  assert.equal(cluster.name, "Docs");
  assert.equal(cluster.count, 11); // 10 files + the sub folder
  assert.equal(cluster.expanded, false);
  // Cluster row sits where the first member stood, at member depth;
  // the folder itself and the loose top-level file stay as rows.
  assert.deepEqual(ids(plan.rows), ["obelisk", "docs", orbClusterId("docs"), "loose"]);
  const row = plan.rows[2];
  assert.equal(row.kind, "cluster");
  assert.equal(row.depth, 2);
  assert.equal(row.count, 11);
  assert.deepEqual(row.memberIds, cluster.memberIds);
});

test("expanding a cluster restores exactly the shared row list", () => {
  const plan = clusterOrbRows(graph, { expandedIds: [orbClusterId("docs")] });
  assert.deepEqual(ids(plan.rows), ids(listOrbRows(graph)));
  assert.equal(plan.clusters[0].expanded, true);
});

test("toggle flips membership and returns a new frozen array", () => {
  const off = toggleOrbCluster([], orbClusterId("docs"));
  assert.deepEqual(off, [orbClusterId("docs")]);
  assert.deepEqual(toggleOrbCluster(off, orbClusterId("docs")), []);
  assert.ok(Object.isFrozen(off));
});

test("selection inside a collapsed group forces it open — the selection is never hidden", () => {
  const plan = clusterOrbRows(graph, { selectedId: "doc4" });
  assert.equal(plan.clusters[0].expanded, true);
  const selected = plan.rows.find(row => row.id === "doc4");
  assert.equal(selected.selected, true);
});

test("a selected descendant of a member also forces the group open", () => {
  const plan = clusterOrbRows(graph, { selectedId: "subfile2" });
  assert.equal(plan.clusters[0].expanded, true);
  assert.ok(ids(plan.rows).includes("subfile2"));
});

test("selecting the cluster row itself keeps it collapsed and selected", () => {
  const plan = clusterOrbRows(graph, { selectedId: orbClusterId("docs") });
  assert.equal(plan.clusters[0].expanded, false);
  const row = plan.rows.find(r => r.id === orbClusterId("docs"));
  assert.equal(row.selected, true);
});

test("crowding at the top level clusters under the obelisk", () => {
  const wide = buildOrbGraph(files(null, 12, "top"));
  const plan = clusterOrbRows(wide);
  assert.equal(plan.clusters.length, 1);
  assert.equal(plan.clusters[0].parentId, "obelisk");
  assert.equal(plan.clusters[0].name, "Obelisk");
  assert.deepEqual(ids(plan.rows), ["obelisk", orbClusterId("obelisk")]);
});

test("clustering is computed on the visible set: a search that narrows the group un-clusters it", () => {
  const plan = clusterOrbRows(graph, { filter: { query: "doc 3" } });
  assert.deepEqual(plan.clusters, []);
  assert.ok(ids(plan.rows).includes("doc3"));
});

test("a custom threshold is honoured and stale expansion ids are ignored", () => {
  const plan = clusterOrbRows(graph, { threshold: 3, expandedIds: ["cluster:gone"] });
  // docs group (11) and sub group (3 files is not > 3, stays open)
  assert.equal(plan.clusters.length, 1);
  assert.equal(plan.clusters[0].expanded, false);
});

test("deterministic: the same graph and options give byte-identical plans", () => {
  assert.deepEqual(clusterOrbRows(graph), clusterOrbRows(graph));
  assert.ok(Object.isFrozen(clusterOrbRows(graph).rows));
});

test("bad threshold or expansion input is a TypeError, never a silent default", () => {
  assert.throws(() => clusterOrbRows(graph, { threshold: 1 }), TypeError);
  assert.throws(() => clusterOrbRows(graph, { threshold: 2.5 }), TypeError);
  assert.throws(() => clusterOrbRows(graph, { expandedIds: "cluster:docs" }), TypeError);
  assert.throws(() => toggleOrbCluster([], ""), TypeError);
});

// --- orbOrreryClusters: the APP-ORB-4 fold -------------------------

import { orbOrreryState } from "../ui/orb-orrery.mjs";
import { orbStageState } from "../ui/orb-stage.mjs";
import { orbOrreryClusterId, orbOrreryClusters } from "../ui/orb-cluster.mjs";

const orreryNodes = (fileCount, folderCount = 0) => [
  { id: "obelisk", kind: "obelisk", name: "Athena" },
  ...Array.from({ length: fileCount }, (_, i) => ({ id: `f${i + 1}`, kind: "file", name: `f${i + 1}.txt` })),
  ...Array.from({ length: folderCount }, (_, i) => ({ id: `d${i + 1}`, kind: "folder", name: `D${i + 1}` })),
];
const orreryOf = nodes => orbOrreryState({ nodes, stage: orbStageState({}) });

test("orrery: at or under the threshold the orbiters pass through untouched", () => {
  const orrery = orreryOf(orreryNodes(CLUSTER_THRESHOLD, 2));
  const plan = orbOrreryClusters(orrery);
  assert.deepEqual(plan.clusters, []);
  assert.deepEqual(plan.orbs, orrery.orbs);
  assert.equal(plan.orbs[0], orrery.orbs[0]); // the plan's own objects
});

test("orrery: a crowded kind collapses to one cluster orbiter at its first member's position", () => {
  const orrery = orreryOf(orreryNodes(10, 2));
  const plan = orbOrreryClusters(orrery);
  assert.equal(plan.clusters.length, 1);
  const cluster = plan.clusters[0];
  assert.equal(cluster.id, orbOrreryClusterId("file"));
  assert.equal(cluster.kind, "file");
  assert.equal(cluster.count, 10);
  assert.equal(cluster.expanded, false);
  assert.deepEqual(cluster.memberIds, orrery.orbs.filter(o => o.kind === "file").map(o => o.id));
  // One cluster orbiter where the first file stood, then the folders.
  assert.deepEqual(plan.orbs.map(o => o.id), [cluster.id, "d1", "d2"]);
  const stand = plan.orbs[0];
  const first = orrery.orbs[0];
  assert.equal(stand.cluster, true);
  assert.equal(stand.x, first.x);
  assert.equal(stand.y, first.y);
  assert.equal(stand.ringId, first.ringId);
  assert.equal(stand.front, first.front);
  assert.equal(stand.hex, first.hex);
  assert.equal(stand.label, first.label);
  assert.equal(stand.count, 10);
  assert.equal(stand.selected, false);
});

test("orrery: expanding a kind group restores exactly the plan's orbiters", () => {
  const orrery = orreryOf(orreryNodes(10));
  const plan = orbOrreryClusters(orrery, { expandedIds: [orbOrreryClusterId("file")] });
  assert.equal(plan.clusters[0].expanded, true);
  assert.deepEqual(plan.orbs, orrery.orbs);
});

test("orrery: selection inside a collapsed group forces it open; selecting the cluster keeps it collapsed", () => {
  const orrery = orreryOf(orreryNodes(10));
  const open = orbOrreryClusters(orrery, { selectedId: "f4" });
  assert.equal(open.clusters[0].expanded, true);
  assert.ok(open.orbs.some(o => o.id === "f4"));
  const shut = orbOrreryClusters(orrery, { selectedId: orbOrreryClusterId("file") });
  assert.equal(shut.clusters[0].expanded, false);
  assert.equal(shut.orbs[0].selected, true);
});

test("orrery: the core never clusters and a custom threshold is honoured", () => {
  const orrery = orreryOf(orreryNodes(4, 4));
  const plan = orbOrreryClusters(orrery, { threshold: 3 });
  assert.deepEqual(plan.clusters.map(c => c.kind), ["file", "folder"]);
  assert.ok(plan.clusters.every(c => c.kind !== "obelisk"));
  assert.equal(plan.orbs.length, 2);
});

test("orrery: malformed plans and bad options throw, never guess", () => {
  const orrery = orreryOf(orreryNodes(3));
  assert.throws(() => orbOrreryClusters(null), TypeError);
  assert.throws(() => orbOrreryClusters({ core: null, orbs: "nope" }), TypeError);
  assert.throws(() => orbOrreryClusters(orrery, { threshold: 1 }), TypeError);
  assert.throws(() => orbOrreryClusters(orrery, { expandedIds: "cluster:orrery:file" }), TypeError);
  assert.throws(() => orbOrreryClusters(orrery, { selectedId: "" }), TypeError);
  const dup = { core: orrery.core, orbs: [orrery.orbs[0], orrery.orbs[0]] };
  assert.throws(() => orbOrreryClusters(dup), TypeError);
  const collide = { core: orrery.orbs[0], orbs: orrery.orbs };
  assert.throws(() => orbOrreryClusters(collide), TypeError);
  const forged = { core: null, orbs: [{ ...orrery.orbs[0], label: "Forged" }] };
  assert.throws(() => orbOrreryClusters(forged), TypeError);
  const unknown = { core: null, orbs: [{ ...orrery.orbs[0], kind: "bogus" }] };
  assert.throws(() => orbOrreryClusters(unknown), TypeError);
});
