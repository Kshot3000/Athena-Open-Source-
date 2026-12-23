/**
 * ASK-AGAIN-1: the up arrow in an empty Ask box brings back what was asked
 * before, to ask it again or to change a word first. Up again goes further
 * back, down comes forward and ends at the empty box. Once the words are
 * changed they are the owner's own, and the arrows move the cursor as always.
 *
 * Pure logic, for both boxes: the one in her window and the bar over other
 * programs. It only says which words to show; the box does the rest.
 */

/** @param {() => Iterable<string>} asked what was asked so far, the oldest first */
export function createRecall(asked) {
  // The words this put into the box. While the box still holds them, the arrows go on from there.
  let shown = null;
  const earlier = () => {
    const list = [];
    for (const said of asked()) { const text = String(said ?? "").trim(); if (text && list.at(-1) !== text) list.push(text); }
    return list;
  };
  return {
    /**
     * The words to show for this key, or null to leave the key to the box.
     * @param {string} key "ArrowUp" or "ArrowDown"
     * @param {{ value: string, start?: number, end?: number }} box what it holds and where its cursor is
     */
    key(key, { value, start = value.length, end = start }) {
      const mine = shown !== null && value === shown;
      if (!mine) shown = null;
      if (key === "ArrowUp") {
        // Words of their own stay. In the words she brought back, the top line leads further back.
        if (mine ? start !== end || value.slice(0, start).includes("\n") : value !== "") return null;
        const list = earlier(), at = (mine ? list.lastIndexOf(shown) : list.length) - 1;
        if (at < 0) return mine ? shown : null;
        return shown = list[at];
      }
      if (key === "ArrowDown") {
        if (!mine || start !== end || value.slice(end).includes("\n")) return null;
        const list = earlier(), at = list.lastIndexOf(shown) + 1;
        if (at <= 0 || at >= list.length) { shown = null; return ""; }
        return shown = list[at];
      }
      return null;
    },
  };
}

/** Put the key through the recall and the words into the box. Says whether it took the key. */
export function recallInto(recall, event, box) {
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown" || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return false;
  const words = recall.key(event.key, { value: box.value, start: box.selectionStart, end: box.selectionEnd });
  if (words === null) return false;
  event.preventDefault();
  if (box.value !== words) { box.value = words; box.dispatchEvent(new Event("input", { bubbles: true })); }
  box.setSelectionRange(words.length, words.length);
  return true;
}
