/**
 * GRAPH-2: the owner's own numbers. Reads what was typed or pasted from a table
 * and says what is true of it. No drawing, no model, nothing leaves the device.
 */
import { LOCALE } from "./language.mjs";

export const MOST = 60;
const NUMBER = String.raw`(?:[-−+]\s?)?(?:(?:[$€£¥]|USD|EUR|R\$)\s?)?[-−]?\d+(?:[ '’]\d{3}(?!\d))*(?:[.,]\d+)*\s?(?:[$€£¥%]|k\b)?`;
/** "$1,200.50", "1.200,50 €", "45 %" or "−3" as a number, else NaN. */
export function readNumber(text) {
  const raw = String(text).replace(/[−–]/g, "-").replace(/(?:USD|EUR|R\$|[$€£¥%\s  '])/g, ""), thousand = /k$/i.test(raw) ? 1000 : 1, bare = raw.replace(/k$/i, ""); if (!/^[-+]?(?:\d[\d.,]*|[.,]\d+)$/.test(bare)) return NaN;
  const dot = bare.lastIndexOf("."), comma = bare.lastIndexOf(","); let plain = bare;
  if (dot >= 0 && comma >= 0) plain = dot > comma ? bare.replace(/,/g, "") : bare.replace(/\./g, "").replace(",", "."); else if (comma >= 0) plain = /^[-+]?\d{1,3}(?:,\d{3})+$/.test(bare) ? bare.replace(/,/g, "") : bare.replace(",", "."); else if (/^[-+]?\d{1,3}(?:\.\d{3}){2,}$/.test(bare)) plain = bare.replace(/\./g, "");
  return /^[-+]?\d*\.?\d*$/.test(plain) ? Number(plain) * thousand : NaN;
}
const signOf = text => /[$€£¥%]/.exec(text)?.[0] ?? "";
/** { names, values, sign } for a list, { xs, ys } for pairs of numbers, or null. */
const PAIR = /\p{L}[\p{L}'’\- ]*? ?[$€£]?\d+(?:,\d{3})*(?:\.\d+)?k?%?(?=\s|$)/gu, SPOKEN = /^(?:\p{L}[\p{L}'’\- ]*? ?[$€£]?\d+(?:,\d{3})*(?:\.\d+)?k?%?(?:\s+|$)){2,}$/u;
export function readNumbers(source) {
  const text = String(source ?? "").replace(/\r/g, "").replace(/ /g, " ").trim(); if (!text || text.length > 6000) return null; const sign = signOf(text);
  let rows = text.split(/\n|;/).map(r => r.trim()).filter(Boolean), cells;
  if (rows.length === 1) {
    // One line: "Jan 120, Feb 140 and Mar 90", "12, 15, 18" or "12 15 18".
    const line = rows[0].replace(/\s+(?:and|und|y|et|e)\s+/gi, ", "); let parts = line.split(/,\s+|\t|\s\|\s/).map(p => p.trim()).filter(Boolean);
    if (parts.length === 1 && /^[-\d.\s]+$/.test(line)) parts = line.split(/\s+/); if (parts.length === 1 && /^[-\d.,]+$/.test(line) && !/^\d{1,3}(?:,\d{3})+$/.test(line)) parts = line.split(","); 
    // Spoken, nobody says a comma: "rent 1200 food 500 gas 150".
    if (parts.length < 3) parts = parts.flatMap(part => SPOKEN.test(part) ? part.match(PAIR).map(p => p.trim()) : part);
    cells = parts.map(p => halves(p));
  } else cells = rows.map(row => /\t|\|/.test(row) ? row.split(/\t|\|/).map(c => c.trim()).filter(Boolean) : /,\s/.test(row) && row.split(/,\s+/).slice(-1).every(c => Number.isFinite(readNumber(c))) ? row.split(/,\s+/) : halves(row));
  if (cells.length && cells[0].length > 1 && !cells[0].some(c => Number.isFinite(readNumber(c)))) cells = cells.slice(1);
  const good = cells.map(c => ({ name: c.length > 1 ? c[0] : "", all: c.map(readNumber), last: readNumber(c.at(-1)) })).filter(c => Number.isFinite(c.last)); if (good.length < 2) return null; const kept = good.slice(0, MOST), short = good.length - kept.length;
  // Two columns of numbers are points. Years in front are names.
  const year = kept.every(c => c.all.length > 1 && c.all[0] >= 1500 && c.all[0] <= 2200 && Number.isInteger(c.all[0]));
  if (kept.length > 2 && kept.every(c => c.all.length === 2 && c.all.every(Number.isFinite)) && !year) return { kind: "pairs", xs: kept.map(c => c.all[0]), ys: kept.map(c => c.all[1]), sign, short };
  return { kind: "list", names: kept.map((c, i) => c.name || String(i + 1)), named: kept.some(c => c.name), values: kept.map(c => c.last), sign, short };
}
/** "Rent: $900" as its name and its number. */
function halves(text) { const hit = new RegExp(`^(.*?)[\\s:=]*(${NUMBER})$`, "i").exec(text.trim()); if (!hit) return [text]; const name = hit[1].replace(/[\s:=–-]+$/, "").trim(); return name ? [name, hit[2]] : [hit[2]]; }

/** The straight line that fits best, and how much of the ups and downs it explains. */
export function lineThrough(xs, ys) { const n = xs.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n; let sxx = 0, sxy = 0, syy = 0; xs.forEach((x, i) => { sxx += (x - mx) ** 2; sxy += (x - mx) * (ys[i] - my); syy += (ys[i] - my) ** 2; }); const slope = sxx ? sxy / sxx : 0; return { slope, at0: my - slope * mx, share: sxx && syy ? sxy * sxy / (sxx * syy) : 0 }; }
const format = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 });
const coins = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const written = (value, sign = "") => { const size = Math.abs(value), text = sign && sign !== "%" && size < 10000 && Math.abs(value - Math.round(value)) > 0.004 ? coins.format(value).replace("-", "−") : format.format(size >= 1000 ? Math.round(value) : Number(value.toPrecision(size >= 100 ? 4 : 3))).replace("-", "−"); return sign === "%" ? `${text} %` : sign ? LOCALE === "en-US" ? `${value < 0 ? "−" : ""}${sign}${text.replace("−", "")}` : `${text} ${sign}` : text; };
const IN_TIME = /^(?:jan|feb|m[aäe]r|apr|abr|avr|ma[iyg]|jun|jul|jui|giu|lug|ag|aug|ao[uû]|sep|set|o[ckt]t|out|nov|de[czs]|dic|d[ée]c|gen|ene|f[eé][bv]|mon|tue|wed|thu|fri|sat|sun|(?:q|week|day|year|month|woche|tag|jahr|monat|semaine|jour|mois|semana|d[ií]a|mes|settimana|giorno|mese|dia|m[eê]s)\s?\d)/i;
/** Months, days, years or plain counting: things that come one after another. */
const inOrder = names => names.every(n => IN_TIME.test(n)) || names.every(n => Number.isFinite(Number(n))) && names.every((n, i) => !i || Number(n) > Number(names[i - 1]));
/** What is true of the numbers, as sentences with the place they speak of. */
export function numberFacts(data) {
  if (data.kind === "pairs") { const { slope, share } = lineThrough(data.xs, data.ys), out = []; if (share < 0.15) out.push({ text: "The points do not follow a straight line." }); else out.push({ mark: "line", text: `When one goes up by 1, the other goes ${slope >= 0 ? "up" : "down"} by about ${written(Math.abs(slope), data.sign)}.` }, { mark: "line", text: `The line explains ${Math.round(share * 100)} % of the ups and downs.` }); return out; }
  const { names, values, sign, named } = data, n = values.length, sum = values.reduce((a, b) => a + b, 0), top = values.indexOf(Math.max(...values)), low = values.indexOf(Math.min(...values)), most = (word, i) => named ? `The ${word} is ${names[i]} with ${written(values[i], sign)}.` : `The ${word} is ${written(values[i], sign)}, at place ${i + 1}.`, out = [];
  if (top === low) return [{ text: `They are all ${written(values[0], sign)}.` }]; out.push({ mark: "top", at: top, text: most("highest", top) }, { mark: "low", at: low, text: most("lowest", low) });
  if (sign !== "%") out.push({ text: `Together they make ${written(sum, sign)}.` }); out.push({ mark: "mean", text: `The average is ${written(sum / n, sign)}.` });
  if (n > 3 && inOrder(names)) { const { slope, at0, share } = lineThrough(values.map((_, i) => i), values); if (share >= 0.5) out.push({ mark: "line", text: `It goes ${slope >= 0 ? "up" : "down"} by about ${written(Math.abs(slope), sign)} each time.` }, { mark: "line", text: `If that went on, the next one would be about ${written(at0 + slope * n, sign)}.` }); }
  return out;
}
/** "chart rent 900, food 450" and "make a bar chart of 12, 15 and 18". */
export function parseNumbersRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 6000 || !/\d/.test(raw)) return null;
  const hit = /^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would) you )?(?:please )?(?:(?:make|draw|show|give|create)(?: me)?(?: a| an| the)? |put (?:these|this|them) in(?:to)? a |turn (?:these|this) into a )?(?:nice )?(bar |line |column )?(chart|graph|plot|diagram)(?: me)?(?: (?:of|for|from|with))?(?: (?:these|this|the following|my)(?: (?:numbers|values|figures|data))?)?\s*[:,-]?\s*([\s\S]+)$/i.exec(raw); if (!hit) return null;
  const body = hit[3].trim(), asked = hit[1]?.trim().toLowerCase(), look = asked ? { look: asked === "line" ? "line" : "bars" } : {}; if (/[=^*/()]|\b[xyz]\b|\b(?:sin|cos|tan|log|ln|sqrt|exp)\b/i.test(body)) return null; const data = readNumbers(body); if (!data) return null;
  // Plain words with a number in them are not a table.
  if (data.kind === "list" && (data.values.length < 3 && !data.named || data.names.some(name => name.split(/\s+/).length > 4))) return null; return { numbers: body, ...look };
}
export const NUMBERS_EXAMPLE = "Jan 1200\nFeb 1350\nMar 1280\nApr 1500\nMay 1620\nJun 1580";
