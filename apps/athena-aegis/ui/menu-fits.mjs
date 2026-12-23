// MENU-FITS-1: in a low window the menu column gives up room in steps, so that
// Find, Settings and "Built by" never leave the screen. On a laptop with 768
// lines the column needed more than the window has: Settings was cut off and
// the rest could only be reached by scrolling a column that shows no scroll
// bar. First the list of recent chats shrinks to one row, then the rows of the
// menu stand closer ("close"), then the list goes ("low"; the magnifier beside
// "Recent chats" still opens every chat), and last its heading ("lowest").

/** The steps, from all the room there is to the least. */
export const ROOMS = Object.freeze(["", "close", "low", "lowest"]);

/**
 * Sets the first step at which the column fits its window, and returns it.
 * `column` needs scrollHeight, clientHeight and dataset; the style sheet does
 * the rest from `data-room`. Where nothing fits, the last step stays and the
 * column scrolls as it always could.
 */
export function fitMenu(column) {
  let room = ROOMS[0];
  for (room of ROOMS) {
    if (room) column.dataset.room = room; else delete column.dataset.room;
    if (column.scrollHeight <= column.clientHeight + 1) break;
  }
  return room;
}

/** Fits the column now and whenever its window or one of its parts changes size. */
export function watchMenu(column) {
  if (typeof ResizeObserver !== "function") return fitMenu(column);
  let last = "";
  const watch = new ResizeObserver(() => {
    // Fitting changes the parts it measures. The same sizes twice in a row mean it has settled.
    const sizes = `${column.clientHeight} ${[...column.children].map(part => part.hidden ? 0 : part.offsetHeight).join(" ")}`;
    if (sizes === last) return;
    fitMenu(column);
    last = `${column.clientHeight} ${[...column.children].map(part => part.hidden ? 0 : part.offsetHeight).join(" ")}`;
  });
  watch.observe(column);
  for (const part of column.children) watch.observe(part);
  return fitMenu(column);
}
