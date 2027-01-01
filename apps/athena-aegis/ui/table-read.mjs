/**
 * TABLE-ASK-1: a table as people have it, made ready to be counted.
 *
 * A bank export has lines about the account above its headings, a workbook has a
 * title, empty rows between the months and a total at its foot. Here the headings
 * are found, every column is read for what it holds (days, figures, words), and
 * rows that only repeat a sum are left out. Pure: no model, no network.
 */
const fold = text => String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’']/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export { fold };

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const at = (year, month, day) => { const full = year < 100 ? year + (year > 69 ? 1900 : 2000) : year, one = new Date(full, month - 1, day, 12); return full > 1899 && full < 2200 && one.getMonth() === month - 1 && one.getDate() === day ? one.getTime() : null; };
/** A cell as a day, at noon, or null. `dayFirst` is settled for the whole column. */
export function dayIn(cell, dayFirst = false) {
  const text = String(cell ?? "").trim(); if (!/\d/.test(text) || text.length > 40) return null; let hit;
  if (hit = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ].*)?$/.exec(text)) return at(+hit[1], +hit[2], +hit[3]);
  if (hit = /^(\d{1,2})([-/.])(\d{1,2})\2(\d{4}|\d{2})(?:,? .*)?$/.exec(text)) { const first = dayFirst || hit[2] === "."; return at(+hit[4], +(first ? hit[3] : hit[1]), +(first ? hit[1] : hit[3])); }
  if (hit = /^(?:\p{L}{3,9}\.?,? )?(\p{L}{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})(?:,? .*)?$/u.exec(text)) { const month = MONTHS.indexOf(hit[1].slice(0, 3).toLowerCase()); return month < 0 ? null : at(+hit[3], month + 1, +hit[2]); }
  if (hit = /^(\d{1,2})[- .]+(\p{L}{3,9})\.?[- .]+(\d{4}|\d{2})(?:,? .*)?$/u.exec(text)) { const month = MONTHS.indexOf(hit[2].slice(0, 3).toLowerCase()); return month < 0 ? null : at(+hit[3], month + 1, +hit[1]); }
  return null;
}
const FIGURE = /^\(?[-−+]? ?(?:[$€£¥₹]|US\$|CA\$|A\$|USD|EUR|GBP|CHF)? ?[-−+]?(?:\d{1,3}(?:[,.' \u00a0\u202f]\d{3})+|\d+)?(?:[.,]\d+)?[-−]? ?(?:[$€£¥₹%]|USD|EUR|GBP|CHF|CR|DR)?\)?$/i;
/** A cell as a figure, or null. "(45.00)" and "45.00-" are below zero, as in account statements. */
export function figureIn(cell, comma = false) {
  const text = String(cell ?? "").trim(); if (!/\d/.test(text) || !FIGURE.test(text)) return null;
  const below = /^\(.*\)$|[-−]|\bDR\b/i.test(text), bare = text.replace(/[^\d.,]/g, ""), plain = comma ? bare.replace(/\./g, "").replace(",", ".") : bare.replace(/,/g, ""), value = Number(plain);
  return !plain || Number.isNaN(value) ? null : below ? -value : value;
}

const SUMS = /^(?:(?:grand|sub|overall)[ -]?total|totals?|sum|in all|summe|gesamt(?:summe|betrag)?|zwischensumme|total general|totale|(?:opening|closing|beginning|ending|starting) balance|(?:average|avg|mean))\b/i;
const NAMES = {
  money: /\b(?:amount|total|price|cost|charge|paid|debit|credit|withdrawals?|deposits?|money (?:in|out)|paid (?:in|out)|balance|revenue|sales|income|expenses?|fee|salary|pay|wage|rate|value|spent|betrag|summe|preis|umsatz|soll|haben|saldo|kosten|montant|prix|solde|debito?|credito?|importe|importo|saldo|precio|prezzo|valor|preco)\b/,
  number: /\b(?:id|nr|no|number|nummer|numero|zip|postal|phone|tel|account|konto|iban|card|check|cheque|reference|ref|code|sku|isbn|year|order|invoice|week)\b/,
  balance: /\b(?:balance|saldo|solde|running)\b/, out: /\b(?:debits?|withdrawals?|withdrawn|money out|paid out|soll|debito?|expenses?|spent|ausgaben?|cargo)\b/, in: /\b(?:credits?|deposits?|money in|paid in|haben|credito?|income|received|einnahmen?|abono)\b/,
};
const SIGN = { $: "USD", "€": "EUR", "£": "GBP", "¥": "JPY", "₹": "INR" };

/** The row with the headings: words in most of its cells, and below it rows of the same width with a figure or a day in them. */
function headAt(rows) {
  const full = row => row.filter(cell => String(cell).trim()).length, wide = rows.slice(0, 200).map(full).sort((a, b) => a - b), usual = wide[Math.floor(wide.length * .6)] ?? 0;
  const counted = cell => dayIn(cell) !== null || figureIn(cell) !== null;
  for (let line = 0; line < Math.min(rows.length - 1, 40); line++) {
    const cells = rows[line].map(cell => String(cell).trim()), named = cells.filter(Boolean); if (named.length < 2 || named.length < usual - 2 || named.length < usual * .6) continue;
    if (named.some(cell => counted(cell) || cell.length > 60) || new Set(named.map(fold)).size < named.length * .7) continue;
    const below = rows.slice(line + 1, line + 30).filter(row => full(row) >= 2); if (below.length && below.filter(row => row.some(counted)).length >= below.length * .5) return line;
  }
  return -1;
}

/**
 * @param grid the rows of cells, as written  @param dayFirst whether "3/4" is the 3rd of April where the owner lives
 * @returns {{ columns, rows, dates, money, name }} or null when there is no table to count in
 */
export function readTable(grid, { dayFirst = false, currency = "USD" } = {}) {
  const filled = (grid ?? []).filter(row => row.some(cell => String(cell ?? "").trim())); if (filled.length < 3) return null;
  const head = headAt(filled); if (head < 0) return null;
  const names = filled[head].map(cell => String(cell ?? "").trim()), body = filled.slice(head + 1), held = names.map((name, column) => ({ name, column })).filter(({ name }) => name);
  const columns = held.map(({ name, column }) => {
    const cells = body.map(row => String(row[column] ?? "").trim()), some = cells.filter(Boolean).slice(0, 2000), known = fold(name);
    if (some.length) {
      const first = some.some(cell => +(/^(\d{1,2})[-/]/.exec(cell)?.[1] ?? 0) > 12), second = some.some(cell => +(/^\d{1,2}[-/](\d{1,2})[-/]/.exec(cell)?.[1] ?? 0) > 12), order = first || !second && dayFirst;
      if (some.filter(cell => dayIn(cell, order) !== null).length >= some.length * .8) return { name, known, column, kind: "day", value: cell => dayIn(cell, order) };
      const comma = some.filter(cell => /\d,\d{1,2}(?!\d)/.test(cell)).length > some.filter(cell => /\d\.\d{1,2}(?!\d)/.test(cell)).length, value = cell => figureIn(cell, comma);
      if (some.filter(cell => value(cell) !== null).length >= some.length * .8 && !(NAMES.number.test(known) && !NAMES.money.test(known))) { const sign = some.map(cell => /[$€£¥₹]/.exec(cell)?.[0]).find(Boolean); return { name, known, column, kind: "figure", value, percent: some.every(cell => /%$/.test(cell)), money: !!sign || NAMES.money.test(known), sign: SIGN[sign] ?? "", whole: some.every(cell => !/[.,]\d{1,2}(?!\d)/.test(cell)) }; }
    }
    // Nothing came in, and the column for it is still there.
    else if (NAMES.out.test(known) || NAMES.in.test(known)) return { name, known, column, kind: "figure", value: () => null, percent: false, money: true, sign: "", whole: false };
    return { name, known, column, kind: "words", value: cell => String(cell ?? "").trim() };
  });
  const days = columns.filter(({ kind }) => kind === "day"), figures = columns.filter(({ kind }) => kind === "figure"); if (!figures.length && !days.length) return null;
  // A row that only repeats a sum would be counted twice.
  const rows = body.filter(row => { const said = columns.filter(({ kind }) => kind !== "figure").map(({ column }) => String(row[column] ?? "").trim()).filter(Boolean); return said.length ? !(said.length <= 2 && said.some(cell => SUMS.test(cell))) : figures.length === columns.length; })
    .map(row => Object.assign(columns.map(({ column, value, kind }) => kind === "words" ? value(row[column]) : value(row[column])), { said: null }));
  if (rows.length < 2) return null;
  const own = pattern => columns.findIndex(({ kind, known }) => kind === "figure" && pattern.test(known)), out = own(NAMES.out), came = own(NAMES.in), pair = out >= 0 && came >= 0 && out !== came ? { out, in: came } : null;
  const pays = columns.map((each, nr) => ({ ...each, nr })).filter(({ kind, money, known, percent }) => kind === "figure" && money && !percent && !NAMES.balance.test(known)), first = (...forms) => { for (const form of forms) { const hit = pays.find(({ known }) => form.test(known)); if (hit) return hit.nr; } return -1; };
  const amount = pays.length ? first(/\b(?:amount|betrag|montant|importe|importo|valor)\b/, /\b(?:line )?totals?\b|\bsumme\b|\bgesamt\b/, /\b(?:paid|spent|sales|revenue|cost|charge|price|preis|umsatz)\b/, /./) : -1;
  // "Units" and "Price" with no total beside them: what a row comes to is one times the other.
  const piece = amount >= 0 && !pair && /\b(?:price|rate|cost|preis|unit price|each|precio|prezzo|prix|preco)\b/.test(columns[amount].known) && !/\btotal\b/.test(columns[amount].known) ? columns.findIndex(({ kind, known }, nr) => nr !== amount && kind === "figure" && /\b(?:units?|qty|quantity|hours?|pieces|count|menge|anzahl|stunden|cantidad|quantite|quantita|quantidade)\b/.test(known)) : -1;
  const coin = columns.findIndex(({ known, kind }) => kind === "words" && /^(?:currency|wahrung|devise|moneda|divisa|valuta|moeda)$/.test(known)), coins = coin < 0 ? [] : [...new Set(rows.map(row => row[coin].toUpperCase()).filter(text => /^[A-Z]{3}$/.test(text)))];
  const day = days.length ? columns.indexOf(days[0]) : -1, when = day < 0 ? [] : rows.map(row => row[day]).filter(Boolean);
  // Spending stands below zero in most exports, and above it in those of some cards. What came in gives it away, or else the larger part is what was spent.
  let sign = 1; if (!pair && amount >= 0) {
    const values = rows.map(row => row[amount]).filter(value => value), below = values.filter(value => value < 0).length, came = rows.filter(row => row[amount] && row.some(cell => typeof cell === "string" && /\b(?:payroll|salary|direct dep|deposit|refund|gehalt|lohn|payment(?: -)? thank you|autopay)\b/i.test(cell)));
    if (below) { const votes = came.reduce((sum, row) => sum + Math.sign(row[amount]), 0); sign = votes ? -Math.sign(votes) : below * 2 > values.length ? -1 : 1; }
  }
  return { columns, rows, head, day, amount, pair, piece, sign, mixed: !pair && amount >= 0 && rows.some(row => row[amount] < 0) && rows.some(row => row[amount] > 0), currency: coins.length === 1 ? coins[0] : columns.find(each => each.sign)?.sign || currency, coins: coins.length,
    first: when.length ? when.reduce((a, b) => Math.min(a, b)) : null, last: when.length ? when.reduce((a, b) => Math.max(a, b)) : null };
}

const NAMED = [/^(?:jan(?:uary|uar|vier)?|enero|ene|gennaio|gen|janeiro)$/, /^(?:feb(?:ruary|ruar|rero|braio)?|fevrier|fev(?:ereiro)?)$/, /^(?:mar(?:ch|s|zo|co)?|marz|mrz)$/, /^(?:apr(?:il|ile)?|avr(?:il)?|abr(?:il)?)$/, /^(?:may|mai|mayo|maggio|mag|maio)$/, /^(?:june?|juni|juin|junio|giugno|giu|junho)$/, /^(?:july?|juli|juillet|julio|luglio|lug|julho)$/, /^(?:aug(?:ust)?|aout|agosto|ago)$/, /^(?:sept?(?:ember|embre|tiembre)?|settembre|set(?:embro)?)$/, /^(?:oct(?:ober|obre|ubre)?|okt(?:ober)?|ott(?:obre)?|out(?:ubro)?)$/, /^(?:nov(?:ember|embre|iembre|embro)?)$/, /^(?:dec(?:ember|embre)?|dez(?:ember|embro)?|dic(?:iembre|embre)?)$/];
const COMES = /\b(?:income|salary|salaries|wages?|paychecks?|pay check|earnings|money in|einnahmen|einkommen|gehalt|ingresos|salario|revenus|salaire|entrate|stipendio|receitas)\b/, REST = /^(?:(?:grand |sub ?)?totals?|summe|gesamt|net|balance|remaining|difference|left ?over|what is left|surplus|sum)\b/;
/**
 * A budget as people draw it: what it is down the side, the months across the top.
 * It becomes one row for each month, so that it is asked like any other table.
 * @returns rows with the headings Item, Month and Amount, or null when it is no such sheet
 */
export function byMonths(grid, { year } = {}) {
  const month = cell => { const [, words, own] = /^(\D+?)(?: (\d{4}|\d\d))?$/.exec(fold(cell)) ?? [], nr = NAMED.findIndex(form => form.test(words ?? "")); return nr < 0 ? null : { nr, year: own ? +own < 100 ? 2000 + +own : +own : 0 }; };
  const head = grid.slice(0, 15).findIndex(row => row.filter(month).length >= 3); if (head < 0) return null;
  const columns = grid[head].map(month), first = columns.findIndex(Boolean), names = grid[head].slice(0, first).map((_, at) => at); if (!names.length) return null;
  const body = grid.slice(head + 1), written = body.flatMap(row => columns.flatMap((each, at) => each && row[at] ? [String(row[at])] : [])), comma = written.filter(cell => /\d,\d{1,2}(?!\d)/.test(cell)).length > written.filter(cell => /\d\.\d{1,2}(?!\d)/.test(cell)).length, figure = cell => figureIn(cell, comma);
  const long = []; let comes = false, mixed = false;
  for (const row of body) {
    const what = names.map(at => String(row[at] ?? "").trim()).filter(Boolean).join(", "), known = fold(what); if (!known) continue; const held = columns.map((each, at) => each && figure(row[at])); if (held.every(value => value === null)) { comes = COMES.test(known); continue; } if (REST.test(known)) continue;
    const gives = comes || COMES.test(known); mixed ||= gives; held.forEach((value, at) => { if (value !== null && columns[at]) long.push([what, columns[at], value, gives]); });
  }
  const own = Number(/\b(20\d\d)\b/.exec(grid.slice(0, head + 1).flat().join(" "))?.[1]) || year || new Date().getFullYear(); if (long.length < 3) return null;
  return Object.assign([["Item", "Month", "Amount"], ...long.map(([what, at, value, gives]) => [what, `${at.year || own}-${String(at.nr + 1).padStart(2, "0")}-01`, String(mixed && !gives ? -value : value)])], { sure: year !== undefined || /\b20\d\d\b/.test(grid.slice(0, head + 1).flat().join(" ")) });
}
