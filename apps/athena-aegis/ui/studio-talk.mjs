/**
 * STUDIO-TALK-1: the next sentence about what she just made in the Studio.
 * "Make the rent 1400", "add a row for pets", "what's the total", "remove the
 * last slide", "make it shorter". The sheet stood in the Studio, and the
 * sentence went to her small model, which had not seen it: it sent people to a
 * "Spending tab" and named a total of $4,250 for a sheet full of empty cells.
 *
 * What has one right answer is done here with fixed rules: a cell, a row, a
 * column, a sum. What needs writing ("make it shorter") is handed back as
 * `change`, for her model with the work in front of it. No DOM, no model.
 */
import { isGrocery } from "./list-aisles.mjs";
import { COMES_IN, LIMITS, cellNumber, sheetCells } from "./studio-source.mjs";

const COURTESY = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|then|cool|great|nice|thanks|perfect|also|and|oh|athena)[,.! ]+)*(?:(?:can|could|would|will) (?:you|we|i) (?:please )?|(?:tell|show) me |let's |i (?:want|need) (?:you )?to |i'd like (?:you )?to |please )*/i;
const tidy = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().replace(COURTESY, "").replace(/(?:[,\s]+(?:please|thanks|thank you|athena|for me|too|as well|also))*[.?!\s]*$/i, "").trim();
const capital = text => text.charAt(0).toUpperCase() + text.slice(1), fold = text => String(text ?? "").toLowerCase().replace(/^(?:the|my|our|a|an|some) /, "").replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();
const list = parts => parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
const figure = n => Number(n.toFixed(2)).toLocaleString("en-US", { maximumFractionDigits: 2 });
const N = "[$€£]?(\\d[\\d,]*(?:\\.\\d+)?)(?: ?(?:dollars?|bucks|euros?|pounds?))?(?: (?:a|per|each) (?:month|week|year))?";
const amount = text => String(Number(text.replace(/,/g, "")));
/** What another tool keeps is no line of a sheet. */
const ELSEWHERE = /\b(?:list|calendar|reminders?|timer|alarm|notes?|memory|chat|slides?|pictures?|photos?|chart|graph|email|document)\b/i;
const OTHERS = /^(?:remind|wake|call|text|email|message|play|open|start|write|note|remember|buy|book|look|search|find|when|where|who|why|is|are|does|did|do|should)\b/i;
const IT = "(?:it|this|that|(?:the|this|that|my) (?:(?:spread)?sheet|table|budget|document|report|letter|deck|presentation|slides|slide ?show|whole thing))";

/** The one row or column a name means: said exactly, else the only one that holds all its words. -1 when none, -2 when several. */
function called(names, name) {
  const said = fold(name), all = names.map(fold); if (!said) return -1;
  const exact = all.indexOf(said); if (exact >= 0) return exact;
  const stem = word => word.replace(/(?:ies|y)$/, "i").replace(/s$/, ""), want = said.split(" ").map(stem), hits = all.flatMap((each, at) => { const words = each.split(" ").map(stem); return want.every(word => words.includes(word)) || words.length === want.length - 1 && words[0] && words.every(word => want.includes(word)) ? [at] : []; });
  return hits.length === 1 ? hits[0] : hits.length ? -2 : -1;
}
const isActual = name => /\b(?:actual(?:ly)?|spent|paid|real|really)\b/i.test(name), isPlanned = name => /\b(?:planned|plan|budget(?:ed)?|expected|estimate[ds]?)\b/i.test(name), isMoney = name => /\b(?:cost|amount|price|total|value|spent|paid|planned|budget(?:ed)?|actual|expected|fee|each)\b/i.test(name);
/** The column a figure goes into. */
function figures(sheet, spent) {
  const worked = new Set((sheet.formulas ?? []).map(f => f.column)), head = sheet.rows[0], free = head.map((_, c) => c).filter(c => c && !worked.has(c)), holds = c => sheet.rows.slice(1).some(row => cellNumber(row[c]) !== null);
  return (spent ? free.find(c => isActual(head[c])) : undefined) ?? free.find(c => isPlanned(head[c])) ?? free.find(c => isMoney(head[c])) ?? free.find(holds) ?? (head.length === 2 ? 1 : -1);
}
const copy = sheet => ({ rows: sheet.rows.map(row => [...row]), formulas: (sheet.formulas ?? []).map(f => ({ ...f })) });
/** "The total is 2,000 planned and 1,850 actual." */
function totalSays(sheet) {
  const { head, cells, total } = sheetCells(sheet), filled = head.map((_, c) => cells.some(row => typeof row[c].value === "number")), sums = total ? total.flatMap((cell, c) => c && typeof cell.value === "number" && filled[c] ? [{ name: head[c], value: cell.value }] : []) : [];
  if (!sums.length) return "There is nothing to add up yet, because no figures are filled in. Say one, such as “make the rent 1400”, or click a cell and type it.".replace("the rent", () => `${sheet.rows[1]?.[0] ? sheet.rows[1][0].toLowerCase() : "the rent"}`);
  const words = sums.length === 1 ? figure(sums[0].value) : list(sums.map(each => `${figure(each.value)} under ${each.name}`)), empty = sums.length === 1 ? cells.filter(row => row.every((cell, c) => !c || typeof cell.value !== "number")).length : 0;
  // "What is left over is -60" is a riddle.
  if (total[0].value === "Left over" && sums.length === 1 && sums[0].value < 0) return `That is ${figure(-sums[0].value)} more than comes in.`;
  return `${total[0].value === "Left over" ? "What is left over" : "The total"} is ${words}.${empty ? ` ${empty} ${empty === 1 ? "row has" : "rows have"} no figure yet.` : ""}`;
}
/** "Pets", "pets 50", "Netflix at 15 dollars", "50 for pets" as {name, value}. */
function line(part) {
  const back = new RegExp(`^${N} (?:for|on|to) (.{2,40})$`, "i").exec(part), front = new RegExp(`^(.{2,40}?)(?: at| for|:| -| is| =|,)? ${N}$`, "i").exec(part), name = (back?.[2] ?? front?.[1] ?? part).replace(/^(?:(?:a|another|one more|new) (?:row|line)(?: for| called| named)? |a |an |the |my |our |for )+/i, "").replace(/ (?:to (?:it|this|that|the (?:sheet|table|spreadsheet|budget)))$/i, "").trim();
  return !name || name.length > 40 || name.split(" ").length > 5 || /\d/.test(name) && !back && !front || /^(?:it|that|this|them|more|one|another|something|column|row)$/i.test(name) ? null : { name: capital(name), value: back ? amount(back[1]) : front ? amount(front[2]) : "" };
}
const parts = text => text.split(/\s*,\s*(?:and\s+)?(?!\d{3}\b)|\s+and\s+/i).filter(Boolean);
const SET = [new RegExp(`^(?:make|set|change|put|update|turn) (.{2,40}?)(?: to| at| as| =|:)? ${N}$`, "i"), new RegExp(`^(.{2,40}?) (?:is|are|was|were|costs?|should be|will be|comes to|=|:) (?:about |only |now )?${N}$`, "i")];
const PUT = [new RegExp(`^(?:put|write|enter|type|set) (?:in )?${N} (?:for|in|into|on|next to|beside|under|as) (.{2,40})$`, "i"), new RegExp(`^(?:i|we)(?:'ve| have)? (?:really |actually )?(?:spent|paid) ${N} (?:on|for) (.{2,40})$`, "i"), new RegExp(`^(?:i|we)(?:'ve| have)? (?:only )?(?:pay|spend) ${N} (?:on|for) (.{2,40})$`, "i")];
/** {name, value} for one figure that is given, else null. */
function given(part) { for (const form of SET) { const m = form.exec(part); if (m) return { name: m[1], value: amount(m[2]) }; } for (const [at, form] of PUT.entries()) { const m = form.exec(part); if (m) return { name: m[2], value: amount(m[1]), spent: at === 1 }; } return null; }
const more = new RegExp(`^(?:add|put) (?:another )?${N} (?:more )?(?:to|on|onto) (.{2,40})$|^(?:take|subtract|remove) ${N} (?:off|from|out of) (.{2,40})$`, "i");

/** The table as lines for a chart: "Rent 1200". */
export function chartOf({ rows }) {
  const head = rows[0], full = c => rows.slice(1).filter(row => cellNumber(row[c]) !== null).length, columns = head.map((_, c) => c).filter(c => c && full(c) > 1), c = columns.find(c => /\b(?:amount|cost|total|price|actual|spent|paid)\b/i.test(head[c])) ?? columns[0];
  return c ? rows.slice(1).flatMap(row => cellNumber(row[c]) === null || !row[0] ? [] : [`${row[0].replace(/\s*\d+$/, "") || row[0]}: ${cellNumber(row[c])}`]).join("\n") : "";
}
/** "Make a chart of it", said about a sheet. */
export const wantsChart = text => /^(?:make|draw|show|create|give|put|turn)(?: me)? (?:it |this |that |them )?(?:in(?:to)? |as )?(?:an? )?(?:bar |line |column |pie )?(?:chart|graph|diagram)(?: (?:of|from|out of|with|for) (?:it|this|that|them|these|(?:the|this|my) (?:spread ?sheet|sheet|table|numbers|budget|expenses)))?$|^(?:chart|graph|plot) (?:it|this|that|them|the numbers)$/i.test(text);

/**
 * @param {string} content what was said
 * @param {{ title: string, sheet: { rows: string[][], formulas?: object[] } }} work the sheet in the Studio
 * @returns {{ answer: string, sheet?: object, title?: string } | { change: string } | null} what to say, with the new sheet; or a change for her model
 */
export function sheetNext(content, work) {
  const text = tidy(content), low = text.toLowerCase(), old = work?.sheet; if (!old || !text || text.length > 160) return null;
  const head = old.rows[0], names = old.rows.slice(1).map(row => row[0]), sheet = copy(old), done = (answer, rest = {}) => ({ answer, sheet, ...rest }), is = form => new RegExp(`^(?:${form})$`, "i").test(text);
  if (wantsChart(text)) { const chart = chartOf(old); return chart.split("\n").length > 1 ? { answer: "", chart } : { answer: "There are not enough numbers in the sheet for a chart yet." }; }
  // ---- questions ----
  const plan = head.findIndex(isPlanned), real = head.findIndex(isActual), sums = sheetCells(old).total;
  if (plan > 0 && real > 0 && typeof sums?.[plan]?.value === "number" && sums[real]?.value && is("(?:how much|what)(?:'s| is| do (?:i|we) have) left(?: over)?|(?:are|am) (?:i|we) (?:over|under|within|on)(?: the| my| our)? budget|how much (?:have|did) (?:i|we) (?:spend|spent)(?: (?:so far|in all|in total|altogether))?")) {
    const over = sums[real].value - sums[plan].value; return { answer: `${figure(sums[real].value)} is spent of the ${figure(sums[plan].value)} planned, so ${over > 0 ? `you are ${figure(over)} over` : over ? `${figure(-over)} is left` : "nothing is left"}.` };
  }
  if (is(`(?:what(?:'s| is) |give me |work out |add up )?(?:the |my |our )?(?:grand |whole |monthly )?(?:total|sum)(?: (?:now|so far|cost|amount))*(?: (?:of|for) (?:it|this|that|everything|all of it))?|(?:add|total) (?:it|them|that|everything|it all)(?: all)? up|how much is (?:it|that|this|everything)(?: (?:all together|altogether|in all|in total|all in all))*|how much (?:does|do|did) (?:it|that|they|everything) (?:all )?(?:add up|come) to|what does (?:it|that|everything) (?:all )?(?:add up|come) to|(?:how much|what)(?:'s| is| do (?:i|we) have) left(?: over)?`)) return { answer: totalSays(old) };
  const how = /^(?:how much (?:is|are|for|did (?:i|we) (?:plan|budget|spend|pay|put)(?: (?:for|on))?|do (?:i|we) (?:spend|pay)(?: (?:for|on))?)|what(?:'s| is| did (?:i|we) put (?:for|in)))(?: the| my| our)? (.{2,40})$/i.exec(text);
  if (how) { const at = called(names, how[1]); if (at >= 0) { const { cells } = sheetCells(old), told = cells[at].flatMap((cell, c) => c && cell.value !== "" ? [`${head[c]} ${typeof cell.value === "number" ? figure(cell.value) : cell.value}`] : []); return { answer: told.length ? `${names[at]}: ${told.join(", ")}.` : `${names[at]} has no figure yet. Say one, such as “make ${names[at].toLowerCase()} 200”.` }; } }
  if (is("what(?:'s| is)? (?:costs? (?:me |us )?|is )?the (?:most|biggest|highest|largest|most expensive)(?: (?:one|cost|expense|item|row|amount))?|(?:which|what)(?: (?:one|row|item))? (?:is|costs?)(?: me| us)? (?:the )?(?:most|biggest|highest|largest|most expensive)")) {
    const c = figures(old), rows = c < 0 ? [] : old.rows.slice(1).flatMap(row => cellNumber(row[c]) === null || COMES_IN.test(row[0]) ? [] : [[row[0], cellNumber(row[c])]]).sort((a, b) => b[1] - a[1]);
    return { answer: rows.length ? `${rows[0][0]}, with ${figure(rows[0][1])}.` : "No figures are filled in yet." };
  }
  if (is("how many (?:rows|lines|items|things)(?: (?:are there|does it have|are in (?:it|there)))?")) return { answer: `${names.length}.` };
  if (OTHERS.test(text) && !/^call (?:it|this|the)\b/i.test(text)) return null;
  // ---- its name ----
  const title = /^(?:change|set) (?:the |its )?(?:title|name) to (.{2,60})$|^(?:call|name|title|rename) (?:it|this|the (?:spread)?sheet|the table)(?: to)? (.{2,60})$/i.exec(text), new1 = title && (title[1] ?? title[2]).replace(/^["“]|["”]$/g, ""); if (new1) return { answer: `It is called “${capital(new1)}” now.`, title: capital(new1).slice(0, LIMITS.heading) };
  const rename = /^(?:rename|change)(?: the)? (.{2,40}?)(?: (row|column))? (?:to|into) ([^\d$€£].{1,39})$/i.exec(text) ?? /^call(?: the)? (.{2,40}?) (row|column) ([^\d].{1,39})$/i.exec(text);
  if (rename) {
    const c = rename[2]?.toLowerCase() === "row" ? -1 : called(head, rename[1]), r = c >= 0 || rename[2]?.toLowerCase() === "column" ? -1 : called(names, rename[1]), to = capital(rename[3]).slice(0, LIMITS.cell);
    if (c >= 0) { sheet.rows[0][c] = to; return done(`The column “${head[c]}” is called “${to}” now.`); } if (r >= 0) { sheet.rows[r + 1][0] = to; return done(`“${names[r]}” is called “${to}” now.`); }
  }
  // ---- columns ----
  const column = /^(?:add|make|put in|insert|give (?:it|me)|i need|include) (?:an? |another |one more |the |new )*columns? (?:for|called|named|with|that says|about) (.{2,60})$/i.exec(text)?.[1] ?? /^(?:add|make|put in|insert|give (?:it|me)|i need|include) (?:an? |another |new )*(.{2,30}?) columns?$/i.exec(text)?.[1];
  if (column && !/\b(?:percent|percentage|average|formula|if|each|times|multiplied|minus)\b/i.test(column)) {
    const asked = (/\bwhat (?:we|i)\b/i.test(column) ? [column] : parts(column)).map(name => /\bwhat (?:we|i)(?:'ve| have)? (?:really |actually )?(?:spent|spend|paid|pay)\b|^(?:the )?(?:actual|real)(?: (?:cost|amount|spending|price))?s?$/i.test(name) ? "Spent" : capital(name.replace(/^(?:the|a|an|my|our) /i, "").replace(/^["“]|["”]$/g, "")).slice(0, 40));
    const have = asked.flatMap(name => { const c = name === "Spent" ? head.findIndex(isActual) : called(head, name); return c >= 0 ? [head[c]] : []; });
    if (have.length === asked.length) return { answer: `It has a column for that already: ${list(have.map(name => `“${name}”`))}. Say “we spent 550 on ${names[0]?.toLowerCase() ?? "groceries"}” and I fill it in.`.replace(/ Say “we spent.*$/, tail => have.some(isActual) ? tail : "") };
    const fresh = asked.filter(name => called(head, name) < 0 && !(name === "Spent" && head.some(isActual)));
    if (head.length + fresh.length > LIMITS.columns) return { answer: `A sheet here holds ${LIMITS.columns} columns. Take one out first.` };
    for (const name of fresh) {
      const plan = sheet.rows[0].findIndex(isPlanned), real = sheet.rows[0].findIndex(isActual), at = sheet.rows[0].length; sheet.rows.forEach((row, r) => row.push(r ? "" : name));
      if (/^(?:left|difference|remaining|(?:what(?:'s| is) )?left(?: over)?|over or under|balance)$/i.test(name) && plan > 0 && real > 0) sheet.formulas.push({ column: at, left: plan, op: "-", right: real });
    }
    const sums = sheet.formulas.length > (old.formulas ?? []).length; return done(`I added the ${fresh.length > 1 ? "columns" : "column"} ${list(fresh.map(name => `“${name}”`))}${sums ? ". It works itself out" : ""}.`);
  }
  // ---- taking out ----
  const drop = /^(?:remove|delete|take out|drop|get rid of|cross out|lose)(?: the| my| our)? (.{2,40}?)(?: (row|column|line)s?)?$/i.exec(text);
  if (drop && !ELSEWHERE.test(drop[1]) && !/^(?:it|that|this|everything|all|all of it)$/i.test(drop[1])) {
    const last = /^last$/i.test(drop[1]), wantColumn = /column/i.test(drop[2] ?? ""), c = last ? wantColumn ? head.length - 1 : -1 : /row|line/i.test(drop[2] ?? "") ? -1 : called(head, drop[1]), r = last ? wantColumn ? -1 : names.length - 1 : wantColumn ? -1 : called(names, drop[1]);
    if (r >= 0) { if (names.length < 2) return { answer: "It is the only row, so I left it in." }; sheet.rows.splice(r + 1, 1); return done(`I took out ${names[r] ? `“${names[r]}”` : "the last row"}.`); }
    if (c === 0 || c > 0 && head.length < 3) return { answer: "The sheet needs that column, so I left it in." };
    if (c > 0) { sheet.rows.forEach(row => row.splice(c, 1)); sheet.formulas = sheet.formulas.filter(f => ![f.column, f.left, f.right].includes(c)).map(f => ({ ...f, column: f.column - (f.column > c), left: f.left - (f.left > c), right: f.right - (f.right > c) })); return done(`I took out the column “${head[c]}”.`); }
    if (r === -2 || c === -2) return { answer: `More than one row fits “${drop[1]}”. Say its whole name.` };
    if (drop[2]) return { answer: `There is no “${drop[1]}” in it.` };
  }
  // ---- order ----
  const sort = /^(?:sort|order|arrange)(?: (?:it|this|them|the (?:rows|sheet|table)))?(?: by (.{2,30}?))?(?: (?:from )?(?:(biggest|highest|largest|most)|(?:smallest|lowest|least|cheapest|a to z|alphabetical(?:ly)?))(?: (?:first|to .+))?)?$/i.exec(text) ?? /^(?:put )?(?:the )?(biggest|highest|largest|most expensive)(?: (?:ones?|costs?|numbers?|amounts?))? (?:first|at the top|on top)$/i.exec(text);
  if (sort) {
    const top = /biggest|highest|largest|most/i.test(low), by = sort[1] && !/^(?:biggest|highest|largest|most expensive)$/i.test(sort[1]) ? /^(?:name|names|alphabet|category)$/i.test(sort[1]) ? 0 : /^(?:amount|cost|price|size|number|value)s?$/i.test(sort[1]) ? figures(old) : called(head, sort[1]) : top ? figures(old) : 0;
    if (by >= 0) { const { cells } = sheetCells(old), key = r => cells[r][by].value, order = names.map((_, r) => r).sort((a, b) => { const x = key(a), y = key(b); if ((x === "") !== (y === "")) return x === "" ? 1 : -1; return typeof x === "number" && typeof y === "number" ? /smallest|lowest|least|cheapest/i.test(low) ? x - y : y - x : String(x).localeCompare(String(y)); }); sheet.rows = [sheet.rows[0], ...order.map(r => [...old.rows[r + 1]])]; return done(`Sorted by ${head[by]}.`); }
  }
  // ---- figures ----
  const step = more.exec(text), into = step && called(names, step[2] ?? step[4]);
  if (step && into >= 0) { const c = figures(old), was = c < 0 ? null : cellNumber(old.rows[into + 1][c]); if (c >= 0) { const now = (was ?? 0) + (step[1] ? 1 : -1) * Number(amount(step[1] ?? step[3])); sheet.rows[into + 1][c] = String(Number(now.toFixed(2))); return done(`${names[into]} is ${figure(now)} now.`); } }
  const said = [text, ...(/\band\b|,/.test(text) ? [null] : [])].flatMap(each => each === null ? [] : parts(each)), verb = /^(make|set|change|put) /i.exec(text)?.[0] ?? "";
  const sets = said.map((part, i) => given(part) ?? (i ? given(verb + part) : null)), bare = !sets.every(Boolean) && said.map(part => { const m = new RegExp(`^(.{2,40}?),? ${N}$`, "i").exec(part); return m && called(names, m[1]) >= 0 ? { name: m[1], value: amount(m[2]) } : null; });
  const all = sets.every(Boolean) ? sets : bare && bare.every(Boolean) ? bare : null;
  if (all?.length) {
    const spent = all[0].spent, told = [], missing = [], under = new Set();
    for (const each of all) {
      const inColumn = /^(.{2,30}?) (?:in|under|for) (?:the )?(.{2,30}?)(?: column)?$/i.exec(each.name), other = inColumn && called(head, inColumn[2]) > 0 ? called(head, inColumn[2]) : -1, r = called(names, other > 0 ? inColumn[1] : each.name), c = other > 0 ? other : figures(old, spent);
      if (r < 0 || c < 0) { missing.push(each.name.replace(/^(?:the|my|our) /i, "")); continue; } sheet.rows[r + 1][c] = each.value; told.push(`${names[r]}${all.length > 1 ? "" : " is"} ${figure(Number(each.value))}`); under.add(head[c]);
    }
    if (told.length) { const sum = totalSays(sheet); return done(`${list(told)}${head.length > 2 && under.size === 1 ? `${told.length > 1 ? "," : ""} under ${[...under][0]}` : ""}${told.length > 1 ? "" : " now"}.${missing.length ? ` There is no row for ${list(missing)}.` : ""} ${sum}`); }
    if (verb && !/\b(?:it|that|this|columns?|rows?|font|text)\b/i.test(missing[0] ?? "")) return { answer: `There is no row for ${list(missing)}. Say “add ${missing[0]} ${all[0].value}” and I put it in.` };
  }
  // ---- rows ----
  const add = /^(?:add|put in|insert|include|throw in) (.{2,120})$/i.exec(text);
  if (add && !ELSEWHERE.test(add[1]) && !/\bcolumns?\b/i.test(add[1])) {
    if (/^(?:a|another|one more|an empty|a blank|a new) (?:row|line)$/i.test(add[1])) { if (names.length >= LIMITS.rows) return { answer: "It is full." }; sheet.rows.push(head.map(() => "")); return done("There is an empty row at the end now."); }
    const rows = parts(add[1].replace(/^(?:rows|lines) for /i, "")).map(line), c = figures(old, false);
    if (rows.every(Boolean) && rows.length <= 12 && names.length + rows.length <= LIMITS.rows) {
      const have = rows.filter(row => names.some(name => fold(name) === fold(row.name)));
      if (have.length === rows.length && have.every(row => !row.value)) return { answer: `${list(have.map(row => row.name))} ${have.length > 1 ? "are" : "is"} in it already.` };
      for (const row of rows) { const at = names.findIndex(name => fold(name) === fold(row.name)); if (at >= 0) { if (row.value && c > 0) sheet.rows[at + 1][c] = row.value; } else sheet.rows.push(head.map((_, i) => i ? i === c ? row.value : "" : row.name)); }
      return done(`I added ${list(rows.map(row => row.value && c > 0 ? `${row.name} with ${figure(Number(row.value))}` : row.name))}.${rows.some(row => row.value) ? ` ${totalSays(sheet)}` : ""}`);
    }
  }
  // Anything else that is plainly about the sheet is for her model, with the sheet in front of it.
  if (text.length > 5 && new RegExp(`^(?:make|change|turn|fill|update|give|add|remove|replace|round|split|convert|translate|redo|group|use)\\b.*\\b(?:it|this|(?:spread)?sheet|table|budget|columns?|rows?|cells?|prices|amounts|figures|numbers)\\b`, "i").test(text) && !/\b(?:slides?|picture|email|song|poem|list|calendar)\b/i.test(text)) return { change: text };
  return null;
}

const WHICH = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
const TONE = "(?:(?:a (?:bit|little|lot)|much|way|even|more|less|sound|look|slightly|very|really|not so|not as) )*(?:short(?:er)?|long(?:er)?|simpl(?:e|er)|easier|easier to read|clearer|funn(?:y|ier)|fun|serious|formal|informal|casual|friendly|friendlier|professional|persuasive|personal|warmer|polite|detailed|detail|exciting|interesting|concise|brief|upbeat|stronger|better)";
/** Words that name another of her tools. "Change my alarm to 7" is never about the work on the page, however it is built. */
export const OTHER_TOOLS = /\b(?:alarms?|timers?|remind(?:ers?)?|thermostat|volume|brightness|lights|lamps?|calendar|appointments?|events?|flash ?cards?|whiteboard|family tree|briefing|subscriptions?|subscribe|playlists?|(?:shopping|grocery|to-?do|packing) list|my (?:lists?|notes?|chats?|memory|e-?mails?|bills|budget|habits|workouts?)|(?:note|memo) (?:about|that|to|for)|this chat|the chat|voice ?(?:message|over|memo)|a (?:month|week|year)|monthly|weekly|heat pumps|team)\b/i;
const KEEP_WORK = /^(?:save|download|export|keep)(?: (?:it|this|that|the (?:picture|painting|image|video|film|presentation|deck|slides|document|report|(?:spread)?sheet|file)))?(?: as (?:an? )?(?:new )?(?:picture|image|photo|png|video|word|excel|powerpoint|docx|xlsx|pptx|file)(?: (?:file|document|sheet))?)?$/i;
/** "Save it", said of the work in the Studio. */
export const keepsWork = content => KEEP_WORK.test(tidy(content));
const OFF_TOPIC = /\b(?:lists?|calendar|reminders?|notes?|timer|alarm|events?|meetings?|appointments?|tasks?|to-?dos?|dollars|email|song|music|louder|quieter|faster|slower|shorter|longer|story|poem|recipe|answer|text|words|sense|sure|coffee|dinner|lunch|breakfast|reservation)\b|\d/i;
const NEW_PICTURE = /^(?:(?:paint|draw|make|create)(?: me)? (?:an?|another|one|some|two|three|a few) (?:[\w-]+ ){0,3}(?:picture|painting|image|drawing|portrait)s?\b|paint(?: me)? (?:an?|another|some|two|three|a few|a couple of) )/i;
const IN_PICTURE = / (?:in|into|on|to|at|beside|next to|behind|under|over|near) (?:it|the (?:picture|painting|image|back|front|background|foreground|sky|water|sea|sand|grass|ground|left|right|middle|center|corner|side|top|bottom))\b/i;
/**
 * What is said of a painted picture: "make it more purple", "add a boat", "make it wide", "another one".
 * @returns {{ change: string } | { shape: string } | { again: true } | null}
 */
export function pictureNext(content) {
  const text = tidy(content).replace(/^(?:now|and|then|but|no,)[, ]+/i, ""); if (!text || text.length > 200) return null; let m; const IT = "(?:it|this|that|the (?:picture|painting|image|whole thing|whole picture))";
  if (m = new RegExp(`^(?:make|turn|paint|do) ${IT} (?:in(?:to)? |as )?(?:an? )?(wide|landscape|horizontal|square|tall|portrait|vertical|upright)(?: (?:one|picture|format|shape))?$`, "i").exec(text)) return { shape: /wide|land|horiz/i.test(m[1]) ? "wide" : /square/i.test(m[1]) ? "square" : "tall" };
  if (/^(?:(?:paint|make|draw|do|show me|give me|try)(?: me)? )?(?:another|a new|a different|one more)(?: (?:one|picture|painting|version|try))?$|^(?:try|paint it|do it|make it|once) (?:again|once more|over|new)$|^again$/i.test(text)) return { again: true };
  // "Paint a picture of a castle" and "paint a lighthouse" are new pictures, unless they say where in this one it goes.
  if (NEW_PICTURE.test(text) && !IN_PICTURE.test(text)) return null;
  if (OFF_TOPIC.test(text) || OTHER_TOOLS.test(text) || /\b(?:my|our|your|password|pdf|cards?|noise|sound|voice|video|phone|computer|internet|wifi)\b/i.test(text)) return null;
  if (new RegExp(`^(?:make|turn|paint|change|set|keep|put|give) ${IT} (?:to |into |in |at |on |a |an |more |less |much |all |look |even |brighter|darker|night|day|[a-z]+(?:er|y|ful|ish)?$)`, "i").test(text) && !/^(?:make|turn|put) (?:it|this|that) (?:up|down|off|on|back|away|work|stop|happen|big|bigger|small|smaller|larger|move)\b/i.test(text)) return { change: text };
  const PLACE = "(?:sky|sea|water|ocean|sun|moon|background|foreground|light|lights|colou?rs?|clouds?|trees?|grass|ground|sand|mountains?|house|hair|eyes|dress|animal|dog|cat|bird|boat|style|weather|season|picture|painting|image)";
  if (new RegExp(`^(?:make|turn|change|paint|give|brighten|darken|remove|take out|get rid of|leave out|replace|move) (?:the |all the )(?:\\w+ )?${PLACE}\\b`, "i").test(text)) return { change: text };
  if (/^(?:add|put(?: in)?|paint(?: in)?|include|give it) (?:an?|some|more|two|three|a few|a couple of) .{2,80}$/i.test(text) && (!isGrocery(text.replace(/^(?:add|put in|put|paint in|paint|include|give it) (?:an?|some|more|two|three|a few|a couple of) /i, "")) || / (?:in|on|to|at|beside|next to|behind|under|over|near) (?:the|it)\b/i.test(text))) return { change: text };
  if (/^(?:without|with|no) (?:the |an? |more |less |some )?[a-z ]{3,40}$/i.test(text)) return { change: text }; return /^(?:more|less) [a-z]{3,20}$/i.test(text) ? { change: `make it ${text}` } : null;
}
/**
 * The same for slides and a document.
 * @param {{ kind: "slides"|"document", title: string, pieces: { heading: string }[] }} work
 * @returns {{ answer: string, title?: string, drop?: number } | { change: string, at: number|null } | null} `at` null: every piece
 */
export function piecesNext(content, work) {
  const text = tidy(content), n = work?.pieces?.length ?? 0; if (!n || !text || text.length > 160) return null;
  const one = work.kind === "slides" ? "slide" : "section", heads = work.pieces.map(p => p.heading), ONE = "(?:slide|page|section|paragraph|part)";
  /** "slide 3", "the last slide", "the slide about lava" as its place, or -1. A deck counts its title as slide 1. */
  const which = words => { const m = new RegExp(`^(?:the )?(?:(first|second|third|fourth|fifth|sixth|seventh|eighth|last|final) ${ONE}|${ONE} (?:number )?(\\d{1,2}|one|two|three|four|five|six|seven|eight)|(?:${ONE} (?:about|on|called) )(.{2,50})|(.{2,50}?) ${ONE})$`, "i").exec(words); if (!m) return -1; if (/^(?:last|final)$/i.test(m[1] ?? "")) return n - 1; const name = m[3] ?? m[4]; if (name) { const at = called(heads, name); return at >= 0 ? at : -1; } const at = (WHICH[(m[1] ?? m[2]).toLowerCase()] ?? Number(m[2])) - (work.kind === "slides" ? 2 : 1); return at >= 0 && at < n ? at : -1; };
  if (/^how many (?:slides|sections|pages|parts)(?: (?:are there|does it have|are in it|do (?:i|we) have))?$/i.test(text)) return { answer: work.kind === "slides" ? `${n + 1} slides, with the title.` : `${n} ${one}${n === 1 ? "" : "s"}.` };
  const title = /^(?:change|set) (?:the |its )?(?:title|name) to (.{2,80})$|^(?:call|name|title|rename) (?:it|this|the (?:deck|presentation|document|report))(?: to)? (.{2,80})$/i.exec(text), name = title && capital((title[1] ?? title[2]).replace(/^["“]|["”]$/g, "")); if (name) return { answer: `It is called “${name}” now.`, title: name.slice(0, LIMITS.heading) };
  const drop = /^(?:remove|delete|take out|drop|get rid of|lose) (.{4,70})$/i.exec(text);
  if (drop) { const at = which(drop[1]); if (at >= 0) return n < 2 ? { answer: `It is the only ${one}, so I left it in.` } : { answer: `I took out the ${one}${heads[at] ? ` “${heads[at]}”` : ""}.`, drop: at }; if (new RegExp(`\\b${ONE}\\b`, "i").test(drop[1])) return { answer: work.kind === "slides" && /\b(?:first slide|slide (?:1|one))\b/i.test(drop[1]) ? "The first slide is the title, so I left it in." : `I can't find that ${one}. It has: ${list(heads.filter(Boolean))}.` }; }
  const tone = new RegExp(`^(?:make|keep) (.{2,60}?) (${TONE}(?: (?:and|but) ${TONE})*(?: (?:for|so) .{2,40})?)$`, "i").exec(text);
  const FEWER = /short|simpl|concise|brief|tighten/i.test(text) ? " Use fewer words than before, and no new facts." : "";
  if (tone) { if (new RegExp(`^${IT}$|^(?:them|everything|all of (?:it|them)|(?:all )?the slides)$`, "i").test(tone[1])) return { change: text + (FEWER && `.${FEWER}`), at: null }; const at = which(tone[1]); if (at >= 0) return { change: `Make it ${tone[2]}.${FEWER}`, at }; }
  if (new RegExp(`^(?:shorten|simplify|expand|tighten|improve|polish) (?:${IT}|it all|everything)$|^(?:translate|rewrite|redo|write) ${IT} (?:in|into|to|as|so|for|with) .{3,80}$|^(?:shorter|longer|simpler|more formal|less formal|friendlier|funnier)$`, "i").test(text)) return { change: text + (FEWER && `.${FEWER}`), at: null };
  const about = new RegExp(`^(?:change|rewrite|redo|fix|shorten|simplify|expand|improve) (.{4,60}?)(?: (?:to|so|with|and|into) (.{3,100}))?$`, "i").exec(text), at = about ? which(about[1]) : -1; if (at >= 0) return { change: text, at };
  const onto = /^(?:add|mention|say|include|put) (.{3,100}?) (?:to|on|in|into) (.{4,60})$/i.exec(text), place = onto ? which(onto[2]) : -1; if (place >= 0) return { change: `Add this: ${onto[1]}.`, at: place };
  return null;
}
