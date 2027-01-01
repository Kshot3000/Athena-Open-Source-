/**
 * MARKETS-1: the chart itself, on TradingView's Lightweight Charts (Apache-2.0,
 * ui/vendor/lightweight-charts). Prices with volume below, and RSI and MACD
 * each in a pane of its own, so no two scales ever share an axis.
 */
import { AreaSeries, CandlestickSeries, HistogramSeries, LineSeries, LineStyle, PriceScaleMode, createChart } from "./vendor/lightweight-charts/lightweight-charts.min.mjs";
import { bands, levels, macd, rsi, sma } from "./markets-math.mjs";

const UP = "#4ade9b", DOWN = "#e8663a", PRICE = "#8fe0ff", INK = "#c3d6ec", GRID = "#9cc8ff14", GOLD = "#f1cc74";
/** Checked for colour-blind eyes against each other on the page's dark blue. */
export const AVERAGES = Object.freeze([[20, "#4c9be8"], [50, "#c98a1a"], [200, "#d9608f"]]);
export const PAIR = Object.freeze(["#4c9be8", "#c98a1a"]);
const HOUR = 3_600_000;

/** CHART-GLOW-1: a still lamp where a line ends, drawn by the chart itself, so it goes with the line. */
function lamp(place, value, color) {
  let chart = null, series = null;
  const renderer = { draw: target => target.useBitmapCoordinateSpace(({ context: pen, horizontalPixelRatio: wide, verticalPixelRatio: tall }) => {
    const left = chart?.timeScale().timeToCoordinate(place), top = series?.priceToCoordinate(value); if (left === null || left === undefined || top === null || top === undefined) return;
    const x = left * wide, y = top * tall, far = 18 * tall, light = pen.createRadialGradient(x, y, 0, x, y, far); light.addColorStop(0, `${color}b0`); light.addColorStop(0.35, `${color}3d`); light.addColorStop(1, `${color}00`);
    pen.fillStyle = light; pen.beginPath(); pen.arc(x, y, far, 0, 7); pen.fill(); pen.fillStyle = color; pen.beginPath(); pen.arc(x, y, 4.5 * tall, 0, 7); pen.fill(); pen.fillStyle = "#fff"; pen.beginPath(); pen.arc(x, y, 2 * tall, 0, 7); pen.fill();
  }) }, view = { zOrder: () => "top", renderer: () => renderer };
  return { attached(to) { chart = to.chart; series = to.series; }, detached() { chart = series = null; }, updateAllViews() {}, paneViews: () => [view] };
}

/** A chart in `box`. `onPoint(i)` hears which bar is pointed at, or null; `onPanes(tops)` where each pane begins, whenever that changes; `onPick(price)` a click on a price. */
export function createMarketChart(box, { onPoint = () => {}, onPick = () => {}, onPanes = () => {}, still = () => false } = {}) {
  let chart = null, shown = null, places = [], main = null, watch = null;
  const size = () => parseFloat(getComputedStyle(box).fontSize) || 14;
  /** The library draws in UTC, so a bar of minutes is moved to the owner's own clock and a day stays its date. */
  const placeOf = (bar, daily) => daily ? bar.day : Math.floor(bar.time / 1000) - new Date(bar.time).getTimezoneOffset() * 60;

  function clear() { watch?.disconnect(); watch = null; chart?.remove(); chart = null; main = null; }
  /**
   * @param data {bars, step, from, format, look, marks, other}: `from` is the first bar in view, `format` writes a price, `way` the side it moved to,
   *   `look` which drawings are on, `marks` the owner's own prices, `other` {line, label} to compare with, a price or null for each bar
   * @param keep hold the part of the past that is in view
   */
  function draw(data, keep = false) {
    const view = keep && chart ? chart.timeScale().getVisibleLogicalRange() : null, { bars, format, look } = data, daily = data.step >= 24 * HOUR, closes = bars.map(bar => bar.close), against = data.other;
    clear(); shown = data; places = bars.map(bar => placeOf(bar, daily));
    // The hour the clock goes back would come twice; the library takes each time once, in order.
    const once = rows => rows.filter((row, i) => !i || row.time > rows[i - 1].time);
    const small = box.clientWidth < 520, tint = { up: UP, down: DOWN }[data.way] ?? PRICE, least = 10 ** -Math.min(10, Math.max(2, 3 - Math.floor(Math.log10(Math.min(...closes)))));
    const priceFormat = { type: "custom", minMove: least, formatter: format }, quiet = { lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false };
    chart = createChart(box, {
      autoSize: true,
      layout: { background: { color: "transparent" }, textColor: INK, fontSize: size(), fontFamily: '"DM Sans",system-ui,sans-serif', attributionLogo: false, panes: { separatorColor: "#9cc8ff26", separatorHoverColor: "#9cc8ff26", enableResize: !small } },
      grid: { vertLines: { color: GRID }, horzLines: { color: GRID } }, crosshair: { mode: 0, vertLine: { color: "#c3d6ec80", labelBackgroundColor: "#17305c" }, horzLine: { color: "#c3d6ec80", labelBackgroundColor: "#17305c" } },
      rightPriceScale: { borderVisible: false, mode: against ? PriceScaleMode.Percentage : look.log ? PriceScaleMode.Logarithmic : PriceScaleMode.Normal, scaleMargins: { top: 0.08, bottom: look.volume && !against ? 0.24 : 0.08 } },
      timeScale: { borderVisible: false, timeVisible: !daily, secondsVisible: false, minBarSpacing: 0.05, rightOffset: 3 }, kineticScroll: { mouse: false, touch: !still() },
      // On a phone a finger up or down moves the page, across moves the chart.
      handleScroll: { vertTouchDrag: false }, localization: { locale: "en-US" },
    });
    // Each line lies on a wide, faint copy of itself, which reads as light on the dark blue.
    // The first thing drawn in a pane says how its scale writes a number, so what lies below gets the same format.
    const glow = (rows, color, pane = 0, format = priceFormat) => { for (const [lineWidth, much] of [[11, "14"], [6, "26"]]) { const under = chart.addSeries(LineSeries, { color: `${color}${much}`, lineWidth, priceFormat: format, ...quiet }, pane); under.setData(once(rows.map((value, i) => value === null ? { time: places[i] } : { time: places[i], value }))); } };
    const end = (series, rows, color) => { const i = rows.findLastIndex(value => value !== null); if (i >= 0) series.attachPrimitive(lamp(places[i], rows[i], color)); };
    const line = (rows, color, pane = 0, more = {}) => { const series = chart.addSeries(LineSeries, { color, lineWidth: 2, ...quiet, ...more }, pane); series.setData(once(rows.map((value, i) => value === null ? { time: places[i] } : { time: places[i], value }))); return series; };
    if (against) {
      glow(closes, PAIR[0]); glow(against.line, PAIR[1]);
      main = line(closes, PAIR[0], 0, { lastValueVisible: true, title: small ? "" : data.label, priceFormat });
      const second = chart.addSeries(LineSeries, { color: PAIR[1], lineWidth: 2, ...quiet, lastValueVisible: true, title: small ? "" : against.label });
      second.setData(once(against.line.map((value, i) => value === null ? { time: places[i] } : { time: places[i], value })));
      end(main, closes, PAIR[0]); end(second, against.line, PAIR[1]);
    } else {
      if (look.style === "candles") { const wash = chart.addSeries(AreaSeries, { lineColor: "transparent", topColor: `${tint}2e`, bottomColor: `${tint}00`, priceFormat, ...quiet }); wash.setData(once(bars.map((bar, i) => ({ time: places[i], value: bar.close })))); main = chart.addSeries(CandlestickSeries, { upColor: UP, borderUpColor: UP, wickUpColor: UP, downColor: DOWN, borderDownColor: DOWN, wickDownColor: DOWN, priceFormat, priceLineColor: "#c3d6ec80" }); main.setData(once(bars.map((bar, i) => ({ time: places[i], open: bar.open, high: bar.high, low: bar.low, close: bar.close })))); }
      else { glow(closes, tint); main = chart.addSeries(AreaSeries, { lineColor: tint, topColor: `${tint}70`, bottomColor: `${tint}00`, lineWidth: small ? 3 : 2, priceFormat, priceLineColor: "#c3d6ec80" }); main.setData(once(bars.map((bar, i) => ({ time: places[i], value: bar.close })))); end(main, closes, tint); }
      if (look.volume && bars.some(bar => bar.volume)) {
        const volume = chart.addSeries(HistogramSeries, { priceScaleId: "volume", priceFormat: { type: "volume" }, ...quiet }); volume.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
        volume.setData(once(bars.map((bar, i) => ({ time: places[i], value: bar.volume, color: bar.close >= bar.open ? `${UP}59` : `${DOWN}59` }))));
      }
      if (look.averages) for (const [n, color] of AVERAGES) if (bars.length > n) line(sma(closes, n), color, 0, { priceFormat });
      if (look.bands) { const b = bands(closes); for (const rows of [b.upper, b.lower]) line(rows, "#c3d6ec99", 0, { lineWidth: 1, lineStyle: LineStyle.Dashed, priceFormat }); }
      if (look.levels) { const found = levels(bars); for (const [rows, title] of [[found.above, "Resistance"], [found.below, "Support"]]) for (const level of rows) main.createPriceLine({ price: level.price, color: "#c3d6eca6", lineWidth: 1, lineStyle: LineStyle.LargeDashed, axisLabelVisible: true, axisLabelColor: "#17305c", axisLabelTextColor: "#eaf4ff", title: small ? "" : title }); }
      for (const price of data.marks) main.createPriceLine({ price, color: GOLD, lineWidth: 1, lineStyle: LineStyle.Solid, axisLabelVisible: true, axisLabelColor: GOLD, axisLabelTextColor: "#1b1403", title: small ? "" : "Yours" });
      let pane = 1;
      if (look.rsi && bars.length > 20) {
        const whole = { type: "custom", minMove: 0.1, formatter: value => value.toFixed(0) }; glow(rsi(closes), PRICE, pane, whole); const series = line(rsi(closes), PRICE, pane, { lastValueVisible: true, priceFormat: whole, autoscaleInfoProvider: () => ({ priceRange: { minValue: 10, maxValue: 90 } }) });
        for (const price of [30, 70]) series.createPriceLine({ price, color: "#c3d6ec66", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false, title: "" });
        pane++;
      }
      if (look.macd && bars.length > 40) {
        const m = macd(closes), plain = { priceFormat };
        const gap = chart.addSeries(HistogramSeries, { ...quiet, ...plain }, pane); gap.setData(once(m.gap.map((value, i) => value === null ? { time: places[i] } : { time: places[i], value, color: value >= 0 ? `${UP}80` : `${DOWN}80` })));
        line(m.line, AVERAGES[0][1], pane, plain); line(m.signal, AVERAGES[1][1], pane, plain);
      }
      const panes = chart.panes(); panes.forEach((part, i) => part.setStretchFactor(i ? 1 : small ? 2.6 : 3.4));
    }
    // The panes get their heights a moment later: read at once, every one of them begins at the top or at the foot.
    const mine = chart, tell = () => { if (chart === mine) onPanes(paneTops()); }; watch = new ResizeObserver(tell);
    let tries = 0; (function settle() { if (chart !== mine) return; const parts = chart.panes().map(pane => pane.getHTMLElement?.()); if (parts.some(part => !part) && tries++ < 30) { requestAnimationFrame(settle); return; } for (const part of parts) if (part) watch.observe(part); tell(); })();
    if (view) chart.timeScale().setVisibleLogicalRange(view); else reset();
    chart.subscribeCrosshairMove(event => onPoint(event.logical === undefined || !event.point ? null : Math.min(bars.length - 1, Math.max(0, Math.round(event.logical)))));
    chart.subscribeClick(event => { if (event.point && (event.paneIndex ?? 0) === 0 && main) { const price = main.coordinateToPrice(event.point.y); if (price > 0) onPick(price); } });
  }
  // Two are counted from the first bar in sight, and half a bar would bring in the one before it.
  function reset() { if (chart) chart.timeScale().setVisibleLogicalRange({ from: shown.from - (shown.other ? 0 : 0.5), to: shown.bars.length - 0.5 + Math.max(1, (shown.bars.length - shown.from) * 0.03) }); }
  /** Move the crosshair to a bar for the keyboard, and the view with it. */
  function point(i) {
    const view = chart?.timeScale().getVisibleLogicalRange(); if (!view) return;
    if (i < view.from || i > view.to) { const wide = view.to - view.from, from = i < view.from ? i - wide * 0.1 : i - wide * 0.9; chart.timeScale().setVisibleLogicalRange({ from, to: from + wide }); }
    chart.setCrosshairPosition(shown.bars[i].close, places[i], main);
  }
  function zoom(by) { const view = chart?.timeScale().getVisibleLogicalRange(); if (!view) return; const wide = Math.max(8, (view.to - view.from) * by); chart.timeScale().setVisibleLogicalRange({ from: view.to - wide, to: view.to }); }
  const paneTops = () => { if (!chart) return []; let top = 0; return chart.panes().map(pane => { const at = top; top += pane.getHeight() + 1; return at; }); };
  return Object.freeze({ draw, clear, reset, point, zoom, leave() { chart?.clearCrosshairPosition(); }, view: () => chart?.timeScale().getVisibleLogicalRange() ?? null, get drawn() { return Boolean(chart); } });
}
