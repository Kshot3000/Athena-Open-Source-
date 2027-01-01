/**
 * SHEET-TALK-1: the next sentence to the Spreadsheets page. "Put rent 1200",
 * "add groceries 400", "what's the total", "B3 is 50", "take out the gym". The
 * page could only be typed in, and the words went to her small model, which
 * cannot see the sheet.
 *
 * What is said is read by the same rules as for a sheet in the Studio. Here the
 * sheet is the owner's own: it may hold several tables, sums and formulas, so
 * what comes back is a list of small steps and every other cell stays as it is.
 * No DOM, no engine.
 */
import { columnName } from "./sheet-logic.mjs";
import { cellNumber } from "./studio-source.mjs";
import { chartOf, sheetNext, wantsChart } from "./studio-talk.mjs";

const COURTESY = /^(?:(?:hey|ok|okay|so|now|please|then|and|also|athena)[,.! ]+)*(?:(?:can|could|would|will) you (?:please )?|please )?/i;
const tidy = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().replace(COURTESY, "").replace(/(?:[,\s]+(?:please|thanks|athena|for me))*[.?!\s]*$/i, "").trim();
const isFormula = cell => cell.startsWith("="), isSum = cell => /^=\s*(?:SUM|AVERAGE|SUBTOTAL)\b/i.test(cell), columnAt = letters => [...letters.toUpperCase()].reduce((sum, one) => sum * 26 + one.charCodeAt(0) - 64, 0);
const OTHERS = /^(?:remind|wake|call|text|email|message|play|open|start|remember|buy|book|look|search|find|when|where|who|why|what|how|is|are|does|did|do|should|i|we|he|she|they|it|my|convert|divide|multiply|subtract|count|roll|flip)\b/i;
/** A formula of one row, for the row under it. What is nailed down with $ stays. */
export const nextRow = (formula, row, by = 1) => formula.replace(/(\$?[A-Z]{1,3})(\$?)(\d+)(?![\d(])/g, (all, column, still, nr) => still || Number(nr) !== row ? all : `${column}${Number(nr) + by}`);

/** The tables of a sheet: rows that stand together, their names on top, their sums below. @param cells what was written, [row][column]  @param texts what is shown */
export function tablesOf(cells, texts) {
  const out = [], filled = row => cells[row]?.some(Boolean); let row = 0;
  while (row < cells.length) {
    if (!filled(row)) { row++; continue; } const top = row; while (row < cells.length && filled(row)) row++; let end = row, head = top;
    // As far as the first column with nothing in any of these rows.
    const taken = []; let most = 0; for (const line of cells.slice(top, end)) { most = Math.max(most, line.length); line.forEach((cell, c) => { if (cell) taken[c] = true; }); } let wide = 1; while (wide < most && taken[wide]) wide++;
    const words = cells[top].slice(0, wide), named = words.filter(Boolean).length > 1 && words.every(cell => cellNumber(cell) === null && !isFormula(cell)); if (named) head = top + 1;
    let last = end; while (last > head && (cells[last - 1].some(isSum) || /^(?:grand )?(?:total|sum)\b/i.test(cells[last - 1][0]))) last--;
    const value = (r, c) => isFormula(cells[r][c] ?? "") ? texts[r]?.[c] ?? "" : cells[r][c] ?? "", width = Math.max(2, wide), names = named ? Array.from({ length: width }, (_, c) => words[c] ?? "") : Array.from({ length: width }, (_, c) => c ? c === 1 ? "Amount" : `Column ${columnName(c + 1)}` : "Item");
    // "=B7-C7" in every line is a column that works itself out.
    const formulas = names.flatMap((_, c) => { const m = /^=\$?([A-Z]{1,2})\$?(\d+)\s*([-+*/])\s*\$?([A-Z]{1,2})\$?(\d+)$/i.exec(cells[head]?.[c] ?? ""); return m && c && Number(m[2]) === head + 1 && Number(m[5]) === head + 1 && Math.max(columnAt(m[1]), columnAt(m[4])) <= width ? [{ column: c, left: columnAt(m[1]) - 1, op: m[3], right: columnAt(m[4]) - 1 }] : []; });
    out.push({ formulas, top: top + 1, first: head + 1, last, end, named, sums: last < end, rows: [names, ...Array.from({ length: last - head }, (_, at) => Array.from({ length: width }, (_, c) => value(head + at, c)))] });
  }
  return out;
}
/** What changed in a table, as steps on the sheet, or null where that would harm a formula. */
function stepsFor(table, next, cells) {
  const { rows, first, last, named } = table, was = rows.length - 1, now = next.length - 1, steps = [], at = (r, c) => cells[r - 1]?.[c] ?? "", wide = next[0].length, old = rows[0].length;
  if (wide < old) { const c = rows[0].findIndex((name, i) => name !== next[0][i]); if (cells.some((line, r) => (r + 1 < table.top || r >= table.end) && line[c])) return null; return [["dropColumns", (c < 0 ? old - 1 : c) + 1, 1]]; }
  if (now < was) { const r = rows.findIndex((row, i) => i && JSON.stringify(row) !== JSON.stringify(next[i])); return [["dropRows", first + (r < 1 ? was : r) - 1, 1]]; }
  if (wide > old) { if (!named) return null; for (let c = old; c < wide; c++) { if (cells.slice(table.top - 1, table.end).some(line => line[c])) return null; steps.push(["write", table.top, c + 1, next[0][c]]); } return steps; }
  const moved = now === was && next.slice(1).some((row, i) => row[0] !== rows[i + 1][0]) && next.slice(1).map(row => row[0]).sort().join("\n") === rows.slice(1).map(row => row[0]).sort().join("\n");
  if (moved && cells.slice(first - 1, last).some(line => line.some(isFormula))) return null;
  next[0].forEach((name, c) => { if (named && name !== rows[0][c]) steps.push(["write", table.top, c + 1, name]); });
  for (let r = 1; r <= Math.min(was, now); r++) next[r].forEach((cell, c) => { if (cell !== rows[r][c]) steps.push(["write", first + r - 1, c + 1, cell]); });
  if (now > was) {
    const more = now - was, under = last + 1; if (cells[last]?.some(Boolean) || cells.slice(last).some(line => line.some(Boolean))) steps.push(["addRows", under, more]);
    for (let r = was + 1; r <= now; r++) next[r].forEach((cell, c) => { const above = was ? at(last, c) : "", row = first + r - 1; if (cell && !(above && isFormula(above))) steps.push(["write", row, c + 1, cell]); else if (isFormula(above)) steps.push(["write", row, c + 1, nextRow(above, last, row - last)]); });
    // A sum that ended with the last line takes the new ones in.
    if (was) for (let row = last; row < table.end; row++) (cells[row] ?? []).forEach((cell, c) => { if (!isSum(cell)) return; const longer = cell.replace(/(\$?[A-Z]{1,3}\$?)(\d+)(:)(\$?[A-Z]{1,3}\$?)(\d+)/g, (all, a, from, dots, b, to) => Number(to) === last ? `${a}${from}${dots}${b}${Number(to) + more}` : all); if (longer !== cell) steps.push(["write", row + 1 + more, c + 1, longer]); });
  }
  return steps;
}

/**
 * @param content what was said  @param cells what was written in each cell, [row][column]  @param texts what each cell shows
 * @returns {{say: string, steps?: unknown[][], title?: string, chart?: string, sure?: true} | null} `sure` for one cell by its name, which is right however long the sheet is
 */
export function sheetTalk(content, cells, texts = cells) {
  const text = tidy(content); if (!text || text.length > 160) return null; let m;
  // ---- one cell by its name ----
  const CELL = "([A-Z]{1,2})(\\d{1,4})";
  if (m = new RegExp(`^(?:what(?:'s| is) in|read|how much is) (?:cell )?${CELL}$`, "i").exec(text)) { const there = texts[Number(m[2]) - 1]?.[columnAt(m[1]) - 1]; return { say: there ? `${m[1].toUpperCase()}${m[2]} says ${there}.` : `${m[1].toUpperCase()}${m[2]} is empty.` }; }
  const into = new RegExp(`^(?:put|write|enter|type|set) (.{1,120}?) (?:in|into|to|on|at) (?:cell )?${CELL}$`, "i").exec(text), is = into ? null : new RegExp(`^(?:make |set |change |put )?(?:cell )?${CELL} (?:is|to|=|should be|says) (.{1,120})$`, "i").exec(text);
  if (into || is) { const [letters, nr, said] = into ? [into[2], into[3], into[1]] : [is[1], is[2], is[3]], value = said.replace(/^["“]|["”]$/g, ""); if (Number(nr) > 0) return { say: `${letters.toUpperCase()}${nr} is ${value} now.`, steps: [["write", Number(nr), columnAt(letters), value]], sure: true }; }
  // ---- a table ----
  const tables = tablesOf(cells, texts), none = !tables.length; if (none) tables.push({ top: 1, first: 2, last: 1, end: 1, named: false, sums: false, rows: [["Item", "Amount"]] });
  const said = text.replace(/ (?:in|on|to|into) (?:the |a )?(?:(?:first|next|new|last|second|third) )(?:row|line)$/i, ""), sized = [...tables].sort((a, b) => b.rows.length - a.rows.length);
  if (wantsChart(text)) { const chart = sized.map(chartOf).find(lines => lines.split("\n").length > 1); return chart ? { say: "", chart } : { say: "There are not enough numbers in the sheet for a chart yet." }; }
  const ask = words => { let miss = null; for (const table of sized) { const got = sheetNext(words, { title: "", sheet: { rows: table.rows, formulas: table.formulas ?? [] } }); if (!got || got.change) continue; if (/^(?:There is no |More than one row )/.test(got.answer)) { miss ??= { table, got }; continue; } return { table, got }; } return miss; };
  let hit = ask(said); const verb = /^(?:put|write|enter|type|note)(?: down| in)? /i;
  // "Put rent 1200" with no row for the rent writes one.
  if (/\d/.test(said) && !OTHERS.test(said) && (!hit || /^There is no row for/.test(hit.got.answer)) && (verb.test(said) || none || /^[\p{L}][\p{L} ]{1,30} [$€£]?\d[\d.,]*$/u.test(said) && !/^(?:make|set|change|what|how|is|are)\b/i.test(said))) hit = ask(`add ${said.replace(verb, "").replace(/^(?:make|set|change) /i, "")}`) ?? hit;
  if (!hit) return null; const { table, got } = hit; if (got.title) return { say: got.answer, title: got.title }; if (!got.sheet) return { say: got.answer };
  if (none) return { say: got.answer, steps: got.sheet.rows.flatMap((row, r) => row.flatMap((cell, c) => cell ? [["write", r + 1, c + 1, cell]] : [])) };
  const steps = stepsFor(table, got.sheet.rows, cells); return steps ? steps.length ? { say: got.answer, steps } : { say: got.answer } : { say: "There are formulas or other tables that this would change, so I left it. You can do it on the page with Rows and columns." };
}
