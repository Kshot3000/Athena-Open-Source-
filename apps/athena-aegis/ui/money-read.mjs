/** MONEY-1, MONEY-2: how the money sums read figures. Every figure in a message must find its place. */
import { home, withSign } from "./money-abroad.mjs";
export const N = "(?:about |around |roughly )?[$€£]? ?(\\d+(?:,\\d{3})*(?:\\.\\d+)?)( ?k\\b)?(?: ?(?:dollars?|bucks|euros?|pounds?|quid))?";
export const RATE = "(\\d{1,2}(?:\\.\\d+)?) ?(?:%|percent)(?: (?:interest|apr|apy))?(?: rate)?";
export const value = (digits, k) => Number(digits.replaceAll(",", "")) * (k ? 1000 : 1);
export const cents = amount => Math.round(Number((amount * 100).toFixed(4))) / 100;
export const plural = (many, word) => `${many} ${word}${many === 1 ? "" : "s"}`;
export const span = months => { const years = Math.floor(months / 12), left = months % 12; return [years && plural(years, "year"), left && plural(left, "month")].filter(Boolean).join(" and "); };

/** Finds each figure once; what is left over must hold no other. */
export function reader(text) {
  let rest = text;
  return { take: (...patterns) => { for (const pattern of patterns) { const m = pattern.exec(rest); if (m) { rest = `${rest.slice(0, m.index)} ~ ${rest.slice(m.index + m[0].length)}`; return m; } } return null; }, clean: () => !/\d/.test(rest), rest: () => rest };
}

const BIG = { hundred: 100, thousand: 1e3, grand: 1e3, million: 1e6, mil: 1e6 };
/** Small letters and one spelling: "300 grand" is 300000, "6 and a half percent" and "6 1/2%" are 6.5%. */
export const plainMoney = text => String(text ?? "").toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, " ").trim()
  .replace(/(?<![\d.,])(\d{1,2})(?: and a half| 1\/2|½) ?(?=%|percent)/g, "$1.5")
  .replace(/(?<![\d.,])(\d{1,3}(?:\.\d{1,3})?) (hundred|thousand|grand|million|mil)\b/g, (all, digits, word) => String(Math.round(Number(digits) * BIG[word])));

/** The sign the owner used, or the one of the word, else that of the money at home. */
export const signOf = said => /[$€£]/.exec(said)?.[0] ?? (/\beuros?\b/.test(said) ? "€" : /\bquid\b/.test(said) ? "£" : /\b(?:dollars?|bucks?|cents?)\b/.test(said) ? "$" : home.sign);
export const cashIn = sign => (amount, whole = false) => withSign(sign, amount.toLocaleString("en-US", whole ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
/** What one egg costs: "26.7 cents", "26.7p", "₹0.267". */
export const smallIn = sign => value => value >= 1 ? cashIn(sign)(cents(value)) : /[$€]/.test(sign) ? `${Number((value * 100).toFixed(1))} cents` : sign === "£" ? `${Number((value * 100).toFixed(1))}p` : withSign(sign, value.toFixed(3));
