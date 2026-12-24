/**
 * MARKETS-1: Yahoo Finance's answers as plain, checked numbers.
 *
 * Pure module. Every answer is untrusted text from the internet: a bar with a
 * missing price is left out, a symbol that is not one is dropped, and names go
 * through the Aegis screen in markets-view.mjs before they are shown.
 */
import { clean } from "./world-feeds.mjs";
import { COINS, INDEXES } from "./now-ask.mjs";
import { money, priceText } from "./now-feeds.mjs";

const SOURCE = "Yahoo Finance";
const number = value => typeof value === "number" && Number.isFinite(value) ? value : null;
const read = text => { try { return JSON.parse(text); } catch { throw new Error(`${SOURCE} sent something Athena cannot read.`); } };
export const SYMBOL = /^[A-Z0-9^][A-Z0-9.^=-]{0,19}$/;
export const isSymbol = text => typeof text === "string" && SYMBOL.test(text) && /[A-Z]/.test(text);

// ---- Names -----------------------------------------------------------------
/** Yahoo numbers a coin whose letters another coin had first. */
const NUMBERED = { SUI: "SUI20947-USD", PEPE: "PEPE24478-USD", UNI: "UNI7083-USD", NIGHT: "NIGHT39064-USD" };
export const coinSymbol = letters => NUMBERED[letters] ?? `${letters}-USD`;
const coinNames = new Map(COINS.map(coin => [coinSymbol(coin.symbol), coin.symbol]));
/** "NIGHT39064-USD" as people write it: NIGHT. */
export const shortSymbol = symbol => coinNames.get(symbol) ?? (/-USD$/.test(symbol) ? symbol.replace(/-USD$/, "").replace(/(?<=[A-Z])\d{4,}$/, "") : INDEXES.some(index => index.symbol === symbol) ? "" : symbol);
const plainName = (raw, symbol) => INDEXES.find(index => index.symbol === symbol)?.name ?? (clean(raw, 60).replace(/ USD$/, "").replace(/,? (?:Inc\.?|Incorporated|Corp\.?|Corporation|Ltd\.?|plc)$/i, "").trim() || symbol);
export const isCoin = item => item.type === "CRYPTOCURRENCY";

// ---- Ranges ----------------------------------------------------------------
const HOUR = 3_600_000, DAY = 24 * HOUR;
/** More is fetched than is shown, so averages reach back and the chart can be dragged into the past.
 * `show` is how far back the view starts; `sessions` counts trading days for a stock. */
export const RANGES = Object.freeze([
  { id: "1d", label: "1D", words: "today", feed: "5d", step: 5 * 60_000, sessions: 1, show: DAY },
  { id: "1w", label: "1W", words: "over a week", feed: "1mo", step: 30 * 60_000, sessions: 5, show: 7 * DAY },
  { id: "1m", label: "1M", words: "over a month", feed: "3mo", step: HOUR, show: 31 * DAY },
  { id: "6m", label: "6M", words: "over 6 months", feed: "2y", step: DAY, show: 183 * DAY },
  { id: "ytd", label: "YTD", words: "this year", feed: "2y", step: DAY, show: 0 },
  { id: "1y", label: "1Y", words: "over a year", feed: "2y", step: DAY, show: 365 * DAY },
  { id: "5y", label: "5Y", words: "over 5 years", feed: "10y", step: 7 * DAY, show: 1826 * DAY },
  { id: "max", label: "Max", words: "since the start of the chart", feed: "max", step: 30 * DAY, show: Infinity },
].map(Object.freeze));
export const rangeOf = id => RANGES.find(range => range.id === id) ?? RANGES[5];

/** Where in the bars a range begins. */
export function startOf(bars, range, item, now = bars.at(-1)?.time) {
  if (!bars.length || range.show === Infinity) return 0;
  if (range.sessions && !isCoin(item)) {
    const days = [...new Set(bars.map(bar => bar.day))].slice(-range.sessions);
    return bars.findIndex(bar => bar.day === days[0]);
  }
  const from = range.id === "ytd" ? Date.UTC(new Date(now).getUTCFullYear(), 0, 1) : now - range.show, at = bars.findIndex(bar => bar.time >= from);
  return at < 0 ? 0 : at;
}
/** How the price changed over a range. A day and this year are measured from the close before. */
export function changeOver(bars, range, item) {
  const at = startOf(bars, range, item); if (!bars.length) return null;
  if (range.id === "1d" && item.change !== null) return item.change;
  const from = ["ytd", "1d"].includes(range.id) && at > 0 ? bars[at - 1].close : bars[at].close;
  return from ? (bars.at(-1).close / from - 1) * 100 : null;
}

// ---- Answers ---------------------------------------------------------------
function about(meta) {
  const price = number(meta?.regularMarketPrice); if (price === null || !isSymbol(meta.symbol)) throw new Error(`${SOURCE} has no price for that symbol.`);
  const before = number(meta.previousClose), regular = meta.currentTradingPeriod?.regular, start = number(regular?.start), end = number(regular?.end), seconds = number(meta.regularMarketTime);
  return { symbol: meta.symbol, name: plainName(meta.shortName ?? meta.longName, meta.symbol), type: clean(meta.instrumentType, 16), currency: /^[A-Z]{3}$/.test(meta.currency) ? meta.currency : "USD", exchange: clean(meta.fullExchangeName, 30), price,
    change: number(meta.regularMarketChangePercent) ?? (before ? (price / before - 1) * 100 : null), before: before ?? null, high: number(meta.regularMarketDayHigh), low: number(meta.regularMarketDayLow), volume: number(meta.regularMarketVolume), yearHigh: number(meta.fiftyTwoWeekHigh), yearLow: number(meta.fiftyTwoWeekLow),
    time: seconds ? seconds * 1000 : null, period: start && end ? [start * 1000, end * 1000] : null, source: SOURCE };
}
/** One symbol's bars, oldest first, with what is known of it. */
export function parseCandles(text, step = DAY) {
  const raw = read(text)?.chart?.result?.[0]; if (!raw?.meta) throw new Error(`${SOURCE} has no chart for that symbol.`);
  const item = about(raw.meta), quote = raw.indicators?.quote?.[0] ?? {}, offset = (number(raw.meta.gmtoffset) ?? 0) * 1000, bars = [];
  (Array.isArray(raw.timestamp) ? raw.timestamp : []).forEach((seconds, i) => {
    const [open, high, low, close] = ["open", "high", "low", "close"].map(name => number(quote[name]?.[i])), time = number(seconds);
    if (time === null || [open, high, low, close].includes(null) || close <= 0 || low <= 0) return;
    const bar = { time: time * 1000, day: new Date(time * 1000 + offset).toISOString().slice(0, 10), open, high: Math.max(open, high, low, close), low: Math.min(open, high, low, close), close, volume: number(quote.volume?.[i]) ?? 0 }, last = bars.at(-1);
    // The price of this minute comes as a bar of its own; it belongs to the bar being made.
    if (last && (bar.time - last.time < step * 0.9 && (step < 30 * DAY || bar.day.slice(0, 7) === last.day.slice(0, 7)))) { if (bar.time > last.time) Object.assign(last, { high: Math.max(last.high, bar.high), low: Math.min(last.low, bar.low), close: bar.close, volume: Math.max(last.volume, bar.volume) }); return; }
    bars.push(bar);
  });
  if (!bars.length) throw new Error(`${SOURCE} has no chart for that symbol.`);
  return { item, bars };
}
/** Many symbols at once: the price, the day's change and a small line of the day. */
export function parseSpark(text) {
  const rows = read(text)?.spark?.result; if (!Array.isArray(rows)) throw new Error(`${SOURCE} changed its answer, so it cannot be read.`);
  return rows.flatMap(row => { try { const raw = row?.response?.[0], item = about(raw?.meta); return [{ ...item, before: item.before ?? number(raw.meta.chartPreviousClose), line: (raw.indicators?.quote?.[0]?.close ?? []).filter(value => number(value) !== null) }]; } catch { return []; } });
}
// Coins that stand for a dollar, or for another coin, would fill the list with the same prices.
const TWIN = /\b(?:wrapped|staked|bridged|bep2|trc20|aave ethereum|jupiter perps|weeth|wsteth|lido|usdt?0?|usdc|usde|dollar|xaut|pax gold|tether|eur coinvertible|syrupusdc|dai|gho|rwusd|bfusd|usds|usdd|usdgo)\b/i;
/** A list the source keeps: the day's movers, the most traded, or coins by size. */
export function parseMovers(text, most = 20) {
  const rows = read(text)?.finance?.result?.[0]?.quotes; if (!Array.isArray(rows)) throw new Error(`${SOURCE} changed its answer, so it cannot be read.`);
  return rows.flatMap(q => {
    const price = number(q?.regularMarketPrice), type = clean(q?.quoteType, 16); if (price === null || !isSymbol(q.symbol)) return [];
    const name = clean(q.shortName ?? q.longName, 60);
    if (type === "CRYPTOCURRENCY" && (TWIN.test(name.replace(/ USD$/, "")) || Math.abs(price - 1) < 0.02)) return [];
    return [{ symbol: q.symbol, name: plainName(name, q.symbol), type, currency: /^[A-Z]{3}$/.test(q.currency) ? q.currency : "USD", price, change: number(q.regularMarketChangePercent), before: number(q.regularMarketPreviousClose), cap: number(q.marketCap), volume: number(q.regularMarketVolume), line: [], source: SOURCE }];
  }).slice(0, most);
}
const FOUND = { EQUITY: "Stock", ETF: "Fund", INDEX: "Index", CRYPTOCURRENCY: "Coin", FUTURE: "Future", MUTUALFUND: "Fund", CURRENCY: "Currency" };
/** What a typed name may mean. */
export function parseFound(text) {
  const rows = read(text)?.quotes; if (!Array.isArray(rows)) throw new Error(`${SOURCE} changed its answer, so it cannot be read.`);
  return rows.flatMap(q => isSymbol(q?.symbol) && FOUND[q.quoteType] ? [{ symbol: q.symbol, name: plainName(q.shortname ?? q.longname, q.symbol), type: q.quoteType, kind: FOUND[q.quoteType], exchange: clean(q.exchDisp, 24) }] : []).slice(0, 8);
}

// ---- Words -----------------------------------------------------------------
/** One price of this instrument: money, or an index's plain number. */
export const priceOf = item => value => value === null ? "–" : item.type === "INDEX" ? priceText({ ...item, price: value }) : money(value, item.currency);
export const compact = value => value === null ? "–" : new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);
/** Is it trading now? A coin always is. Null when the source did not say. */
export const isOpen = (item, now = Date.now()) => isCoin(item) ? true : item.period ? now >= item.period[0] && now < item.period[1] : null;
/** What to search the news for. */
export const newsFor = item => item.type === "INDEX" ? `${item.name} stock market` : isCoin(item) ? `${item.name} crypto` : item.type === "FUTURE" ? `${item.name} price` : `${item.name} stock`;
