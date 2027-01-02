// GHOST-LINES-1: what stands on a screen, a paper, a table or a board while her
// model works and the first word has not come yet. Lines of light or ink write
// themselves, a quill goes along on paper. They hold no words, so nothing is made
// up, and a screen reader does not meet them. The look is in dialogs.css.
/** How far in, how wide (in percent) and in which tone each line is. */
const ROWS = {
  code: [[0, 34, "gold"], [0, 52], [1, 44, "blue"], [1, 61], [2, 38, "gold"], [2, 49, "blue"], [1, 27], [0, 18, "gold"], [0, 46, "blue"], [1, 57]],
  slide: [[0, 62, "head"], [0, 44, "head"], [0, 52, "gold"]],
  paper: [[0, 58, "head"], [0, 96], [0, 91], [0, 98], [0, 54], [0, 40, "head"], [0, 94], [0, 98], [0, 88], [0, 37], [1, 62], [1, 71], [1, 49]],
  few: [[0, 96], [0, 91], [0, 98], [0, 54]],
};
ROWS.page = ROWS.paper;
const CARDS = 5, CARD = [[0, 74], [0, 100], [0, 58]];
const CYCLE = { code: [8, .34], slide: [6, .5], paper: [15, .78], page: [15, .78], few: [7, .6], deck: [11, .5] };
// A small crossword of her own: column, row and letter, word after word.
const BOARD = [["ATHENA", 4, 0, true], ["OLIVE", 0, 3], ["OWL", 0, 3, true], ["TREE", 4, 1], ["NIGHT", 4, 4]];
const TABLE = { rows: 7, wide: [70, 46, 58, 40] };

/**
 * @param {Document} document  @param {"code"|"slide"|"paper"|"page"|"few"|"table"|"board"|"deck"} look
 * @returns {HTMLElement} decoration only
 */
export function ghostLines(document, look) {
  const all = document.createElement("div"), make = (name, at) => { const node = document.createElement("i"); node.className = name; node.style.setProperty("--at", at); return node; };
  all.className = "ghost"; all.dataset.look = look; all.setAttribute("aria-hidden", "true");
  if (CYCLE[look]) { all.style.setProperty("--turn", `${CYCLE[look][0]}s`); all.style.setProperty("--gap", `${CYCLE[look][1]}s`); }
  if (look === "board") {
    const taken = new Map(); for (const [word, column, row, down] of BOARD) [...word].forEach((letter, k) => { const x = column + (down ? 0 : k), y = row + (down ? k : 0); if (!taken.has(`${x} ${y}`)) taken.set(`${x} ${y}`, [x, y, letter]); });
    all.append(...[...taken.values()].map(([x, y, letter], at) => { const tile = make("ghost-tile", at); tile.style.gridArea = `${y + 1}/${x + 1}`; tile.dataset.letter = letter; return tile; }));
  } else if (look === "table") {
    for (let row = 0; row < TABLE.rows; row++) TABLE.wide.forEach((wide, column) => { const cell = make("ghost-cell", row * TABLE.wide.length + column); if (!row) cell.dataset.head = ""; cell.style.setProperty("--wide", `${wide - row * 7 % 19}%`); all.append(cell); });
  } else if (look === "deck") {
    for (let at = 0; at < CARDS; at++) { const card = make("ghost-card", at); card.style.setProperty("--lean", at - (CARDS - 1) / 2); card.append(...CARD.map(([inward, wide], k) => { const line = make("ghost-line", at * CARD.length + k); line.style.setProperty("--in", inward); line.style.setProperty("--wide", `${wide}%`); return line; })); all.append(card); }
  } else {
    all.append(...ROWS[look].map(([inward, wide, tone], at) => { const line = make("ghost-line", at); if (tone) line.dataset.tone = tone; line.style.setProperty("--in", inward); line.style.setProperty("--wide", `${wide}%`); return line; }));
  }
  return all;
}
