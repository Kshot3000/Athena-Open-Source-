import { test } from "node:test";
import assert from "node:assert/strict";
import { orbDismissal, orbOrreryDismissal } from "../ui/orb-dismiss.mjs";
import { orbOrreryState } from "../ui/orb-orrery.mjs";
import { orbStageState } from "../ui/orb-stage.mjs";

test("nothing open: dismissal just returns focus to the map", () => {
  const d = orbDismissal();
  assert.equal(d.action, "focus-map");
  assert.equal(d.closes, null);
  assert.equal(d.focusTo, "map");
  assert.equal(d.preservesGraph, true);
});

test("inspector open: one press closes it and focus returns to the map", () => {
  const d = orbDismissal({ sheet: "inspector" });
  assert.equal(d.action, "close-sheet");
  assert.equal(d.closes, "inspector");
  assert.equal(d.focusTo, "map");
  assert.equal(d.preservesGraph, true); // Android Back preserves graph position
});

test("expanded sheet collapses to the inspector before the sheet closes", () => {
  const d = orbDismissal({ sheet: "inspector", sheetExpanded: true });
  assert.equal(d.action, "collapse-sheet");
  assert.equal(d.closes, null);
  assert.equal(d.focusTo, "inspector");
});

test("sheetExpanded without a sheet is ignored — nothing to collapse", () => {
  const d = orbDismissal({ sheetExpanded: true });
  assert.equal(d.action, "focus-map");
});

test("reading view closes before the inspector it was opened from", () => {
  const d = orbDismissal({ sheet: "inspector", readingOpen: true });
  assert.equal(d.action, "close-reading");
  assert.equal(d.closes, "reading");
  assert.equal(d.focusTo, "inspector");
});

test("reading view with no inspector underneath returns focus to the map", () => {
  const d = orbDismissal({ readingOpen: true });
  assert.equal(d.action, "close-reading");
  assert.equal(d.focusTo, "map");
});

test("a pending change review blocks dismissal — Escape/Back never drops a plan", () => {
  const d = orbDismissal({ reviewOpen: true, sheet: "inspector", readingOpen: true });
  assert.equal(d.action, "blocked-by-review");
  assert.equal(d.closes, null);
  assert.equal(d.focusTo, "review");
  assert.equal(d.preservesGraph, true);
});

test("review blocks even search release: the decision surface keeps focus", () => {
  const d = orbDismissal({ reviewOpen: true, searchFocused: true });
  assert.equal(d.action, "blocked-by-review");
  assert.equal(d.focusTo, "review");
});

test("search focus yields first, without closing any open surface", () => {
  const d = orbDismissal({ searchFocused: true, sheet: "inspector" });
  assert.equal(d.action, "release-search");
  assert.equal(d.closes, null);
  assert.equal(d.focusTo, "map");
});

test("unknown sheet is a TypeError, never a silent default", () => {
  assert.throws(() => orbDismissal({ sheet: "chat" }), TypeError);
});

// --- APP-ORB-4 step 10: the orrery fold --------------------------------

const ORRERY = {
  core: { id: "obelisk" },
  orbs: [{ id: "f1" }, { id: "d1" }],
};

test("orrery dismissal: nothing open returns focus to the core part", () => {
  const d = orbOrreryDismissal(ORRERY);
  assert.equal(d.action, "focus-map");
  assert.equal(d.focusTo, "map");
  assert.equal(d.focusOrbId, "obelisk");
  assert.equal(d.preservesGraph, true);
});

test("orrery dismissal: closing the sheet or releasing search also lands on the core", () => {
  assert.equal(orbOrreryDismissal(ORRERY, { sheet: "inspector" }).focusOrbId, "obelisk");
  assert.equal(orbOrreryDismissal(ORRERY, { sheet: "inspector" }).action, "close-sheet");
  assert.equal(orbOrreryDismissal(ORRERY, { searchFocused: true, sheet: "inspector" }).focusOrbId, "obelisk");
  assert.equal(orbOrreryDismissal(ORRERY, { readingOpen: true }).focusOrbId, "obelisk");
});

test("orrery dismissal: surface-owned focus names no orb", () => {
  const review = orbOrreryDismissal(ORRERY, { reviewOpen: true, sheet: "inspector" });
  assert.equal(review.action, "blocked-by-review");
  assert.equal(review.focusTo, "review");
  assert.equal(review.focusOrbId, null);
  const collapse = orbOrreryDismissal(ORRERY, { sheet: "inspector", sheetExpanded: true });
  assert.equal(collapse.action, "collapse-sheet");
  assert.equal(collapse.focusTo, "inspector");
  assert.equal(collapse.focusOrbId, null);
  const reading = orbOrreryDismissal(ORRERY, { sheet: "inspector", readingOpen: true });
  assert.equal(reading.focusTo, "inspector");
  assert.equal(reading.focusOrbId, null);
});

test("orrery dismissal: a coreless plan returns map focus to no part", () => {
  const d = orbOrreryDismissal({ core: null, orbs: ORRERY.orbs });
  assert.equal(d.action, "focus-map");
  assert.equal(d.focusOrbId, null);
  assert.equal(orbOrreryDismissal({ core: null, orbs: [] }).focusOrbId, null);
});

test("orrery dismissal: a real plan — the core is the obelisk and a denied orb is nowhere in the decision", () => {
  const plan = orbOrreryState({ nodes: [
    { id: "obelisk", kind: "obelisk", name: "Obelisk" },
    { id: "f1", kind: "file", name: "quarterly.txt" },
    { id: "x1", kind: "file", name: "secret-plans.txt", denied: true },
  ], stage: orbStageState({}) });
  const d = orbOrreryDismissal(plan, { sheet: "inspector" });
  assert.equal(d.focusOrbId, "obelisk");
  assert.ok(!JSON.stringify(d).includes("x1"));
  assert.ok(!JSON.stringify(d).includes("secret-plans"));
});

test("orrery dismissal: duplicates, collisions, malformed plans and unknown sheets throw", () => {
  assert.throws(() => orbOrreryDismissal(null), TypeError);
  assert.throws(() => orbOrreryDismissal({ core: null, orbs: [{ id: "a" }, { id: "a" }] }), TypeError);
  assert.throws(() => orbOrreryDismissal({ core: { id: "a" }, orbs: [{ id: "a" }] }), TypeError);
  assert.throws(() => orbOrreryDismissal({ core: null, orbs: [{ id: " " }] }), TypeError);
  assert.throws(() => orbOrreryDismissal(ORRERY, { sheet: "chat" }), TypeError);
});
