/**
 * SHEET-SORT-1: putting the rows of a table in order, and finding words in it.
 *
 * Whole rows change places, never one column alone. What stands on top (a title,
 * the names of the columns) and the sums at the foot stay where they are. Days go
 * by the calendar and figures by their value, also where a file wrote them as
 * words. A formula keeps the cells it used, wherever their row went, so every row
 * shows after it what it showed before. No DOM, no engine.
 */
import { RegExp } from "./kept-pattern.mjs";
import { columnName } from "./sheet-logic.mjs";
import { dayIn, figureIn, fold } from "./table-read.mjs";

const TOTAL = /^(?:(?:grand|sub|overall) ?totals?|totals?|sums?|average|summe|gesamt(?:summe|betrag)?|zwischensumme|durchschnitt|(?:sous )?total general|somme|moyenne|suma|promedio|media|totale|somma|soma)$/;
const isFormula = text => String(text).startsWith("=");
/** The parts of a formula that are no cells of this sheet are passed over: words in quotes, and cells of other sheets. */
const REF = /"(?:[^"]|"")*"|('(?:[^']|'')*'|[\p{L}_][\p{L}\p{N}_.]*)!(\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?|\$?\d+:\$?\d+|\$?[A-Z]{1,3}:\$?[A-Z]{1,3})|(?<![\p{L}\p{N}_.$])(?:(\$?[A-Z]{1,3}\$?)(\d+)(?::(\$?[A-Z]{1,3}\$?)(\d+))?|(\$?\d+:\$?\d+))(?![\p{L}\p{N}_.(!])/giu;

const place = letters => [...letters.replace(/\$/g, "").toUpperCase()].reduce((sum, one) => sum * 26 + one.charCodeAt(0) - 64, 0);
/** Every cell a formula names on its own sheet: [from row, to row, from column, to column]. @param own the name of that sheet */
function rowsUsed(formula, own) {
  const out = [], ownRef = name => name.replace(/^'|'$/g, "").replace(/''/g, "'").toLowerCase() === own.toLowerCase();
  for (const [all, sheet, there, , from, , , whole] of String(formula).matchAll(REF)) {
    if (sheet && !ownRef(sheet)) continue; const text = sheet ? there : whole ?? (from ? all : ""), numbers = text.match(/\d+/g)?.map(Number); if (!numbers) continue;
    const letters = text.match(/[A-Z]+/gi)?.map(place) ?? [1, Infinity]; out.push([Math.min(numbers[0], numbers.at(-1)), Math.max(numbers[0], numbers.at(-1)), Math.min(letters[0], letters.at(-1)), Math.max(letters[0], letters.at(-1))]);
  }
  return out;
}
/**
 * A formula after the rows changed places. What lies outside them stays.
 * @param goes(row) the new place of a row between `first` and `last`
 * @returns the formula, or null where it adds up a part of the rows, which mean something else in another order
 */
export function movedFormula(formula, { first, last, own = "", goes }) {
  let broken = false; const inside = row => row >= first && row <= last, ownRef = name => name.replace(/^'|'$/g, "").replace(/''/g, "'").toLowerCase() === own.toLowerCase();
  const pair = (a, from, b, to) => {
    const [x, y] = [Number(from), to === undefined ? null : Number(to)]; if (y === null) return inside(x) ? `${a}${goes(x)}` : `${a}${from}`;
    if (x === y) return inside(x) ? `${a}${goes(x)}:${b}${goes(x)}` : `${a}${from}:${b}${to}`; if (Math.min(x, y) > first && Math.min(x, y) <= last || Math.max(x, y) < last && Math.max(x, y) >= first) broken = true; return `${a}${from}:${b}${to}`;
  };
  const text = formula.replace(REF, (all, sheet, there, a, from, b, to, whole) => {
    if (sheet) { if (!ownRef(sheet)) return all; const hit = /^(\$?[A-Z]{1,3}\$?)(\d+)(?::(\$?[A-Z]{1,3}\$?)(\d+))?$/i.exec(there); if (hit) return `${sheet}!${pair(...hit.slice(1))}`; if (/\d/.test(there)) broken = true; return all; }
    if (whole) { broken = true; return all; } return from ? pair(a, from, b, to) : all;
  });
  return broken ? null : text;
}

/** Whether a formula outside the table takes its figure from one cell of a row that changes places: it will find another row there. */
export const pointsInto = (formula, { first, last, left, right }, own = "") => isFormula(formula) && rowsUsed(formula, own).some(([a, b, c, d]) => a === b && c === d && a >= first && a <= last && c >= left && c <= right);

/**
 * The table around a cell: as far as something stands beside something.
 * @param grid what is shown, [row][column], both from 0  @param written(row, column) what was typed there, both from 1
 * @param styled(row, column) a mark for how a cell looks: a row of names is often written otherwise
 * @returns {{top, left, bottom, right, head, first, last, named, names: string[]} | null} counted from 1; `first` to `last` are the rows that can change places
 */
export function tableAt(grid, row, column, { written = (r, c) => grid[r - 1]?.[c - 1] ?? "", styled = () => "" } = {}) {
  const high = grid.length, wide = grid[0]?.length ?? 0, full = (r, c) => r > 0 && c > 0 && r <= high && c <= wide && grid[r - 1][c - 1] !== "", some = (r1, r2, c1, c2) => { for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) if (full(r, c)) return true; return false; };
  let top = row, bottom = row, left = column, right = column;
  for (let again = true; again;) {
    again = false; if (top > 1 && some(top - 1, top - 1, left - 1, right + 1)) { top--; again = true; } while (bottom < high && some(bottom + 1, bottom + 1, left - 1, right + 1)) { bottom++; again = true; }
    if (left > 1 && some(top - 1, bottom + 1, left - 1, left - 1)) { left--; again = true; } if (right < wide && some(top - 1, bottom + 1, right + 1, right + 1)) { right++; again = true; }
  }
  // An empty cell beside a table is not a part of it.
  while (top < bottom && !some(top, top, left, right)) top++; while (bottom > top && !some(bottom, bottom, left, right)) bottom--; while (left < right && !some(top, bottom, left, left)) left++; while (right > left && !some(top, bottom, right, right)) right--;
  if (!some(top, bottom, left, right)) return null; const columns = Array.from({ length: right - left + 1 }, (_, at) => left + at), count = r => columns.filter(c => full(r, c)).length, shown = (r, c) => grid[r - 1]?.[c - 1] ?? "";
  // A title above the names stands alone in its line.
  let head = top; while (columns.length > 1 && head < bottom && head < top + 4 && count(head) === 1 && full(head, left) && count(head + 1) > 1) head++;
  const counted = text => figureIn(text) !== null || dayIn(text) !== null, words = columns.map(c => shown(head, c)), plainWords = words.some(Boolean) && columns.every(c => !isFormula(written(head, c)) && !counted(shown(head, c)) || shown(head, c) === ""), below = Array.from({ length: Math.min(40, bottom - head) }, (_, at) => head + 1 + at);
  const otherwise = columns.some(c => below.some(r => counted(shown(r, c))) && full(head, c)) || below.length > 0 && columns.some(c => full(head, c) && below.slice(0, 3).every(r => styled(r, c) !== styled(head, c))) || columns.length > 1 && words.every(Boolean) && new Set(words.map(fold)).size === words.length && below.some(r => count(r) > 1);
  const named = head < bottom && plainWords && otherwise; let last = bottom; const first = named ? head + 1 : head;
  // Sums at the foot: a word for it, or a formula over several of the lines above.
  const sums = r => TOTAL.test(fold(shown(r, left))) || columns.some(c => { const text = String(written(r, c)); return isFormula(text) && rowsUsed(text, "").some(([a, b]) => b > a && b < r && b >= first); });
  while (last > first && bottom - last < 4 && sums(last)) last--; if (bottom - last > 3) last = bottom;
  return { top, left, bottom, right, head, first, last, named, names: columns.map((c, at) => named && words[at].trim() || `${columnName(c)}`) };
}

/** What a column holds. @param cells [{ text, value }] where value is a number, or null for words  @returns "day" | "number" | "words" | "" */
export function kindOf(cells) {
  const full = cells.filter(({ text }) => text !== ""); if (!full.length) return ""; const days = full.filter(({ text, value, day }) => day || value === null && (dayIn(text, true) ?? dayIn(text)) !== null).length, figures = full.filter(({ text, value, day }) => !day && (value !== null || figureIn(text) !== null)).length;
  return days > full.length * .6 ? "day" : figures > full.length * .6 ? "number" : "words";
}
/** What each cell is compared by: [rank, value]. Figures, then words, then errors; empty ones are last either way. */
function keysOf(cells, comma) {
  const kind = kindOf(cells), loose = kind === "day" && cells.some(({ text, value }) => text && value === null), first = new RegExp(`^(\\d{1,2})[-/.](\\d{1,2})[-/.]`), dayFirst = loose && cells.some(({ text }) => Number(first.exec(text)?.[1]) > 12) && !cells.some(({ text }) => Number(first.exec(text)?.[2]) > 12);
  return cells.map(({ text, value, day, error }) => {
    if (text === "") return [9, ""]; if (error) return [3, text];
    // In a file from a country that writes the day first, "13/02" stayed words and "12/02" became the 2nd of December: here both are read by what they show.
    if (kind === "day") { const time = loose ? dayIn(text, dayFirst) : null; if (time !== null) return [0, time]; if (value !== null) return [0, Math.round(value - 25569) * 86400000]; return [1, text]; }
    const figure = value ?? (kind === "number" ? figureIn(text, comma) : null); return figure !== null && figure !== undefined ? [0, figure] : [1, text];
  });
}
/**
 * The new order of the rows.
 * @param columns one list of cells for each thing it is sorted by, the first counts most  @param down for each of them, whether the largest comes first
 * @returns {number[]} the old places, from 0, in their new order
 */
export function orderOf(columns, down, { language = "en", comma = false } = {}) {
  const compare = new Intl.Collator(language, { numeric: true, sensitivity: "base" }).compare, keys = columns.map(cells => keysOf(cells, comma));
  return columns[0].map((_, at) => at).sort((a, b) => {
    for (let at = 0; at < keys.length; at++) { const [x, p] = keys[at][a], [y, q] = keys[at][b]; if (x === 9 || y === 9) { if (x !== y) return x - y; continue; } const way = x !== y ? x - y : typeof p === "number" ? p - q : compare(p, q); if (way) return down[at] ? -way : way; }
    return a - b;
  });
}

/** What the two ways are called, smallest or first one first. */
export const WAYS = Object.freeze({ day: ["Oldest first", "Newest first"], number: ["Smallest first", "Largest first"], words: ["A to Z", "Z to A"], "": ["A to Z", "Z to A"] });

/** Where words stand: [[row, column]], from 1. "1200" finds "$1,200.00" too. @param written what was typed, for figures  @param start whether a word has to begin so */
export function placesOf(grid, said, { written = () => "", start = false, most = 100_000 } = {}) {
  const want = fold(said), bare = String(said).trim().toLowerCase(), digits = /^[$€£]?\s*[\d.,]+$/.test(bare) ? bare.replace(/[^\d.]/g, "") : "", out = []; if (!bare) return out;
  for (let r = 0; r < grid.length && out.length < most; r++) for (let c = 0; c < grid[r].length; c++) { const text = grid[r][c]; if (text && (start ? want && ` ${fold(text)}`.includes(` ${want}`) : text.toLowerCase().includes(bare) || want && fold(text).includes(want) || digits && (text.replace(/[^\d.]/g, "").includes(digits) && /^\D{0,4}[\d.,]+\D{0,4}$/.test(text) || String(written(r + 1, c + 1)) === digits))) out.push([r + 1, c + 1]); } return out;
}

/* ---- By talking ---- */
const COURTESY = /^(?:(?:hey|ok|okay|so|now|please|then|and|also|athena)[,.! ]+)*(?:(?:can|could|would|will) you (?:please )?|please |i(?:'d| would) like (?:you )?to |i want (?:you )?to |let's )?/i;
export const tidy = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/[“”]/g, "\"").replace(/\s+/g, " ").trim().replace(COURTESY, "").replace(/(?:[,\s]+(?:please|thanks|thank you|athena|for me|now|instead))*[.?!\s]*$/i, "").trim();
const DOWN = "biggest|highest|largest|most expensive|priciest|most|newest|latest|most recent|best", UP = "smallest|lowest|least expensive|least|fewest|cheapest|oldest|earliest|worst", DAYS = /newest|latest|most recent|oldest|earliest/i;
const WAY = `(?:(?:in |with )?(?:the )?(?:${DOWN}|${UP})(?: (?:one|ones|numbers?|amounts?|dates?|first|on top|at the top|to (?:the )?(?:biggest|highest|largest|most expensive|most|newest|latest|smallest|lowest|least|cheapest|oldest|earliest)))*|from (?:the )?(?:${DOWN}|${UP}|high|low|a|z|old|new|big|small)(?: to (?:the )?(?:${DOWN}|${UP}|high|low|a|z|old|new|big|small))?|(?:high|low|big|small|large|old|new) to (?:high|low|big|small|large|old|new)|a (?:to|-|through) z|z (?:to|-|through) a|a-z|z-a|(?:in )?(?:ascending|descending|reverse(?:d)?|alphabetical|abc)(?: order)?|alphabetically|backwards)`;
const IT = "(?:it|this|that|them|these|everything|all(?: of (?:it|them))?|(?:the|this|my|all the|all) (?:whole )?(?:rows?|lines?|sheet|spread ?sheet|table|list|data|file|numbers|names|entries|excel (?:file|sheet)))";
/** true is down, false is up, null when nothing was said */
const wayOf = said => !said ? null : /^(?:from )?(?:the )?(?:low|small|old|a|smallest|lowest|least|cheapest|oldest|earliest)\b/i.test(said.trim()) ? false : new RegExp(`\\b(?:${DOWN}|high to|big to|large to|new to|z to|z-a|z (?:-|through)|descending|reversed?|backwards)\\b`, "i").test(said) ? true : false;
/**
 * @returns {{ keys: { by: string, down: boolean | null }[], turn?: true } | null} an empty `by` is for the sheet to choose; `turn` is the other way round
 */
export function sortWish(content) {
  const text = tidy(content); if (!text || text.length > 120) return null; let m;
  if (/^(?:(?:sort|order|put|turn|flip) (?:it|them|that|the (?:order|rows)) )?(?:the )?(?:other way|opposite)(?: (?:a?round|order|direction))?$|^(?:reverse|flip|turn around) (?:it|them|that|the (?:order|sort(?:ing)?|rows))$|^(?:now )?(?:in )?reverse(?: order)?$/i.test(text)) return { keys: [], turn: true };
  const LEADS = new RegExp(`^(?:the )?(${DOWN}|${UP}) (?=\\p{L})(?!first|to\\b|on top|at the top|ones?\\b)(.+)$`, "iu"), one = said => { const led = LEADS.exec(said.trim()); if (led) return { ...one(led[2]), down: wayOf(led[1]) }; const hit = new RegExp(`^(.*?)(?:,? (?:column )?)?\\(?(?:\\b(${WAY}))?\\)?$`, "i").exec(said.trim()), by = (hit?.[1] ?? said).replace(/^(?:the|its|their) /i, "").replace(/^column (?=.)|[,\s]+(?:column)?$|^"|"$/gi, "").trim(); return { by, down: wayOf(hit?.[2]), ...(!by && hit?.[2] && { kind: DAYS.test(hit[2]) ? "day" : "number" }) }; };
  if (m = new RegExp(`^(?:re-?)?(?:sort|order|arrange|organi[sz]e|rank|alphabeti[sz]e)(?: ${IT})?(?: (?:in|into) (?:the )?order)?(?:,? (?:by|after|on|according to|based on|of) (.{1,70}))$`, "i").exec(text) ?? /^(?:re-?)?(?:sort|order|arrange) (column [A-Z]{1,2}\b.{0,30})$/i.exec(text) ?? new RegExp(`^(?:put|get|arrange|list) ${IT} in (?:the )?order (?:of|by) (.{1,70})$`, "i").exec(text)) {
    const keys = m[1].split(/,? (?:and )?then (?:by )?|,? and (?:by )?|, (?:by )?(?!(?:the )?(?:big|high|larg|most|new|lat|small|low|least|old|earl|cheap|a to|z to|asc|desc|from|in ))/i).map(one); return keys.length <= 3 && keys.every(({ by }) => by.length <= 40) ? { keys } : null;
  }
  if (m = new RegExp(`^(?:put|get|arrange) ${IT} in (?:the )?(alphabetical|abc|reverse alphabetical|ascending|descending|number|numerical|date|chronological) order$`, "i").exec(text) ?? /^(alphabeti[sz]e)(?: .{1,20})?$/i.exec(text)) { if (/^alphabeti[sz]e ./i.test(text) && !new RegExp(`^alphabeti[sz]e ${IT}$`, "i").test(text)) return null; return { keys: [/date|chrono/i.test(m[1]) ? { by: "", down: null, kind: "day" } : /number|numer|ascend|descend/i.test(m[1]) ? { by: "", down: /descend/i.test(m[1]), kind: "number" } : { by: "", down: /reverse/i.test(m[1]), kind: "words" }] }; }
  if (m = new RegExp(`^(?:re-?)?(?:sort|order|arrange)(?: ${IT})?(?:,? (${WAY}))?$`, "i").exec(text) ?? new RegExp(`^(?:put |show |move |list )?(?:it |them )?((?:the )?(?:${DOWN}|${UP})(?: (?:ones?|costs?|numbers?|amounts?|dates?|rows?|entries))? (?:first|at the top|on top))$`, "i").exec(text)) {
    const way = m[1] ?? "", down = wayOf(way); return { keys: [{ by: "", down, ...(DAYS.test(way) ? { kind: "day" } : way && !/alphabet|abc|\ba\b|\bz\b|a-z|z-a/i.test(way) ? { kind: "number" } : way ? { kind: "words" } : {}) }] };
  }
  return null;
}
const CLASSES = [[/^(?:amounts?|costs?|prices?|money|values?|totals?|how (?:much|expensive)(?: .*)?|expensive|cheap(?:est)?|numbers?|figures?|sizes?|spending)$/, "number"], [/^(?:dates?|days?|time|when.*|age|chronolog.*|months?)$/, "day"], [/^(?:names?|alphabet(?:ical)?(?: order)?|abc|letters?|titles?|who|people|what|words?|items?|descriptions?|categor(?:y|ies))$/, "words"]];
/**
 * The column that was meant. @param kinds(at) what it holds
 * @returns its place in `names`, from 0, or -1
 */
export function columnFor(names, { by = "", kind = "" }, kinds, left = 1) {
  const want = fold(by), bare = word => word.replace(/(?<=\p{L}{3})(?:es|s)\b/gu, ""), all = names.map(fold), letter = /^(?:column )?([a-z]{1,2})$/i.exec(by.trim())?.[1];
  if (want) {
    for (const same of [name => name === want, name => bare(name) === bare(want), name => name.split(" ").includes(want) || bare(name).split(" ").includes(bare(want))]) { const at = all.findIndex(name => name && same(name)); if (at >= 0) return at; }
    if (letter) { const at = [...letter.toUpperCase()].reduce((sum, one) => sum * 26 + one.charCodeAt(0) - 64, 0) - left; return at >= 0 && at < names.length ? at : -1; }
    const about = CLASSES.find(([words]) => words.test(want)); if (!about) return -1; kind = about[1];
  }
  const fits = names.map((_, at) => at).filter(at => !kind || kinds(at) === kind); if (kind !== "number") return fits[0] ?? -1;
  return fits.find(at => /\b(?:amount|total|cost|price|spent|paid|betrag|summe|preis|kosten|montant|prix|importe|importo|precio|prezzo|valor|preco)\b/.test(all[at])) ?? fits.find(at => !COUNTS.test(all[at])) ?? fits[0] ?? -1;
}
/** A column of running numbers begins with the smallest. */
export const COUNTS = /^(?:(?:\p{L}+ )?(?:id|no|nr|number|nummer|numero|year|jahr|week|month|order|rank|place|position|age|row|zip|code|grade)|)$/u;

const NOT_A_PLACE = /^(?:it|that|this|them|me|us|you|out|help|something|anything|someone|a|the|my|next|home|back|sleep|bed|work|sheet|spread ?sheet|table)$/i;
/** @returns {{ words: string, sure: boolean } | { cell: string } | { row: number } | { next: true } | null} `sure` when the sheet itself was named, so that "not there" is an answer */
export function findWish(content) {
  const text = tidy(content); if (!text || text.length > 100) return null; let m;
  if (/^(?:(?:find|show(?: me)?|go to) )?(?:the )?next(?: one| (?:match|place|hit))?$/i.test(text)) return { next: true };
  if (m = /^(?:go|jump|scroll|take me) to (?:cell )?([A-Z]{1,2}\d{1,6})$/i.exec(text)) return { cell: m[1].toUpperCase() }; if (m = /^(?:go|jump|scroll|take me) to (?:row|line) (\d{1,6})$/i.exec(text)) return { row: Number(m[1]) };
  const THERE = "(?: (?:is )?(?:in|on|inside) (?:it|here|there|this|(?:the|this|my) (?:spread ?sheet|sheet|table|file|list|excel (?:file|sheet))))";
  const through = new RegExp(`^(?:search|look through|look in) (?:it|(?:the|this|my) (?:spread ?sheet|sheet|table|file|list)) for (.{1,60}?)()$`, "i").exec(text); if (through) return { words: through[1].replace(/^(?:the|an?) (?=.)/i, ""), sure: true };
  const said = new RegExp(`^(?:find|look for|search for|search|locate|look up) (?:the (?:row|line|cell)s? (?:with|for|of|that says) |the word |cell )?(.{1,60}?)(${THERE})?$`, "i").exec(text)
    ?? new RegExp(`^(?:where(?:'s| is| are| does it say| do you see)|(?:what|which) (?:row|line|cell) (?:is|has|says)|(?:jump|scroll) to|show me (?:the (?:row|line) (?:for|with|of)|where)) (.{1,60}?)(?: (?:is|are|stands?))?(?: in)?(${THERE})?$`, "i").exec(text) ?? new RegExp(`^(?:is|are|do you see|is there|are there)(?: an?| any)? (.{1,60}?)(${THERE})$`, "i").exec(text);
  if (!said) return null; const words = said[1].replace(/^(?:the|an?) (?=.)/i, "").replace(/^"|"$/g, "").trim(); return !words || NOT_A_PLACE.test(words) || /^(?:me|my|our|your|us) /i.test(words) ? null : { words, sure: !!said[2] || /^(?:what|which) (?:row|line|cell)|^show me the (?:row|line)|\b(?:row|line|cell)s? (?:with|for|of|that says)\b/i.test(text) };
}

/** What is sorted, by which of its columns and which way round. @param tables from tableAt, each with `kinds`, what its columns hold
 *  @returns {{ table, keys: {at: number, down: boolean}[] } | { miss: string, names?: string[] }} */
export function planSort({ keys }, tables) {
  const sized = [...tables].filter(({ first, last }) => last > first).sort((a, b) => b.last - b.first - a.last + a.first); if (!sized.length) return { miss: "table" }; let miss = null;
  for (const table of sized) {
    const found = keys.map(key => columnFor(table.names, key, at => table.kinds[at], table.left)); if (found.some(at => at < 0)) { miss ??= { miss: "column", by: keys[found.findIndex(at => at < 0)], names: table.names }; continue; }
    return { table, keys: found.map((at, i) => ({ at, down: keys[i].down ?? (table.kinds[at] === "number" && !COUNTS.test(fold(table.names[at]))) })) };
  }
  return miss;
}
const way = (kind, down) => WAYS[kind][Number(down)].replace(/^(?=[A-Z][a-z])./, one => one.toLowerCase()), called = (table, at) => table.named && table.names[at] !== columnName(table.left + at) ? table.names[at] : `column ${columnName(table.left + at)}`;
/** What she says after it. */
export function sortSaid({ table, keys, same, elsewhere }) {
  const how = keys.map(({ at, down }, i) => `${i ? "then by" : "by"} ${called(table, at)}, ${way(table.kinds[at], down)}`).join(", "); return `${same ? "It is in that order already:" : "Sorted"} ${how}.${elsewhere ? " A formula outside the table points to one of its rows, so check that one." : ""}`;
}
export const CANT = Object.freeze({
  table: "There are no rows to sort here yet.", joined: "Some cells in this table are joined, so its rows can't change places. Nothing was changed.", part: "A formula here adds up some of the lines, and would add up others after sorting. Nothing was changed.", spill: "A formula here fills several cells, so the rows can't change places. Nothing was changed.",
});
export const TOO_LONG = "This sheet is too long for me to read all of it, so I would get that wrong. Add up and Average on the page take in every row.";
/** No such column. @param miss from planSort */
export function missSaid({ by, names }) {
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]; return by.by ? `There is no column “${by.by}” in this sheet. It has ${list}.` : `I see no column with ${{ day: "dates", number: "numbers", words: "words" }[by.kind] ?? "that"} in this sheet.`;
}
/** Where the words stand, with what stands beside them, or that they are not there. */
export function foundSaid({ words, others = [], text, cell, beside = "", nr = 1, many = 1 }) {
  if (!cell) return others.length ? `“${words}” is not on this sheet, but it is on ${others.map(({ name }) => `“${name}”`).join(" and ")}.` : `I can't find “${words}” in this sheet.`;
  return `“${text.slice(0, 80)}” is in ${cell}.${beside}${many > 1 ? ` That is ${nr} of ${many}. Say “next” for the next one.` : ""}`;
}
