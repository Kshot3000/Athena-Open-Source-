/**
 * PRESS-1: everything that can be pressed gives way under the finger and comes
 * back. Before, a mouse press showed nothing and a tap on a phone flashed the
 * system's own blue box over the round corners (design.css takes that away).
 *
 * It sinks by the same few pixels whatever its size, in `scale`, which no page
 * needs for a button of its own; the browser draws that without laying out the
 * page again. What is dragged or played (touch-action: none: keys of a piano,
 * pads, handles) has its own answer and is left alone.
 *
 * PRESS-KEPT-1: it sinks around the pressed point, so the point stays on it. It
 * used to sink around its middle, and a press on the outer two or three pixels
 * was let go beside the button and did nothing. Where a button takes the press
 * for a whole line (access.css), the line sinks: a button that sinks takes its
 * stretched `::after` with it, and the press was lost everywhere else.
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
    // In a movement of its own: `scale` alone is drawn without the page's help.
    if (held.at) held.hold = held.node.animate([{ transformOrigin: held.at }, { transformOrigin: held.at }], { duration: DOWN, fill: "forwards" });
  };
  const rise = () => {
    const was = held; held = null; win.clearTimeout(timer); timer = 0; if (!was?.move) return;
    const back = was.node.animate([{ scale: String(was.to) }, { scale: "1" }], { duration: BACK, easing: "cubic-bezier(.2,1.5,.4,1)" }); was.move.cancel();
    if (was.hold) back.onfinish = back.oncancel = () => was.hold.cancel();
  };
  doc.addEventListener("pointerdown", event => {
    rise(); if (event.button > 0 || calm()) return;
    const node = event.target?.closest?.(PRESSED); if (!node || node.disabled || node.getAttribute("aria-disabled") === "true" || typeof node.animate !== "function") return;
    const look = win.getComputedStyle(node); if (look.touchAction === "none" || look.scale !== "none" || look.display === "inline") return;
    const x = event.clientX, y = event.clientY, on = box => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    let what = node, box = node.getBoundingClientRect(), own = look.transform; if (!on(box) && node.offsetParent && node.offsetParent.tagName !== "DIALOG") { what = node.offsetParent; box = what.getBoundingClientRect(); own = win.getComputedStyle(what).transform; }
    held = { node: what, to: pressedScale(box.width, box.height).toFixed(4), move: null, at: (own ?? "none") === "none" && on(box) ? `${(x - box.left).toFixed(1)}px ${(y - box.top).toFixed(1)}px` : "" };
    if (event.pointerType === "touch") timer = win.setTimeout(sink, HOLD); else sink();
  }, { capture: true, passive: true });
  // A tap shorter than the wait is still felt.
  doc.addEventListener("pointerup", () => { if (held && !held.move) { sink(); const was = held; win.setTimeout(() => { if (held === was) rise(); }, DOWN); } else rise(); }, { capture: true, passive: true });
  for (const end of ["pointercancel", "dragstart"]) doc.addEventListener(end, () => { if (held && !held.move) held = null; rise(); }, { capture: true, passive: true });
  win.addEventListener("blur", rise);
}
