/**
 * SPREADSHEET-1: what the page needs to know that is no engine and no screen:
 * names of cells, where they lie, files of plain text, and colours that can be read.
 */
export const LAST_ROW = 1048576, LAST_COLUMN = 16384, MOST_BYTES = 10 * 1024 * 1024, KEEP_BYTES = 400 * 1024;

/** 1 is A, 27 is AA. */
export function columnName(column) { let name = ""; for (let left = column; left > 0; left = Math.floor((left - 1) / 26)) name = String.fromCharCode(65 + (left - 1) % 26) + name; return name; }
/** B2, or B2:C9; a whole column is C:C and a whole row 4:4. */
export function rangeName({ top, left, bottom = top, right = left }) {
  if (top === 1 && bottom === LAST_ROW) return `${columnName(left)}:${columnName(right)}`; if (left === 1 && right === LAST_COLUMN) return `${top}:${bottom}`;
  const from = `${columnName(left)}${top}`, to = `${columnName(right)}${bottom}`; return from === to ? from : `${from}:${to}`;
}
/** The corners of two cells, whichever was first. */
export const between = (a, b) => ({ top: Math.min(a.row, b.row), left: Math.min(a.column, b.column), bottom: Math.max(a.row, b.row), right: Math.max(a.column, b.column) });
/** A sheet's name inside a formula. */
export const sheetRef = name => `'${String(name).replace(/'/g, "''")}'!`;

/** Rows or columns one after the other. @param size (nr from 1) in points; a hidden one is 0 */
export function createAxis(count, size) {
  const ends = new Float64Array(count + 1); for (let nr = 1; nr <= count; nr++) ends[nr] = ends[nr - 1] + size(nr);
  /** The one that lies at this point: the first whose end is past it. */
  const at = point => { let low = 1, high = count; while (low < high) { const middle = low + high >> 1; if (ends[middle] > point) high = middle; else low = middle + 1; } return low; };
  return { count, total: ends[count], start: nr => ends[Math.min(count, nr - 1)], end: nr => ends[Math.min(count, nr)], size: nr => nr > count ? 0 : ends[nr] - ends[nr - 1], at };
}

/** What a file is, by its name: a workbook, plain rows, one that has to be saved as another kind first, or none of these. */
export function sheetKind(name) {
  const end = /\.([a-z]+)$/i.exec(String(name ?? "").trim())?.[1]?.toLowerCase();
  return end === "xlsx" ? "book" : ["csv", "tsv"].includes(end) ? "rows" : ["xls", "xlsm", "xlsb", "ods", "numbers"].includes(end) ? "other" : null;
}
export const bareName = name => String(name ?? "").replace(/\.[a-z]{2,7}$/i, "").trim().slice(0, 80) || "Spreadsheet";

const has = (text, part) => text.includes(part);
/** Parts of a workbook that this page neither shows nor saves. The names of the files inside a zip stand in it as they are. */
export function lostParts(bytes) {
  const names = new TextDecoder("latin1").decode(bytes);
  return [["charts", "xl/charts/"], ["pictures", "xl/media/"], ["pivot tables", "xl/pivotTables/"], ["comments", "xl/comments"]].filter(([, path]) => has(names, path)).map(([name]) => name);
}
/** An Office file that is no zip: locked with a password, or from before 2007. */
export const oldOffice = bytes => bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0;

export function decodeText(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes); if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { return new TextDecoder("windows-1252").decode(bytes); }
}
/**
 * CELLS-AS-WRITTEN-1: a zip code keeps its zero, "+1 555 201 3344" is no sum and
 * "- milk" no formula. The mark in front is the engine's own sign for words.
 * @param typed by hand, where "+A1*2" and "007" mean what they mean in Excel
 */
export function asWritten(text, typed = false) {
  const said = String(text ?? ""); if (typed && !/^(?:0\d{3,}|\d{16,}|\+[\d ().-]{8,}|[+-] ?\d* ?\p{L}{2,}[^(:!]*)$/u.test(said)) return said;
  const phone = /^\+[\d ().-]+$/.test(said) && said.replace(/\D/g, "").length > 7, sum = /^[+-] ?[$€£]? ?\d[\d.,]*(?:[eE][+-]?\d+)? ?[%$€£]?$/.test(said);
  return /^0\d+$|^\d{16,}$|^\d+E\d+$|^'/.test(said) || phone || /^[+-]./.test(said) && !sum ? `'${said}` : said;
}
/** A table from a country with the other decimal sign: its figures become figures here too. @param home "," or "." */
export function homeFigures(rows, home) {
  const point = /^-?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d+$/, comma = /^-?(?:\d{1,3}(?:\.\d{3})+|\d+),\d+$/, sure = form => rows.slice(0, 400).flat().filter(cell => form.test(cell) && !/^-?\d{1,3}[.,]\d{3}$/.test(cell)).length, [theirs, ours] = home === "," ? [point, comma] : [comma, point];
  if (!sure(theirs) || sure(ours)) return rows; const turn = cell => cell.replace(/[.,]/g, sign => sign === "," ? "." : ","), whole = home === "," ? /^-?\d{1,3}(?:,\d{3})+$/ : /^-?\d{1,3}(?:\.\d{3})+$/;
  return rows.map(row => row.map(cell => theirs.test(cell) || whole.test(cell) ? turn(cell) : cell));
}
/** Rows of a text file. Its separator is the one that stands most often outside quotes in the first lines. */
export function parseRows(text, separator = "") {
  const all = String(text).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n"), named = /^sep=(.)\n/i.exec(all), body = named ? all.slice(named[0].length) : all;
  const outside = body.slice(0, 20_000).replace(/"(?:[^"]|"")*"/g, "").split("\n").slice(0, 10).join("\n"), cut = separator || named?.[1] || [",", ";", "\t", "|"].map(sign => [sign, outside.split(sign).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cell = "", quoted = false;
  for (let at = 0; at < body.length; at++) {
    const sign = body[at];
    if (quoted) { if (sign !== '"') cell += sign; else if (body[at + 1] === '"') { cell += '"'; at++; } else quoted = false; }
    else if (sign === '"' && !cell) quoted = true; else if (sign === cut) { row.push(cell); cell = ""; } else if (sign === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; } else cell += sign;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  while (rows.length && rows.at(-1).every(part => !part.trim())) rows.pop(); return rows;
}
const packed = (rows, cut) => rows.map(row => row.map(cell => { const text = String(cell ?? ""); return new RegExp(`["\n${cut}]`).test(text) ? `"${text.replace(/"/g, '""')}"` : text; }).join(cut)).join("\n");
/** Every row as long as the longest: the engine leaves out a row of another length without a word. */
export const toTabs = rows => { const wide = rows.reduce((most, { length }) => Math.max(most, length), 0); return packed(rows.map(row => [...row, ...Array(wide - row.length).fill("")]), "\t"); }, toCommas = rows => packed(rows, ",");

/* Colours. */
const parts = color => { const hit = /^#?([0-9a-f]{6})$/i.exec(String(color ?? "").slice(0, 7)); return hit ? [0, 2, 4].map(at => parseInt(hit[1].slice(at, at + 2), 16)) : null; };
const light = color => { const [r, g, b] = parts(color).map(part => { const x = part / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
export function contrast(a, b) { const [x, y] = [light(a), light(b)]; return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
/** The colour of the words: the file's own where it can be read, otherwise black or white. Null is the page's own ink. */
export function inkOn(fill, color, night = "#08142a") {
  const ground = parts(fill) ? fill : night, own = parts(color) ? color : null; if (own && contrast(ground, own) >= 4.5) return own.slice(0, 7);
  return parts(fill) ? contrast(ground, "#000000") >= contrast(ground, "#ffffff") ? "#000000" : "#ffffff" : null;
}

/* Writing a formula by pointing. */
const BEFORE = /[=(,;+\-*/^&<>:]\s*$/;
/** Whether a press on a cell belongs into the formula: after a sign that wants something, or in place of the cell pressed last. */
/** WRAP-GROWS-1: how many lines these words take; `wide(text)` measures. A word that is longer than a line is broken. */
export function linesIn(text, room, wide) {
  const gap = wide(" "); let lines = 0;
  for (const part of text.split("\n")) { let at = 0; lines++; for (const word of part.split(" ")) { const long = wide(word); if (at && at + long > room) { lines++; at = 0; } if (long > room) { lines += Math.ceil(long / room) - 1; at = long % room + gap; } else at += long + gap; } }
  return lines;
}
/** ROOM-FOR-NUMBERS-1: an unrounded number with as many decimals as there is room for; `fits(text)` measures. Empty when it has none to give, or would read as nothing at all. */
export function fewerDecimals(text, fits) {
  const [, whole, dot, rest] = /^(-?\d+)([.,])(\d+)$/.exec(text) ?? []; if (!rest) return "";
  for (let count = rest.length - 1; count >= 0; count--) { const shorter = Number(`${whole}.${rest}`).toFixed(count).replace(".", dot); if (fits(shorter)) return Number(shorter.replace(dot, ".")) ? shorter : ""; }
  return "";
}
export const wantsCell = (text, caret, last) => text.startsWith("=") && (!!last && last.end === caret || BEFORE.test(text.slice(0, caret)));
export function putCell(text, caret, last, name) {
  const from = last && last.end === caret ? last.start : caret; return { text: text.slice(0, from) + name + text.slice(caret), last: { start: from, end: from + name.length } };
}

/** Where "Add up" writes, and what it adds. @param number(row, column) says whether a number stands there
 *  @returns [{row, column, top, left, bottom, right}] or [] when there is nothing to add */
export function sumPlan({ top, left, bottom, right }, number) {
  const one = top === bottom && left === right, last = (row, column) => { let end = row - 1; while (end >= 1 && !number(end, column) && row - end < 3) end--; if (end < 1 || !number(end, column)) return null; let start = end; while (start > 1 && number(start - 1, column)) start--; return { top: start, bottom: end }; };
  if (one) {
    const over = last(top, left); if (over) return [{ row: top, column: left, ...over, left, right: left }];
    let start = left; while (start > 1 && number(top, start - 1)) start--; return start < left ? [{ row: top, column: left, top, bottom: top, left: start, right: left - 1 }] : [];
  }
  // A row of cells is added at its end; anything else gets a sum under each column.
  if (top === bottom) { const end = number(top, right) ? right + 1 : right; return Array.from({ length: end - left }, (_, at) => left + at).some(column => number(top, column)) ? [{ row: top, column: end, top, bottom: top, left, right: end - 1 }] : []; }
  const columns = Array.from({ length: Math.min(right, left + 199) - left + 1 }, (_, at) => left + at), full = columns.filter(column => { for (let row = top; row <= bottom; row++) if (number(row, column)) return true; return false; });
  const free = full.length > 0 && full.every(column => !number(bottom, column)), row = free ? bottom : bottom + 1; return full.map(column => ({ row, column, top, bottom: row - 1, left: column, right: column }));
}

/* Ready sheets. Formulas are written the English way and turned by the engine. "money" and "sum" name how a cell looks. */
const money = (...ranges) => ranges.map(at => [at, "money"]), head = (...ranges) => ranges.map(at => [at, "head"]);
export const READY = Object.freeze({
  budget: { name: "Monthly budget", widths: [220, 120, 120, 120], rows: [["Money coming in", "Planned", "Actual", "Difference"], ["Pay"], ["Other income"], ["Total coming in"], [], ["Money going out", "Planned", "Actual", "Difference"], ["Rent or mortgage"], ["Groceries"], ["Electricity, water and heat"], ["Phone and internet"], ["Car and gas"], ["Insurance"], ["Eating out"], ["Fun"], ["Savings"], ["Everything else"], ["Total going out"], [], ["Left over"]],
    formulas: [...[2, 3].map(row => [row, 4, `=C${row}-B${row}`]), ...[2, 3, 4].map(column => [4, column, `=SUM(${columnName(column)}2:${columnName(column)}3)`]), ...Array.from({ length: 10 }, (_, at) => [7 + at, 4, `=B${7 + at}-C${7 + at}`]), ...[2, 3, 4].map(column => [17, column, `=SUM(${columnName(column)}7:${columnName(column)}16)`]), [19, 2, "=B4-B17"], [19, 3, "=C4-C17"], [19, 4, "=C19-B19"]],
    looks: [...money([2, 2, 4, 4], [7, 2, 17, 4], [19, 2, 19, 4]), ...head([1, 1, 1, 4], [6, 1, 6, 4]), [[4, 1, 4, 4], "bold"], [[17, 1, 17, 4], "bold"], [[19, 1, 19, 4], "bold"]], start: [2, 2] },
  shared: { name: "Shared costs", widths: [200, 120, 130, 40, 130, 120, 120, 150], rows: [["What it was", "Amount", "Who paid", "", "Person", "Has paid", "Fair share", "Gets back"], ["", "", "", "", "Person 1"], ["", "", "", "", "Person 2"], ["", "", "", "", "Person 3"]],
    formulas: Array.from({ length: 8 }, (_, at) => at + 2).flatMap(row => [[row, 6, `=IF(E${row}="","",SUMIF($C$2:$C$200,E${row},$B$2:$B$200))`], [row, 7, `=IF(E${row}="","",SUM($B$2:$B$200)/COUNTA($E$2:$E$9))`], [row, 8, `=IF(E${row}="","",F${row}-G${row})`]]).concat([[11, 5, "Total"], [11, 6, "=SUM(B2:B200)"]]),
    looks: [...money([2, 2, 200, 2], [2, 6, 11, 8]), ...head([1, 1, 1, 3], [1, 5, 1, 8]), [[11, 5, 11, 6], "bold"]], start: [2, 1] },
  hours: { name: "Hours and pay", widths: [160, 120, 120, 120, 130], rows: [["Pay for one hour"], [], ["Day", "Hours", "Pay"], ["Monday"], ["Tuesday"], ["Wednesday"], ["Thursday"], ["Friday"], ["Saturday"], ["Sunday"], ["Total"]],
    formulas: [...Array.from({ length: 7 }, (_, at) => [4 + at, 3, `=B${4 + at}*$B$1`]), [11, 2, "=SUM(B4:B10)"], [11, 3, "=SUM(C4:C10)"]], looks: [[[4, 2, 11, 2], "hours"], ...money([1, 2, 1, 2], [4, 3, 11, 3]), ...head([3, 1, 3, 3]), [[1, 1, 1, 2], "bold"], [[11, 1, 11, 3], "bold"]], start: [1, 2] },
});
