// MONEY-CHAT-1: her answers about money look like a bill and not like a
// sentence: what it is for, when, and the amount at the right. Where amounts
// can be compared each has a bar, and a budget shows how much of it is gone.
// What she said stays word for word in the page, signs and all: copying,
// reading aloud and printing find the same text as before. So the parts are
// read from her own line, and an answer with one line that does not fit stays
// as it was. Read behind the start, through planned-things.mjs.
const SIGN = "(?:[A-Z]{0,3}\\p{Sc}|[A-Z]{3}|kr|zł|Kč)", NUMBER = "\\d(?:[\\d.,'’\\u00a0\\u202f]*\\d)?", GAP = "[ \\u00a0\\u202f]?";
export const PRICE = `[-−]?(?:${SIGN}${GAP}${NUMBER}|${NUMBER}${GAP}${SIGN})`, PLAIN = `${NUMBER}%?(?: \\p{L}+)?`;
const form = source => new RegExp(`^${source}$`, "u"), part = (kind, text) => ({ kind, text }), sign = text => part("mark", text);

// "Rent, $1,200.00, January 1", also "late" or "every month" behind the price. An invoice may say no more than the price.
const OWED = form(`(.+), (${PRICE})(?:, (.+))?`);
// "Food: $50 left this week, $30 of $80 spent"
const BUDGET = form(`(.+): (${PRICE} (?:left|over)|nothing left) (.+, (${PRICE}) of (${PRICE}) spent)`);
// "Yesterday: $45 for gas"
const SPENT = form(`(.+?): (${PRICE}) for (.+)`);
// "Home and bills: $900", and from a file of the owner's "Food: $300.00 (30%)", "Mileage: 120 miles"
const SUM = form(`(.+): (${PRICE})(?: \\((\\d+%)\\))?`), COUNT = form(`(.+): (${PLAIN})(?: \\((\\d+%)\\))?`);
// "January 5: Shell, $45.00"
const ENTRY = form(`(.+?): (.+), (${PRICE})`);
const NAMED = new RegExp(`([^()]+?) \\((${PRICE})\\)(,? (?:(?:and|und|et|y|e|ed) )?|\\.$)`, "gu");

/** What an amount is worth, to compare it with the others of its list: "$1,200.00", "1.200,00 €", "¥1,200". */
export function worth(text) {
  const found = new RegExp(NUMBER, "u").exec(text); if (!found) return NaN;
  const cents = /[.,](\d{1,2})$/.exec(found[0]), whole = (cents ? found[0].slice(0, cents.index) : found[0]).replace(/\D/g, "");
  return Number(`${whole || 0}.${cents?.[1] ?? 0}`) * (/^[-−]/.test(text) ? -1 : 1);
}
/** One line as { kind, parts, name, amount, of }, its parts in the order she says them, or null. Joined they are the line again. */
export function readMoney(line, source) {
  let found;
  if (source === "bills" || source === "invoice") {
    if (!(found = OWED.exec(line))) return null; const [, name, price, when] = found;
    return { kind: "owed", name, parts: [part("name", name), sign(", "), part("price", price), ...(when ? [sign(", "), part("when", when)] : [])] };
  }
  if (source === "track" && (found = BUDGET.exec(line))) { const [, name, left, when, gone, whole] = found; return { kind: "budget", name, amount: worth(gone), of: worth(whole), over: / over$/.test(left), parts: [part("name", name), sign(": "), part("price", left), sign(" "), part("when", when)] }; }
  if (source === "track" && (found = SPENT.exec(line))) { const [, when, price, name] = found; return { kind: "entry", name, parts: [part("when", when), sign(": "), part("price", price), sign(" for "), part("name", name)] }; }
  if (found = SUM.exec(line) ?? (source === "table" ? COUNT.exec(line) : null)) { const [, name, price, share] = found; return { kind: "sum", name, amount: worth(price), ...(share && { share: parseInt(share, 10) / 100 }), parts: [part("name", name), sign(": "), part("price", price), ...(share ? [sign(" ("), part("when", share), sign(")")] : [])] }; }
  if (source === "table" && (found = ENTRY.exec(line))) { const [, when, name, price] = found; return { kind: "entry", name, parts: [part("when", when), sign(": "), part("name", name), sign(", "), part("price", price)] }; }
  return null;
}
/** What costs so much a month can be compared; what is due on different days, or paid every month and every year, cannot.
 *  "Due today, $139.50: Electricity, $84.50, late; Phone, $55.00, January 1." as { head, rows }, or null. One bill alone stays a sentence. */
export function readSentence(text, source) {
  if (source !== "bills" && source !== "invoice" || !text.endsWith(".")) return null;
  // "2 invoices are unpaid: €20.00 + $120.00. They are: ...": the bills may stand behind a later colon.
  for (let at = text.indexOf(": "); at > 0; at = text.indexOf(": ", at + 1)) {
    const head = text.slice(0, at + 1), said = text.slice(at + 2), even = / by the month:$/.test(head), known = [...said.matchAll(NAMED)];
    // "Rent ($1,200.00), Internet ($70.00), and Phone ($55.00)."
    if (known.length > 1 && known.map(([all]) => all).join("") === said) return { head, rows: known.map(([, name, price, end]) => ({ kind: even ? "sum" : "owed", name, amount: worth(price), parts: [part("name", name), sign(" ("), part("price", price)], end: `)${end}` })) };
    if (/^[^;]*\. \p{Lu}[^.;]*: /u.test(said)) continue; const all = said.slice(0, -1).split("; "), rows = all.map(row => readMoney(row, source));
    if (rows.length > 1 && !rows.includes(null)) return { head, rows: rows.map((row, at) => ({ ...row, ...(even && { kind: "sum", amount: worth(row.parts[2].text) }), end: at < rows.length - 1 ? "; " : "." })) };
  }
  return null;
}

const OF = new Set(["bills", "invoice", "track", "table"]);
/**
 * @param {Element} node her answer as it was drawn
 * @param {string} source which tool it is from
 * @param {{ thing: (row: object, source: string) => string, show: Function, say?: (text: string) => string }} by the picture of a line, how one is laid on it, and the owner's language
 * @returns {boolean} whether it is a card now
 */
export function dressMoney(node, source, { thing, show, say = text => text }) {
  if (!OF.has(source)) return false; const document = node.ownerDocument;
  const only = part => part.childNodes?.length === 1 && part.firstChild.nodeType === 3 ? part.textContent : null;
  const write = (list, items, rows) => {
    const most = Math.max(...rows.map(({ amount }) => amount ?? 0)), bars = rows.length > 1 && rows.every(({ amount }) => amount >= 0) && most > 0 && rows.every(({ kind }) => kind === "sum" || kind === "budget"), shares = Math.max(...rows.map(({ share }) => share ?? 0));
    // Where few lines have a picture, as in a file with names of people, none is better than a gap in every row.
    const things = rows.map(row => thing(row, source)), pictures = things.filter(Boolean).length * 2 >= rows.length; list.classList.add("money-list");
    rows.forEach((row, at) => {
      const item = items[at]; item.classList.add("money-row"); item.dataset.kind = row.kind;
      item.replaceChildren(...row.parts.map(({ kind, text }) => { const made = document.createElement("span"); made.className = `money-${kind}`; made.textContent = text; if (kind === "price" || kind === "name" && (source !== "track" || row.kind === "entry")) made.translate = false; return made; }));
      if (pictures) show(item, "", things[at] || "none");
      if (row.over || row.kind === "owed" && ["late", say("late")].includes(row.parts.at(-1).text)) item.dataset.late = "true";
      if (bars) { item.dataset.bar = "true"; item.style.setProperty("--part", String(Math.min(1, row.kind === "budget" ? row.amount / (row.of || 1) : row.share ?? row.amount / most * (shares || 1)))); }
    });
  };
  const sentence = node.children?.length === 1 && node.firstElementChild.tagName === "P" ? only(node.firstElementChild) : null, told = sentence && readSentence(sentence, source);
  if (told) {
    const head = node.firstElementChild, list = document.createElement("ul"), items = told.rows.map(() => document.createElement("li"));
    // The packs know her sentence as one piece: what stands before the bills is taken out of it.
    const asked = `${told.head} ⁂.`, said = say(asked); head.textContent = `${said !== asked && said.endsWith("⁂.") ? (head.translate = false, said.slice(0, -2).trim()) : told.head} `;
    write(list, items, told.rows); items.forEach((item, at) => { const end = document.createElement("span"); end.className = "money-mark"; end.textContent = told.rows[at].end; item.append(end); }); list.append(...items); head.after(list); return true;
  }
  let dressed = false;
  for (const list of node.querySelectorAll(":scope>ul:not(.md-tasks)")) { const items = [...list.children], rows = items.map(item => { const line = only(item); return line && readMoney(line, source); }); if (items.length && !rows.some(row => !row)) { write(list, items, rows); dressed = true; } }
  return dressed;
}
