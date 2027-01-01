/**
 * NO-SLIP-1: what one press took away comes back with the next one.
 *
 * The button stands beside the words that say what is gone, and it goes with
 * them: a view calls `off()` whenever it says something else. Ctrl+Z presses it
 * too (view-frame.mjs).
 *
 * @param node the words  @param words translates  @param gone() is told when the offer ends without being taken
 */
export function undoBeside(node, words = text => text) {
  const button = node.ownerDocument.createElement("button"); let back = null, over = null;
  button.type = "button"; button.className = "said-undo"; button.dataset.took = "undo"; button.textContent = words("Undo"); button.hidden = true; node.after(button);
  const off = () => { const end = over; back = over = null; button.hidden = true; end?.(); };
  button.addEventListener("click", () => { const act = back; over = null; off(); act?.(); });
  return {
    /** @param act puts it back  @param end is called once the offer is over, when nothing was put back */
    offer(act, end = null) { off(); back = act; over = end; button.hidden = false; }, off,
    get on() { return !!back; },
  };
}
