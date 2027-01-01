/**
 * SPREADSHEET-1: IronCalc (ui/vendor/ironcalc), which reads and writes Excel
 * files and works out the formulas, on this device. It runs in a worker
 * (sheet-worker.mjs), and loads when a sheet is opened, not before.
 */
import { LAST_COLUMN, asWritten, homeFigures, rangeName, sheetRef, toTabs } from "./sheet-logic.mjs";
import { wholeBook } from "./sheet-repair.mjs";

let loading = null;
/** @param bytes of the engine, for the tests; in the app it loads itself */
export function loadEngine(bytes) { return loading ??= import("./vendor/ironcalc/wasm.js").then(async module => { await module.default({ module_or_path: bytes ?? new URL("./vendor/ironcalc/wasm_bg.wasm", import.meta.url) }); return module; }); }

/** How numbers and dates are read and written, and the names of the functions: SUM, or SUMME in German. */
export function tongueOf(language, region = "") {
  const short = String(language).slice(0, 2); if (short === "en") return { locale: /^en-(?!US|CA|PH)/i.test(region) ? "en-GB" : "en", words: "en" };
  // IronCalc has no Portuguese; Spanish writes numbers and dates the same way.
  return ["de", "fr", "es", "it"].includes(short) ? { locale: short, words: short } : short === "pt" ? { locale: "es", words: "en" } : { locale: "en", words: "en" };
}
/** The look of an amount in the money of this place, as Excel writes it. */
export function moneyFormat(language, currency) {
  const list = new Intl.NumberFormat(language, { style: "currency", currency, currencyDisplay: "narrowSymbol" }).formatToParts(1), at = list.findIndex(({ type }) => type === "currency"), sign = `"${list[at].value}"`, cents = list.some(({ type }) => type === "fraction") ? "#,##0.00" : "#,##0";
  const space = list.some(({ type, value }) => type === "literal" && /\s/.test(value)) ? " " : ""; return at === 0 ? `${sign}${space}${cents};-${sign}${space}${cents}` : `${cents}${space}${sign}`;
}
const LOOK = { bold: [["font.b", "true"]], head: [["font.b", "true"], ["fill.color", "#1D4E89"], ["font.color", "#FFFFFF"]] };

/** @param how { language, region, zone, currency } */
export async function createBook(how, { bytes = null } = {}) {
  if (bytes) bytes = await wholeBook(bytes);
  const { Model } = await loadEngine(), { locale, words } = tongueOf(how.language, how.region); let zone = how.zone;
  const make = () => bytes ? Model.fromXlsx(bytes, "Book", locale, zone, words) : new Model("Book", locale, zone, words);
  let m;
  try { m = make(); } catch (error) { if (error instanceof WebAssembly.RuntimeError || zone === "UTC") throw error; zone = "UTC"; m = make(); }
  // A file need not hold the results of its formulas, so they are worked out anew.
  if (bytes) m.evaluate();
  const format = moneyFormat(how.language, how.currency); let twin = null;
  const area = ({ top, left, bottom, right }) => ({ sheet: m.getSelectedSheet(), row: top, column: left, width: right - left + 1, height: bottom - top + 1 });
  /** Every change goes through here: what was worked out beside the book is no longer true. */
  const change = act => { twin?.free(); twin = null; return act(); };
  const here = () => m.getSelectedSheet(), pick = (row, column) => m.setSelectedCell(row, column);
  /** Written the English way, whatever the owner's language. */
  const plain = act => { m.setLanguage("en"); try { return act(); } finally { m.setLanguage(words); } };
  const paint = (range, path, value) => m.updateRangeStyle(area(range), path, value);
  const book = {
    get sheets() { return m.getWorksheetsProperties().map(({ name, state }, at) => ({ name, at, hidden: state !== "visible" })); },
    get sheet() { return here(); }, set sheet(at) { m.setSelectedSheet(at); },
    addSheet: () => change(() => { m.newSheet(); m.setSelectedSheet(m.getWorksheetsProperties().length - 1); }), nameSheet: name => change(() => m.renameSheet(here(), name)),
    dropSheet: () => change(() => { const at = here(); m.deleteSheet(at); m.setSelectedSheet(Math.max(0, at - 1)); }),
    text: (row, column) => m.getFormattedCellValue(here(), row, column), content: (row, column) => m.getCellContent(here(), row, column),
    /** "number", "text", "yes" or "error" */
    kind: (row, column) => ({ 1: "number", 2: "text", 4: "yes", 16: "error" })[m.getCellType(here(), row, column)] ?? "number",
    style: (row, column) => { const { style } = m.getCellStyle(here(), row, column), color = value => value && typeof value !== "string" ? m.resolveColor(value) : value || ""; return { bold: !!style.font?.b, italic: !!style.font?.i, under: !!style.font?.u, strike: !!style.font?.strike, size: style.font?.sz ?? 12, color: color(style.font?.color), fill: color(style.fill?.color), align: style.alignment?.horizontal ?? "general", wrap: !!style.alignment?.wrap_text, format: style.num_fmt ?? "general" }; },
    width: column => m.getColumnWidth(here(), column), height: row => m.getRowHeight(here(), row), merged: () => m.getMergedCells(here()), frozen: () => ({ rows: m.getFrozenRowsCount(here()), columns: m.getFrozenColumnsCount(here()) }), lines: () => m.getShowGridLines(here()),
    /** TABLE-ASK-1: every sheet that is not hidden, its figures with all their digits and its days as 2026-12-31, for what is asked about the file. */
    grids(most = 400_000) {
      const old = here(), looks = new Map(); let left = most, cut = false;
      /** What a figure is, by how its cell is written: a day, a share of a hundred, money or a plain one. */
      const sort = (row, column) => { const look = book.style(row, column).format ?? ""; if (!looks.has(look)) { const bare = look.replace(/"[^"]*"|\\.|\[(?![$hms])[^\]]*\]/gi, ""); looks.set(look, /[dy]/i.test(bare.replace(/\[[^\]]*\]|general|red|yellow|standard/gi, "")) ? "day" : /%/.test(bare) ? "percent" : /\[?[hs]\]?:?|am\/pm/i.test(bare.replace(/general|standard/gi, "")) ? "clock" : /[$€£¥₹]/.exec(look)?.[0] ?? ""); } return looks.get(look); };
      const day = serial => new Date(Math.round((serial - 25569) * 86400000)).toISOString().slice(0, 10);
      const cell = (row, column) => {
        const text = m.getFormattedCellValue(here(), row, column); if (!text || m.getCellType(here(), row, column) !== 1) return text; const raw = m.getCellContent(here(), row, column), what = sort(row, column); if (what === "clock") return text;
        const value = raw.startsWith("=") ? NaN : plain(() => Number(m.getCellContent(here(), row, column))); if (!Number.isFinite(value)) return text;
        return what === "day" ? value > 366 && value < 110000 ? day(value) : text : what === "percent" ? `${Number((value * 100).toPrecision(12))}%` : what ? `${value < 0 ? "-" : ""}${what}${Math.abs(value)}` : String(value);
      };
      try { return book.sheets.filter(({ hidden }) => !hidden).map(({ name, at }) => { m.setSelectedSheet(at); const { rows, columns } = book.used(), wide = Math.min(columns, 60), high = Math.min(rows, Math.floor(left / Math.max(1, wide))); if (high < rows) cut = true; left -= high * wide; return { name, rows: Array.from({ length: high }, (_, row) => Array.from({ length: wide }, (_, column) => cell(row + 1, column + 1))), cut: high < rows }; }); } finally { m.setSelectedSheet(old); }
    },
    /** The last row and the last column with something in it. */
    used() { let rows = 0, columns = 0; for (let column = 1, empty = 0; column <= LAST_COLUMN && empty < 80; column++) { const last = m.getRowsWithData(here(), column).at(-1) ?? 0; if (last) { rows = Math.max(rows, last); columns = column; empty = 0; } else empty++; } return { rows, columns }; },
    write: (row, column, text) => change(() => { pick(row, column); m.setUserInput(here(), row, column, asWritten(text, true)); }),
    clear: ({ top, left, bottom, right }) => change(() => m.rangeClearContents(here(), top, left, bottom, right)),
    look: (range, path, value) => change(() => paint(range, path, value)), money: range => change(() => paint(range, "num_fmt", format)), isMoney: (row, column) => book.style(row, column).format === format,
    /** @param plan from sumPlan  @param what an English function name */
    sum: (plan, what = "SUM") => change(() => plain(() => { for (const { row, column, ...range } of plan) { pick(row, column); m.setUserInput(here(), row, column, `=${what}(${rangeName(range)})`); } })),
    /** Goes on with what stands in `from`, down or to the right. */
    fill: (from, to) => change(() => to.bottom > from.bottom ? m.autoFillRows(area(from), to.bottom) : m.autoFillColumns(area(from), to.right)),
    paste: (row, column, text) => change(() => { pick(row, column); m.pasteCsvText({ sheet: here(), row, column, width: 1, height: 1 }, text); const [top, left, bottom, right] = m.getSelectedView().range; return { top, left, bottom, right }; }),
    copy: ({ top, left, bottom, right }) => { pick(top, left); m.setSelectedRange(top, left, bottom, right); return { ...m.copyToClipboard(), sheet: here() }; },
    putCopy: (row, column, copy, cut) => change(() => { pick(row, column); m.pasteFromClipboard(copy.sheet, copy.range, copy.data, cut); const [top, left, bottom, right] = m.getSelectedView().range; return { top, left, bottom, right }; }),
    setWidth: (left, right, width) => change(() => m.setColumnsWidth(here(), left, right, Math.max(24, Math.min(800, width)))),
    addRows: (row, count) => change(() => m.insertRows(here(), row, count)), addColumns: (column, count) => change(() => m.insertColumns(here(), column, count)), dropRows: (row, count) => change(() => m.deleteRows(here(), row, count)), dropColumns: (column, count) => change(() => m.deleteColumns(here(), column, count)),
    freeze: rows => change(() => m.setFrozenRowsCount(here(), rows)),
    /** To the edge of what is written, as Ctrl with an arrow does. */
    edge: (row, column, key) => { pick(row, column); m.onNavigateToEdgeInDirection(key); const [, to, at] = m.getSelectedCell(); return { row: to, column: at }; },
    get canUndo() { return m.canUndo(); }, get canRedo() { return m.canRedo(); }, undo: () => change(() => m.undo()), redo: () => change(() => m.redo()),
    /** Sum, average and count, worked out in a copy, so that nothing is written into the book. */
    facts(range) {
      try {
        if (!twin) { twin = Model.fromBytes(m.toBytes(), "en"); twin.newSheet(); }
        const at = twin.getWorksheetsProperties().length - 1, ref = sheetRef(m.getWorksheetsProperties()[here()].name) + rangeName(range), put = (row, what) => { twin.setUserInput(at, row, 1, `=${what}(${ref})`); return twin.getFormattedCellValue(at, row, 1); };
        const count = Number(put(1, "COUNT")), filled = Number(put(2, "COUNTA")); return { filled, count, ...(count > 0 && { sum: put(3, "SUM"), average: put(4, "AVERAGE") }) };
      } catch (error) { if (error instanceof WebAssembly.RuntimeError) throw error; return null; }
    },
    toXlsx: () => m.toXlsx(),
    /** What is seen, as rows of words. */
    rows() { const { rows, columns } = book.used(); return Array.from({ length: rows }, (_, row) => Array.from({ length: columns }, (_, column) => book.text(row + 1, column + 1))); },
    free() { twin?.free(); twin = null; try { m.free(); } catch { /* already gone */ } },
    /** @param rows of a text file */
    put(rows) { book.paste(1, 1, toTabs(homeFigures(rows, (1.5).toLocaleString(locale)[1]).map(row => row.map(cell => asWritten(cell))))); },
    /** A ready sheet, in the owner's words. Undo does not reach behind it. */
    ready({ name, rows, formulas, looks, widths }, say) {
      const first = new Model("Book", "en", zone, "en"); try {
        rows.forEach((row, r) => row.forEach((cell, c) => { if (cell) first.setUserInput(0, r + 1, c + 1, say(cell)); })); for (const [row, column, text] of formulas) first.setUserInput(0, row, column, text.startsWith("=") ? text : say(text));
        first.renameSheet(0, say(name).slice(0, 31)); widths.forEach((width, at) => first.setColumnsWidth(0, at + 1, at + 1, width));
        for (const [[top, left, bottom, right], look] of looks) for (const [path, value] of look === "money" ? [["num_fmt", format]] : LOOK[look]) first.updateRangeStyle({ sheet: 0, row: top, column: left, width: right - left + 1, height: bottom - top + 1 }, path, value);
        first.setLocale(locale); first.setLanguage(words); const made = Model.fromBytes(first.toBytes(), words); book.free(); m = made;
      } finally { first.free(); }
    },
  };
  return book;
}
