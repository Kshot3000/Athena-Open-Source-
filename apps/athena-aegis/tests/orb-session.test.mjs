import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_ZOOM, MIN_ZOOM, buildOrbGraph } from "../ui/orb-graph.mjs";
import { orbClusterId } from "../ui/orb-cluster.mjs";
import { ORB_VIEWS, createOrbSession, orbSessionFilter, restoreOrbOrrerySession, restoreOrbSession, serializeOrbSession } from "../ui/orb-session.mjs";
import { orbOrreryState } from "../ui/orb-orrery.mjs";
import { orbStageState } from "../ui/orb-stage.mjs";

const graph = buildOrbGraph([
  { id: "docs", kind: "folder", name: "Docs", parentId: null },
  { id: "a", kind: "file", name: "a.txt", parentId: "docs" },
  { id: "qwen", kind: "system", name: "Qwen runtime", parentId: null },
]);

const full = () => createOrbSession({
  view: "list", query: "report", kinds: ["file", "folder"],
  selectedId: "a", viewport: { scale: 2, tx: 10, ty: -5 },
  expandedIds: [orbClusterId("docs")],
});

test("defaults are the opening session: map view, no filter, fit zoom, nothing selected", () => {
  const session = createOrbSession();
  assert.deepEqual(session, {
    view: "map", query: "", kinds: null, selectedId: null,
    viewport: { scale: 1, tx: 0, ty: 0 }, expandedIds: [],
  });
  assert.deepEqual(ORB_VIEWS, ["map", "list"]);
  assert.ok(Object.isFrozen(session));
});

test("serialize/restore round-trips the full session verbatim (query, zoom, selection kept)", () => {
  const saved = serializeOrbSession(full());
  assert.deepEqual(JSON.parse(JSON.stringify(saved)), saved); // JSON-safe
  assert.deepEqual(restoreOrbSession(saved), full());
});

test("the serialized copy is detached from live state", () => {
  const session = full();
  const saved = serializeOrbSession(session);
  saved.expandedIds.push("cluster:evil");
  saved.viewport.scale = 99;
  assert.deepEqual(session.expandedIds, [orbClusterId("docs")]);
  assert.equal(session.viewport.scale, 2);
});

test("zoom clamps to the graph's legible range on create and restore; non-finite falls back", () => {
  assert.equal(createOrbSession({ viewport: { scale: 99, tx: 0, ty: 0 } }).viewport.scale, MAX_ZOOM);
  assert.equal(createOrbSession({ viewport: { scale: 0, tx: 0, ty: 0 } }).viewport.scale, MIN_ZOOM);
  const restored = restoreOrbSession({ viewport: { scale: Number.NaN, tx: Infinity, ty: 3 } });
  assert.deepEqual(restored.viewport, { scale: 1, tx: 0, ty: 3 });
});

test("kind filter is canonicalised: ORB_KINDS order, duplicates removed", () => {
  const session = createOrbSession({ kinds: ["system", "file", "file"] });
  assert.deepEqual(session.kinds, ["file", "system"]);
  assert.deepEqual(createOrbSession({ kinds: [] }).kinds, []);
});

test("orbSessionFilter hands the shared views exactly {kinds, query}", () => {
  assert.deepEqual(orbSessionFilter(full()), { kinds: ["file", "folder"], query: "report" });
  assert.deepEqual(orbSessionFilter(createOrbSession()), { kinds: null, query: "" });
});

test("restore against a graph keeps a live selection, cluster selection, and expansion", () => {
  const restored = restoreOrbSession(serializeOrbSession(full()), graph);
  assert.deepEqual(restored, full());
  const clusterSelected = restoreOrbSession({ selectedId: orbClusterId("docs") }, graph);
  assert.equal(clusterSelected.selectedId, orbClusterId("docs"));
});

test("restore against a graph drops a revoked selection and stale expansions — never into a dead scope", () => {
  const restored = restoreOrbSession({
    selectedId: "revoked-file", expandedIds: [orbClusterId("docs"), orbClusterId("gone")],
  }, graph);
  assert.equal(restored.selectedId, null);
  assert.deepEqual(restored.expandedIds, [orbClusterId("docs")]);
});

test("restore without a graph keeps validated ids (the caller prunes when the graph arrives)", () => {
  const restored = restoreOrbSession({ selectedId: "not-yet-loaded", expandedIds: ["cluster:x"] });
  assert.equal(restored.selectedId, "not-yet-loaded");
  assert.deepEqual(restored.expandedIds, ["cluster:x"]);
});

test("missing fields restore as defaults; a missing session object throws", () => {
  assert.deepEqual(restoreOrbSession({}), createOrbSession());
  assert.throws(() => restoreOrbSession(null), TypeError);
  assert.throws(() => restoreOrbSession("session"), TypeError);
});

test("corrupt field types throw TypeError instead of being guessed at", () => {
  assert.throws(() => createOrbSession({ view: "grid" }), TypeError);
  assert.throws(() => createOrbSession({ query: 42 }), TypeError);
  assert.throws(() => createOrbSession({ kinds: ["file", "bogus"] }), TypeError);
  assert.throws(() => createOrbSession({ kinds: "file" }), TypeError);
  assert.throws(() => createOrbSession({ selectedId: "  " }), TypeError);
  assert.throws(() => createOrbSession({ viewport: { scale: "2" } }), TypeError);
  assert.throws(() => createOrbSession({ viewport: null }), TypeError);
  assert.throws(() => createOrbSession({ expandedIds: "cluster:docs" }), TypeError);
  assert.throws(() => createOrbSession({ expandedIds: [""] }), TypeError);
});

test("expanded ids are deduplicated and sorted so equal sessions serialize identically", () => {
  const a = serializeOrbSession(createOrbSession({ expandedIds: ["cluster:b", "cluster:a", "cluster:b"] }));
  const b = serializeOrbSession(createOrbSession({ expandedIds: ["cluster:a", "cluster:b"] }));
  assert.deepEqual(a, b);
});

// --- APP-ORB-4 step 15: session restore pruned against the orrery plan ---

const orrery = orbOrreryState({
  nodes: [
    { id: "obelisk", kind: "obelisk" },
    { id: "f1", kind: "file" },
    { id: "d1", kind: "folder" },
    { id: "vault", kind: "file", denied: true },
  ],
  stage: orbStageState({}),
});

test("orrery restore keeps a selection naming a travelling orbiter, everything else verbatim, clusters dropped", () => {
  const restored = restoreOrbOrrerySession(orrery, serializeOrbSession(createOrbSession({
    view: "list", query: "report", kinds: ["file"], selectedId: "f1",
    viewport: { scale: 2, tx: 10, ty: -5 }, expandedIds: [orbClusterId("d1")],
  })));
  assert.deepEqual(restored, createOrbSession({
    view: "list", query: "report", kinds: ["file"], selectedId: "f1",
    viewport: { scale: 2, tx: 10, ty: -5 }, expandedIds: [],
  }));
});

test("orrery restore keeps a selection naming the core", () => {
  const restored = restoreOrbOrrerySession(orrery, { selectedId: "obelisk" });
  assert.equal(restored.selectedId, "obelisk");
});

test("orrery restore drops a selection naming the denied orb — absent from the plan by construction", () => {
  const restored = restoreOrbOrrerySession(orrery, { selectedId: "vault" });
  assert.equal(restored.selectedId, null);
  assert.ok(!JSON.stringify(restored).includes("vault"));
});

test("orrery restore drops a selection naming no part of the plan", () => {
  const restored = restoreOrbOrrerySession(orrery, { selectedId: "elsewhere" });
  assert.equal(restored.selectedId, null);
});

test("orrery restore matches the plain restore except the plan pruning", () => {
  const saved = serializeOrbSession(full());
  const plain = restoreOrbSession(saved);
  const pruned = restoreOrbOrrerySession(orrery, saved);
  assert.deepEqual(pruned, createOrbSession({ ...plain, selectedId: null, expandedIds: [], kinds: [...plain.kinds] }));
});

test("orrery restore throws on a corrupt session and on malformed plans", () => {
  assert.throws(() => restoreOrbOrrerySession(orrery, null), TypeError);
  assert.throws(() => restoreOrbOrrerySession(orrery, { view: "grid" }), TypeError);
  assert.throws(() => restoreOrbOrrerySession(null, {}), TypeError);
  assert.throws(() => restoreOrbOrrerySession({ core: null, orbs: "nope" }, {}), TypeError);
  const part = { id: "x", kind: "file", label: "File" };
  assert.throws(() => restoreOrbOrrerySession({ core: null, orbs: [part, part] }, {}), TypeError);
  assert.throws(() => restoreOrbOrrerySession({ core: part, orbs: [part] }, {}), TypeError);
  assert.throws(() => restoreOrbOrrerySession({ core: null, orbs: [{ id: "x", kind: "file", label: "Forged" }] }, {}), TypeError);
  assert.throws(() => restoreOrbOrrerySession({ core: null, orbs: [{ id: "x", kind: "planet", label: "File" }] }, {}), TypeError);
});
