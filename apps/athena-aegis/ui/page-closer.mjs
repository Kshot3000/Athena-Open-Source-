/* PAGE-CLOSER-1: a finished page that is too small to read comes up close, at the
 * spot that was pressed. Pressing again, pressing "Closer" again, Escape or
 * Android's back shows the whole page. Two fingers, or the wheel with Ctrl, set any
 * size between. The stage scrolls by itself, so a finger, the arrow keys and a
 * screen reader move over the page as over any other; a mouse drags it. */

/** Up to four times the whole page; below this it counts as the whole page again. */
const MOST = 4, WHOLE = 1.08;
/** How many screen points one point of the page gets up close, so that its words are as large as in a chat. */
const READS = 1.25;

/** The size that reads, for a page `width` points wide that is shown `wide` screen points wide. */
export const readingSize = (width, wide, unit = 1) => wide > 0 ? Math.min(MOST, Math.max(1.5, width * READS * unit / wide)) : 1.5;
/** A size somebody set by hand, kept within what there is. */
export const settledSize = size => !(size >= WHOLE) ? 1 : Math.min(MOST, size);

/**
 * @param stage the part that scrolls, with the pages as pictures in it
 * @param host.button turns it on and off, `host.width` of the page in its own points
 * @param host.moves whether things may move now
 */
export function createPageCloser(root, stage, { button, width, moves = () => false }) {
  const view = root.ownerDocument.defaultView; let size = 1, rolled = 1, drag = null, moved = false, pinch = null;
  const pages = () => [...stage.querySelectorAll("svg")], middle = () => { const box = stage.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + Math.min(box.height, view.innerHeight) / 2 }; };
  const pageAt = ({ x, y }) => { const all = pages().map(page => ({ page, box: page.getBoundingClientRect() })); return all.find(({ box }) => y <= box.bottom) ?? all.at(-1); };

  /** The point of the page under `at` stays there, as far as the page reaches. */
  function set(wish, at = middle(), { glide = false } = {}) {
    const next = settledSize(wish), held = pageAt(at); if (next === size || !held) return;
    const { page, box } = held, across = (at.x - box.left) / box.width, down = (at.y - box.top) / box.height;
    size = rolled = next; stage.style.setProperty("--near", String(size)); root.toggleAttribute("data-near", size > 1); button.setAttribute("aria-pressed", String(size > 1));
    const now = page.getBoundingClientRect(); stage.scrollLeft += now.left + across * now.width - at.x; stage.scrollTop += now.top + down * now.height - at.y; if (glide) fromStart(at);
    if (!glide || !moves()) return;
    const end = page.getBoundingClientRect(); page.animate([{ transformOrigin: "0 0", transform: `translate(${box.left - end.left}px,${box.top - end.top}px) scale(${box.width / end.width})` }, { transformOrigin: "0 0", transform: "none" }], { duration: 280, easing: "cubic-bezier(.2,.8,.2,1)" });
  }
  /** No line begins half outside: the stage moves left to where the lines in sight begin, as long as the pressed spot stays in sight. */
  function fromStart({ x }) {
    const held = stage.getBoundingClientRect(), edge = held.left + 14, room = held.right - 24 - x;
    const cut = [...stage.querySelectorAll("svg text")].map(node => node.getBoundingClientRect()).filter(box => box.bottom > held.top && box.top < held.bottom && box.left < edge && box.right > held.left).map(box => edge - box.left).filter(by => by <= room);
    if (cut.length) stage.scrollLeft -= Math.max(...cut);
  }
  const whole = () => set(1, undefined, { glide: true });
  function turn(at) { if (size > 1) return set(1, at, { glide: true }); const box = pages()[0]?.getBoundingClientRect(); if (box) set(readingSize(width(), box.width, parseFloat(view.getComputedStyle(root).fontSize) / 16 || 1), at, { glide: true }); }

  button.addEventListener("click", () => {
    // From the button it begins where reading begins: at the first words in sight.
    const held = stage.getBoundingClientRect(), first = [...stage.querySelectorAll("svg text")].map(node => node.getBoundingClientRect()).find(box => box.top >= held.top && box.bottom <= held.bottom); turn(first ? { x: first.left, y: first.top } : middle());
  });
  stage.addEventListener("click", event => { if (moved) { moved = false; return; } if (event.target.closest("svg") && !String(view.getSelection?.() ?? "")) turn({ x: event.clientX, y: event.clientY }); });
  // A touchpad sends many small steps, so they add up in `rolled` until they are a size of their own.
  stage.addEventListener("wheel", event => { if (!event.ctrlKey) return; event.preventDefault(); const wish = Math.max(1, Math.min(MOST, rolled * Math.exp(-Math.max(-60, Math.min(60, event.deltaY)) * .006))); set(wish, { x: event.clientX, y: event.clientY }); rolled = wish; }, { passive: false });

  // A mouse takes hold of the page. A finger scrolls it as it is.
  stage.addEventListener("pointerdown", event => { moved = false; if (size > 1 && event.pointerType === "mouse" && event.button === 0 && event.target.closest("svg")) { event.preventDefault(); stage.focus({ preventScroll: true }); drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: stage.scrollLeft, top: stage.scrollTop }; } });
  stage.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return; const x = event.clientX - drag.x, y = event.clientY - drag.y;
    if (!moved && Math.hypot(x, y) < 5) return; if (!moved) { moved = true; stage.setPointerCapture(drag.id); stage.dataset.held = ""; }
    stage.scrollLeft = drag.left - x; stage.scrollTop = drag.top - y;
  });
  for (const kind of ["pointerup", "pointercancel"]) stage.addEventListener(kind, () => { drag = null; delete stage.dataset.held; });

  const fingers = ({ touches: [a, b] }) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, apart: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) });
  stage.addEventListener("touchstart", event => { pinch = event.touches.length === 2 ? { ...fingers(event), size } : null; if (pinch) event.preventDefault(); }, { passive: false });
  stage.addEventListener("touchmove", event => {
    if (!pinch || event.touches.length !== 2) return; event.preventDefault(); const now = fingers(event); if (pinch.apart < 1) return;
    stage.scrollLeft += pinch.x - now.x; stage.scrollTop += pinch.y - now.y; pinch.x = now.x; pinch.y = now.y; set(pinch.size * now.apart / pinch.apart, now);
  }, { passive: false });
  for (const kind of ["touchend", "touchcancel"]) stage.addEventListener(kind, () => { pinch = null; });

  // One step back at a time: first the whole page, then out of it.
  root.addEventListener("cancel", event => { if (event.target === root && size > 1 && stage.getClientRects().length) { event.preventDefault(); whole(); button.focus({ preventScroll: true }); } });
  root.addEventListener("close", () => set(1));
  return { get isNear() { return size > 1; }, whole: () => set(1) };
}
