// FULL-ROWS-1: a shelf of cards ends in a full row. Where cards are missing at the end, as many of them stand over two
// columns: the first on the left, the next one a row lower on the right, so that the page has a rhythm and no hole.

/** Which of `count` cards are wide on a shelf with `columns`, as places from 0. None when a row could not be filled. */
export function wideOnes(count, columns) {
  const holes = columns > 1 ? (columns - count % columns) % columns : 0;
  if (!holes || count < holes * (columns - 1)) return [];
  return Array.from({ length: holes }, (_, row) => row * (columns - 1) + (row % 2 ? columns - 2 : 0));
}

/** @param shelf a grid of cards that is on the screen */
export function fillRows(shelf) {
  const cards = [...shelf.children], seen = cards.filter(card => card.offsetWidth > 0), style = getComputedStyle(shelf);
  const wide = style.display === "grid" && seen.every(card => card.querySelector(".ability-look")) ? new Set(wideOnes(seen.length, style.gridTemplateColumns.split(" ").length).map(at => seen[at])) : new Set();
  for (const card of cards) if (card.classList.contains("ability-wide") !== wide.has(card)) card.classList.toggle("ability-wide", wide.has(card));
}
