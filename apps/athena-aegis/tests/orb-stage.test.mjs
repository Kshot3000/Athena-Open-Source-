import { test } from "node:test";
import assert from "node:assert/strict";
import { orbStageState } from "../ui/orb-stage.mjs";

test("default stage: visible, focused, motion allowed — backdrop and map animate", () => {
  const s = orbStageState();
  assert.equal(s.backdropAnimated, true);
  assert.equal(s.mapAnimated, true);
  assert.equal(s.mapHeld, false);
  assert.equal(s.staticLayout, false);
  assert.equal(s.interactive, true);
});

test("hidden app: nothing animates and the stage is not interactive", () => {
  const s = orbStageState({ visibility: "hidden" });
  assert.equal(s.backdropAnimated, false);
  assert.equal(s.mapAnimated, false);
  assert.equal(s.interactive, false);
  assert.equal(s.staticLayout, false); // a pause, not a motion preference
});

test("blurred window: water, drift, and decoration all pause", () => {
  const s = orbStageState({ windowFocused: false });
  assert.equal(s.backdropAnimated, false);
  assert.equal(s.mapAnimated, false);
  assert.equal(s.interactive, true);
});

test("reduced motion: static layout, no animation, still fully interactive", () => {
  const s = orbStageState({ reducedMotion: true });
  assert.equal(s.staticLayout, true);
  assert.equal(s.backdropAnimated, false);
  assert.equal(s.mapAnimated, false);
  assert.equal(s.interactive, true);
});

test("inspector focus holds the map still while the backdrop scene may live", () => {
  const s = orbStageState({ focusSurface: "inspector" });
  assert.equal(s.mapHeld, true);
  assert.equal(s.mapAnimated, false);
  assert.equal(s.backdropAnimated, true);
});

test("reading view and review card also hold the map still", () => {
  for (const focusSurface of ["reading", "review"]) {
    const s = orbStageState({ focusSurface });
    assert.equal(s.mapHeld, true, focusSurface);
    assert.equal(s.mapAnimated, false, focusSurface);
  }
});

test("a held map under reduced motion: static layout wins over the backdrop", () => {
  const s = orbStageState({ focusSurface: "review", reducedMotion: true });
  assert.equal(s.backdropAnimated, false);
  assert.equal(s.mapAnimated, false);
  assert.equal(s.staticLayout, true);
});

test("blur pauses even while a review card holds the map", () => {
  const s = orbStageState({ focusSurface: "review", windowFocused: false });
  assert.equal(s.backdropAnimated, false);
  assert.equal(s.mapAnimated, false);
  assert.equal(s.mapHeld, true);
});

test("unknown visibility or focus surface is a TypeError, never a silent default", () => {
  assert.throws(() => orbStageState({ visibility: "minimised" }), TypeError);
  assert.throws(() => orbStageState({ focusSurface: "chat" }), TypeError);
});
