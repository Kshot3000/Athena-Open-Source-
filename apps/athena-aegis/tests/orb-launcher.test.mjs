import assert from "node:assert/strict";
import test from "node:test";
import {
  DRAG_THRESHOLD_PX, beginDrag, clampLauncherPosition, collapseLauncher,
  createLauncherState, defaultLauncherPosition, dragPosition, endDrag,
  hideLauncher, moveLauncherByKey, openLauncher, restoreLauncher,
  retargetLauncher, serializeLauncher,
} from "../ui/orb-launcher.mjs";

const AREA = { x: 0, y: 0, width: 1920, height: 1040 }; // usable area (taskbar excluded)
const SIZE = { width: 72, height: 120 };
const state = (patch = {}) => createLauncherState({ size: SIZE, workArea: AREA, ...patch });

test("default position is bottom-right inside the usable area", () => {
  const pos = defaultLauncherPosition(SIZE, AREA);
  assert.deepEqual(pos, { x: 1920 - 72 - 16, y: 1040 - 120 - 16 });
  assert.deepEqual(state().position, pos);
});

test("positions clamp fully inside the usable area on every axis", () => {
  assert.deepEqual(clampLauncherPosition({ x: -50, y: -50 }, SIZE, AREA), { x: 0, y: 0 });
  assert.deepEqual(clampLauncherPosition({ x: 5000, y: 5000 }, SIZE, AREA), { x: 1920 - 72, y: 1040 - 120 });
  const offset = { x: 2560, y: 40, width: 1280, height: 1024 }; // second monitor
  assert.deepEqual(clampLauncherPosition({ x: 0, y: 0 }, SIZE, offset), { x: 2560, y: 40 });
});

test("a launcher larger than the usable area pins to the area origin", () => {
  const tiny = { x: 10, y: 20, width: 50, height: 60 };
  assert.deepEqual(clampLauncherPosition({ x: 99, y: 99 }, SIZE, tiny), { x: 10, y: 20 });
});

test("malformed geometry fails loudly", () => {
  assert.throws(() => createLauncherState({ size: { width: 0, height: 10 }, workArea: AREA }), /positive/);
  assert.throws(() => createLauncherState({ size: SIZE, workArea: { x: 0, y: 0, width: NaN, height: 10 } }), /finite/);
  assert.throws(() => state({ mode: "gone" }), /unknown launcher mode/);
});

test("open, collapse, and hide keep the saved position verbatim", () => {
  const s = state({ position: { x: 300, y: 200 } });
  assert.equal(openLauncher(s).mode, "open");
  assert.deepEqual(openLauncher(s).position, { x: 300, y: 200 });
  assert.equal(collapseLauncher(openLauncher(s)).mode, "launcher");
  const hidden = hideLauncher(s);
  assert.equal(hidden.mode, "hidden");
  assert.deepEqual(hidden.position, { x: 300, y: 200 });
  assert.deepEqual(collapseLauncher(hidden).position, { x: 300, y: 200 }); // reopen restores the spot
});

test("a sub-threshold gesture is a click: the window does not move", () => {
  const s = state({ position: { x: 300, y: 200 } });
  const session = beginDrag(s, { x: 310, y: 210 });
  const mid = dragPosition(s, session, { x: 310 + DRAG_THRESHOLD_PX - 2, y: 210 });
  assert.equal(mid.dragging, false);
  assert.deepEqual(mid.position, { x: 300, y: 200 });
  const ended = endDrag(s, session, { x: 312, y: 211 });
  assert.equal(ended.moved, false);
  assert.deepEqual(ended.state.position, { x: 300, y: 200 });
});

test("crossing the threshold drags, clamped at the monitor edge", () => {
  const s = state({ position: { x: 300, y: 200 } });
  const session = beginDrag(s, { x: 310, y: 210 });
  const mid = dragPosition(s, session, { x: 310 + DRAG_THRESHOLD_PX, y: 210 });
  assert.equal(mid.dragging, true);
  const ended = endDrag(s, session, { x: -9000, y: 210 });
  assert.equal(ended.moved, true);
  assert.deepEqual(ended.state.position, { x: 0, y: 200 }); // clamped, never off-screen
});

test("once dragging, returning inside the threshold still counts as a drag", () => {
  const s = state({ position: { x: 300, y: 200 } });
  let session = beginDrag(s, { x: 310, y: 210 });
  session = dragPosition(s, session, { x: 400, y: 210 }).session;
  const ended = endDrag(s, session, { x: 311, y: 210 });
  assert.equal(ended.moved, true);
  assert.deepEqual(ended.state.position, { x: 301, y: 200 });
});

test("keyboard move steps and clamps; other keys are not swallowed", () => {
  const s = state({ position: { x: 4, y: 4 } });
  assert.deepEqual(moveLauncherByKey(s, "ArrowLeft").position, { x: 0, y: 4 });
  assert.deepEqual(moveLauncherByKey(s, "ArrowDown", { large: true }).position, { x: 4, y: 36 });
  assert.equal(moveLauncherByKey(s, "Tab"), null);
  assert.equal(moveLauncherByKey(s, "Enter"), null);
});

test("retargeting to a smaller monitor re-clamps the saved position", () => {
  const s = state({ position: { x: 1800, y: 900 } });
  const moved = retargetLauncher(s, { x: 0, y: 0, width: 1280, height: 720 });
  assert.deepEqual(moved.position, { x: 1280 - 72, y: 720 - 120 });
});

test("persistence round-trips mode and position; hidden restores as launcher", () => {
  const s = hideLauncher(state({ position: { x: 300, y: 200 } }));
  const restored = restoreLauncher(serializeLauncher(s), { size: SIZE, workArea: AREA });
  assert.equal(restored.mode, "launcher"); // hidden is a session state, not a startup state
  assert.deepEqual(restored.position, { x: 300, y: 200 });
  const open = restoreLauncher(serializeLauncher(openLauncher(s)), { size: SIZE, workArea: AREA });
  assert.equal(open.mode, "open");
});

test("a saved position from a gone monitor restores clamped, never lost", () => {
  const restored = restoreLauncher({ mode: "launcher", position: { x: 9000, y: 9000 } }, { size: SIZE, workArea: AREA });
  assert.deepEqual(restored.position, { x: 1920 - 72, y: 1040 - 120 });
  assert.throws(() => restoreLauncher(null, { size: SIZE, workArea: AREA }), /not an object/);
});
