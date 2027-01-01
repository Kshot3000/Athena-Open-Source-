/**
 * ASK-PAPER-1: a bank or card statement as a PDF. Its lines ("12/03 TRADER JOE'S
 * 54.20") become the rows of a table, so that they are added up and not guessed.
 * Whether money went out or came in is read from the running balance, a sign,
 * or the heading the line stands under.
 */
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAY = String.raw`(?:\d{1,2}[/.-]\d{1,2}(?:[/.-](?:\d{4}|\d{2}))?|\d{4}-\d\d-\d\d|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{1,2}(?:,? \d{4})?|\d{1,2} (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?: \d{4})?)`;
const SUM = String.raw`[-−+]? ?[$€£]? ?[-−+]?(?:\d{1,3}(?:[,.]\d{3})+|\d+)[.,]\d\d(?: ?(?:[-+]|CR|DR))?`;
const LINE = new RegExp(String.raw`^(${DAY})\.?(?: (?:${DAY}))? (.*?[\p{L}].*?) \(?(${SUM})\)?(?: (${SUM}))?$`, "iu");
const IN = /\b(?:deposits?|credits?|additions?|money in|paid in|received|refunds?|payments? (?:and|&) (?:other )?credits?|gutschriften?|eing[aä]nge)\b/i, OUT = /\b(?:withdrawals?|debits?|subtractions?|purchases?|charges?|fees?|checks? paid|payments? (?:made|out)|money out|paid out|lastschriften?|ausg[aä]nge|transactions)\b/i;
const COMES = /\b(?:payroll|direct dep(?:osit)?|salary|deposit|refund|reversal|interest (?:paid|earned|payment)|payment[ -]*(?:received[ -]*)?thank you|autopay payment|gehalt)\b/i;
const value = text => { const bare = text.replace(/[^\d.,]/g, ""), cents = bare.slice(-2), whole = bare.slice(0, -3).replace(/\D/g, ""); return Number(`${whole || 0}.${cents}`) * (/[-−]|DR/i.test(text) ? -1 : 1); };
const near = (a, b) => Math.abs(a - b) < .006, money = number => number.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Quick enough to ask of every PDF. */
export const looksLikeStatement = doc => doc.kind === "pdf" && doc.parts.reduce((sum, { text }) => sum + (sum > 5 ? 0 : text.split("\n").filter(line => LINE.test(line.trim())).length), 0) > 5;

/**
 * @param dayFirst whether 3/4 is the 3rd of April here
 * @returns {{ rows, sure }} a grid with its headings, and whether the sums stand in the statement too; or null
 */
export function statementRows(doc, { dayFirst = false, now = new Date() } = {}) {
  const lines = doc.parts.flatMap(({ text }) => text.split("\n").map(line => line.replace(/\s+/g, " ").trim()).filter(Boolean)), found = []; let way = 0, part = 0;
  for (const line of lines) {
    const hit = LINE.exec(line);
    if (hit) { found.push({ day: hit[1], what: hit[2].trim(), sum: value(hit[3]), signed: /[-−+]|CR|DR/i.test(hit[3]), credit: /CR/i.test(hit[3]), balance: hit[4] ? value(hit[4]) : null, way, part }); continue; }
    // A heading, not a line with a sum of its own such as "Deposits and other credits $4,900.00" in the summary.
    if (line.length < 70 && !/\d[.,]\d\d\b/.test(line) && !/[.!?]$/.test(line)) { if (IN.test(line) && !/\bpurchases?|withdrawals?\b/i.test(line)) way = 1, part++; else if (OUT.test(line)) way = -1, part++; }
  }
  if (found.length < 6) return null;
  const text = lines.join("\n"), years = [...text.matchAll(/\b(20\d\d)\b/g)].map(([, year]) => +year).filter(year => year <= now.getFullYear() + 1), last = years.length ? Math.max(...years) : now.getFullYear();
  // The last month named with a year is where the statement ends; a December in a January statement is of the year before.
  const ends = [...text.matchAll(/(?:\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{1,2},? (20\d\d)|\b(\d{1,2})[/.-](\d{1,2})[/.-](20\d\d))/gi)].map(([, name, year, a, b, other]) => name ? [+year, MONTHS.indexOf(name.toLowerCase())] : [+other, (dayFirst || +a > 12 ? +b : +a) - 1]).filter(([year]) => year === last).map(([, month]) => month), end = ends.length ? Math.max(...ends) : 11, second = found.some(({ day }) => +/^\d{1,2}[/.-](\d{1,2})/.exec(day)?.[1] > 12), first = found.some(({ day }) => +/^(\d{1,2})[/.-]/.exec(day)?.[1] > 12), turned = first || !second && (dayFirst || found.some(({ day }) => /^\d{1,2}\.\d/.test(day)));
  const dated = day => { let hit, year, month, date; if (hit = /^(\d{4})-(\d\d)-(\d\d)/.exec(day)) return day; if (hit = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d+))?/.exec(day)) [month, date, year] = turned ? [+hit[2], +hit[1], hit[3]] : [+hit[1], +hit[2], hit[3]]; else { month = MONTHS.findIndex(name => day.toLowerCase().includes(name)) + 1; date = +/\b(\d{1,2})\b/.exec(day)[1]; year = /\d{4}/.exec(day)?.[0]; } if (month < 1 || month > 12) return ""; year = year ? +year < 100 ? 2000 + +year : +year : month - 1 > end ? last - 1 : last; return `${year}-${String(month).padStart(2, "0")}-${String(date).padStart(2, "0")}`; };
  const both = found.some(({ sum }) => sum < 0) && found.some(({ sum }) => sum > 0), sections = new Set(found.map(({ way }) => way)).size > 1, card = both && found.filter(({ sum }) => sum < 0).length < found.length / 2 && found.some(({ sum, what }) => sum < 0 && COMES.test(what));
  const opening = new RegExp(String.raw`\b(?:opening|beginning|starting|previous) balance\b.*?(${SUM})`, "i").exec(text); let before = opening ? value(opening[1]) : null; const sums = new Map(), rows = [["Date", "Description", "Debit", "Credit"]]; let out = 0, come = 0;
  for (const one of found) {
    const size = Math.abs(one.sum); let sign = 0; if (one.balance !== null && before !== null) sign = near(one.balance, before + size) ? 1 : near(one.balance, before - size) ? -1 : 0; before = one.balance ?? before;
    sign ||= one.credit ? 1 : both ? card ? -Math.sign(one.sum) : Math.sign(one.sum) : sections && one.way ? one.way : COMES.test(one.what) ? 1 : one.way || -1;
    if (sign > 0) come += size; else out += size; sums.set(one.part, (sums.get(one.part) ?? 0) + sign * size); rows.push([dated(one.day), one.what, sign > 0 ? "" : size.toFixed(2), sign > 0 ? size.toFixed(2) : ""]);
  }
  const printed = lines.filter(line => !LINE.test(line)).join("\n"), stands = sum => sum < .005 || new RegExp(`(?<!\\d|\\d[.,])${money(sum).replace(/[.,]/g, "[.,]?")}(?!\\d)`).test(printed); return { rows, sure: stands(out) && stands(come) || sums.size > 1 && [...sums.values()].every(sum => stands(Math.abs(sum))) };
}
