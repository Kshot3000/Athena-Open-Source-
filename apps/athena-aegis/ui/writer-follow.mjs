/**
 * WRITER-FOLLOWS-1: the page goes along with the cursor. The engine draws the
 * cursor and leaves the page where it is, so whoever wrote past the bottom of
 * the window did not see their own words any more, and Page Down, Ctrl+End or a
 * long paste seemed to do nothing.
 */
const LINES = 3, QUIET = new Set(["Control", "Shift", "Alt", "Meta", "CapsLock", "Escape", "Tab", "ContextMenu"]), ORDERS = new Set(["a", "c", "f", "h", "p", "s", "o"]), SOON = 2500;

/** How far the page has to go so that the cursor is well inside. A line too far down goes up by a line, a far jump lands a third of the way down. */
export function wayTo(caret, box) {
  const high = box.bottom - box.top, wide = box.right - box.left, line = Math.max(caret.bottom - caret.top, 12), edge = Math.min(line * 1.6, high * .2), side = Math.min(24, wide * .08);
  const up = box.top + edge - caret.top, down = caret.bottom - (box.bottom - edge), near = by => by <= line * LINES + edge;
  return { y: up > 0 ? near(up) ? -up : caret.top - box.top - high * .35 : down > 0 ? near(down) ? down : caret.top - box.top - high * .35 : 0, x: caret.left < box.left + side ? caret.left - box.left - wide * .3 : caret.right > box.right - side ? caret.right - box.left - wide * .7 : 0 };
}

/** @param caret gives the rectangle of the cursor, or nothing */
export function followCaret(stage, caret, { view = stage.ownerDocument.defaultView, now = () => view.performance.now() } = {}) {
  let asked = -Infinity, frame = 0, again = 0;
  const go = () => { frame = 0; const at = caret(); if (!at) return; const { x, y } = wayTo({ left: at.left ?? at.x, right: at.right ?? at.x, top: at.top ?? at.y, bottom: at.bottom ?? at.y + at.height }, stage.getBoundingClientRect()); if (Math.abs(x) > 1 || Math.abs(y) > 1) stage.scrollBy(x, y); };
  // A long paste is laid out a moment after it is told.
  const bring = () => { frame ||= view.requestAnimationFrame(go); view.clearTimeout(again); again = view.setTimeout(go, 160); };
  const ask = () => { asked = now(); };
  stage.addEventListener("keydown", event => { if (!QUIET.has(event.key) && !((event.ctrlKey || event.metaKey) && ORDERS.has(event.key.toLowerCase()))) ask(); }, true);
  for (const kind of ["beforeinput", "paste", "compositionupdate"]) stage.addEventListener(kind, ask, true);
  // Whoever moves the page by hand looks at something else.
  for (const kind of ["wheel", "pointerdown"]) stage.addEventListener(kind, () => { asked = -Infinity; view.clearTimeout(again); }, { capture: true, passive: true });
  return { bring, /** Something changed or the cursor moved: by the writer's own keys, or by something else. */ moved() { if (now() - asked < SOON) bring(); } };
}
