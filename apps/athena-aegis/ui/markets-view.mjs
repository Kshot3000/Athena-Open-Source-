/**
 * MARKETS-1: stocks and crypto, with a chart that can be worked with.
 *
 * A list at the left, one chart, what its numbers say in plain words, and its
 * news. Prices come from Yahoo Finance and headlines from Google News, each by
 * a fixed lookup (now_feeds.rs). Every measure is worked out here from those
 * prices (markets-math.mjs), never by a model, and nothing here buys or sells.
 */
import { ghostLines } from "./ghost-lines.mjs";
import { createGlow } from "./pace.mjs";
import { admitNow, changeText, direction, headlineSpeech, parseHeadlines, stamp } from "./now-feeds.mjs";
import { chartRead, levels, macd, readSummary, rsi, sma } from "./markets-math.mjs";
import { RANGES, changeOver, compact, coinSymbol, isCoin, isOpen, isSymbol, newsFor, parseCandles, parseFound, parseMovers, parseSpark, priceOf, rangeOf, shortSymbol, startOf } from "./markets-feeds.mjs";
import { parseMarketsQuery } from "./markets-ask.mjs";
import { planNow } from "./now-view.mjs";
import { lineChart } from "./now-draw.mjs";
import { notGot, plainReason, reachOf, reachWords } from "./now-reach.mjs";
import { frameReach, reachPage } from "./reach-page.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { ago, clean } from "./world-feeds.mjs";

export const MARKETS_KEY = "athena.markets.v1";
const DAY = 86_400_000, REFRESH = 60_000, MOST = 20;
const FIRST = [["^GSPC", "S&P 500"], ["^IXIC", "Nasdaq"], ["BTC-USD", "Bitcoin"], ["ETH-USD", "Ethereum"], ["AAPL", "Apple"], ["NVDA", "NVIDIA"], ["TSLA", "Tesla"]].map(([symbol, name]) => ({ symbol, name }));
export const LISTS = Object.freeze([["mine", "My list"], ["coins", "Crypto"], ["gainers", "Up most"], ["losers", "Down most"], ["active", "Most traded"]].map(([id, label]) => Object.freeze({ id, label })));
/** What can be drawn over a chart, and what each one is. */
export const DRAWINGS = Object.freeze([
  ["volume", "Volume", "How much was traded in each bar"], ["averages", "Moving averages", "The average price of the last 20, 50 and 200 bars"], ["bands", "Bollinger bands", "The usual range around the 20-bar average"],
  ["levels", "Support and resistance", "Prices where it turned round more than once"], ["rsi", "RSI", "How strong the gains are against the losses, 0 to 100"], ["macd", "MACD", "Whether a move is gaining or losing pace"], ["log", "Even steps in percent", "Makes a rise of 10% as tall at $1 as at $1,000"],
].map(([id, label, line]) => Object.freeze({ id, label, line })));
const LOOK = { style: "candles", volume: true, averages: true, bands: false, levels: false, rsi: false, macd: false, log: false };
// A year of candles under three averages is a tangle on a phone: there it begins with one line.
const SMALL = { style: "line", averages: false };
/** As it came: now-reach.mjs puts it in plain words, and tells a lost connection by it. */
const reasonOf = error => String(error?.message ?? error).slice(0, 220);

/** What is kept on this device, checked again on load. */
export function admitMarkets(raw, phone = false) {
  const list = Array.isArray(raw?.watch) ? raw.watch : FIRST, seen = new Set(), look = { ...LOOK, ...(phone && SMALL) }, marks = {};
  const watch = list.flatMap(row => isSymbol(row?.symbol) && !seen.has(row.symbol) && seen.add(row.symbol) ? [{ symbol: row.symbol, name: clean(typeof row.name === "string" ? row.name : "", 60) || row.symbol }] : []).slice(0, MOST);
  for (const key of Object.keys(LOOK)) if (typeof raw?.look?.[key] === typeof LOOK[key]) look[key] = raw.look[key];
  if (!["candles", "line"].includes(look.style)) look.style = LOOK.style;
  for (const [symbol, prices] of Object.entries(raw?.marks ?? {})) if (isSymbol(symbol) && Array.isArray(prices)) { const good = prices.filter(price => Number.isFinite(price) && price > 0).slice(0, 8); if (good.length) marks[symbol] = good; }
  return { watch, marks, look, range: RANGES.some(range => range.id === raw?.range) ? raw.range : "1y", last: isSymbol(raw?.last) ? raw.last : watch[0]?.symbol ?? "^GSPC" };
}

/** The other one's closing prices at this one's bars: a coin on the days a stock trades, a stock's last price over a weekend. */
export function beside(bars, others, step) {
  let at = -1;
  return bars.map(bar => { while (others[at + 1] && (step >= DAY ? others[at + 1].day <= bar.day : others[at + 1].time <= bar.time)) at++; return at < 0 ? null : others[at].close; });
}
/** What she says about one instrument: its price, then what the daily chart shows. */
export function marketWords(item, read, now = Date.now()) {
  const short = shortSymbol(item.symbol), way = direction(item.change), open = isOpen(item, now);
  const price = `${item.name}${short && short !== item.name ? ` (${short})` : ""} ${open === false ? "last traded at" : "is at"} ${priceOf(item)(item.price)}${item.change === null ? "" : way === "flat" ? ", unchanged" : `, ${way} ${Math.abs(item.change).toFixed(2)}%`}${isCoin(item) ? " in the last 24 hours" : item.change === null ? "" : " from the previous close"}.`;
  if (!read?.signs.length) return price;
  const pick = [read.signs.find(sign => sign.id === "long") ?? read.signs[0], read.signs.find(sign => sign.id === "rsi")].filter(Boolean);
  return `${price} ${readSummary(read)} ${[...new Set(pick.map(sign => sign.words))].join(" ")}`;
}
/** NOW-REAL-1: "how was it last week" is about the week, so its change comes first. Empty for a day, which the price itself tells. */
export function spanWords(item, bars, range, high) {
  const change = changeOver(bars, range, item), shown = bars.slice(startOf(bars, range, item)), price = priceOf(item); if (range.id === "1d" || change === null || shown.length < 2) return "";
  const way = Math.abs(change) < .05 ? "hardly changed" : `is ${change > 0 ? "up" : "down"} ${Math.abs(change).toFixed(1)}%`, most = Math.max(...shown.map(bar => bar.high ?? bar.close)), low = Math.min(...shown.map(bar => bar.low ?? bar.close));
  if (high) { const top = shown.reduce((best, bar) => (bar.high ?? bar.close) > (best.high ?? best.close) ? bar : best); return `The highest on this chart is ${price(most)}, ${new Date(top.time).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}. Now it's ${price(item.price)}${item.price < most ? `, ${((1 - item.price / most) * 100).toFixed(1)}% below that` : ""}.`; }
  return `${item.name} ${way} ${range.words}, between ${price(low)} and ${price(most)}.`;
}
export const NOT_ADVICE = "This describes past prices. It is not a forecast or financial advice.";

export function createMarkets(root, host) {
  const $ = name => root.querySelector(`[data-markets="${name}"]`);
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries(["form", "input", "found", "lists", "list", "body", "main", "gap", "name", "price", "facts", "watch", "ranges", "style", "drawings", "menu", "switches", "compare", "pair", "mark", "unmark", "readout", "lean", "again", "chart", "whole", "nearer", "wider", "said", "read", "news", "credit", "consent", "sources", "agree", "line", "ask", "brief", "refresh", "close", "status"].map(name => [name, $(name)]));
  let kept = load(), list = "mine", rows = [], symbol = "", shown = null, daily = null, read = null, other = null, stories = [], run = 0, listRun = 0, foundRun = 0, turn = 0, timer = 0, typing = 0, pending = null, chart = null, talking = false, picking = false, comparing = false, held = null, frame = 0, gap = null;

  function load() { let raw = null; try { raw = JSON.parse(host.storage()?.getItem(MARKETS_KEY)); } catch { /* Start with the first list. */ } return admitMarkets(raw, host.phone); }
  function keep() { try { host.storage()?.setItem(MARKETS_KEY, JSON.stringify(kept)); } catch { /* It lasts until the app closes. */ } }
  const say = (text, tone = "") => { ui.line.textContent = text; ui.line.dataset.tone = tone; };
  const status = text => { ui.status.textContent = text; };
  const gate = words => planNow(words, { permission: host.permission(), native: host.native() });
  const get = async (kind, query, parse) => { const out = await host.feed(kind, query); if (typeof out?.text !== "string") throw new Error("The lookup returned nothing readable."); return { ...parse(out.text), at: out.fetched_at || Date.now(), stale: out.stale === true }; };
  const candles = async (name, range) => { const got = await get("candles", `${name}:${range.feed}`, text => parseCandles(text, range.step)); if (admitNow([got.item], screenInput).withheld) throw new Error("Aegis withheld that answer."); return got; };
  const delta = change => { const node = make("span", "now-delta", changeText(change)); node.dataset.way = direction(change); return node; };
  const plain = node => { node.translate = false; return node; };

  // --- The list
  async function fillList(quiet = false) {
    const mine = ++listRun, which = list;
    if (!quiet) { const ghosts = make("li", "markets-ghosts"); ghosts.append(ghostLines(document, "rows", 7)); ghosts.setAttribute("aria-hidden", "true"); ui.list.replaceChildren(make("li", "markets-wait", "Checking…"), ghosts); }
    try {
      let got;
      if (which === "mine") {
        if (!kept.watch.length) { rows = []; root.removeAttribute("data-rows"); ui.list.replaceChildren(make("li", "markets-wait", "Your list is empty. Open a stock or a coin and press Add to my list.")); return; }
        got = (await get("sparks", kept.watch.map(row => row.symbol).join(","), text => ({ items: parseSpark(text) }))).items;
        got = kept.watch.map(row => got.find(item => item.symbol === row.symbol) ?? { ...row, type: "", currency: "USD", price: null, change: null, line: [] });
      } else {
        got = (await get("movers", which, text => ({ items: parseMovers(text) }))).items;
        // The lines are extra: without them the prices still stand.
        try { const lines = (await get("sparks", got.map(item => item.symbol).join(","), text => ({ items: parseSpark(text) }))).items; for (const item of got) item.line = lines.find(row => row.symbol === item.symbol)?.line ?? []; } catch { /* no lines */ }
      }
      if (mine !== listRun) return;
      rows = admitNow(got, screenInput).items; drawList();
    } catch (error) { if (mine === listRun && !(quiet && rows.length)) { rows = []; root.removeAttribute("data-rows"); ui.list.replaceChildren(make("li", "markets-wait", plainReason(reasonOf(error)))); } }
  }
  function drawList() {
    const focus = document.activeElement?.closest?.("[data-symbol]")?.dataset.symbol; root.toggleAttribute("data-rows", rows.length > 0);
    ui.list.replaceChildren(...rows.map(item => {
      const row = make("li"), pick = button("", () => choose(item.symbol), "now-price"), name = make("span", "now-name"); pick.dataset.symbol = item.symbol; if (item.symbol === symbol) pick.setAttribute("aria-current", "true");
      name.append(plain(make("strong", "", item.name)), plain(make("small", "", shortSymbol(item.symbol))));
      pick.append(name, item.line.length > 1 ? lineChart(item.line, { name: item.name, format: priceOf(item), read: false, base: item.before ?? null }) : make("span"), make("b", "", priceOf(item)(item.price)), item.price === null ? make("small", "", "No price") : delta(item.change));
      row.append(pick); return row;
    }));
    if (focus) ui.list.querySelector(`[data-symbol="${CSS.escape(focus)}"]`)?.focus();
  }
  const showList = id => { list = id; for (const node of ui.lists.children) node.setAttribute("aria-pressed", String(node.dataset.list === id)); ui.list.scrollTo(0, 0); return filling = fillList(); };
  let filling = Promise.resolve();

  // --- One instrument
  const legendNames = range => range.step >= 30 * DAY ? n => `${n}-month` : range.step >= 7 * DAY ? n => `${n}-week` : range.step >= DAY ? n => `${n}-day` : n => `${n} bars`;
  function drawHead() {
    const { item } = shown, short = shortSymbol(item.symbol), range = rangeOf(kept.range), over = changeOver(shown.bars, range, item), open = isOpen(item);
    ui.name.replaceChildren(plain(make("strong", "", item.name)), ...(short && short !== item.name ? [plain(make("small", "", short))] : []));
    const span = range.id === "1d" ? isCoin(item) ? "in the last 24 hours" : open === false ? "in the last session" : "today" : range.words;
    ui.price.replaceChildren(make("b", "", priceOf(item)(item.price)), delta(over), make("small", "", span), make("small", "markets-when", [open === false ? "Closed" : open ? "Open" : "", `${shown.stale ? "older copy from " : ""}${stamp(item.time ?? shown.at)}`].filter(Boolean).join(" · ")));
    const facts = [["Day's range", item.low === null || item.high === null ? null : `${priceOf(item)(item.low)} – ${priceOf(item)(item.high)}`, item.low, item.high], ["52-week range", item.yearLow === null || item.yearHigh === null ? null : `${priceOf(item)(item.yearLow)} – ${priceOf(item)(item.yearHigh)}`, item.yearLow, item.yearHigh], ["Volume", item.volume ? compact(item.volume) : null]];
    ui.facts.replaceChildren(...facts.filter(([, value]) => value).map(([name, value, low, high]) => {
      const pair = make("div"), said = make("dd", "", value); pair.append(make("dt", "", name), said);
      if (high > low) { const track = make("span", "markets-track"), here = make("i"); track.setAttribute("aria-hidden", "true"); here.style.left = `${Math.max(0, Math.min(1, (item.price - low) / (high - low))) * 100}%`; track.append(here); pair.append(track); }
      return pair;
    }));
    root.dataset.way = direction(over);
    const has = kept.watch.some(row => row.symbol === item.symbol); ui.watch.textContent = has ? "In my list" : "Add to my list"; ui.watch.setAttribute("aria-pressed", String(has));
    ui.unmark.hidden = !kept.marks[item.symbol]?.length || !!other;
  }
  /** The readout above the chart: the bar that is pointed at, or the last one. */
  function drawReadout(at = null) {
    if (!shown) return; ui.readout.toggleAttribute("data-held", at !== null);
    const { bars, item } = shown, i = at ?? bars.length - 1, bar = bars[i], price = priceOf(item), range = rangeOf(kept.range), many = legendNames(range), out = [];
    const when = range.step >= DAY ? new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(Date.parse(bar.day)) : new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(bar.time);
    const cell = (name, value, color) => { const node = make("span", color ? "markets-line" : ""); if (color) { const key = make("i"); key.style.background = color; node.append(key); } node.append(make("b", "", value), make("small", "", name)); return node; };
    out.push(make("strong", "", when));
    if (other) {
      const from = bars[shown.from].close, start = other.line.slice(shown.from).find(value => value !== null), twin = other.line[i];
      out.push(cell(item.name, changeText((bar.close / from - 1) * 100), chart?.PAIR[0]), cell(other.item.name, twin === null ? "–" : changeText((twin / start - 1) * 100), chart?.PAIR[1]));
    } else {
      if (kept.look.style === "candles") out.push(cell("open", price(bar.open)), cell("high", price(bar.high)), cell("low", price(bar.low)));
      out.push(cell("close", price(bar.close)));
      if (bar.volume && kept.look.volume) out.push(cell("volume", compact(bar.volume)));
      if (kept.look.averages) for (const [n, color] of chart?.AVERAGES ?? []) { const value = shown.sums[n]?.[i] ?? null; if (value !== null) out.push(cell(many(n), price(value), color)); }
      if (kept.look.rsi && shown.sums.rsi[i] !== null) out.push(cell("RSI", shown.sums.rsi[i].toFixed(0)));
      if (kept.look.macd && shown.sums.macd.line[i] !== null) out.push(cell("MACD", price(shown.sums.macd.line[i]).replace("$", "")));
    }
    ui.readout.replaceChildren(...out); ui.readout.toggleAttribute("data-lines", out.some(node => node.className === "markets-line"));
  }
  /** RSI and MACD by name, each at the top of its own pane. */
  function drawPanes(tops) {
    ui.chart.querySelectorAll(".markets-pane").forEach(node => node.remove()); if (other || !shown) return;
    tops.slice(1).forEach((top, i) => { const id = ["rsi", "macd"].filter(id => kept.look[id])[i]; if (!id) return; const tag = make("span", "markets-pane", id.toUpperCase()); tag.style.top = `${top + 4}px`; ui.chart.append(tag); });
  }
  async function drawChart(keepView = false) {
    if (!shown) return; ui.chart.querySelector(".ghost")?.remove();
    if (!chart) {
      const kit = await import("./markets-chart.mjs"); if (!shown) return;
      chart ??= { ...kit.createMarketChart(ui.chart, { onPoint: i => { held = i; drawReadout(i); }, onPanes: drawPanes, onPick: price => { if (picking) markAt(price); }, still: () => !host.motion() }), AVERAGES: kit.AVERAGES, PAIR: kit.PAIR };
    }
    const range = rangeOf(kept.range), closes = shown.bars.map(bar => bar.close);
    shown.from = Math.max(0, startOf(shown.bars, range, shown.item)); shown.sums = { rsi: rsi(closes), macd: macd(closes) }; for (const n of [20, 50, 200]) shown.sums[n] = sma(closes, n);
    if (other) other.line = beside(shown.bars, other.bars, range.step);
    ui.chart.dataset.panes = other ? "0" : String(Number(kept.look.rsi) + Number(kept.look.macd));
    chart.draw({ bars: shown.bars, step: range.step, from: shown.from, way: direction(changeOver(shown.bars, range, shown.item)), format: priceOf(shown.item), look: kept.look, marks: kept.marks[shown.item.symbol] ?? [], label: shortSymbol(shown.item.symbol) || shown.item.name, other: other && { line: other.line, label: shortSymbol(other.item.symbol) || other.item.name } }, keepView);
    const over = changeOver(shown.bars, range, shown.item);
    ui.chart.setAttribute("aria-label", `Chart of ${shown.item.name} ${range.words}: ${changeText(over)}, now ${priceOf(shown.item)(shown.item.price)}. Left and right arrows read each bar.`);
    drawReadout();
  }
  const LEANS = { up: "Leans up", down: "Leans down", even: "Even" };
  function drawRead() {
    ui.lean.replaceChildren(...["up", "even", "down"].flatMap(lean => (read?.signs ?? []).filter(sign => sign.lean === lean)).map(sign => { const part = make("i"); part.dataset.lean = sign.lean; return part; }));
    if (!read) { ui.said.textContent = "Checking…"; ui.read.replaceChildren(); return; }
    ui.said.textContent = readSummary(read);
    const row = (part, lean) => { const node = make("details"), top = make("summary"); if (lean) { const mark = make("i"); mark.dataset.lean = lean; mark.setAttribute("aria-hidden", "true"); top.append(mark, make("span", "sr-only", LEANS[lean])); } else top.append(make("i")); top.append(make("strong", "", part.title), make("span", "", part.value)); node.append(top, make("p", "", part.words), make("p", "markets-explain", part.explain)); return node; };
    const parts = [...read.signs.map(sign => row(sign, sign.lean)), ...read.facts.map(fact => row(fact, ""))], { below, above } = read.levels, price = daily && priceOf(daily.item);
    if (below.length || above.length) {
      const near = [above[0] && `The nearest price above where it turned round before is ${price(above[0].price)}.`, below[0] && `The nearest one below is ${price(below[0].price)}.`].filter(Boolean).join(" ");
      parts.push(row({ title: "Support and resistance", value: [below[0], above[0]].map(level => level ? price(level.price) : "–").join(" / "), words: near, explain: "Support is a price where a fall has stopped before, resistance one where a rise has. They are places people watch, not walls." }, ""));
    }
    ui.read.replaceChildren(...parts);
  }
  function drawNews(note = "") {
    if (!stories.length) { ui.news.replaceChildren(make("li", "markets-wait", note || "No headlines came back.")); return; }
    ui.news.replaceChildren(...stories.slice(0, 8).map(story => {
      const row = make("li"), pick = button("", () => host.page(story.url, story.outlet), "now-story"); pick.append(plain(make("strong", "", story.title)), make("small", "", `${story.outlet} · ${ago(story.time)}`)); row.append(pick); return row;
    }));
  }

  /** Nothing came back: one page says why, as in Right now. */
  function showGap(reason) {
    const found = reason ? reachOf([{ raw: reason }], navigator.onLine !== false) ?? { kind: "same", reason: plainReason(reason) } : null, same = JSON.stringify(found) === JSON.stringify(gap);
    gap = found; frameReach(root, ui, gap); ui.gap.hidden = !gap; if (!gap) return ui.gap.replaceChildren();
    // Looked at again every minute: a page that says the same stays as it is, with whatever is marked on it.
    if (!same) ui.gap.replaceChildren(reachPage(document, gap, id => { close(); host.elsewhere(id); }, "No chart right now"));
    const { line } = reachWords(gap); say(line, "error"); if (!same) status(line);
  }

  /** Load one instrument, and one beside it when they are compared. */
  async function show(next, { quiet = false, done = () => {}, aloud = null } = {}) {
    const mine = ++run, range = rangeOf(kept.range), fresh = next.symbol !== symbol || !shown;
    if (!quiet) { stopTalking(); ui.main.dataset.state = "loading"; if (!shown && !ui.chart.querySelector(".ghost")) ui.chart.append(ghostLines(document, "wave")); say("Checking the live source…"); status("Looking it up."); }
    let name = next.symbol;
    try {
      if (!name) {
        const found = await get("company", next.name, text => ({ items: parseFound(text) })), [first] = admitNow(found.items, screenInput).items;
        if (!first) throw new Error(`I could not find ${next.name} on the stock market or among the coins.`); name = first.symbol;
      }
      const [got, twin] = await Promise.all([candles(name, range), next.other ? candles(next.other, range) : null]); if (mine !== run) return done("I moved on to another chart before this one finished.");
      if (name !== symbol) { daily = null; read = null; stories = []; }
      symbol = name; shown = got; other = twin; kept.last = name; keep(); showGap(""); ui.main.dataset.state = "ready";
      drawHead(); drawTools(); await drawChart(quiet && !fresh); drawList();
      if (quiet && !read) quiet = false;
    } catch (error) {
      if (mine !== run) return; ui.main.dataset.state = shown ? "ready" : "empty"; if (!shown) ui.chart.querySelector(".ghost")?.remove(); const reason = reasonOf(error), text = plainReason(reason);
      // A chart that is on the screen stays, with its own time on it.
      if (shown) { if (!quiet) { say(text, "error"); status(text); } } else showGap(reason);
      return done(notGot(reason));
    }
    const wanted = symbol; if (!quiet) { drawRead(); ui.news.replaceChildren(make("li", "markets-wait", "Checking…")); }
    const year = rangeOf("1y"), news = get("search", newsFor(shown.item), text => ({ items: parseHeadlines(text) })).then(found => { if (wanted === symbol) { stories = admitNow(found.items, screenInput).items; drawNews(); } }).catch(error => { if (wanted === symbol && !stories.length) drawNews(plainReason(reasonOf(error))); });
    try { const got = range.feed === year.feed ? shown : await candles(wanted, year); if (mine !== run) return; daily = got; read = chartRead(got.bars, { price: priceOf(got.item), coin: isCoin(got.item), whole: !isOpen(got.item) }); } catch { read = { signs: [], facts: [], levels: { below: [], above: [] } }; }
    drawRead(); if (quiet) return;
    const words = other ? compareWords() : [next.range ? spanWords(shown.item, shown.bars, range, next.high) : "", marketWords(shown.item, read)].filter(Boolean).join(" "); say(words); status(words); done(`${words} ${NOT_ADVICE} Source: Yahoo Finance.`);
    if (root.open && (aloud ?? host.autoSpeak())) void host.speak(words);
    await news;
  }
  function compareWords() {
    const range = rangeOf(kept.range), last = side => side.at(-1), first = other.line.slice(shown.from).find(value => value !== null), sides = [{ name: shown.item.name, change: (last(shown.bars).close / shown.bars[shown.from].close - 1) * 100 }, { name: other.item.name, change: first ? (last(other.line) / first - 1) * 100 : null }], [a, b] = sides, word = side => `${side.name} ${side.change === null ? "has no change to show" : `is ${side.change >= 0 ? "up" : "down"} ${Math.abs(side.change).toFixed(1)}%`}`;
    return `${word(a)} and ${word(b)} ${range.words}.`;
  }

  // --- What can be done with it
  function drawTools() {
    for (const node of ui.ranges.children) node.setAttribute("aria-pressed", String(node.dataset.range === kept.range));
    for (const node of ui.style.children) { node.setAttribute("aria-pressed", String(node.dataset.style === kept.look.style)); node.disabled = Boolean(other); }
    for (const node of ui.menu.querySelectorAll("input")) node.checked = kept.look[node.dataset.look];
    ui.drawings.disabled = Boolean(other); ui.mark.disabled = Boolean(other); ui.mark.setAttribute("aria-pressed", String(picking)); ui.compare.textContent = other ? "Stop comparing" : "Compare"; ui.pair.hidden = !comparing || Boolean(other); root.toggleAttribute("data-picking", picking);
  }
  const menu = on => { ui.menu.hidden = !on; ui.drawings.setAttribute("aria-expanded", String(on)); };
  function setLook(change) { Object.assign(kept.look, change); keep(); drawTools(); if (shown) void drawChart(true); }
  function choose(name) { if (shown && name === symbol && !other) return; picking = comparing = false; ask({ kind: "chart", symbol: name }); if (matchMedia("(max-width:760px)").matches) ui.body.scrollTo({ top: 0 }); }
  function setRange(id) { kept.range = id; keep(); drawTools(); if (symbol) ask({ kind: "chart", symbol, ...(other && { other: other.item.symbol }) }, { aloud: false, same: true }); }
  function markAt(price) {
    const name = shown.item.symbol, marks = kept.marks[name] ??= []; if (marks.length >= 8) marks.shift();
    // Three figures more than the price needs would only be the shake of a hand.
    marks.push(Number(price.toPrecision(5))); picking = false; keep(); drawTools(); drawHead(); void drawChart(true); say(`Marked ${priceOf(shown.item)(marks.at(-1))}. It stays on this chart until you remove it.`); status("Price marked.");
  }
  function watch(name, title, on = !kept.watch.some(row => row.symbol === name)) {
    const full = on && kept.watch.length >= MOST && !kept.watch.some(row => row.symbol === name);
    if (full) return `Your list is full at ${MOST}. Take one off first.`;
    kept.watch = kept.watch.filter(row => row.symbol !== name); if (on) kept.watch.push({ symbol: name, name: title }); keep(); if (shown) drawHead(); if (list === "mine" && root.open) void fillList(true);
    return on ? `${title} is in your list.` : `${title} is off your list.`;
  }

  // --- Suggestions while a name is typed
  async function suggest() {
    const words = ui.input.value.trim(), mine = ++foundRun, allowed = gate(words); if (words.length < 2 || !allowed.ok || allowed.ask) return hideFound();
    let items; try { items = admitNow((await get("company", words, text => ({ items: parseFound(text) }))).items, screenInput).items; } catch { return; }
    if (mine !== foundRun || document.activeElement !== ui.input) return; if (!items.length) return hideFound();
    ui.found.replaceChildren(...items.slice(0, 6).map(item => { const row = make("li"), pick = button("", () => { ui.input.value = ""; hideFound(); choose(item.symbol); }); pick.append(plain(make("strong", "", item.name)), plain(make("small", "", [shortSymbol(item.symbol), item.exchange].filter(Boolean).join(" · "))), make("small", "", item.kind)); row.append(pick); return row; })); ui.found.hidden = false;
  }
  function hideFound() { foundRun++; clearTimeout(typing); ui.found.hidden = true; ui.found.replaceChildren(); }

  // --- Athena
  function stopTalking() { turn++; if (talking) { talking = false; host.hush(); } ui.brief.textContent = "Brief me"; }
  async function brief() {
    if (talking) return stopTalking(); if (!shown) return;
    const mine = ++turn; talking = true; ui.brief.textContent = "Stop";
    const parts = [other ? compareWords() : marketWords(shown.item, read), ...(other || !read ? [] : [read.facts.find(fact => fact.id === "swing")?.words]), stories.length ? `In the news: ${headlineSpeech(stories)}` : "", NOT_ADVICE].filter(Boolean);
    for (const text of parts) { say(text); const spoken = await host.speak(text); if (mine !== turn) return; if (spoken === "stopped") break; if (spoken === "silent") { await host.wait(Math.max(3200, text.split(/\s+/).length * 330)); if (mine !== turn) return; } }
    stopTalking();
  }
  function askAthena() {
    if (!shown) return; const facts = [marketWords(shown.item, null), ...(read?.signs ?? []).map(sign => sign.words)].join(" ");
    close(); host.draft(`${facts}\n\nExplain what this chart of ${shown.item.name} shows, in plain words.`);
  }

  /** One lookup from any door: chat, a row, a range or the box. */
  function ask(next, options = {}) {
    if (["keep", "drop"].includes(next.kind)) { const known = [...rows, ...kept.watch].find(row => row.symbol === next.symbol), text = watch(next.symbol, known?.name ?? (shortSymbol(next.symbol) || next.symbol), next.kind === "keep"); options.done?.(text); if (!root.open) return "done"; say(text); return "done"; }
    if (next.range) kept.range = next.range;
    if (next.kind === "list") list = next.list;
    if (next.technical) Object.assign(kept.look, { rsi: true, averages: true });
    const allowed = gate(next.name ?? "");
    if (!allowed.ok) { stopTalking(); run++; ui.consent.hidden = true; say(allowed.reason, allowed.aegis ? "aegis" : "error"); status(allowed.reason); if (!shown) ui.main.dataset.state = "empty"; return "refused"; }
    if (allowed.ask && !options.approved && !root.dataset.agreed) { stopTalking(); run++; pending = { next, options }; ui.consent.hidden = false; say("Shall I look this up?"); ui.agree.focus(); return "asked"; }
    ui.consent.hidden = true; clearInterval(timer); timer = setInterval(() => { if (root.open && !document.hidden) void refresh(true); }, REFRESH);
    if (next.kind === "list" || next.kind === "open" || !rows.length) showList(list);
    if (next.kind === "list" && (next.list !== "mine" || next.told)) {
      // The list is the answer; its first row is the chart beside it.
      void (async () => { await filling; const mine = next.list === "mine", top = rows.filter(item => !mine || item.change !== null).slice(0, mine ? 8 : 5), words = mine ? top.length ? `On your Markets list: ${top.map(item => `${item.name} ${changeText(item.change)}`).join(", ")}.` : kept.watch.length ? "The prices of your list did not come back just now." : "Your Markets list is empty. Say “add Apple to my watchlist”, and next time I can tell you how it is doing." : top.length ? `${LISTS.find(item => item.id === next.list).label} right now: ${top.map(item => `${item.name} ${changeText(item.change)}`).join(", ")}.` : "That list did not come back just now."; if (top.length) await show({ symbol: top[0].symbol }, { quiet: false, aloud: false }); say(words); status(words); options.done?.(`${words} Source: Yahoo Finance.`); if (root.open && host.autoSpeak()) void host.speak(words); })();
      return "searching";
    }
    void show(["open", "list"].includes(next.kind) ? { symbol: symbol || kept.last } : next, options); return "searching";
  }
  async function refresh(quiet = false) { if (!ui.consent.hidden) return; if (!quiet) say("Checking again…"); await Promise.all([fillList(true), show({ symbol: symbol || kept.last, ...(other && { other: other.item.symbol }) }, quiet || shown ? { quiet: true, aloud: false } : {})]); if (!quiet && shown) say(`Checked at ${stamp(Date.now())}.`); }
  const glow = createGlow(root, { motion: host.motion, voice: host.voiceLevel });
  function open(next = { kind: "open" }, options = {}) { if (["keep", "drop"].includes(next.kind)) return ask(next, options); if (!root.open) root.showModal(); glow(); drawTools(); return ask(next, options); }
  function close() { if (root.open) root.close(); }

  ui.lists.replaceChildren(...LISTS.map(({ id, label }) => { const node = button(label, () => { const allowed = gate(""); if (allowed.ok && (!allowed.ask || root.dataset.agreed)) showList(id); else ask({ kind: "list", list: id }); }); node.dataset.list = id; node.setAttribute("aria-pressed", String(id === list)); return node; }));
  ui.ranges.replaceChildren(...RANGES.map(range => { const node = button(range.label, () => setRange(range.id)); node.dataset.range = range.id; node.title = { "1d": "One day", "1w": "One week", "1m": "One month", "6m": "Six months", ytd: "This year", "1y": "One year", "5y": "Five years", max: "All of it" }[range.id]; return node; }));
  ui.style.replaceChildren(...[["candles", "Candles"], ["line", "Line"]].map(([id, label]) => { const node = button(label, () => setLook({ style: id })); node.dataset.style = id; return node; }));
  ui.switches.replaceChildren(...DRAWINGS.map(({ id, label, line }) => { const node = make("label"), box = make("input"), words = make("span"); box.type = "checkbox"; box.dataset.look = id; box.addEventListener("change", () => setLook({ [id]: box.checked })); words.append(make("strong", "", label), make("small", "", line)); node.append(box, words); return node; }));
  ui.drawings.addEventListener("click", () => menu(ui.menu.hidden));
  root.addEventListener("pointerdown", event => { if (!event.target.closest("[data-markets=menu],[data-markets=drawings]")) menu(false); if (!event.target.closest("[data-markets=form]")) hideFound(); });
  ui.compare.addEventListener("click", () => { if (other) { comparing = false; return ask({ kind: "chart", symbol }, { aloud: false }); } comparing = !comparing; picking = false; drawTools(); if (comparing) ui.pair.querySelector("input").focus(); });
  ui.pair.addEventListener("submit", event => {
    event.preventDefault(); const box = ui.pair.querySelector("input"), next = parseMarketsQuery(box.value); if (!next || !shown) return;
    void (async () => {
      let name = next.symbol; const allowed = gate(next.name ?? ""); if (!allowed.ok) return say(allowed.reason, "error");
      try { if (!name) name = admitNow((await get("company", next.name, text => ({ items: parseFound(text) }))).items, screenInput).items[0]?.symbol; } catch (error) { return say(plainReason(reasonOf(error)), "error"); }
      if (!name) return say(`I could not find ${box.value}.`, "error"); if (name === symbol) return say("That is the one already on the chart.", "error");
      box.value = ""; box.blur(); ask({ kind: "compare", symbol, other: name }, { aloud: false });
    })();
  });
  ui.mark.addEventListener("click", () => { picking = !picking; comparing = false; drawTools(); if (picking) say("Press the chart at the price you want to mark."); });
  ui.unmark.addEventListener("click", () => { delete kept.marks[shown.item.symbol]; keep(); drawHead(); void drawChart(true); say("Your marks are off this chart."); });
  ui.watch.addEventListener("click", () => { if (shown) { const text = watch(shown.item.symbol, shown.item.name); say(text); status(text); } });
  ui.whole.addEventListener("click", () => chart?.reset()); ui.nearer.addEventListener("click", () => chart?.zoom(0.6)); ui.wider.addEventListener("click", () => chart?.zoom(1.6));
  ui.chart.addEventListener("keydown", event => {
    if (!shown || !chart) return; const last = shown.bars.length - 1, at = held ?? last, to = { ArrowLeft: Math.max(0, at - 1), ArrowRight: Math.min(last, at + 1), Home: shown.from, End: last }[event.key];
    if (to !== undefined) { event.preventDefault(); chart.point(to); held = to; drawReadout(to); status(ui.readout.textContent && [...ui.readout.children].map(node => node.querySelector("small") ? `${node.querySelector("small").textContent} ${node.querySelector("b").textContent}` : node.textContent).join(", ")); }
    else if (event.key === "+" || event.key === "=") chart.zoom(0.6); else if (event.key === "-") chart.zoom(1.6);
  });
  ui.chart.addEventListener("pointerleave", () => { held = null; drawReadout(); });
  ui.form.addEventListener("submit", event => { event.preventDefault(); const next = parseMarketsQuery(ui.input.value); if (!next) return; hideFound(); ui.input.value = ""; ui.input.blur(); picking = comparing = false; ask(next); });
  ui.input.addEventListener("input", () => { clearTimeout(typing); typing = setTimeout(() => void suggest(), 350); });
  ui.form.addEventListener("keydown", event => { if (event.key === "Escape" && !ui.found.hidden) { event.preventDefault(); event.stopPropagation(); hideFound(); } if (event.key === "ArrowDown" && !ui.found.hidden && event.target === ui.input) { event.preventDefault(); ui.found.querySelector("button")?.focus(); } });
  ui.agree.addEventListener("click", () => { const waiting = pending; pending = null; root.dataset.agreed = "yes"; if (waiting) ask(waiting.next, { ...waiting.options, approved: true }); });
  ui.brief.addEventListener("click", () => void brief()); ui.ask.addEventListener("click", askAthena); for (const node of [ui.refresh, ui.again]) node.addEventListener("click", () => void refresh()); ui.close.addEventListener("click", close);
  ui.credit.addEventListener("click", () => host.page("https://www.tradingview.com/", "TradingView"));
  globalThis.addEventListener("online", () => { if (root.open && gap) void refresh(true); });
  root.addEventListener("cancel", event => { if (!ui.menu.hidden) { event.preventDefault(); menu(false); } else if (picking) { event.preventDefault(); picking = false; drawTools(); } else if (talking) { event.preventDefault(); stopTalking(); } });
  root.addEventListener("close", () => { stopTalking(); host.hush(); hideFound(); menu(false); clearInterval(timer); pending = null; picking = comparing = false; run++; delete root.dataset.agreed; });
  ui.sources.textContent = "Athena will ask Yahoo Finance and Google News from this device. The names on your list and the one you look up go there. No account or key is used.";
  return Object.freeze({ open, close, forget() { kept = admitMarkets(null); shown = other = daily = read = null; symbol = ""; rows = []; root.removeAttribute("data-rows"); if (gap) showGap(""); list = "mine"; chart?.clear(); if (root.open) close(); }, get isOpen() { return root.open; } });
}
