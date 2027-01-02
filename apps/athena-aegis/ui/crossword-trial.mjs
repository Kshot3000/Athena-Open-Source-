/**
 * CROSS-LIVE-1: beside the list of one's own words they already lie across each
 * other, as tiles on the board, and lie anew when a word comes or goes. Until
 * the first word the example in the field lies there, pale. For the eye only:
 * the puzzle itself is laid when "Make it" is pressed.
 */
import { chances, weaveOwn } from "./crossword-logic.mjs";

/** The tiles of these words: {cols, rows, tiles: {letter, at}[], left}. The same words always lie the same way. */
export function trialOf(words) {
  if (!words.length) return null;
  const { laid, left } = weaveOwn(words, chances(words.join())), cols = Math.max(...laid.map(({ word, col, down }) => col + (down ? 1 : word.length))), rows = Math.max(...laid.map(({ word, row, down }) => row + (down ? word.length : 1))), sheet = new Map();
  for (const { word, row, col, down } of laid) [...word].forEach((letter, step) => sheet.set((row + (down ? step : 0)) * cols + col + (down ? 0 : step), letter));
  return { cols, rows, left, tiles: [...sheet].sort(([a], [b]) => a - b).map(([at, letter]) => ({ at, letter })) };
}

/** @param node where the board lies  @returns {(words: string[], sample?: boolean) => void} */
export function createTrial(node) {
  const document = node.ownerDocument, board = document.createElement("div"); board.className = "cw-trial-board"; board.translate = false; node.append(board); let shown = "", before = new Map();
  return (words, sample = false) => {
    const key = `${sample} ${words.join()}`; if (key === shown) return; shown = key; const trial = trialOf(words); node.hidden = !trial; if (!trial) return;
    node.toggleAttribute("data-sample", sample); board.style.setProperty("--cols", Math.max(trial.cols, 5)); board.style.setProperty("--rows", Math.max(trial.rows, 5)); const now = new Map();
    const over = Math.max(0, 5 - trial.cols) / 2 | 0, under = Math.max(0, 5 - trial.rows) / 2 | 0;
    board.replaceChildren(...trial.tiles.map(({ at, letter }) => {
      const tile = document.createElement("span"), row = Math.floor(at / trial.cols) + under + 1, col = at % trial.cols + over + 1; tile.className = "cw-tile"; tile.style.gridArea = `${row}/${col}`; tile.textContent = letter;
      now.set(`${row} ${col}`, letter); if (!sample && before.get(`${row} ${col}`) !== letter) tile.dataset.new = ""; return tile;
    })); before = now;
  };
}
