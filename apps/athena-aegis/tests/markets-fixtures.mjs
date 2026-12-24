// Made-up prices for markets.test.mjs and markets-browser.mjs. No real quote is in here.
export const NOW = Date.UTC(2026, 11, 23, 18, 0);
const DAY = 86_400, HOUR = 3600, now = NOW / 1000;
/** The same "chance" every time. */
const chance = at => Math.abs(Math.sin(at * 127.1 + 3.7) * 43758.5453) % 1;
const START = { "BTC-USD": 60000, "ETH-USD": 3000, "^GSPC": 6000, "^IXIC": 20000 }, NAMES = { "BTC-USD": "Bitcoin USD", "ETH-USD": "Ethereum USD", "^GSPC": "S&P 500", "^IXIC": "Nasdaq", AAPL: "Apple Inc.", NVDA: "NVIDIA Corporation", TSLA: "Tesla, Inc." };
const FEEDS = { "5d": [300, 5 * DAY], "1mo": [1800, 30 * DAY], "3mo": [HOUR, 91 * DAY], "2y": [DAY, 730 * DAY], "10y": [7 * DAY, 3650 * DAY], max: [30 * DAY, 7300 * DAY] };
const coin = symbol => symbol.endsWith("-USD");
export function meta(symbol, more = {}) {
  const price = START[symbol] ?? 150;
  return { currency: "USD", symbol, instrumentType: coin(symbol) ? "CRYPTOCURRENCY" : symbol.startsWith("^") ? "INDEX" : "EQUITY", shortName: NAMES[symbol] ?? `Sample ${symbol} Inc.`, fullExchangeName: "Sample", gmtoffset: coin(symbol) ? 0 : -18000, regularMarketPrice: price, regularMarketChangePercent: 1.25, previousClose: price / 1.0125,
    regularMarketTime: now - 60, regularMarketDayHigh: price * 1.01, regularMarketDayLow: price * 0.985, regularMarketVolume: 1_234_567, fiftyTwoWeekHigh: price * 1.3, fiftyTwoWeekLow: price * 0.7, currentTradingPeriod: { regular: { start: now - 3.5 * HOUR, end: now + 3 * HOUR } }, ...more };
}
export function candles(symbol, range = "2y") {
  const [step, long] = FEEDS[range], end = START[symbol] ?? 150, stamps = [], quote = { open: [], high: [], low: [], close: [], volume: [] }, n = Math.floor(long / step), wave = i => 1 + 0.12 * Math.sin(i / 23) + 0.05 * Math.sin(i / 7) + 0.02 * chance(i), grown = i => 0.7 + 0.3 * i / n, last = wave(n) * grown(n);
  for (let i = 0; i <= n; i++) {
    const time = now - (n - i) * step, day = new Date(time * 1000).getUTCDay(), hour = new Date(time * 1000).getUTCHours() + new Date(time * 1000).getUTCMinutes() / 60; if (!coin(symbol) && step <= DAY && ([0, 6].includes(day) || (step < DAY && (hour < 14.5 || hour >= 21)))) continue;
    const close = end * wave(i) * grown(i) / last, open = end * wave(i - 1) * grown(i) / last; stamps.push(time); quote.open.push(open); quote.close.push(close); quote.high.push(Math.max(open, close) * (1 + 0.012 * chance(i + 9))); quote.low.push(Math.min(open, close) * (1 - 0.012 * chance(i + 17))); quote.volume.push(Math.round(1e6 * (0.6 + chance(i + 31))));
  }
  return { chart: { result: [{ meta: meta(symbol), timestamp: stamps, indicators: { quote: [quote] } }], error: null } };
}
const story = (title, hours) => `<item><title>${title} - Sample Outlet</title><link>https://news.google.com/rss/articles/${hours}</link><pubDate>${new Date(NOW - hours * 3_600_000).toUTCString()}</pubDate><source url="https://example.com">Sample Outlet</source></item>`;
export function answer(kind, query) {
  if (kind === "candles") { const [symbol, range] = query.split(":"); return JSON.stringify(candles(symbol, range)); }
  if (kind === "sparks") return JSON.stringify({ spark: { result: query.split(",").map(symbol => ({ symbol, response: [{ meta: meta(symbol), timestamp: [], indicators: { quote: [{ close: Array.from({ length: 24 }, (_, i) => (START[symbol] ?? 150) * (0.985 + 0.0007 * i + 0.004 * chance(i))) }] } }] })) } });
  if (kind === "movers") return JSON.stringify({ finance: { result: [{ quotes: ["AAAA", "BBBB", "CCCC", "DDDD", "EEEE"].map((symbol, i) => ({ symbol, shortName: `Sample company ${i + 1}, Inc.`, quoteType: "EQUITY", currency: "USD", regularMarketPrice: 20 + i, regularMarketChangePercent: 18 - i, marketCap: 1e9 })) }] } });
  if (kind === "company") return JSON.stringify({ quotes: [{ symbol: "NVDA", shortname: "NVIDIA Corporation", quoteType: "EQUITY", exchDisp: "NASDAQ" }, { symbol: "NVDL", shortname: "A sample fund that holds it", quoteType: "ETF", exchDisp: "NASDAQ" }] });
  if (kind === "search") return `<rss><channel>${["A sample headline, long enough to wrap on to a second line in a narrow card", "Sample headline two", "Sample headline three", "Sample headline four"].map((title, i) => story(title, i * 3 + 1)).join("")}</channel></rss>`;
  throw new Error("Not in this sample.");
}
