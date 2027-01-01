/**
 * CROSS-OWN-1: a crossword for paper. The board with its numbers and the clues
 * on the first page, the solution on one of its own, so it can be kept back.
 */
const NS = "http://www.w3.org/2000/svg", CELL = 36;

/** @param letters whether the solution stands in it */
function board(document, { rows, cols, full, words }, letters) {
  const part = (name, values, text) => { const node = document.createElementNS(NS, name); for (const [key, value] of Object.entries(values)) node.setAttribute(key, value); if (text !== undefined) node.textContent = text; return node; };
  const numbers = new Map(words.map(each => [each.cells[0], each.number])), sheet = part("svg", { viewBox: `-1 -1 ${cols * CELL + 2} ${rows * CELL + 2}`, role: "img", style: `width:${Math.min(cols * (letters ? 9 : 12), letters ? 100 : 130)}mm` });
  for (const [at, letter] of full.entries()) {
    if (!letter) continue; const x = at % cols * CELL, y = Math.floor(at / cols) * CELL;
    sheet.append(part("rect", { x, y, width: CELL, height: CELL, fill: "none", stroke: "#000", "stroke-width": 1.4 }));
    if (numbers.has(at)) sheet.append(part("text", { x: x + 3, y: y + 11, "font-size": 10 }, numbers.get(at)));
    if (letters) sheet.append(part("text", { x: x + CELL / 2, y: y + 27, "font-size": 19, "text-anchor": "middle" }, letter));
  }
  return sheet;
}
/** @param game rows, cols, full and words with their numbers and clues  @param title what stands over it */
export function onPaper(document, game, translate = text => text, title = "") {
  const make = (tag, className = "", text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; }, sheet = make("div", "cw-paper"), clues = make("div", "cw-paper-clues");
  for (const [name, down] of [["Across", false], ["Down", true]]) { const side = make("div"), list = make("ol"); for (const { number, clue } of game.words.filter(each => each.down === down)) { const line = make("li", "", clue); line.value = number; list.append(line); } side.append(make("h2", "", translate(name)), list); clues.append(side); }
  const end = make("section", "cw-paper-end"); end.append(make("h2", "", translate("Solution")), board(document, game, true)); if (title) sheet.append(make("h1", "", title)); sheet.append(board(document, game, false), clues, end); return sheet;
}
