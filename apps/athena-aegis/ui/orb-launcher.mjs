// Athena Obelisk — floating launcher state model (APP-ORB-2, step 2 of
// council/reviews/design_orb_files.md, pure-logic layer). No DOM, no Tauri,
// no clock: the native shell owns the real window; this module owns the
// decisions the design pins down, so they are testable off the rig:
//
// - The collapsed launcher is clamped fully inside the current monitor's
//   usable area, on every move, resize, and restore.
// - A drag moves the window only once the pointer crosses the drag
//   threshold; below it the gesture stays a click (open the full map).
// - Collapse returns to the saved position; Hide keeps the position and
//   the reopen action in Athena restores exactly that state.
// - Keyboard move steps are clamped the same way pointer drags are.
// - A saved position from another monitor/layout restores clamped, never
//   off-screen: an unreachable launcher is a lost launcher.

export const LAUNCHER_MODES = Object.freeze(["launcher", "open", "hidden"]);
export const DRAG_THRESHOLD_PX = 5;
export const KEY_STEP_PX = 8;
export const KEY_STEP_LARGE_PX = 32;

function cleanRect(raw, label) {
  if (!raw || typeof raw !== "object") throw new TypeError(`${label} is not an object`);
  const { x, y, width, height } = raw;
  for (const [key, value] of Object.entries({ x, y, width, height })) {
    if (typeof value !== "number" || !Number.isFinite(value)) throw new TypeError(`${label}.${key} is not a finite number`);
  }
  if (width <= 0 || height <= 0) throw new TypeError(`${label} must have positive width and height`);
  return Object.freeze({ x, y, width, height });
}

function cleanPoint(raw, label) {
  if (!raw || typeof raw !== "object") throw new TypeError(`${label} is not an object`);
  const { x, y } = raw;
  if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y))
    throw new TypeError(`${label} must have finite x and y`);
  return Object.freeze({ x, y });
}

// Keep a size-wide window fully inside the usable area. A window larger
// than the area on an axis pins to the area's origin on that axis — the
// grip stays reachable even if the whole launcher cannot fit.
export function clampLauncherPosition(position, size, workArea) {
  const pos = cleanPoint(position, "position");
  const sz = cleanRect({ x: 0, y: 0, width: size?.width, height: size?.height }, "size");
  const area = cleanRect(workArea, "workArea");
  const maxX = area.x + Math.max(0, area.width - sz.width);
  const maxY = area.y + Math.max(0, area.height - sz.height);
  return Object.freeze({
    x: Math.min(Math.max(pos.x, area.x), maxX),
    y: Math.min(Math.max(pos.y, area.y), maxY),
  });
}

// Default spot: bottom-right of the usable area with a margin, clamped.
export function defaultLauncherPosition(size, workArea, margin = 16) {
  const area = cleanRect(workArea, "workArea");
  return clampLauncherPosition(
    { x: area.x + area.width - size.width - margin, y: area.y + area.height - size.height - margin },
    size, area);
}

export function createLauncherState({ size, workArea, position = null, mode = "launcher" } = {}) {
  const area = cleanRect(workArea, "workArea");
  const sz = cleanRect({ x: 0, y: 0, width: size?.width, height: size?.height }, "size");
  if (!LAUNCHER_MODES.includes(mode)) throw new TypeError(`unknown launcher mode ${String(mode)}`);
  const pos = position === null ? defaultLauncherPosition(sz, area) : clampLauncherPosition(position, sz, area);
  return Object.freeze({ mode, position: pos, size: sz, workArea: area });
}

const withState = (state, patch) => Object.freeze({ ...state, ...patch });

// Open the full map from the launcher or from hidden (the reopen action).
// Position is the launcher's saved spot — opening never moves it.
export function openLauncher(state) {
  return state.mode === "open" ? state : withState(state, { mode: "open" });
}

// Collapse to desktop: back to the floating miniature at its saved spot.
export function collapseLauncher(state) {
  return state.mode === "launcher" ? state : withState(state, { mode: "launcher" });
}

// Hide: the window leaves the desktop but its position is kept verbatim,
// so reopen (openLauncher / collapseLauncher) restores the same spot.
export function hideLauncher(state) {
  return state.mode === "hidden" ? state : withState(state, { mode: "hidden" });
}

// The monitor changed (moved, resized, different display): re-clamp the
// saved position into the new usable area and remember the new area.
export function retargetLauncher(state, workArea) {
  const area = cleanRect(workArea, "workArea");
  return withState(state, { workArea: area, position: clampLauncherPosition(state.position, state.size, area) });
}

// --- Dragging -------------------------------------------------------------
// A drag session starts at pointer-down. Movement below the threshold is
// reported as not-dragging (the gesture is still a click); once crossed,
// every position is clamped into the usable area.

export function beginDrag(state, pointer) {
  const start = cleanPoint(pointer, "pointer");
  return Object.freeze({ origin: state.position, start, dragging: false });
}

export function dragPosition(state, session, pointer) {
  const p = cleanPoint(pointer, "pointer");
  const dx = p.x - session.start.x;
  const dy = p.y - session.start.y;
  const dragging = session.dragging || Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX;
  if (!dragging) return { session, position: state.position, dragging: false };
  const position = clampLauncherPosition(
    { x: session.origin.x + dx, y: session.origin.y + dy }, state.size, state.workArea);
  return { session: Object.freeze({ ...session, dragging: true }), position, dragging: true };
}

// End the gesture: a real drag saves the dropped position; a sub-threshold
// gesture was a click and the position is untouched.
export function endDrag(state, session, pointer) {
  const { position, dragging } = dragPosition(state, session, pointer);
  return { state: dragging ? withState(state, { position }) : state, moved: dragging };
}

// --- Keyboard -------------------------------------------------------------
const KEY_DELTAS = Object.freeze({
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
});

// Returns the moved state, or null for a key the launcher does not use
// (callers must not swallow keys they did not act on).
export function moveLauncherByKey(state, key, { large = false } = {}) {
  // Own-property lookup (GROK-LOOKUP-AUDIT-1): an inherited name such
  // as "constructor" is a key the launcher does not use (null), not a
  // Function delta that turns the position into NaN and throws.
  if (typeof key !== "string" || !Object.hasOwn(KEY_DELTAS, key)) return null;
  const delta = KEY_DELTAS[key];
  const step = large ? KEY_STEP_LARGE_PX : KEY_STEP_PX;
  const position = clampLauncherPosition(
    { x: state.position.x + delta[0] * step, y: state.position.y + delta[1] * step },
    state.size, state.workArea);
  return withState(state, { position });
}

// --- Persistence ----------------------------------------------------------
// Only mode + position persist; size and work area come from the live
// shell at restore time, and the position is re-clamped against them.

export function serializeLauncher(state) {
  return Object.freeze({ mode: state.mode, position: Object.freeze({ ...state.position }) });
}

export function restoreLauncher(saved, { size, workArea } = {}) {
  if (!saved || typeof saved !== "object") throw new TypeError("saved launcher state is not an object");
  // A launcher hidden when the app closed reopens as the collapsed
  // miniature: hidden is a session state, not a startup state.
  const mode = saved.mode === "open" ? "open" : "launcher";
  return createLauncherState({ size, workArea, position: saved.position ?? null, mode });
}
