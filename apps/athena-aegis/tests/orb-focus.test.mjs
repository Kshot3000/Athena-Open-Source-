import assert from "node:assert/strict";
import test from "node:test";
import { buildOrbGraph } from "../ui/orb-graph.mjs";
import { buildOrbView } from "../ui/orb-view.mjs";
import { moveOrbFocus, orbAccessibleName, orbFocusOrder, orbOrreryFocusOrder, ORB_FOCUS_ZONES } from "../ui/orb-focus.mjs";
import { orbOrreryState } from "../ui/orb-orrery.mjs";
import { orbStageState } from "../ui/orb-stage.mjs";

const GRAPH = buildOrbGraph([
  { id: "folder:docs", kind: "folder", name: "docs" },
  { id: "file:docs/notes.md", kind: "file", name: "notes.md", parentId: "folder:docs" },
  { id: "file:photo.png", kind: "file", name: "photo.png" },
  { id: "sys:runtime", kind: "system", name: "Qwen runtime", status: "ready" },
], [["sys:runtime", "file:photo.png"]]);

test("chrome stops come first in the stable order: search, filters, view switch", () => {
  const stops = orbFocusOrder(buildOrbView(GRAPH));
  assert.deepEqual(stops.slice(0, 5).map(s => s.id),
    ["search", "filter:file", "filter:folder", "filter:system", "view-switch"]);
  assert.deepEqual(stops.slice(0, 5).map(s => s.zone),
    ["search", "filter", "filter", "filter", "view-switch"]);
  for (const s of stops) assert.ok(ORB_FOCUS_ZONES.includes(s.zone));
});

test("orb stops follow the List order exactly — Map/List focus parity", () => {
  const view = buildOrbView(GRAPH);
  const stops = orbFocusOrder(view);
  assert.deepEqual(stops.filter(s => s.zone === "orb").map(s => s.id),
    view.listRows.map(r => r.id));
});

test("accessible names carry kind, known status, and selection as text", () => {
  assert.equal(orbAccessibleName({ id: "file:x", kind: "file", name: "notes.md" }), "notes.md, file");
  assert.equal(orbAccessibleName({ id: "sys:r", kind: "system", name: "Qwen runtime", status: "ready" }),
    "Qwen runtime, system, ready");
  assert.equal(orbAccessibleName({ id: "file:x", kind: "file", name: "notes.md", selected: true }),
    "notes.md, file, selected");
  assert.equal(orbAccessibleName({ id: "obelisk", kind: "obelisk", name: "Obelisk" }),
    "Obelisk, fit current scope");
});

test("the selected orb's inspector actions follow the orbs, in inspector order", () => {
  const stops = orbFocusOrder(buildOrbView(GRAPH, { selectedId: "file:docs/notes.md" }));
  const tail = stops.slice(-2);
  assert.deepEqual(tail.map(s => s.id), ["inspector:open", "inspector:summarize"]);
  assert.deepEqual(tail.map(s => s.label), ["Open notes.md", "Summarize notes.md"]);
  assert.ok(stops.every(s => s.zone !== "inspector" || stops.indexOf(s) > stops.map(x => x.zone).lastIndexOf("orb")));
});

test("no selection means no inspector stops; the obelisk offers Fit", () => {
  const plain = orbFocusOrder(buildOrbView(GRAPH));
  assert.ok(plain.every(s => s.zone !== "inspector"));
  const fit = orbFocusOrder(buildOrbView(GRAPH, { selectedId: "obelisk" }));
  assert.deepEqual(fit.slice(-1).map(s => [s.id, s.label]), [["inspector:fit", "Fit Obelisk"]]);
});

test("a filtered view narrows the filter stops and the orb stops together", () => {
  const view = buildOrbView(GRAPH, { filter: { kinds: ["folder"] } });
  const stops = orbFocusOrder(view);
  assert.deepEqual(stops.filter(s => s.zone === "filter").map(s => s.id), ["filter:folder"]);
  assert.deepEqual(stops.filter(s => s.zone === "orb").map(s => s.id), view.listRows.map(r => r.id));
});

test("focus order is deterministic and frozen", () => {
  const a = orbFocusOrder(buildOrbView(GRAPH, { selectedId: "sys:runtime" }));
  const b = orbFocusOrder(buildOrbView(GRAPH, { selectedId: "sys:runtime" }));
  assert.deepEqual(a, b);
  assert.ok(Object.isFrozen(a) && a.every(s => Object.isFrozen(s)));
});

test("movement clamps at the ends and never wraps", () => {
  const stops = orbFocusOrder(buildOrbView(GRAPH));
  assert.equal(moveOrbFocus(stops, stops[0].id, -1), stops[0].id);
  assert.equal(moveOrbFocus(stops, stops[stops.length - 1].id, 1), stops[stops.length - 1].id);
  assert.equal(moveOrbFocus(stops, "search", 1), "filter:file");
  assert.equal(moveOrbFocus(stops, "view-switch", -1), "filter:system");
});

test("an unknown current stop starts from the first (forward) or last (back)", () => {
  const stops = orbFocusOrder(buildOrbView(GRAPH));
  assert.equal(moveOrbFocus(stops, "gone", 1), "search");
  assert.equal(moveOrbFocus(stops, null, -1), stops[stops.length - 1].id);
  assert.equal(moveOrbFocus(stops, "gone", 0), "search");
  assert.equal(moveOrbFocus([], "gone", 1), null);
});

test("malformed inputs throw instead of yielding a silent focus list", () => {
  assert.throws(() => orbFocusOrder(null), TypeError);
  assert.throws(() => orbFocusOrder({}), TypeError);
  assert.throws(() => orbAccessibleName({ id: "file:x", kind: "file" }), TypeError);
  assert.throws(() => orbAccessibleName({ id: "x", kind: "widget", name: "w" }), TypeError);
  const view = buildOrbView(GRAPH, { selectedId: "file:photo.png" });
  const bad = { ...view, inspector: { ...view.inspector, actions: ["teleport"] } };
  assert.throws(() => orbFocusOrder(bad), TypeError);
});

const ORRERY = {
  core: { id: "obelisk", kind: "obelisk", label: "Obelisk" },
  orbs: [
    { id: "f1", kind: "file", label: "File" },
    { id: "d1", kind: "folder", label: "Folder" },
    { id: "s1", kind: "system", label: "System" },
  ],
};

test("orrery focus: core first, then orbiters in plan order, kind labels only", () => {
  const stops = orbOrreryFocusOrder(ORRERY);
  assert.deepEqual(stops.map(s => s.id), ["obelisk", "f1", "d1", "s1"]);
  assert.deepEqual(stops.map(s => s.label), ["Obelisk", "File", "Folder", "System"]);
  assert.ok(stops.every(s => s.zone === "orb" && ORB_FOCUS_ZONES.includes(s.zone)));
  assert.ok(Object.isFrozen(stops) && stops.every(s => Object.isFrozen(s)));
});

test("orrery focus: the selected part is named selected, as text", () => {
  const stops = orbOrreryFocusOrder(ORRERY, { selectedId: "f1" });
  assert.equal(stops.find(s => s.id === "f1").label, "File, selected");
  assert.equal(stops.find(s => s.id === "obelisk").label, "Obelisk");
  const core = orbOrreryFocusOrder(ORRERY, { selectedId: "obelisk" });
  assert.equal(core[0].label, "Obelisk, selected");
});

test("orrery focus: a coreless orrery focuses only its orbiters; movement clamps via moveOrbFocus", () => {
  const stops = orbOrreryFocusOrder({ core: null, orbs: ORRERY.orbs });
  assert.deepEqual(stops.map(s => s.id), ["f1", "d1", "s1"]);
  assert.deepEqual(orbOrreryFocusOrder({ core: null, orbs: [] }), []);
  assert.equal(moveOrbFocus(stops, "f1", 1), "d1");
  assert.equal(moveOrbFocus(stops, "s1", 1), "s1");
  assert.equal(moveOrbFocus(stops, "gone", -1), "s1");
});

test("orrery focus: a real plan focuses kind labels only — no node name or denied id anywhere", () => {
  const plan = orbOrreryState({ nodes: [
    { id: "obelisk", kind: "obelisk", name: "Obelisk" },
    { id: "f1", kind: "file", name: "quarterly.txt" },
    { id: "x1", kind: "file", name: "secret-plans.txt", denied: true },
  ], stage: orbStageState({}) });
  const stops = orbOrreryFocusOrder(plan, { selectedId: "f1" });
  assert.deepEqual(stops.map(s => s.id), ["obelisk", "f1"]);
  const rendered = JSON.stringify(stops);
  assert.ok(!rendered.includes("quarterly") && !rendered.includes("secret-plans") && !rendered.includes("x1"));
  assert.throws(() => orbOrreryFocusOrder(plan, { selectedId: "x1" }), TypeError);
});

test("orrery focus: unknown refs, duplicates, collisions and forged labels throw", () => {
  assert.throws(() => orbOrreryFocusOrder(null), TypeError);
  assert.throws(() => orbOrreryFocusOrder({ core: null }), TypeError);
  assert.throws(() => orbOrreryFocusOrder(ORRERY, { selectedId: "ghost" }), TypeError);
  assert.throws(() => orbOrreryFocusOrder({ ...ORRERY, orbs: [ORRERY.orbs[0], ORRERY.orbs[0]] }), TypeError);
  assert.throws(() => orbOrreryFocusOrder({ ...ORRERY, core: { id: "f1", kind: "file", label: "File" } }), TypeError);
  assert.throws(() => orbOrreryFocusOrder({ core: null, orbs: [{ id: "f1", kind: "file", label: "quarterly.txt" }] }), TypeError);
  assert.throws(() => orbOrreryFocusOrder({ core: null, orbs: [{ id: "f1", kind: "widget", label: "Widget" }] }), TypeError);
});
