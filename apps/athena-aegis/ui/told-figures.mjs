import { kept } from "./kept-pattern.mjs";
/** TOLD-SUMS-1: how amounts, times and prices are read and written in told-sums.mjs and told-sums-more.mjs. */
export const M = "\\$?(\\d[\\d,]*(?:\\.\\d+)?)(?: ?(?:dollars|bucks|usd))?", N = "(\\d[\\d,]*(?:\\.\\d+)?)", T = "(\\d{1,2}(?::\\d{2})? ?(?:am|pm)?|noon|midnight)";
export const num = text => Number(String(text).replace(/,/g, "")), plain = value => value.toLocaleString("en-US", { maximumFractionDigits: 2 });
export const money = value => `${value < 0 ? "-" : ""}$${Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const upper = text => text.charAt(0).toUpperCase() + text.slice(1), whole = pattern => kept(`^(?:${pattern})$`);

export const hm = minutes => { const h = Math.floor(minutes / 60), m = minutes % 60; return [h && `${h} hour${h > 1 ? "s" : ""}`, m && `${m} minute${m > 1 ? "s" : ""}`].filter(Boolean).join(" ") || "0 minutes"; };
/** Minutes from one clock time to the next one named. Without am or pm the later one is the next time that hour comes round. */
export function between(from, to) {
  const read = text => { if (text === "noon") return [720, true]; if (text === "midnight") return [0, true]; const [, h, m = "0", half] = /^(\d{1,2})(?::(\d{2}))? ?(am|pm)?$/.exec(text) ?? []; if (!h || +h > 23 || +m > 59) return null; return [(half ? +h % 12 + (half === "pm" ? 12 : 0) : +h) * 60 + +m, !!half || +h > 12]; };
  const a = read(from), b = read(to); if (!a || !b) return null;
  const round = a[1] && b[1] ? 1440 : 720, gone = ((b[0] - a[0]) % round + round) % round; return gone || round;
}
export const PER = { week: 52, month: 12, year: 1, day: 365 }, EVERY = "(day|week|month|year)";
