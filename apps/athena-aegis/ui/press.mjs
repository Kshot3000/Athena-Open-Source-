/**
 * PRESS-1: everything that can be pressed gives way under the finger and comes
 * back. Before, a mouse press showed nothing and a tap on a phone flashed the
 * system's own blue box over the round corners (design.css takes that away).
 *
 * It sinks by the same few pixels whatever its size, in `scale`, which no page
 * needs for a button of its own; the browser draws that without laying out the
 * page again. What is dragged or played (touch-action: none: keys of a piano,
 * pads, handles) has its own answer and is left alone.
 */
const PRESSED = "button,a[href],summary,[role=button],[role=tab],[role=menuitem],[role=switch],[role=option],label:has(input[type=checkbox],input[type=radio])";
const DEEP = 5, DOWN = 90, BACK = 300;
/** A finger that begins to scroll is on a button too, so a touch waits this long. */
export const HOLD = 45;

/** How small a thing of this size gets: some pixels off its longer side, never more than a tenth. */
export const pressedScale = (wide, high) => { const long = Math.max(wide, high, 1); return Math.max(.9, 1 - DEEP / long); };

export function feelPresses(doc, { win = doc.defaultView, calm = () => win.matchMedia("(prefers-reduced-motion: reduce)").matches || doc.documentElement.dataset.motion !== "running" } = {}) {
  let held = null, timer = 0;
  const sink = () => {
    win.clearTimeout(timer); timer = 0; if (!held || held.move || !held.node.isConnected) return;
    held.move = held.node.animate([{ scale: "1" }, { scale: String(held.to) }], { duration: DOWN, easing: "cubic-bezier(.3,0,.4,1)", fill: "forwards" });
  };
  const rise = () => {
    const was = held; held = null; win.clearTimeout(timer); timer = 0; if (!was?.move) return;
    was.node.animate([{ scale: String(was.to) }, { scale: "1" }], { duration: BACK, easing: "cubic-bezier(.2,1.5,.4,1)" }); was.move.cancel();
  };
  doc.addEventListener("pointerdown", event => {
    rise(); if (event.button > 0 || calm()) return;
    const node = event.target?.closest?.(PRESSED); if (!node || node.disabled || node.getAttribute("aria-disabled") === "true" || typeof node.animate !== "function") return;
    const look = win.getComputedStyle(node); if (look.touchAction === "none" || look.scale !== "none" || look.display === "inline") return;
    const { width, height } = node.getBoundingClientRect(); held = { node, to: pressedScale(width, height).toFixed(4), move: null };
    if (event.pointerType === "touch") timer = win.setTimeout(sink, HOLD); else sink();
  }, { capture: true, passive: true });
  // A tap shorter than the wait is still felt.
  doc.addEventListener("pointerup", () => { if (held && !held.move) { sink(); const was = held; win.setTimeout(() => { if (held === was) rise(); }, DOWN); } else rise(); }, { capture: true, passive: true });
  for (const end of ["pointercancel", "dragstart"]) doc.addEventListener(end, () => { if (held && !held.move) held = null; rise(); }, { capture: true, passive: true });
  win.addEventListener("blur", rise);
}
