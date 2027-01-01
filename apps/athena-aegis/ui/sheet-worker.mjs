/**
 * SPREADSHEET-1: one open workbook. The page's security policy lets no
 * WebAssembly run in it, and a large file would hold it up, so the engine works
 * here. Every answer brings what the page shows: the cells it looks at, how wide
 * and high they are, and what can be undone.
 */
import { createBook } from "./sheet-engine.mjs";
import { LAST_COLUMN, LAST_ROW, READY, asWritten, parseRows, sumPlan, toTabs } from "./sheet-logic.mjs";
import { planSort } from "./sheet-sort.mjs";

/** So much is read for what is said about a sheet: what is longer is not read in part and called the whole. */
const MOST_ROWS = 20_000, MOST_CELLS = 200_000;
let book = null, held = null;
const number = (row, column) => row > 0 && column > 0 && !!book.text(row, column) && book.kind(row, column) === "number";
const within = area => { const used = book.used(); return { ...area, bottom: Math.min(area.bottom, Math.max(area.top, used.rows)), right: Math.min(area.right, Math.max(area.left, used.columns)) }; };
/** A plain empty cell is not sent. */
function cellOf(row, column) { const text = book.text(row, column), style = book.style(row, column), content = book.content(row, column); return { row, column, text, content, kind: text ? book.kind(row, column) : "", money: book.isMoney(row, column), style }; }
function state({ rows = [], columns = [], wish = {} }) {
  const used = book.used(), down = Math.min(LAST_ROW, Math.max(100, used.rows + 50, wish.rows ?? 0)), right = Math.min(LAST_COLUMN, Math.max(26, used.columns + 6, wish.columns ?? 0));
  return { sheets: book.sheets, sheet: book.sheet, used, merges: book.merged(), frozen: book.frozen(), lines: book.lines(), canUndo: book.canUndo, canRedo: book.canRedo, heights: Float32Array.from({ length: down }, (_, at) => book.height(at + 1)), widths: Float32Array.from({ length: right }, (_, at) => book.width(at + 1)), cells: rows.flatMap(row => columns.map(column => cellOf(row, column))) };
}
const DO = {
  async open(how, { bytes, rows, ready, words }) { const made = await createBook(how, { bytes }); book = made; if (rows) book.put(rows); if (ready) book.ready(READY[ready], text => words[text] ?? text); },
  cells() {}, show(sheet) { book.sheet = sheet; }, addSheet: () => book.addSheet(), nameSheet: name => book.nameSheet(name), dropSheet: () => book.dropSheet(),
  write(row, column, text) { book.write(row, column, text); return { kind: book.kind(row, column), text: book.text(row, column) }; }, clear: area => book.clear(area), look: (area, path, value) => book.look(area, path, value), money: area => book.money(area),
  sum(area, what) { const plan = sumPlan(within(area), number); if (plan.length) book.sum(plan, what); return plan; }, fill: (from, to) => book.fill(from, to), widths: list => { for (const [left, right, width] of list) book.setWidth(left, right, width); },
  addRows: (row, count) => book.addRows(row, count), addColumns: (column, count) => book.addColumns(column, count), dropRows: (row, count) => book.dropRows(row, count), dropColumns: (column, count) => book.dropColumns(column, count), freeze: rows => book.freeze(rows),
  undo: () => book.undo(), redo: () => book.redo(), edge: (row, column, key) => book.edge(row, column, key), rows: () => book.rows(), grids: () => book.grids(), save: () => book.toXlsx(),
  /** The whole sheet for what is said about it, and what that changes, one small step after the other. `cut` when there is more than can be read at once. */
  all() { const used = book.used(), columns = Math.min(26, used.columns), rows = Math.min(MOST_ROWS, used.rows, Math.floor(MOST_CELLS / Math.max(1, columns))), texts = book.grid().slice(0, rows).map(line => line.slice(0, columns)); return { cells: texts.map((line, row) => line.map((text, column) => String(book.content(row + 1, column + 1) ?? ""))), texts, cut: rows < used.rows || columns < used.columns }; },
  // SHEET-SORT-1.
  table: (row, column, named) => book.table(row, column, named), find: (words, start) => book.find(words, start), line(row) { return (book.grid()[row - 1] ?? []).slice(0, 26); },
  /** @param wish { keys } as it was said, or { row, column, keys, named } for the table around a cell */
  sort(wish) { const plan = wish.row ? { table: book.table(wish.row, wish.column, wish.named ?? null), keys: wish.keys } : planSort(wish, book.tables()); if (!plan.table) return plan.miss ? plan : { miss: "table" }; const did = book.sort(plan.table, plan.keys); return { ...plan, ...did }; },
  steps: list => { for (const [what, ...args] of list) DO[what](...args); return list.length; }, undoMany: count => { for (let at = 0; at < count && book.canUndo; at++) book.undo(); return true; },
  /** What the line under the cells says, and the words for the clipboard, which must be there at the moment of copying. */
  facts(area) { const real = within(area), small = (real.bottom - real.top + 1) * (real.right - real.left + 1) <= 20_000, one = area.top === area.bottom && area.left === area.right; return { ...(!one && book.facts(area)), copy: small ? book.copy(real).csv : null }; },
  hold(area, cut) { held = { ...book.copy(within(area)), cut }; return held.csv; },
  /** What was copied here comes with its formulas and looks; words from elsewhere are rows of a table. */
  paste(row, column, text) { const same = held && held.csv.replace(/\r/g, "").trimEnd() === text.replace(/\r/g, "").trimEnd(), got = same ? book.putCopy(row, column, held, held.cut) : book.paste(row, column, toTabs(parseRows(text, "\t").map(row => row.map(cell => asWritten(cell))))); if (same && held.cut) held = null; return got; },
  /** The longest words of each column, for the page to measure. */
  longest(columns) { const used = book.used(); return (columns ?? Array.from({ length: Math.min(60, used.columns) }, (_, at) => at + 1)).map(column => ({ column, cells: Array.from({ length: Math.min(400, used.rows) }, (_, at) => book.text(at + 1, column) && { text: book.text(at + 1, column), style: book.style(at + 1, column) }).filter(Boolean).sort((a, b) => b.text.length - a.text.length).slice(0, 12) })); },
};
addEventListener("message", async ({ data: { id, what, args, look } }) => {
  try { const value = await DO[what](...args); postMessage({ id, value, state: look && book ? state(look) : null }); }
  catch (error) { postMessage({ id, error: { message: String(error?.message ?? error), broken: error instanceof WebAssembly.RuntimeError, tooBig: error?.tooBig === true } }); }
});
