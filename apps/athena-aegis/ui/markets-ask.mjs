/**
 * MARKETS-1: which chart the owner asks for, from plain words.
 *
 * Pure module. It believes only names that are listed somewhere: "a chart of my
 * sales" goes to her drawing tools and "is my soup too hot" to her model. A
 * price alone ("Apple stock") stays with Right now, which answers it at once.
 */
import { kept, RegExp } from "./kept-pattern.mjs";
import { COINS, priced } from "./now-ask.mjs";
import { coinSymbol, isSymbol } from "./markets-feeds.mjs";

const tidy = text => String(text ?? "").trim().replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(/[\s?.!]+$/, "");
const LEAD = "(?:(?:hey |hi |ok |okay )?athena[, ]+)?(?:please )?(?:(?:can|could|would|will) you )?(?:please )?";
const SHOW = "(?:(?:show|give|get|find|open|pull|bring|draw|make|see|view|look at|let me see|i want to see)(?: me| us)?(?: up)? )";
const make = source => kept(`^${LEAD}${source}$`, "i");

const SPANS = [["1d", "today|(?:the |a )?(?:last |past )?(?:1 |one )?day|(?:the )?last 24 hours|intraday"], ["1w", "(?:the |this |a )?(?:last |past )?(?:1 |one |5 )?(?:week|days)"], ["1m", "(?:the |this |a )?(?:last |past )?(?:1 |one |30 )?(?:month|days)"],
  ["6m", "(?:the )?(?:last |past )?(?:6|six|3|three) months|(?:the )?(?:last |past )?half (?:a )?year"], ["ytd", "this year|(?:the )?year to date|ytd|so far this year"], ["1y", "(?:the |a )?(?:last |past )?(?:1 |one |12 )?(?:year|months)"],
  ["5y", "(?:the )?(?:last |past )?(?:5|five|3|three|2|two) years"], ["max", "(?:the )?(?:last |past )?(?:10|ten|20|twenty) years|all time|max|its (?:whole )?(?:history|life)|ever"]].map(([id, words]) => [id, new RegExp(` (?:(?:for|over|in|of|during|from|since) )?(?:${words})$`, "i")]);
/** "Tesla over the last 5 years": the name, and the range. */
function withSpan(text) { for (const [id, words] of SPANS) if (words.test(text)) return { rest: text.replace(words, ""), range: id }; return { rest: text }; }

/** What the words name: {symbol}, {name} to look up, or null. `sure` when they said stock, share or coin. */
export function named(raw, sure = false) {
  const said = tidy(raw).replace(/^(?:the|a|an) (?=\S)/i, ""), coin = / (?:coin|crypto(?:currency)?|token)$/i.test(said), stock = / (?:stocks?|shares?|share price|stock price)$/i.test(said);
  const name = said.replace(/ (?:stocks?|shares?|coin|crypto(?:currency)?|token|share price|stock price|price|prices)$/i, "").replace(/'s$/i, "");
  if (!name || name.length > 40) return null;
  if (/^(?:eth|btc|sol|xrp|doge|ada)$/i.test(name)) return { symbol: coinSymbol(name.toUpperCase()) };
  // "Near" and "stellar" are everyday words, so a coin is believed by its whole name.
  const hit = priced(said, "company") ?? priced(name, stock || (sure && !coin) ? "stock" : "company");
  if (!hit) return null;
  if (hit.kind === "coin") return { symbol: coinSymbol(COINS.find(item => item.id === hit.id).symbol) };
  return hit.kind === "quote" ? isSymbol(hit.symbol) ? { symbol: hit.symbol } : null : { name: hit.name };
}

const MEASURE = "rsi|relative strength(?: index)?|macd|bollinger bands?|moving averages?|(?:50|200)[- ]day(?: moving)? average|support(?: and resistance)?(?: levels?)?|resistance(?: levels?)?|candles(?:ticks?)?|technicals?|technical (?:analysis|indicators?|read|signals?)|trend";
const CHART = "(?:(?:live|price|stock|share|crypto|candle(?:stick)?|interactive|technical|full|big) )*(?:chart|charts|candles|candlesticks)";
const ASKS = [
  [make(`${SHOW}?(?:the |a |an )?${CHART} (?:of|for|on) (.{1,60})`), 0], [make(`${SHOW}?(?:the |a )?(.{1,40}?)(?:'s)? ${CHART}`), 0], [make(`chart (?!for|of|with|the|my|a )(.{1,60})`), 0],
  [make(`(?:${SHOW}|do |run )?(?:the |a |some )?(?:${MEASURE}) (?:of|on|for) (.{1,60})`), 1], [make(`(?:${SHOW}|do |run )?(?:the |a )?(.{1,40}?)(?:'s)? (?:technicals?|technical (?:analysis|indicators?|read)|rsi|macd|support and resistance)`), 1],
  [make(`what(?:'s| is| are) (?:the )?(?:${MEASURE}) (?:of|on|for) (.{1,60})`), 1], [make(`what(?:'s| is) (.{1,40}?)(?:'s) (?:rsi|macd|trend|support|resistance)`), 1],
  [make(`is (.{1,40}?) (?:overbought|oversold|in an? (?:up|down)trend|trending(?: up| down)?|above its (?:50|200)[- ]day(?: moving)? average)(?: right now| now| today)?`), 1], [make(`(?:analy[sz]e|break down) (?:the )?(.{1,40}?)(?:'s)? (?:chart|stock|price|coin)`), 1],
];
const MOVERS = [
  ["gainers", "(?:(?:biggest|top|today's|day's|the|best|stock|market) )*(?:gainers|(?:stock |market )?winners in the (?:stock )?market|movers|(?:stock|market) movers)|(?:top|best|hottest|best performing|top performing|biggest) stocks(?: moving| doing well)?|(?:what|which) stocks? (?:is|are) (?:doing (?:well|the best|best)|hot|up)|(?:what|which) stocks? (?:is|are|went) (?:up|rising|climbing|moving)(?: the)? most"],
  ["losers", "(?:(?:biggest|top|today's|day's|the|worst|stock|market) )*(?:stock |market )losers|(?:(?:biggest|top) )losers (?:in the (?:stock )?market|on wall street)|(?:what|which) stocks? (?:is|are|went) (?:down|falling|dropping)(?: the)? most"],
  ["active", "(?:the )?most (?:traded|active) stocks?"], ["coins", "(?:the )?(?:top|biggest|largest) (?:crypto(?:s|currencies)?(?: coins)?|coins)(?: by (?:size|market cap|market value))?"],
].map(([list, words]) => [list, make(`${SHOW}?(?:what(?:'s| is| are) )?(?:the )?(?:${words})(?: (?:right )?(?:now|today))?(?: on the (?:stock )?market)?`)]);
const PAIR = [make(`compare (.{1,40}?) (?:and|with|to|vs\\.?|versus|against) (.{1,40})`), make(`${SHOW}?(.{1,40}?) (?:vs\\.?|versus|against|compared (?:to|with)) (.{1,40})`)];
const KEEP = make("(?:add|put) (.{1,40}?) (?:to|on|in) (?:my |the )?(?:watch ?list|stock list|stocks list|markets list)"), DROP = make("(?:remove|take|delete|drop) (.{1,40}?) (?:from|off|out of) (?:my |the )?(?:watch ?list|stock list|stocks list|markets list)");

/** {kind: "open"|"chart"|"compare"|"list"|"keep"|"drop", ...}, or null when these words are not about a market. */
export function parseMarketsRequest(text) {
  if (/[\n\r]/.test(String(text ?? "").trim())) return null;
  const ask = tidy(text); if (!ask || ask.length > 120) return null;
  if (/^\/markets?$/i.test(ask) || make(`(?:${SHOW}|go to |launch )(?:the |my )?(?:markets?|markets page|stock and crypto (?:charts|tool)|(?:live )?(?:market|stock|crypto|price) charts)`).test(ask)) return { kind: "open" };
  if (make(`${SHOW}?(?:my )?(?:stock |market |crypto )watch ?list|${SHOW}my watch ?list`).test(ask)) return { kind: "list", list: "mine" };
  for (const [pattern, kind] of [[KEEP, "keep"], [DROP, "drop"]]) { const hit = pattern.exec(ask), found = hit && named(hit[1]); if (found?.symbol) return { kind, ...found }; }
  for (const [list, pattern] of MOVERS) if (pattern.test(ask)) return { kind: "list", list };
  for (const pattern of PAIR) {
    const hit = pattern.exec(ask); if (!hit) continue;
    const { rest, range } = withSpan(hit[2]), about = /\b(?:stocks?|shares?|prices?|charts?|coins?|crypto)\b/i.test(ask), sides = [hit[1], rest.replace(/ charts?$/i, "")].map(side => named(side));
    // "Apple and Microsoft" may be the companies; two coins or two tickers can only be prices.
    if (sides.every(side => side?.symbol) && sides[0].symbol !== sides[1].symbol && (about || sides.every(side => /-USD$|^\^/.test(side.symbol)))) return { kind: "compare", ...sides[0], other: sides[1].symbol, ...(range && { range }) };
  }
  for (const [pattern, technical] of ASKS) {
    // "Nvidia chart for the last month": the range may stand behind the chart too.
    const span = withSpan(ask), whole = pattern.exec(ask), hit = whole ?? pattern.exec(span.rest); if (!hit) continue;
    const { rest, range = whole ? undefined : span.range } = withSpan(hit[1]), found = named(rest, /\b(?:stock|share)\b/i.test(ask));
    if (found && (found.symbol || /\b(?:stock|shares?)\b/i.test(ask))) return { kind: "chart", ...found, ...(range && { range }), ...(technical && { technical: true }) };
  }
  // "Pull up bitcoin": a coin or an index has nothing to show but its chart. A company has a website too.
  const plain = make(`(?:show(?: me| us)?|pull up|bring up|open(?: up)?) (.{2,30})`).exec(ask), seen = plain && named(plain[1]);
  return seen?.symbol && /-USD$|^\^/.test(seen.symbol) ? { kind: "chart", ...seen } : null;
}

/** The page's own box: any name there is a chart. */
export function parseMarketsQuery(text) {
  const ask = tidy(text); if (!ask) return null;
  const said = parseMarketsRequest(ask); if (said && said.kind !== "open") return said;
  const { rest, range } = withSpan(ask), found = named(rest, true);
  return found ? { kind: "chart", ...found, ...(range && { range }) } : { kind: "chart", name: ask.slice(0, 40) };
}
