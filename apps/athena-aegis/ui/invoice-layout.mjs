/**
 * INVOICE-1: where every word of an invoice stands on the paper, for the preview
 * and the PDF. No DOM: `measure(text, font, size)` gives a width in points.
 */
import { dueDay, lineWritten } from "./invoice-store.mjs";
import { isNumber, moneyText, numberText, priceText, sumsOf } from "./invoice-sums.mjs";
import { settled } from "./paper-draw.mjs";
import { PAPERS, wrap } from "./resume-layout.mjs";

const INK = "#1d2733", SOFT = "#55626f", ACCENT = "#1f5fa8", LINE = "#c9d5e1", BAND = "#eef4fa", GREEN = "#1d6b3f";
const flat = text => settled(text).replace(/\s+/g, " ").trim(), rows = text => settled(text).split("\n").map(flat).filter(Boolean);
export const dayText = (day, locale = "en-US") => settled(new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`)));

/** The pages, each a list of { t: "text" | "rect", ... } in points from the top left. */
export function layoutInvoice(invoice, { paper = "letter", measure, words = text => text, locale = "en-US" } = {}) {
  const [W, H] = PAPERS[paper], margin = 54, right = W - margin, wide = W - 2 * margin, lead = 1.36, estimate = invoice.kind === "estimate", sums = sumsOf(invoice), cash = sum => moneyText(sum, invoice.money, locale);
  const pages = [[]]; let y = margin;
  const put = op => pages.at(-1).push(op), high = size => size * lead;
  const write = (text, { font = "regular", size = 10.5, color = INK, x = margin, end = false } = {}) => { const w = measure(text, font, size); put({ t: "text", text, font, size, color, w, x: end ? x - w : x, y: y + size * .98 }); };
  /** The largest size at which one line still fits. */
  const fitted = (text, font, size, width) => { while (size > 6 && measure(text, font, size) > width) size -= .5; return size; };
  const block = (text, { size = 10.5, width = wide, x = margin, ...how } = {}) => { for (const line of wrap(text, width, part => measure(part, how.font ?? "regular", size))) { room(high(size)); write(line, { size, x, ...how }); y += high(size); } };
  const rule = (color = LINE, height = .7) => { put({ t: "rect", x: margin, y, w: wide, h: height, color }); y += height; };
  function room(height) { if (y + height <= H - margin - 14 || y <= margin) return false; pages.push([]); y = margin; return true; }

  // Who it is from, and beside it what it is.
  const half = wide * .54, side = wide - half - 16;
  if (flat(invoice.from)) block(invoice.from, { font: "bold", size: 15, width: half });
  for (const line of rows(invoice.reach)) block(line, { size: 10, width: half, color: SOFT });
  const leftEnd = y; y = margin;
  const title = words(estimate ? "Estimate" : "Invoice").toLocaleUpperCase(locale); write(title, { font: "bold", size: fitted(title, "bold", 25, side), color: ACCENT, x: right, end: true }); y += 36;
  const facts = [[words("Number"), flat(invoice.number)], [words("Date"), dayText(invoice.date, locale)], estimate ? [words("Good until"), invoice.days ? dayText(dueDay(invoice), locale) : ""] : [words("Due"), invoice.days ? dayText(dueDay(invoice), locale) : words("On receipt")]];
  for (const [name, value] of facts) if (value) { const size = fitted(`${name}   ${value}`, "bold", 10.5, side); write(value, { font: "bold", size, x: right, end: true }); write(name, { size, color: SOFT, x: right - measure(value, "bold", size) - measure("   ", "bold", size), end: true }); y += high(10.5) + 1; }
  y = Math.max(leftEnd, y) + 20;
  if (flat(invoice.to) || rows(invoice.toReach).length) {
    write(words(estimate ? "Prepared for" : "Bill to"), { size: 9.5, color: ACCENT, font: "bold" }); y += 15;
    if (flat(invoice.to)) block(invoice.to, { font: "bold", size: 12, width: half }); for (const line of rows(invoice.toReach)) block(line, { size: 10, width: half, color: SOFT }); y += 18;
  }

  // The lines. Without a quantity anywhere there is nothing to multiply, so only the sums stand there.
  const lines = invoice.lines.map((line, at) => ({ ...line, total: sums.lines[at] })).filter(lineWritten), counted = lines.some(line => isNumber(line.many) && line.many !== "1");
  const cells = lines.map(line => [line.total === null ? "" : cash(line.total), ...(counted ? [line.total === null ? "" : priceText(line.each, invoice.money, locale), isNumber(line.many) ? numberText(line.many, locale) : line.total === null ? "" : "1"] : [])]);
  const heads = [words("Amount"), ...(counted ? [words("Price each"), words("Quantity")] : [])];
  let body = 10.5, columns; do { columns = heads.map((head, at) => Math.max(measure(head, "bold", Math.min(9.5, body)), ...cells.map(row => measure(row[at], "regular", body))) + 18); body -= .5; } while (columns.reduce((a, b) => a + b, 0) > wide * .66 && body > 6); body += .5;
  const edges = columns.map((_, at) => right - 8 - columns.slice(0, at).reduce((a, b) => a + b, 0)), first = wide - 16 - columns.reduce((a, b) => a + b, 0) + 18;
  const head = () => { put({ t: "rect", x: margin, y, w: wide, h: 22, color: BAND }); y += 5; const size = Math.min(9.5, body); write(words("Description"), { font: "bold", size, color: SOFT, x: margin + 8 }); heads.forEach((text, at) => write(text, { font: "bold", size, color: SOFT, x: edges[at], end: true })); y += 17; };
  if (lines.length) {
    room(60); head();
    lines.forEach((line, n) => {
      const said = wrap(line.what, first - 18, part => measure(part, "regular", 10.5)); if (!said.length) said.push("");
      if (room(said.length * high(10.5) + 15)) head();
      y += 7; cells[n].forEach((text, at) => text && write(text, { size: body, x: edges[at], end: true }));
      for (const part of said) { if (part) write(part, { x: margin + 8 }); y += high(10.5); } y += 6; rule();
    });
    // The sum is never torn from its parts.
    const taxed = sums.tax !== 0n, taxLine = `${flat(invoice.taxName) || words("Tax")} (${numberText(invoice.tax || "0", locale)}%)`; room((taxed ? 40 : 0) + 34 + (invoice.paid ? 22 : 0)); y += 10;
    const row = (name, value, how) => { const { size } = how, most = wide * .62, fits = fitted(value, how.font, size, wide * .5); write(value, { ...how, size: fits, x: right - 8, end: true }); const beside = Math.max(columns[0] + 12, measure(value, how.font, fits) + 24); write(name, { ...how, size: fitted(name, how.font, size, most - 60), x: right - 8 - beside, end: true }); y += high(size) + 3; };
    if (taxed) { row(words("Subtotal"), cash(sums.subtotal), { size: 10.5, color: SOFT, font: "regular" }); row(taxLine, cash(sums.tax), { size: 10.5, color: SOFT, font: "regular" }); }
    row(words("Total"), cash(sums.total), { size: 15, font: "bold", color: ACCENT });
    if (invoice.paid && !estimate) { const paid = words(`Paid on ${dayText(invoice.paid, locale)}`); write(paid, { font: "bold", size: 11, color: GREEN, x: right - 8, end: true }); y += 20; }
  }
  if (rows(invoice.pay).length && !estimate && !invoice.paid) { y += 14; room(34); write(words("How to pay"), { size: 9.5, font: "bold", color: ACCENT }); y += 15; for (const line of rows(invoice.pay)) block(line, { size: 10.5 }); }
  if (rows(invoice.note).length) { y += 14; for (const line of rows(invoice.note)) block(line, { size: 10.5, color: SOFT }); }
  if (pages.length > 1) pages.forEach((ops, at) => { const text = [flat(invoice.number), words(`Page ${at + 1} of ${pages.length}`)].filter(Boolean).join("  ·  "), w = measure(text, "regular", 9); ops.push({ t: "text", text, font: "regular", size: 9, color: SOFT, w, x: right - w, y: H - margin + 10 }); });
  return pages;
}
/** Every text on the paper that a person wrote, to see whether a PDF can hold it. */
export const writtenTexts = invoice => [invoice.number, invoice.from, invoice.reach, invoice.to, invoice.toReach, ...invoice.lines.map(line => line.what), invoice.taxName, invoice.pay, invoice.note];
