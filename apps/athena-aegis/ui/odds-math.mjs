/**
 * SPORTS-ODDS-1: what a betting price means. American odds in, plain numbers
 * out: the chance a price stands for, what a stake would pay, and the share a
 * bookmaker keeps. Pure sums, nothing is looked up and no advice is given.
 */
const finite = value => typeof value === "number" && Number.isFinite(value);

/** "+267", "-331", "EVEN" or a number, as American odds. Anything else is null. */
export function american(raw) {
  if (typeof raw === "string" && /^\s*ev(?:en)?\s*$/i.test(raw)) return 100;
  const value = typeof raw === "number" ? raw : typeof raw === "string" && /^\s*[+−-]?\d{3,6}(?:\.0+)?\s*$/.test(raw) ? Number(raw.replace("−", "-")) : NaN;
  return finite(value) && Math.abs(value) >= 100 && Math.abs(value) <= 1_000_000 ? value : null;
}
/** How many times the stake comes back, the stake included. */
export const decimal = odds => odds > 0 ? 1 + odds / 100 : 1 + 100 / -odds;
/** The share of the time a bet at this price has to win to come out even. */
export const breakEven = odds => 1 / decimal(odds);
export const fromChance = chance => !(chance > 0 && chance < 1) ? null : chance >= 0.5 ? -Math.round(100 * chance / (1 - chance)) : Math.round(100 * (1 - chance) / chance);

/** The chances behind the prices for every way one event can end, with the bookmaker's share taken out. */
export function fairChances(prices) {
  if (prices.length < 2 || prices.some(price => !finite(price))) return null;
  const raw = prices.map(breakEven), sum = raw.reduce((a, b) => a + b, 0);
  // Prices that add up to less than a sure thing, or to far more, are not one market.
  return sum < 0.98 || sum > 1.4 ? null : { chances: raw.map(part => part / sum), cut: 1 - 1 / sum };
}

/** What a stake would pay at these decimal odds. */
export function payout(stake, times) {
  const back = Math.round(stake * times * 100) / 100;
  return { back, profit: Math.round((back - stake) * 100) / 100 };
}

export const percent = chance => { const value = chance * 100; return value > 0 && value < 1 ? "under 1%" : value > 99 && value < 100 ? "over 99%" : `${Math.round(value)}%`; };
/** For a race with many runners, where a tenth of a percent is a difference. */
export const finePercent = chance => chance > 0 && chance < 0.001 ? "under 0.1%" : chance < 0.1 ? `${(chance * 100).toFixed(1)}%` : percent(chance);
export const signed = value => value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : "0";
export const FORMATS = Object.freeze([["american", "American"], ["decimal", "Decimal"], ["chance", "Percent"]]);
export function oddsText(odds, format = "american") {
  if (!finite(odds)) return "–";
  return format === "decimal" ? decimal(odds).toFixed(2) : format === "chance" ? percent(breakEven(odds)) : signed(odds);
}
/** The minus sign is read as a dash, so her voice gets the word. */
export const spokenOdds = text => text.replace(/−(?=\d)/g, "minus ").replace(/(^|\s)\+(?=\d)/g, "$1plus ");
