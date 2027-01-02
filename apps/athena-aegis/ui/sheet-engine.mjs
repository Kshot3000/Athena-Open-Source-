/**
 * SPREADSHEET-1: IronCalc (ui/vendor/ironcalc), which reads and writes Excel
 * files and works out the formulas, on this device. It runs in a worker
 * (sheet-worker.mjs), and loads when a sheet is opened, not before.
 */
import { LAST_COLUMN, asWritten, columnName, homeFigures, parseRows, rangeName, sheetRef, toTabs } from "./sheet-logic.mjs";
import { wholeBook } from "./sheet-repair.mjs";
import { WHEN, answerLook, isClock, isDay, looksOf, writtenWhen } from "./sheet-when.mjs";
import { kindOf, movedFormula, orderOf, placesOf, pointsInto, tableAt } from "./sheet-sort.mjs";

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
const LOOK = { hours: [["num_fmt", "0.00"]], bold: [["font.b", "true"]], head: [["font.b", "true"], ["fill.color", "#1D4E89"], ["font.color", "#FFFFFF"]] };

/** @param how { language, region, zone, currency } */
export async function createBook(how, { bytes = null } = {}) {
  if (bytes) bytes = await wholeBook(bytes);
  const { Model } = await loadEngine(), { locale, words } = tongueOf(how.language, how.region); let zone = how.zone;
  const make = () => bytes ? Model.fromXlsx(bytes, "Book", locale, zone, words) : new Model("Book", locale, zone, words);
  let m;
  try { m = make(); } catch (error) { if (error instanceof WebAssembly.RuntimeError || zone === "UTC") throw error; zone = "UTC"; m = make(); }
  // A file need not hold the results of its formulas, so they are worked out anew.
  if (bytes) m.evaluate();
  const format = moneyFormat(how.language, how.currency); let twin = null, seen = null;
  const area = ({ top, left, bottom, right }) => ({ sheet: m.getSelectedSheet(), row: top, column: left, width: right - left + 1, height: bottom - top + 1 });
  /** Every change goes through here: what was worked out beside the book is no longer true. */
  const change = act => { twin?.free(); twin = seen = null; return act(); };
  const here = () => m.getSelectedSheet(), pick = (row, column) => m.setSelectedCell(row, column);
  /** Written the English way, whatever the owner's language. */
  const plain = act => { m.setLanguage("en"); try { return act(); } finally { m.setLanguage(words); } };
  const paint = (range, path, value) => m.updateRangeStyle(area(range), path, value);
  /** What a cell shows. An empty one shows nothing, whatever look a file gave it: the engine writes a zero or "#VALUE!" there. */
  const shown = (at, row, column) => { const text = m.getFormattedCellValue(at, row, column); return text && m.getCellContent(at, row, column) === "" ? "" : text; };
  const looks = looksOf(how.region || how.language), point = (1.5).toLocaleString(locale)[1];
  const knowing = () => ({ language: how.language, looks, year: new Date().getFullYear() });
  /** SHEET-TIMES-1: a cell gets its words and its look in one step, which Undo takes back as one. */
  const place = (row, column, text, format) => { const copy = book.copy({ top: row, left: column, bottom: row, right: column }), cell = copy.data.get(row)?.get(column); if (!cell) return; cell.text = text; cell.style = { ...cell.style, num_fmt: format, quote_prefix: false }; m.pasteFromClipboard(copy.sheet, copy.range, copy.data, false); pick(row, column); };
  /** The look of the answer of a formula in a cell without a look of its own, where the engine's is not right. */
  const lookFor = (row, column) => {
    const now = book.style(row, column).format, lookOf = name => {
      const [a, b = a] = name.split(":").map(each => { const [, letters, nr] = /^([A-Z]+)(\d+)$/.exec(each); return { row: Number(nr), column: [...letters].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) }; });
      for (let r = a.row; r <= Math.min(b.row, a.row + 40); r++) for (let c = a.column; c <= Math.min(b.column, a.column + 10); c++) { const { format } = book.style(r, c); if (format !== "general" && book.text(r, c)) return format; } return "";
    };
    const want = answerLook(plain(() => m.getCellContent(here(), row, column)), now, lookOf, looks); return want !== now ? want : "";
  };
  const dress = (row, column) => { const text = m.getCellContent(here(), row, column), want = text.startsWith("=") && lookFor(row, column); if (want) { m.undo(); place(row, column, text, want); } };
  /** The times and written days in what was pasted, and the looks of its formulas: all in the same step, but for a very large table, of which only the columns in question are taken up. */
  const tidy = (range, text) => {
    const sums = /(?:^|[\t\n])"?=/.test(text); if (!WHEN.test(text) && !sums) return;
    const how = knowing(), large = (range.bottom - range.top + 1) * (range.right - range.left + 1) > 40_000; let area = range;
    if (large) { const columns = new Set(); for (const row of parseRows(text, "\t")) row.forEach((cell, at) => { if (!columns.has(at) && writtenWhen(cell, how)) columns.add(at); }); if (!columns.size) return; area = { ...range, left: range.left + Math.min(...columns), right: range.left + Math.max(...columns) }; }
    /** @param want(text, row, column) what to write there, or null */
    const again = want => { const copy = book.copy(area); let many = 0; for (const [row, line] of copy.data) for (const [column, cell] of line) { if (cell.style.num_fmt !== "general") continue; const now = want(cell.text, row, column); if (now) { many++; cell.text = now.text; cell.style = { ...cell.style, num_fmt: now.format }; } } if (!many) return; if (!large) m.undo(); m.pasteFromClipboard(copy.sheet, copy.range, copy.data, false); };
    again(said => { const when = writtenWhen(said, how); return when && { text: String(when.serial).replace(".", point), format: when.format }; });
    if (sums && !large) again((said, row, column) => { const format = said.startsWith("=") && lookFor(row, column); return format ? { text: said, format } : null; });
  };
  const book = {
    get sheets() { return m.getWorksheetsProperties().map(({ name, state }, at) => ({ name, at, hidden: state !== "visible" })); },
    get sheet() { return here(); }, set sheet(at) { m.setSelectedSheet(at); },
    /** What is shown in every cell of this sheet, kept until something changes. */
    grid() { const at = here(); if (seen?.at !== at) { const { rows, columns } = book.used(); seen = { at, rows: Array.from({ length: rows }, (_, row) => Array.from({ length: columns }, (_, column) => shown(at, row + 1, column + 1))) }; } return seen.rows; },
    /** SHEET-SORT-1: the table around a cell, with what each of its columns holds. @param named whether its top line holds names, when the owner said so */
    table(row, column, named = null) {
      const at = here(), look = (r, c) => { const { style } = m.getCellStyle(at, r, c); return `${!!style.font?.b} ${JSON.stringify(style.fill?.color ?? "")}`; }, table = tableAt(book.grid(), row, column, { written: book.content, styled: look }); if (!table) return null;
      if (named !== null && named !== table.named) { table.named = named; table.first = table.head + Number(named); table.names = table.names.map((_, c) => named && seen.rows[table.head - 1][table.left + c - 1] || columnName(table.left + c)); }
      const end = Math.min(table.last, table.first + 299); table.kinds = table.names.map((_, c) => kindOf(Array.from({ length: Math.max(0, end - table.first + 1) }, (_, r) => ({ text: seen.rows[table.first + r - 1][table.left + c - 1], ...(book.kind(table.first + r, table.left + c) === "number" ? { value: 0, day: isDay(m.getCellStyle(at, table.first + r, table.left + c).style.num_fmt) } : { value: null }) })))); return table;
    },
    /** Every table of this sheet. */
    tables() {
      const out = [], grid = book.grid(), within = (r, c) => out.some(({ top, left, bottom, right }) => r >= top && r <= bottom && c >= left && c <= right);
      for (let r = 1; r <= grid.length && out.length < 30; r++) for (let c = 1; c <= grid[r - 1].length && out.length < 30; c++) if (grid[r - 1][c - 1] !== "" && !within(r, c)) { const one = book.table(r, c); if (one) out.push(one); } return out;
    },
    /** The figures behind what is shown, days as their number, worked out in a copy. */
    values({ first, last }, columns) {
      const copy = Model.fromBytes(m.toBytes(), "en"), at = here(); try { copy.setLocale("en"); for (const column of columns) copy.updateRangeStyle({ sheet: at, row: first, column, width: 1, height: last - first + 1 }, "num_fmt", "general"); return columns.map(column => Array.from({ length: last - first + 1 }, (_, r) => Number(copy.getFormattedCellValue(at, first + r, column)))); } finally { copy.free(); }
    },
    /** The rows of a table in another order, as one step that Undo takes back. Nothing changes when they can't. @param keys [{ at: which of its columns, down }]  @returns {{ why: string } | { same: boolean, elsewhere: boolean }} */
    sort(table, keys) {
      const { first, last, left, right } = table, at = here(), own = book.sheets[at].name; if (last <= first) return { why: "table" };
      if (book.merged().some(({ row, column, width, height }) => row <= last && row + height > first && column <= right && column + width > left)) return { why: "joined" };
      const columns = keys.map(key => left + key.at), values = book.values(table, columns), grid = book.grid(), order = orderOf(columns.map((column, k) => Array.from({ length: last - first + 1 }, (_, r) => { const kind = book.kind(first + r, column), text = grid[first + r - 1][column - 1]; return { text, value: text && kind === "number" && Number.isFinite(values[k][r]) ? values[k][r] : null, day: kind === "number" && isDay(m.getCellStyle(at, first + r, column).style.num_fmt), error: !!text && kind === "error" }; })), keys.map(({ down }) => down), { language: how.language, comma: (1.5).toLocaleString(locale)[1] === "," });
      let elsewhere = false; grid.forEach((line, r) => line.forEach((text, c) => { if (!elsewhere && text !== "" && (r + 1 < first || r + 1 > last || c + 1 < left || c + 1 > right)) elsewhere = pointsInto(book.content(r + 1, c + 1), table, own); }));
      if (order.every((old, now) => old === now)) return { same: true, elsewhere: false }; const goes = new Map(order.map((old, now) => [first + old, first + now])), copy = book.copy({ top: first, left, bottom: last, right }), data = new Map();
      for (const [now, old] of order.entries()) {
        const from = copy.data.get(first + old), line = new Map(); for (let column = left; column <= right; column++) {
          const cell = from?.get(column) ?? { text: "", is_spill: false, style: m.getCellStyle(at, first + old, column).style, link: undefined }; if (cell.is_spill) return { why: "spill" };
          const text = cell.text.startsWith("=") && !cell.style.quote_prefix ? movedFormula(cell.text, { first, last, own, goes: row => goes.get(row) }) : cell.text; if (text === null) return { why: "part" }; line.set(column, { ...cell, text });
        } data.set(first + now, line);
      }
      book.putCopy(first, left, { ...copy, data }, false); return { same: false, elsewhere };
    },
    /** @param start whether only words that begin so count  @returns {{ here: [row, column][], others: { name, count }[] }} */
    find(words, start = false) {
      const old = here(), seek = () => placesOf(book.grid(), words, { written: book.content, start }), found = seek(), others = []; try { for (const { name, at, hidden } of book.sheets) if (at !== old && !hidden) { m.setSelectedSheet(at); const { length } = seek(); if (length) others.push({ name, count: length }); } } finally { m.setSelectedSheet(old); } return { here: found, others };
    },
    addSheet: () => change(() => { m.newSheet(); m.setSelectedSheet(m.getWorksheetsProperties().length - 1); }), nameSheet: name => change(() => m.renameSheet(here(), name)),
    dropSheet: () => change(() => { const at = here(); m.deleteSheet(at); m.setSelectedSheet(Math.max(0, at - 1)); }),
    text: (row, column) => shown(here(), row, column), content: (row, column) => m.getCellContent(here(), row, column),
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
        const text = shown(here(), row, column); if (!text || m.getCellType(here(), row, column) !== 1) return text; const raw = m.getCellContent(here(), row, column), what = sort(row, column); if (what === "clock") return text;
        const value = raw.startsWith("=") ? NaN : plain(() => Number(m.getCellContent(here(), row, column))); if (!Number.isFinite(value)) return text;
        return what === "day" ? value > 366 && value < 110000 ? day(value) : text : what === "percent" ? `${Number((value * 100).toPrecision(12))}%` : what ? `${value < 0 ? "-" : ""}${what}${Math.abs(value)}` : String(value);
      };
      try { return book.sheets.filter(({ hidden }) => !hidden).map(({ name, at }) => { m.setSelectedSheet(at); const { rows, columns } = book.used(), wide = Math.min(columns, 60), high = Math.min(rows, Math.floor(left / Math.max(1, wide))); if (high < rows) cut = true; left -= high * wide; return { name, rows: Array.from({ length: high }, (_, row) => Array.from({ length: wide }, (_, column) => cell(row + 1, column + 1))), cut: high < rows }; }); } finally { m.setSelectedSheet(old); }
    },
    /** The last row and the last column with something in it. */
    used() { let rows = 0, columns = 0; for (let column = 1, empty = 0; column <= LAST_COLUMN && empty < 80; column++) { const last = m.getRowsWithData(here(), column).at(-1) ?? 0; if (last) { rows = Math.max(rows, last); columns = column; empty = 0; } else empty++; } return { rows, columns }; },
    write: (row, column, text) => change(() => {
      pick(row, column); const { format: had } = book.style(row, column), when = had === "@" ? null : writtenWhen(text, knowing());
      // "8:30" among hours that are written as 7.50 is eight and a half of them.
      if (when && isClock(when.format) && /^[#,]*0\.0+$/.test(had)) return place(row, column, String(Number((when.serial * 24).toFixed(6))).replace(".", point), had);
      if (when) return place(row, column, String(when.serial).replace(".", point), isDay(had) && isDay(when.format) || isClock(had) && isClock(when.format) ? had : when.format);
      m.setUserInput(here(), row, column, asWritten(text, true)); if (had === "general") dress(row, column);
    }),
    clear: ({ top, left, bottom, right }) => change(() => m.rangeClearContents(here(), top, left, bottom, right)),
    look: (range, path, value) => change(() => paint(range, path, value)), money: range => change(() => paint(range, "num_fmt", format)), isMoney: (row, column) => book.style(row, column).format === format,
    /** @param plan from sumPlan  @param what an English function name */
    sum: (plan, what = "SUM") => change(() => { plain(() => { for (const { row, column, ...range } of plan) { pick(row, column); m.setUserInput(here(), row, column, `=${what}(${rangeName(range)})`); } }); for (const { row, column } of plan) dress(row, column); }),
    /** Goes on with what stands in `from`, down or to the right. */
    fill: (from, to) => change(() => to.bottom > from.bottom ? m.autoFillRows(area(from), to.bottom) : m.autoFillColumns(area(from), to.right)),
    paste: (row, column, text) => change(() => {
      pick(row, column); m.pasteCsvText({ sheet: here(), row, column, width: 1, height: 1 }, text); const [top, left, bottom, right] = m.getSelectedView().range;
      tidy({ top, left, bottom, right }, text); pick(row, column);
      return { top, left, bottom, right };
    }),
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
