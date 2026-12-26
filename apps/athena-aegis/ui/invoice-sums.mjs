/**
 * INVOICE-1: the sums of an invoice, worked out in whole numbers so that no cent
 * is lost, and numbers read the way they are typed in the app's language. No DOM.
 */
import { settled, strangeLetters } from "./paper-draw.mjs";

/** How a number is kept, whatever the language it was typed in: "1250.5". */
const KEPT = /^-?\d{1,9}(?:\.\d{1,4})?$/, SCALE = 10_000n;
export const isNumber = text => KEPT.test(text);

const marks = new Map();
function marksOf(locale) {
  if (!marks.has(locale)) { const parts = new Intl.NumberFormat(locale, { useGrouping: "always" }).formatToParts(12345.5), one = type => parts.find(part => part.type === type)?.value; marks.set(locale, { point: one("decimal") ?? ".", group: one("group") ?? "," }); }
  return marks.get(locale);
}
/** "$1,250.50" or "1.250,50 €" as it is kept, "" for nothing and null for what is no number. */
export function readAmount(typed, locale = "en-US") {
  const text = settled(typed).replace(/\p{Sc}|^\s*[A-Z]{3}(?=[\s\d-])|(?<=[\s\d])[A-Z]{3}\s*$|[\s'’]/gu, "").replace(/^[–−]/, "-").replace(/^\+/, ""); if (!text) return settled(typed).trim() ? null : "";
  if (!/^-?[\d.,]*\d[\d.,]*$/.test(text)) return null;
  const dots = text.split(".").length - 1, commas = text.split(",").length - 1, { point, group } = marksOf(locale); let decimal = "";
  // With both signs the last one stands before the cents. One sign alone goes by the language when three digits follow.
  if (dots && commas) decimal = text.lastIndexOf(".") > text.lastIndexOf(",") ? "." : ",";
  else if (dots + commas === 1) { const sign = dots ? "." : ","; decimal = sign !== point && sign === group && /^-?[1-9]\d{0,2}[.,]\d{3}$/.test(text) ? "" : sign; }
  if (decimal && text.split(decimal).length > 2) return null;
  const [whole, part = ""] = decimal ? text.split(decimal) : [text], bare = whole.replace(/[.,]/g, "");
  if (whole !== bare && !/^-?\d{1,3}(?:[.,]\d{2,3})*[.,]\d{3}$/.test(whole)) return null;
  const minus = bare.startsWith("-"), digits = bare.replace("-", "").replace(/^0+(?=\d)/, "") || "0", rest = part.replace(/0+$/, ""), kept = `${minus ? "-" : ""}${digits}${rest ? `.${rest}` : ""}`;
  return KEPT.test(kept) ? kept : null;
}
/** A kept number as it is typed in this language. */
export const typedAmount = (kept, locale = "en-US") => isNumber(kept) ? kept.replace(".", marksOf(locale).point) : "";

const scaled = kept => { const [, minus, whole, part = ""] = /^(-?)(\d+)(?:\.(\d+))?$/.exec(kept), size = BigInt(whole) * SCALE + BigInt(part.padEnd(4, "0")); return minus ? -size : size; };
/** Half a cent goes away from zero, as on a bill. */
const divided = (top, under) => { const size = top < 0n ? -top : top, got = (2n * size + under) / (2n * under); return top < 0n ? -got : got; };

const digits = new Map();
/** How many digits a money has after the point: 2 for dollars, 0 for yen. */
export function centsOf(money) { if (!digits.has(money)) digits.set(money, new Intl.NumberFormat("en-US", { style: "currency", currency: money }).resolvedOptions().maximumFractionDigits); return digits.get(money); }

const priced = line => isNumber(line.each);
/** What a line comes to, in the smallest coin, or null when it has no price. No quantity means one. */
export function lineTotal(line, money) {
  if (!priced(line)) return null;
  return divided(scaled(isNumber(line.many) ? line.many : "1") * scaled(line.each) * 10n ** BigInt(centsOf(money)), SCALE * SCALE);
}
/** { lines, subtotal, tax, total } in the smallest coin. Tax is taken of the sum, not line by line. */
export function sumsOf(invoice) {
  const lines = invoice.lines.map(line => lineTotal(line, invoice.money)), subtotal = lines.reduce((sum, one) => sum + (one ?? 0n), 0n);
  const tax = isNumber(invoice.tax) ? divided(subtotal * scaled(invoice.tax), 100n * SCALE) : 0n;
  return { lines, subtotal, tax, total: subtotal + tax };
}
export const hasPrice = invoice => invoice.lines.some(priced);

const styles = new Map();
function styleFor(locale, money, most) {
  const key = `${locale} ${money} ${most}`; if (styles.has(key)) return styles.get(key);
  const least = centsOf(money), how = { style: "currency", currency: money, minimumFractionDigits: least, maximumFractionDigits: Math.max(least, most) }; let made = new Intl.NumberFormat(locale, how);
  // A sign that a PDF cannot hold, such as ₹, is written as its three letters.
  if (strangeLetters([made.format(1)]).length) made = new Intl.NumberFormat(locale, { ...how, currencyDisplay: "code" });
  styles.set(key, made); return made;
}
/** A sum in the smallest coin, written out: "$1,250.50". */
export function moneyText(sum, money, locale = "en-US") {
  const cents = centsOf(money), size = sum < 0n ? -sum : sum, text = size.toString().padStart(cents + 1, "0"), plain = cents ? `${text.slice(0, -cents)}.${text.slice(-cents)}` : text;
  return settled(styleFor(locale, money, cents).format(`${sum < 0n ? "-" : ""}${plain}`));
}
/** A kept price, with all the digits it was given: "$0.125". */
export const priceText = (kept, money, locale = "en-US") => settled(styleFor(locale, money, 4).format(kept));
export const numberText = (kept, locale = "en-US") => settled(new Intl.NumberFormat(locale, { maximumFractionDigits: 4 }).format(kept));
