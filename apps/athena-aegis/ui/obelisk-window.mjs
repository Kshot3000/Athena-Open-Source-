import {
  beginDrag, createLauncherState, dragPosition, endDrag, moveLauncherByKey, restoreLauncher, serializeLauncher,
} from "./orb-launcher.mjs";
import { orbStageState } from "./orb-stage.mjs";

const invoke = globalThis.__TAURI__?.core?.invoke;
const geometry = followCursor => invoke("obelisk_launcher_geometry", { followCursor });
const move = ({ x, y }, followCursor) =>
  invoke("position_obelisk_launcher", { x: Math.round(x), y: Math.round(y), followCursor });
const storageKey = "athena.obelisk-launcher.v1";
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const controls = [document.getElementById("mini-open"), document.getElementById("mini-drag")];
const hide = document.getElementById("mini-hide");
let dragging = null;
let settling = Promise.resolve();

function store(state) {
  try { localStorage.setItem(storageKey, JSON.stringify(serializeLauncher(state))); }
  catch { /* Placement remains available in this session. */ }
}

function updateMotion() {
  const stage = orbStageState({
    visibility: document.hidden ? "hidden" : "visible", windowFocused: document.hasFocus(), reducedMotion: reduced.matches,
  });
  document.body.classList.toggle("orrery-running", stage.mapAnimated && !dragging);
}

function openWorkspace() {
  if (invoke) return invoke("open_obelisk_workspace");
}

async function dragStep(gesture, finish) {
  const initial = await gesture.initial;
  const next = await geometry(true);
  if (dragging !== gesture) return;
  const state = createLauncherState(next);
  const result = finish ? endDrag(state, gesture.plan, next.cursor) : dragPosition(state, gesture.plan, next.cursor);
  if (finish) {
    dragging = null;
    updateMotion();
    if (result.moved) {
      await move(result.state.position, true);
      store(result.state);
    } else if (gesture.open) await openWorkspace();
  } else {
    gesture.plan = result.session;
    if (result.dragging) await move(result.position, true);
  }
}

function queue(gesture, finish) {
  // Coalesce movement while native geometry is in flight. Always run the
  // final drop after the last move that has entered IPC.
  if (!finish && gesture.queued) return;
  if (!finish) gesture.queued = true;
  settling = settling.then(async () => {
    if (!finish) gesture.queued = false;
    await dragStep(gesture, finish);
  }).catch(() => {
    dragging = null;
    updateMotion();
  });
}

if (invoke) {
  void (async () => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (!saved) return;
      const area = await geometry(false);
      await move(restoreLauncher(saved, area).position, false);
    } catch { /* The native window supplies a default placement. */ }
  })();
  for (const control of controls) {
    control.addEventListener("pointerdown", event => {
      if (event.button !== 0 || dragging) return;
      control.setPointerCapture(event.pointerId);
      const gesture = { open: control.id === "mini-open", id: event.pointerId, queued: false };
      gesture.initial = geometry(false).then(first => {
        const state = createLauncherState(first);
        gesture.plan = beginDrag(state, first.cursor);
      });
      dragging = gesture;
      updateMotion();
    });
    control.addEventListener("pointermove", event => {
      if (dragging?.id === event.pointerId) queue(dragging, false);
    });
    control.addEventListener("pointerup", event => {
      if (dragging?.id === event.pointerId) queue(dragging, true);
    });
    control.addEventListener("pointercancel", () => {
      dragging = null;
      updateMotion();
    });
    control.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      void geometry(false).then(async area => {
        const state = moveLauncherByKey(createLauncherState(area), event.key, { large: event.shiftKey });
        await move(state.position, false);
        store(state);
      }).catch(() => {});
    });
  }
  controls[0].addEventListener("click", event => {
    if (!event.detail) void openWorkspace()?.catch(() => {});
  });
  hide.addEventListener("click", () => void invoke("hide_obelisk_launcher").catch(() => {}));
}
window.addEventListener("focus", updateMotion);
window.addEventListener("blur", updateMotion);
document.addEventListener("visibilitychange", updateMotion);
reduced.addEventListener("change", updateMotion);
updateMotion();
