// MARKETS-1: the sums, the reading of answers, the asks and what is kept.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { atr, bands, chartRead, ema, lastCross, levels, macd, readSummary, rsi, sma } from "../ui/markets-math.mjs";
import { RANGES, changeOver, coinSymbol, isSymbol, parseCandles, parseFound, parseMovers, parseSpark, rangeOf, shortSymbol, startOf } from "../ui/markets-feeds.mjs";
import { parseMarketsQuery, parseMarketsRequest } from "../ui/markets-ask.mjs";
import { admitMarkets, beside, marketWords } from "../ui/markets-view.mjs";
import * as F from "./markets-fixtures.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8"), near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);
const DAY = 86_400_000, bars = closes => closes.map((close, i) => ({ time: i * DAY, day: new Date(i * DAY).toISOString().slice(0, 10), open: closes[i - 1] ?? close, high: Math.max(close, closes[i - 1] ?? close) + 1, low: Math.min(close, closes[i - 1] ?? close) - 1, close, volume: 100 }));

test("averages and bands are the textbook ones, and silent before they have enough", () => {
  assert.deepEqual(sma([1, 2, 3, 4, 5], 3), [null, null, 2, 3, 4]); assert.deepEqual(ema([1, 2, 3, 4, 5], 3), [null, null, 2, 3, 4]); assert.deepEqual(ema([null, 1, 2, 3], 5), [null, null, null, null]);
  const b = bands([2, 4, 4, 4, 5, 5, 7, 9], 8); near(b.middle[7], 5); near(b.upper[7], 9); near(b.lower[7], 1);
});
test("RSI follows Wilder: the worked example of his 14 days, and both ends", () => {
  // The closing prices most textbooks work through; the first value is 70.46 and the next 66.25.
  const closes = [44.3389, 44.0902, 44.1497, 43.6124, 44.3278, 44.8264, 45.0955, 45.4245, 45.8433, 46.0826, 45.8931, 46.0328, 45.614, 46.282, 46.282, 46.0028], out = rsi(closes);
  assert.equal(out[13], null); near(out[14], 70.53, 0.1); near(out[15], 66.32, 0.1);
  assert.equal(rsi(Array.from({ length: 20 }, (_, i) => i + 1)).at(-1), 100); assert.equal(rsi(Array(20).fill(5)).at(-1), 50);
});
test("MACD, true range and crossings", () => {
  const rise = Array.from({ length: 80 }, (_, i) => 100 + i), m = macd(rise); assert.equal(m.line[24], null); near(m.line.at(-1), 7); near(m.gap.at(-1), 0);
  near(atr(bars(rise)).at(-1), 3); assert.deepEqual(lastCross([1, 2, 3], [2, 2.5, 2.6]), { at: 2, up: true }); assert.equal(lastCross([1, 2], [0, 1]), null); assert.equal(lastCross([null, 2], [3, 1]), null);
});
test("support and resistance are prices where it turned more than once", () => {
  const wave = bars(Array.from({ length: 200 }, (_, i) => 100 + 10 * Math.sin(i / 8))), found = levels(wave); assert.ok(found.below.length && found.above.length); near(found.below[0].price, 89, 1.5); near(found.above[0].price, 111, 1.5); assert.ok(found.above[0].times > 1);
  assert.deepEqual(levels(wave.slice(0, 10)), { below: [], above: [] });
});
test("the read counts its signs and never says more than the prices do", () => {
  const up = chartRead(bars(Array.from({ length: 400 }, (_, i) => 100 * 1.002 ** i * (1 + 0.01 * Math.sin(i))))), down = chartRead(bars(Array.from({ length: 400 }, (_, i) => 100 * 0.998 ** i * (1 + 0.01 * Math.sin(i)))));
  assert.equal(up.signs.find(sign => sign.id === "long").lean, "up"); assert.equal(down.signs.find(sign => sign.id === "long").lean, "down"); assert.equal(up.up + up.down + up.even, up.signs.length); assert.equal(up.signs.length, 5);
  for (const row of [...up.signs, ...up.facts, ...down.signs, ...down.facts]) { assert.ok(row.words && row.explain && row.value, row.id); assert.doesNotMatch(`${row.words} ${row.explain}`, /\b(?:buy|sell|should|will (?:rise|fall|go)|NaN|undefined|Infinity)\b/i); }
  assert.deepEqual(chartRead(bars([1, 2, 3])).signs, []); assert.match(readSummary(chartRead(bars([1, 2, 3]))), /not enough/);
  assert.equal(readSummary({ signs: Array(5), up: 4, down: 1 }), "4 of 5 signs lean up and 1 leans down."); assert.equal(readSummary({ signs: Array(5), up: 0, down: 1 }), "1 of 5 signs leans down."); assert.match(readSummary({ signs: Array(4), up: 2, down: 2 }), /split: 2 lean up and 2 lean down/);
});
test("the volume of a day that is not over is not compared", () => {
  const rows = bars(Array.from({ length: 60 }, (_, i) => 100 + i % 5)); rows.at(-1).volume = 5;
  assert.equal(chartRead(rows, { whole: false }).facts.find(fact => fact.id === "volume").value, "1.0× usual"); assert.equal(chartRead(rows).facts.find(fact => fact.id === "volume").value, "0.1× usual");
});

test("candles: holes are left out, and the price of this minute joins the bar being made", () => {
  const raw = { chart: { result: [{ meta: F.meta("AAPL"), timestamp: [86400, 2 * 86400, 3 * 86400, 3 * 86400 + 60], indicators: { quote: [{ open: [1, null, 3, 4], high: [2, 2, 4, 9], low: [1, 1, 2, 3], close: [2, 2, 3, 8], volume: [5, 5, 5, 7] }] } }] } };
  const got = parseCandles(JSON.stringify(raw)); assert.equal(got.bars.length, 2); assert.deepEqual([got.bars[1].high, got.bars[1].close, got.bars[1].volume, got.bars[1].open], [9, 8, 7, 3]); assert.equal(got.item.name, "Apple");
  for (const bad of ["<html>", "{}", JSON.stringify({ chart: { result: [{ meta: { symbol: "AAPL" } }] } }), JSON.stringify({ chart: { result: [{ meta: F.meta("AAPL") }] } })]) assert.throws(() => parseCandles(bad), /Yahoo Finance/);
});
test("every range starts where it says, for a stock and for a coin", () => {
  for (const range of RANGES) for (const symbol of ["AAPL", "BTC-USD"]) {
    const { item, bars } = parseCandles(JSON.stringify(F.candles(symbol, range.feed)), range.step), at = startOf(bars, range, item), days = (bars.at(-1).time - bars[at].time) / DAY; assert.ok(at >= 0 && at < bars.length - 1, `${range.id} ${symbol} ${at}`);
    if (range.show && range.show !== Infinity) assert.ok(days <= range.show / DAY + 8 && days >= range.show / DAY * 0.1, `${range.id} ${symbol}: ${days} days`); assert.ok(Number.isFinite(changeOver(bars, range, item)));
  }
  const y = [{ time: Date.UTC(2026, 11, 31), close: 100 }, { time: Date.UTC(2027, 0, 2), close: 110 }, { time: Date.UTC(2027, 0, 3), close: 121 }]; near(changeOver(y, rangeOf("ytd"), { type: "EQUITY", change: null }), 21);
});
test("lists and names: coins that stand for a dollar or another coin are left out", () => {
  const coin = (symbol, shortName, regularMarketPrice) => ({ symbol, shortName, regularMarketPrice, quoteType: "CRYPTOCURRENCY", currency: "USD" });
  const got = parseMovers(JSON.stringify({ finance: { result: [{ quotes: [coin("BTC-USD", "Bitcoin USD", 60000), coin("USDT-USD", "Tether USDt USD", 0.999), coin("WBTC-USD", "Wrapped Bitcoin USD", 60000), coin("STETH-USD", "Lido Staked ETH USD", 3000), coin("HYPE32196-USD", "Hyperliquid USD", 69), { symbol: "../x", regularMarketPrice: 1 }] }] } }));
  assert.deepEqual(got.map(item => item.name), ["Bitcoin", "Hyperliquid"]); assert.deepEqual(got.map(item => shortSymbol(item.symbol)), ["BTC", "HYPE"]);
  assert.equal(shortSymbol(coinSymbol("NIGHT")), "NIGHT"); assert.equal(shortSymbol("^GSPC"), ""); assert.equal(shortSymbol("BRK-B"), "BRK-B"); assert.ok(isSymbol("^GSPC") && !isSymbol("a b") && !isSymbol("123"));
  assert.equal(parseSpark(F.answer("sparks", "AAPL,BTC-USD")).length, 2); assert.deepEqual(parseFound(F.answer("company", "x")).map(item => item.kind), ["Stock", "Fund"]);
});
test("two on one chart: the other one's price at each of this one's bars", () => {
  const row = (day, close) => ({ time: day * DAY, day: `2026-01-0${day}`, close }); assert.deepEqual(beside([row(1, 0), row(2, 0), row(5, 0)], [row(2, 7), row(3, 8), row(4, 9)], DAY), [null, 7, 9]);
});

const ask = text => parseMarketsRequest(text);
test("asks for a chart, a comparison, a list and the owner's own list", () => {
  for (const [text, want] of [
    ["show me a chart of bitcoin", { kind: "chart", symbol: "BTC-USD" }], ["Tesla chart for the last 5 years", { kind: "chart", symbol: "TSLA", range: "5y" }], ["pull up ethereum", { kind: "chart", symbol: "ETH-USD" }], ["is bitcoin overbought?", { kind: "chart", symbol: "BTC-USD", technical: true }],
    ["technical analysis of Nvidia", { kind: "chart", symbol: "NVDA", technical: true }], ["compare bitcoin and ethereum this year", { kind: "compare", symbol: "BTC-USD", other: "ETH-USD", range: "ytd" }], ["Tesla vs Ford stock", { kind: "compare", symbol: "TSLA", other: "F" }],
    ["what are the top gainers today", { kind: "list", list: "gainers" }], ["biggest losers in the stock market", { kind: "list", list: "losers" }], ["top crypto coins", { kind: "list", list: "coins" }], ["show my watchlist", { kind: "list", list: "mine" }], ["add Tesla to my watchlist", { kind: "keep", symbol: "TSLA" }], ["take bitcoin off my watchlist", { kind: "drop", symbol: "BTC-USD" }], ["open markets", { kind: "open" }],
  ]) assert.deepEqual(ask(text), want, text);
});
test("what is no market stays where it was", () => {
  for (const text of ["Apple stock", "bitcoin price", "how are the markets", "make a bar chart of rent 900, food 450", "chart my sales", "seating chart for a wedding", "compare apple and microsoft", "is my soup too hot", "add the matrix to my watchlist", "biggest losers in the nfl", "show me near", "show me apple", "show me gold", "open amazon", "show me the periodic table chart", "analyze this chart", "a chart of my target sales", "what is the trend in fashion"]) assert.equal(ask(text), null, text);
  assert.deepEqual(parseMarketsQuery("gold"), { kind: "chart", symbol: "GC=F" }); assert.deepEqual(parseMarketsQuery("some small firm"), { kind: "chart", name: "some small firm" }); assert.equal(parseMarketsQuery("  "), null);
});
test("what is kept is checked again on load", () => {
  const first = admitMarkets(null); assert.ok(first.watch.length > 4); assert.equal(first.range, "1y");
  const odd = admitMarkets({ watch: [{ symbol: "TSLA", name: "Tesla" }, { symbol: "TSLA" }, { symbol: "<b>" }, null], marks: { TSLA: [5, -1, "x"], "<b>": [1] }, look: { rsi: true, volume: "yes", style: "pie" }, range: "9y", last: 7 });
  assert.deepEqual(odd.watch, [{ symbol: "TSLA", name: "Tesla" }]); assert.deepEqual(odd.marks, { TSLA: [5] }); assert.equal(odd.look.rsi, true); assert.equal(odd.look.volume, true); assert.equal(odd.look.style, "candles"); assert.equal(odd.range, "1y"); assert.equal(odd.last, "TSLA"); assert.deepEqual(admitMarkets({ watch: [] }).watch, []);
});
test("her words name the price, the time it is from, and no advice", () => {
  const { item, bars } = parseCandles(F.answer("candles", "AAPL:2y")), words = marketWords(item, chartRead(bars), F.NOW); assert.match(words, /^Apple \(AAPL\) is at \$150\.00, up 1\.25% from the previous close\. \d of 5 signs/); assert.match(marketWords(item, null, F.NOW + DAY), /last traded at/); assert.match(marketWords({ ...item, type: "CRYPTOCURRENCY" }, null), /in the last 24 hours/);
});
test("the chart library ships unchanged with its licence, and TradingView is named with a link", () => {
  assert.match(read("../ui/vendor/lightweight-charts/LICENSE"), /Apache License/); assert.match(read("../ui/vendor/lightweight-charts/lightweight-charts.min.mjs").slice(0, 300), /v5\.4\.0/); assert.match(read("../ui/index.html"), /Charts by TradingView/); assert.match(read("../ui/markets-view.mjs"), /https:\/\/www\.tradingview\.com\//); assert.match(read("../../../THIRD_PARTY_NOTICES.md"), /Lightweight Charts/);
});

test("a phone starts with one line, a PC with candles, and what the owner chose wins", async () => {
  const { admitMarkets } = await import("../ui/markets-view.mjs");
  assert.deepEqual([admitMarkets(null, true).look.style, admitMarkets(null, true).look.averages], ["line", false]);
  assert.deepEqual([admitMarkets(null).look.style, admitMarkets(null).look.averages], ["candles", true]);
  assert.deepEqual([admitMarkets({ look: { style: "candles", averages: true } }, true).look.style, admitMarkets({ look: { style: "candles", averages: true } }, true).look.averages], ["candles", true]);
});
