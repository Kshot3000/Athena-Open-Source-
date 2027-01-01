/**
 * TABLE-ASK-1: an Excel or CSV file in the chat. Every row of every sheet is
 * read on this device, so that sums are worked out over the whole file
 * (table-ask.mjs) and not over the few rows her model has room for.
 */
import { otherFile } from "./document-source.mjs";
import { looksLikeStatement, statementRows } from "./statement-read.mjs";
import { MOST_BYTES, decodeText, oldOffice, parseRows, sheetKind } from "./sheet-logic.mjs";
import { askTable, byMonths, fold, readTable, tableFacts } from "./table-ask.mjs";

const MOST_CHARS = 2_000_000, plural = (many, word) => `${many.toLocaleString("en-US")} ${word}${many === 1 ? "" : "s"}`;

/**
 * @param how { language, region, zone, currency } of this place
 * @param open the workbook in its worker; the tests give their own
 * @returns a document like those of document-text.mjs, with `sheets` beside its text
 */
export async function readTableFile(name, bytes, how, open = async what => (await import("./sheet-desk.mjs")).openDesk(how, what)) {
  const kind = sheetKind(name); if (!bytes?.length) throw new Error("This file is empty.");
  if (kind === "other" || kind === "book" && oldOffice(bytes)) throw new Error(kind === "other" ? "I open Excel files that end in .xlsx, and CSV files. Save this one as .xlsx first, then add it here." : "This file is locked with a password, or from an old Excel. Open it there, save it as .xlsx without a password, then add it here.");
  let sheets, cut = false;
  if (kind === "rows") { const text = decodeText(bytes); if (text === null) throw new Error(otherFile(name) || "This file could not be read as text."); sheets = [{ name: "", rows: parseRows(text, /\.tsv$/i.test(name) ? "\t" : "") }]; }
  else {
    if (bytes.length > MOST_BYTES) throw new Error("This Excel file is over 10 MB, which is more than I can read at once. Save the sheet you need as a file of its own.");
    let desk; try { desk = await open({ bytes }); sheets = (await desk.ask("grids")).value; } catch (error) { console.warn("table:", error); throw new Error(error?.tooBig ? "There is too much in this Excel file to read at once. Save the sheet you need as a file of its own." : otherFile(name, "") || "This Excel file could not be opened. Open it in Excel, save it again as .xlsx, and try once more."); } finally { desk?.close(); }
    cut = sheets.some(each => each.cut);
  }
  sheets = sheets.filter(({ rows }) => rows.some(row => row.some(cell => String(cell).trim()))); if (!sheets.length) throw new Error("There is nothing in this file.");
  let chars = 0, partial = cut; const parts = [];
  for (const { name: heading, rows } of sheets) {
    const lines = []; for (const row of rows) { let end = row.length; while (end && !String(row[end - 1]).trim()) end--; if (!end) continue; const line = row.slice(0, end).join(", ").replace(/\s+/g, " "); if (chars + line.length > MOST_CHARS) { partial = true; break; } chars += line.length + 1; lines.push(line); }
    if (lines.length) parts.push({ page: null, heading, text: lines.join("\n") });
  }
  return { name: String(name || "Table").split(/[\\/]/).pop().replace(/[\p{Cc}\p{Cf}"]/gu, "").slice(0, 120) || "Table", kind: "sheet", total: 0, unread: [], partial, parts, sheets, lines: Math.max(1, sheets.reduce((sum, { rows }) => sum + rows.length, 0) - 1), excel: kind === "book", cut };
}

/** A statement as a PDF: its lines are kept beside its text as a table, with whether the sums stand in it too. */
export function withStatement(doc, how = {}) {
  if (!looksLikeStatement(doc)) return doc; const got = statementRows(doc, { dayFirst: dayFirst(how) }); return got ? Object.assign(doc, { sheets: [{ name: "", rows: got.rows }], sure: got.sure }) : doc;
}
const dayFirst = how => !/^en(?:-(?:US|CA|PH))?$/i.test(how.region ?? "en-US");

const held = new WeakMap();
/** The tables in this file. Sheets with the same headings, such as one for each month, are one table that knows its sheets. */
export function tablesOf(doc, how = {}) {
  if (held.has(doc)) return held.get(doc); const options = { dayFirst: dayFirst(how), currency: how.currency ?? "USD" }, groups = new Map();
  for (const { name, rows: all } of doc.sheets ?? []) { const rows = all.filter(row => row.some(cell => String(cell ?? "").trim())); const long = byMonths(rows, { year: Number(/\b(20\d\d)\b/.exec(`${name} ${doc.name}`)?.[1]) || undefined }), table = readTable(long ?? rows, options); if (!table) continue; if (long) table.months = long.sure ? "year" : "month"; const key = table.columns.map(({ known }) => known).join("|"); groups.has(key) ? groups.get(key).push({ name, rows: long ?? rows, table }) : groups.set(key, [{ name, rows: long ?? rows, table }]); }
  const tables = [...groups.values()].map(list => {
    if (list.length === 1) return { name: list[0].name, table: list[0].table };
    const wide = list[0].rows[list[0].table.head].length, all = [[...list[0].rows[list[0].table.head], "Sheet"], ...list.flatMap(({ name, rows, table }) => rows.slice(table.head + 1).map(row => [...Array.from({ length: wide }, (_, at) => row[at] ?? ""), name]))];
    return { name: list.map(({ name }) => name).join(", "), sheets: list.map(({ name }) => name), table: Object.assign(readTable(all, options) ?? list[0].table, list[0].table.months && { months: list[0].table.months }) };
  });
  held.set(doc, tables); return tables;
}

/**
 * @param lately the `wish` of the answer before, so "and in November?" goes on
 * @returns {{text, wish}} or null, and then another tool or her model answers
 */
export function askFile(content, doc, { how = {}, now = new Date(), money, lately = null } = {}) {
  const tables = tablesOf(doc, how); if (!tables.length) return null; let asked = String(content ?? ""), order = tables.map((each, at) => ({ ...each, at }));
  // "How many miles are in the Mileage sheet": the sheet that is named, or the one talked about.
  if (tables.length > 1) { const said = ` ${fold(asked)} `, named = order.find(({ name, sheets }) => !sheets && name.length > 2 && new RegExp(` (?:the )?${fold(name)} (?:sheet|tab|page) `).test(said)); if (named) { asked = asked.replace(new RegExp(`\\s*\\b(?:(?:in|on|from|of) )?(?:the )?["“]?${name_(named.name)}["”]? (?:sheet|tab|page)\\b`, "i"), " ").trim(); order = [named]; } else if (lately?.table) order.sort((a, b) => (b.at === lately.table.at) - (a.at === lately.table.at)); }
  let none = null;
  for (const { table, at, name, sheets } of order) {
    const where = tables.length > 1 && !sheets && name ? `the sheet “${name}”` : doc.name, got = askTable(asked, table, { now, money, name: where, lately: !lately?.table || lately.table.at === at ? lately : null }); if (!got) continue;
    // A statement says more than its lines do, so what these do not know is asked of her model.
    if (doc.kind !== "sheet") {
      if (got.none || got.about) return null; const said = got.text.replace(/\b(\d[\d,]* )row(s?)\b/g, "$1line$2"), gap = /\n/.test(said) ? "\n\n" : " ", first = !doc.warned; if (doc.sure || !/[$€£]/.test(said)) return { text: said, wish: got.wish }; doc.warned = true;
      return { text: `${said}${gap}${first ? `I read ${plural(table.rows.length, "payment")} in this PDF, and their sum is not printed in it, so check it against the total there.` : `I counted the ${plural(table.rows.length, "payment")} I could read.`}`, wish: got.wish };
    }
    const text = tables.length > 1 && !got.text.includes(`“${name}”`) && !got.none && !sheets ? `${got.text}${/\n/.test(got.text) ? "\n\n" : " "}This is from the sheet “${name}”.` : got.text, out = { text, wish: got.wish && { ...got.wish, table: { at } } };
    if (got.about && order.length > 1) return { text: `${doc.name} has ${plural(doc.sheets.length, "sheet")}. ${tables.map(each => aboutShort(each)).join(" ")} Ask me for a total, the biggest ones, one month or one name in it.`, wish: null };
    if (!got.none) return out; none ??= out;
  }
  return none && tables.length > 1 ? { ...none, text: none.text.replace(/ in the sheet “[^”]*”/, ` in ${doc.name}`).replace(/I looked through all .*$/, `I looked through all ${plural(tables.reduce((sum, { table }) => sum + table.rows.length, 0), "row")}.`) } : none;
}
const name_ = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), aboutShort = ({ name, sheets, table }) => `${sheets ? `${sheets.slice(0, 12).map(each => `“${each}”`).join(", ")}${sheets.length > 12 ? " and more" : ""}` : `“${name}”`}: ${plural(table.rows.length, "row")} with ${table.columns.slice(0, 8).map(each => each.name).filter(Boolean).join(", ")}.`;

/** The figures of the whole file, for her model. It sees only some of the rows and would add up those. */
export function factsOfFile(doc, { how = {}, money } = {}) {
  const tables = tablesOf(doc, how); if (!tables.length) return "";
  const text = tables.slice(0, 4).map(({ table, name, sheets }) => tableFacts(table, { money, name: tables.length > 1 && !sheets && name ? `The sheet “${name}”` : doc.name })).join("\n"); return text.length > 1600 ? `${text.slice(0, 1600).replace(/[;\n][^;\n]*$/, "")} …` : text;
}
