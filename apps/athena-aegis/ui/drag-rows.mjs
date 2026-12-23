/**
 * LISTS-6: rows taken by hand. The row itself waits in the gap where it would
 * land, the others make room, and its words follow the pointer. A mouse can
 * take a row anywhere; a finger takes it by the grip, so that a list still
 * scrolls. Pressing without moving stays a press.
 */
const FAR = 6, EDGE = 44;

/**
 * @param {HTMLElement} root the window
 * @param {object} parts `scroll` is what scrolls, `groups()` are the lists of
 *   rows from top to bottom, `goal(node)` is another place to drop on, or null
 * @param {object} did `begin(row)`, `drop(row, goal)`, `cancel()`
 */
export function createRowDrag(root, { row, grip, scroll, groups, goal, words, motion = () => true }, did) {
  const document = root.ownerDocument, view = document.defaultView; let held = null, pressed = 0;
  // From the top of what holds the scrolling part, whatever is positioned in between.
  const topOf = node => { let y = 0; for (let at = node; at && at !== scroll.offsetParent; at = at.offsetParent) y += at.offsetTop; return y; };
  const rowsOf = list => [...list.children].filter(node => node.matches(row));

  function begin() {
    held.began = true; held.from = [held.row.parentElement, held.row.nextElementSibling]; root.dataset.moving = ""; held.row.dataset.held = "";
    try { root.setPointerCapture(held.pointer); } catch { /* The pointer has gone already. */ }
    held.ghost = Object.assign(document.createElement("div"), { className: "drag-ghost", textContent: words(held.row), translate: false }); held.ghost.setAttribute("aria-hidden", "true"); held.ghost.toggleAttribute("data-touch", held.touch); root.append(held.ghost);
    did.begin?.(held.row); glide();
  }
  /** Close to an edge the list goes on scrolling, as long as the pointer stays there. */
  function glide() {
    if (!held?.began) return;
    const box = scroll.getBoundingClientRect(), near = held.goal ? 0 : held.y < box.top + EDGE ? held.y - box.top - EDGE : held.y > box.bottom - EDGE ? held.y - box.bottom + EDGE : 0, was = scroll.scrollTop;
    // A row taken right at the edge doesn't set the list off by itself.
    if (!near || Math.sign(near) * (held.y - held.fromY) > 20) held.free = true;
    if (near && held.free) { scroll.scrollTop += Math.max(-14, Math.min(14, near / 4)); if (scroll.scrollTop !== was) settle(); }
    held.frame = view.requestAnimationFrame(glide);
  }
  /** Where the row would land. Measured without the movement of the others. */
  function settle() {
    const y = held.y - scroll.getBoundingClientRect().top + scroll.scrollTop + topOf(scroll), lists = groups();
    const list = lists.find((each, i) => i === lists.length - 1 || y < (topOf(each) + each.offsetHeight + topOf(lists[i + 1])) / 2) ?? held.row.parentElement;
    const next = rowsOf(list).filter(node => node !== held.row).find(node => y < topOf(node) + node.offsetHeight / 2) ?? null;
    for (const each of lists) each.toggleAttribute("data-over", each === list);
    const now = held.row.nextElementSibling; if (held.row.parentElement === list && (now === next || !next && !now)) return;
    const all = lists.flatMap(rowsOf), was = new Map(all.map(node => [node, topOf(node)]));
    list.insertBefore(held.row, next);
    if (motion()) for (const node of all) { const by = was.get(node) - topOf(node); if (by && node !== held.row) node.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], { duration: 170, easing: "cubic-bezier(.2,.8,.2,1)" }); }
  }
  function move(event) {
    if (event.pointerId !== held?.pointer) return;
    held.x = event.clientX; held.y = event.clientY;
    if (!held.began) { if (Math.hypot(held.x - held.fromX, held.y - held.fromY) < FAR) return; begin(); }
    event.preventDefault();
    const over = goal(document.elementFromPoint(held.x, held.y)); if (over !== held.goal) { held.goal?.removeAttribute("data-drop"); over?.setAttribute("data-drop", ""); held.goal = over; }
    held.ghost.style.transform = `translate(${held.x}px,${held.y}px)`; if (!over) settle(); else for (const each of groups()) each.removeAttribute("data-over");
  }
  function end(keep) {
    const was = held; held = null; if (!was?.began) return;
    view.cancelAnimationFrame(was.frame); was.ghost.remove(); was.goal?.removeAttribute("data-drop"); delete root.dataset.moving; delete was.row.dataset.held; for (const each of groups()) each.removeAttribute("data-over");
    try { root.releasePointerCapture(was.pointer); } catch { /* It is free already. */ }
    // The press that ends a move opens nothing.
    pressed = view.performance.now();
    if (!keep) return did.cancel();
    if (was.goal || was.row.parentElement !== was.from[0] || was.row.nextElementSibling !== was.from[1]) did.drop(was.row, was.goal); else did.cancel();
  }
  scroll.addEventListener("pointerdown", event => {
    const node = event.target.closest?.(row), held1 = node && groups().includes(node.parentElement); if (held || !held1 || event.button || event.target.closest("input") || event.pointerType !== "mouse" && !event.target.closest(grip)) return;
    held = { row: node, pointer: event.pointerId, fromX: event.clientX, fromY: event.clientY, x: event.clientX, y: event.clientY, began: false, goal: null, touch: event.pointerType !== "mouse" };
  });
  root.addEventListener("pointermove", move);
  root.addEventListener("pointerup", event => { if (event.pointerId === held?.pointer) end(true); });
  root.addEventListener("pointercancel", event => { if (event.pointerId === held?.pointer) end(false); });
  root.addEventListener("click", event => { if (view.performance.now() - pressed < 60) { event.preventDefault(); event.stopPropagation(); } }, true);
  // Esc puts it back, and leaves the window open. A row on its way has lost the keyboard, so the whole page hears it.
  document.addEventListener("keydown", event => { if (held?.began && event.key === "Escape") { event.preventDefault(); event.stopPropagation(); end(false); } }, true);
  root.addEventListener("dragstart", event => { if (held) event.preventDefault(); });
  root.addEventListener("close", () => end(false));
  return { get busy() { return !!held?.began; } };
}
